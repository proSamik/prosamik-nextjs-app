---
title: Cách sửa lỗi "Cannot find module '@/styles.css'" cho entry Vite thứ hai trong VS Code
seoTitle: Sửa lỗi "Cannot find module '@/styles.css'" trong Vite
description: Sửa TS2882 và TS2307 trong VS Code cho entry Vite thứ hai vẫn build bình thường: tsconfig có paths khớp alias của Vite, cộng thêm env.d.ts cho type của Vite.
category: Công cụ cho developer
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import cách sửa
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, vite alias tsconfig paths, vscode cannot find module vite alias, vite entry thứ hai tsconfig, vite client types env.d.ts, ts5102 baseurl đã bị xóa, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: App iPhone của Subclip đóng gói một entry Vite thứ hai build từ code của bản editor desktop. Cách sửa TypeScript này cũng từ đó mà ra.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt được AI search trích dẫn của các bài hướng dẫn cho developer như bài này, có web app, REST API và MCP.
---

Nếu VS Code hiện `Cannot find module or type declarations for side-effect import of '@/styles.css'` (TS2882) và `Cannot find module 'react'` (TS2307) ở một file mà Vite build vẫn êm ru, nghĩa là editor không có cấu hình TypeScript cho file đó. Vite đọc alias từ `vite.config`. TypeScript server trong VS Code thì không bao giờ đọc file này. Hãy thêm một `tsconfig.json` cạnh entry thứ hai, với `paths` khớp các alias của Vite, và một `env.d.ts` nạp client types của Vite, thế là hết lỗi.

Mình gặp chuyện này trong dự án iPhone của AI Video Editor: một entry Vite thứ hai, `entry.tsx`, build trang preview cho iPhone từ source code của một repo khác. Build lúc nào cũng chạy. Editor thì báo 16 lỗi. Trong bài này mình dựng lại lỗi trong một project tối giản, chỉ ra hai ngõ cụt mình đã đâm vào, rồi đưa ra cấu hình đã sửa được.

## Trả lời nhanh

1. Tạo `tsconfig.json` trong thư mục của entry thứ hai.
2. Trong `compilerOptions.paths`, thêm một mục cho mỗi `resolve.alias` trong cấu hình Vite (`@/*`, và `react`, `react/*`, `react-dom/*` nếu chúng trỏ vào `node_modules` của thư mục khác).
3. Đừng dùng `baseUrl` (TypeScript 7 đã bỏ) hay `"types": ["vite/client"]` nếu Vite không được cài trong thư mục đó.
4. Thêm `web/env.d.ts` với `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`.
5. Đưa các file `.d.ts` global của code dùng chung vào `include`, chạy `tsc -p tsconfig.json`, rồi restart TypeScript server trong VS Code.

## Vì sao build chạy mà editor thì không

