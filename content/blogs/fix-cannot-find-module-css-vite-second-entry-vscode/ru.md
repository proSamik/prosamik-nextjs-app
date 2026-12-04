---
title: Как исправить "Cannot find module '@/styles.css'" для второго entry в Vite в VS Code
seoTitle: Как исправить "Cannot find module '@/styles.css'" в Vite
description: Исправляем TS2882 и TS2307 в VS Code для второго entry в Vite, который нормально собирается: tsconfig с paths под твои алиасы Vite и env.d.ts с типами Vite.
category: Инструменты разработчика
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import как исправить
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, vite alias tsconfig paths, vscode cannot find module vite alias, vite второй entry tsconfig, vite client types env.d.ts, ts5102 baseurl удалён, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: В iPhone-приложении Subclip лежит второй entry Vite, собранный из кода десктопного редактора. Из него и вырос этот фикс для TypeScript.
rankizzBlurb: Rankizz следит, как гайды для разработчиков вроде этого ранжируются и попадают в цитаты ИИ-поиска. Есть веб-приложение, REST API и MCP.
---

Если VS Code показывает `Cannot find module or type declarations for side-effect import of '@/styles.css'` (TS2882) и `Cannot find module 'react'` (TS2307) в файле, который Vite спокойно собирает, значит, у редактора нет конфига TypeScript для этого файла. Vite берёт алиасы из `vite.config`. Сервер TypeScript в VS Code его никогда не читает. Положи рядом со вторым entry `tsconfig.json`, где `paths` повторяют алиасы Vite, и `env.d.ts`, который подключает клиентские типы Vite, и ошибки исчезнут.

У меня так было в iPhone-проекте AI Video Editor: второй entry Vite, `entry.tsx`, собирал страницу предпросмотра для iPhone из исходников другого репозитория. Сборка всегда работала. Редактор показывал 16 ошибок. В этом гайде я воспроизвожу проблему в минимальном проекте, показываю два тупика, в которые я упёрся, и конфиг, который всё починил.

## Короткий ответ

1. Создай `tsconfig.json` в папке второго entry.
2. В `compilerOptions.paths` добавь по записи на каждый `resolve.alias` из конфига Vite (`@/*`, а также `react`, `react/*`, `react-dom/*`, если они ведут в `node_modules` другой папки).
3. Не используй `baseUrl` (в TypeScript 7 его удалили) и `"types": ["vite/client"]`, если Vite в этой папке не установлен.
4. Добавь `web/env.d.ts` с `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`.
5. Подключи в `include` глобальные `.d.ts` из общего кода, запусти `tsc -p tsconfig.json` и перезапусти сервер TypeScript в VS Code.

## Почему сборка работает, а редактор нет

