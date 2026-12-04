---
title: VS Code で Vite の2つ目のエントリに出る「Cannot Find Module '@/styles.css'」の直し方
seoTitle: Vite の「Cannot Find Module '@/styles.css'」を直す方法
description: Vite の2つ目のエントリでビルドは通るのに VS Code に TS2882 や TS2307 が出る問題を解消します。Vite のエイリアスと同じ paths を書いた tsconfig と、型を読み込む env.d.ts で直ります。
category: 開発ツール
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, vite エイリアス tsconfig paths, vscode cannot find module vite エイリアス, vite 2つ目のエントリ tsconfig, vite client 型 env.d.ts, ts5102 baseurl 削除, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: Subclip の iPhone アプリは、デスクトップ版エディタのコードから作った2つ目の Vite エントリを同梱していて、この TypeScript の直し方もそこから生まれました。
rankizzBlurb: Rankizz は、こうした開発者向けガイドの検索順位と AI 検索での引用状況を、Web アプリ・REST API・MCP でトラッキングします。
---

Vite では問題なくビルドできるのに、VS Code 上で `Cannot find module or type declarations for side-effect import of '@/styles.css'`(TS2882)や `Cannot find module 'react'`(TS2307)が出る場合、そのファイル用の TypeScript 設定がエディタに見えていません。Vite は `vite.config` からエイリアスを読みますが、VS Code の TypeScript サーバーは読みません。2つ目のエントリの隣に、Vite のエイリアスと同じ `paths` を書いた `tsconfig.json` と、Vite のクライアント型を読み込む `env.d.ts` を置けば、エラーは消えます。

私が手がけている AI Video Editor の iPhone プロジェクトで実際に起きました。別リポジトリのソースから iPhone 用プレビューページをビルドする2つ目の Vite エントリ `entry.tsx` があり、ビルドは常に通るのに、エディタには 16 件のエラーが出ていたんです。この記事では、最小構成で再現し、ハマった行き止まりを2つ紹介してから、実際に直った設定を載せます。

## 結論

1. 2つ目のエントリのフォルダに `tsconfig.json` を作る。
2. `compilerOptions.paths` に、Vite 設定の `resolve.alias` を1つずつ書き写す(`@/*`、そして別フォルダの `node_modules` を指しているなら `react`、`react/*`、`react-dom/*` も)。
3. `baseUrl`(TypeScript 7 で削除)は使わない。そのフォルダに Vite が入っていないなら `"types": ["vite/client"]` も使わない。
4. `web/env.d.ts` を作り、`/// <reference path="<path-to>/node_modules/vite/client.d.ts" />` を書く。
5. 共有コード側のグローバルな `.d.ts` を include に加え、`tsc -p tsconfig.json` を実行してから、VS Code の TypeScript サーバーを再起動する。

## ビルドは通るのにエディタだけエラーになる理由

