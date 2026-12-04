---
title: 如何在 Mac 上用 AppleScript 和 JavaScript 自动填写网页表单 (Chrome、Comet、Brave)
seoTitle: 如何在 Mac 上用 AppleScript 自动填写网页表单
description: 在已登录的 Chrome 或 Comet 标签页中，从终端驱动多步骤网页表单，只需 AppleScript、几行 JavaScript 和一个 Python 循环。
category: 开发者工具
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: mac applescript 自动填写网页表单
keywords: [applescript 执行 javascript chrome, mac 自动填写网页表单, comet 浏览器自动化, chrome applescript 标签页, allow javascript from apple events, 脚本填写多步骤表单, ai 智能体 浏览器自动化 mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip 录制屏幕时会自动缩放，你可以把这样的自动化运行过程录下来，做成一段简短的演示。
rankizzBlurb: Rankizz 跟踪这类开发者指南在 Google 的排名以及是否被 AI 搜索引用，提供 Web 应用、REST API 和 MCP 服务器。
---

你可以在 macOS 的终端里，驱动自己浏览器中一个多步骤的网页表单，而且就在你已经登录的那个标签页里。Mac 上的 Chromium 浏览器 (Chrome、Comet、Brave、Edge、Arc) 接受 AppleScript 命令：在标签页里打开 URL、读取标题、在页面内执行 JavaScript。再加一个简短的 Python 循环，就得到一个脚本：它在每一步点击"继续"和"提交"，检查确认页面，一旦发现不对劲就立刻停下。

这篇指南写给需要反复填写同一张表单的开发者，例如在同一个招聘网站上申请多个职位、为一批条目提交相同的支持请求，或者为每条记录提交一份内部表单。它来自一次真实的操作：一个 AI 编程智能体从我的 Comet 浏览器里，在一个招聘网站上批量提交了申请。下面的代码是那个脚本整理后的通用版本，只用示例 URL 和按钮文字，没有任何真实账户数据。

![示意图：上方，运行 form_driver.py 的终端通过 osascript 的 execute javascript 把命令发送到 Chrome、Comet 或 Brave 中你已登录的标签页。下方是每个条目的循环：1，打开表单 URL。2，读取标签页标题，确认当前在哪一步。3，点击 Continue 或 Submit。4，检查页面文字。如果出现确认文字，条目标记为 SUBMITTED。如果出现错误或超过 12 步，标记为 STUCK。否则循环回到读取标题，进入下一步。](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## 快速回答

1. 在 Chromium 浏览器中打开 **View > Developer > Allow JavaScript from Apple Events**。
2. 用 AppleScript 按 URL 找到标签页，避免输入到错误的标签页。
3. 用 `execute ... javascript` 在该标签页执行 JavaScript，读取 `document.title` 判断当前步骤。
4. 点击文字完全一致、可见且可用的按钮 (Continue、Submit)，然后等待。
5. 每次点击后读取页面文字。遇到错误信息就停止，只有看到确认文字才记为成功。

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## 我的运行环境

| 项目 | 值 |
| --- | --- |
| 机器 | MacBook，macOS 27 |
| 浏览器 | Comet (基于 Chromium)。同样的命令也适用于 Google Chrome、Brave 和 Microsoft Edge |
| 语言 | Python 3 (仅标准库) 加 `osascript` |
| 表单 | 一个有 4 到 5 步的招聘网站：添加简历、个人资料、可选声明、问题、检查并提交 |
| 执行者 | 终端里的 AI 编程智能体，由它编写并运行脚本 |

## 循环如何工作

整体就是围绕五个小函数的一个循环：

| 函数 | 作用 |
| --- | --- |
| `osa(script)` | 执行一段 AppleScript 并返回输出 |
| `find_tab()` | 找到 URL 位于表单域名下的标签页 |
| `js(code)` | 在该标签页执行 JavaScript，以文本返回结果 |
| `click(label)` | 点击最后一个文字完全一致、可见且可用的按钮 |
| `run(item)` | 为一个条目打开表单，逐步推进，并报告 SUBMITTED 或 STUCK |

不需要 Selenium、Playwright 或浏览器扩展，也不需要在脚本里登录：它直接使用你浏览器中已有的会话。

## 第 1 步：允许来自 Apple Events 的 JavaScript

Chromium 浏览器默认禁止 AppleScript 执行 JavaScript，需要你手动允许。在 Chrome、Comet、Brave 和 Edge 中，开关位于菜单栏：

**View > Developer > Allow JavaScript from Apple Events**

然后在终端里测试。把应用名换成你自己的 (`Comet`、`Brave Browser`、`Microsoft Edge`)：

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

你应该能看到当前标签页的标题。如果得到 `Executing JavaScript through AppleScript is turned off`，说明菜单开关还没打开。第一次运行时，macOS 还会询问是否允许终端控制浏览器。点击"允许"，或者之后在 **系统设置 > 隐私与安全性 > 自动化** 中打开。

## 第 2 步：按 URL 找到正确的标签页

永远不要用"当前活动标签页"。脚本运行时你会切换标签页，下一次点击就会落到错误的页面上。改为按 URL 查找标签页：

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

现在 `TAB` 是类似 `tab 8 of window 1` 的引用。之后的每条命令都指向这个标签页，即使它在后台。

## 第 3 步：执行 JavaScript 并读取当前步骤

AppleScript 字符串需要转义反斜杠和双引号。JavaScript 统一用单引号书写，让辅助函数负责转义：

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

大多数多步骤表单会把步骤名称放在页面标题里，例如 `Questions - Step 3 of 4`。这是判断当前位置最省事的方法。如果你的表单没有这样做，就用 `document.querySelector('h1').innerText` 读取标题。

## 第 4 步：按可见文字点击按钮

按完全一致的按钮文字匹配，跳过隐藏或禁用的按钮，取最后一个匹配项。最后一个通常是表单底部的主操作，而不是固定页头里的副本：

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

`element.click()` 会触发普通的点击事件，所以 React 和 Vue 表单的反应和鼠标点击一样。注意文字必须完全一致，"Submit" 和 "Submit CV" 是两个不同的按钮。

## 第 5 步：逐步推进表单并确认结果

现在是循环。对每个条目：打开它的表单 URL，查看标题，点击当前步骤对应的按钮，每次点击后检查页面。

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

对一组条目运行它，并保存结果：

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

你应该看到每个条目一行：

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

标记为 `STUCK` 的条目需要人工查看。脚本绝不会猜一个它没有的答案。

## 第 6 步：第一份手动填写，其余自动完成

![示意图：从左到右四个框。表单 1 手动填写，上传文件并回答所有问题。接着网站保存你的资料、文件和回答。然后脚本处理表单 2 到 N，它们已经预先填好，脚本只需点击。最后 results.jsonl 为每个条目记录一行。](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

这正是整个方法简单的原因。很多网站在第一次提交后会保存你的资料、上传的文件和常用回答，下次自动预填。所以：

1. 第一份表单自己填 (或者看着智能体填)，包括上传文件和回答所有问题。
2. 检查确认页面。
3. 剩下的交给脚本。每份表单都已预填，脚本只需一路点击。

如果后面的表单出现新的必填问题，第 5 步的错误检查会发现它，并把该条目标记为 `STUCK`，而不是提交一份半成品。

## 第 7 步：让智能体填写第一份表单，再把代码片段保存为脚本

第 6 步说第一份表单要手动填写。你也可以把第一份表单交给终端里的 AI 智能体 (Claude Code、Codex)，自己坐在旁边看。智能体走的是同一条 `osascript` 路线：读取表单，用小段 JavaScript 填写每个字段，并在 Submit 之前停下。每个跑通的片段都会变成一个脚本文件，于是从第 2 份表单开始就是一个循环，而不是一场对话。

![示意图：从左到右。智能体用一段 JavaScript 读取表单 1 的字段。它填写文本框、下拉框、标签和可重复的分区。由人来附加文件并确认 Submit。跑通的片段保存为 js.sh、fill.js 和 pick.sh。之后脚本以循环方式处理表单 2 到 N。](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 按 URL 定位标签页的运行器

智能体最适合使用一个可以反复调用的小命令。这个运行器读取一个 JavaScript 文件，并在 URL 包含表单域名的标签页中执行，所以永远不会跑到错误的标签页：

```bash
# js.sh  (usage: ./js.sh snippet.js)
osascript - "$1" <<'AS'
on run argv
  set js to read POSIX file (item 1 of argv) as «class utf8»
  tell application "Comet"
    repeat with w in windows
      repeat with t in tabs of w
        if URL of t contains "forms.example.com" then return (execute t javascript js)
      end repeat
    end repeat
  end tell
end run
AS
```

把 JavaScript 放在文件里，就完全不用处理引号转义。用 `chmod +x js.sh` 让它可执行。

### 7.2 先读取表单字段

填写之前，先列出每个字段的 id、类型以及是否必填。很多表单构建工具会把字段键放在 `id` 或 `formelement` 属性里：

```javascript
// list-fields.js
(() => [...document.querySelectorAll('input, textarea, [formelement]')]
  .map(e => [
    e.tagName,
    e.type || '',
    e.id || e.getAttribute('formelement') || e.name || '',
    e.required || e.classList.contains('required') ? 'REQ' : '',
  ].join(' | '))
  .join('\n'))()
```

```bash
./js.sh list-fields.js
```

你应该看到每个字段一行，例如 `INPUT | text | /candidate/firstName | REQ`。这份列表就是填写剩余表单的计划。自定义下拉框会显示为没有 `input` 的元素，所以要单独记下它们的 id。

### 7.3 用框架能感知的方式填写文本框

`input.value = 'x'` 会改变你看到的内容，但 Angular、React 和 Vue 表单往往自己保存一份值，根本不知道发生了变化。使用原生的 value setter，并像按键那样触发 `input` 和 `change` 事件：

```javascript
// fill.js
(() => {
  const values = {
    'first-name': 'Alex',
    'last-name': 'Example',
    'city': 'Sample City',
  };
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  return Object.entries(values).map(([id, value]) => {
    const el = document.getElementById(id);
    el.focus();
    setValue.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur();
    return `${id}=${el.value}`;
  }).join('\n');
})()
```

对于 `textarea`，改用 `HTMLTextAreaElement.prototype`。如果这样做之后字段仍然提示为空，它很可能是一个需要真实按键的自动补全框。详见下文"一开始出过的问题"。

### 7.4 在自定义下拉框中选择选项

现代下拉框不是 `select` 元素，而是一个按钮，点开后出现带搜索框和列表的浮层。做法永远是三步：点击触发按钮，在浮层搜索框中输入，点击文字完全一致的选项。由于浮层需要一点时间渲染，把它拆成三次调用并在中间稍作停顿：

```bash
# pick.sh  (usage: ./pick.sh <dropdown id> "<option text>")
ID="$1"; TEXT="$2"
printf '(() => { document.getElementById("%s").click(); return "open"; })()' "$ID" > /tmp/open.js
./js.sh /tmp/open.js; sleep 0.8

printf '(() => {
  const box = document.querySelector(".cdk-overlay-pane input[type=search]");
  if (!box) return "no search";
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  set.call(box, "%s");
  box.dispatchEvent(new Event("input", { bubbles: true }));
  return "typed";
})()' "$TEXT" > /tmp/search.js
./js.sh /tmp/search.js; sleep 0.8

printf '(() => {
  const options = [...document.querySelectorAll("[role=option], [role=treeitem]")];
  const match = options.find(o => o.innerText.trim() === "%s");
  if (!match) return "NO MATCH: " + options.map(o => o.innerText.trim()).join(" | ");
  match.click();
  return "picked";
})()' "$TEXT" > /tmp/pick.js
./js.sh /tmp/pick.js
```

```bash
./pick.sh country "Sample Country"
```

你应该看到 `picked`。如果看到 `NO MATCH`，输出会列出实际的选项，你可以用准确的文字重试。`.cdk-overlay-pane` 选择器适用于 Angular Material 风格的浮层。其他组件库的话，先打开一次下拉框，查看页面找到浮层的 class。

### 7.5 用 Enter 添加标签

技能或关键词字段常常是标签输入框：输入一个词，按 Enter 变成标签。大多数情况下，一个合成的 Enter keydown 就够了：

```javascript
// tags.js
(() => {
  const el = document.getElementById('skills');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  for (const tag of ['TypeScript', 'Python', 'SQL']) {
    set.call(el, tag);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
  }
  return el.closest('[formelement], form').innerText;
})()
```

读取返回的文字，确认每个标签都出现了。

### 7.6 填写可重复的分区：Add、填写、Save、核对

教育经历、工作经历和语言通常是列表。每一条都是同一个小循环：

1. 点击该分区的 **Add** 按钮。
2. 用 `list-fields.js` 列出新字段。它们只在点击 Add 之后才出现。
3. 用 `fill.js` 和 `pick.sh` 填写。
4. 点击这一条的 **Save**。
5. 读取分区文字，确认这一条已经在里面。

日期是最常见的坑。先读取字段的 `placeholder` (例如 `mm/dd/yyyy`)，严格按这个格式输入日期。如果列表视图隐藏了某个值，比如当前工作的开始日期，就用 Edit 打开这一条，把字段读回来再确认。

### 7.7 提交前检查所有必填字段

大多数表单库会给字段加上 `ng-invalid`、`aria-invalid="true"` 或错误类名。列出无效的字段：

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

你希望看到 `all valid`。有时外层包装元素会出现在列表中，而里面的 input 其实没问题，所以这些要手动检查一次。

### 7.8 智能体不能替你做的事

- **附加文件。** 浏览器只有在真实的用户操作下才会打开文件选择器。用 JavaScript 对文件输入框调用 `click()` 不会有任何效果，这是有意为之。要么自己附加一次文件，要么让智能体发送一次真实的鼠标点击，这需要终端拥有辅助功能权限。
- **指望辅助功能权限一直有效。** macOS 可能会收回终端的辅助功能权限，例如在系统更新之后。这时真实点击会悄无声息地失效，系统设置也可能弹出来。JavaScript 路线仍然可用，因为它用的是自动化权限，而不是辅助功能。
- **在你不在场时点击最终的 Submit。** 提交通常无法撤回。让智能体在表单填完后停下，你自己检查，然后再说"提交"。配置得当的智能体本来也会拒绝自行提交。

### 7.9 从一次对话到一个循环

第一份表单完成后，你就有了 `js.sh`、`fill.js`、`pick.sh`、`tags.js` 和 `check.js`，全部在真实表单上测试过。之后每份表单的工作都变成一个短脚本：运行 `list-fields.js`，用该表单的值运行 `fill.js`，为每个下拉框运行 `pick.sh`，运行 `check.js`，然后停下等你检查。如果网站保存了你的资料，大部分字段已经填好，第 5 步的循环只需一路点击。

## 一开始出过的问题

我并不是一开始就用这个脚本。第一次尝试用的是辅助功能自动化：读取窗口的辅助功能树，逐个点击元素。它对链接和普通按钮有效，对其他东西则非常折腾。

- **文件选择器打不开。** 浏览器只有在真实用户操作时才会打开文件选择器。合成的辅助功能操作，以及对 `input type=file` 调用 JavaScript 的 `click()`，都会被有意忽略。第一次上传的解决办法是一次真实的鼠标点击，然后在 macOS 的打开面板中按 `Cmd+Shift+G` 输入文件路径。
- **自动补全框拒绝粘贴的值。** 直接设置文本框的值时文字能显示出来，但点击 Continue 后表单提示 "Please enter an employer"。这类字段只接受真实按键，因为框架监听的是输入事件。改用真实键盘事件输入后就解决了。
- **菜单项匹配到了错误的东西。** 我在整个应用里搜索名为 "2024" 的下拉选项，结果匹配到了浏览器"历史记录"菜单里的一项，它把一篇旧文章加载到表单标签页里，填了一半的表单也丢了。教训：搜索范围始终限定在页面内，或者通过 DOM 操作，绝不要在整个应用里搜索。
- **运行途中切换了标签页。** 早期版本针对的是"最前面窗口的活动标签页"。在我切换到别的标签页之前一切正常。按 URL 查找标签页 (第 2 步) 彻底解决了这个问题。

第一份表单手动完成、网站保存了资料之后，JavaScript 路线让剩下的每份表单都能在一分钟内从开始走到确认页面。

## 特殊情况

| 情况 | 会发生什么 | 怎么做 |
| --- | --- | --- |
| 表单每次都要求上传文件 | `click()` 无法打开文件选择器 | 手动上传一次。大多数网站会把文件保存在你的资料里 |
| 批量运行中会话过期 | 标题变成登录页面，没有按钮能匹配 | 在浏览器中重新登录，只重跑 `STUCK` 的条目 |
| 每页按钮文字不同 | `click()` 返回 `none`，循环卡住 | 传入一组按钮文字，或用 `startsWith` 匹配 |
| 表单在新标签页中打开 | `TAB` 仍指向旧标签页 | 像脚本那样用 `set URL` 直接打开表单 URL |
| 同一域名下有多个标签页 | `find_tab()` 取它看到的最后一个 | 关闭多余的标签页，或匹配更完整的 URL 前缀 |
| 批量运行中途改变主意 | 条目会继续按顺序执行 | 停止脚本，修改列表后重新运行。已完成的条目已在 `results.jsonl` 中 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | 开发者开关未打开 | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | 终端没有自动化权限 | 系统设置 > 隐私与安全性 > 自动化，允许你的终端 |
| JavaScript 没有返回任何内容 | 代码返回了 `undefined`，或页面仍在加载 | 显式返回字符串，打开 URL 后多等一会儿 |
| osascript 报 `Expected end of line` | 双引号或反斜杠没有转义 | JS 中用单引号，并通过 `js()` 辅助函数执行 |
| 点击有效，但表单提示某字段为空 | 该字段忽略代码设置的值 | 用真实按键输入该字段一次，或在第一份表单中手动填写 |
| 脚本点到了错误的标签页 | 针对的是活动标签页 | 使用按 URL 查找的 `find_tab()` |
| 真实点击无效，系统设置弹出 | 终端失去了辅助功能权限 | 在隐私与安全性 > 辅助功能中重新打开，或自己附加文件 |
| `pick.sh` 返回 `NO MATCH` | 选项文字与输入不一致 | 从列出的选项中复制准确文字 |

## 安全

- **用完就关掉开关。** 打开 "Allow JavaScript from Apple Events" 后，Mac 上任何能发送 Apple events 的应用，都能在你已登录的标签页里执行代码。只在需要时打开。
- **不要把个人数据写进脚本。** 让网站保存的资料来存放你的电话、地址和回答。脚本只负责点击按钮，不应携带你的数据。
- **第一次提交前先确认。** 表单提交通常是最终的。自己检查第一份，再让批量运行继续。
- **给每个循环设上限。** 脚本在每个条目 12 步后或遇到任何可见错误时停止。在提交按钮上失控的循环，就会把同一份内容提交十次。
- **遵守网站条款。** 以正常人的速度自动化你自己的重复提交，和抓取数据或批量发送完全不同。保持慢节奏和短列表。

## 如果你用 AI 智能体来做

终端里的智能体 (Claude Code、Codex、Cursor) 可以替你编写并运行这个脚本。一开始就给它划好边界：

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

智能体运行时，最重要的有两点。第一，告诉它绝不要在整个应用的菜单里搜索，只在页面里找。第二，让批量运行在后台进行，想看进度时让它读取 `results.jsonl`，而不是盯着屏幕。

## 常见问题

### AppleScript 能在 Google Chrome 中执行 JavaScript 吗？

能。打开 View > Developer > Allow JavaScript from Apple Events 之后，`tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` 就能运行。同样的命令也适用于 Comet、Brave 和 Microsoft Edge。

### Safari 可以用吗？

Safari 有自己的命令 `do JavaScript "..." in document 1`，并需要打开 Develop > Allow JavaScript from Apple Events。本指南中的标签页查找和循环稍作修改即可沿用。

### 为什么不用 Playwright 或 Selenium？

它们会启动一个独立的浏览器配置文件，需要重新登录，还可能触发机器人检测。AppleScript 直接驱动你正在用的浏览器和现有会话，对于一小批个人任务更简单。

### AI 智能体能第一次就填写表单吗？

能，逐个字段地填写。它用一段 JavaScript 列出字段，用原生 value setter 和输入事件填写文本框，通过浮层选择下拉选项，并在 Submit 之前停下。附加文件和确认提交由你来做。

### 脚本能上传文件吗？

单靠脚本不行。浏览器只在真实用户操作时打开文件选择器。手动上传一次文件，或者用一次真实的鼠标点击，然后在打开面板中输入路径。

### 一直开着 "Allow JavaScript from Apple Events" 安全吗？

关掉更安全。开着的时候，任何能发送 Apple events 的应用都能在你已登录的标签页中执行 JavaScript。批量运行时打开，结束后关闭。

### 怎么知道提交真的成功了？

最后一次点击后检查网站的确认文字，再去网站自己的"我的提交"页面核对。脚本只有在出现确认文字时才记为 SUBMITTED。

## 下一步

- 如果想让智能体完全不用浏览器就调用某个服务，请看 [如何给 AI 智能体一个 API 封装脚本来代替 MCP](/blogs/ai-agent-api-wrapper-script-no-mcp)。
- 一个真实案例：API 缺少某个功能，由浏览器兜底方案补上，请看 [App Store Connect 的浏览器兜底方案](/blogs/app-store-connect-api-iap-territories-browser-fallback)。
- 如果想按计划运行重复任务而不是手动执行，请看 [用 Codex 实现每日邮件自动化](/blogs/codex-daily-email-automation)。

如果你想把这类自动化展示给别人看，[Subclip](subclip:inline-record-automation) 可以录下整个运行过程，并在每次点击时自动缩放。
