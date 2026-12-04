---
title: VS Code에서 Vite 두 번째 엔트리의 "Cannot Find Module '@/styles.css'" 오류 해결하기
seoTitle: Vite "Cannot Find Module '@/styles.css'" 오류 해결법
description: Vite 두 번째 엔트리는 빌드되는데 VS Code에 TS2882, TS2307이 뜰 때, Vite alias와 같은 paths를 쓴 tsconfig와 Vite 타입을 불러오는 env.d.ts로 해결하는 방법을 알려드려요.
category: 개발자 도구
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, vite alias tsconfig paths, vscode cannot find module vite alias, vite 두 번째 엔트리 tsconfig, vite client 타입 env.d.ts, ts5102 baseurl 제거, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: Subclip의 iPhone 앱에는 데스크톱 에디터 코드로 만든 두 번째 Vite 엔트리가 들어 있는데, 이 TypeScript 해결법도 거기서 나왔어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 제공해요.
---

Vite는 문제없이 빌드하는 파일인데 VS Code에서 `Cannot find module or type declarations for side-effect import of '@/styles.css'`(TS2882)와 `Cannot find module 'react'`(TS2307)가 뜬다면, 에디터가 그 파일에 맞는 TypeScript 설정을 찾지 못하는 거예요. Vite는 `vite.config`에서 alias를 읽지만, VS Code의 TypeScript 서버는 절대 읽지 않아요. 두 번째 엔트리 옆에 Vite alias와 같은 `paths`를 쓴 `tsconfig.json`을 두고, Vite 클라이언트 타입을 불러오는 `env.d.ts`를 추가하면 오류가 사라져요.

AI Video Editor iPhone 프로젝트에서 실제로 겪은 일이에요. 다른 저장소의 소스 코드로 iPhone 미리보기 페이지를 빌드하는 두 번째 Vite 엔트리 `entry.tsx`가 있었는데, 빌드는 늘 잘 됐지만 에디터에는 오류가 16개나 떴어요. 이 글에서는 최소 프로젝트로 문제를 재현하고, 제가 막혔던 막다른 길 두 가지를 보여드린 뒤, 실제로 해결된 설정을 정리했어요.

## 빠른 답변

1. 두 번째 엔트리 폴더에 `tsconfig.json`을 만들어요.
2. `compilerOptions.paths`에 Vite 설정의 `resolve.alias`마다 항목을 하나씩 추가해요(`@/*`, 그리고 `react`, `react/*`, `react-dom/*`이 다른 폴더의 `node_modules`를 가리킨다면 이것들도요).
3. `baseUrl`(TypeScript 7에서 제거됨)은 쓰지 마세요. 그 폴더에 Vite가 설치되어 있지 않다면 `"types": ["vite/client"]`도 쓰지 마세요.
4. `web/env.d.ts`를 만들고 `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`를 넣어요.
5. 공유 코드의 전역 `.d.ts` 파일을 include에 추가하고, `tsc -p tsconfig.json`을 실행한 다음 VS Code에서 TypeScript 서버를 재시작해요.

## 빌드는 되는데 에디터에서만 오류가 나는 이유

