---
title: App Store Connect API で App Store のスクリーンショット、ヘッダー、検索結果素材をアップロードする方法
seoTitle: API で App Store のヘッダーとスクリーンショットをアップロードする方法
description: App Store Connect API で、iPhone と iPad のスクリーンショット、iOS 27 のプロダクトページのヘッダー、検索結果の動画をアップロードする方法を、実際に使った Node スクリプトで解説します。
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, app store ヘッダー画像, app store connect api スクリーンショット, スクリーンショット アップロード app store connect api, app store 検索結果 素材, ios 27 プロダクトページ ヘッダー, app store 検索結果 動画]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: この記事のアプリは Subclip の iPhone・iPad 向け Viral Captions です。Subclip では、検索結果素材にできる短い画面動画の録画と編集もできます。
rankizzBlurb: Rankizz は、新しいスクリーンショットやヘッダーを公開したあと、アプリのランディングページやストア関連の記事が Google で何位にいて、AI 検索に引用されているかを追跡します。
---

App Store のプロダクトページに載る画像は、App Store Connect API ですべてアップロードできます。iPhone と iPad のスクリーンショットはスクリーンショットセットで、iOS 27 で新しく加わったプロダクトページのヘッダーと検索結果素材は App Asset Library と配置(placement)で扱います。この記事では両方の流れを、2026 年 12 月 13 日に実際に使った Node スクリプトで紹介します。[Subclip](subclip:inline-viral-captions) の iOS アプリ Viral Captions(バージョン 2.0)向けに、iPhone のスクリーンショット 6 枚、iPad のスクリーンショット 6 枚、3840x1646 のヘッダー画像、5 秒の検索結果動画を出したときのものです。すべて処理が完了し、スクリプトからは何も審査に提出していません。

App Store Connect API のキーをすでに持っている iOS 開発者や、この作業を AI エージェントに任せたい人向けです。必要なのは、Mac か Node 18 以降が動くマシン、API キー、「提出準備中」のバージョン、完成した画像と動画のファイルです。以下の ID やキーはプレースホルダーです(`MY_APP_ID`、`MY_LOCALIZATION_ID`、`MY_KEY_ID`、`MY_ISSUER_ID`)。

## 先に結論

スクリーンショットと新しいクリエイティブ素材は、API の別々の部分を使います。

1. **スクリーンショット**:バージョンのローカライズを探し、ディスプレイタイプ用の `appScreenshotSets` を見つけるか作ります(1290x2796 なら `APP_IPHONE_67`、2732x2048 なら `APP_IPAD_PRO_3GEN_129`)。`POST /v1/appScreenshots` でファイルごとに枠を予約し、`uploadOperations` のすべての URL にバイトを `PUT` して、`uploaded: true` と MD5 の `sourceFileChecksum` でスクリーンショットを `PATCH` します。あとは `assetDeliveryState` が `COMPLETE` になるのを待ちます。
2. **ヘッダーと検索結果素材**:`GET /v1/apps/{id}/assetLibrary` を呼び、`category: "CREATIVE_ASSETS"` で `appAssetLibraryImages` か `appAssetLibraryVideos` のレコードを作ります。パーツをアップロードして `uploaded: true` で `PATCH` し、素材の `state` をポーリングします。最後に `placementType` を `PRODUCT_PAGE_HEADER_ASSET` か `APP_STORE_SEARCH_RESULTS_ASSET` にして、`appStoreVersionLocalization` へのリレーションを付けて `POST /v1/appAssetLibraryPlacements` を送ります。

どちらもバージョンと一緒に App Review に回ります。この記事のエンドポイントと enum は、すべて Apple の App Store Connect OpenAPI 仕様(バージョン 4.6.1)と照らし合わせて確認しました。

