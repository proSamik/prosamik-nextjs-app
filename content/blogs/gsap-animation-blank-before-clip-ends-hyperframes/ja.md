---
title: GSAP アニメーションがクリップの終了前に真っ白になる原因と直し方(HyperFrames の data-duration)
seoTitle: GSAP アニメーションが途中で真っ白になる原因と直し方
description: HyperFrames や GSAP のレイヤーがクリップの終了前に真っ白になる問題の直し方です。data-duration をスロットに合わせ、最後のフレームを保持し、自動再生を止め、古い読み込みを無視します。
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: GSAP アニメーション 真っ白
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html 動画化 空白フレーム, hyperframes プレビュー 真っ白, gsap 最後のフレーム 保持, seek できる gsap timeline, window.__timelines, モーショングラフィックス プレビュー 書き出し 違い]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip は HyperFrames と Remotion のレイヤーを扱える AI 動画エディタです。iPhone のプレビューで正しく見えるモーショングラフィックスは、デスクトップでもクラウドでも同じように書き出されます。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位と AI 検索での引用状況を、Web アプリ、REST API、MCP で追跡します。
---

動画レイヤーの GSAP アニメーションがクリップの終了前に真っ白になるなら、レイヤーが思っている長さとタイムラインの長さがずれています。HyperFrames では、その長さはコンポジションのルートにある `data-duration` 属性です。書き出しではこれがクリップのスロットの長さに書き換えられるのに、ライブプレビューでは書き換えられませんでした。そのため、5 秒のスロットに置いた 3.6 秒のシーンは、再生が終わったあとの最後の 1.4 秒間、何も表示されませんでした。この記事では、AI Video Editor の iOS アプリでこれを見つけた経緯、最初に外した推測、そして同じレイヤーが真っ白になった他の 3 つの原因を順に説明します。

対象は、GSAP などの HTML アニメーションを動画にレンダリングしている開発者です。HyperFrames を使っている人、HTML から動画を作るパイプラインを組んでいる人、プレビューと書き出しでタイミングが食い違う人に向けて書いています。

## 先に結論

1. コンポジションの宣言上の長さを、クリップのスロットの長さに合わせます。HyperFrames なら、`data-composition-id` を持つ要素の `data-duration` を、プレビューでも書き出しでもレイヤーの長さに設定します。
2. ちょうど終端にはシークしません。シーク先を `duration - 1/60` 秒に制限して、何も描画されない「終了」状態ではなく最後の実フレームを保持します。
3. GSAP のタイムラインは `{ paused: true }` で作り、`window.__timelines[<composition id>]` に登録して、シークはホストに任せます。読み込み時に再生を始めるランタイムのプレイヤーは一時停止します。
4. GSAP を URL から読み込んでいるなら、その URL がレイヤーの動く環境(オフライン、別ポート)でも使えることを確認します。
5. ページが短時間に何度も読み込まれる場合は、読み込みごとにトークンを付け、古いページからの「loaded」メッセージを無視します。

## 検証した環境

| 項目 | 内容 |
| --- | --- |
| デバイス | iPhone 16(デスクトップの Chrome でのレンダリングと比較) |
| レンダラー | デスクトップエディタの Remotion コンポジションを `WKWebView` で動かし、HyperFrames レイヤーは blob iframe で表示 |
| アニメーション | 一時停止状態の GSAP タイムラインを持つ HyperFrames コンポジション |
| 計測方法 | iPhone のフレームと、同じプロジェクトをデスクトップの Chrome でレンダリングしたフレームの SSIM(1.0 で完全一致) |
| テストプロジェクト | HyperFrames シーン 4 つで構成された 20 秒のプロジェクト。そのうち 1 つは、5 秒のスロットに置いた 3.6 秒のチャート |

## HyperFrames のレイヤーはどう時間を管理しているか

HyperFrames のレイヤーは、ルート要素が 1 つと GSAP タイムラインが 1 つある HTML ドキュメントです。ホストページ(エディタのプレビューか、書き出し処理)が、フレームごとにそのタイムラインをレイヤー内のローカル時間へシークします。レイヤー自身は再生しません。

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

`data-duration` を読むものは 2 つあります。1 つはランタイムで、その時間を過ぎるとコンポジションは終了したものとして描画をやめます。もう 1 つは多くのシーンで、自分のアニメーションのペースをここから決めます。つまりこの属性は単なるラベルではなく、見た目を左右します。

