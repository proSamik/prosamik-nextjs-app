---
title: Corriger "Cannot Find Module '@/styles.css'" pour une deuxième entrée Vite dans VS Code
seoTitle: Corriger "Cannot Find Module '@/styles.css'" avec Vite
description: Corrige TS2882 et TS2307 dans VS Code pour une deuxième entrée Vite qui build bien : un tsconfig dont les paths reprennent tes alias Vite, plus un env.d.ts.
category: Outils de développement
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, alias vite tsconfig paths, vscode cannot find module alias vite, deuxième entrée vite tsconfig, types vite client env.d.ts, ts5102 baseurl supprimé, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: L'appli iPhone de Subclip embarque une deuxième entrée Vite construite à partir du code de l'éditeur desktop, et c'est de là que vient cette correction TypeScript.
rankizzBlurb: Rankizz suit le classement et les citations dans les moteurs de recherche IA de guides pour développeurs comme celui-ci, avec une app web, une API REST et un MCP.
---

Si VS Code affiche `Cannot find module or type declarations for side-effect import of '@/styles.css'` (TS2882) et `Cannot find module 'react'` (TS2307) dans un fichier que Vite build sans broncher, c'est que l'éditeur n'a aucune config TypeScript pour ce fichier. Vite lit ses alias dans `vite.config`. Le serveur TypeScript de VS Code, jamais. Ajoute un `tsconfig.json` à côté de la deuxième entrée, avec des `paths` qui reprennent les alias Vite, et un `env.d.ts` qui charge les types client de Vite : les erreurs disparaissent.

C'est arrivé dans le projet iPhone d'AI Video Editor : une deuxième entrée Vite, `entry.tsx`, construisait la page d'aperçu iPhone à partir du code source d'un autre dépôt. Le build a toujours marché. L'éditeur, lui, affichait 16 erreurs. Dans ce guide, je reproduis le problème dans un projet minimal, je te montre les deux impasses où je suis tombé et je te donne la config qui a tout réglé.

## Réponse rapide

1. Crée `tsconfig.json` dans le dossier de la deuxième entrée.
2. Dans `compilerOptions.paths`, ajoute une entrée pour chaque `resolve.alias` de ta config Vite (`@/*`, et `react`, `react/*`, `react-dom/*` s'ils pointent vers le `node_modules` d'un autre dossier).
3. N'utilise pas `baseUrl` (TypeScript 7 l'a supprimé) ni `"types": ["vite/client"]` si Vite n'est pas installé dans ce dossier.
4. Ajoute `web/env.d.ts` avec `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`.
5. Inclus les `.d.ts` globaux du code partagé, lance `tsc -p tsconfig.json`, puis redémarre le serveur TypeScript dans VS Code.

## Pourquoi le build marche mais pas l'éditeur