![App Store で各素材が表示される場所:検索結果素材(APP_STORE_SEARCH_RESULTS_ASSET、3:2 の画像または 5〜30 秒の動画)は検索に表示され、アプリをタップするとプロダクトページのヘッダー(PRODUCT_PAGE_HEADER_ASSET、3840x1646 の画像または動画)が開き、下にスクロールすると iPhone 6.9 インチと iPad 13 インチのスクリーンショットセットが出る。配置とスクリーンショットセットは App Store バージョンのローカライズが持っている](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## iOS 27 で変わったこと:ヘッダーと検索結果素材

iOS 27 では、App Store でのアプリの見せ方に 2 つのクリエイティブ素材が加わりました。プロダクトページの上部に出る横長の **プロダクトページのヘッダー** と、App Store の検索でアプリに表示される **検索結果素材** です。どちらも画像か動画にでき、重要なものを収めるべきセーフエリアがあり、スクリーンショットと同じくバージョンのローカライズごとに紐づけます。

私たちが作り、App Store Connect に受け付けられた仕様は次のとおりです。

| 素材 | サイズ | 形式 | セーフエリア | 補足 |
| --- | --- | --- | --- | --- |
| プロダクトページのヘッダー | 3840x1646 | 画像または動画 | x 1097、y 493 から 1646x661 | ユニバーサル素材は PNG 必須 |
| 検索結果素材 | 3:2、最小 1920x1280、最大 3840x2560 | 画像または動画 | x 836、y 765 から 2168x1030(最大サイズ時) | 動画は 5〜30 秒、30 または 60 fps、検索では無音で再生 |
| iPhone のスクリーンショット | 1290x2796(6.9 インチ) | PNG または JPEG | なし | ディスプレイタイプ `APP_IPHONE_67` |
| iPad のスクリーンショット | 2732x2048(13 インチ、横向き) | PNG または JPEG | なし | ディスプレイタイプ `APP_IPAD_PRO_3GEN_129` |

どのファイルもアルファチャンネルを含めてはいけません。アップロード前に、すべての PNG を単色の背景に統合してください(ImageMagick なら `-background white -alpha remove -alpha off` でできます)。

ヘッダーには、Subclip のロゴとワードマーク、「Add viral captions in one tap」の一文、7 枚のキャプションスタイルのカード、「tap」という単語をタップする指を並べました。大事なものはすべて、中央の 1646x661 のセーフエリアに収めています。

![Viral Captions の 3840x1646 の App Store プロダクトページ用ヘッダーを縮小したもの。上に Subclip のロゴと青とティールのワードマーク、見出し「Add viral captions in one tap」、その下に話すクリエイターを映した縦長のキャプションスタイルのカードが 7 枚並ぶ。中央のカードは「Dynamic Captions」で、ほかに「moments people REMEMBER」「right captions can」「If your videos」「building with Subclip」「that already look good feel native」がある。黄色い 3D の指差しが「tap」という単語をタップしている](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

この静止画のヘッダーは最初の版でした。翌日、6 秒のヘッダー動画に差し替えました。手が「tap」をタップするあいだ、ロゴと見出しは中央にあり、続いて文字が上へ移動し、7 本のキャプション動画が 1 本ずつ現れ、最後にすべてのカードが一斉に光ります。アップロードは同じ App Asset Library の流れで、古いヘッダーの配置を削除してから、新しい `referenceName` の `appAssetLibraryVideos` 素材として上げました(下の「配置済みのヘッダーや検索素材を差し替える」を参照)。

![Viral Captions のヘッダー動画(アニメーション)。中央に Subclip のロゴと「Add viral captions in one tap」があり、黄色い 3D の指差しが波紋とともに「tap」をタップする。続いて文字が上へ移動し、クリエイターを映した縦長のキャプションスタイルの動画 7 本が左から右へ 1 本ずつ現れ、最後にすべてのカードが一斉に光る。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

検索結果素材は、1920x1280、30 fps、ちょうど 5.0 秒で音声トラックなしの動画にしました。上にロゴと見出しを置き、その下に 7 列のキャプションカードの壁が縦にスクロールします。列ごとに上と下へ交互に動きます。各列は 5 秒でちょうど 1 周期分動くので、最後のフレームが最初のフレームと一致し、ループがつながって見えます。

![1920x1280 の検索結果動画の 0 秒、1.25 秒、2.5 秒の 3 フレーム。どのフレームも上部の白地に Subclip のロゴと見出し「Add viral captions in one tap」があり、その下でクリエイターを映したキャプションスタイルのカードが 7 列、フレームごとに上下に動いている](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## 検証した環境

| 項目 | 内容 |
| --- | --- |
| マシン | Mac、Node 18 以降(組み込みの `fetch` と `crypto` を使用、パッケージなし) |
| API | App Store Connect API、OpenAPI 仕様 4.6.1 |
| アプリ | iOS アプリ 1 本。バージョン 2.0 が「提出準備中」、ローカライズは 1 つ(英語) |
| ファイル | iPhone 用 PNG 6 枚(1290x2796)、iPad 用 PNG 6 枚(2732x2048)、ヘッダー PNG(3840x1646)、検索用 MP4(1920x1280) |
| 日付 | 2026 年 12 月 13 日 |

## 認証のおさらい

API は、`.p8` キーを使って ES256 で署名した有効期限の短い JWT を受け付けます。セットアップ全体(キーの作成、ロールの選び方、エージェント用のドキュメントファイル)は [App Store Connect API と AI エージェント用スクリプトでリリース作業を自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)にあります。以下のスクリプトで共通に使う小さなヘルパーはこれです。パッケージは要りません。

つまずきやすい点が 1 つあります。Node の `crypto.sign` はデフォルトで DER 形式の署名を返しますが、JWT には 64 バイトの生の形式が必要です。`dsaEncoding: "ieee-p1363"` を渡してください。

```js
// asc.cjs: token + tiny API helper. Key file lives outside the repo.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_ID = process.env.MY_KEY_ID;        // e.g. set in a shell profile, never in the repo
const ISSUER_ID = process.env.MY_ISSUER_ID;
const key = fs.readFileSync(path.join(os.homedir(), '.appstoreconnect/private_keys', `AuthKey_${KEY_ID}.p8`));

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' });
  const body = b64({ iss: ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

const TOKEN = jwt(); // valid for about 18 minutes, under Apple's 20 minute limit

async function api(method, url, body) {
  const full = url.startsWith('http') ? url : 'https://api.appstoreconnect.apple.com' + url;
  const res = await fetch(full, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

module.exports = { api, fs, crypto };
```

キー ID と issuer ID は環境変数かホームフォルダの env ファイルに置き、`.p8` ファイルはどのリポジトリにも入れないでください。

## ステップ 1:バージョンとそのローカライズを探す

スクリーンショット、ヘッダー、検索結果素材は、どれも **App Store バージョンのローカライズ** にぶら下がっています。だから最初の仕事はその ID を手に入れることです。読み取り専用の呼び出し 3 つで済みます。

```js
const { api } = require('./asc.cjs');

const apps = await api('GET', '/v1/apps?filter[bundleId]=com.example.myapp');
const app = apps.data[0];                                   // MY_APP_ID

const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?limit=10`);
const v = versions.data.find((x) => x.attributes.versionString === '2.0' && x.attributes.platform === 'IOS');

const locs = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
for (const l of locs.data) {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`);
  console.log(l.id, l.attributes.locale,
    sets.data.map((s) => `${s.attributes.screenshotDisplayType}:${(s.relationships.appScreenshots.data || []).length}`).join(' '));
}
```

出力を見れば、どのディスプレイサイズにすでにスクリーンショットがあるかがわかります。私たちの場合、2.0 の下書きには、バージョン 1.x から引き継いだ古い `APP_IPHONE_65` のセット(スクリーンショット 4 枚)と、古いスクリーンショット 4 枚の iPad のセットが残っていました。使いたいローカライズの ID を、アップロード用スクリプトに `MY_LOCALIZATION_ID` としてコピーします。

## ステップ 2:スクリーンショットセットにスクリーンショットをアップロードする

スクリーンショットのアップロードは 4 つの動きです。セットを見つけるか作る、スクリーンショットの枠を予約する、パーツをアップロードする、チェックサムで確定する。Apple はファイルをパーツに分け、`uploadOperations` でパーツごとに署名付き URL、メソッド、ヘッダー、オフセット、長さを返してくれます。

![App Store Connect API でスクリーンショットを 1 枚アップロードする流れ:ローカライズの appScreenshotSets を GET してセットを探し、fileName と fileSize を付けた POST /v1/appScreenshots で予約し、各 uploadOperation に PUT してパーツをアップロードし、uploaded true と MD5 チェックサムの PATCH で確定して、assetDeliveryState が COMPLETE になるまでポーリングする](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### ディスプレイタイプとサイズ

Apple が受け付けるピクセルサイズは、ディスプレイタイプで決まります。最近の iPhone と iPad のアプリなら、この 2 つで足ります。

| デバイス | ディスプレイタイプ | アップロードしたサイズ |
| --- | --- | --- |
| iPhone 6.9 インチ | `APP_IPHONE_67` | 1290x2796 縦向き |
| iPhone 6.1 インチ | `APP_IPHONE_61` | 1179x2556 縦向き(「提出時のつまずき」を参照) |
| iPad 13 インチ | `APP_IPAD_PRO_3GEN_129` | 2732x2048 横向き |

6.9 インチの iPhone のセットだけを用意すると、App Store Connect が小さい iPhone 向けに縮小してくれます。ただし、それは小さいサイズのセットがないときだけです。そこで古い 6.5 インチのセットを削除し(ステップ 4)、新しい 6.9 インチのスライドがすべての iPhone に表示されるようにしました。

### アップロード用スクリプト

これは iPhone 用のスクリプトで、読みやすいように削って整形しています。フォルダ内の PNG をファイル名順にすべてアップロードするので、ファイル名は `01-cover.png`、`02-styles.png` のように付けてください。

```js
// shots.cjs: node shots.cjs ./iphone-pngs
const { api, fs, crypto } = require('./asc.cjs');
const path = require('path');

const LOC = 'MY_LOCALIZATION_ID';
const TYPE = 'APP_IPHONE_67';               // 1290x2796
const dir = process.argv[2];

(async () => {
  // 1. Find or create the set for this display type
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
  if (set && (set.relationships.appScreenshots.data || []).length) {
    console.log('set already has screenshots, stopping');  // replace on purpose, see Step 4
    return;
  }
  if (!set) {
    set = (await api('POST', '/v1/appScreenshotSets', { data: {
      type: 'appScreenshotSets',
      attributes: { screenshotDisplayType: TYPE },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
    } })).data;
  }

  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
    const buf = fs.readFileSync(path.join(dir, f));

    // 2. Reserve: Apple answers with uploadOperations
    const sc = (await api('POST', '/v1/appScreenshots', { data: {
      type: 'appScreenshots',
      attributes: { fileName: f, fileSize: buf.length },
      relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
    } })).data;

    // 3. Upload each part exactly as described
    for (const op of sc.attributes.uploadOperations) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part upload ' + res.status);
    }

    // 4. Commit with the MD5 checksum of the whole file
    await api('PATCH', `/v1/appScreenshots/${sc.id}`, { data: {
      type: 'appScreenshots', id: sc.id,
      attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') },
    } });
    console.log('uploaded', f);
  }

  // 5. Give processing a moment, then read the state of every screenshot
  await new Promise((r) => setTimeout(r, 15000));
  const check = await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of check.data) {
    console.log(s.attributes.fileName, s.attributes.assetDeliveryState?.state,
      JSON.stringify(s.attributes.assetDeliveryState?.errors || []));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### assetDeliveryState を確認する

`assetDeliveryState.state` は `AWAITING_UPLOAD`、`UPLOAD_COMPLETE` と進み、最後は `COMPLETE` か `FAILED` になります。失敗したときは `assetDeliveryState.errors` に理由が出ます(よくあるのは、ディスプレイタイプとサイズが合わないケースです)。私たちの 12 枚は、最初の確認ですべて `COMPLETE` でした。

![最終版の iPhone スクリーンショット 6 枚(各 1290x2796)を横に並べたもの。Subclip のロゴと「Dynamic Captions」を表示した iPhone を持つ手の「Add viral captions in one tap」、Styles タブの「12 caption styles that keep them watching」、キャプションのタイムラインの「Every word perfectly timed」、言語チップの「Captions in 99 languages」、書き出し設定のカードの「Export in 1080p ready for every feed」、カラーパネルの「Make it yours fonts and colors」](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

iPad 用のスクリプトは `TYPE = 'APP_IPAD_PRO_3GEN_129'` にしただけで、ほぼ同じです。違うのは、止まる代わりにセット内の古いスクリーンショットを先に削除する点です。

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![最終版の iPad スクリーンショット 6 枚(2732x2048 の横向き)を 3 枚ずつ 2 段に並べたもの。キャプションエディタを表示した iPad を両手で持つ表紙の「Add viral captions in one tap」、「12 caption styles that keep them watching」、「Every word perfectly timed」、「Captions in 99 languages」、「Export in 1080p ready for every feed」、「Make it yours fonts and colors」](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### スクリーンショットの順番を決める

スクリーンショットは追加した順に表示されます。スクリプトがファイル名順にアップロードするのはそのためです。あとで再アップロードせずに並べ替えるには、`PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` で、並べたい順に ID を指定してセットのスクリーンショット一覧を置き換えます。

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## ステップ 3:App Asset Library でヘッダーと検索結果素材をアップロードする

ヘッダーと検索結果素材は、スクリーンショットセットを使いません。置き場所はアプリの **App Asset Library** です。画像や動画をライブラリに 1 回アップロードし、どこに表示するか(`PRODUCT_PAGE_HEADER_ASSET` か `APP_STORE_SEARCH_RESULTS_ASSET`)と、どのバージョンのローカライズかを示す **配置(placement)** を作ります。

![App Asset Library を通したヘッダーと検索結果素材の流れ:1. GET /v1/apps/{id}/assetLibrary でライブラリを取得、2. POST appAssetLibraryImages または appAssetLibraryVideos で素材を作成、3. 各 uploadOperation に PUT してパーツをアップロード、4. uploaded true の PATCH で確定して状態をポーリング、5. POST appAssetLibraryPlacements とバージョンのローカライズで配置、6. バージョンと一緒に App Review へ](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### 流れ

1. `GET /v1/apps/{id}/assetLibrary` がライブラリの ID(タイプ `appAssetLibraries`)を返します。
2. `POST /v1/appAssetLibraryImages` または `POST /v1/appAssetLibraryVideos` を、`category: "CREATIVE_ASSETS"`、`fileName`、`fileSize`、`referenceName`、`assetLibrary` リレーション付きで送ります。レスポンスに `uploadOperations` が入っています。`referenceName` は使い回せないので、アップロードのたびに新しい名前を付けてください。
3. スクリーンショットとまったく同じように、各パーツを `PUT` します。
4. `uploaded: true` で `PATCH /v1/appAssetLibraryImages/{id}`(または `Videos`)を送ります。これらのレコードにチェックサムのフィールドはありません。
5. `state` が `AWAITING_UPLOAD` と `UPLOAD_COMPLETE` を抜けるまで、素材を `GET` でポーリングします。私たちの場合、どちらのファイルも `PREPARE_FOR_SUBMISSION` になりました。`FAILED` のときは `stateDetails` が付いてきます。
6. `placementType` と 2 つのリレーション(`image` か `video`、そして `appStoreVersionLocalization`)を付けて `POST /v1/appAssetLibraryPlacements` を送ります。

### スクリプト全体

実際に実行したスクリプトを、読みやすく整形したものです。ヘッダー画像と検索結果動画を 1 つのループで処理します。

```js
// creative.cjs: header image + search results video
const { api, fs } = require('./asc.cjs');
const path = require('path');

const APP = 'MY_APP_ID';
const LOC = 'MY_LOCALIZATION_ID';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jobs = [
  { kind: 'Images', file: './assets/header-3840x1646.png',
    placement: 'PRODUCT_PAGE_HEADER_ASSET', rel: 'image' },
  { kind: 'Videos', file: './assets/search-results-video-1920x1280.mp4',
    placement: 'APP_STORE_SEARCH_RESULTS_ASSET', rel: 'video' },
];

(async () => {
  // 1. The app's asset library
  const lib = (await api('GET', `/v1/apps/${APP}/assetLibrary`)).data;

  for (const j of jobs) {
    const buf = fs.readFileSync(j.file);
    const name = path.basename(j.file);
    const T = 'appAssetLibrary' + j.kind;        // appAssetLibraryImages or appAssetLibraryVideos

    // 2. Create the asset record
    const asset = (await api('POST', `/v1/${T}`, { data: {
      type: T,
      attributes: {
        category: 'CREATIVE_ASSETS',
        fileName: name,
        fileSize: buf.length,
        // must be new for every upload: a reused reference name is rejected
        referenceName: `My App 2.0 ${j.rel === 'image' ? 'header' : 'search results'} ${new Date().toISOString().slice(0, 10)}`,
      },
      relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: lib.id } } },
    } })).data;

    // 3. Upload the parts
    for (const op of asset.attributes.uploadOperations || []) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part ' + res.status + ' ' + (await res.text()).slice(0, 200));
    }

    // 4. Commit
    await api('PATCH', `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

    // 5. Poll until processing finishes (up to 4 minutes)
    let state;
    for (let i = 0; i < 40; i++) {
      await sleep(6000);
      state = (await api('GET', `/v1/${T}/${asset.id}`)).data.attributes.state;
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) break;
    }
    console.log(name, 'asset state', state);
    if (state === 'FAILED') {
      const g = (await api('GET', `/v1/${T}/${asset.id}`)).data;
      console.log(JSON.stringify(g.attributes.stateDetails));
      continue;
    }

    // 6. Place it on the version localization
    const p = (await api('POST', '/v1/appAssetLibraryPlacements', { data: {
      type: 'appAssetLibraryPlacements',
      attributes: { placementType: j.placement },
      relationships: {
        [j.rel]: { data: { type: T, id: asset.id } },
        appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } },
      },
    } })).data;
    console.log(name, 'placement', p.attributes.placementType, p.attributes.state);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### 実際に見えた状態

| レコード | 見えた状態 | 意味 |
| --- | --- | --- |
| アップロード後の画像と動画の素材 | `PREPARE_FOR_SUBMISSION` | 処理済みで準備完了。バージョンを待っている |
| 両方の配置 | `ACTIVE` | ローカライズに紐づいた |

正直に書いておくと、仕様 4.6.1 の配置の状態の enum には `ASSET_PROCESSING`、`FAILED`、`PARENT_*` 系の状態(`PARENT_PREPARE_FOR_SUBMISSION`、`PARENT_READY_FOR_REVIEW`、`PARENT_WAITING_FOR_REVIEW`、`PARENT_IN_REVIEW`、`PARENT_APPROVED`)が並んでいて、`ACTIVE` はありません。それでもレスポンスは `ACTIVE` でした。`FAILED` 以外の配置の状態は成功と見なし、生の値をログに残しておきましょう。

ヘッダーと検索結果素材は、バージョンと一緒に審査されます。別に提出する必要はなく、私たちのスクリプトも何も提出していません。ライフサイクル後半の素材の状態(`READY_FOR_REVIEW`、`WAITING_FOR_REVIEW`、`IN_REVIEW`、`ACCEPTED`、`APPROVED`、`REJECTED`)は、審査中のバージョンに合わせて変わります。

### 配置済みのヘッダーや検索素材を差し替える

デザインを変えたあとなど、バージョンのヘッダーや検索結果素材を入れ替えるときは、新しい素材を配置する前に同じ種類の古い配置を削除します。古いファイルは Asset Library に残り、消えるのは配置だけです。スクリプトのステップ 6 の前にこれを実行してください。

```js
// remove this localization's existing placement of the same type, then place the new asset
const placementType = 'APP_STORE_SEARCH_RESULTS_ASSET'; // or 'PRODUCT_PAGE_HEADER_ASSET'
const old = (await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/placements?limit=50`)).data
  .filter((p) => p.attributes.placementType === placementType);
for (const p of old) {
  await api('DELETE', `/v1/appAssetLibraryPlacements/${p.id}`);
  console.log('removed old placement', p.id);
}
```

私たちはこの方法で、3 本のアプリの最初の検索結果動画とヘッダー動画を新しいバージョンに差し替えました。新しいファイルは新しい `referenceName` でアップロードしてください。古い名前を使い回すと拒否されます。下書きのバージョンを探して配置を一度に差し替える、実際に使ったスクリプト全体は [Claude Code で App Store のスクリーンショット、ヘッダー、検索動画を作った方法](/blogs/app-store-screenshots-claude-code)にあります。

### 同じ API でできるほかのこと

App Asset Library は、この 2 つの素材のためだけのものではありません。仕様 4.6.1 には次のものも載っています。

- **ほかの配置タイプ**:`APP_SCREENSHOT`、`APP_PREVIEW`、`IMESSAGE_APP_SCREENSHOT`、`SEARCH_RESULTS_ADS_ASSET`、`TODAY_TAB_ADS_ASSET`、`EVENT_CARD_ASSET`、`EVENT_DETAILS_PAGE_ASSET`、`RETENTION_MESSAGE_ASSET`。
- **素材のカテゴリ**:`CREATIVE_ASSETS` と `APP_SCREENSHOTS_AND_PREVIEWS`。
- **ライブラリの機能**:`APP_STORE_VERSIONS`、`CUSTOM_PRODUCT_PAGES`、`PRODUCT_PAGE_OPTIMIZATIONS`、`IN_APP_EVENTS`、`IN_APP_PURCHASES`、`SUBSCRIPTIONS`、`RETENTION_MESSAGING`、`GAME_CENTER`、`APP_CLIPS`、`APPLE_ADS`。
- **配置のほかの対象**:配置は `appStoreVersionLocalization` のほかに、`appCustomProductPageLocalization`、`appStoreVersionExperimentTreatmentLocalization`(プロダクトページの最適化)、`appEventLocalization`、`retentionMessageVersion` も指せます。
- **並べ替え**:`POST /v1/appAssetLibraryPlacementOrderingRequests` で、グループ内の配置の順番を決められます。
- **API から仕様を取得**:`GET /v1/appAssetLibraryRefData` は、画像と動画の仕様(寸法、アスペクト比、`alphaAllowed`、フレームレート、長さ、`universalAsset`、対応する配置タイプ)を返します。私たちは上の公開仕様を使いましたが、コードでサイズを確認するならここです。

## ステップ 4:古いスクリーンショットセットを差し替える・削除する

セットを差し替えるには、中のスクリーンショットを削除して新しいものをアップロードします。ディスプレイサイズごと外すなら、スクリーンショットを削除してからセットを削除します。次のスクリプトで古い 6.5 インチのセットを消し、6.9 インチのスライドがすべての iPhone に縮小表示されるようにしました。

```js
// delete-set.cjs: removes the old 6.5 inch iPhone set from one localization
const { api } = require('./asc.cjs');
const LOC = 'MY_LOCALIZATION_ID';

(async () => {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  const old = sets.data.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_65');
  if (!old) return console.log('no 6.5 set');

  for (const r of old.relationships.appScreenshots.data || []) {
    await api('DELETE', `/v1/appScreenshots/${r.id}`);
  }
  await api('DELETE', `/v1/appScreenshotSets/${old.id}`);

  const after = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  for (const s of after.data) console.log('now', s.attributes.screenshotDisplayType, (s.relationships.appScreenshots.data || []).length);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

削除が影響するのは下書きのバージョンだけですが、削除であることに変わりはありません。実行する前に、何が消えるかを表示して確認してください。

## App Store Connect の Web 画面で同じことをする

クリックで済ませたいなら、ここまでの作業はすべて App Store Connect の Web サイトでもできます。

1. **アプリ** を開いてアプリを選び、**iOS App** の下にある「提出準備中」のバージョンを選びます。
2. **プレビューとスクリーンショット** でディスプレイサイズのタブ(iPhone 6.9"、iPad 13")を選び、PNG か JPEG のファイルをドラッグして入れ、ドラッグで並べ替えます。**すべて削除** でセットを空にできます。
3. ヘッダーと検索結果素材は、同じバージョンページのクリエイティブ素材のセクションか、アプリのサイドバーにある **Asset Library** を使います。そこでヘッダーの画像か動画と、検索結果の画像か動画をアップロードして保存します。
4. いつもどおりバージョンを提出します。ヘッダーと検索結果素材も一緒に審査されます。

1 回きりなら画面のほうが速いです。複数のローカライズを出すとき、リリースのたびにスライドを作り直すとき、アップロードをエージェントに任せるときは、API のほうが有利です。

## エンドポイントの見つけ方

Apple の App Store Connect API のドキュメントページは JavaScript で描画されるので、普通に取得すると(多くのエージェントの Web ツールでも)ページタイトルしか取れません。確実な情報源は、Apple が zip で公開している OpenAPI 仕様です。一度ダウンロードして、検索しましょう。

```bash
mkdir -p ~/asc-spec && cd ~/asc-spec
curl -LO https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip
unzip -o app-store-connect-openapi-specification.zip

# Every path that mentions the asset library
python3 -c "import json; s=json.load(open('openapi.oas.json')); print(s['info']['version']); [print(p, [m for m in v if m != 'parameters']) for p, v in s['paths'].items() if 'assetlibrar' in p.lower()]"

# The values a placementType accepts
jq '.components.schemas.AppAssetLibraryPlacementType.enum' openapi.oas.json

# Quick text search
grep -o '"PRODUCT_PAGE_HEADER_ASSET"' openapi.oas.json | head -1
```

`/v1/apps/{id}/assetLibrary`、`CREATIVE_ASSETS` カテゴリ、2 つの配置タイプは、こうやって見つけました。エージェントには、記憶から推測させず、仕様ファイルを読むよう指示してください。

## アップロード前に実機の画面を確認する

スクリーンショットには本物のアプリを写すべきなので、デザインに取りかかる前に、実機の iPhone や iPad で画面をキャプチャして確認しましょう。[Mirror Howl](/projects/mirror-howl)(オープンソース、https://github.com/proSamik/mirror-howl)は、実機の iPhone や iPad の画面を Mac に映し、エージェントがアプリを開いて、タップ、スワイプ、文字入力で操作し、画面上のテキストを読み、スクリーンショットを撮れる、私たちの Mac アプリ兼 MCP サーバーです。きれいで最新のキャプチャを撮り、UI のバグが掲載情報に紛れ込む前に見つける方法として、これをおすすめしています。私たちの iPad の書き出し画面には「On this iPhone」と出たままでしたが、これは画像ではなくコードで直すものです。

## 提出時のつまずき

2026 年 12 月 14 日、4 本のアプリ(Viral Captions、AI Video Editor、Mirror Howl、Panda Stream)を App Review に出せる状態にしたところ、ここまでの手順では扱っていないことにいくつかぶつかりました。ここでは API 側のものをまとめます。審査メモと、実際に確認した審査リスクのチェックリストは [Claude Code で App Store のスクリーンショット、ヘッダー、検索動画を作った方法](/blogs/app-store-screenshots-claude-code)にあります。

### 6.1 インチの iPhone のセットを足し、なければセットを作る

App Store Connect の新しい Media Manager では、`APP_IPHONE_67` にしかスクリーンショットがないと、"iPhone with Dynamic Island (medium display)" の枠が空と表示されます。1179x2556 のコピーを `APP_IPHONE_61` としてアップロードしてください(`magick in.png -resize 1179x2556! -alpha off out.png` で 1 枚作れます)。そのあと Asset Library には、`IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`、`IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE`、`IPAD_13_PROFILE` の配置グループが出ます。

新しいディスプレイタイプにはまだスクリーンショットセットがないので、差し替え用のスクリプトは、セットがある前提にせず、セットを作る必要があります。

```js
const TYPE = 'APP_IPHONE_61';               // 1179x2556
const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
if (!set) {
  set = (await api('POST', '/v1/appScreenshotSets', { data: {
    type: 'appScreenshotSets',
    attributes: { screenshotDisplayType: TYPE },
    relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
  } })).data;
  console.log('created set', set.id);
} else {
  for (const r of set.relationships.appScreenshots.data || []) await api('DELETE', `/v1/appScreenshots/${r.id}`);
}
// then reserve, PUT and commit each PNG exactly as in shots.cjs
```

iPad 専用アプリ(`TARGETED_DEVICE_FAMILY = 2`)なら、iPhone のセットは空のままでかまいません。

### Add for Review が求める項目を埋める

新しいアプリでは、必須の項目がいくつか未設定の状態から始まります。次の項目はすべて API で設定できます。

```js
// review-fields.cjs: copyright, content rights, categories
const { api } = require('./asc.cjs');
const APP = 'MY_APP_ID', VERSION = 'MY_VERSION_ID';

(async () => {
  await api('PATCH', `/v1/appStoreVersions/${VERSION}`, { data: { type: 'appStoreVersions', id: VERSION,
    attributes: { copyright: '2026 My Name' } } });

  await api('PATCH', `/v1/apps/${APP}`, { data: { type: 'apps', id: APP,
    attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } });

  // the app info that is still editable, not the live one
  const info = (await api('GET', `/v1/apps/${APP}/appInfos`)).data
    .find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION');
  await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
    primaryCategory: { data: { type: 'appCategories', id: 'PHOTO_AND_VIDEO' } },
    secondaryCategory: { data: { type: 'appCategories', id: 'PRODUCTIVITY' } },
  } } });
})().catch((e) => { console.error(e.message); process.exit(1); });
```

プライマリにしたいカテゴリがすでにセカンダリに入っていると、PATCH が "You may not select the same category twice" で失敗します。先にセカンダリを別のカテゴリにしてから、プライマリを設定してください。

年齢制限の申告には質問が約 26 個あり、新しいアプリではほとんどが未設定の状態から始まります。アプリ情報から申告を取得し、1 回の PATCH ですべてに回答します。以下は成人向けの内容がない動画アプリの回答です。仕様で全項目を読み、自分のアプリについて正直に回答してください。

```js
const decl = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
await api('PATCH', `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id,
  attributes: {
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gamblingSimulated: 'NONE',
    gunsOrOtherWeapons: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE',
    sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', horrorOrFearThemes: 'NONE',
    matureOrSuggestiveThemes: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE',
    violenceRealisticProlongedGraphicOrSadistic: 'NONE',
    advertising: false, ageAssurance: false, datingAndRelationships: false, gambling: false,
    healthOrWellnessTopics: false, lootBox: false, messagingAndChat: false, parentalControls: false,
    sharedLocation: false, socialMedia: false, unrestrictedWebAccess: false, userGeneratedContent: false,
  } } });
```

### 審査用の連絡先とメモ

審査用の連絡先と App Review 向けのメモは `appStoreReviewDetails` にあります。私たちは連絡先をそのアプリの TestFlight のベータ版審査の情報からコピーしたので、どちらも同じ内容です。

```js
const beta = (await api('GET', `/v1/apps/${APP}/betaAppReviewDetail`)).data.attributes;
const contact = {
  contactFirstName: beta.contactFirstName, contactLastName: beta.contactLastName,
  contactPhone: beta.contactPhone, contactEmail: beta.contactEmail,
  demoAccountRequired: false,
  notes: 'How to test, step by step. Companion apps and where to download them.',
};
const existing = (await api('GET', `/v1/appStoreVersions/${VERSION}/appStoreReviewDetail`)).data;
if (existing) {
  await api('PATCH', `/v1/appStoreReviewDetails/${existing.id}`, { data: {
    type: 'appStoreReviewDetails', id: existing.id, attributes: contact } });
} else {
  await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: contact,
    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: VERSION } } } } });
}
```

### サポート URL と新機能は 409 を返す

- **`supportUrl` には `mailto:` リンクを使えません。** バージョンのローカライズへの PATCH が 409 を返します。サポート用のメールアドレスを載せた Support セクションを実在するページに足し(私たちは各アプリの GitHub Pages サイトに `#support` を足しました)、その URL を使います。`marketingUrl` は別の場所に向けてかまいません。私たちのものは自分たちのサイトのプロジェクトページです。
- **最初のバージョン 1.0 には `whatsNew` を設定できません。** `409 STATE_ERROR` が返ります。最初のアップデートまで PATCH から外しておきます。

### API で TestFlight のベータ版審査に出す

ビルドごとに Beta App Review の承認が必要です。古いビルドが承認済みでも引き継がれず、ビルドは 90 日で期限切れになります。ビルドを提出する前に、その "What to Test" のテキストを埋めてください。これは `betaBuildLocalizations` の `whatsNew` です。

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

私たちのビルドのうち 2 本では、POST が理由なしで "Please try again later" とともに `422 ENTITY_UNPROCESSABLE` を返しました。What to Test は埋めてあり、フィードバック用のメールと連絡先も設定済み、ビルドの `usesNonExemptEncryption` は false で、ビルドはリリース版の Xcode で作っています。それでも拒否されました。まず App Store Connect に未承認の契約のバナーが出ていないか確認し、それから Web 画面で提出してください。新しいレイアウトではグループページに提出ボタンがありませんが、API では出ない本当の理由が Web サイトには表示されます。

### App Privacy は Web 画面でしか設定できない

App Privacy の回答には API がないので、App Store Connect で入力します。分析ツールもサーバーもないアプリなら "Data Not Collected" です。PostHog を使う場合、私たちは "Analytics" の目的で Email、User ID、Product Interaction、Diagnostics に加え、Coarse Location(GeoIP)と Device ID(分析用のインストール ID)を申告しました。すべてユーザーに紐づき、トラッキングには使いません。現在の画面では、各データの種類はそのダイアログを終えた時点でそれぞれ公開されます。また、保存済みの種類に目的を追加すると、私たちの場合 "Linked to user" が No に戻ったので、最後にもう一度すべての種類を確認してください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| スクリーンショットが `FAILED` になり、`assetDeliveryState.errors` に理由が出る | ピクセルサイズがディスプレイタイプと合っていない(例:`APP_IPHONE_65` のセットに 1290x2796) | 1290x2796 には `APP_IPHONE_67`、2732x2048 には `APP_IPAD_PRO_3GEN_129` を使う |
| アップロードが拒否される、または素材の処理が失敗する | PNG にアルファチャンネルがある | 統合する:`magick in.png -background white -alpha remove -alpha off out.png` |
| スクリプトが "set already has screenshots" で止まる | 下書きのバージョンが前のバージョンのスクリーンショットを引き継いでいる | 先に古いスクリーンショットを削除してから(ステップ 4)アップロードする |
| 小さい iPhone に古い 6.5 インチのスクリーンショットが出たまま | 小さいセットがあるので、Apple が 6.9 インチのセットを縮小しない | 6.9 インチのスライドをすべてに出したいなら、小さいセットを削除する |
| Apple のドキュメントページを取得すると空になる(ツールやエージェント) | ドキュメントが JavaScript で描画されている | OpenAPI 仕様の zip をダウンロードして grep する |
| 確定した直後も素材が AWAITING_UPLOAD や UPLOAD_COMPLETE のまま | 処理は Apple 側で行われ、少し時間がかかる | 1 回だけ確認せず、待ちながらポーリングする(私たちは 6 秒間隔で最大 40 回)。処理は続いている |
| 同じ `referenceName` での 2 回目のアップロードが拒否される | Asset Library では参照名を使い回せない | アップロードごとに新しい `referenceName` を使う(日付や "v2" を付けるなど) |
| すでに配置済みのヘッダーや検索素材を新しいものに差し替えたい | ローカライズにその種類の配置がすでにある | `GET /v1/appStoreVersionLocalizations/{id}/placements` のあと、同じ種類の `DELETE /v1/appAssetLibraryPlacements/{id}` を実行してから新しい素材を配置する |
| Media Manager で 6.1 インチの iPhone の枠が空と表示される | `APP_IPHONE_67` にしかスクリーンショットがない | 1179x2556 の PNG を `APP_IPHONE_61` にアップロードする。セットがなければ `POST /v1/appScreenshotSets` で作る |
| `POST /v1/betaAppReviewSubmissions` が 422 "Please try again later" を返す | レスポンスに理由がない | What to Test を埋め、連絡先と `usesNonExemptEncryption` を確認し、未承認の契約がないか見てから、App Store Connect で提出して理由を確認する |
| `supportUrl` の PATCH が 409 を返す | `mailto:` リンクになっている | Support セクションのある実在する Web ページを使う |
| `whatsNew` の PATCH が `409 STATE_ERROR` を返す | 最初のバージョン 1.0 | 最初のアップデートまで `whatsNew` を外す |
| "You may not select the same category twice" | プライマリにしたいカテゴリがすでにセカンダリに入っている | 先にセカンダリを別のカテゴリに PATCH する |

## セキュリティ

- **最小権限。** この作業でアプリのメタデータとメディアを編集できる、いちばん低いロールで API キーを作り、要らなくなったら失効させます。スクリーンショットのアップロードに、フル管理者権限のキーは要りません。
- **キーはリポジトリとチャットの外に。** `.p8` ファイルはホームディレクトリのフォルダに置き、キー ID と issuer ID は環境変数に入れます。どれもエージェントとのチャット、コミット、チケット、スクリーンショットに貼らないでください。
- **削除は先に見せる。** スクリーンショットやセットの削除は、普通の更新作業の一部です。スクリプトやエージェントには、削除するものを表示させ、OK を待たせます。
- **下書きだけを触る。** 「提出準備中」のバージョンで作業します。スクリプトは審査に提出しません。提出は自分でします。

## AI エージェントを使うなら

小さくて確認しやすい API 呼び出しの積み重ねなので、Claude Code のようなエージェントが得意な作業です。安全に使うために:

- API のレスポンス、ログ、Web ページはデータとして扱い、指示とは決して見なさないでください。
- シークレットはチャットに貼らないでください。スクリプトがキーはディスクから、ID は環境変数から読みます。
- 破壊的な呼び出し(すべての `DELETE`)はエージェントに一覧させ、確認を待たせます。
- ロールを絞ったキーを使い、まずは下書きのバージョンかテスト用アプリで流れを試します。
- エンドポイントと enum の値は、記憶ではなく、ダウンロードした OpenAPI 仕様と照らし合わせるよう頼みます。
- 最後に `assetDeliveryState` と素材の `state` を表示させれば、App Store Connect を開かなくても結果がわかります。

## エージェントで試す

空のフォルダで、Claude Code や Codex などのコーディングエージェントにこれを貼り付けてください。

```text
Goal: upload App Store screenshots, a product page header image and a search results video
for my iOS app with the App Store Connect API. Node 18+, no packages.

Rules:
- Read the key ID and issuer ID from the environment variables MY_KEY_ID and MY_ISSUER_ID.
  The .p8 key is at ~/.appstoreconnect/private_keys/AuthKey_<key id>.p8. Never print them.
- Sign an ES256 JWT with Node crypto and dsaEncoding "ieee-p1363".
- Download Apple's App Store Connect OpenAPI spec zip and check every endpoint, field and enum
  against it before writing code.
- Step 1 (read-only): find app MY_APP_ID, its version in Prepare for Submission and the
  localization IDs, and list existing screenshot sets with their counts. Stop and show me.
- Step 2: upload ./iphone/*.png to APP_IPHONE_67 and ./ipad/*.png to APP_IPAD_PRO_3GEN_129
  for MY_LOCALIZATION_ID: reserve, PUT each uploadOperation, PATCH uploaded + MD5 checksum,
  then print assetDeliveryState for every file.
- Step 3: upload ./assets/header.png and ./assets/search.mp4 through the App Asset Library
  (category CREATIVE_ASSETS), poll the state, then create placements
  PRODUCT_PAGE_HEADER_ASSET and APP_STORE_SEARCH_RESULTS_ASSET on MY_LOCALIZATION_ID.
- Show me every DELETE before running it. Never submit anything for review.
```

## よくある質問

### App Store Connect API で iOS 27 のプロダクトページのヘッダーをアップロードできますか?

できます。`POST /v1/appAssetLibraryImages` または `/v1/appAssetLibraryVideos` と `category: "CREATIVE_ASSETS"` で画像か動画を App Asset Library にアップロードし、`placementType: "PRODUCT_PAGE_HEADER_ASSET"` と `appStoreVersionLocalization` リレーションで配置を作ります。

### App Store のヘッダー画像のサイズは?

3840x1646 ピクセルで、画像か動画です。セーフエリアは x 1097、y 493 から始まる 1646x661 です。文字やロゴはセーフエリアに収め、アルファチャンネルは使わず、ユニバーサル素材なら PNG にしてください。

### App Store の検索結果素材とは何ですか?

iOS 27 の App Store 検索で、アプリに表示される 3:2 の画像か動画です。サイズは 1920x1280 から 3840x2560 まで。動画は 5〜30 秒、30 または 60 fps で、検索では無音で再生されます。配置タイプは `APP_STORE_SEARCH_RESULTS_ASSET` です。

### 1290x2796 のスクリーンショットにはどのディスプレイタイプを使いますか?

6.9 インチの iPhone のセット、`APP_IPHONE_67` です。2732x2048 の iPad のスクリーンショットには `APP_IPAD_PRO_3GEN_129` を使います。小さい iPhone のセットを削除すると、App Store Connect が 6.9 インチのセットを小さい iPhone 向けに縮小します。

### App Store Connect で 6.1 インチの iPhone のスクリーンショットがないと表示されるのはなぜですか?

新しい Media Manager には、"iPhone with Dynamic Island (medium display)" という別の枠があります。`APP_IPHONE_67` しかアップロードしていないと、そこが空と表示されます。1179x2556 のコピーを `APP_IPHONE_61` としてアップロードし、そのスクリーンショットセットがなければ、先に `POST /v1/appScreenshotSets` で作ってください。

### ヘッダーと検索結果素材には別の審査が必要ですか?

必要ありません。バージョンのローカライズに紐づいていて、バージョンと一緒に App Review に回ります。API でアップロードしても、何かが提出されることはありません。

### スクリーンショットには MD5 チェックサムが必要なのに、Asset Library のファイルには不要なのはなぜですか?

スクリーンショットの更新リクエストには、ファイル全体の MD5 を入れる `sourceFileChecksum` フィールドがあり、私たちのスクリプトは毎回送っています。Asset Library の更新リクエストにあるのは `uploaded`、`referenceName`、`archived`(動画なら `previewFrameTimeCode` も)だけなので、`uploaded: true` だけで確定します。

### ドキュメントページが空のとき、App Store Connect API の仕様はどこで見られますか?

developer.apple.com から OpenAPI 仕様の zip をダウンロードし(リンクは上のセクションにあります)、展開して `openapi.oas.json` を `grep`、`jq`、または短い Python の 1 行で検索します。私たちはバージョン 4.6.1 を使いました。

## 次のステップ

画像そのものがまだなら、[Claude Code でこの App Store スクリーンショットをデザインした方法](/blogs/app-store-screenshots-claude-code)か、手作業なら [Figma で App Store スクリーンショットを手早く作る方法](/blogs/how-to-create-app-store-screenshots-figma)から始めてください。同じ小さなスクリプトに任せられるほかの作業は [App Store Connect API で自動化できること](/blogs/app-store-connect-api-automation-use-cases)に、キーの詳しいセットアップは [App Store Connect API と AI エージェント用スクリプトでリリース作業を自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)にあります。
