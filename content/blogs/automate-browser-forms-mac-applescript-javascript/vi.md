---
title: Cách tự động điền biểu mẫu web trên Mac bằng AppleScript và JavaScript (Chrome, Comet, Brave)
seoTitle: Cách tự động hóa biểu mẫu web trên Mac bằng AppleScript
description: Điều khiển biểu mẫu nhiều bước trong tab Chrome hoặc Comet đã đăng nhập ngay từ terminal, với AppleScript, một ít JavaScript và một vòng lặp Python.
category: Công cụ cho lập trình viên
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: tự động hóa biểu mẫu web mac applescript
keywords: [applescript chạy javascript chrome, tự động điền biểu mẫu web mac, tự động hóa trình duyệt comet, tab chrome applescript, allow javascript from apple events, điền biểu mẫu nhiều bước bằng script, ai agent tự động hóa trình duyệt mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip quay màn hình với zoom tự động, nên bạn có thể ghi lại một quy trình tự động như thế này khi đang chạy và biến nó thành một bản demo ngắn.
rankizzBlurb: Rankizz theo dõi xem các hướng dẫn cho lập trình viên như bài này có lên hạng Google và được AI search trích dẫn không, với web app, REST API và MCP server.
---

Bạn có thể điều khiển một biểu mẫu web nhiều bước ngay trong trình duyệt của mình, ở đúng tab bạn đã đăng nhập, từ terminal trên macOS. Các trình duyệt Chromium trên Mac (Chrome, Comet, Brave, Edge, Arc) nhận lệnh AppleScript để mở một URL trong tab, đọc tiêu đề và chạy JavaScript bên trong. Thêm một vòng lặp Python ngắn là bạn có một script bấm Tiếp tục và Gửi qua từng bước, kiểm tra trang xác nhận và dừng ngay khi có gì đó không ổn.

Hướng dẫn này dành cho lập trình viên phải điền cùng một biểu mẫu nhiều lần, ví dụ ứng tuyển nhiều vị trí trên cùng một trang tuyển dụng, gửi cùng một yêu cầu hỗ trợ cho một danh sách mục, hoặc nộp một biểu mẫu nội bộ cho mỗi bản ghi. Bài viết dựa trên một lần chạy thật: một AI agent lập trình đã gửi một loạt hồ sơ ứng tuyển trên một trang tuyển dụng từ trình duyệt Comet của tôi. Đoạn code dưới đây là phiên bản đã làm gọn và tổng quát hóa của script đó. Nó chỉ dùng URL và nhãn mẫu, không bao giờ dùng dữ liệu tài khoản thật.

![Sơ đồ: hàng trên, một terminal chạy form_driver.py gửi lệnh qua osascript với execute javascript vào tab đã đăng nhập trong Chrome, Comet hoặc Brave. Hàng dưới là vòng lặp cho mỗi mục: 1, mở URL biểu mẫu. 2, đọc tiêu đề tab để biết đang ở bước nào. 3, bấm Continue hoặc Submit. 4, kiểm tra nội dung trang. Nếu có dòng xác nhận, mục được đánh dấu SUBMITTED. Nếu xuất hiện lỗi hoặc đã qua 12 bước, mục được đánh dấu STUCK. Nếu không, vòng lặp quay lại đọc tiêu đề cho bước tiếp theo.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## Trả lời nhanh

1. Bật **View > Developer > Allow JavaScript from Apple Events** trong trình duyệt Chromium của bạn.
2. Tìm tab theo URL bằng AppleScript để không bao giờ gõ nhầm tab.
3. Chạy JavaScript trong tab đó bằng `execute ... javascript` và đọc `document.title` để biết đang ở bước nào.
4. Bấm nút đang hiển thị, đang bật, có nhãn khớp chính xác (Continue, Submit) rồi chờ.
5. Đọc nội dung trang sau mỗi lần bấm. Dừng lại khi có thông báo lỗi, và chỉ ghi nhận thành công khi thấy dòng xác nhận.

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## Môi trường tôi đã chạy

| Mục | Giá trị |
| --- | --- |
| Máy | MacBook, macOS 27 |
| Trình duyệt | Comet (nền Chromium). Các lệnh tương tự chạy được trên Google Chrome, Brave và Microsoft Edge |
| Ngôn ngữ | Python 3 (chỉ thư viện chuẩn) cùng `osascript` |
| Biểu mẫu | Một trang tuyển dụng có 4 đến 5 bước: thêm CV, hồ sơ, phần khai báo tùy chọn, câu hỏi, xem lại và gửi |
| Người chạy | Một AI agent lập trình trong terminal, đã viết và chạy script |

## Vòng lặp hoạt động thế nào

Toàn bộ chỉ là một vòng lặp quanh năm hàm nhỏ:

| Hàm | Việc nó làm |
| --- | --- |
| `osa(script)` | Chạy một AppleScript và trả về kết quả |
| `find_tab()` | Tìm tab có URL thuộc tên miền của biểu mẫu |
| `js(code)` | Chạy JavaScript trong tab đó và trả kết quả dạng văn bản |
| `click(label)` | Bấm nút cuối cùng đang hiển thị, đang bật, có đúng nhãn đó |
| `run(item)` | Mở biểu mẫu cho một mục, đi qua các bước và báo SUBMITTED hoặc STUCK |

Bạn không cần Selenium, Playwright hay tiện ích trình duyệt. Bạn cũng không cần đăng nhập trong script: nó dùng phiên đăng nhập có sẵn trong trình duyệt.

## Bước 1: Cho phép JavaScript từ Apple Events

Trình duyệt Chromium chặn AppleScript chạy JavaScript cho đến khi bạn cho phép. Trong Chrome, Comet, Brave và Edge, công tắc nằm ở thanh menu:

**View > Developer > Allow JavaScript from Apple Events**

Sau đó thử từ terminal. Thay tên ứng dụng bằng tên của bạn (`Comet`, `Brave Browser`, `Microsoft Edge`):

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

Bạn sẽ thấy tiêu đề của tab hiện tại. Nếu nhận được `Executing JavaScript through AppleScript is turned off`, công tắc trong menu vẫn đang tắt. Lần đầu, macOS cũng hỏi terminal có được điều khiển trình duyệt không. Bấm Cho phép, hoặc bật sau trong **Cài đặt hệ thống > Quyền riêng tư & Bảo mật > Tự động hóa**.

## Bước 2: Tìm đúng tab theo URL

Đừng bao giờ dùng "tab đang hoạt động". Bạn sẽ chuyển tab trong lúc script chạy, và lần bấm tiếp theo sẽ rơi vào trang khác. Hãy tìm tab theo URL:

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

Giờ `TAB` là một tham chiếu như `tab 8 of window 1`. Mọi lệnh sau đó đều nhắm vào tab này, kể cả khi nó ở chế độ nền.

## Bước 3: Chạy JavaScript và đọc bước hiện tại

Chuỗi AppleScript cần thoát dấu gạch chéo ngược và dấu nháy kép. Hãy viết JavaScript bằng nháy đơn và để một hàm phụ trợ lo việc thoát ký tự:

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

Phần lớn biểu mẫu nhiều bước đặt tên bước vào tiêu đề trang, ví dụ `Questions - Step 3 of 4`. Đó là cách rẻ nhất để biết bạn đang ở đâu. Nếu biểu mẫu của bạn không làm vậy, hãy đọc tiêu đề bằng `document.querySelector('h1').innerText`.

## Bước 4: Bấm nút theo nhãn hiển thị

So khớp chính xác nội dung nút, bỏ qua nút ẩn hoặc bị vô hiệu hóa, và lấy kết quả khớp cuối cùng. Nút cuối thường là hành động chính ở cuối biểu mẫu, không phải bản sao trên thanh đầu trang cố định:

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

`element.click()` tạo một sự kiện click bình thường, nên biểu mẫu React và Vue phản ứng giống như khi bạn dùng chuột. Hãy kiểm tra nhãn khớp chính xác. "Submit" và "Submit CV" là hai nút khác nhau.

## Bước 5: Đi qua biểu mẫu và xác nhận

Giờ là vòng lặp. Với mỗi mục: mở URL biểu mẫu, xem tiêu đề, bấm nút của bước đó và kiểm tra trang sau mỗi lần bấm.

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

Chạy cho một danh sách mục và lưu kết quả:

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

Bạn sẽ thấy mỗi mục một dòng:

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

Mục nào bị đánh dấu `STUCK` cần người xem lại. Script không bao giờ đoán một câu trả lời mà nó không có.

## Bước 6: Điền biểu mẫu đầu tiên bằng tay, tự động hóa phần còn lại

![Sơ đồ: bốn hộp từ trái sang phải. Biểu mẫu 1 điền bằng tay, bạn tải tệp lên và trả lời mọi câu hỏi. Sau đó trang web lưu hồ sơ, tệp và câu trả lời của bạn. Sau đó script chạy các biểu mẫu 2 đến N, vốn đã được điền sẵn, nên nó chỉ bấm nút. Cuối cùng results.jsonl nhận một dòng cho mỗi mục.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

Đây là phần khiến cả cách làm trở nên đơn giản. Nhiều trang lưu hồ sơ, tệp đã tải lên và các câu trả lời quen thuộc của bạn sau lần gửi đầu tiên, rồi điền sẵn ở lần sau. Vì vậy:

1. Tự điền biểu mẫu đầu tiên (hoặc để agent làm trong khi bạn theo dõi), gồm cả tải tệp và mọi câu hỏi.
2. Kiểm tra trang xác nhận.
3. Chạy script cho phần còn lại. Mỗi biểu mẫu giờ đã được điền sẵn, script chỉ cần đi qua các bước.

Nếu một biểu mẫu sau có câu hỏi bắt buộc mới, phần kiểm tra lỗi ở Bước 5 sẽ phát hiện và đánh dấu mục đó là `STUCK` thay vì gửi một bản điền dở.

## Bước 7: Để agent điền biểu mẫu đầu tiên, rồi lưu các đoạn code thành script

Bước 6 nói hãy điền biểu mẫu đầu tiên bằng tay. Bạn cũng có thể giao biểu mẫu đầu tiên cho một AI agent trong terminal (Claude Code, Codex) và ngồi cạnh theo dõi. Agent dùng cùng con đường `osascript`: đọc biểu mẫu, điền từng trường bằng một đoạn JavaScript nhỏ, và dừng trước Submit. Mỗi đoạn chạy được sẽ trở thành một tệp script, nên từ biểu mẫu 2 trở đi mọi thứ chạy như một vòng lặp thay vì một cuộc trò chuyện.

![Sơ đồ: từ trái sang phải. Agent đọc các trường của biểu mẫu 1 bằng một đoạn JavaScript. Nó điền ô văn bản, danh sách thả xuống, thẻ và các phần lặp lại. Một người đính kèm tệp và xác nhận Submit. Các đoạn code chạy được lưu thành js.sh, fill.js và pick.sh. Sau đó các script chạy biểu mẫu 2 đến N như một vòng lặp.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 Trình chạy nhắm vào tab theo URL

Agent làm việc tốt nhất với một lệnh nhỏ có thể gọi đi gọi lại. Trình chạy này đọc một tệp JavaScript và chạy nó trong tab có URL chứa tên miền của biểu mẫu, nên không bao giờ rơi vào nhầm tab:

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

Để JavaScript trong tệp nghĩa là không phải thoát dấu nháy nữa. Cấp quyền chạy bằng `chmod +x js.sh`.

### 7.2 Đọc các trường của biểu mẫu trước

Trước khi điền gì, hãy liệt kê mọi trường cùng id, loại và việc có bắt buộc hay không. Nhiều công cụ tạo biểu mẫu đặt khóa trường trong `id` hoặc thuộc tính `formelement`:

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

Bạn sẽ thấy mỗi trường một dòng, ví dụ `INPUT | text | /candidate/firstName | REQ`. Danh sách đó là kế hoạch cho phần còn lại của biểu mẫu. Danh sách thả xuống tùy biến hiện ra như phần tử không có `input`, nên hãy ghi id của chúng riêng.

### 7.3 Điền ô văn bản sao cho framework nhận ra

Gán `input.value = 'x'` thay đổi thứ bạn nhìn thấy, nhưng biểu mẫu Angular, React và Vue thường giữ bản sao giá trị riêng và không hề biết. Hãy dùng setter value gốc và phát sự kiện `input` và `change`, giống như một lần gõ phím:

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

Với `textarea`, dùng `HTMLTextAreaElement.prototype`. Nếu sau đó một trường vẫn báo trống, có lẽ đó là ô tự hoàn thành cần phím gõ thật. Xem phần "Những gì sai lúc đầu" bên dưới.

### 7.4 Chọn một mục trong danh sách thả xuống tùy biến

Danh sách thả xuống hiện đại không phải phần tử `select`. Đó là một nút mở lớp phủ có ô tìm kiếm và danh sách. Cách làm luôn gồm ba thao tác: bấm nút kích hoạt, gõ vào ô tìm kiếm của lớp phủ, bấm mục có nội dung khớp chính xác. Chia thành ba lần gọi với một khoảng nghỉ ngắn, vì lớp phủ cần một chút thời gian để hiện ra:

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

Bạn sẽ thấy `picked`. Nếu thấy `NO MATCH`, đầu ra sẽ liệt kê các mục thật để bạn thử lại với đúng nội dung. Bộ chọn `.cdk-overlay-pane` phù hợp với lớp phủ kiểu Angular Material. Với thư viện khác, hãy mở danh sách một lần và xem trang để tìm class của lớp phủ.

### 7.5 Thêm thẻ bằng Enter

Trường kỹ năng hoặc từ khóa thường là ô nhập thẻ: bạn gõ một từ và nhấn Enter để biến nó thành thẻ. Một sự kiện keydown Enter giả lập là đủ cho phần lớn trường hợp:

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

Đọc văn bản trả về để chắc chắn mọi thẻ đều xuất hiện.

### 7.6 Điền các phần lặp lại: Add, điền, Save, kiểm tra

Học vấn, kinh nghiệm làm việc và ngôn ngữ thường là danh sách. Mỗi mục là cùng một vòng lặp nhỏ:

1. Bấm nút **Add** của phần đó.
2. Liệt kê các trường mới bằng `list-fields.js`. Chúng chỉ xuất hiện sau khi bấm Add.
3. Điền bằng `fill.js` và `pick.sh`.
4. Bấm **Save** cho mục đó.
5. Đọc nội dung của phần để kiểm tra mục đã có ở đó.

Ngày tháng là cái bẫy quen thuộc. Hãy đọc `placeholder` của trường trước (ví dụ `mm/dd/yyyy`) và gõ ngày đúng định dạng đó. Nếu danh sách ẩn một giá trị, như ngày bắt đầu của công việc hiện tại, hãy mở mục bằng Edit và đọc lại các trường trước khi tin.

### 7.7 Kiểm tra mọi trường bắt buộc trước khi Submit

Phần lớn thư viện biểu mẫu đánh dấu trường bằng `ng-invalid`, `aria-invalid="true"` hoặc một class lỗi. Liệt kê các trường không hợp lệ:

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

Bạn muốn thấy `all valid`. Đôi khi phần tử bao ngoài xuất hiện dù input bên trong vẫn ổn, nên hãy kiểm tra chúng bằng tay một lần.

### 7.8 Những việc agent không làm thay bạn được

- **Đính kèm tệp.** Trình duyệt chỉ mở hộp chọn tệp khi có thao tác thật của người dùng. Gọi `click()` bằng JavaScript lên ô chọn tệp không có tác dụng gì, và đó là cố ý. Hãy tự đính kèm tệp một lần, hoặc để agent gửi một cú bấm chuột thật, việc này cần quyền Trợ năng cho terminal.
- **Tin rằng quyền Trợ năng sẽ luôn bật.** macOS có thể tắt quyền Trợ năng của terminal, ví dụ sau một bản cập nhật. Khi đó các cú bấm thật lặng lẽ không làm gì, và Cài đặt hệ thống có thể bật lên. Con đường JavaScript vẫn chạy, vì nó dùng quyền Tự động hóa chứ không phải Trợ năng.
- **Bấm Submit cuối cùng khi không có bạn.** Gửi biểu mẫu thường là không thể hoàn tác. Hãy để agent dừng khi biểu mẫu đã điền xong, tự bạn xem lại, rồi mới nói "gửi đi". Một agent được cấu hình tốt cũng sẽ từ chối tự gửi.

### 7.9 Từ một cuộc trò chuyện thành một vòng lặp

Khi biểu mẫu đầu tiên xong, bạn có `js.sh`, `fill.js`, `pick.sh`, `tags.js` và `check.js`, tất cả đã được thử trên biểu mẫu thật. Với mỗi biểu mẫu sau, công việc trở thành một script ngắn: chạy `list-fields.js`, chạy `fill.js` với giá trị của biểu mẫu đó, chạy `pick.sh` cho từng danh sách thả xuống, chạy `check.js` và dừng lại để bạn xem. Nếu trang đã lưu hồ sơ của bạn, phần lớn các trường đã được điền sẵn và vòng lặp ở Bước 5 chỉ cần đi qua.

## Những gì sai lúc đầu

Tôi không bắt đầu bằng script này. Lần thử đầu tiên dùng tự động hóa qua Trợ năng: đọc cây trợ năng của cửa sổ và bấm từng phần tử. Cách đó ổn với liên kết và nút đơn giản, còn với phần còn lại thì rất vất vả.

- **Hộp chọn tệp không mở.** Trình duyệt chỉ mở hộp chọn tệp khi có thao tác thật của người dùng. Thao tác trợ năng giả lập và `click()` bằng JavaScript lên `input type=file` đều bị bỏ qua có chủ đích. Cách giải cho lần tải đầu tiên là một cú bấm chuột thật, sau đó dùng `Cmd+Shift+G` trong bảng mở tệp của macOS để gõ đường dẫn.
- **Ô tự hoàn thành từ chối giá trị được dán vào.** Gán trực tiếp giá trị cho ô văn bản thì chữ hiện lên, nhưng khi bấm Continue biểu mẫu báo "Please enter an employer". Những ô này chỉ nhận phím gõ thật, vì framework lắng nghe sự kiện nhập. Gõ giá trị bằng sự kiện bàn phím thật đã khắc phục.
- **Một mục menu khớp nhầm thứ khác.** Tôi tìm một tùy chọn tên "2024" trên toàn bộ ứng dụng. Nó khớp với một mục trong menu Lịch sử của trình duyệt, mục này tải một bài viết cũ vào tab biểu mẫu và làm mất biểu mẫu đang điền dở. Bài học: luôn giới hạn việc tìm kiếm trong trang, hoặc làm qua DOM, đừng bao giờ tìm trên toàn ứng dụng.
- **Tôi chuyển tab giữa lúc chạy.** Phiên bản đầu nhắm vào "tab đang hoạt động của cửa sổ phía trước". Nó chạy tốt cho đến khi tôi chuyển sang tab khác. Tìm tab theo URL (Bước 2) đã giải quyết dứt điểm.

Sau khi biểu mẫu đầu tiên được điền bằng tay và trang đã lưu hồ sơ, con đường JavaScript đưa mỗi biểu mẫu còn lại từ đầu đến trang xác nhận trong chưa đầy một phút.

## Trường hợp đặc biệt

| Trường hợp | Điều xảy ra | Cách xử lý |
| --- | --- | --- |
| Biểu mẫu lần nào cũng đòi tải tệp | `click()` không mở được hộp chọn tệp | Tải lên bằng tay một lần. Phần lớn các trang giữ tệp trong hồ sơ của bạn |
| Phiên đăng nhập hết hạn giữa chừng | Tiêu đề đổi thành trang đăng nhập, không nút nào khớp | Đăng nhập lại trong trình duyệt rồi chỉ chạy lại các mục `STUCK` |
| Nội dung nút khác nhau theo trang | `click()` trả về `none` và vòng lặp bị kẹt | Truyền một danh sách nhãn, hoặc so khớp bằng `startsWith` |
| Biểu mẫu mở trong tab mới | `TAB` vẫn trỏ vào tab cũ | Mở trực tiếp URL biểu mẫu bằng `set URL`, như script đã làm |
| Nhiều tab cùng tên miền | `find_tab()` lấy tab cuối cùng nó thấy | Đóng các tab thừa, hoặc so khớp tiền tố URL đầy đủ hơn |
| Bạn đổi ý giữa chừng | Các mục tiếp tục chạy theo thứ tự | Dừng script, sửa danh sách rồi chạy lại. Các mục đã xong nằm sẵn trong `results.jsonl` |

## Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | Công tắc Developer đang tắt | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | Terminal chưa có quyền Tự động hóa | Cài đặt hệ thống > Quyền riêng tư & Bảo mật > Tự động hóa, cho phép terminal |
| JavaScript không trả về gì | Code trả về `undefined`, hoặc trang vẫn đang tải | Trả về chuỗi một cách rõ ràng và chờ lâu hơn sau khi mở URL |
| `Expected end of line` từ osascript | Một dấu nháy kép hoặc gạch chéo ngược chưa được thoát | Dùng nháy đơn trong JS và hàm phụ trợ `js()` |
| Bấm được nhưng biểu mẫu báo một trường đang trống | Trường bỏ qua giá trị gán bằng code | Gõ trường đó một lần bằng phím thật, hoặc điền bằng tay ở biểu mẫu đầu tiên |
| Script bấm nhầm tab | Nhắm vào tab đang hoạt động | Dùng `find_tab()` theo URL |
| Bấm chuột thật không có tác dụng và Cài đặt hệ thống mở ra | Terminal mất quyền Trợ năng | Bật lại trong Quyền riêng tư & Bảo mật > Trợ năng, hoặc tự đính kèm tệp |
| `NO MATCH` từ `pick.sh` | Nội dung tùy chọn khác với thứ bạn gõ | Sao chép đúng nội dung từ danh sách tùy chọn được in ra |

## Bảo mật

- **Tắt công tắc khi xong việc.** "Allow JavaScript from Apple Events" cho phép mọi ứng dụng trên Mac có thể gửi Apple events chạy code trong các tab bạn đã đăng nhập. Chỉ bật khi cần.
- **Giữ dữ liệu cá nhân ngoài script.** Để hồ sơ đã lưu trên trang giữ số điện thoại, địa chỉ và câu trả lời của bạn. Script chỉ nên bấm nút, không mang theo dữ liệu của bạn.
- **Xác nhận trước lần gửi đầu tiên.** Gửi biểu mẫu thường là không thể hoàn tác. Tự xem lại biểu mẫu đầu tiên, rồi mới cho cả loạt chạy.
- **Giới hạn mọi vòng lặp.** Script dừng sau 12 bước cho mỗi mục và khi có bất kỳ lỗi nào hiển thị. Một vòng lặp mất kiểm soát trên nút gửi là cách để gửi cùng một thứ mười lần.
- **Tôn trọng điều khoản của trang.** Tự động hóa các lần gửi lặp lại của chính bạn ở tốc độ con người rất khác với việc thu thập dữ liệu hay gửi hàng loạt. Giữ nhịp chậm và danh sách ngắn.

## Nếu bạn dùng AI agent cho việc này

Một agent trong terminal (Claude Code, Codex, Cursor) có thể viết và chạy script này giúp bạn. Hãy đặt giới hạn ngay từ đầu:

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

Khi agent chạy, có hai điều quan trọng nhất. Thứ nhất, dặn nó không bao giờ tìm trong menu của toàn ứng dụng, chỉ tìm trong trang. Thứ hai, chạy cả loạt ở chế độ nền và nhờ nó đọc `results.jsonl` khi bạn muốn xem tiến độ, thay vì nhìn màn hình.

## Câu hỏi thường gặp

### AppleScript có chạy được JavaScript trong Google Chrome không?

Có. `tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` chạy được sau khi bạn bật View > Developer > Allow JavaScript from Apple Events. Lệnh tương tự chạy được trên Comet, Brave và Microsoft Edge.

### Cách này có dùng được với Safari không?

Safari có lệnh riêng, `do JavaScript "..." in document 1`, và cần bật Develop > Allow JavaScript from Apple Events. Phần tìm tab và vòng lặp trong hướng dẫn này dùng lại được với vài thay đổi nhỏ.

### Sao không dùng Playwright hay Selenium?

Chúng khởi động một hồ sơ trình duyệt riêng, nên bạn phải đăng nhập lại và có thể gặp kiểm tra chống bot. AppleScript điều khiển chính trình duyệt bạn đang dùng với phiên hiện có, đơn giản hơn cho một loạt việc cá nhân ngắn.

### AI agent có điền được biểu mẫu ngay lần đầu không?

Có, từng trường một. Nó liệt kê các trường bằng một đoạn JavaScript, điền ô văn bản bằng setter value gốc và sự kiện nhập, chọn tùy chọn trong danh sách thả xuống qua lớp phủ, và dừng trước Submit. Bạn tự đính kèm tệp và xác nhận gửi.

### Script có tải tệp lên được không?

Tự nó thì không. Trình duyệt chỉ mở hộp chọn tệp khi có thao tác thật của người dùng. Hãy tải tệp lên bằng tay một lần, hoặc dùng cú bấm chuột thật rồi gõ đường dẫn vào bảng mở tệp.

### Để "Allow JavaScript from Apple Events" luôn bật có an toàn không?

Tắt thì an toàn hơn. Khi bật, mọi ứng dụng có thể gửi Apple events đều chạy được JavaScript trong các tab bạn đã đăng nhập. Hãy bật trong lúc chạy loạt việc và tắt sau đó.

### Làm sao biết một lần gửi đã thật sự thành công?

Kiểm tra dòng xác nhận của trang sau lần bấm cuối, rồi xem trang "đã gửi" của chính trang web. Script chỉ ghi SUBMITTED khi dòng xác nhận xuất hiện.

## Bước tiếp theo

- Nếu muốn agent gọi một dịch vụ mà không cần trình duyệt, xem [cách đưa cho AI agent một script bọc API thay cho MCP](/blogs/ai-agent-api-wrapper-script-no-mcp).
- Một trường hợp thật khi API thiếu tính năng và phương án dự phòng qua trình duyệt đã lấp chỗ trống: [phương án dự phòng trình duyệt cho App Store Connect](/blogs/app-store-connect-api-iap-territories-browser-fallback).
- Để chạy một việc lặp lại theo lịch thay vì bằng tay, xem [tự động hóa email hằng ngày với Codex](/blogs/codex-daily-email-automation).

Nếu bạn muốn cho ai đó xem kiểu tự động hóa này, [Subclip](subclip:inline-record-automation) có thể quay lại lần chạy với zoom tự động ở mỗi cú bấm.
