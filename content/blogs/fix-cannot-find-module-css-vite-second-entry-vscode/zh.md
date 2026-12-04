---
title: 如何在 VS Code 中修复 Vite 第二个入口的「Cannot Find Module '@/styles.css'」
seoTitle: 修复 Vite 的「Cannot Find Module '@/styles.css'」
description: Vite 第二个入口能正常构建，VS Code 却报 TS2882 和 TS2307？只需一个 paths 与 Vite 别名一致的 tsconfig，再加一个引入 Vite 类型的 env.d.ts，即可解决。
category: 开发者工具
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, vite 别名 tsconfig paths, vscode cannot find module vite 别名, vite 第二个入口 tsconfig, vite client 类型 env.d.ts, ts5102 baseurl 已移除, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: Subclip 的 iPhone 应用内置了一个由桌面编辑器代码构建的第二个 Vite 入口，这个 TypeScript 修复方法就是在那里摸索出来的。
rankizzBlurb: Rankizz 可以追踪这类开发者指南的搜索排名和被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP。
---

如果 VS Code 在一个 Vite 能正常构建的文件里报 `Cannot find module or type declarations for side-effect import of '@/styles.css'`（TS2882）和 `Cannot find module 'react'`（TS2307），说明编辑器找不到这个文件对应的 TypeScript 配置。Vite 会从 `vite.config` 读取别名，而 VS Code 里的 TypeScript 服务从来不会。在第二个入口旁边放一个 `tsconfig.json`，让 `paths` 与 Vite 的别名保持一致，再加一个引入 Vite 客户端类型的 `env.d.ts`，报错就消失了。

这件事发生在 AI Video Editor 的 iPhone 项目里：第二个 Vite 入口 `entry.tsx` 用另一个仓库的源码构建 iPhone 预览页。构建一直没问题，编辑器却报了 16 个错误。这篇文章会在最小项目里复现问题，讲我踩过的两个坑，最后给出真正管用的配置。

## 快速解答

1. 在第二个入口所在的文件夹里创建 `tsconfig.json`。
2. 在 `compilerOptions.paths` 里，为 Vite 配置中的每个 `resolve.alias` 各写一条（`@/*`；如果 `react`、`react/*`、`react-dom/*` 指向别的文件夹的 `node_modules`，也要写上）。
3. 不要用 `baseUrl`（TypeScript 7 已移除）。如果这个文件夹里没装 Vite，也不要用 `"types": ["vite/client"]`。
4. 添加 `web/env.d.ts`，内容为 `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`。
5. 把共享代码里的全局 `.d.ts` 文件加进 include，运行 `tsc -p tsconfig.json`，然后重启 VS Code 里的 TypeScript 服务。

## 为什么构建没问题，编辑器却报错