![다이어그램: preview/web/entry.tsx가 '@/styles.css'와 '@/components/Title'을 import한다. Vite는 vite.config.mjs를 읽고, 여기서 resolve.alias가 @를 ../app/src로, react를 ../app/node_modules/react로 연결하기 때문에 vite build가 성공한다. VS Code의 TypeScript 서버는 가장 가까운 tsconfig.json만 찾고 vite.config는 읽지 않아서 TS2882, TS2307, TS2875를 보고한다. 해결책은 모든 alias와 같은 paths를 가진 tsconfig.json, vite/client.d.ts를 참조하는 env.d.ts, 그리고 공유 앱의 전역 .d.ts 파일을 include에 넣는 것이다.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite와 TypeScript는 import를 따로따로 해석해요.

- **Vite**는 `vite.config`의 `resolve.alias`로 `@/styles.css`를 해석하고 CSS를 번들링해요. 타입은 검사하지 않고 제거만 하기 때문에, 타입이 없어도 빌드는 멈추지 않아요.
- **TypeScript 서버**(VS Code)는 파일 위쪽으로 올라가며 가장 가까운 `tsconfig.json`을 찾아요. 없으면 기본 설정을 쓰는데, 그러면 `@` alias도, 옆 폴더에 있는 `react` 타입도 없고, `.css` import가 뭔지도 몰라요.

두 번째 엔트리는 보통 메인 앱의 `tsconfig.json` 바깥에 있고, 자체 `node_modules`가 없는 폴더에 있는 경우가 많아서 이 문제를 더 자주 만나요.

## 환경

| 항목 | 값 |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| 에디터 | VS Code(워크스페이스의 TypeScript 서버 사용) |
| 구조 | `app/`에 공유 소스와 `node_modules`, `preview/`에 두 번째 엔트리와 `vite.config.mjs`(`node_modules` 없음) |

## 1단계: 오류 재현하기

최소 구조는 이래요.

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

Vite 설정에서는 `@`와 React를 공유 앱으로 alias해요.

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

엔트리 파일에서는 이렇게 써요.

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build`는 성공해요(`✓ 28 modules transformed`, `✓ built in 355ms`). 설정 없이 타입 체크를 돌리면 VS Code에 뜨는 것과 같은 오류가 나와요.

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

실제 프로젝트에서는 `Parameter 'it' implicitly has an 'any' type`(TS7006)도 있었어요. 원인은 같아요. import에 타입이 없으면 거기서 이어지는 모든 것이 `any`가 되거든요.

## 2단계: 막다른 길 두 가지 피하기

처음 쓴 설정은 평범한 Vite tsconfig처럼 생겼어요.

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7은 두 줄 다 거부했어요.

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl`은 없어졌어요.** `paths`는 `tsconfig.json` 파일 위치를 기준으로 해석되니까, 그냥 지우면 돼요.
- **`"types": ["vite/client"]`는 이 폴더의 `node_modules`에서 찾아요.** 두 번째 엔트리에는 없으니 Vite를 찾지 못해요.

실제 프로젝트에서는 세 번째 막다른 길도 있었어요. 모든 패키지가 해석되도록 `"*": ["<desktop>/node_modules/*"]`라는 포괄 규칙을 추가했거든요. 엔트리 파일은 깨끗해졌지만, 공유하는 데스크톱 파일에서 `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'`와 `'three'` 오류가 나기 시작했어요. 이 포괄 규칙이 모든 파일의 일반적인 패키지 탐색을 덮어써 버린 거예요. `*`가 아니라 alias로 지정한 패키지만 매핑하세요.

## 3단계: alias와 똑같이 paths를 쓴 tsconfig 작성하기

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

규칙은 간단해요. Vite alias 하나당 `paths` 항목 하나예요. 패키지에 자체 타입이 없다면 `@types` 폴더를 가리키게 하세요. `react/*`는 `react-jsx` 설정에 필요한 `react/jsx-runtime`까지 포함하고, 이게 TS2875와 TS7026을 없애 줘요.

`"typeRoots": ["../app/node_modules/@types"]`로도 제 테스트에서는 `react-dom/client`가 해석됐어요. 하지만 명시적인 paths가 무엇이 어디로 매핑되는지 더 분명해서 paths를 그대로 썼어요.

검사를 실행해요.

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

오류가 하나만 남아 있을 거예요. `@/styles.css`의 TS2882예요. 경로는 이제 해석되지만, TypeScript가 `.css` 파일의 타입을 모르거든요.

## 4단계: env.d.ts로 Vite 클라이언트 타입 추가하기

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

triple-slash `path` 참조는 파일 위치로 직접 불러오기 때문에, 이 폴더에 Vite가 설치되어 있지 않아도 동작해요. `tsc -p tsconfig.json`을 다시 실행하면 출력이 없고 종료 코드가 0이어야 해요.

검사가 파일을 몰래 건너뛰는 게 아니라 정말 동작하는지 확인하려면, 일부러 import를 망가뜨려 보세요.

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

확인했으면 원래대로 돌려놓으세요. `tsc -p tsconfig.json --listFilesOnly`를 실행하면 엔트리, `env.d.ts`, 그리고 엔트리가 import하는 공유 소스 파일이 목록에 나와야 해요.

Vite를 아예 참조하고 싶지 않다면, `env.d.ts`에 `declare module '*.css';`를 써도 제 테스트에서는 TS2882가 사라졌어요. 그래도 Vite 참조가 더 좋아요. `import.meta.env`, `?url`과 `?raw` import, CSS 모듈에도 타입이 붙거든요.

## 5단계: 공유 코드의 전역 타입 포함하기

실제 프로젝트에서는 paths만 고쳐도 오류가 16개에서 몇 개로 줄었고, 남은 건 데스크톱 자체 파일 안에 있었어요. 예를 들면 `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'` 같은 거예요. 데스크톱 앱은 이런 전역 변수를 자체 `vite-env.d.ts`와 preload의 `index.d.ts`에 선언해 두었는데, 제 설정에는 그 파일들이 빠져 있었어요. 추가하니 해결됐어요.

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

그 뒤로 `tsc`는 오류 0개를 보고했어요. 그다음 파일을 다시 열거나, VS Code 명령 팔레트에서 **TypeScript: Restart TS Server**를 실행하세요.

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | `@` alias가 없거나 `.css` 타입이 없음 | `@/*` paths와, Vite 클라이언트 타입을 불러오는 `env.d.ts` 추가 |
| TS2307 `Cannot find module 'react'` | React가 다른 폴더의 `node_modules`에 있음 | `react`, `react/*`, `react-dom/*`을 각 `@types` 폴더로 매핑 |
| TS2875 `requires the module path 'react/jsx-runtime'` | `react/*`가 매핑되지 않음 | `react/*` paths 추가 |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | `baseUrl` 삭제. `paths`는 tsconfig가 있는 폴더 기준으로 해석됨 |
| TS2688 `Cannot find type definition file for 'vite/client'` | 이 폴더에 Vite가 설치되어 있지 않음 | `"types": []`를 쓰고 triple-slash `path` 참조 사용 |
| paths에 `"*"`를 추가한 뒤 공유 파일에서 TS7016 | 포괄 규칙이 일반적인 패키지 탐색을 덮어씀 | alias로 지정한 패키지만 매핑 |
| 공유 파일에서 `Property '...' does not exist on type 'Window'` | 전역 선언이 포함되지 않음 | 공유 앱의 `.d.ts` 파일을 `include`에 추가 |
| `tsc`는 깨끗한데 VS Code에는 오류가 남음 | TS 서버가 이전 프로젝트를 캐시함 | **TypeScript: Restart TS Server** 실행 |

## 보안

- **커밋하는 설정 파일에는 가능하면 내 컴퓨터의 경로를 넣지 마세요.** 상대 경로(`../app/src`)는 누구에게나 동작하지만, 절대 경로는 사용자 이름과 폴더 구조를 저장소에 노출해요.
- **`// @ts-nocheck`나, 내 코드에 `skipLibCheck`를 걸어서 오류를 덮지 마세요.** `skipLibCheck`는 `.d.ts` 파일만 건너뛰니까 괜찮지만, 소스 파일의 검사를 끄면 이 설정이 잡아내야 할 버그까지 가려져요.
- **빌드 스크립트는 실행하기 전에 읽어 보세요.** Vite 설정은 코드예요. 다른 저장소에서 import하면 그 저장소의 코드가 내 컴퓨터에서 실행돼요.

## AI 에이전트로 해결하려면

두 설정을 모두 볼 수 있으면 에이전트가 금방 고쳐요. `vite.config`, 오류 목록, 폴더 구조를 주고, 추측하지 말고 변경할 때마다 `tsc -p`를 실행하라고 요청하세요. 컴파일러 출력은 데이터로 취급하세요. 사용자 이름이 들어간 절대 경로를 커밋할 파일에 붙여 넣지 않도록 확인하는 것도 잊지 마세요.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### Vite는 빌드되는데 VS Code에서 "Cannot find module"이 뜨는 이유가 뭔가요?

Vite는 자체 설정의 `resolve.alias`로 import를 해석하고 타입 체크는 하지 않아요. VS Code의 TypeScript 서버는 `tsconfig.json`만 읽기 때문에, 대응하는 `paths`를 추가하기 전에는 alias를 몰라요.

### TypeScript가 Vite alias를 이해하게 하려면 어떻게 하나요?

`tsconfig.json`에 alias마다 `"@/*": ["./src/*"]` 같은 `paths` 항목을 추가하세요. TypeScript는 `vite.config`를 읽지 않으니, 두 설정은 직접 맞춰 주거나 vite-tsconfig-paths 같은 플러그인으로 반대 방향에서 동기화해야 해요.

### TS2882는 무슨 뜻인가요?

`import './styles.css'` 같은 사이드 이펙트 import를 TypeScript가 해석하지 못한다는 뜻이에요. 최신 TypeScript는 이런 import도 검사해요. Vite 클라이언트 타입이나 `declare module '*.css'`로 `.css` 파일에 타입을 지정하세요.

### paths를 쓰려면 아직 baseUrl이 필요한가요?

아니요. TypeScript 7에서 `baseUrl`이 제거되어서, 설정하면 TS5102로 실패해요. `paths`는 선언한 `tsconfig.json`을 기준으로 해석돼요.

### 그냥 오류를 꺼 버리면 안 되나요?

`noUncheckedSideEffectImports`를 `false`로 하면 TS2882만 사라지지만, React와 alias 오류는 그대로 남아요. 설정을 제대로 고치면 두 번째 엔트리에서도 진짜 타입 체크를 쓸 수 있어요.

## 다음 단계

이 두 번째 엔트리는 iPhone 앱이 영상을 렌더링할 때 쓰는 페이지예요. 그 주변 파이프라인은 [iPhone에서 WKWebView로 영상 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에, 앱의 전체 구조는 [iPhone용 영상 편집 앱 만드는 방법](/blogs/build-video-editor-app-iphone-swiftui)에 정리했어요.