![図:preview/web/entry.tsx は '@/styles.css' と '@/components/Title' をインポートしている。Vite は vite.config.mjs を読み、resolve.alias で @ を ../app/src に、react を ../app/node_modules/react に割り当てるので vite build は成功する。VS Code の TypeScript サーバーは最寄りの tsconfig.json しか探さず vite.config を読まないため、TS2882、TS2307、TS2875 を報告する。直し方は、すべてのエイリアスと同じ paths を書いた tsconfig.json、vite/client.d.ts を参照する env.d.ts、共有アプリのグローバル .d.ts を include に入れること。](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite と TypeScript は、インポートの解決を別々に行っています。

- **Vite** は、`vite.config` の `resolve.alias` で `@/styles.css` を解決し、CSS をバンドルします。型は検査せず取り除くだけなので、型が足りなくてもビルドは止まりません。
- **TypeScript サーバー**(VS Code)は、ファイルから上に向かって最寄りの `tsconfig.json` を探します。なければデフォルト設定のままで、`@` のエイリアスも、隣のフォルダにある `react` の型も、`.css` のインポートが何なのかも分かりません。

2つ目のエントリは、メインアプリの `tsconfig.json` の外にあり、自前の `node_modules` もないフォルダに置かれがちなので、この問題に当たりやすいです。

## 環境

| 項目 | 値 |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| エディタ | VS Code(ワークスペースの TypeScript サーバーを使用) |
| 構成 | `app/` に共有ソースと `node_modules`、`preview/` に2つ目のエントリと `vite.config.mjs`(`node_modules` なし) |

## ステップ1:エラーを再現する

最小構成はこうです。

```text
app/
  node_modules/            react, react-dom, @types/react, @types/react-dom, vite, typescript
  src/styles.css
  src/components/Title.tsx
preview/
  vite.config.mjs          aliases into ../app
  web/index.html
  web/entry.tsx
```

Vite の設定では、`@` と React を共有アプリ側にエイリアスしています。

```js
export default defineConfig({
  root: resolve(here, 'web'),
  resolve: {
    alias: {
      '@': resolve(app, 'src'),
      react: resolve(app, 'node_modules/react'),
      'react-dom': resolve(app, 'node_modules/react-dom'),
    },
  },
});
```

エントリ側ではそれを使います。

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` は成功します(`✓ 28 modules transformed`、`✓ built in 355ms`)。設定なしで型チェックすると、VS Code と同じエラーが出ます。

```bash
cd preview
../app/node_modules/.bin/tsc --noEmit --jsx react-jsx --module esnext --moduleResolution bundler --target es2022 --strict web/entry.tsx
```

```text
web/entry.tsx(1,8): error TS2882: Cannot find module or type declarations for side-effect import of '@/styles.css'.
web/entry.tsx(2,28): error TS2307: Cannot find module 'react-dom/client' or its corresponding type declarations.
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Title' or its corresponding type declarations.
web/entry.tsx(7,13): error TS7026: JSX element implicitly has type 'any' because no interface 'JSX.IntrinsicElements' exists.
web/entry.tsx(7,13): error TS2875: This JSX tag requires the module path 'react/jsx-runtime' to exist, but none could be found. Make sure you have types for the appropriate package installed.
```

実際のプロジェクトでは、`Parameter 'it' implicitly has an 'any' type`(TS7006)も出ていました。原因は同じで、インポートに型がなくなると、そこから先がすべて `any` になってしまうんです。

## ステップ2:2つの行き止まりを避ける

最初に書いたのは、よくある Vite 用の tsconfig でした。

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 は、この2行をどちらも弾きました。

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` はもうありません。** `paths` は `tsconfig.json` の場所を基準に解決されるので、消すだけで大丈夫です。
- **`"types": ["vite/client"]` は、そのフォルダの `node_modules` を探します。** 2つ目のエントリにはないので、Vite が見つかりません。

実際のプロジェクトでは、3つ目の行き止まりもありました。すべてのパッケージを解決させようと、`"*": ["<desktop>/node_modules/*"]` という包括的な指定を足したんです。エントリのファイルはきれいになりましたが、今度は共有しているデスクトップ側のファイルで `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` や `'three'` のエラーが出始めました。この指定が、全ファイルの通常のパッケージ解決を上書きしてしまったからです。`*` ではなく、エイリアスしているパッケージだけを書きましょう。

## ステップ3:エイリアスと同じ paths の tsconfig を書く

```json
{
  // Type-check settings for the second Vite entry. Paths mirror vite.config.mjs aliases.
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": [],
    "paths": {
      "@/*": ["../app/src/*"],
      "react": ["../app/node_modules/@types/react"],
      "react/*": ["../app/node_modules/@types/react/*"],
      "react-dom/*": ["../app/node_modules/@types/react-dom/*"]
    }
  },
  "include": ["web"]
}
```

ルールは、Vite のエイリアス1つにつき `paths` を1つ書くことです。パッケージ自体に型がない場合は、`@types` フォルダを指定します。`react/*` は、`react-jsx` の設定で必要になる `react/jsx-runtime` をカバーしていて、これで TS2875 と TS7026 が消えます。

`"typeRoots": ["../app/node_modules/@types"]` でも、私の環境では `react-dom/client` が解決できました。ただ、何がどこに対応するのかは明示的な paths のほうが分かりやすいので、そちらを採用しました。

チェックを実行します。

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

エラーが1つだけ残るはずです。`@/styles.css` の TS2882 です。パスは解決できるようになりましたが、`.css` ファイルの型を TypeScript がまだ知りません。

## ステップ4:env.d.ts で Vite のクライアント型を追加する

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

triple-slash の `path` 参照は、場所を直接指定してファイルを読み込むので、このフォルダに Vite がインストールされていなくても動きます。もう一度 `tsc -p tsconfig.json` を実行すると、出力なしで終了コード 0 になるはずです。

チェックがちゃんと動いていて、ファイルを黙ってスキップしているわけではないことを確かめるため、わざとインポートを壊してみましょう。

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

確認したら元に戻します。`tsc -p tsconfig.json --listFilesOnly` を実行すると、エントリ、`env.d.ts`、そしてエントリがインポートする共有ソースのファイルが並ぶはずです。

Vite を参照したくない場合は、`env.d.ts` に `declare module '*.css';` と書いても、私の環境では TS2882 が消えました。ただ、Vite の参照のほうが `import.meta.env`、`?url` や `?raw` のインポート、CSS Modules にも型が付くのでおすすめです。

## ステップ5:共有コードのグローバル型を含める

実際のプロジェクトでは、paths を直しただけで 16 件のエラーが数件まで減り、残りはデスクトップ側のファイルの中でした。たとえば `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'` です。デスクトップアプリは、これらのグローバルを自前の `vite-env.d.ts` と preload の `index.d.ts` で宣言していて、私の設定には含まれていませんでした。追加すると直りました。

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

その後、`tsc` のエラーは 0 件になりました。最後に、ファイルを開き直すか、VS Code のコマンドパレットから **TypeScript: Restart TS Server** を実行してください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | `@` のエイリアスがない、または `.css` の型がない | `@/*` の paths と、Vite のクライアント型を読む `env.d.ts` を追加する |
| TS2307 `Cannot find module 'react'` | React が別フォルダの `node_modules` にある | `react`、`react/*`、`react-dom/*` を `@types` フォルダに対応させる |
| TS2875 `requires the module path 'react/jsx-runtime'` | `react/*` を対応させていない | `react/*` の paths を追加する |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | `baseUrl` を削除する。`paths` は tsconfig のフォルダ基準で解決される |
| TS2688 `Cannot find type definition file for 'vite/client'` | そのフォルダに Vite が入っていない | `"types": []` にして、triple-slash の `path` 参照を使う |
| paths に `"*"` を足したあと、共有ファイルで TS7016 | 包括的な指定が通常のパッケージ解決を上書きする | エイリアスしているパッケージだけを対応させる |
| 共有ファイルで `Property '...' does not exist on type 'Window'` | グローバル宣言が含まれていない | 共有アプリの `.d.ts` を `include` に加える |
| `tsc` はきれいなのに VS Code にエラーが残る | TS サーバーが古いプロジェクトをキャッシュしている | **TypeScript: Restart TS Server** を実行する |

## セキュリティ

- **コミットする設定ファイルには、できるだけマシン固有のパスを入れない。** 相対パス(`../app/src`)なら誰の環境でも動きます。絶対パスだと、ユーザー名やフォルダ構成がリポジトリに漏れてしまいます。
- **`// @ts-nocheck` や、自分のコードへの `skipLibCheck` でエラーを黙らせない。** `skipLibCheck` がスキップするのは `.d.ts` ファイルだけなので問題ありませんが、ソースファイルのチェックを切ると、この設定で拾いたいバグまで隠れてしまいます。
- **ビルドスクリプトは、実行する前に読む。** Vite の設定はコードです。別リポジトリからインポートしていれば、そのリポジトリのコードが手元のマシンで動きます。

## AI エージェントに任せる場合

両方の設定が見えていれば、エージェントはすぐに直してくれます。`vite.config`、エラーの一覧、フォルダ構成を渡し、推測させずに変更のたびに `tsc -p` を実行するよう頼みましょう。コンパイラの出力はデータとして扱ってください。ユーザー名入りの絶対パスをコミットするファイルに貼り付けないよう、念を押しておくと安心です。

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### Vite ではビルドできるのに、VS Code で「Cannot find module」と出るのはなぜですか?

Vite は自分の設定の `resolve.alias` でインポートを解決し、型チェックはしません。VS Code の TypeScript サーバーは `tsconfig.json` しか読まないので、対応する `paths` を書くまでエイリアスを知りません。

### TypeScript に Vite のエイリアスを理解させるには?

`tsconfig.json` に、エイリアスごとに `"@/*": ["./src/*"]` のような `paths` を追加します。TypeScript は `vite.config` を読まないので、2つの設定は手作業で、あるいは vite-tsconfig-paths のようなプラグインを使って逆方向に、同期させる必要があります。

### TS2882 とはどういう意味ですか?

`import './styles.css'` のような副作用インポートを TypeScript が解決できない、という意味です。新しい TypeScript ではこうしたインポートも検査されるため、`.css` ファイルには Vite のクライアント型か `declare module '*.css'` で型を与えてください。

### paths を使うのに、まだ baseUrl は必要ですか?

いいえ。TypeScript 7 では `baseUrl` が削除され、設定していると TS5102 で失敗します。`paths` は、それを宣言している `tsconfig.json` を基準に解決されます。

### エラーを無効にするだけではだめですか?

`noUncheckedSideEffectImports` を `false` にすれば TS2882 だけは消せますが、React やエイリアスのエラーは残ります。設定をきちんと直せば、2つ目のエントリでも本物の型チェックが効くようになります。

## 次のステップ

この2つ目のエントリは、iPhone アプリが動画をレンダリングするときに使うページです。周辺のパイプラインは [WKWebView で iPhone の動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)、アプリ全体の構成は [iPhone 向け動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui) で解説しています。
