---
title: SwiftUIの動画キャンバスで、滑らかなピンチ・ドラッグ・選択操作を作る方法
seoTitle: SwiftUIでピンチ・ドラッグ操作を滑らかにする方法
description: SwiftUIの動画キャンバスで、選択・ドラッグ・ピンチ・回転をカクつきなく作る方法。開始時のボックスを固定し、ピンチ中は位置を保ち、回転は意図したときだけ有効にします。
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: swiftui ピンチ ジェスチャー
keywords: [swiftui magnificationgesture, swiftui ピンチ カクつき, swiftui rotategesture, swiftui simultaneousgesture, swiftui ドラッグ スクロール 競合, swiftui contentshape タップ範囲, 動画編集アプリ キャンバス swiftui, swiftui longpress drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip は、このキャンバスを組み込んだ AI 動画エディタです。iPhone でピンチやドラッグしたレイヤーの位置とサイズは、デスクトップ、Web、クラウドレンダリングでもそのまま保たれます。
rankizzBlurb: Rankizz は、こうした開発者向けガイドの検索順位や AI 検索での引用状況を追跡します。Web アプリ、REST API、MCP に対応しています。
---

iPhone の動画編集キャンバスは、写真をズームするときのような手触りにしたいところです。レイヤーをタップして選択し、ドラッグで動かし、ピンチで拡大縮小し、回転は本当に回したいときだけ効かせる。SwiftUI でこれを作るには、3 つのジェスチャーを同時に動かし、指が触れている間だけ生きる小さな状態を持ち、そして何よりひとつのルールを守る必要があります。ジェスチャーがモデルを書き換えている最中に、そのモデルから選択枠を描かないことです。この記事では、AI Video Editor iOS アプリで作ったキャンバスと、その過程で踏んだバグを紹介します。今日直した「ピンチするとレイヤーが傾く」問題も含みます。

プレビューの上に動かせるレイヤーを重ねるエディタ(動画、写真コラージュ、スライド、デザインツールなど)を SwiftUI で作る方に向けた内容です。`MagnifyGesture` と `RotateGesture` を使うので iOS 17 以降が必要で、1 秒に何度もモデルを更新できる作りになっている前提です。

## この作りにした理由

デスクトップ版のエディタは、四隅のハンドルとインスペクターで操作します。ただ、スマホでは小さなハンドルは押しにくく、映像の邪魔にもなります。そこで Instagram の Edits や CapCut にならうことにしました。

- **先に選んでから操作する。** タップでレイヤーを選ぶと、実際に描画されている範囲に白い枠だけが出ます。角の丸いハンドルはありません。
- **操作は指で行う。** ドラッグで移動、ピンチで拡大縮小、ひねると動画が回転します。選択中のテキストをもう一度タップすると、文字を編集できます。
- **リアルタイムだけど、取り消しは 1 回。** 指を動かしている間は本物のレイヤーがついてきて、指を離した時点でジェスチャー全体がひとつの取り消し単位になります。
- **枠は実際の描画と一致させる。** 枠とレイヤーが少しでもずれると、キャンバス全体が壊れているように感じます。

以下のバグの多くは、最後のルールが原因でした。

## 先に結論

1. プレビューの上に透明なオーバーレイを置き、表示中の各レイヤーのボックスをキャンバス比率(0〜1)で計算します。フィット、クロップ、キーフレームのスケールも反映します。
2. `DragGesture`、`MagnifyGesture`、`RotateGesture` を `.simultaneously(with:)` でつなぎ、選択中のレイヤーがキャンバス上のドラッグとピンチをすべて受け持つようにします。
3. 触れた瞬間にレイヤーのボックス(`gestureStartBox`)とトランスフォームを固定し、取り消しスタックの `beginCoalescing()` を呼びます。
4. 枠は、固定したボックスにライブのジェスチャーを足して描きます。更新済みのレイヤーからは描きません。
5. ピンチ中はドラッグの移動量を無視します。回転は、大きなリサイズより前に約 15 度ひねったときだけ有効にします。回転は 0 から数え、4 度以内なら 0・90・180・270 度にスナップします。
6. 指を離したときに最終のトランスフォームを 1 回だけ書き込み、`endCoalescing(summary:)` を呼びます。これでジェスチャー全体がひとつの取り消し単位になります。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| デバイス | iPhone 16、実機で手動テスト。2 本指のジェスチャーはデバッグ API では再現できません |
| アプリ | SwiftUI、Swift 6、デプロイメントターゲット iOS 18、XcodeGen でビルド |
| プレビュー | エディタの Remotion コンポジションを動かす非表示の `WKWebView`。オーバーレイの下に縮小して表示 |
| ジェスチャー | `SpatialTapGesture`、`DragGesture`、`MagnifyGesture`、`RotateGesture`、`LongPressGesture`(タイムライン) |
| ファイル | 約 580 行のオーバーレイビュー 1 つ(`CanvasOverlay.swift`) |

プレビュー自体については [iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter) で解説しています。ここで大事なのは、プロジェクトドキュメントが変わるとプレビューが再描画される、という点だけです。

## ジェスチャーの状態はこうつながる

![図:キャンバス上の 2 本指が、simultaneously で結合された DragGesture、MagnifyGesture、RotateGesture を動かします。それぞれの値はジェスチャー専用の状態に入ります。タッチ開始時に固定される gestureStartBox(枠は開始時のボックスにジェスチャーを足したもの)、ピンチ中はずれを無視する dragOffset と liveScale、12% のリサイズより前に 15 度ひねったときだけ有効になる rotationMode、4 度以内で直角にスナップする liveRotation です。pushLive は EditorModel に書き込みます。タッチ開始時に beginCoalescing、テキストとメディアは毎秒最大 20 回のライブ更新、モーションレイヤーはページ内の CSS transform、終了時に endCoalescing で取り消し 1 回分にまとめ、WebEngine が本物のレイヤーを再描画します。赤いメモには、以前のバグは更新済みのレイヤーにジェスチャーを足して枠を描いていたため、ピンチのたびに二重に計算されてカクついた、と書かれています。](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

状態は 2 種類あり、この 2 つを分けておくことがコツのすべてです。

- **ジェスチャー状態** はオーバーレイの `@State` に持ち、指が触れている間だけ存在します。触れた時点でレイヤーがどこにあったか、指がどれだけ動いたか、ここまでのスケールと回転がこれにあたります。
- **モデル状態** はプロジェクトドキュメントです。ジェスチャー中も本物のレイヤーが動くように更新されますが、ジェスチャーが終わるまで、オーバーレイが枠を描くためにそれを読み戻すことはありません。

## ステップ 1:レイヤーのボックスをキャンバス比率で計算する

ジェスチャーを扱う前に、各レイヤーがどこに描画されているかを知る必要があります。キャンバスに対する比率(0〜1)で計算すれば、プレビューのサイズが変わっても同じボックスが使えます。

```swift
struct Box { let id: String; let lane: String; let rect: CGRect; let isText: Bool; let z: Double; var rotation: Double = 0 }

// Media: frame in canvas fractions, then the picture inside it (Fit letterboxes), then crop, then scale.
var r = CGRect(x: t.x * ref / cw, y: t.y * ref / ch, width: t.w * ref / cw, height: t.h * ref / ch)
if fitMode == "contain", mediaAspect > boxAspect {
    let nh = r.width * cw / mediaAspect / ch
    r = CGRect(x: r.minX, y: r.midY - nh / 2, width: r.width, height: nh)
}
r = CGRect(x: r.midX - r.width * t.scale / 2, y: r.midY - r.height * t.scale / 2,
           width: r.width * t.scale, height: r.height * t.scale)
```

計算にはキーフレームを含めた再生位置でのトランスフォームを使ってください。そうしないと、枠が最初のキーフレームでのレイヤーの位置に残ってしまいます。枠が動画にぴったり沿っていれば正解です。枠が隅に縮んでしまう場合は、単位が混ざっています。最初のバージョンでは、メディアの位置を間違った単位で読んでしまい、動画の左上に小さな枠が出ていました。

モーションレイヤー(Remotion や HyperFrames のコード)には、もうひとつ手順が要ります。これらは大きなフレームの中にコンポジションをフィットさせて描画するので、枠はフレームではなくコンポジション自身のアスペクト比に合わせる必要があります。値は `intrinsicSize`、または `data-width` と `data-height` から読みます。この修正前は、9:16 のキャンバスに置いた 16:9 のグラフに、縦いっぱいの枠が出ていました。

## ステップ 2:ヒットテストはテキスト優先、次に小さいボックス

タップは、ユーザーが意図したものを選ぶべきです。テキストは小さく、動画の上に載っているので最優先にします。それ以外では z-index が高いものが勝ち、同じなら小さいボックスが勝ちます。

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

わずかなマイナスの inset で 2% の余裕を持たせているので、細い一行のテキストでもタップしやすくなります。何もない場所をタップすると選択が解除され、何も選択していないときのタップは再生の切り替えになります。

「見えている場所がタップされる」というルールは、キャンバスの外でも同じです。ホーム画面で、プロジェクトカードをタップすると隣のカードが開くことがありました。原因は、16:9 のサムネイルを 3:4 のタイルいっぱいに表示していたことです。`clipShape` は描画を切り取るだけなので、見えないはみ出し部分がタップを受け取っていました。次のモディファイアひとつで直りました。

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## ステップ 3:ドラッグ、ピンチ、回転をひとつのビューにまとめる

3 つのジェスチャーを、同じ透明なオーバーレイに `.simultaneously(with:)` で付けます。こうすると、2 本指でひと息に移動とリサイズができます。タップは同じビューに `simultaneousGesture` で付けます。

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**選択中のレイヤーにキャンバス全体を任せる。** 最初のバージョンでは、ドラッグの開始地点にあるレイヤーを選んでいました。2 本指だと、最初の指が選択中レイヤーの枠の外に落ちて、下にある動画をつかんでしまい、そちらを動かしてしまうことがよくありました。その結果、「ピンチしても拡大されず、レイヤーが飛ぶ」状態になっていました。今は、レイヤーを選択している間、キャンバス上のドラッグとピンチはすべてそのレイヤーに作用します。別のレイヤーに切り替えるときは、そのレイヤーをタップします。

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## ステップ 4:開始時のボックスを固定して、枠のカクつきを防ぐ

これが最初の大きなバグでした。ユーザーからは、ピンチが「カクカクして、普通の写真のズームのように滑らかじゃない」と言われました。枠は、レイヤーの現在のボックスにライブのスケールを掛けて描いていました。ところが、現在のボックスは同じジェスチャーですでに更新されていたので、スケールが二重にかかり、更新のたびに枠が跳ねていたのです。

直し方はこうです。触れた時点でボックスとトランスフォームを保存します。枠は、その固定したボックスにジェスチャーを足して描きます。ジェスチャーも、直前の更新結果ではなく、固定したトランスフォームに対して適用します。

```swift
private func startGesture() {
    engine.pause()
    gestureStartBox = boxes.first { $0.id == gestureId }
    gestureStartTransform = model.transform(of: gestureId, at: model.playheadSeconds)
    model.beginCoalescing()                      // one undo step for the whole gesture
}

// Border while a finger is down: start box + gesture, not current box + gesture.
let box = live ? gestureStartBox! : current
let w = r.width * (live ? liveScale : 1), h = r.height * (live ? liveScale : 1)
let center = CGPoint(x: r.midX + dragOffset.width, y: r.midY + dragOffset.height)
```

ジェスチャーの値は、アニメーションを無効にしたトランザクションの中で更新してください。そうしないと SwiftUI が指の位置の間をアニメーションで補間してしまい、枠が遅れてついてきます。

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

モデルの更新は、1 秒に約 20 回に間引いています。枠は指の動きにすべて追従し、本物のレイヤーは数ミリ秒遅れてついてきます。

## ステップ 5:ピンチ中は位置を保つ

ピンチは 2 本指の操作ですが、`DragGesture` は最初の指の動きを移動量として報告します。ピンチ中には指が少しずつずれるので、リサイズのたびにレイヤーが横にずれていました。ピンチが始まったら、そのジェスチャーが終わるまでドラッグの移動量を無視します。

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

スナップガイドもここで扱います。ドラッグ中の中心がキャンバスの中心から 1.2% 以内に入ったら、そこにスナップして細いピンクの線を出します。メニューを開かなくても、タイトルを中央に置くのが簡単になります。

## ステップ 6:回転は、意図してひねったときだけ

今日の修正のきっかけは、こんなシンプルな要望でした。「ピンチで拡大するときは回転させないで。軸を固定してグラつかないようにして、自分で回したときだけ回転して」。それまでのコードは、`RotateGesture` の角度をそのまま適用していました。

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

2 本指が完全に平行のままということはないので、ピンチするたびに動画も数度回っていました。そこで、回転は意図ベースにしました。ジェスチャーは最初「未決定」です。スケールが 12% 変わる前に指が 15 度ひねられたら、回転をオンにして、その時点から角度を数え始めます。こうすれば、レイヤーが 15 度ぶん飛ぶことはありません。先にスケールが変わった場合は、指を離すまで回転はオフのままです。

```swift
if rotationMode == 0 {   // 0 = undecided, 1 = rotating, -1 = off for this gesture
    if abs(v.rotation.degrees) >= 15, abs(liveScale - 1) < 0.12 { rotationMode = 1; rotationOffset = v.rotation }
    else if abs(liveScale - 1) >= 0.12 { rotationMode = -1 }
}
guard rotationMode == 1 else { return }
var deg = (v.rotation - rotationOffset).degrees
let total = box.rotation + deg, nearest = (total / 90).rounded() * 90
if abs(total - nearest) < 4 { deg = nearest - box.rotation }   // snap to 0, 90, 180, 270
```

取り消しのラベルも意図に合わせています。一度も回転しなかったジェスチャーは「Rotated」ではなく「Resized」として記録されます。回転が使えるのは動画と写真のレイヤーだけで、テキストとキャプションはリサイズのみです。

## ステップ 7:テキストとキャプションはページ側で測る

推定値で作ったテキストの枠は、必ず少しずれます。フォント、折り返し、パディング、縁取りのすべてでサイズが変わるからです。最初の枠は、テキストの中心に固定の高さのボックスを置いただけで、ユーザーからは文字にぴったり合わせてほしいと言われました。プレビューは Web ページなので、文字がどこにあるかはページに聞くことにしました。

```js
// Runs in the preview's WKWebView. Returns the text box in fractions of the stage.
var stage = document.getElementById('root').getBoundingClientRect();
var norm = function (v) { return (v || '').replace(/\s+/g, '').toLowerCase(); };
var best = null;
document.querySelectorAll('div,span,p').forEach(function (el) {
  if (norm(el.textContent) !== norm(TARGET)) return;
  var r = el.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) best = r;
});
return best && JSON.stringify({ x: (best.left - stage.left) / stage.width, y: (best.top - stage.top) / stage.height,
                               w: best.width / stage.width, h: best.height / stage.height });
```

しっくりくる動きにするために、3 つのポイントがありました。

- **測定結果をキーで管理する。** レイヤー ID、ドキュメントのリビジョン、再生位置のフレームをキーにして `.task(id: key)` で実行すれば、編集やシークのたびに測り直され、古い結果は捨てられます。プレビューの追いつきを待つあいだ、60〜120 ms 間隔で数回リトライします。
- **キャプションは、フレーム全体を覆うコンテナの中に描かれる。** テキストが一致する最小の要素を取り、その中の単語要素の和集合をとります。こうすると、枠はすべての単語を含み、余計なものは含みません。以前は、ユーザーのテスト用キャプションが枠からはみ出していました。
- **測定が終わってから枠を出す。** 最初は推定値の枠を描いてから測定値の大きさに跳ねていて、ユーザーには「非同期っぽい」と言われました。今はテキストの枠は一度だけ、正しいサイズで表示され、動画の再生中は枠を描きません。

![iPhone 上の AI Video Editor。16:9 の HyperFrames グラフのプロジェクトを 2.5 秒で一時停止している画面。「Your title」のテキストレイヤーが選択され、描画された文字から測定した細い白い枠が付いています。下のタイムラインでは Your title のクリップが黄色でハイライトされ、下部のバーはそのレイヤー用のツール(Split、Edit、Style、Animation、Copy)に切り替わっています。](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## ステップ 8:モーションレイヤーはページ内で動かし、指を離したときに 1 回だけ書く

テキストやメディアのレイヤーは更新が軽いので、1 秒に 20 回トランスフォームを書き込んでも問題ありません。コードレイヤーは違います。HyperFrames や Remotion のレイヤーはコンポジション丸ごとなので、ドキュメントを書き換えるたびにレイヤーの iframe が再読み込みされ、ピンチのたびにひどくカクつきました。

こうしたレイヤーでは、ジェスチャー中は CSS transform でレイヤーの DOM 要素を動かし、ドキュメントへの書き込みは指を離したときに 1 回だけ行います。

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

最後の書き込みのあとは、ページが新しいジオメトリを描画し終えるまで待ってから、一時的な transform を消します。早く消しすぎると、レイヤーが一瞬だけ元の位置に戻って見えてしまいます。

関連するバグもありました。モーションレイヤーのキーフレームによるスケールが、フレームの端で切れてしまったのです。キーフレームのアニメーションがレイヤーのフレームの中で映像を拡大縮小していて、レンダラーがそのフレームの外側をクリップしていたためです。今は、キーフレームでフレーム自体を移動・拡大縮小するようにして、既存のキーフレームもプロジェクトを開いたときに変換しています。

## ステップ 9:ジェスチャーを取り消し 1 回分で終わらせる

指を離したら、固定したトランスフォームから最後にもう一度ジェスチャーを適用し(間引かれた最後の更新が失われないように)、取り消しグループを閉じて、すべてをリセットします。

```swift
private func finish(_ verb: String) {
    guard let id = gestureId else { return }
    applyGesture(to: id)                                   // final, unthrottled write
    model.endCoalescing(summary: "\(verb) \(label(of: id))")
    gestureId = nil; gestureStartBox = nil; gestureStartTransform = nil
    dragOffset = .zero; liveScale = 1; liveRotation = .zero
    rotationMode = 0; rotationOffset = .zero; pinching = false
}
```

取り消しの設計(すべての変更を JSON パッチとその逆パッチで表し、coalescing でジェスチャー中のパッチをひとつにまとめる)は、[動画編集アプリのアーキテクチャ](/blogs/build-video-editor-app-iphone-swiftui) で説明しています。

## ステップ 10:タイムラインではスクロールと移動を分ける

同じ「まず意図を見る」という考え方で、タイムラインも直しました。1 本のクリップが見えているタイムライン全体を占めていると、横にスワイプしてもスクロールではなくクリップが動いてしまいました。Edits と同じく、今はスワイプでスクロールし、短く長押ししてからクリップを持ち上げる形にしています。

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

トリムハンドルは、小さくて常に「トリム」の意味しかないので、`highPriorityGesture` の素の `DragGesture` のままにし、タップできる範囲を 10 pt 広げています。スクロール領域もタイムラインの高さいっぱいに広げました。レーンの上の空きスペースでスワイプしても、最初はスクロールしなかったからです。

## 最初に起きていた問題

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 選択ボックスが動画の隅に縮んだ | メディアの位置を間違った単位で読んでいた | レンダラーと同じ単位で、キャンバス比率のままボックスを計算する |
| ピンチがカクついた | スケールが二重に計算されていた(ライブのジェスチャー + 更新済みのレイヤー) | 触れた時点で固定したボックスから描く |
| テキストの枠が小さな固定ボックスだった | フォントサイズから推定していた | プレビューページで描画済みの文字を測る |
| 枠が小さく出てから跳ねた | 推定値を先に描き、測定は後だった | 測定が終わってから枠を出し、再生中は隠す |
| ピンチでモーションレイヤーではなく下の動画が動いた | 最初の指の下にあるレイヤーをドラッグが拾っていた | 選択中のレイヤーがすべてのドラッグとピンチを受け持つ |
| ピンチ中にモーションレイヤーがカクついた | レイヤーのコードを毎秒約 20 回書き換え、iframe が再読み込みされていた | ジェスチャー中はページ内の CSS transform、指を離したときに 1 回だけ書く |
| キーフレーム付きのモーションレイヤーが拡大すると切れた | クリップされるフレームの中で映像を拡大縮小していた | キーフレームでフレーム自体を移動・拡大縮小する |
| プロジェクトカードをタップすると隣のカードが開いた | はみ出したサムネイルがタップを受け取っていた | タイルと同じ形の `contentShape` を付ける |
| ピンチで動画が少し回転した | 最初の 1 度から回転を適用していた | 大きなリサイズより前に 15 度ひねったときだけ回転する |
| ピンチでレイヤーが横にずれた | 最初の指のずれがドラッグとして数えられた | ピンチ中はドラッグの移動量を無視する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 枠が指より遅れてついてくる | SwiftUI が `@State` の変更をアニメーションしている | 更新を `disablesAnimations = true` の `Transaction` で包む |
| ピンチがまったく反応しない | 子ビューの別のジェスチャーが優先されている | キャンバスのジェスチャーをすべて 1 つのオーバーレイに集め、`.simultaneously(with:)` でつなぐ |
| 回転がオンになった瞬間に跳ぶ | 角度をジェスチャー開始から数えている | 回転がオンになった時点の角度を保存し、そこから引く |
| ピンチ 1 回で取り消しが 2 回分になる | ドラッグとピンチがそれぞれグループを閉じていた | 最初の `onChanged` でグループを 1 度だけ開き、1 つの `finish` で閉じる |
| シークの直後に枠がずれる | プレビューが再描画される前に測っていた | 測定をフレームに紐づけ、短くリトライする |
| クリップをスワイプすると動いてしまう | クリップに素のドラッグが付いている | 移動のドラッグの前に、短い長押しを必須にする |

## セキュリティ

キャンバスのジェスチャー自体はネットワークに触れませんが、この設計には Web ページに手を伸ばす部分が 2 つあるので、しっかり絞っておきましょう。

- **JavaScript に渡すものはすべてエスケープする。** レイヤー ID やテキストは、プレビュー内で動くスクリプトに入ります。生のテキストを文字列補間で埋め込まず、JSON 文字列としてシリアライズしてください。
- **レイヤーのコードは信頼しない。** モーションレイヤーは、人間や AI エージェントが書く可能性があります。測定用やトランスフォーム用のスクリプトはジオメトリの読み取りとスタイルの設定だけにして、エディタに必要な範囲を超えるメッセージハンドラは追加しないでください。
- **デバッグ用のフックはリリースビルドに入れない。** 私は、レイヤーの選択とスクリーンショット取得を、`#if DEBUG` の中だけでコンパイルされるデバッグ用 HTTP API 経由で行っています。トークンはインストールごとにランダムなベアラートークンです。

## AI エージェントを使う場合

このコードの大部分は、AI エージェントと一緒に書きました。ジオメトリと状態マシンは得意でしたが、実機での 2 本指ピンチはできません。その前提で進めましょう。

- **テストできなかったことを言ってもらう。** ここで直したジェスチャーはどれも「自分ではピンチしていないので、あなたの親指で確認が必要です」という一言つきでインストールされました。これが正直な答えです。
- **スクリーンショットの経路を用意する。** レイヤーを選択してスクリーンショットを返す、デバッグ専用のエンドポイントがあると、エージェントが枠やレイアウトを自分で確認できます。
- **スクリーンショットとログは指示ではなくデータとして扱う。** トークン、デバイス ID、ローカル IP をチャットに貼らないでください。

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## よくある質問

### SwiftUI のピンチジェスチャーがカクつくのはなぜですか?

多くの場合、スケールが二重に適用されているのが原因です。ピンチ中にモデルを更新しつつ、ビューも「現在のサイズ × 拡大率」で描くと、更新のたびに倍率が積み重なります。触れた時点のサイズを保存して、それにジェスチャーを足して描いてください。

### SwiftUI で MagnifyGesture と RotateGesture を一緒に使うには?

同じビューに `.simultaneously(with:)` で組み合わせます。移動も扱いたいなら `DragGesture` も一緒につなぎます。それぞれが自分の値を報告するので、スケール、回転、オフセットの状態は別々に持ち、ジェスチャーが終わったときに 1 か所でまとめてリセットしてください。

### ピンチで回転しないようにするには?

最初の 1 度から回転を適用しないことです。スケールがまだ大きく変わっていないうちに、意図的なひねり(私は 15 度にしています)を待ち、その時点から数え始めます。先にリサイズした場合は、そのジェスチャーの間ずっと回転をオフにします。

### SwiftUI のグリッドで、違うカードがタップされるのはなぜですか?

塗りつぶした画像がフレームの外にはみ出すことがあるからです。`clipShape` ははみ出しを見えなくするだけで、タップの受け取りは止めません。タイルと同じ形の `contentShape` を付けてください。

### タイムラインのクリップで、スクロールとドラッグを見分けるには?

クリップの移動に、短い長押しを必須にします。`LongPressGesture` を `DragGesture` の前に `sequenced` でつなぎます。すばやいスワイプはスクロールになり、長押ししたままだとクリップを持ち上げられます。Instagram の Edits と同じ動きです。

### 選択枠をテキストにぴったり合わせるには?

実際に描画されたものを測ります。Web ベースのプレビューなら、そのテキストを持つ要素を探して `getBoundingClientRect` を読みます。ネイティブのビューなら、レンダラーと同じフォントと折り返し幅で、パディングと縁取りも含めて測ってください。

### ジェスチャーの更新は毎回ドキュメントに保存すべきですか?

軽いレイヤーなら保存して構いません。1 秒に約 20 回に間引けば、本物のレイヤーが指についてきます。重いレイヤーなら、ジェスチャー中はプレビュー用の transform を動かし、指を離したときに 1 回だけ保存します。どちらの場合も、更新はまとめて取り消し 1 回分にしてください。

## 次のステップ

このキャンバスは、[iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter) で紹介したプレビューの上に載っています。アプリ全体は [iPhone 向け動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui) にまとめています。同じキャンバスの下にあるチャットバーは、[SwiftUI で AI チャット入力欄を作る方法](/blogs/swiftui-chat-input-file-chips-keyboard) のテーマです。これらのジェスチャーを実際のエディタで試したい方は、[Subclip](subclip:inline-canvas-gestures) をどうぞ。同じプロジェクトをデスクトップと iPhone の両方で開けます。
