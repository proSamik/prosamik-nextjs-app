---
title: Mac で AppleScript と JavaScript を使って Web フォームを自動入力する方法 (Chrome、Comet、Brave)
seoTitle: Mac で AppleScript を使い Web フォームを自動化する方法
description: ログイン済みの Chrome や Comet のタブで、複数ステップのフォームをターミナルから操作します。AppleScript、少しの JavaScript、Python のループで動きます。
category: 開発者ツール
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: Web フォーム 自動化 mac applescript
keywords: [applescript javascript 実行 chrome, mac web フォーム 自動化, comet ブラウザ 自動化, chrome applescript タブ, allow javascript from apple events, 複数ステップ フォーム スクリプト, ai エージェント ブラウザ 自動化 mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip は自動ズーム付きで画面を録画できるので、このような自動化が動く様子を撮って短いデモにできます。
rankizzBlurb: Rankizz は、このような開発者向けガイドが Google で順位を取り AI 検索に引用されているかを、Web アプリ、REST API、MCP サーバーで追跡します。
---

macOS のターミナルから、自分のブラウザの、すでにログインしているタブで複数ステップの Web フォームを操作できます。Mac の Chromium 系ブラウザ (Chrome、Comet、Brave、Edge、Arc) は、タブで URL を開く、タイトルを読む、タブ内で JavaScript を実行する、という AppleScript コマンドを受け付けます。短い Python のループを足せば、各ステップで「次へ」と「送信」を押し、確認ページをチェックし、おかしな点があればすぐ止まるスクリプトになります。

このガイドは、同じフォームを何度も入力する開発者向けです。たとえば同じ採用サイトで複数の職種に応募する、項目のリストごとに同じサポート依頼を出す、レコードごとに社内フォームを送る、といった場面です。実際の作業をもとに書いています。AI コーディングエージェントが、私の Comet ブラウザから採用サイトにまとめて応募を送りました。下のコードは、そのスクリプトを整理して汎用化したものです。URL やラベルはすべて例で、実際のアカウント情報は使っていません。

![図: 上段では、form_driver.py を実行しているターミナルが osascript の execute javascript を通じて、Chrome、Comet、Brave のログイン済みタブにコマンドを送ります。下段は各項目のループです。1、フォームの URL を開く。2、タブのタイトルを読んで今のステップを知る。3、Continue か Submit を押す。4、ページのテキストを確認する。確認テキストがあれば SUBMITTED、エラーが出るか 12 ステップを超えたら STUCK とします。それ以外は次のステップのためにタイトルの読み取りに戻ります。](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## 結論

1. Chromium 系ブラウザで **View > Developer > Allow JavaScript from Apple Events** をオンにします。
2. 間違ったタブに入力しないよう、AppleScript で URL からタブを探します。
3. `execute ... javascript` でそのタブの JavaScript を実行し、`document.title` を読んで今のステップを知ります。
4. ラベルが完全一致する、表示中で有効なボタン (Continue、Submit) を押して待ちます。
5. クリックのたびにページのテキストを読みます。エラーメッセージが出たら止め、確認テキストが見えたときだけ成功と記録します。

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## 動かした環境

| 項目 | 値 |
| --- | --- |
| マシン | MacBook、macOS 27 |
| ブラウザ | Comet (Chromium ベース)。同じコマンドが Google Chrome、Brave、Microsoft Edge でも動きます |
| 言語 | Python 3 (標準ライブラリのみ) と `osascript` |
| フォーム | 4 から 5 ステップの採用サイト: CV の追加、プロフィール、任意の申告、質問、確認と送信 |
| 実行者 | スクリプトを書いて実行した、ターミナル上の AI コーディングエージェント |

## ループの仕組み

全体は 5 つの小さな関数を囲む 1 つのループです。

| 関数 | 役割 |
| --- | --- |
| `osa(script)` | AppleScript を 1 つ実行して出力を返す |
| `find_tab()` | URL がフォームのドメインにあるタブを探す |
| `js(code)` | そのタブで JavaScript を実行し、結果をテキストで返す |
| `click(label)` | そのテキストと完全一致する、表示中で有効な最後のボタンを押す |
| `run(item)` | 1 項目分のフォームを開いてステップを進め、SUBMITTED か STUCK を報告する |

Selenium も Playwright もブラウザ拡張も要りません。スクリプトからログインする必要もありません。ブラウザにある既存のセッションをそのまま使います。

## ステップ 1: Apple Events からの JavaScript を許可する

Chromium 系ブラウザは、許可するまで AppleScript からの JavaScript 実行をブロックします。Chrome、Comet、Brave、Edge ではメニューバーにスイッチがあります。

**View > Developer > Allow JavaScript from Apple Events**

次にターミナルで試します。アプリ名は自分のものに置き換えてください (`Comet`、`Brave Browser`、`Microsoft Edge`)。

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

今のタブのタイトルが表示されれば成功です。`Executing JavaScript through AppleScript is turned off` と出たら、メニューのスイッチがまだオフです。初回は macOS が、ターミナルにブラウザの操作を許可するか尋ねてきます。「許可」を押すか、あとで **システム設定 > プライバシーとセキュリティ > オートメーション** でオンにします。

## ステップ 2: URL で正しいタブを見つける

「アクティブなタブ」は絶対に使わないでください。スクリプトの実行中にタブを切り替えると、次のクリックが別のページに行ってしまいます。代わりに URL でタブを探します。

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

これで `TAB` は `tab 8 of window 1` のような参照になります。以降のコマンドはすべて、バックグラウンドでもこのタブに向かいます。

## ステップ 3: JavaScript を実行してステップを読む

AppleScript の文字列ではバックスラッシュとダブルクォートのエスケープが必要です。JavaScript はシングルクォートで書き、エスケープはヘルパー関数に任せます。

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

複数ステップのフォームの多くは、ページのタイトルにステップ名を入れます。たとえば `Questions - Step 3 of 4` です。今どこにいるかを知るいちばん手軽な方法です。入っていない場合は `document.querySelector('h1').innerText` で見出しを読みます。

## ステップ 4: 表示されているラベルでボタンを押す

ボタンのテキストを完全一致で比べ、非表示や無効のボタンは飛ばし、最後に一致したものを使います。最後のものはたいてい、固定ヘッダーにある複製ではなく、フォーム下部のメインの操作です。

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

`element.click()` は通常のクリックイベントを発生させるので、React や Vue のフォームはマウス操作と同じように反応します。ラベルが完全一致か確認してください。「Submit」と「Submit CV」は別のボタンです。

## ステップ 5: フォームを進めて完了を確認する

いよいよループです。項目ごとに、フォームの URL を開き、タイトルを見て、そのステップのボタンを押し、クリックのたびにページを確認します。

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

項目のリストで実行し、結果を残します。

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

項目ごとに 1 行ずつ出力されます。

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

`STUCK` になったものは人が確認してください。スクリプトは知らない答えを推測で埋めません。

## ステップ 6: 最初の 1 件は手で入力し、残りを自動化する

![図: 左から右に 4 つの箱。フォーム 1 は手で入力し、ファイルをアップロードしてすべての質問に答えます。次にサイトがプロフィール、ファイル、回答を保存します。次にスクリプトがフォーム 2 から N を処理します。入力済みの状態で届くので、クリックするだけです。最後に results.jsonl に項目ごとに 1 行が記録されます。](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

これがこの方法をシンプルにしている部分です。多くのサイトは最初の送信後にプロフィール、アップロードしたファイル、定型の回答を保存し、次回は自動で入力してくれます。つまり:

1. 最初のフォームは自分で (またはエージェントの作業を見ながら) 入力します。ファイルのアップロードとすべての質問を含みます。
2. 確認ページをチェックします。
3. 残りはスクリプトで実行します。各フォームは入力済みで届くので、スクリプトは進めるだけです。

後のフォームに新しい必須の質問がある場合は、ステップ 5 のエラーチェックが拾い、中途半端なまま送信せずにその項目を `STUCK` にします。

## ステップ 7: 最初のフォームをエージェントに入力させ、その断片をスクリプトとして保存する

ステップ 6 では最初のフォームを手で入力すると書きました。ターミナルの AI エージェント (Claude Code、Codex) にその最初のフォームを任せ、横で見ている方法もあります。エージェントは同じ `osascript` の経路を使います。フォームを読み、小さな JavaScript の断片で各フィールドを埋め、Submit の手前で止まります。動いた断片はそれぞれスクリプトファイルになるので、フォーム 2 以降は会話ではなくループで進みます。

![図: 左から右へ。エージェントが JavaScript の断片でフォーム 1 のフィールドを読みます。テキスト欄、ドロップダウン、タグ、繰り返しセクションを埋めます。人がファイルを添付して Submit を確定します。動いた断片を js.sh、fill.js、pick.sh として保存します。その後、スクリプトがフォーム 2 から N をループで処理します。](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 URL でタブを狙う実行スクリプト

エージェントは、何度でも呼べる小さなコマンドがあるといちばんうまく動きます。この実行スクリプトは JavaScript ファイルを読み、URL にフォームのドメインを含むタブで実行するので、別のタブに入ることがありません。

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

JavaScript をファイルに置けば、クォートのエスケープは一切不要です。`chmod +x js.sh` で実行可能にします。

### 7.2 まずフォームのフィールドを読む

何かを入力する前に、すべてのフィールドを id、種類、必須かどうかと一緒に一覧にします。多くのフォームビルダーはフィールドのキーを `id` か `formelement` 属性に入れています。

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

フィールドごとに 1 行、たとえば `INPUT | text | /candidate/firstName | REQ` のように表示されます。この一覧が残りの作業の計画になります。独自のドロップダウンは `input` を持たない要素として出てくるので、その id は別にメモしておきます。

### 7.3 フレームワークが気づくようにテキスト欄を埋める

`input.value = 'x'` は見た目を変えますが、Angular、React、Vue のフォームは値のコピーを別に持っていることが多く、変更に気づきません。ネイティブの value セッターを使い、キー入力と同じように `input` と `change` イベントを発生させます。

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

`textarea` には `HTMLTextAreaElement.prototype` を使います。それでも空だと言われるフィールドは、おそらく実際のキー入力を必要とするオートコンプリート欄です。詳しくは下の「最初につまずいたこと」を見てください。

### 7.4 独自のドロップダウンで選択肢を選ぶ

最近のドロップダウンは `select` 要素ではありません。検索欄とリストを持つオーバーレイを開くボタンです。手順はいつも同じ 3 つです。トリガーを押す、オーバーレイの検索欄に入力する、テキストが完全一致する選択肢を押す。オーバーレイの描画に少し時間がかかるので、短い待ちを挟んで 3 回の呼び出しに分けます。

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

`picked` と出れば成功です。`NO MATCH` と出た場合は実際の選択肢が一覧で出るので、正確なテキストでやり直せます。`.cdk-overlay-pane` セレクターは Angular Material 風のオーバーレイ向けです。ほかのライブラリでは、一度ドロップダウンを開いてページを調べ、オーバーレイのクラスを見つけてください。

### 7.5 Enter でタグを追加する

スキルやキーワードの欄は、単語を入力して Enter を押すとタグになるチップ入力であることが多いです。ほとんどは合成した Enter の keydown で足ります。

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

返ってきたテキストを読み、すべてのタグが表示されているか確かめます。

### 7.6 繰り返しセクションを埋める: Add、入力、Save、確認

学歴、職歴、言語はたいていリストです。各エントリーは同じ小さなループです。

1. そのセクションの **Add** ボタンを押します。
2. `list-fields.js` で新しいフィールドを一覧にします。Add の後にしか現れません。
3. `fill.js` と `pick.sh` で埋めます。
4. そのエントリーの **Save** を押します。
5. セクションのテキストを読み、エントリーがあるか確認します。

日付はよくある落とし穴です。先にフィールドの `placeholder` (たとえば `mm/dd/yyyy`) を読み、その形式どおりに入力します。現在の職の開始日のように一覧表示で値が隠れる場合は、Edit でエントリーを開いてフィールドを読み直してから信用してください。

### 7.7 Submit の前に必須フィールドをすべて確認する

多くのフォームライブラリは、フィールドに `ng-invalid`、`aria-invalid="true"`、またはエラー用のクラスを付けます。無効なものを一覧にします。

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

`all valid` と出るのが目標です。中の input は問題なくても外側のラッパー要素が出てくることがあるので、それは一度手で確認してください。

### 7.8 エージェントが代わりにできないこと

- **ファイルの添付。** ブラウザは、実際のユーザー操作のときだけファイル選択画面を開きます。ファイル入力に対する JavaScript の `click()` は意図的に何も起こしません。一度だけ自分で添付するか、エージェントに実際のマウスクリックを送らせます。後者にはターミナルのアクセシビリティ権限が必要です。
- **アクセシビリティ権限が続く前提。** macOS は、アップデート後などにターミナルのアクセシビリティ権限を外すことがあります。そうなると実際のクリックは黙って何も起こさなくなり、システム設定が開くこともあります。JavaScript の経路はアクセシビリティではなくオートメーションを使うので、そのまま動き続けます。
- **あなた抜きで最後の Submit を押すこと。** 送信はたいてい取り消せません。フォームが埋まった状態でエージェントを止め、自分で確認してから「送信して」と伝えてください。きちんと設定したエージェントなら、そもそも勝手には送信しません。

### 7.9 会話からループへ

最初のフォームが終わると、`js.sh`、`fill.js`、`pick.sh`、`tags.js`、`check.js` がそろい、どれも本物のフォームで試し済みです。以降のフォームは短いスクリプトになります。`list-fields.js` を実行し、そのフォームの値で `fill.js` を実行し、ドロップダウンごとに `pick.sh` を実行し、`check.js` を実行して、あなたの確認のために止まります。サイトがプロフィールを保存していれば、ほとんどのフィールドは入力済みで、ステップ 5 のループは進めるだけです。

## 最初につまずいたこと

最初からこのスクリプトだったわけではありません。最初の試みはアクセシビリティによる自動化でした。ウィンドウのアクセシビリティツリーを読み、要素を 1 つずつ押す方法です。リンクや単純なボタンには使えましたが、それ以外はつらいものでした。

- **ファイル選択画面が開かなかった。** ブラウザは実際のユーザー操作のときだけファイル選択画面を開きます。合成したアクセシビリティ操作や、`input type=file` への JavaScript の `click()` は意図的に無視されます。最初のアップロードは実際のマウスクリックで解決し、macOS のファイルを開くパネルで `Cmd+Shift+G` を押してパスを入力しました。
- **オートコンプリート欄が貼り付けた値を受け付けなかった。** テキスト欄の値を直接設定すると文字は表示されましたが、Continue を押すとフォームが「Please enter an employer」と表示しました。こうした欄はフレームワークが入力イベントを監視しているため、実際のキー入力しか受け付けません。実際のキーボードイベントで値を入力して解決しました。
- **メニュー項目が別のものに一致した。** アプリ全体から「2024」という選択肢を探したところ、ブラウザの履歴メニューの項目に一致しました。その結果、フォームのタブに古い記事が読み込まれ、途中まで入力したフォームが消えました。教訓: 検索は必ずページ内に絞るか DOM を使い、アプリ全体を探さないこと。
- **実行中にタブを切り替えた。** 初期のバージョンは「最前面のウィンドウのアクティブなタブ」を対象にしていました。別のタブに移るまでは動いていました。URL でタブを探す方法 (ステップ 2) で完全に解決しました。

最初のフォームを手で済ませ、サイトがプロフィールを保存した後は、JavaScript の経路で残りの各フォームを開始から確認ページまで 1 分未満で終えられました。

## 特殊なケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| フォームが毎回ファイルのアップロードを求める | `click()` ではファイル選択画面を開けない | 一度だけ手でアップロードします。多くのサイトはファイルをプロフィールに残します |
| 途中でセッションが切れる | タイトルがログインページに変わり、どのボタンも一致しない | ブラウザで再ログインし、`STUCK` の項目だけ再実行します |
| ページごとにボタンのテキストが違う | `click()` が `none` を返し、ループが止まる | ラベルのリストを渡すか、`startsWith` で比べます |
| フォームが新しいタブで開く | `TAB` は古いタブを指したまま | スクリプトと同じように `set URL` でフォームの URL を直接開きます |
| 同じドメインのタブが複数ある | `find_tab()` は最後に見つけたものを使う | 余分なタブを閉じるか、より長い URL の先頭部分で比べます |
| 途中で気が変わった | 項目は順番に進み続ける | スクリプトを止め、リストを直して再実行します。完了した項目は `results.jsonl` にあります |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | 開発者メニューのスイッチがオフ | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | ターミナルにオートメーション権限がない | システム設定 > プライバシーとセキュリティ > オートメーションでターミナルを許可 |
| JavaScript が何も返さない | コードが `undefined` を返した、またはページがまだ読み込み中 | 文字列を明示的に返し、URL を開いた後は長めに待つ |
| osascript から `Expected end of line` | ダブルクォートかバックスラッシュがエスケープされていない | JS ではシングルクォートを使い、`js()` ヘルパーを通す |
| クリックは効くのに、フォームが欄が空だと言う | その欄がコードで設定した値を無視している | その欄だけ実際のキー入力で一度入力するか、最初のフォームで手入力する |
| スクリプトが別のタブをクリックした | アクティブなタブを対象にしていた | URL で探す `find_tab()` を使う |
| 実際のクリックが効かず、システム設定が開く | ターミナルがアクセシビリティ権限を失った | プライバシーとセキュリティ > アクセシビリティで再度オンにするか、自分でファイルを添付する |
| `pick.sh` が `NO MATCH` を返す | 選択肢のテキストが入力と違う | 一覧に出た選択肢から正確なテキストをコピーする |

## セキュリティ

- **終わったらスイッチをオフにする。** 「Allow JavaScript from Apple Events」がオンの間は、Apple events を送れる Mac 上のどのアプリも、ログイン済みのタブでコードを実行できます。必要な間だけオンにしてください。
- **個人情報をスクリプトに入れない。** 電話番号、住所、回答はサイトに保存したプロフィールに持たせます。スクリプトはボタンを押すだけにし、あなたのデータを持ち回らないようにします。
- **最初の送信の前に確認する。** フォームの送信はたいてい取り消せません。最初の 1 件は自分で確認し、それからまとめて実行します。
- **すべてのループに上限を付ける。** スクリプトは 1 項目 12 ステップ、または目に見えるエラーで止まります。送信ボタンで暴走するループは、同じものを 10 回送る原因になります。
- **サイトの規約を守る。** 自分の繰り返しの送信を人と同じペースで自動化するのは、スクレイピングや大量送信とはまったく別のものです。ペースはゆっくり、リストは短く保ちます。

## AI エージェントで行う場合

ターミナルのエージェント (Claude Code、Codex、Cursor) にこのスクリプトを書かせて実行させることもできます。最初に範囲を伝えておきます。

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

エージェントに実行させるときに大事なのは 2 つです。1 つ目は、アプリ全体のメニューは検索せず、ページ内だけを探すよう伝えること。2 つ目は、まとめての実行をバックグラウンドで走らせ、進み具合を知りたいときは画面を見るのではなく `results.jsonl` を読んでもらうことです。

## よくある質問

### AppleScript で Google Chrome の JavaScript を実行できますか?

できます。View > Developer > Allow JavaScript from Apple Events をオンにすれば、`tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` が動きます。同じコマンドは Comet、Brave、Microsoft Edge でも動きます。

### Safari でも動きますか?

Safari には独自のコマンド `do JavaScript "..." in document 1` があり、Develop > Allow JavaScript from Apple Events が必要です。このガイドのタブ検索とループは、少し変えるだけで使えます。

### Playwright や Selenium を使わないのはなぜですか?

それらは別のブラウザプロファイルを起動するので、ログインし直す必要があり、ボット判定に引っかかることもあります。AppleScript は今使っているブラウザを既存のセッションのまま操作するので、短い個人的な作業にはこちらが簡単です。

### AI エージェントは最初のフォームを入力できますか?

はい、1 フィールドずつ入力できます。JavaScript の断片でフィールドを一覧にし、ネイティブの value セッターと入力イベントでテキスト欄を埋め、オーバーレイ経由でドロップダウンの選択肢を選び、Submit の手前で止まります。ファイルの添付と送信の確定はあなたが行います。

### スクリプトでファイルをアップロードできますか?

スクリプトだけではできません。ブラウザは実際のユーザー操作のときだけファイル選択画面を開きます。一度だけ手でアップロードするか、実際のマウスクリックを使ってファイルを開くパネルにパスを入力します。

### 「Allow JavaScript from Apple Events」をオンのままにしても安全ですか?

オフのほうが安全です。オンの間は、Apple events を送れるどのアプリも、ログイン済みのタブで JavaScript を実行できます。作業の間だけオンにし、終わったらオフにします。

### 送信が本当に完了したかどうかはどうわかりますか?

最後のクリックの後にサイトの確認テキストを確かめ、さらにサイトの「送信済み」ページを確認します。スクリプトは確認テキストが出たときだけ SUBMITTED と記録します。

## 次のステップ

- ブラウザを使わずにエージェントからサービスを呼びたい場合は、[MCP の代わりに API ラッパースクリプトを AI エージェントに渡す方法](/blogs/ai-agent-api-wrapper-script-no-mcp) を参照してください。
- API に機能が足りず、ブラウザでの代替手段が穴を埋めた実例は、[App Store Connect のブラウザ代替手段](/blogs/app-store-connect-api-iap-territories-browser-fallback) で読めます。
- 繰り返しの作業を手作業ではなく決まった時間に実行するには、[Codex による毎日のメール自動化](/blogs/codex-daily-email-automation) を参照してください。

このような自動化を誰かに見せたいときは、[Subclip](subclip:inline-record-automation) でクリックごとに自動ズームしながら実行の様子を録画できます。
