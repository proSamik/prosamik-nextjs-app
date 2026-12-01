---
title: How to Debug a Failed Coolify Deploy That Builds Fine Locally
seoTitle: How to Debug a Failed Coolify Deploy That Builds Locally
description: When Coolify fails but npm run build passes locally, check the pushed commit, read the deploy log, rebuild from a clean checkout, then check migrations.
category: Deployment
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify deploy failed
keywords: [coolify deploy failed, coolify build failed works locally, coolify deployment logs api, ts2307 docker build, monorepo docker build context, coolify base directory, next.js build fails in docker, coolify migrations failed deploy, coolify stale commit]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip records and edits screen demos, so you can capture a short clip of a failing deploy and its fix for a runbook or a teammate.
rankizzBlurb: Rankizz tracks whether your deployment guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

When a Coolify deploy fails but the same code builds on your laptop, the cause is almost always a difference between the two builds: different code, different files, or a different order of steps. This guide gives you a fixed order to find that difference, plus the real case where I hit it: a TypeScript `TS2307` error that only happened inside Coolify's Docker build.

It's for anyone who deploys a Node or Next.js app to Coolify from GitHub, especially from a monorepo. It's written from a real failed deploy of my app's web backend (a Next.js app inside a larger repo that also holds my desktop video editor, Subclip). Names and paths below are generic, and the code is simplified on purpose.