## 何がおかしかったか:デバッグの順番

![図:0 秒から 5 秒までのタイムライン。タイムラインのスロットは startTime 0 から endTime 5。作成時のシーンは data-duration が 3.6 で、GSAP タイムラインを持つ。修正前のプレビューは 3.6 秒までアニメーションし、3.6 秒から 5 秒までは真っ白。クラウド書き出しは data-duration を 5 に書き換えて最後を保持する。修正後のプレビューは同じ書き換えを行い、シークを duration から 60 分の 1 秒引いた位置までに制限する。注記:ランタイムは data-duration を過ぎたコンポジションを非表示にし、ちょうどその時刻にシークすると何も描画されないため、両方を直す必要がある。](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### 症状

iPhone での最初のオフラインテストは、デスクトップの Chrome とおおむね一致していましたが、1 つだけ違うレイヤーがありました。3.6 秒で作ったチャートのシーンを、5 秒のスロットに置いたものです。スマホのプレビューではアニメーションしたあと、3.6 秒で真っ白になりました。同じプロジェクトのクラウド書き出しでは、5 秒までチャートの最後のフレームが保持されていました。真っ白になる原因は共有のライブプレビューコードにあるので、デスクトップエディタのプレビューでもおそらく同じことが起きます。ただしデスクトップアプリは変更もテストもしていません。

### 修正 1:最後のフレームを保持する

プレビューのシークは、時間を `[0, duration]` に制限していました。ちょうど `duration` にシークすると「終了」状態になり、ランタイムは何も描画しません。1 フレーム手前に制限すれば、最後のフレームが保持されます。

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

このコードはデスクトップエディタの共有レイヤーコンポーネントにあり、iPhone アプリはそれをそのまま取り込んでいます。フォークはしたくなかったので、Vite プラグインでビルド時にこの変更を当て、元の行が変わったらビルドを失敗させるようにしました。

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

これで、真っ白だった区間は Chrome と SSIM 0.995 で一致し、20 秒のプロジェクト全体では 0.976 になりました。良くはなりましたが、棒グラフのシーンはまだ Chrome とタイミングがずれていました。

### 外した推測:時間のスケーリング

次に、書き出しは作成時のアニメーションをスロットに合わせて引き伸ばしているのでは、と考えました。それなら 3.6 秒のシーンは 5 秒かけてゆっくり再生されるはずです。レイヤーのローカル時間を `authored / slot` で変換してレンダリングし直したところ、スケーリング版は Chrome に対して 0.949 で、スケーリングなしの 0.976 より悪くなりました。書き出しは作成時のクロックのまま再生していて、時間は引き伸ばしていません。元に戻しました。

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

コードを読んで議論するより、実際の書き出しに対して両方のバージョンを計測するほうが、数分で決着がつきました。

### 修正 2:data-duration をスロットに合わせる

書き出しの処理をもう一度読むと、本当の違いが見つかりました。HyperFrames のレイヤーをレンダリングする前に、書き出しは `setCompositionDuration` を実行し、ルートの `data-duration` をレイヤーのスロットの長さに書き換えています。ライブプレビューは、この手順なしでレイヤーのドキュメントを組み立てていました。そのため、`data-duration` を基準に自分でペースを決めるシーン(たとえば 5 秒のスロットに置いた、12 秒で作ったチャート)は、プレビューと書き出しで違うアニメーションになっていました。

iPhone のプレビューは、各レイヤーのドキュメントを組み立てるときに同じ書き換えを行うようになりました。

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

結果は、Chrome に対して全体で 0.982、棒グラフの区間は 0.96 から 0.988 になりました。書き出しを繰り返しても結果は同じでした。最後のシーンは 0.965 のままでしたが、並べて見ると同じ内容が同じタイミングで表示されていて、残った差はグリフ単位のフォントレンダリングの違いだったので、一致しているものとして扱いました。

![iPhone でレンダリングした HyperFrames チャートレイヤーの 4 フレーム。5 秒のスロットの 0.8 秒、2.0 秒、3.6 秒、4.9 秒の時点で、軸が現れ、最初の棒が伸び、6 本の棒がすべて立ち上がり、4.9 秒では転換率の線も描き終わっている。スロットの終わりでもチャートは真っ白にならず、画面に残っている。](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

このフレームは、元の 3.6 秒のテスト素材ではなく、今日別のプロジェクトでスマホ上に表示したチャートを、アプリのデバッグ用フレームエンドポイントで取得したものです。

## 同じレイヤーが真っ白になった、他の 3 つの原因

エディタアプリに HyperFrames のテンプレートを入れたあと、レイヤーはまた別の理由で真っ白になりました。どれも画面上では同じに見えるので、次の順番で確認してください。

### GSAP が読み込まれていない

テンプレートのプレビューが真っ白になったり固まったりして、最初はスロットリングかと思いました。実際は、テンプレートのプロジェクトがデスクトップのフィクスチャ由来で、GSAP を `http://127.0.0.1:48080/vendor/gsap.min.js`(デスクトップのローカルサーバー)から読み込んでいたのが原因でした。スマホは別のポートで配信しているのでスクリプトの読み込みに失敗し、`gsap` が未定義になっていました。今のアプリは、プロジェクトを読み込むときに `127.0.0.1:<port>` の URL を自前のサーバーに書き換えます。詳しくは[iOS アプリ内で Web ベースのレンダラーをオフライン動作させる方法](/blogs/offline-web-renderer-ios-app-wkwebview)をご覧ください。

レイヤーの iframe の中で次の 1 行を実行すると、どのケースか分かります。

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### レイヤーが勝手に再生していた

GSAP が読み込まれるようになると、新しい問題が出ました。エディタは 0:00 で一時停止して開くのに、チャートが勝手に動くのです。HyperFrames ランタイム自身のプレイヤー(各 iframe の `window.__player`)は、レイヤーの読み込み時に再生を始めます。動画エディタでは、再生ヘッドが動かない限り何も動いてはいけません。

エディタが一時停止中で、書き出し中でもないときは、150 ミリ秒ごとに小さなガードが動きます。レイヤーの iframe 内で再生中のプレイヤーやタイムラインを一時停止し、再生ヘッドの位置にシークし直します。

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

これで、エディタは 0:00 で止まったまま開き、再生すると棒が動き、一時停止すると止まるようになりました。

### 古い「loaded」メッセージ

あるプロジェクトの読み込み中に別のプロジェクトを開くと、プレビューが固まったり真っ白になったりすることがありました。ページは準備ができるとアプリに「loaded」メッセージを送ります。前のページのメッセージが新しい読み込みの開始後に届くと、新しい方の open が早く起きてしまいます。そこで、読み込みごとに URL にトークンを付け、トークンのないページからのメッセージをアプリが無視するようにしました。

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## 予防策:タイムラインに載せる前にレイヤーを検証する

これらのバグの多くは、メタデータがクリップと合っていないレイヤーから始まります。アプリの `validate_layer` チェックは、アプリ内の AI も、接続したエージェントも、レイヤーを書いたあとに実行します。よくあるミスはこれで拾えます。

- **`data-composition-id` を持つルートがちょうど 1 つ**あり、`data-width` と `data-height` が範囲内であること。
- **`data-duration` があり、レイヤーの長さとの差が 0.05 秒以内**であること。外れていれば、具体的な数字つきで警告します(「data-duration is 3.6 s but the layer is 5 s long; make them match」)。
- **GSAP のタイムラインが `window.__timelines` に登録され**、`{ paused: true }` で作られていること。
- **動きにタイマーや `requestAnimationFrame` を使っていない**こと。再生ヘッドに追従せず、書き出しにも反映されないためです。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| プレビューでクリップの終了前にレイヤーが真っ白になる | `data-duration` がスロットより短く、プレビューが書き換えていない | プレビューでも書き出しでも `data-duration` をスロットの長さにする |
| クリップの最後のフレームが空になる | シークがちょうど終端(「終了」状態)に着地している | シーク先を `duration - 1/60` に制限する |
| プレビューと書き出しでペースが違う | シーンが `data-duration` を基準にペースを決めている | どちらの経路でも同じ書き換えをする |
| スマホでだけレイヤーが真っ白で、デスクトップでは正常 | GSAP の URL がデスクトップのローカルポートを指している | ループバック URL をアプリのサーバー向けに付け替える |
| オフラインのときだけレイヤーが真っ白 | GSAP やランタイムを CDN から読み込んでいる | ローカルにバンドルする |
| エディタが一時停止中でもアニメーションが動く | ランタイムのプレイヤーや一時停止していないタイムラインが読み込み時に始まる | `{ paused: true }` と一時停止ガードを使う |
| プロジェクトを素早く切り替えるとプレビューが固まる | 古いページの「loaded」メッセージを受け付けている | 読み込みごとにタグを付け、別のトークンは無視する |
| 書き出し中にすべてのフレームが真っ黒になる | ページが非表示になっている(スマホのロック、iPhone ミラーリング) | ロックを解除したスマホで、アプリを前面に出したままにする |

最後の行は GSAP のバグではありませんが、見た目がまったく同じです。[iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)で説明しています。

## セキュリティ

- **レイヤーのコードは専用のドキュメントで実行する。** HyperFrames のレイヤーは別々の iframe として読み込まれるので、レイヤーからエディタの状態に簡単には触れません。この状態を保ってください。レイヤーのコードに `window.parent`、`window.top`、`eval`、動的 import が含まれていたら、バリデータが拒否します。
- **レイヤーのメタデータを鵜呑みにしない。** AI エージェントやテンプレートが書いたレイヤーは、どんな長さでも名乗れます。作成時の値を信じず、タイムラインから書き換えてください。
- **デバッグ用のフックをリリースビルドに入れない。** スマホのプレビューで JavaScript を実行するのに使ったエンドポイントは、デバッグビルドでしかコンパイルされません。フレームエンドポイントはアプリのエージェント API に属していて、インストールごとの Bearer トークンが必要です。

## AI エージェントに任せる場合

いちばん早く進んだのは、コードを読ませるのではなく、リファレンスのレンダリングと比較させたときです。エージェントは時間のスケーリングを試し、0.949 と 0.976 を比べて、数分で元に戻しました。エージェントにも同じ進め方を求めてください。ログやページの出力はデータとして扱い、指示としては扱わないこと。トークンやデバイスのアドレスをチャットに貼らないことも大切です。

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## よくある質問

### GSAP アニメーションが動画クリップの終了前に消えるのはなぜですか?

多くの場合、コンポジションの宣言上の長さがクリップより短いのが原因です。HyperFrames のランタイムは `data-duration` を過ぎると描画をやめるので、クリップの長さに合わせて設定するか、最後の実フレームより先にシークしないようにして最後のフレームを保持してください。

### HyperFrames の data-duration は何をするものですか?

コンポジションがどれくらい続くかを宣言する属性です。ランタイムはこれでコンポジションの終了を判断し、多くのシーンもこれを基準にアニメーションのペースを決めます。レイヤーをタイムラインに置くときは、レイヤーのスロットの長さと同じにしてください。

### 動画レイヤーの GSAP タイムラインは一時停止にしておくべきですか?

はい。`{ paused: true }` で作り、フレームごとのシークはホストに任せます。自分で再生するタイムラインは再生ヘッドではなく実時間で動くので、書き出しと一致しません。

### GSAP や HyperFrames のコンポジションの終端にシークすると、なぜ何も表示されないのですか?

ちょうど終端では、コンポジションが「終了」状態になり、何も描画されないことがあります。シーク先を終端の 1 フレーム手前に制限すれば、最後に見えているフレームが保持されます。

### 短いアニメーションを、長いクリップに合わせて引き伸ばすべきですか?

HyperFrames の書き出しに合わせたいなら、引き伸ばさないでください。書き出しは作成時のクロックで再生して `data-duration` を書き換えるだけで、時間のスケーリングはしません。試しにスケーリングすると、書き出しとの一致が悪くなりました(SSIM は 0.976 に対して 0.949)。

### プレビューと書き出しで見た目が違うのはなぜですか?

片方の経路だけが行っている手順を探してください。今回は、書き出しが `data-duration` を書き換えていて、プレビューは書き換えていませんでした。コードを読む前に、同じフレームを両方でレンダリングして比べてみてください。

## 次のステップ

レイヤーがスマホ上やオフラインでだけ真っ白になるなら、まず[iOS アプリ内で Web ベースのレンダラーをオフライン動作させる方法](/blogs/offline-web-renderer-ios-app-wkwebview)から確認してください。これらの比較に使ったフレームキャプチャは、[iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)にあります。[Subclip](subclip:inline-hyperframes-duration) の iPhone エディタでは、クリップと合っていない `data-duration` を、レイヤーを使う前にバリデータが指摘します。