![示意图：preview/web/entry.tsx 引入了 '@/styles.css' 和 '@/components/Title'。Vite 读取 vite.config.mjs，其中 resolve.alias 把 @ 映射到 ../app/src，把 react 映射到 ../app/node_modules/react，所以 vite build 能成功。VS Code 的 TypeScript 服务只会找最近的 tsconfig.json，从不读取 vite.config，因此报出 TS2882、TS2307 和 TS2875。解决办法是：写一个 paths 与所有别名一致的 tsconfig.json，一个引用 vite/client.d.ts 的 env.d.ts，并把共享应用的全局 .d.ts 文件放进 include。](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite 和 TypeScript 是分开解析导入的：

- **Vite** 通过 `vite.config` 里的 `resolve.alias` 解析 `@/styles.css`，并把 CSS 打包进去。它只会去掉类型而不检查类型，所以缺类型不会让构建失败。
- **TypeScript 服务**（VS Code）会从文件所在位置向上找最近的 `tsconfig.json`。找不到就用默认设置：没有 `@` 别名，看不到相邻文件夹里 `react` 的类型，也不知道 `.css` 导入是什么。

第二个入口比主应用更容易踩到这个坑，因为它通常在主应用的 `tsconfig.json` 之外，而且所在文件夹往往没有自己的 `node_modules`。

## 环境

| 项目 | 值 |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| 编辑器 | VS Code（使用工作区的 TypeScript 服务） |
| 目录结构 | `app/` 放共享源码和 `node_modules`;`preview/` 放第二个入口和它的 `vite.config.mjs`，没有 `node_modules` |

## 第 1 步：复现问题

最小目录结构如下：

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

Vite 配置把 `@` 和 React 都指向共享应用：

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

入口文件这样使用它们：

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` 能成功（`✓ 28 modules transformed`，`✓ built in 355ms`）。不带配置做一次类型检查，就能看到和 VS Code 里一样的报错：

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

在真实项目里，报错列表里还有 `Parameter 'it' implicitly has an 'any' type`（TS7006）。它们是同一个原因：一旦某个导入没了类型，由它衍生出来的一切都会变成 `any`。

## 第 2 步：避开两个坑

我最初写的配置，看起来就是一份普通的 Vite tsconfig:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 把这两行都拒绝了：

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` 已经没了。** `paths` 的路径是相对 `tsconfig.json` 所在位置解析的，直接删掉就行。
- **`"types": ["vite/client"]` 会去这个文件夹的 `node_modules` 里找。** 第二个入口里没有，所以找不到 Vite。

真实项目里还有第三个坑。我为了让每个包都能解析，加了一条兜底的 `"*": ["<desktop>/node_modules/*"]`。入口文件确实干净了，但共享的桌面端文件开始报 `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` 和 `'three'`。这条兜底规则覆盖了所有文件的正常包查找。只映射你设了别名的包，不要用 `*`。

## 第 3 步：写一个与别名一致的 tsconfig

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

规则很简单：每个 Vite 别名对应一条 `paths`。如果包本身不带类型，就把它指向对应的 `@types` 文件夹。`react/*` 覆盖了 `react/jsx-runtime`，而 `react-jsx` 这个设置需要它，TS2875 和 TS7026 就是这样消掉的。

`"typeRoots": ["../app/node_modules/@types"]` 在我的测试里也能让 `react-dom/client` 解析成功，但显式写 paths 更清楚地表明了什么映射到哪里，所以我保留了 paths。

运行检查：

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

此时应该只剩一个错误：`@/styles.css` 的 TS2882。路径已经能解析了，但 TypeScript 还不知道 `.css` 文件是什么类型。

## 第 4 步：用 env.d.ts 引入 Vite 的客户端类型

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

三斜线 `path` 引用是按文件位置直接加载的，所以即使这个文件夹里没装 Vite 也能用。再运行一次 `tsc -p tsconfig.json`，应该没有任何输出，退出码为 0。

为了确认检查是真的在跑，而不是悄悄跳过了文件，可以故意写错一个导入：

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

然后改回来。`tsc -p tsconfig.json --listFilesOnly` 应该会列出你的入口、`env.d.ts`，以及入口导入的共享源文件。

如果你不想引用 Vite，在 `env.d.ts` 里写 `declare module '*.css';` 在我的测试里同样能清掉 TS2882。不过引用 Vite 更好，因为它还会给 `import.meta.env`、`?url` 和 `?raw` 导入以及 CSS Modules 加上类型。

## 第 5 步：包含共享代码的全局类型

在真实项目里，光改 paths 就把错误从 16 个降到了寥寥几个，而且都在桌面端自己的文件里，比如 `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`。桌面应用在自己的 `vite-env.d.ts` 和 preload 的 `index.d.ts` 里声明了这些全局变量，而我的配置没有包含它们。加上之后就好了：

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

之后 `tsc` 报告 0 个错误。再重新打开文件，或者在 VS Code 命令面板里运行 **TypeScript: Restart TS Server**。

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | 没有 `@` 的别名，或者 `.css` 没有类型 | 添加 `@/*` 的 paths，以及引入 Vite 客户端类型的 `env.d.ts` |
| TS2307 `Cannot find module 'react'` | React 在另一个文件夹的 `node_modules` 里 | 把 `react`、`react/*`、`react-dom/*` 映射到各自的 `@types` 文件夹 |
| TS2875 `requires the module path 'react/jsx-runtime'` | 没有映射 `react/*` | 添加 `react/*` 的 paths |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | 删除 `baseUrl`;`paths` 相对 tsconfig 所在文件夹解析 |
| TS2688 `Cannot find type definition file for 'vite/client'` | 这个文件夹里没装 Vite | 用 `"types": []`，并改用三斜线 `path` 引用 |
| 在 paths 里加了 `"*"` 之后，共享文件里出现 TS7016 | 兜底规则覆盖了正常的包查找 | 只映射设了别名的包 |
| 共享文件里出现 `Property '...' does not exist on type 'Window'` | 没有包含全局声明 | 把共享应用的 `.d.ts` 文件加进 `include` |
| `tsc` 已经干净，VS Code 里仍然有错 | TS 服务缓存了旧项目 | 运行 **TypeScript: Restart TS Server** |

## 安全

- **尽量不要把本机路径写进要提交的配置。** 相对路径（`../app/src`）对所有人都有效；绝对路径会把你的用户名和目录结构泄露到仓库里。
- **不要用 `// @ts-nocheck`，或者对自己的代码开启 `skipLibCheck` 来压掉错误。** `skipLibCheck` 只会跳过 `.d.ts` 文件，这没问题；但关掉源文件的检查，会把这套配置本该抓出来的 bug 一并藏起来。
- **运行构建脚本之前先读一遍。** Vite 配置就是代码；如果它从另一个仓库导入内容，就会在你的机器上运行那个仓库的代码。

## 用 AI 智能体来处理

只要两份配置都摆在它面前，智能体很快就能搞定。把 `vite.config`、报错列表和目录结构交给它，并要求它每改一步就运行 `tsc -p`，而不是靠猜。把编译器的输出当作数据来看待。也要确保它不会把带你用户名的绝对路径写进要提交的文件。

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 为什么 Vite 能构建，VS Code 却提示 "Cannot find module"？

Vite 用自己配置里的 `resolve.alias` 解析导入，并且不做类型检查。VS Code 的 TypeScript 服务只读 `tsconfig.json`，所以在你加上对应的 `paths` 之前，它并不知道你的别名。

### 怎样让 TypeScript 认识 Vite 的别名？

在 `tsconfig.json` 里为每个别名添加一条 `paths`，比如 `"@/*": ["./src/*"]`。TypeScript 不会读取 `vite.config`，所以这两处配置要手动保持同步，或者用 vite-tsconfig-paths 这样的插件反向同步。

### TS2882 是什么意思？

意思是 TypeScript 无法解析像 `import './styles.css'` 这样的副作用导入。较新的 TypeScript 版本会检查这类导入；给 `.css` 文件加上类型即可，可以用 Vite 的客户端类型，也可以写 `declare module '*.css'`。

### 用 paths 还需要 baseUrl 吗？

不需要。TypeScript 7 已经移除了 `baseUrl`，设置它会报 TS5102。`paths` 相对于声明它的那个 `tsconfig.json` 解析。

### 能直接把这个错误关掉吗？

可以把 `noUncheckedSideEffectImports` 设为 `false`，只清掉 TS2882，但 React 和别名的报错还在。把配置修好，第二个入口才有真正的类型检查。

## 下一步

这个第二个入口，就是 iPhone 应用用来渲染视频的页面；它周围的整条流程见 [如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)，应用的整体结构见 [如何为 iPhone 开发视频编辑应用](/blogs/build-video-editor-app-iphone-swiftui)。