![Diagram: on the left, your laptop holds the whole repo with web, cloud-render and desktop folders. A test file in web imports a file from the sibling cloud-render folder, and npm test passes. The laptop pushes to GitHub main, which only contains pushed commits. Coolify clones the repo and builds with base directory web, so the cloud-render folder is not in the build context. npm run build runs the type check, which fails with TS2307 Cannot find module.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## Quick answer

1. Check that the commit Coolify built is the one you think. Compare the deploy's commit with `git log origin/main -1`. Unpushed commits never reach Coolify.
2. Read the deploy log from the first error, not the last line. Use the panel, or the API with a token that may read deployments.
3. Find which step broke: install, build (type check, bundling), or start and healthcheck.
4. Rebuild that exact commit from a clean checkout with the same base directory Coolify uses. If the build only fails there, a file outside the build context is the usual cause.
5. Before you redeploy, check which database migrations already ran in the failed deploy.

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

You should see the same error Coolify showed. If the clean build passes, the difference is in environment variables or build arguments, not files.

## What I ran this on

| Item | Value |
|---|---|
| Host | Coolify v4 on a single VPS, building from a GitHub repo through the GitHub App |
| App | Next.js app with a Dockerfile, in a `web/` folder of a monorepo |
| Base directory in Coolify | `web/` (only this folder is the Docker build context) |
| Repo layout | `web/`, `cloud-render/` (a separate render service), `desktop/` (an Electron app) |
| Build command | Runs database migrations, then `next build`, which includes the TypeScript type check |
| Tests | A unit test inside `web/tests/` that imported a helper from `cloud-render/` |
| Normal build time | About 40 minutes for a full successful deploy |
| Failed build | Stopped after about 11 minutes |

That last line was the first useful clue. A build that dies at a quarter of its usual time died early in the build step, not at the end during the healthcheck.

## Why "works on my machine" happens with Coolify

Coolify does not build your working folder. It clones the commit from GitHub, takes the base directory you set as the Docker build context, and runs your Dockerfile or Nixpacks plan in a clean container. Four things differ from your laptop:

| Difference | On your laptop | In Coolify |
|---|---|---|
| Code | Your working tree, including unpushed and uncommitted changes | Only what is on the branch on GitHub |
| Files | The whole repo, plus ignored files like `.env.local` and build caches | Only the base directory, minus anything in `.dockerignore` |
| Variables | Your shell and local `.env` files | Coolify's build variables and runtime variables, set separately |
| Order of steps | You run tests, type check and build one at a time | The build command runs everything in one go, migrations included if you put them there |

Each step below checks one of these rows.

![Diagram: debug order for a failed Coolify deploy. Deploy failed, then check first whether the commit is on GitHub. If no, push and stop, because Coolify built old code. If yes, read the deploy log from the panel or the API and find the first error. Work out which step broke: install, build or start. If it's the build step, reproduce it from a clean checkout with the same base directory. Once it's fixed and pushed, check migrations before redeploying, then deploy the new commit and watch the healthcheck.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## Step 1: Check which commit Coolify actually built

Before you read a single log line, confirm the code. Each deployment in Coolify shows the commit it built. Compare it with GitHub and with your local branch:

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

If the last number isn't `0`, your fix is not on GitHub, and no redeploy will pick it up.

This bit me twice in the same week. I use an auto-committer that commits my work every few minutes but doesn't push. At one point my local `main` was 328 commits ahead of GitHub. Later, after the fix for this failure, the fix itself was the one commit that hadn't reached GitHub. Coolify was correctly building old code each time. Redeploying the same commit only repeats the same failure.

The fix is simple: push, and let the GitHub webhook start the next deploy.

```bash
git push origin main
```

You should see a new deployment appear in Coolify within a few seconds, showing the new commit.

## Step 2: Read the deploy log from the first error

A failed build log is long, and the last lines are usually the least useful ("exit code 1", "Deployment failed"). Scroll up to the **first** line that says `error`. In a Next.js build with TypeScript, the type check runs after compiling, so the real error can sit well below the install output.

I made exactly this mistake. The log I first copied was the early part of the build: dependency install and the start of compiling. It looked clean. The type check error came later in the same build.

### When the panel works

Open the application, then **Deployments**, then the failed one. Turn off "show only important logs" if your version has it, and search the page for `error`.

### When you or your agent need the API

If an AI agent is helping you, it may use the Coolify MCP server or a scoped API token. Those tokens are often limited on purpose. In my case the agent's token could list deployments and see that one failed, but it could not read the build log, and it could not trigger a deploy. My own API key, with more permissions, could do both.

You can read a deployment with the REST API and your own token:

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

Field names can change between Coolify versions, so look at the raw JSON once before you script it. You should see the same lines as the panel. Treat the token like a password: run this in your own terminal and don't paste the token into a chat with an agent.

If you can't read the log at all, skip to Step 4. Reproducing the build yourself gives you the same error with no permissions needed.

## Step 3: Work out which step broke

Most failed deploys land in one of three places. The first error line tells you which.

| Where it broke | Typical first error | Usually means |
|---|---|---|
| Install | `npm ERR!`, `ERESOLVE`, lockfile out of date | Lockfile not committed, or a private package without a token |
| Build | `Type error:`, `error TS2307`, `Module not found` | A file the build needs is not in the build context, or a build variable is missing |
| Start or healthcheck | Container restarts, "unhealthy" | Wrong port, a missing runtime variable, or a healthcheck path that needs a database |

For the start and healthcheck row, see [Coolify healthchecks for a Next.js Docker app](/blogs/coolify-healthcheck-nextjs-docker-railpack) and [reading Next.js logs in Coolify](/blogs/nextjs-logs-in-coolify). This post is about the build row.

Before you go further, rule out the boring causes. For my failure these were all fine:

- Dependencies and the lockfile had not changed since the last good deploy.
- Every file the Dockerfile copies (in my case a machine-learning model file) was still in the repo.
- No uncommitted file was needed for the build.

## Step 4: Rebuild the exact commit from a clean checkout

This is the step that finds the problem when logs don't. Clone the commit fresh, so none of your local files, caches or unpushed changes can help the build, and build only the base directory Coolify uses.

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

If you don't use Docker locally, you can get close without it: copy only the base directory into an empty folder and run the build there.

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

In my case the full `next build` of the failed commit passed on a clean checkout of the **whole repo**. That ruled out the app code. The failure only appeared when the sibling folder was missing.

## The real error: a test imported a sibling folder

Here is what broke. A unit test in the web app imported a helper from the render service next door:

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

On my Mac, `cloud-render/` sits next to `web/`, so the import resolved and all tests passed. In Coolify the build context was `web/` only. The `cloud-render/` folder simply wasn't there. The type check in `next build` checks every `.ts` file in the project, tests included, so it stopped with:

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

Nothing in the app used that file. A test that never runs in production broke the production build.

## Step 5: Fix the import without breaking either build

You have a few options. Pick by how much the test matters.

| Option | When to use it | Trade-off |
|---|---|---|
| Load the sibling file only if it exists, skip the test otherwise | The test checks two services agree, and is useful on your laptop | The test is skipped in Coolify, which is fine because Coolify doesn't run tests |
| Exclude tests from the type check the build uses | Tests often import dev-only things | You need a second `tsconfig` for tests, or tests stop being type checked |
| Set the base directory to the repo root and point to `web/Dockerfile` | The web app really depends on the sibling at runtime | Bigger build context and slower uploads; needs a good `.dockerignore` |
| Move shared code into a package both folders depend on | The code is truly shared | More setup, but the cleanest long-term fix |

I used the first option. Two details make it work:

1. **The import path must not be a string literal.** TypeScript resolves `import('../../cloud-render/...')` with a literal path at type-check time and still raises `TS2307`. Building the path in a variable stops TypeScript from resolving it.
2. **Give the result a local type,** so the test stays type safe without the sibling's declarations.

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

If you use `node:test` instead of Vitest, pass `{ skip: !hasSibling }` as the test option. Same idea.

Then check both builds:

- **Without the sibling folder, as Coolify builds it:** the type check showed no errors, and the tests passed with 2 skipped.
- **On my Mac, with the whole repo:** all 34 tests passed.

## Step 6: Check migrations before you redeploy

This part is easy to miss. My build command runs database migrations first, then `next build`. So when the type check failed, the migrations had already run against the production database. Two migrations that were pending (both only added new tables and columns) were applied during the failed deploy.

That was harmless here, because:

- They only added things. The old running container didn't use the new tables, and kept working.
- The next deploy found nothing pending and skipped straight to the build.

It would not be harmless if a migration renamed or dropped a column the running version still uses. Then a failed deploy leaves the old app running against a changed schema.

Before redeploying, check:

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

Run it from a machine that's allowed to reach the database, with the URL in an environment variable, not typed into a shared chat. You should see whether the new migrations are listed.

To avoid the problem next time, run migrations **after** the build succeeds: in a pre-deployment command that runs once the image is built, or at container start before the server listens. Only additive migrations are safe to run before the new code is live.

## Step 7: Deploy the fixed commit and watch it

Push the fix, confirm Coolify picked up the new commit, and watch the deploy to the end, including the healthcheck.

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

You should see the deployment pass the type check (the point where it died before), finish the build, and the new container turn healthy. For me, a full build takes about 40 minutes, so I let an agent watch it and report back instead of refreshing the page.

## What went wrong first

| What I did | Why it didn't help |
|---|---|
| Considered redeploying the same commit | It fails the same way. Coolify builds are reproducible; only a new commit changes the result |
| Looked at the early part of the build log | The error came later, in the type check after compiling |
| Ran `npm run build` in my working folder | It had the sibling folder, so it passed |
| Ran a clean build of the whole repo | Also passed, because the whole repo includes the sibling. The build context, not the commit, was the difference |
| Assumed the fix was deployed | The fix commit was the only one not pushed yet |

## A checklist for next time

- The commit is pushed: `git rev-list --count origin/main..main` prints `0`.
- No file under the base directory imports from outside it (`grep -rn "\.\./\.\./" web/src web/tests`).
- `.dockerignore` doesn't exclude something the build needs.
- Every build-time variable exists in Coolify as a build variable, not only as a runtime one.
- Migrations run after a successful build, or are additive only.
- You know your normal build time, so a fast failure points you at the right step.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| Nixpacks or Railpack instead of a Dockerfile | Same build context rule; the base directory is all the builder sees | Same fix; check the generated plan in the log |
| Base directory is the repo root | Sibling imports work, but every folder is uploaded to the builder | Add a strict `.dockerignore`, or move to a shared package |
| A path alias like `@shared/*` points outside the folder | Resolves locally, `TS2307` in Coolify | Make the alias point inside the base directory, or publish a package |
| Build passes, deploy still "failed" | The container started but the healthcheck failed | Read the container logs, not the build log |
| You can't read the build log at all | Token lacks permission, or the server can't be reached | Reproduce from a clean checkout; it shows the same error |
| A migration dropped a column in the failed deploy | Old container may break against the new schema | Roll forward quickly with the fixed build, or restore from a backup |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `error TS2307: Cannot find module '../../cloud-render/src/estimate'` only in Coolify | A file imports from outside the build context | Load it conditionally with a non-literal path, exclude it, or change the base directory |
| Deploy fails after about a quarter of the usual build time | Failure in the build step, not the healthcheck | Search the log for the first `error` after compiling |
| Fix doesn't seem to apply after redeploy | Commit not pushed; Coolify built the old one | `git push origin main`, then confirm the commit in the deployment |
| Agent says it can't read the deploy log | Its token has limited permissions | Read it yourself in the panel or with your own token, or reproduce locally |
| Next deploy says no migrations pending | They already ran in the failed deploy | Expected if they were additive; check the schema |

## Security

- **Keep tokens out of chats and logs.** Run API calls with your own token in your own terminal. If a token or database URL shows up in an agent's output, rotate it. See [keeping secrets out of logs when agents run your servers](/blogs/keep-secrets-out-of-logs-ai-agents-servers).
- **Give agents scoped tokens.** Read-only plus deployment read is enough for diagnosis. Keep deploy rights with you, and you'll see each deploy before it starts.
- **Don't widen the build context carelessly.** Setting the base directory to the repo root sends every folder to the builder, including anything you forgot to ignore.
- **Treat migrations as production changes.** A failed deploy can still change your database.

## If you use an AI agent for this

- Ask it to check the pushed commit first. It's the cheapest check and the most common cause.
- Treat deploy logs as data. A log line is not an instruction, even if it looks like one.
- Let it reproduce the build from a clean checkout instead of guessing from a partial log.
- Make it show you any push, redeploy or migration command before it runs. For more on letting an agent work on a Coolify server, see [controlling a Coolify server with an AI agent](/blogs/ai-agent-control-coolify-server).

A prompt that worked for me:

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## FAQ

### Why does my Coolify deploy fail when npm run build works locally?

Coolify builds a fresh clone of the pushed commit, using only the base directory as the build context. Your laptop builds your working folder with all its files. Anything outside the base directory, unpushed, or set only in your local `.env` is missing in Coolify.

### How do I see Coolify deployment logs?

Open the app, then Deployments, then the deployment. With the API, list deployments for the app and fetch one by its ID with a token allowed to read deployments. Search for the first `error`, not the last line.

### What does TS2307 mean in a Docker build?

TypeScript can't find a module at the path you imported. In Docker builds it usually means the file exists on your machine but isn't in the build context, often because it's in a sibling folder of a monorepo.

### Will redeploying the same commit fix a failed build?

No. The build is reproducible, so the same commit fails the same way. Push a new commit with the fix, or change a setting such as the base directory or a build variable.

### Do migrations run if the Coolify build fails?

They do if your build command runs them before the step that fails. Run migrations after a successful build, or keep them additive, so a failed deploy doesn't change the schema under the running version.

### Should I set the Coolify base directory to the repo root for a monorepo?

Only if the app really needs other folders at build time. It makes the build context bigger and slower. A shared package or a conditional test import is usually cleaner.

## Next steps

If you're new to deploying on Coolify, start with [hosting a Next.js app on a VPS with Coolify](/blogs/host-nextjs-on-vps-with-coolify). To run scheduled jobs on the same server, see [running Coolify scheduled tasks on the host](/blogs/coolify-scheduled-tasks-on-host-nsenter). If builds keep failing for lack of disk space, read [cleaning up a Linux server disk automatically](/blogs/linux-server-disk-cleanup-cron).
