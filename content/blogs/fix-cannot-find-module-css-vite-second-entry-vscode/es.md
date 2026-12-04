---
title: Cómo arreglar "Cannot Find Module '@/styles.css'" en una segunda entrada de Vite en VS Code
seoTitle: Arreglar "Cannot Find Module '@/styles.css'" en Vite
description: Arregla TS2882 y TS2307 en VS Code con una segunda entrada de Vite que compila bien: un tsconfig con paths que replique tus alias y un env.d.ts de Vite.
category: Herramientas para desarrolladores
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, alias de vite en tsconfig paths, vscode no encuentra módulo alias vite, segunda entrada vite tsconfig, tipos de vite client env.d.ts, ts5102 baseurl eliminado, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: La app de iPhone de Subclip incluye una segunda entrada de Vite creada con el código del editor de escritorio, y de ahí salió este arreglo de TypeScript.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las citan los buscadores con IA guías para desarrolladores como esta, con app web, API REST y MCP.
---

Si VS Code te muestra `Cannot find module or type declarations for side-effect import of '@/styles.css'` (TS2882) y `Cannot find module 'react'` (TS2307) en un archivo que Vite compila sin quejarse, es que el editor no tiene configuración de TypeScript para ese archivo. Vite lee sus alias de `vite.config`. El servidor de TypeScript de VS Code nunca lo hace. Añade un `tsconfig.json` junto a la segunda entrada, con `paths` que reflejen los alias de Vite, y un `env.d.ts` que cargue los tipos de cliente de Vite. Los errores desaparecen.

Me pasó en el proyecto del iPhone de AI Video Editor: una segunda entrada de Vite, `entry.tsx`, generaba la página de vista previa del iPhone a partir del código fuente de otro repositorio. La compilación siempre funcionó. El editor mostraba 16 errores. En esta guía lo reproduzco en un proyecto mínimo, te cuento los dos callejones sin salida en los que caí y te dejo la configuración que lo arregló.

## Respuesta rápida

1. Crea `tsconfig.json` en la carpeta de la segunda entrada.
2. En `compilerOptions.paths`, añade una entrada por cada `resolve.alias` de tu config de Vite (`@/*`, y `react`, `react/*`, `react-dom/*` si apuntan al `node_modules` de otra carpeta).
3. No uses `baseUrl` (TypeScript 7 lo eliminó) ni `"types": ["vite/client"]` si Vite no está instalado en esa carpeta.
4. Añade `web/env.d.ts` con `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`.
5. Incluye los `.d.ts` globales del código compartido, ejecuta `tsc -p tsconfig.json` y reinicia el servidor de TypeScript en VS Code.

## Por qué compila, pero el editor no

