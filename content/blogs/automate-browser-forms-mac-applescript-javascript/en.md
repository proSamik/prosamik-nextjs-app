---
title: How to Automate Browser Forms on Mac with AppleScript and JavaScript (Chrome, Comet, Brave)
seoTitle: How to Automate Browser Forms on Mac with AppleScript
description: Drive multi-step web forms in your own signed-in Chrome or Comet tab from the terminal, with AppleScript, a few lines of JavaScript and a Python loop.
category: Developer tools
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T08:37:01+05:30
order: 147
readTime: 14 min
primaryKeyword: automate browser forms mac applescript
keywords: [applescript execute javascript chrome, automate web forms mac, comet browser automation, chrome applescript tab, allow javascript from apple events, fill multi step form script, ai agent browser automation mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip records your screen with automatic zoom, so you can capture an automation like this one running and turn it into a short demo.
rankizzBlurb: Rankizz tracks whether developer guides like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

You can drive a multi-step web form in your own browser, in the tab where you are already signed in, from a terminal on macOS. Chromium browsers on Mac (Chrome, Comet, Brave, Edge, Arc) accept AppleScript commands that open a URL in a tab, read its title and run JavaScript inside it. Add a short Python loop and you have a script that clicks Continue and Submit through every step, checks the confirmation page, and stops the moment something looks wrong.

This guide is for developers who repeat the same form many times, for example applying to several roles on one careers site, filing the same support request for a list of items, or submitting an internal form per record. It is written from a real run: I had an AI coding agent submit a batch of applications on a careers site from my own Comet browser. The code below is a cleaned-up, generic version of that script. It uses placeholder URLs and labels, never real account data.

![Diagram: top row, a terminal running form_driver.py sends commands through osascript with execute javascript into your signed-in tab in Chrome, Comet or Brave. Bottom row, the loop for each item: 1, open the form URL. 2, read the tab title to see which step you are on. 3, click Continue or Submit. 4, check the page text. If the confirmation text is there the item is marked SUBMITTED. If an error shows or 12 steps pass it is marked STUCK. Otherwise the loop goes back to reading the title for the next step.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## Quick answer

1. Turn on **View > Developer > Allow JavaScript from Apple Events** in your Chromium browser.
2. Find the tab by URL with AppleScript, so you never type into the wrong one.
3. Run JavaScript in that tab with `execute ... javascript`, and read `document.title` to know which step you are on.
4. Click the visible, enabled button with the exact label (Continue, Submit) and wait.
5. Read the page text after each click. Stop on an error message, and record success only when you see the confirmation text.

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## What I ran this on

| Item | Value |
| --- | --- |
| Machine | MacBook, macOS 27 |
| Browser | Comet (Chromium based). Same commands work in Google Chrome, Brave and Microsoft Edge |
| Language | Python 3 (standard library only) plus `osascript` |
| Form | A careers site with 4 to 5 steps: add CV, profile, optional disclosure, questions, review and submit |
| Driver | An AI coding agent in the terminal that wrote and ran the script |

## How the loop works

The whole thing is one loop around five small functions:

| Function | What it does |
| --- | --- |
| `osa(script)` | Runs one AppleScript and returns its output |
| `find_tab()` | Finds the tab whose URL is on your form's domain |
| `js(code)` | Runs JavaScript in that tab and returns the result as text |
| `click(label)` | Clicks the last visible, enabled button with that exact text |
| `run(item)` | Opens the form for one item, steps through it and reports SUBMITTED or STUCK |

You do not need Selenium, Playwright or a browser extension. You also do not need to log in from the script: it uses the browser session you already have.

## Step 1: Turn on JavaScript from Apple Events

Chromium browsers block AppleScript from running JavaScript unless you allow it. In Chrome, Comet, Brave and Edge the switch is in the menu bar:

**View > Developer > Allow JavaScript from Apple Events**

Then test from a terminal. Replace the app name with yours (`Comet`, `Brave Browser`, `Microsoft Edge`):

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

You should see the title of the current tab. If you get `Executing JavaScript through AppleScript is turned off`, the menu switch is still off. The first time, macOS also asks whether your terminal may control the browser. Click Allow, or enable it later in **System Settings > Privacy & Security > Automation**.

## Step 2: Find the right tab by URL

Never use "the active tab". You will switch tabs while the script runs, and the next click lands on the wrong page. Look the tab up by its URL instead:

```python
# form_driver.py (simplified on purpose)
import subprocess

APP = "Comet"                      # or "Google Chrome", "Brave Browser"
DOMAIN = "forms.example.com"       # the site your form lives on

def osa(script: str) -> str:
    r = subprocess.run(["osascript", "-e", script], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

def find_tab() -> str:
    windows = int(osa(f'tell application "{APP}" to count windows'))
    for w in range(1, windows + 1):
        tabs = int(osa(f'tell application "{APP}" to count tabs of window {w}'))
        for t in range(tabs, 0, -1):
            url = osa(f'tell application "{APP}" to get URL of tab {t} of window {w}')
            if DOMAIN in url:
                return f"tab {t} of window {w}"
    raise SystemExit(f"Open a tab on {DOMAIN} first")

TAB = find_tab()
```

`TAB` is now a reference like `tab 8 of window 1`. Every later command targets that tab, even if it is in the background.

## Step 3: Run JavaScript and read the step

AppleScript strings need backslashes and double quotes escaped. Keep your JavaScript on single quotes and let a helper do the escaping:

```python
# form_driver.py (continued)
def js(code: str) -> str:
    code = code.replace("\\", "\\\\").replace('"', '\\"')
    return osa(f'tell application "{APP}" to execute {TAB} javascript "{code}"')

def title() -> str:
    return osa(f'tell application "{APP}" to get title of {TAB}')

def page_text(limit: int = 2000) -> str:
    return js(f"document.body.innerText.slice(0, {limit})")

def open_url(url: str) -> None:
    osa(f'tell application "{APP}" to set URL of {TAB} to "{url}"')
```

Most multi-step forms put the step name in the page title, for example `Questions - Step 3 of 4`. That is the cheapest way to know where you are. If yours does not, read a heading with `document.querySelector('h1').innerText`.

## Step 4: Click buttons by their visible label

Match the exact button text, skip hidden or disabled buttons, and take the last match. The last one is usually the main action at the bottom of the form, not a copy in a sticky header:

```python
# form_driver.py (continued)
def click(label: str) -> bool:
    result = js(f"""(() => {{
      const buttons = [...document.querySelectorAll('button')]
        .filter(b => b.innerText.trim() === '{label}' && !b.disabled && b.offsetParent);
      if (!buttons.length) return 'none';
      buttons[buttons.length - 1].click();
      return 'clicked';
    }})()""")
    return result == "clicked"
```

`element.click()` fires a normal click event, so React and Vue forms react to it the same way they react to your mouse. Check that the label is exact. "Submit" and "Submit CV" are different buttons.

## Step 5: Step through the form and confirm

Now the loop. For every item: open its form URL, look at the title, click the button for that step, and check the page after each click.

```python
# form_driver.py (continued)
import json, sys, time

FORM_URL = "https://forms.example.com/apply/{item}"
SUBMIT_STEPS = ("Review",)              # titles where the button should be Submit
SUCCESS_TEXT = ("has been submitted", "Thank you")

def errors() -> str:
    return js("""[...document.querySelectorAll('[role=alert], [class*=error]')]
      .map(e => e.innerText.trim()).filter(Boolean).slice(0, 3).join(' | ')""")

def run(item: str) -> dict:
    open_url(FORM_URL.format(item=item))
    log = []
    for _ in range(12):                       # hard cap so it can never loop forever
        time.sleep(4)
        text = page_text()
        if any(s in text for s in SUCCESS_TEXT):
            return {"item": item, "result": "SUBMITTED", "log": log}
        step = title()
        label = "Submit" if any(s in step for s in SUBMIT_STEPS) else "Continue"
        clicked = click(label)
        log.append(f"{step[:40]} -> {label if clicked else 'no button'}")
        time.sleep(2)
        if err := errors():
            return {"item": item, "result": "STUCK", "error": err, "log": log}
    return {"item": item, "result": "STUCK", "log": log}

if __name__ == "__main__":
    for item in sys.argv[1:]:
        print(json.dumps(run(item)), flush=True)
```

Run it for a list of items and keep the results:

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

You should see one line per item:

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

Anything marked `STUCK` needs a human look. The script never guesses an answer it does not have.

## Step 6: Fill the first one by hand, then automate the rest

![Diagram: four boxes from left to right. Form 1 by hand, where you upload the file and answer every question. Then the site saves your profile, file and answers. Then the script runs forms 2 to N, which arrive pre-filled, so it only clicks. Finally results.jsonl gets one line per item.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

This is the part that makes the whole approach simple. Many sites save your profile, uploaded files and standard answers after the first submission, and pre-fill them next time. So:

1. Do the first form yourself (or with an agent watching), including file uploads and every question.
2. Check the confirmation page.
3. Run the script for the rest. Each form now arrives pre-filled, and the script only has to click through.

If a later form has a new required question, the error check in Step 5 catches it and marks that item `STUCK` instead of submitting something half done.

## What went wrong first

I did not start with this script. The first attempt used accessibility automation: reading the window's accessibility tree and pressing elements one by one. It worked for links and plain buttons, and it was painful for the rest.

- **The file picker would not open.** Browsers only open a file chooser for a real user gesture. Synthetic accessibility presses and JavaScript `click()` on an `input type=file` are ignored on purpose. The fix for the first upload was a real mouse click, followed by `Cmd+Shift+G` in the macOS open panel to type the file path.
- **Autocomplete boxes rejected pasted values.** Setting a text field's value directly showed the text, but the form said "Please enter an employer" on Continue. Those fields only accept real keystrokes, because the framework listens for input events. Typing the value with real key events fixed it.
- **A menu item matched the wrong thing.** I searched for a dropdown option titled "2024" across the whole app. It matched an entry in the browser's History menu, which loaded an old article into the form tab and threw away the half-filled form. Lesson: always scope searches to the page, or work through the DOM, never across the whole app.
- **The user switched tabs mid-run.** The early version targeted "the active tab of the front window". It worked until I switched to another tab. Finding the tab by URL (Step 2) fixed it for good.

Once the first form was done by hand and the site had saved the profile, the JavaScript route took each remaining form from start to the confirmation page in under a minute.

## Edge cases

| Case | What happens | What to do |
| --- | --- | --- |
| Form needs a file upload every time | `click()` cannot open the file picker | Upload once by hand. Most sites keep the file on your profile for later forms |
| Session expires mid-batch | Title changes to a sign-in page, no button matches | Sign in again in the browser, then rerun only the `STUCK` items |
| Button text differs per page | `click()` returns `none` and the loop stalls | Pass a list of labels, or match with `startsWith` |
| Form opens in a new tab | `TAB` still points at the old one | Open the form URL directly with `set URL`, as the script does |
| Several tabs on the same domain | `find_tab()` takes the last one it sees | Close the extras, or match a fuller URL prefix |
| You change your mind mid-batch | Items keep going in order | Kill the script, edit the list, rerun. Finished items are already in `results.jsonl` |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | Developer switch is off | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | Terminal lacks Automation permission | System Settings > Privacy & Security > Automation, allow your terminal |
| JavaScript returns nothing | Code returned `undefined`, or the page was still loading | Return a string explicitly, and sleep longer after opening a URL |
| `Expected end of line` from osascript | A double quote or backslash was not escaped | Use single quotes in JS and the `js()` helper |
| Clicks work but the form says a field is empty | Field ignores programmatic values | Type that field once with real keystrokes, or fill it in the first form by hand |
| Script clicked in the wrong tab | Targeted the active tab | Use `find_tab()` by URL |

## Security

- **Turn the switch off when you are done.** "Allow JavaScript from Apple Events" lets any app on your Mac that can send Apple events run code in your signed-in tabs. Leave it on only while you need it.
- **Keep personal data out of the script.** Let the site's saved profile hold your phone number, address and answers. The script should only click buttons, not carry your data around.
- **Confirm before the first submit.** Submitting a form is usually final. Review the first one yourself, then let the batch run.
- **Cap every loop.** The script stops after 12 steps per item and on any visible error. A runaway loop on a submit button is how you send the same thing ten times.
- **Respect the site's terms.** Automating your own repetitive submissions at human speed is very different from scraping or mass sending. Keep the pace slow and the list small.

## If you use an AI agent for this

An agent in your terminal (Claude Code, Codex, Cursor) can write and run this script for you. Give it the boundaries up front:

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

Two things matter most when an agent runs it. First, tell it never to search menus across the whole app, only the page. Second, run the batch in the background and ask it to read `results.jsonl` when you want progress, instead of watching the screen.

## FAQ

### Can AppleScript run JavaScript in Google Chrome?

Yes. `tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` works once you enable View > Developer > Allow JavaScript from Apple Events. The same command works in Comet, Brave and Microsoft Edge.

### Does this work in Safari?

Safari has its own command, `do JavaScript "..." in document 1`, and needs Develop > Allow JavaScript from Apple Events. The tab lookup and loop in this guide carry over with small changes.

### Why not use Playwright or Selenium?

They start a separate browser profile, so you have to sign in again and may hit bot checks. AppleScript drives the browser you already use, with your existing session, which is simpler for a short personal batch.

### Can the script upload files?

Not by itself. Browsers only open the file picker for a real user gesture. Upload the file once by hand, or use a real mouse click and type the path into the open panel.

### Is it safe to leave "Allow JavaScript from Apple Events" on?

It is safer off. While it is on, any app that can send Apple events can run JavaScript in your signed-in tabs. Turn it on for the batch and off afterwards.

### How do I know a submission really went through?

Check for the site's confirmation text after the final click, and then check the site's own "my submissions" page. The script records SUBMITTED only when the confirmation text appears.

## Next steps

- If you want an agent to call a service without a browser at all, see [how to give an AI agent an API wrapper script instead of MCP](/blogs/ai-agent-api-wrapper-script-no-mcp).
- For a real case where the API was missing a feature and a browser fallback filled the gap, read [the App Store Connect browser fallback](/blogs/app-store-connect-api-iap-territories-browser-fallback).
- To run a repetitive task on a schedule instead of by hand, see [daily email automation with Codex](/blogs/codex-daily-email-automation).

If you want to show this kind of automation to someone, [Subclip](subclip:inline-record-automation) can record the run with automatic zoom on each click.