![Схема: preview/web/entry.tsx импортирует '@/styles.css' и '@/components/Title'. Vite читает vite.config.mjs, где resolve.alias отображает @ на ../app/src, а react на ../app/node_modules/react, поэтому vite build работает. Сервер TypeScript в VS Code ищет только ближайший tsconfig.json и никогда не читает vite.config, поэтому выдаёт TS2882, TS2307 и TS2875. Решение: tsconfig.json с paths, повторяющими каждый алиас, env.d.ts со ссылкой на vite/client.d.ts и глобальные .d.ts общего приложения в include.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite и TypeScript разрешают импорты по отдельности:

- **Vite** разрешает `@/styles.css` через `resolve.alias` в `vite.config` и собирает CSS. Типы он просто вырезает, не проверяя, поэтому отсутствующий тип сборку не останавливает.
- **Сервер TypeScript** в VS Code ищет ближайший `tsconfig.json` выше по дереву от файла. Если его нет, берутся настройки по умолчанию: нет алиаса `@`, нет типов `react` из соседней папки, и непонятно, что такое импорт `.css`.

Со вторым entry это случается чаще, чем с основным приложением: он обычно лежит вне `tsconfig.json` основного приложения, часто в папке без собственных `node_modules`.

## Окружение

| Пункт | Значение |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| Редактор | VS Code (использует сервер TypeScript из workspace) |
| Структура | в `app/` лежат общие исходники и `node_modules`; в `preview/` второй entry и его `vite.config.mjs`, без `node_modules` |

## Шаг 1: воспроизводим ошибку

Минимальная структура:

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

Конфиг Vite отображает `@` и React на общее приложение:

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

А entry их использует:

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` проходит (`✓ 28 modules transformed`, `✓ built in 355ms`). Проверка типов без конфига показывает то же, что и VS Code:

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

В реальном проекте в списке была ещё `Parameter 'it' implicitly has an 'any' type` (TS7006). Причина та же: если у импорта нет типов, всё, что из него вытекает, становится `any`.

## Шаг 2: обходим два тупика

Мой первый конфиг выглядел как обычный tsconfig для Vite:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 отверг обе строки:

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` больше нет.** Записи `paths` разрешаются относительно самого файла `tsconfig.json`, так что просто удали его.
- **`"types": ["vite/client"]` ищет в `node_modules` этой папки.** У второго entry их нет, поэтому Vite не находится.

В реальном проекте был и третий тупик. Я добавил универсальную запись `"*": ["<desktop>/node_modules/*"]`, чтобы все пакеты находились. Файл entry стал чистым, но общие файлы десктопа начали падать с `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` и `'three'`. Эта запись перекрыла обычный поиск пакетов для всех файлов. Отображай только те пакеты, для которых у тебя есть алиас, а не `*`.

## Шаг 3: пишем tsconfig, который повторяет алиасы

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

Правило: одна запись `paths` на каждый алиас Vite. Алиасы пакетов направляй в их папку `@types`, если сам пакет не поставляет типы. `react/*` покрывает `react/jsx-runtime`, он нужен настройке `react-jsx`, и именно это убирает TS2875 и TS7026.

`"typeRoots": ["../app/node_modules/@types"]` в моём тесте тоже заставил `react-dom/client` разрешаться, но явные paths лучше показывают, что куда ведёт, поэтому я оставил их.

Запусти проверку:

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

Должна остаться одна ошибка: TS2882 для `@/styles.css`. Путь теперь разрешается, но у TypeScript нет типа для файла `.css`.

## Шаг 4: подключаем клиентские типы Vite через env.d.ts

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

Директива `path` с тремя слешами подключает файл по его расположению, так что она работает, даже если Vite в этой папке не установлен. Снова запусти `tsc -p tsconfig.json`: вывода быть не должно, код выхода 0.

Чтобы убедиться, что проверка настоящая и не пропускает файлы молча, намеренно сломай один импорт:

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

Потом верни как было. `tsc -p tsconfig.json --listFilesOnly` должен показать твой entry, `env.d.ts` и общие исходники, которые он импортирует.

Если Vite вообще не хочется подключать, `declare module '*.css';` в `env.d.ts` в моём тесте тоже убрал TS2882. Ссылка на Vite лучше: она заодно типизирует `import.meta.env`, импорты `?url` и `?raw` и CSS-модули.

## Шаг 5: подключаем глобальные типы общего кода

В реальном проекте после фикса с paths ошибок стало не 16, а несколько штук в собственных файлах десктопа, например `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`. Десктопное приложение объявляло эти глобалы в своём `vite-env.d.ts` и в preload-файле `index.d.ts`, а мой конфиг их не включал. После добавления всё заработало:

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

После этого `tsc` показал 0 ошибок. Затем заново открой файл или выполни в палитре команд VS Code **TypeScript: Restart TS Server**.

## Если не получается

| Симптом | Причина | Решение |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | Нет алиаса для `@` или нет типа для `.css` | Добавь путь `@/*` и `env.d.ts` с клиентскими типами Vite |
| TS2307 `Cannot find module 'react'` | React лежит в `node_modules` другой папки | Отобрази `react`, `react/*`, `react-dom/*` на их папки `@types` |
| TS2875 `requires the module path 'react/jsx-runtime'` | Не отображён `react/*` | Добавь путь `react/*` |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | Удали `baseUrl`; `paths` разрешаются от папки tsconfig |
| TS2688 `Cannot find type definition file for 'vite/client'` | Vite не установлен в этой папке | Используй `"types": []` и директиву `path` с тремя слешами |
| TS7016 в общих файлах после добавления `"*"` в paths | Универсальная запись перекрывает обычный поиск пакетов | Отображай только пакеты с алиасами |
| `Property '...' does not exist on type 'Window'` в общих файлах | Глобальные объявления не подключены | Добавь `.d.ts` общего приложения в `include` |
| В VS Code ошибки остались, хотя `tsc` чистый | Сервер TS закешировал старый проект | Выполни **TypeScript: Restart TS Server** |

## Безопасность

- **По возможности не клади пути со своей машины в конфиги, которые попадают в репозиторий.** Относительные пути (`../app/src`) работают у всех, а абсолютные выдают имя пользователя и структуру папок.
- **Не затыкай ошибки через `// @ts-nocheck` или `skipLibCheck` в собственном коде.** `skipLibCheck` пропускает только файлы `.d.ts`, это нормально. Но если отключить проверку исходников, пропадут как раз те баги, которые эта настройка должна ловить.
- **Читай скрипты сборки, прежде чем запускать.** Конфиг Vite — это код. Если он импортирует из другого репозитория, на твоей машине выполнится код того репозитория.

## Если делаешь это с ИИ-агентом

Агент справляется быстро, если видит оба конфига. Дай ему `vite.config`, список ошибок и структуру папок и попроси запускать `tsc -p` после каждого изменения, а не гадать. Вывод компилятора считай данными. Следи, чтобы он не записал в коммитимые файлы абсолютные пути с твоим именем пользователя.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## Частые вопросы

### Почему Vite собирает приложение, а VS Code пишет "Cannot find module"?

Vite разрешает импорты через `resolve.alias` из своего конфига и типы не проверяет. Сервер TypeScript в VS Code читает только `tsconfig.json`, поэтому твоих алиасов не знает, пока ты не добавишь подходящие `paths`.

### Как научить TypeScript понимать алиасы Vite?

Добавь в `tsconfig.json` запись `paths` для каждого алиаса, например `"@/*": ["./src/*"]`. TypeScript не читает `vite.config`, так что эти два конфига нужно синхронизировать вручную или пойти в обратную сторону с плагином вроде vite-tsconfig-paths.

### Что значит TS2882?

TypeScript не может разрешить импорт ради побочного эффекта, например `import './styles.css'`. Новые версии TypeScript проверяют такие импорты. Задай `.css`-файлам тип через клиентские типы Vite или `declare module '*.css'`.

### Нужен ли baseUrl для paths?

Нет. В TypeScript 7 `baseUrl` удалили, и с ним падает TS5102. Записи `paths` разрешаются относительно `tsconfig.json`, в котором они объявлены.

### Можно ли просто отключить ошибку?

Можно поставить `noUncheckedSideEffectImports` в `false`, это уберёт только TS2882, а ошибки React и алиасов останутся. Правильный конфиг даёт настоящую проверку типов для второго entry.

## Что дальше

Этот второй entry — страница, через которую iPhone-приложение рендерит видео. Весь конвейер вокруг неё описан в статье [Как рендерить видео из WKWebView на iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), а структуру приложения разбирает [Как сделать видеоредактор для iPhone](/blogs/build-video-editor-app-iphone-swiftui).
