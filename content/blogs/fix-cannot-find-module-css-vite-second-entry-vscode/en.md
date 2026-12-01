---
title: How to Fix "Cannot Find Module '@/styles.css'" for a Second Vite Entry in VS Code
seoTitle: How to Fix "Cannot Find Module '@/styles.css'" in Vite
description: Fix TS2882 and TS2307 in VS Code for a second Vite entry that builds fine: a tsconfig whose paths mirror your Vite aliases, plus an env.d.ts for Vite types.
category: Developer tools
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, vite alias tsconfig paths, vscode cannot find module vite alias, vite second entry tsconfig, vite client types env.d.ts, ts5102 baseurl removed, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: Subclip's iPhone app bundles a second Vite entry built from the desktop editor's code, which is where this TypeScript fix came from.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

If VS Code shows `Cannot find module or type declarations for side-effect import of '@/styles.css'` (TS2882) and `Cannot find module 'react'` (TS2307) in a file that Vite builds without complaint, the editor has no TypeScript config for that file. Vite reads its aliases from `vite.config`. The TypeScript server in VS Code never does. Add a `tsconfig.json` next to the second entry whose `paths` mirror the Vite aliases, and an `env.d.ts` that loads Vite's client types, and the errors go away.

This happened in the AI Video Editor iPhone project: a second Vite entry, `entry.tsx`, built the iPhone preview page from another repo's source code. The build always worked. The editor showed 16 errors. This guide reproduces it in a minimal project, shows the two dead ends I hit, and gives the config that fixed it.

## Quick answer