![Schéma : preview/web/entry.tsx importe '@/styles.css' et '@/components/Title'. Vite lit vite.config.mjs, où resolve.alias associe @ à ../app/src et react à ../app/node_modules/react, donc vite build fonctionne. Le serveur TypeScript de VS Code ne cherche que le tsconfig.json le plus proche et ne lit jamais vite.config, d'où TS2882, TS2307 et TS2875. La solution : un tsconfig.json avec des paths qui reprennent chaque alias, un env.d.ts qui référence vite/client.d.ts et les .d.ts globaux de l'app partagée dans include.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite et TypeScript résolvent les imports chacun de leur côté :

- **Vite** résout `@/styles.css` via `resolve.alias` dans `vite.config` et bundle le CSS. Il retire les types sans les vérifier, donc un type manquant ne bloque jamais le build.
- **Le serveur TypeScript** de VS Code cherche le `tsconfig.json` le plus proche au-dessus du fichier. S'il n'y en a pas, il applique les réglages par défaut : pas d'alias `@`, pas de types `react` venant d'un dossier voisin, et aucune idée de ce qu'est un import `.css`.

Une deuxième entrée est plus exposée que l'app principale, parce qu'elle se trouve souvent en dehors du `tsconfig.json` de l'app principale, dans un dossier sans `node_modules` à lui.

## Environnement

| Élément | Valeur |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| Éditeur | VS Code (utilise le serveur TypeScript du workspace) |
| Structure | `app/` contient le code partagé et `node_modules` ; `preview/` contient la deuxième entrée et son `vite.config.mjs`, sans `node_modules` |

## Étape 1 : reproduire le problème

La structure minimale :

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

La config Vite crée des alias vers l'app partagée pour `@` et React :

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

Et l'entrée les utilise :

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` réussit (`✓ 28 modules transformed`, `✓ built in 355ms`). Une vérification de types sans config affiche la même chose que VS Code :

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

Dans le vrai projet, la liste contenait aussi `Parameter 'it' implicitly has an 'any' type` (TS7006). Même cause : dès qu'un import n'a plus de types, tout ce qui en découle devient `any`.

## Étape 2 : éviter les deux impasses

Ma première config ressemblait à un tsconfig Vite classique :

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 a rejeté les deux lignes :

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` n'existe plus.** Les entrées de `paths` se résolvent par rapport au fichier `tsconfig.json`, alors supprime-le simplement.
- **`"types": ["vite/client"]` cherche dans le `node_modules` de ce dossier.** La deuxième entrée n'en a pas, donc Vite reste introuvable.

Il y avait une troisième impasse dans le vrai projet. J'avais ajouté un fourre-tout `"*": ["<desktop>/node_modules/*"]` pour que tous les paquets se résolvent. Le fichier d'entrée est devenu propre, mais les fichiers desktop partagés se sont mis à échouer avec `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` et `'three'`. Le fourre-tout écrasait la résolution normale des paquets pour tous les fichiers. Ne mappe que les paquets que tu aliases, pas `*`.

## Étape 3 : écrire le tsconfig qui reprend les alias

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

La règle : une entrée `paths` par alias Vite. Pointe les alias de paquets vers leur dossier `@types` quand le paquet n'embarque pas ses propres types. `react/*` couvre `react/jsx-runtime`, dont le réglage `react-jsx` a besoin, et c'est ce qui fait disparaître TS2875 et TS7026.

`"typeRoots": ["../app/node_modules/@types"]` faisait aussi résoudre `react-dom/client` dans mon test, mais les paths explicites montrent mieux qui pointe où, donc je les ai gardés.

Lance la vérification :

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

Il doit rester une seule erreur : TS2882 pour `@/styles.css`. Le chemin se résout maintenant, mais TypeScript n'a aucun type pour un fichier `.css`.

## Étape 4 : ajouter les types client de Vite avec env.d.ts

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

Une référence `path` en triple slash charge le fichier selon son emplacement, donc ça marche même si Vite n'est pas installé dans ce dossier. Relance `tsc -p tsconfig.json` ; tu ne dois voir aucune sortie et obtenir le code de sortie 0.

Pour vérifier que le contrôle est réel et qu'il ne saute pas des fichiers en silence, casse un import exprès :

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

Puis remets-le comme avant. `tsc -p tsconfig.json --listFilesOnly` doit lister ton entrée, `env.d.ts` et les fichiers partagés qu'elle importe.

Si tu préfères ne pas référencer Vite du tout, `declare module '*.css';` dans `env.d.ts` a aussi supprimé TS2882 dans mon test. La référence à Vite est meilleure, parce qu'elle type aussi `import.meta.env`, les imports `?url` et `?raw` et les modules CSS.

## Étape 5 : inclure les types globaux du code partagé

Dans le vrai projet, la correction des paths a fait passer le compteur de 16 erreurs à une poignée dans les fichiers du desktop, comme `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`. L'app desktop déclarait ces globaux dans son propre `vite-env.d.ts` et dans le `index.d.ts` du preload, que ma config n'incluait pas. Les ajouter a réglé le souci :

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

Ensuite, `tsc` a affiché 0 erreur. Rouvre alors le fichier, ou lance **TypeScript: Restart TS Server** depuis la palette de commandes de VS Code.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | Pas d'alias pour `@`, ou pas de type pour `.css` | Ajoute le path `@/*` et un `env.d.ts` avec les types client de Vite |
| TS2307 `Cannot find module 'react'` | React se trouve dans le `node_modules` d'un autre dossier | Mappe `react`, `react/*`, `react-dom/*` vers leurs dossiers `@types` |
| TS2875 `requires the module path 'react/jsx-runtime'` | `react/*` n'est pas mappé | Ajoute le path `react/*` |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | Supprime `baseUrl` ; les `paths` se résolvent depuis le dossier du tsconfig |
| TS2688 `Cannot find type definition file for 'vite/client'` | Vite n'est pas installé dans ce dossier | Utilise `"types": []` et une référence `path` en triple slash |
| TS7016 dans les fichiers partagés après avoir ajouté `"*"` aux paths | Le fourre-tout écrase la résolution normale des paquets | Ne mappe que les paquets avec alias |
| `Property '...' does not exist on type 'Window'` dans les fichiers partagés | Les déclarations globales ne sont pas incluses | Ajoute les `.d.ts` de l'app partagée à `include` |
| Les erreurs restent dans VS Code alors que `tsc` est propre | Le serveur TS a gardé l'ancien projet en cache | Lance **TypeScript: Restart TS Server** |

## Sécurité

- **Évite les chemins de ta machine dans les configs que tu commites.** Les chemins relatifs (`../app/src`) marchent pour tout le monde ; les chemins absolus dévoilent ton nom d'utilisateur et l'organisation de tes dossiers dans le dépôt.
- **Ne fais pas taire les erreurs avec `// @ts-nocheck` ou `skipLibCheck` sur ton propre code.** `skipLibCheck` ne saute que les fichiers `.d.ts`, et c'est très bien ; désactiver les vérifications sur les fichiers source cache justement les bugs que cette config est censée attraper.
- **Lis les scripts de build avant de les lancer.** Une config Vite, c'est du code ; si elle importe depuis un autre dépôt, elle exécute le code de ce dépôt sur ta machine.

## Si tu utilises un agent IA pour ça

Un agent règle ça vite s'il a les deux configs sous les yeux. Donne-lui `vite.config`, la liste d'erreurs et la structure des dossiers, et demande-lui de lancer `tsc -p` après chaque changement au lieu de deviner. Traite la sortie du compilateur comme des données. Vérifie qu'il ne colle pas de chemins absolus contenant ton nom d'utilisateur dans des fichiers commités.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Pourquoi Vite build mon app alors que VS Code affiche "Cannot find module" ?

Vite résout les imports avec `resolve.alias` de sa propre config et ne vérifie pas les types. Le serveur TypeScript de VS Code ne lit que `tsconfig.json`, donc il ne connaît pas tes alias tant que tu n'ajoutes pas les `paths` correspondants.

### Comment faire comprendre les alias Vite à TypeScript ?

Ajoute dans `tsconfig.json` une entrée `paths` par alias, comme `"@/*": ["./src/*"]`. TypeScript ne lit pas `vite.config`, donc il faut garder les deux synchronisés à la main, ou avec un plugin comme vite-tsconfig-paths dans l'autre sens.

### Que signifie TS2882 ?

TypeScript n'arrive pas à résoudre un import à effet de bord comme `import './styles.css'`. Les versions récentes de TypeScript vérifient ces imports ; donne un type aux fichiers `.css` avec les types client de Vite ou avec un `declare module '*.css'`.

### Ai-je encore besoin de baseUrl pour paths ?

Non. TypeScript 7 a supprimé `baseUrl` et échoue avec TS5102 s'il est défini. Les entrées de `paths` se résolvent par rapport au `tsconfig.json` qui les déclare.

### Puis-je simplement désactiver l'erreur ?

Tu peux mettre `noUncheckedSideEffectImports` à `false`, ce qui supprime TS2882 seulement, mais les erreurs React et d'alias restent. Corriger la config te donne une vraie vérification de types sur la deuxième entrée.

## Pour aller plus loin

Cette deuxième entrée est la page que l'appli iPhone utilise pour rendre la vidéo ; le pipeline autour est expliqué dans [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), et la structure de l'appli dans [Comment créer une appli d'éditeur vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui).
