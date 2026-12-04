---
title: So behebst du "Cannot find module '@/styles.css'" bei einem zweiten Vite-Entry in VS Code
seoTitle: So behebst du "Cannot find module '@/styles.css'" in Vite
description: TS2882 und TS2307 in VS Code bei einem zweiten Vite-Entry, der sauber baut: tsconfig mit paths passend zu deinen Vite-Aliasen plus env.d.ts.
category: Entwickler-Tools
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import beheben
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, vite alias tsconfig paths, vscode cannot find module vite alias, vite zweiter entry tsconfig, vite client types env.d.ts, ts5102 baseurl entfernt, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: Subclips iPhone-App bündelt einen zweiten Vite-Entry aus dem Code des Desktop-Editors. Von dort stammt dieser TypeScript-Fix.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Zeigt VS Code dir `Cannot find module or type declarations for side-effect import of '@/styles.css'` (TS2882) und `Cannot find module 'react'` (TS2307) in einer Datei, die Vite ohne Murren baut, dann hat der Editor keine TypeScript-Konfiguration für diese Datei. Vite liest seine Aliase aus der `vite.config`. Der TypeScript-Server in VS Code tut das nie. Leg neben den zweiten Entry eine `tsconfig.json`, deren `paths` die Vite-Aliase spiegeln, dazu eine `env.d.ts`, die Vites Client-Typen lädt, und die Fehler verschwinden.

Mir ist das im iPhone-Projekt des AI Video Editor passiert: Ein zweiter Vite-Entry, `entry.tsx`, baute die Vorschauseite fürs iPhone aus dem Quellcode eines anderen Repos. Der Build lief immer. Der Editor zeigte 16 Fehler. In diesem Guide stelle ich das in einem Minimalprojekt nach, zeige die zwei Sackgassen, in die ich gelaufen bin, und die Konfiguration, die es gelöst hat.

## Kurze Antwort

1. Leg im Ordner des zweiten Entrys eine `tsconfig.json` an.
2. Trag in `compilerOptions.paths` für jedes `resolve.alias` deiner Vite-Konfiguration einen Eintrag ein (`@/*`, und `react`, `react/*`, `react-dom/*`, wenn sie in die `node_modules` eines anderen Ordners zeigen).
3. Nimm kein `baseUrl` (TypeScript 7 hat es entfernt) und kein `"types": ["vite/client"]`, wenn Vite in diesem Ordner nicht installiert ist.
4. Füg `web/env.d.ts` mit `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />` hinzu.
5. Nimm alle globalen `.d.ts`-Dateien des geteilten Codes in `include` auf, führ `tsc -p tsconfig.json` aus und starte den TypeScript-Server in VS Code neu.

## Warum der Build läuft, der Editor aber nicht