![Sơ đồ: preview/web/entry.tsx import '@/styles.css' và '@/components/Title'. Vite đọc vite.config.mjs, nơi resolve.alias ánh xạ @ tới ../app/src và react tới ../app/node_modules/react, nên vite build chạy được. TypeScript server của VS Code chỉ tìm tsconfig.json gần nhất và không bao giờ đọc vite.config, nên báo TS2882, TS2307 và TS2875. Cách sửa là một tsconfig.json có paths khớp từng alias, một env.d.ts tham chiếu vite/client.d.ts, và các file .d.ts global của app dùng chung trong include.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite và TypeScript phân giải import riêng rẽ:

- **Vite** phân giải `@/styles.css` qua `resolve.alias` trong `vite.config` rồi bundle CSS. Nó chỉ gỡ type chứ không kiểm tra, nên thiếu type không bao giờ làm hỏng build.
- **TypeScript server** trong VS Code tìm `tsconfig.json` gần nhất phía trên file. Không có thì nó dùng cài đặt mặc định: không có alias `@`, không có type `react` từ thư mục bên cạnh, và cũng không biết import `.css` là gì.

Entry thứ hai dính lỗi này nhiều hơn app chính, vì nó thường nằm ngoài `tsconfig.json` của app chính, hay ở trong một thư mục không có `node_modules` riêng.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| Editor | VS Code (dùng TypeScript server của workspace) |
| Bố cục | `app/` chứa source dùng chung và `node_modules`; `preview/` chứa entry thứ hai và `vite.config.mjs` của nó, không có `node_modules` |

## Bước 1: tái hiện lỗi

Bố cục tối giản:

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

Cấu hình Vite ánh xạ `@` và React vào app dùng chung:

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

Còn entry thì dùng chúng:

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` thành công (`✓ 28 modules transformed`, `✓ built in 355ms`). Chạy type check khi không có cấu hình sẽ ra đúng thứ VS Code hiện:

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

Trong dự án thật, danh sách còn có `Parameter 'it' implicitly has an 'any' type` (TS7006). Cùng một nguyên nhân: khi một import không có type, mọi thứ phát sinh từ nó đều thành `any`.

## Bước 2: tránh hai ngõ cụt

Cấu hình đầu tiên của mình trông như một tsconfig Vite bình thường:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 từ chối cả hai dòng:

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` không còn nữa.** Các mục `paths` được phân giải theo vị trí file `tsconfig.json`, nên cứ xóa nó đi.
- **`"types": ["vite/client"]` tìm trong `node_modules` của thư mục này.** Entry thứ hai không có, nên nó không thấy Vite.

Trong dự án thật còn một ngõ cụt thứ ba. Mình thêm một mục catch-all `"*": ["<desktop>/node_modules/*"]` để package nào cũng được phân giải. File entry sạch lỗi, nhưng các file desktop dùng chung lại bắt đầu báo `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` và `'three'`. Mục catch-all đã ghi đè cách tìm package thông thường cho mọi file. Chỉ ánh xạ những package bạn đặt alias, đừng dùng `*`.

## Bước 3: viết tsconfig khớp với các alias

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

Quy tắc: mỗi alias của Vite một mục `paths`. Với alias của package, hãy trỏ tới thư mục `@types` của nó nếu package không tự kèm type. `react/*` bao luôn `react/jsx-runtime`, thứ mà thiết lập `react-jsx` cần, và đó chính là thứ xóa TS2875 và TS7026.

`"typeRoots": ["../app/node_modules/@types"]` cũng làm `react-dom/client` phân giải được trong lần thử của mình, nhưng `paths` tường minh cho thấy rõ cái gì trỏ về đâu hơn, nên mình giữ cách đó.

Chạy kiểm tra:

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

Bạn sẽ còn lại một lỗi: TS2882 cho `@/styles.css`. Đường dẫn giờ đã phân giải được, nhưng TypeScript chưa có type cho file `.css`.

## Bước 4: thêm client types của Vite qua env.d.ts

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

Triple-slash reference kiểu `path` nạp file theo vị trí của nó, nên vẫn chạy dù Vite không được cài trong thư mục này. Chạy lại `tsc -p tsconfig.json`; bạn sẽ không thấy output nào và exit code là 0.

Để chắc chắn việc kiểm tra là thật, không âm thầm bỏ qua file, hãy cố tình làm hỏng một import:

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

Rồi sửa lại như cũ. `tsc -p tsconfig.json --listFilesOnly` phải liệt kê entry của bạn, `env.d.ts` và các file source dùng chung mà entry import.

Nếu không muốn tham chiếu Vite, `declare module '*.css';` trong `env.d.ts` cũng xóa được TS2882 trong lần thử của mình. Tham chiếu Vite vẫn hơn vì nó còn gõ type cho `import.meta.env`, import `?url` và `?raw`, cùng CSS modules.

## Bước 5: đưa type global của code dùng chung vào

Trong dự án thật, cách sửa bằng paths đưa số lỗi từ 16 xuống còn vài lỗi trong chính các file của desktop, ví dụ `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`. App desktop khai báo các global đó trong `vite-env.d.ts` và file preload `index.d.ts` của nó, mà cấu hình của mình chưa include. Thêm vào là xong:

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

Sau đó `tsc` báo 0 lỗi. Rồi mở lại file, hoặc chạy **TypeScript: Restart TS Server** từ command palette của VS Code.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | Chưa có alias cho `@`, hoặc chưa có type cho `.css` | Thêm path `@/*` và một `env.d.ts` với client types của Vite |
| TS2307 `Cannot find module 'react'` | React nằm trong `node_modules` của thư mục khác | Ánh xạ `react`, `react/*`, `react-dom/*` tới thư mục `@types` của chúng |
| TS2875 `requires the module path 'react/jsx-runtime'` | Chưa ánh xạ `react/*` | Thêm path `react/*` |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | Xóa `baseUrl`; `paths` phân giải từ thư mục của tsconfig |
| TS2688 `Cannot find type definition file for 'vite/client'` | Vite không được cài trong thư mục này | Dùng `"types": []` và triple-slash reference kiểu `path` |
| TS7016 trong các file dùng chung sau khi thêm `"*"` vào paths | Mục catch-all ghi đè cách tìm package thông thường | Chỉ ánh xạ các package có alias |
| `Property '...' does not exist on type 'Window'` trong các file dùng chung | Chưa include khai báo global | Thêm các file `.d.ts` của app dùng chung vào `include` |
| Lỗi vẫn còn trong VS Code dù `tsc` đã sạch | TS server đã cache project cũ | Chạy **TypeScript: Restart TS Server** |

## Bảo mật

- **Cố gắng đừng để đường dẫn trên máy bạn lọt vào config được commit.** Đường dẫn tương đối (`../app/src`) chạy được cho mọi người; đường dẫn tuyệt đối làm lộ tên user và cấu trúc thư mục của bạn trong repo.
- **Đừng bịt lỗi bằng `// @ts-nocheck` hay `skipLibCheck` cho code của chính mình.** `skipLibCheck` chỉ bỏ qua file `.d.ts`, cái đó ổn; còn tắt kiểm tra trên file source là giấu đi đúng những bug mà setup này sinh ra để bắt.
- **Đọc script build trước khi chạy.** Một file cấu hình Vite là code; nếu nó import từ repo khác thì code của repo đó sẽ chạy trên máy bạn.

## Nếu bạn dùng AI agent để làm việc này

Agent sửa việc này nhanh nếu nó thấy được cả hai cấu hình. Đưa cho nó `vite.config`, danh sách lỗi và bố cục thư mục, rồi yêu cầu nó chạy `tsc -p` sau mỗi thay đổi thay vì đoán mò. Hãy coi output của compiler là dữ liệu. Nhớ để ý để nó không dán đường dẫn tuyệt đối có tên user của bạn vào các file sẽ commit.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Vì sao Vite build được app mà VS Code vẫn báo "Cannot find module"?

Vite phân giải import bằng `resolve.alias` trong cấu hình riêng của nó và không kiểm tra type. TypeScript server của VS Code chỉ đọc `tsconfig.json`, nên nó không biết alias của bạn cho đến khi bạn thêm `paths` tương ứng.

### Làm sao để TypeScript hiểu alias của Vite?

Thêm một mục `paths` trong `tsconfig.json` cho mỗi alias, ví dụ `"@/*": ["./src/*"]`. TypeScript không đọc `vite.config`, nên hai bên phải được giữ đồng bộ bằng tay, hoặc đi theo chiều ngược lại với plugin như vite-tsconfig-paths.

### TS2882 nghĩa là gì?

Nghĩa là TypeScript không phân giải được một side-effect import như `import './styles.css'`. Các bản TypeScript mới kiểm tra những import này; hãy cho file `.css` một type bằng client types của Vite hoặc `declare module '*.css'`.

### Có còn cần baseUrl cho paths không?

Không. TypeScript 7 đã bỏ `baseUrl` và báo lỗi TS5102 nếu bạn vẫn đặt nó. Các mục `paths` được phân giải theo vị trí `tsconfig.json` khai báo chúng.

### Tắt luôn lỗi đó đi được không?

Bạn có thể đặt `noUncheckedSideEffectImports` thành `false`, cách này chỉ xóa TS2882, còn lỗi React và alias vẫn còn. Sửa đúng cấu hình thì bạn mới có type check thật cho entry thứ hai.

## Bước tiếp theo

Entry thứ hai này là trang mà app iPhone dùng để render video; pipeline xung quanh nó nằm trong [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), còn cấu trúc của app thì ở [Cách xây app chỉnh sửa video cho iPhone](/blogs/build-video-editor-app-iphone-swiftui).