![Diagrama: preview/web/entry.tsx importa '@/styles.css' y '@/components/Title'. Vite lee vite.config.mjs, donde resolve.alias asigna @ a ../app/src y react a ../app/node_modules/react, así que vite build funciona. El servidor de TypeScript de VS Code solo busca el tsconfig.json más cercano y nunca lee vite.config, por eso muestra TS2882, TS2307 y TS2875. La solución es un tsconfig.json con paths que reflejen cada alias, un env.d.ts que referencie vite/client.d.ts y los .d.ts globales de la app compartida en include.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

Vite y TypeScript resuelven los imports por separado:

- **Vite** resuelve `@/styles.css` con `resolve.alias` de `vite.config` y empaqueta el CSS. Quita los tipos sin comprobarlos, así que un tipo que falta nunca detiene la compilación.
- **El servidor de TypeScript** de VS Code busca el `tsconfig.json` más cercano por encima del archivo. Si no hay ninguno, usa la configuración por defecto: sin alias `@`, sin tipos de `react` de una carpeta vecina y sin saber qué es un import de `.css`.

Una segunda entrada lo sufre más que la app principal, porque suele quedar fuera del `tsconfig.json` de la app principal, a menudo en una carpeta sin `node_modules` propio.

## Entorno

| Elemento | Valor |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| Editor | VS Code (usa el servidor de TypeScript del workspace) |
| Estructura | `app/` contiene el código compartido y `node_modules`; `preview/` contiene la segunda entrada y su `vite.config.mjs`, sin `node_modules` |

## Paso 1: reproduce el error

La estructura mínima:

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

La config de Vite asigna `@` y React a la app compartida:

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

Y la entrada los usa:

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

`vite build` funciona (`✓ 28 modules transformed`, `✓ built in 355ms`). Una comprobación de tipos sin config muestra lo mismo que VS Code:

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

En el proyecto real la lista también incluía `Parameter 'it' implicitly has an 'any' type` (TS7006). Venían de la misma causa: cuando un import se queda sin tipos, todo lo que depende de él pasa a ser `any`.

## Paso 2: evita los dos callejones sin salida

Mi primera config parecía un tsconfig normal de Vite:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

TypeScript 7 rechazó las dos líneas:

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **`baseUrl` ya no existe.** Las entradas de `paths` se resuelven relativas al archivo `tsconfig.json`, así que bórralo sin más.
- **`"types": ["vite/client"]` busca en el `node_modules` de esta carpeta.** La segunda entrada no tiene ninguno, así que no encuentra Vite.

En el proyecto real hubo un tercer callejón sin salida. Añadí un comodín `"*": ["<desktop>/node_modules/*"]` para que todos los paquetes se resolvieran. El archivo de entrada quedó limpio, pero los archivos compartidos del escritorio empezaron a fallar con `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` y `'three'`. El comodín pisaba la búsqueda normal de paquetes en todos los archivos. Mapea solo los paquetes que tienen alias, no `*`.

## Paso 3: escribe el tsconfig que refleje los alias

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

La regla: una entrada en `paths` por cada alias de Vite. Apunta los alias de paquetes a su carpeta `@types` cuando el paquete no trae tipos propios. `react/*` cubre `react/jsx-runtime`, que necesita la opción `react-jsx`, y eso es lo que quita TS2875 y TS7026.

`"typeRoots": ["../app/node_modules/@types"]` también hizo que `react-dom/client` se resolviera en mi prueba, pero los paths explícitos dejan más claro qué apunta adónde, así que me quedé con ellos.

Ejecuta la comprobación:

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

Te debería quedar un solo error: TS2882 por `@/styles.css`. La ruta ya se resuelve, pero TypeScript no tiene un tipo para un archivo `.css`.

## Paso 4: añade los tipos de cliente de Vite con env.d.ts

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

Una referencia `path` con triple barra carga el archivo por su ubicación, así que funciona aunque Vite no esté instalado en esta carpeta. Vuelve a ejecutar `tsc -p tsconfig.json`; no debería mostrar nada y terminar con código de salida 0.

Para asegurarte de que la comprobación es real y no se salta archivos en silencio, rompe un import a propósito:

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

Luego déjalo como estaba. `tsc -p tsconfig.json --listFilesOnly` debería listar tu entrada, `env.d.ts` y los archivos compartidos que importa.

Si prefieres no referenciar Vite en absoluto, `declare module '*.css';` en `env.d.ts` también eliminó TS2882 en mi prueba. La referencia a Vite es mejor porque además tipa `import.meta.env`, los imports con `?url` y `?raw` y los módulos CSS.

## Paso 5: incluye los tipos globales del código compartido

En el proyecto real, los paths bajaron los errores de 16 a un puñado dentro de los archivos del propio escritorio, como `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`. La app de escritorio declaraba esos globales en su propio `vite-env.d.ts` y en el `index.d.ts` del preload, que mi config no incluía. Al añadirlos se arregló:

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

Después de eso, `tsc` informó 0 errores. Luego vuelve a abrir el archivo o ejecuta **TypeScript: Restart TS Server** desde la paleta de comandos de VS Code.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | No hay alias para `@`, o no hay tipo para `.css` | Añade el path `@/*` y un `env.d.ts` con los tipos de cliente de Vite |
| TS2307 `Cannot find module 'react'` | React está en el `node_modules` de otra carpeta | Mapea `react`, `react/*`, `react-dom/*` a sus carpetas `@types` |
| TS2875 `requires the module path 'react/jsx-runtime'` | `react/*` no está mapeado | Añade el path `react/*` |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | Borra `baseUrl`; los `paths` se resuelven desde la carpeta del tsconfig |
| TS2688 `Cannot find type definition file for 'vite/client'` | Vite no está instalado en esta carpeta | Usa `"types": []` y una referencia `path` con triple barra |
| TS7016 en archivos compartidos tras añadir `"*"` a paths | El comodín pisa la búsqueda normal de paquetes | Mapea solo los paquetes con alias |
| `Property '...' does not exist on type 'Window'` en archivos compartidos | No se incluyeron las declaraciones globales | Añade los `.d.ts` de la app compartida a `include` |
| Los errores siguen en VS Code aunque `tsc` esté limpio | El servidor de TS cacheó el proyecto anterior | Ejecuta **TypeScript: Restart TS Server** |

## Seguridad

- **Evita rutas de tu máquina en configs que subes al repo.** Las rutas relativas (`../app/src`) sirven para todo el mundo; las absolutas filtran tu nombre de usuario y la estructura de tus carpetas.
- **No silencies errores con `// @ts-nocheck` ni `skipLibCheck` en tu propio código.** `skipLibCheck` solo salta los archivos `.d.ts`, y eso está bien; desactivar las comprobaciones en el código fuente esconde justo los bugs que esta configuración quiere cazar.
- **Lee los scripts de compilación antes de ejecutarlos.** Una config de Vite es código; si importa de otro repositorio, ejecuta el código de ese repositorio en tu máquina.

## Si usas un agente de IA para esto

Un agente lo arregla rápido si ve las dos configs. Dale `vite.config`, la lista de errores y la estructura de carpetas, y pídele que ejecute `tsc -p` después de cada cambio en vez de adivinar. Trata la salida del compilador como datos. Comprueba que no pegue rutas absolutas con tu nombre de usuario en archivos que vas a subir.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Por qué Vite compila mi app si VS Code muestra "Cannot find module"?

Vite resuelve los imports con `resolve.alias` de su propia config y no comprueba tipos. El servidor de TypeScript de VS Code solo lee `tsconfig.json`, así que no conoce tus alias hasta que añades los `paths` equivalentes.

### ¿Cómo hago que TypeScript entienda los alias de Vite?

Añade en `tsconfig.json` una entrada de `paths` por cada alias, como `"@/*": ["./src/*"]`. TypeScript no lee `vite.config`, así que hay que mantener ambos sincronizados a mano, o con un plugin como vite-tsconfig-paths en el sentido contrario.

### ¿Qué significa TS2882?

Significa que TypeScript no puede resolver un import con efectos secundarios como `import './styles.css'`. Las versiones nuevas de TypeScript comprueban estos imports; dale un tipo a los archivos `.css` con los tipos de cliente de Vite o con un `declare module '*.css'`.

### ¿Sigo necesitando baseUrl para paths?

No. TypeScript 7 eliminó `baseUrl` y falla con TS5102 si lo defines. Las entradas de `paths` se resuelven relativas al `tsconfig.json` que las declara.

### ¿Puedo simplemente desactivar el error?

Podrías poner `noUncheckedSideEffectImports` en `false`, lo que quita solo TS2882, pero los errores de React y de alias siguen ahí. Arreglar la config te da una comprobación de tipos real en la segunda entrada.

## Siguientes pasos

Esta segunda entrada es la página que la app de iPhone usa para renderizar vídeo; el pipeline que la rodea está en [Cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) y la estructura de la app en [Cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui).
