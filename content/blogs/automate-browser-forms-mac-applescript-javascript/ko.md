---
title: Mac에서 AppleScript와 JavaScript로 웹 폼을 자동화하는 방법 (Chrome, Comet, Brave)
seoTitle: Mac에서 AppleScript로 웹 폼을 자동화하는 방법
description: 로그인된 Chrome이나 Comet 탭에서 여러 단계의 웹 폼을 터미널로 조작합니다. AppleScript, 약간의 JavaScript, Python 루프면 됩니다.
category: 개발자 도구
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: mac applescript 웹 폼 자동화
keywords: [applescript javascript 실행 chrome, mac 웹 폼 자동화, comet 브라우저 자동화, chrome applescript 탭, allow javascript from apple events, 여러 단계 폼 스크립트, ai 에이전트 브라우저 자동화 mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip은 자동 줌으로 화면을 녹화하므로, 이런 자동화가 실행되는 모습을 찍어 짧은 데모로 만들 수 있습니다.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 Google에서 순위를 얻고 AI 검색에 인용되는지 웹 앱, REST API, MCP 서버로 추적합니다.
---

macOS 터미널에서 내 브라우저의, 이미 로그인된 탭 안에서 여러 단계로 된 웹 폼을 조작할 수 있습니다. Mac의 Chromium 브라우저(Chrome, Comet, Brave, Edge, Arc)는 탭에서 URL을 열고, 제목을 읽고, 그 안에서 JavaScript를 실행하는 AppleScript 명령을 받습니다. 여기에 짧은 Python 루프를 더하면, 단계마다 다음과 제출을 누르고, 확인 페이지를 점검하고, 뭔가 이상하면 바로 멈추는 스크립트가 됩니다.

이 가이드는 같은 폼을 여러 번 채우는 개발자를 위한 글입니다. 예를 들어 한 채용 사이트에서 여러 직무에 지원하거나, 항목 목록마다 같은 지원 요청을 보내거나, 레코드마다 사내 폼을 제출하는 경우입니다. 실제 작업을 바탕으로 썼습니다. AI 코딩 에이전트가 제 Comet 브라우저에서 채용 사이트에 지원서를 한꺼번에 제출했습니다. 아래 코드는 그 스크립트를 정리한 범용 버전입니다. URL과 버튼 이름은 예시이며, 실제 계정 정보는 쓰지 않았습니다.

![다이어그램: 위쪽에서는 form_driver.py를 실행하는 터미널이 osascript의 execute javascript로 Chrome, Comet, Brave의 로그인된 탭에 명령을 보냅니다. 아래쪽은 항목별 루프입니다. 1, 폼 URL을 엽니다. 2, 탭 제목을 읽어 지금 몇 단계인지 확인합니다. 3, Continue 또는 Submit을 누릅니다. 4, 페이지 텍스트를 확인합니다. 확인 문구가 있으면 SUBMITTED로 표시합니다. 오류가 보이거나 12단계가 지나면 STUCK으로 표시합니다. 그 외에는 다음 단계를 위해 다시 제목을 읽습니다.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## 빠른 답변

1. Chromium 브라우저에서 **View > Developer > Allow JavaScript from Apple Events**를 켭니다.
2. AppleScript로 URL을 보고 탭을 찾아, 엉뚱한 탭에 입력하지 않게 합니다.
3. `execute ... javascript`로 그 탭에서 JavaScript를 실행하고 `document.title`을 읽어 현재 단계를 알아냅니다.
4. 이름이 정확히 같은, 보이고 활성화된 버튼(Continue, Submit)을 누르고 기다립니다.
5. 클릭할 때마다 페이지 텍스트를 읽습니다. 오류 메시지가 보이면 멈추고, 확인 문구가 보일 때만 성공으로 기록합니다.

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## 실행 환경

| 항목 | 값 |
| --- | --- |
| 기기 | MacBook, macOS 27 |
| 브라우저 | Comet(Chromium 기반). 같은 명령이 Google Chrome, Brave, Microsoft Edge에서도 동작합니다 |
| 언어 | Python 3(표준 라이브러리만)과 `osascript` |
| 폼 | 4~5단계짜리 채용 사이트: 이력서 추가, 프로필, 선택 항목 공개, 질문, 검토 후 제출 |
| 실행 주체 | 스크립트를 작성하고 실행한 터미널 속 AI 코딩 에이전트 |

## 루프의 동작 방식

전체는 작은 함수 다섯 개를 감싼 루프 하나입니다.

| 함수 | 하는 일 |
| --- | --- |
| `osa(script)` | AppleScript 하나를 실행하고 출력을 돌려줍니다 |
| `find_tab()` | URL이 폼 도메인에 있는 탭을 찾습니다 |
| `js(code)` | 그 탭에서 JavaScript를 실행하고 결과를 텍스트로 돌려줍니다 |
| `click(label)` | 그 텍스트와 정확히 같은, 보이고 활성화된 마지막 버튼을 누릅니다 |
| `run(item)` | 항목 하나의 폼을 열고 단계를 진행한 뒤 SUBMITTED 또는 STUCK을 보고합니다 |

Selenium, Playwright, 브라우저 확장 프로그램은 필요 없습니다. 스크립트에서 로그인할 필요도 없습니다. 브라우저에 이미 있는 세션을 그대로 씁니다.

## 1단계: Apple Events의 JavaScript 허용하기

Chromium 브라우저는 허용하기 전까지 AppleScript의 JavaScript 실행을 막습니다. Chrome, Comet, Brave, Edge에서는 메뉴 막대에 스위치가 있습니다.

**View > Developer > Allow JavaScript from Apple Events**

그다음 터미널에서 테스트합니다. 앱 이름은 자신의 것으로 바꾸세요(`Comet`, `Brave Browser`, `Microsoft Edge`).

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

현재 탭의 제목이 보여야 합니다. `Executing JavaScript through AppleScript is turned off`가 나오면 메뉴 스위치가 아직 꺼져 있는 것입니다. 처음 실행할 때 macOS가 터미널이 브라우저를 제어해도 되는지도 묻습니다. 허용을 누르거나, 나중에 **시스템 설정 > 개인정보 보호 및 보안 > 자동화**에서 켜세요.

## 2단계: URL로 올바른 탭 찾기

"활성 탭"은 절대 쓰지 마세요. 스크립트가 도는 동안 탭을 바꾸게 되고, 다음 클릭이 엉뚱한 페이지로 갑니다. 대신 URL로 탭을 찾습니다.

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

이제 `TAB`은 `tab 8 of window 1` 같은 참조입니다. 이후 모든 명령은 백그라운드에 있어도 이 탭을 향합니다.

## 3단계: JavaScript를 실행하고 단계 읽기

AppleScript 문자열에서는 백슬래시와 큰따옴표를 이스케이프해야 합니다. JavaScript는 작은따옴표로 쓰고, 이스케이프는 헬퍼 함수에 맡기세요.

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

여러 단계로 된 폼 대부분은 페이지 제목에 단계 이름을 넣습니다. 예를 들면 `Questions - Step 3 of 4`입니다. 현재 위치를 아는 가장 싼 방법입니다. 그렇지 않은 폼이라면 `document.querySelector('h1').innerText`로 제목을 읽으세요.

## 4단계: 보이는 이름으로 버튼 누르기

버튼 텍스트를 정확히 비교하고, 숨겨졌거나 비활성화된 버튼은 건너뛰고, 마지막으로 일치한 버튼을 씁니다. 마지막 버튼이 보통 고정 헤더에 있는 복사본이 아니라 폼 아래쪽의 주 동작입니다.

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

`element.click()`은 일반 클릭 이벤트를 발생시키므로 React와 Vue 폼은 마우스로 누를 때와 똑같이 반응합니다. 이름이 정확한지 확인하세요. "Submit"과 "Submit CV"는 다른 버튼입니다.

## 5단계: 폼을 진행하고 결과 확인하기

이제 루프입니다. 항목마다 폼 URL을 열고, 제목을 보고, 그 단계의 버튼을 누르고, 클릭할 때마다 페이지를 확인합니다.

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

항목 목록으로 실행하고 결과를 남깁니다.

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

항목마다 한 줄씩 보여야 합니다.

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

`STUCK`으로 표시된 항목은 사람이 확인해야 합니다. 스크립트는 모르는 답을 추측해서 넣지 않습니다.

## 6단계: 첫 번째는 직접 채우고 나머지를 자동화하기

![다이어그램: 왼쪽에서 오른쪽으로 상자 네 개. 폼 1은 직접 채우며 파일을 올리고 모든 질문에 답합니다. 그다음 사이트가 프로필, 파일, 답변을 저장합니다. 그다음 스크립트가 폼 2부터 N까지 처리하는데, 이미 채워진 상태로 오므로 클릭만 합니다. 마지막으로 results.jsonl에 항목마다 한 줄이 기록됩니다.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

이 방법이 단순해지는 이유가 바로 이 부분입니다. 많은 사이트가 첫 제출 후 프로필, 올린 파일, 기본 답변을 저장해 두고 다음에 미리 채워 줍니다. 그러니:

1. 첫 번째 폼은 직접 채웁니다(또는 에이전트가 하는 것을 지켜봅니다). 파일 업로드와 모든 질문을 포함합니다.
2. 확인 페이지를 점검합니다.
3. 나머지는 스크립트로 실행합니다. 각 폼이 미리 채워진 상태로 오므로 스크립트는 진행만 하면 됩니다.

나중 폼에 새로운 필수 질문이 있으면 5단계의 오류 검사가 잡아내고, 반쯤 된 내용을 제출하는 대신 그 항목을 `STUCK`으로 표시합니다.

## 7단계: 첫 번째 폼은 에이전트에게 맡기고, 그 코드 조각을 스크립트로 저장하기

6단계에서는 첫 번째 폼을 직접 채우라고 했습니다. 그 첫 번째 폼을 터미널의 AI 에이전트(Claude Code, Codex)에게 맡기고 옆에서 지켜볼 수도 있습니다. 에이전트는 같은 `osascript` 경로를 씁니다. 폼을 읽고, 작은 JavaScript 조각으로 각 필드를 채우고, Submit 직전에 멈춥니다. 동작한 조각은 모두 스크립트 파일이 되므로, 폼 2부터는 대화가 아니라 루프로 진행됩니다.

![다이어그램: 왼쪽에서 오른쪽으로. 에이전트가 JavaScript 조각으로 폼 1의 필드를 읽습니다. 텍스트 필드, 드롭다운, 태그, 반복 섹션을 채웁니다. 사람이 파일을 첨부하고 Submit을 확정합니다. 동작한 조각을 js.sh, fill.js, pick.sh로 저장합니다. 그다음 스크립트가 폼 2부터 N까지 루프로 처리합니다.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 URL로 탭을 찾는 실행기

에이전트는 반복해서 부를 수 있는 작은 명령 하나가 있을 때 가장 잘 일합니다. 이 실행기는 JavaScript 파일을 읽어서, URL에 폼 도메인이 들어 있는 탭에서 실행하므로 엉뚱한 탭에 들어가지 않습니다.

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

JavaScript를 파일에 두면 따옴표 이스케이프가 전혀 필요 없습니다. `chmod +x js.sh`로 실행 가능하게 만드세요.

### 7.2 먼저 폼의 필드 읽기

무엇이든 채우기 전에 모든 필드를 id, 종류, 필수 여부와 함께 나열합니다. 많은 폼 빌더가 필드 키를 `id`나 `formelement` 속성에 넣습니다.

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

필드마다 한 줄씩, 예를 들어 `INPUT | text | /candidate/firstName | REQ`처럼 보여야 합니다. 이 목록이 나머지 폼을 채우는 계획이 됩니다. 커스텀 드롭다운은 `input`이 없는 요소로 나오므로 그 id는 따로 적어 두세요.

### 7.3 프레임워크가 알아차리도록 텍스트 필드 채우기

`input.value = 'x'`는 보이는 내용을 바꾸지만, Angular, React, Vue 폼은 값을 따로 보관하는 경우가 많아 변경을 모릅니다. 네이티브 value setter를 쓰고, 키 입력처럼 `input`과 `change` 이벤트를 발생시키세요.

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

`textarea`에는 `HTMLTextAreaElement.prototype`을 쓰세요. 이렇게 해도 필드가 비어 있다고 나오면, 실제 키 입력이 필요한 자동완성 필드일 가능성이 큽니다. 아래 "처음에 잘못된 점"을 참고하세요.

### 7.4 커스텀 드롭다운에서 옵션 고르기

요즘 드롭다운은 `select` 요소가 아닙니다. 검색창과 목록이 있는 오버레이를 여는 버튼입니다. 방법은 항상 같은 세 동작입니다. 트리거를 누르고, 오버레이 검색창에 입력하고, 텍스트가 정확히 같은 옵션을 누릅니다. 오버레이가 그려지는 데 잠깐 걸리므로 짧게 쉬면서 세 번의 호출로 나눕니다.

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

`picked`가 보여야 합니다. `NO MATCH`가 나오면 출력에 실제 옵션이 나열되므로 정확한 텍스트로 다시 시도하면 됩니다. `.cdk-overlay-pane` 선택자는 Angular Material 스타일 오버레이에 맞습니다. 다른 라이브러리라면 드롭다운을 한 번 열고 페이지를 살펴 오버레이 클래스를 찾으세요.

### 7.5 Enter로 태그 추가하기

기술이나 키워드 필드는 단어를 입력하고 Enter를 누르면 태그가 되는 칩 입력인 경우가 많습니다. 대부분은 합성 Enter keydown으로 충분합니다.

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

반환된 텍스트를 읽어 모든 태그가 보이는지 확인하세요.

### 7.6 반복 섹션 채우기: Add, 입력, Save, 확인

학력, 경력, 언어는 보통 목록입니다. 항목마다 같은 작은 루프입니다.

1. 그 섹션의 **Add** 버튼을 누릅니다.
2. `list-fields.js`로 새 필드를 나열합니다. Add를 누른 뒤에야 나타납니다.
3. `fill.js`와 `pick.sh`로 채웁니다.
4. 그 항목의 **Save**를 누릅니다.
5. 섹션 텍스트를 읽어 항목이 들어갔는지 확인합니다.

날짜는 흔한 함정입니다. 먼저 필드의 `placeholder`(예: `mm/dd/yyyy`)를 읽고 정확히 그 형식으로 입력하세요. 현재 직장의 시작일처럼 목록 화면에서 값이 숨겨지면, Edit로 항목을 열어 필드를 다시 읽은 뒤에 믿으세요.

### 7.7 Submit 전에 모든 필수 필드 확인하기

대부분의 폼 라이브러리는 필드에 `ng-invalid`, `aria-invalid="true"`, 또는 오류 클래스를 붙입니다. 유효하지 않은 것을 나열하세요.

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

`all valid`가 나와야 합니다. 안쪽 input은 괜찮은데 바깥 래퍼 요소가 나올 때가 있으니, 그런 것은 한 번 직접 확인하세요.

### 7.8 에이전트가 대신 해 줄 수 없는 일

- **파일 첨부.** 브라우저는 실제 사용자 동작이 있을 때만 파일 선택 창을 엽니다. 파일 입력에 JavaScript `click()`을 해도 일부러 아무 일도 일어나지 않습니다. 직접 한 번 첨부하거나, 에이전트가 실제 마우스 클릭을 보내게 하세요. 후자는 터미널에 손쉬운 사용 권한이 필요합니다.
- **손쉬운 사용 권한이 계속 유지된다고 믿기.** macOS는 업데이트 후 등에 터미널의 손쉬운 사용 권한을 끌 수 있습니다. 그러면 실제 클릭이 조용히 아무 효과도 없고, 시스템 설정이 열릴 수도 있습니다. JavaScript 경로는 손쉬운 사용이 아니라 자동화 권한을 쓰므로 계속 동작합니다.
- **당신 없이 마지막 Submit 누르기.** 제출은 보통 되돌릴 수 없습니다. 폼이 다 채워진 상태에서 에이전트를 멈추게 하고, 직접 확인한 뒤에야 "제출해"라고 말하세요. 잘 설정된 에이전트라면 어차피 혼자 제출하지 않습니다.

### 7.9 대화에서 루프로

첫 번째 폼이 끝나면 `js.sh`, `fill.js`, `pick.sh`, `tags.js`, `check.js`가 생기고, 모두 실제 폼에서 검증된 상태입니다. 이후 폼마다 작업은 짧은 스크립트가 됩니다. `list-fields.js`를 실행하고, 그 폼의 값으로 `fill.js`를 실행하고, 드롭다운마다 `pick.sh`를 실행하고, `check.js`를 실행한 뒤 당신의 검토를 위해 멈춥니다. 사이트가 프로필을 저장했다면 대부분의 필드가 이미 채워져 있고, 5단계 루프는 진행만 합니다.

## 처음에 잘못된 점

처음부터 이 스크립트로 시작하지는 않았습니다. 첫 시도는 손쉬운 사용 자동화였습니다. 창의 손쉬운 사용 트리를 읽고 요소를 하나씩 누르는 방식입니다. 링크와 단순한 버튼에는 통했지만, 나머지는 고생스러웠습니다.

- **파일 선택 창이 열리지 않았습니다.** 브라우저는 실제 사용자 동작이 있을 때만 파일 선택 창을 엽니다. 합성된 손쉬운 사용 동작과 `input type=file`에 대한 JavaScript `click()`은 일부러 무시됩니다. 첫 업로드는 실제 마우스 클릭으로 해결했고, 이어서 macOS 열기 패널에서 `Cmd+Shift+G`를 눌러 파일 경로를 입력했습니다.
- **자동완성 필드가 붙여 넣은 값을 거부했습니다.** 텍스트 필드 값을 직접 설정하면 글자는 보였지만, Continue를 누르면 폼이 "Please enter an employer"라고 했습니다. 이런 필드는 프레임워크가 입력 이벤트를 듣기 때문에 실제 키 입력만 받습니다. 실제 키보드 이벤트로 값을 입력해서 해결했습니다.
- **메뉴 항목이 엉뚱한 것과 일치했습니다.** 앱 전체에서 "2024"라는 드롭다운 옵션을 찾았더니 브라우저 방문 기록 메뉴의 항목과 일치했습니다. 그 바람에 폼 탭에 오래된 글이 열리고 반쯤 채운 폼이 날아갔습니다. 교훈: 검색은 항상 페이지 안으로 한정하거나 DOM으로 하고, 앱 전체를 뒤지지 마세요.
- **실행 중에 탭을 바꿨습니다.** 초기 버전은 "맨 앞 창의 활성 탭"을 대상으로 했습니다. 다른 탭으로 옮기기 전까지는 잘 됐습니다. URL로 탭을 찾는 방식(2단계)으로 완전히 해결했습니다.

첫 번째 폼을 직접 끝내고 사이트가 프로필을 저장한 뒤에는, JavaScript 경로로 남은 폼 하나하나를 시작부터 확인 페이지까지 1분도 안 걸려 처리했습니다.

## 예외 상황

| 상황 | 일어나는 일 | 해야 할 일 |
| --- | --- | --- |
| 폼이 매번 파일 업로드를 요구함 | `click()`으로는 파일 선택 창을 열 수 없음 | 한 번 직접 올리세요. 대부분의 사이트는 파일을 프로필에 남겨 둡니다 |
| 일괄 실행 도중 세션 만료 | 제목이 로그인 페이지로 바뀌고 맞는 버튼이 없음 | 브라우저에서 다시 로그인하고 `STUCK` 항목만 다시 실행하세요 |
| 페이지마다 버튼 텍스트가 다름 | `click()`이 `none`을 반환하고 루프가 멈춤 | 이름 목록을 넘기거나 `startsWith`로 비교하세요 |
| 폼이 새 탭에서 열림 | `TAB`이 여전히 예전 탭을 가리킴 | 스크립트처럼 `set URL`로 폼 URL을 직접 여세요 |
| 같은 도메인의 탭이 여러 개 | `find_tab()`이 마지막으로 본 탭을 씀 | 나머지를 닫거나 더 긴 URL 접두사로 비교하세요 |
| 도중에 마음이 바뀜 | 항목이 순서대로 계속 진행됨 | 스크립트를 멈추고 목록을 고친 뒤 다시 실행하세요. 끝난 항목은 이미 `results.jsonl`에 있습니다 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | 개발자 스위치가 꺼져 있음 | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | 터미널에 자동화 권한이 없음 | 시스템 설정 > 개인정보 보호 및 보안 > 자동화에서 터미널을 허용 |
| JavaScript가 아무것도 반환하지 않음 | 코드가 `undefined`를 반환했거나 페이지가 아직 로딩 중 | 문자열을 명시적으로 반환하고, URL을 연 뒤 더 오래 기다리기 |
| osascript에서 `Expected end of line` | 큰따옴표나 백슬래시가 이스케이프되지 않음 | JS에서는 작은따옴표를 쓰고 `js()` 헬퍼를 거치기 |
| 클릭은 되는데 폼이 필드가 비었다고 함 | 필드가 코드로 넣은 값을 무시함 | 그 필드만 실제 키 입력으로 한 번 입력하거나 첫 폼에서 직접 채우기 |
| 스크립트가 다른 탭을 클릭함 | 활성 탭을 대상으로 함 | URL로 찾는 `find_tab()` 사용 |
| 실제 클릭이 안 되고 시스템 설정이 열림 | 터미널이 손쉬운 사용 권한을 잃음 | 개인정보 보호 및 보안 > 손쉬운 사용에서 다시 켜거나 파일을 직접 첨부 |
| `pick.sh`에서 `NO MATCH` | 옵션 텍스트가 입력과 다름 | 나열된 옵션에서 정확한 텍스트를 복사 |

## 보안

- **끝나면 스위치를 끄세요.** "Allow JavaScript from Apple Events"가 켜져 있는 동안에는 Apple events를 보낼 수 있는 Mac의 모든 앱이 로그인된 탭에서 코드를 실행할 수 있습니다. 필요할 때만 켜 두세요.
- **개인 정보를 스크립트에 넣지 마세요.** 전화번호, 주소, 답변은 사이트에 저장된 프로필이 들고 있게 하세요. 스크립트는 버튼만 눌러야 하고, 당신의 데이터를 들고 다니면 안 됩니다.
- **첫 제출 전에 확인하세요.** 폼 제출은 보통 되돌릴 수 없습니다. 첫 번째는 직접 확인하고, 그다음 일괄 실행을 돌리세요.
- **모든 루프에 상한을 두세요.** 스크립트는 항목당 12단계 후, 또는 눈에 보이는 오류가 있으면 멈춥니다. 제출 버튼에서 폭주하는 루프는 같은 내용을 열 번 보내는 지름길입니다.
- **사이트 약관을 지키세요.** 내 반복 제출을 사람 속도로 자동화하는 것은 스크래핑이나 대량 발송과 전혀 다릅니다. 속도는 느리게, 목록은 짧게 유지하세요.

## AI 에이전트로 할 때

터미널의 에이전트(Claude Code, Codex, Cursor)가 이 스크립트를 대신 작성하고 실행할 수 있습니다. 처음부터 경계를 정해 주세요.

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

에이전트가 실행할 때 가장 중요한 것은 두 가지입니다. 첫째, 앱 전체 메뉴는 절대 검색하지 말고 페이지 안에서만 찾으라고 말하세요. 둘째, 일괄 실행은 백그라운드에서 돌리고, 진행 상황이 궁금할 때는 화면을 보는 대신 `results.jsonl`을 읽어 달라고 하세요.

## 자주 묻는 질문

### AppleScript로 Google Chrome에서 JavaScript를 실행할 수 있나요?

네. View > Developer > Allow JavaScript from Apple Events를 켜면 `tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"`이 동작합니다. 같은 명령이 Comet, Brave, Microsoft Edge에서도 동작합니다.

### Safari에서도 되나요?

Safari에는 자체 명령 `do JavaScript "..." in document 1`이 있고, Develop > Allow JavaScript from Apple Events가 필요합니다. 이 가이드의 탭 찾기와 루프는 조금만 바꾸면 그대로 쓸 수 있습니다.

### 왜 Playwright나 Selenium을 쓰지 않나요?

그 도구들은 별도의 브라우저 프로필을 띄우므로 다시 로그인해야 하고 봇 검사에 걸릴 수 있습니다. AppleScript는 지금 쓰는 브라우저를 기존 세션 그대로 조작하므로, 짧은 개인 작업에는 더 간단합니다.

### AI 에이전트가 처음 보는 폼을 채울 수 있나요?

네, 필드 하나씩 채웁니다. JavaScript 조각으로 필드를 나열하고, 네이티브 value setter와 입력 이벤트로 텍스트 필드를 채우고, 오버레이를 통해 드롭다운 옵션을 고르고, Submit 직전에 멈춥니다. 파일 첨부와 제출 확정은 직접 하세요.

### 스크립트로 파일을 올릴 수 있나요?

스크립트만으로는 안 됩니다. 브라우저는 실제 사용자 동작이 있을 때만 파일 선택 창을 엽니다. 파일을 한 번 직접 올리거나, 실제 마우스 클릭을 쓰고 열기 패널에 경로를 입력하세요.

### "Allow JavaScript from Apple Events"를 켜 둬도 안전한가요?

꺼 두는 편이 더 안전합니다. 켜져 있는 동안에는 Apple events를 보낼 수 있는 모든 앱이 로그인된 탭에서 JavaScript를 실행할 수 있습니다. 일괄 작업 동안만 켜고 끝나면 끄세요.

### 제출이 정말 됐는지 어떻게 알 수 있나요?

마지막 클릭 후 사이트의 확인 문구를 확인하고, 사이트의 "내 제출 내역" 페이지도 확인하세요. 스크립트는 확인 문구가 나타날 때만 SUBMITTED로 기록합니다.

## 다음 단계

- 브라우저 없이 에이전트가 서비스를 호출하게 하고 싶다면 [MCP 대신 AI 에이전트에게 API 래퍼 스크립트를 주는 방법](/blogs/ai-agent-api-wrapper-script-no-mcp)을 보세요.
- API에 기능이 빠져 있어 브라우저 대안으로 메운 실제 사례는 [App Store Connect 브라우저 대안](/blogs/app-store-connect-api-iap-territories-browser-fallback)에서 읽을 수 있습니다.
- 반복 작업을 손이 아니라 일정에 맞춰 돌리려면 [Codex로 하는 매일 이메일 자동화](/blogs/codex-daily-email-automation)를 보세요.

이런 자동화를 누군가에게 보여 주고 싶다면 [Subclip](subclip:inline-record-automation)으로 클릭마다 자동 줌을 넣어 실행 과정을 녹화할 수 있습니다.
