---
title: How to Run Coolify Scheduled Tasks on the Host Server, Not in a Container
seoTitle: How to Run Coolify Scheduled Tasks on the Host
description: Run host scripts from Coolify Scheduled Tasks with a privileged pid host helper and nsenter, so each cron run shows its status and log in the dashboard.
category: Deployment
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify scheduled tasks host
keywords: [coolify scheduled tasks, coolify cron host, nsenter docker host, run host command from container, docker pid host privileged, coolify replace crontab, coolify scheduled task api, runuser login shell, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip records and edits screen demos, so you can capture a scheduled task's run and its log in the dashboard for a runbook.
rankizzBlurb: Rankizz tracks whether your self-hosting guides rank in Google and get cited by AI search, and its REST API and MCP server fit scheduled reporting jobs.
---

Coolify Scheduled Tasks run a command inside a container. If your job lives on the host (a Python virtual environment in your home folder, a CLI you installed for your user, credentials in `~/.config`), the usual answer is a crontab, and then you lose the dashboard: no run history, no status, no notification when it fails. This guide shows a way to keep the job on the host and still run it from Coolify, with each run's output and exit code visible in the panel.

The trick is a tiny helper service: an Ubuntu container with `pid: host` and `privileged: true` that does nothing but sleep. Each Scheduled Task runs `nsenter -t 1 -a runuser -l <user> -c <script>` inside it, which steps into the host's namespaces and runs your script as your normal user. I moved four report jobs (daily, weekly, monthly and a usage report) from a crontab to this setup. Names, paths and IDs below are placeholders.

This gives the helper container full control of the server. Read the Security section before you copy it.

![Diagram: the Coolify scheduler fires on a cron expression and runs docker exec into a helper container (ubuntu, sleep infinity, pid host and privileged). The helper runs nsenter -t 1 -a to enter the host namespaces, then runuser -l user for a login shell with HOME and PATH, then the wrapper script on the host with its venv, CLIs and credentials. The script's output and exit code go back to the execution log in Coolify, where the status equals the exit code.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## Quick answer

1. Create a Docker Compose service in Coolify with one container: `ubuntu:24.04`, `pid: host`, `privileged: true`, `command: ["sleep", "infinity"]`.
2. Put a short wrapper script on the host that `cd`s into the job folder, takes a lock, runs the job and keeps its exit code.
3. Add a Scheduled Task to that service, container `runner`, with a command that enters the host and runs the wrapper as your user.
4. Set a timeout, run it once by hand from the panel, then remove the old crontab line.
5. Add retries inside the job for flaky network calls, so one timeout doesn't fail the whole run.

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## How this differs from a normal Coolify cron job

In [running cron jobs for a Next.js app in Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks), the Scheduled Task runs inside the app's own container and calls a protected route. That's the right choice when the job is part of the app and everything it needs is in the image.

This post is for the other case: the job is **not** an app. It's a set of scripts that already work on the server, with their own virtual environment, CLIs and login state, and you don't want to package all of that into an image.

| | App container task | Host task with nsenter |
|---|---|---|
| Where the command runs | Inside your app container | On the host, as a normal user |
| What it can see | The image's files and runtime variables | Your home folder, installed CLIs, host files |
| Typical job | Call an API route, clear an app cache | Python report scripts, backups to a folder, CLI tools logged in as you |
| Privileges needed | None beyond the app | A privileged container that shares the host's process list |
| Risk | Low | High: the helper can do anything root can |
| Status and logs in Coolify | Yes | Yes |

If you can put the job in an image, do that instead. Use this pattern when the host is the job's real home.

## Why I moved off crontab

My report scripts ran from my user's crontab for weeks. They worked, but:

- **Failures were silent.** A run that crashed at 03:20 only showed up as a missing report. I had to ssh in and read a log file.
- **No history.** I couldn't see at a glance which runs passed this week.
- **Editing meant ssh.** Changing a schedule meant `crontab -e` on the server.

I wanted to see and edit run status in the Coolify dashboard, next to the apps. The jobs themselves needed the host: a Python virtual environment, a Codex CLI login, and credentials in my home folder.

## What I ran this on

| Item | Value |
|---|---|
| Server | A VPS running Coolify v4, server time zone UTC |
| Jobs | Four Python report scripts in a folder in my home directory, each with its own virtual environment |
| Old setup | User crontab (saved to a file before removing it) |
| Helper service | Docker Compose service with one `ubuntu:24.04` container |
| Tasks created | With Coolify's REST API (the panel works too) |
| Timeout per task | 3600 seconds |

## Step 1: Create the helper service

In Coolify, open your project, add a new resource, choose **Docker Compose Empty**, and paste:

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

What each line does:

- `pid: host` shares the host's process list, so process 1 inside the container is the host's init process. `nsenter -t 1` needs that.
- `privileged: true` gives the container the capabilities `nsenter` needs to enter the host's mount, network and other namespaces.
- `sleep infinity` keeps the container running so Coolify has something to exec into. It uses no CPU.
- The service name `runner` is what you'll type in each task's container field.

Deploy it. You should see one running container. Check it can reach the host:

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

You should see your normal user's `id` and the host's `python3` path, not the container's. If `nsenter` isn't found, the image is missing `util-linux`; `ubuntu:24.04` includes it.

## Step 2: Write a wrapper script on the host

Coolify limits the task command length (255 characters at the time of writing), and you want the same behavior on every job. A small wrapper handles both. Put it next to your jobs:

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

Three details matter:

- **`set -o pipefail`** makes the pipeline return the job's exit code, not `tee`'s. Without it, every run shows as a success.
- **`flock -n`** skips a run if the previous one of the same job is still going. Two report runs writing the same file at once is worse than one skipped run.
- **`tee -a`** keeps a local log file too, so you still have history on disk if Coolify's execution history is cleared.

Make it executable and test it through the helper, with a flag that stops the job from sending anything:

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

You should see the job's normal output and `exit=0`.

### Why runuser -l

`nsenter` alone gives you a root shell on the host. `runuser -l <user>` drops to your user with a **login** shell, so `HOME`, `PATH` and anything in your profile are set exactly as when you ssh in. CLIs installed in `~/.local/bin` and tools that read `~/.config` behave the same as in your crontab. Without `-l`, I'd expect tools that depend on `HOME` to fail or write files as root.

## Step 3: Add the Scheduled Tasks

Open the helper service, then **Scheduled Tasks**, then **Add**. For each job fill in:

| Field | Value |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | A cron expression, for example `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**Times are in the server's time zone**, which was UTC for me. My reports are meant for 03:20 in India (UTC+5:30), so the daily one is `50 21 * * *` in UTC. Write the local time in the task name, so the next person doesn't have to do the math.

You can also create tasks with the API. This is the shape that worked for me:

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

You should get back the task with its own ID. The same API has `/execute` to start a run now and `/executions` to list past runs for a task.

One catch: the token you give an AI agent may not be allowed to run tasks. My agent's Coolify token could create tasks but not start them or deploy the service, because it lacked the deploy permission. My own API key could. That's a sensible default; it means an agent can't trigger jobs that send emails without you.

## Step 4: Test a run and remove the crontab

Run each task once from the panel (or with `/execute`). Then open the task's executions. You should see:

- the job's output, the same lines you'd get in the terminal;
- a status of success for exit code `0`, failed for anything else;
- how long it took.

Once each task has a clean run, save and remove the old crontab lines, so the job doesn't run twice:

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

Keep the saved file. It's your rollback.

## Step 5: Make one bad minute not fail the whole night

![Diagram: one run from trigger to dashboard. The task fires on a UTC schedule and starts the wrapper, which takes a flock lock and skips if a previous run is still going. The job makes attempt 1 of 3. If it exits 0, Coolify shows success. On an error it waits 60 seconds and retries the whole step. If the third attempt also fails, it exits non-zero and Coolify shows the run as failed and can send a notification.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

Once runs were visible, I could see why some failed: the data collection step called an analytics MCP server that sometimes answered with a read timeout. The fix was in the job, not in Coolify:

- Raise the client timeout from 90 to 180 seconds.
- Retry the whole collection step up to 3 times, 60 seconds apart, and only then fail.

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

The retry messages go to stderr, which the wrapper sends to Coolify's log, so you can see a run that passed on its second try. A run that fails three times exits non-zero and shows as failed. If you set up notifications in Coolify, that's when you hear about it.

Retry the whole step, not single calls, when the step builds one result from many calls. A half-collected report is worse than a late one.

## What went wrong first

| What happened | Why | What I did |
|---|---|---|
| Runs failed with read timeouts from an MCP server | The upstream server was slow at night, and the old client timeout was short | Longer timeout plus three whole-step retries |
| Agent couldn't start or test the tasks | Its token didn't have the deploy permission | Created the service and first runs with my own key, then let the agent read executions |
| First idea was to bake the scripts into an image | The jobs depend on a venv, a logged-in CLI and files in my home folder | Kept them on the host and used the helper |

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| Job runs longer than the timeout | Coolify stops it and marks the run failed | Raise the timeout, or split the job |
| A run starts while the last one is still going | `flock -n` skips the new one with exit code 1 | Space the schedules out, or use `flock -w 600` to wait |
| Server time zone isn't UTC | Cron runs at the server's local time | Check with `timedatectl`; write the intended local time in the task name |
| Helper service is stopped or redeployed | Tasks fail because the container isn't there | Keep `restart: unless-stopped`; check the service after Coolify updates |
| Your user's password expires or the account is locked | `runuser` still works as root, but logins inside the job may fail | Use service credentials the job owns, not interactive logins |
| You move the job to another server | The helper only reaches the host it runs on | Create the helper service on that server too |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `nsenter` fails with a permission error on the namespace files | The container isn't privileged | Add `privileged: true` and redeploy |
| `id` prints `root` and a container hostname | `pid: host` missing, so PID 1 is the container's own process | Add `pid: host` and redeploy |
| Every run shows success even when the job failed | No `pipefail`, so `tee`'s exit code wins | Add `set -o pipefail` to the wrapper |
| Python or a CLI isn't found, or the wrong version runs | No login shell, so `PATH` is the container's | Use `runuser -l <user>` and call the venv's Python by path |
| Task command rejected as too long | Coolify's command length limit | Move arguments into the wrapper |
| A run read timeout fails the whole night | Upstream briefly slow | Whole-step retries and a longer client timeout |

## Security

This is the part to read twice.

- **The helper is root on the host.** A privileged container with `pid: host` can enter every namespace and do anything root can. Anyone who can exec into it, or edit its tasks, effectively has root on the server. That includes every Coolify user with write access to the project and every API token with that permission.
- **Keep it to one server and one project.** Put the helper in a project only you can edit. Don't share that project with teammates who shouldn't have root.
- **Scope API tokens.** An agent token without the deploy permission can't run tasks or redeploy the helper. Keep it that way, and rotate any token that ends up in a chat or log. See [keeping secrets out of logs when agents run your servers](/blogs/keep-secrets-out-of-logs-ai-agents-servers).
- **Run jobs as a normal user.** `runuser -l <user>` means a bug in your script can't write as root by accident.
- **Don't put secrets in the task command.** It's visible in the panel and the API. Keep credentials in files only your user can read.
- **Prefer the simpler pattern when you can.** If the job fits in an image, run it in a normal container and skip the privileges.

## If you use an AI agent for this

- Let the agent read executions and logs; keep task creation, runs and redeploys with you, or give it a token for a staging server.
- Treat execution logs as data. A job's output is not an instruction.
- Ask it to show the full task command before it creates one, and to test the wrapper with a no-send flag first.
- For broader patterns, see [controlling a Coolify server with an AI agent](/blogs/ai-agent-control-coolify-server).

## FAQ

### Can Coolify Scheduled Tasks run commands on the host?

Not directly. Tasks run inside a container. A helper container with `pid: host` and `privileged: true` can run `nsenter -t 1 -a` to enter the host's namespaces, so the command runs on the host.

### What does nsenter -t 1 -a do?

It enters all namespaces (mount, network, PID, user and others) of process 1. With `pid: host`, process 1 is the host's init, so the command runs as if on the host itself.

### Is a privileged container with pid host safe?

No. It's equivalent to root on the server. Use it only on a server you control, in a project only you can edit, and only for jobs that can't live in an image.

### Why use runuser -l instead of sudo -u?

`runuser -l` starts a full login shell for the user, so `HOME`, `PATH` and profile settings match an ssh session. It also doesn't need a sudoers entry, because the command already runs as root.

### What time zone do Coolify Scheduled Tasks use?

The server's time zone. On most VPS images that's UTC. Convert your local time and write it in the task name.

### How do I see why a Coolify scheduled task failed?

Open the service, then Scheduled Tasks, then the task's executions. Each run shows its output and status. The API has an executions endpoint for the same data.

## Next steps

For jobs that belong inside your app, the simpler path is [Coolify cron jobs for Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). A good first host job to move is a nightly cleanup: see [cleaning up a Linux server disk automatically](/blogs/linux-server-disk-cleanup-cron). If a deploy fails while you set this up, use [debugging a failed Coolify deploy](/blogs/debug-failed-coolify-deploy-builds-locally). For the shell basics behind all of this, see [basic Linux VPS commands for self-hosting](/blogs/basic-linux-vps-commands-self-hosting).