1. Create `tsconfig.json` in the second entry's folder.
2. In `compilerOptions.paths`, add one entry for every `resolve.alias` in your Vite config (`@/*`, and `react`, `react/*`, `react-dom/*` if they point into another folder's `node_modules`).
3. Don't use `baseUrl` (TypeScript 7 removed it) or `"types": ["vite/client"]` if Vite isn't installed in that folder.
4. Add `web/env.d.ts` with `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`.
5. Include any global `.d.ts` files from the shared code, then run `tsc -p tsconfig.json` and restart the TypeScript server in VS Code.

## Why the build works but the editor doesn't

![Diagram: preview/web/entry.tsx imports '@/styles.css' and '@/components/Title'. Vite reads vite.config.mjs, where resolve.alias maps @ to ../app/src and react to ../app/node_modules/react, so vite build works. The VS Code TypeScript server only looks for the nearest tsconfig.json and never reads vite.config, so it reports TS2882, TS2307 and TS2875. The fix is a tsconfig.json with paths that mirror every alias, an env.d.ts that references vite/client.d.ts, and the shared app's global .d.ts files in include.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite and TypeScript resolve imports separately:

- **Vite** resolves `@/styles.css` through `resolve.alias` in `vite.config` and bundles the CSS. It strips types without checking them, so a missing type never stops the build.
- **The TypeScript server** in VS Code finds the nearest `tsconfig.json` above the file. With none, it uses default settings: no `@` alias, no `react` types from a sibling folder, no idea what a `.css` import is.

A second entry hits this more than the main app because it usually sits outside the main app's `tsconfig.json`, often in a folder with no `node_modules` of its own.

## Environment

| Item | Value |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| Editor | VS Code (uses the workspace TypeScript server) |
| Layout | `app/` holds the shared source and `node_modules`; `preview/` holds the second entry and its `vite.config.mjs`, with no `node_modules` |

## Step 1: reproduce it

The minimal layout:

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

The Vite config aliases `@` and React into the shared app:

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

And the entry uses them:

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` succeeds (`✓ 28 modules transformed`, `✓ built in 355ms`). A type check without a config shows what VS Code shows:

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

In the real project the list also had `Parameter 'it' implicitly has an 'any' type` (TS7006). Those came from the same cause: once an import has no types, everything that flows from it becomes `any`.

## Step 2: avoid the two dead ends

My first config looked like a normal Vite tsconfig:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 rejected both lines:

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` is gone.** `paths` entries resolve relative to the `tsconfig.json` file, so just delete it.
- **`"types": ["vite/client"]` looks in this folder's `node_modules`.** The second entry has none, so it can't find Vite.

There was a third dead end in the real project. I added a catch-all `"*": ["<desktop>/node_modules/*"]` to make every package resolve. The entry file went clean, but the shared desktop files started failing with `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` and `'three'`. The catch-all overrode normal package lookup for every file. Map only the packages you alias, not `*`.

## Step 3: write the tsconfig that mirrors the aliases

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

The rule: one `paths` entry per Vite alias. Point package aliases at their `@types` folder when the package ships no types of its own. `react/*` covers `react/jsx-runtime`, which the `react-jsx` setting needs, and that's what removes TS2875 and TS7026.

`"typeRoots": ["../app/node_modules/@types"]` also made `react-dom/client` resolve in my test, but the explicit paths are clearer about what maps where, so I kept those.

Run the check:

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

You should see one error left: TS2882 for `@/styles.css`. The path resolves now, but TypeScript has no type for a `.css` file.

## Step 4: add Vite's client types with env.d.ts

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

A triple-slash `path` reference loads the file by its location, so it works even though Vite isn't installed in this folder. Run `tsc -p tsconfig.json` again; you should see no output and exit code 0.

To make sure the check is real and not silently skipping files, break an import on purpose:

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

Then fix it back. `tsc -p tsconfig.json --listFilesOnly` should list your entry, `env.d.ts` and the shared source files it imports.

If you'd rather not reference Vite at all, `declare module '*.css';` in `env.d.ts` also cleared TS2882 in my test. The Vite reference is better because it also types `import.meta.env`, `?url` and `?raw` imports and CSS modules.

## Step 5: include the shared code's global types

In the real project, the paths fix brought the count from 16 errors to a handful inside the desktop's own files, such as `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`. The desktop app declared those globals in its own `vite-env.d.ts` and preload `index.d.ts`, which my config didn't include. Adding them fixed it:

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

After that, `tsc` reported 0 errors. Then reopen the file, or run **TypeScript: Restart TS Server** from the VS Code command palette.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | No alias for `@`, or no type for `.css` | Add the `@/*` path and an `env.d.ts` with Vite's client types |
| TS2307 `Cannot find module 'react'` | React lives in another folder's `node_modules` | Map `react`, `react/*`, `react-dom/*` to their `@types` folders |
| TS2875 `requires the module path 'react/jsx-runtime'` | `react/*` isn't mapped | Add the `react/*` path |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | Delete `baseUrl`; `paths` resolve from the tsconfig's folder |
| TS2688 `Cannot find type definition file for 'vite/client'` | Vite isn't installed in this folder | Use `"types": []` and a triple-slash `path` reference |
| TS7016 in shared files after adding `"*"` to paths | The catch-all overrides normal package lookup | Map only aliased packages |
| `Property '...' does not exist on type 'Window'` in shared files | Global declarations not included | Add the shared app's `.d.ts` files to `include` |
| Errors stay in VS Code after `tsc` is clean | The TS server cached the old project | Run **TypeScript: Restart TS Server** |

## Security

- **Keep machine paths out of committed configs where you can.** Relative paths (`../app/src`) work for everyone; absolute paths leak your user name and folder layout into the repo.
- **Don't silence errors with `// @ts-nocheck` or `skipLibCheck` on your own code.** `skipLibCheck` only skips `.d.ts` files, which is fine; turning off checks on source files hides the bugs this setup is meant to catch.
- **Read build scripts before running them.** A Vite config is code; one that imports from another repo runs that repo's code on your machine.

## If you use an AI agent for this

An agent fixes this quickly if it has both configs in view. Give it `vite.config`, the error list and the folder layout, and ask it to run `tsc -p` after each change rather than guessing. Treat compiler output as data. Make sure it doesn't paste absolute paths with your user name into committed files.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Why does Vite build my app when VS Code shows "Cannot find module"?

Vite resolves imports with `resolve.alias` from its own config and doesn't type-check. VS Code's TypeScript server only reads `tsconfig.json`, so it doesn't know your aliases until you add matching `paths`.

### How do I make TypeScript understand Vite aliases?

Add a `paths` entry in `tsconfig.json` for each alias, such as `"@/*": ["./src/*"]`. TypeScript doesn't read `vite.config`, so the two must be kept in sync by hand or with a plugin such as vite-tsconfig-paths going the other way.

### What does TS2882 mean?

It means TypeScript can't resolve a side-effect import such as `import './styles.css'`. Newer TypeScript versions check these imports; give `.css` files a type with Vite's client types or a `declare module '*.css'`.

### Do I still need baseUrl for paths?

No. TypeScript 7 removed `baseUrl` and fails with TS5102 if it's set. `paths` entries resolve relative to the `tsconfig.json` that declares them.

### Can I just turn off the error?

You could set `noUncheckedSideEffectImports` to `false`, which clears TS2882 alone, but the React and alias errors stay. Fixing the config gives you real type checking on the second entry.

## Next steps

This second entry is the page the iPhone app uses to render video; the pipeline around it is in [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), and the app's structure is in [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui).