![Diagramm: preview/web/entry.tsx importiert '@/styles.css' und '@/components/Title'. Vite liest vite.config.mjs, wo resolve.alias @ auf ../app/src und react auf ../app/node_modules/react abbildet, deshalb funktioniert vite build. Der TypeScript-Server von VS Code sucht nur die nächste tsconfig.json und liest nie die vite.config, deshalb meldet er TS2882, TS2307 und TS2875. Die Lösung ist eine tsconfig.json mit paths, die jeden Alias spiegeln, eine env.d.ts, die vite/client.d.ts referenziert, und die globalen .d.ts-Dateien der geteilten App in include.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite und TypeScript lösen Imports getrennt auf:

- **Vite** löst `@/styles.css` über `resolve.alias` in der `vite.config` auf und bündelt das CSS. Typen entfernt es nur, geprüft werden sie nicht. Ein fehlender Typ stoppt den Build also nie.
- **Der TypeScript-Server** in VS Code sucht die nächste `tsconfig.json` oberhalb der Datei. Findet er keine, nimmt er Standardeinstellungen: kein `@`-Alias, keine `react`-Typen aus einem Nachbarordner, und was ein `.css`-Import sein soll, weiß er auch nicht.

Ein zweiter Entry erwischt es öfter als die Haupt-App, weil er meist außerhalb der `tsconfig.json` der Haupt-App liegt, oft in einem Ordner ohne eigene `node_modules`.

## Umgebung

| Punkt | Wert |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| Editor | VS Code (nutzt den TypeScript-Server des Workspace) |
| Aufbau | `app/` enthält den geteilten Quellcode und die `node_modules`; `preview/` enthält den zweiten Entry und seine `vite.config.mjs`, ohne `node_modules` |

## Schritt 1: Fehler nachstellen

Das minimale Layout:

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

Die Vite-Konfiguration bildet `@` und React auf die geteilte App ab:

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

Und der Entry nutzt sie:

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` läuft durch (`✓ 28 modules transformed`, `✓ built in 355ms`). Ein Type-Check ohne Konfiguration zeigt, was auch VS Code zeigt:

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

Im echten Projekt stand in der Liste außerdem `Parameter 'it' implicitly has an 'any' type` (TS7006). Dieselbe Ursache: Hat ein Import keine Typen, wird alles, was daraus folgt, zu `any`.

## Schritt 2: Die zwei Sackgassen vermeiden

Meine erste Konfiguration sah aus wie eine normale Vite-tsconfig:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 hat beide Zeilen abgelehnt:

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` gibt es nicht mehr.** `paths`-Einträge werden relativ zur `tsconfig.json` aufgelöst, also lösch es einfach.
- **`"types": ["vite/client"]` sucht in den `node_modules` dieses Ordners.** Der zweite Entry hat keine, also findet er Vite nicht.

Im echten Projekt gab es noch eine dritte Sackgasse. Ich hatte ein Catch-all `"*": ["<desktop>/node_modules/*"]` eingetragen, damit jedes Paket auflöst. Die Entry-Datei war danach sauber, aber die geteilten Desktop-Dateien meldeten plötzlich `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` und `'three'`. Das Catch-all hatte die normale Paketsuche für jede Datei überschrieben. Bilde nur die Pakete ab, für die du Aliase hast, nicht `*`.

## Schritt 3: Die tsconfig schreiben, die die Aliase spiegelt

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

Die Regel: ein `paths`-Eintrag pro Vite-Alias. Zeig Paket-Aliase auf ihren `@types`-Ordner, wenn das Paket keine eigenen Typen mitbringt. `react/*` deckt `react/jsx-runtime` ab, das die Einstellung `react-jsx` braucht, und genau das beseitigt TS2875 und TS7026.

`"typeRoots": ["../app/node_modules/@types"]` hat in meinem Test auch dafür gesorgt, dass `react-dom/client` aufgelöst wird. Die expliziten paths zeigen aber klarer, was wohin zeigt, deshalb habe ich sie behalten.

Führ den Check aus:

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

Übrig bleibt ein Fehler: TS2882 für `@/styles.css`. Der Pfad wird jetzt aufgelöst, aber TypeScript kennt keinen Typ für eine `.css`-Datei.

## Schritt 4: Vites Client-Typen per env.d.ts laden

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

Eine Triple-Slash-Referenz mit `path` lädt die Datei über ihren Speicherort, sie funktioniert also, obwohl Vite in diesem Ordner nicht installiert ist. Führ `tsc -p tsconfig.json` noch einmal aus. Du solltest keine Ausgabe sehen und den Exit-Code 0 bekommen.

Damit du sicher bist, dass der Check wirklich läuft und nicht heimlich Dateien überspringt, bau absichtlich einen Import kaputt:

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

Dann machst du es wieder rückgängig. `tsc -p tsconfig.json --listFilesOnly` sollte deinen Entry, `env.d.ts` und die geteilten Quelldateien auflisten, die er importiert.

Willst du Vite gar nicht referenzieren, hat auch `declare module '*.css';` in `env.d.ts` TS2882 in meinem Test beseitigt. Die Vite-Referenz ist besser, weil sie außerdem `import.meta.env`, `?url`- und `?raw`-Imports sowie CSS-Module typisiert.

## Schritt 5: Die globalen Typen des geteilten Codes einbinden

Im echten Projekt senkte der paths-Fix die Zahl von 16 Fehlern auf eine Handvoll in den eigenen Dateien der Desktop-App, etwa `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`. Die Desktop-App deklarierte diese Globals in ihrer eigenen `vite-env.d.ts` und in der Preload-Datei `index.d.ts`, die meine Konfiguration nicht eingebunden hatte. Mit ihnen war es erledigt:

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

Danach meldete `tsc` 0 Fehler. Öffne die Datei dann neu oder führ in der VS-Code-Befehlspalette **TypeScript: Restart TS Server** aus.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | Kein Alias für `@` oder kein Typ für `.css` | `@/*`-Pfad hinzufügen und eine `env.d.ts` mit Vites Client-Typen |
| TS2307 `Cannot find module 'react'` | React liegt in den `node_modules` eines anderen Ordners | `react`, `react/*`, `react-dom/*` auf ihre `@types`-Ordner abbilden |
| TS2875 `requires the module path 'react/jsx-runtime'` | `react/*` ist nicht abgebildet | `react/*`-Pfad hinzufügen |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | `baseUrl` löschen; `paths` lösen relativ zum Ordner der tsconfig auf |
| TS2688 `Cannot find type definition file for 'vite/client'` | Vite ist in diesem Ordner nicht installiert | `"types": []` und eine Triple-Slash-Referenz mit `path` nutzen |
| TS7016 in geteilten Dateien nach `"*"` in paths | Das Catch-all überschreibt die normale Paketsuche | Nur Pakete mit Alias abbilden |
| `Property '...' does not exist on type 'Window'` in geteilten Dateien | Globale Deklarationen nicht eingebunden | `.d.ts`-Dateien der geteilten App in `include` aufnehmen |
| Fehler bleiben in VS Code, obwohl `tsc` sauber ist | Der TS-Server hat das alte Projekt gecacht | **TypeScript: Restart TS Server** ausführen |

## Sicherheit

- **Halte Rechnerpfade nach Möglichkeit aus eingecheckten Konfigurationen raus.** Relative Pfade (`../app/src`) funktionieren für alle. Absolute Pfade tragen deinen Benutzernamen und deine Ordnerstruktur ins Repo.
- **Bring Fehler nicht mit `// @ts-nocheck` oder `skipLibCheck` im eigenen Code zum Schweigen.** `skipLibCheck` überspringt nur `.d.ts`-Dateien, das ist in Ordnung. Schaltest du aber die Prüfung für Quelldateien ab, versteckst du genau die Bugs, die dieses Setup finden soll.
- **Lies Build-Skripte, bevor du sie ausführst.** Eine Vite-Konfiguration ist Code. Importiert sie aus einem anderen Repo, läuft der Code dieses Repos auf deinem Rechner.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent löst das schnell, wenn er beide Konfigurationen vor sich hat. Gib ihm die `vite.config`, die Fehlerliste und den Ordneraufbau und lass ihn nach jeder Änderung `tsc -p` laufen, statt zu raten. Behandle die Compiler-Ausgabe als Daten. Achte darauf, dass er keine absoluten Pfade mit deinem Benutzernamen in eingecheckte Dateien schreibt.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Warum baut Vite meine App, obwohl VS Code „Cannot find module" anzeigt?

Vite löst Imports über `resolve.alias` aus seiner eigenen Konfiguration auf und prüft keine Typen. Der TypeScript-Server von VS Code liest nur die `tsconfig.json` und kennt deine Aliase deshalb erst, wenn du passende `paths` einträgst.

### Wie bringe ich TypeScript bei, Vite-Aliase zu verstehen?

Trag in der `tsconfig.json` für jeden Alias einen `paths`-Eintrag ein, zum Beispiel `"@/*": ["./src/*"]`. TypeScript liest die `vite.config` nicht, also müssen beide von Hand synchron bleiben, oder du gehst mit einem Plugin wie vite-tsconfig-paths den umgekehrten Weg.

### Was bedeutet TS2882?

TypeScript kann einen Side-Effect-Import wie `import './styles.css'` nicht auflösen. Neuere TypeScript-Versionen prüfen diese Imports. Gib `.css`-Dateien einen Typ, entweder mit Vites Client-Typen oder mit `declare module '*.css'`.

### Brauche ich für paths noch baseUrl?

Nein. TypeScript 7 hat `baseUrl` entfernt und bricht mit TS5102 ab, wenn es gesetzt ist. `paths`-Einträge werden relativ zur `tsconfig.json` aufgelöst, die sie deklariert.

### Kann ich den Fehler nicht einfach abschalten?

Du könntest `noUncheckedSideEffectImports` auf `false` setzen. Das beseitigt nur TS2882, die React- und Alias-Fehler bleiben. Wenn du die Konfiguration richtig machst, bekommst du echtes Type-Checking für den zweiten Entry.

## Nächste Schritte

Dieser zweite Entry ist die Seite, mit der die iPhone-App Videos rendert. Die Pipeline drumherum steht in [Video aus einem WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter), den Aufbau der App erklärt [Eine Video-Editor-App fürs iPhone bauen](/blogs/build-video-editor-app-iphone-swiftui).
