---
title: Como corrigir "Cannot Find Module '@/styles.css'" em uma segunda entrada do Vite no VS Code
seoTitle: Corrigir "Cannot Find Module '@/styles.css'" no Vite
description: Corrija TS2882 e TS2307 no VS Code em uma segunda entrada do Vite que compila bem: um tsconfig com paths iguais aos seus aliases do Vite e um env.d.ts.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-01T02:10:58+05:30
updatedAt: 2026-12-01T02:10:58+05:30
order: 119
readTime: 8 min
primaryKeyword: cannot find module or type declarations for side-effect import
keywords: [cannot find module styles.css typescript, ts2882 side-effect import, alias vite tsconfig paths, vscode cannot find module alias vite, segunda entrada vite tsconfig, tipos vite client env.d.ts, ts5102 baseurl removido, ts2307 cannot find module react]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, macos-terminal-commands-for-developers]
subclipBlurb: O app de iPhone do Subclip embute uma segunda entrada do Vite montada com o código do editor desktop, e foi daí que saiu esta correção de TypeScript.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados em buscas com IA, com app web, API REST e MCP.
---

Se o VS Code mostra `Cannot find module or type declarations for side-effect import of '@/styles.css'` (TS2882) e `Cannot find module 'react'` (TS2307) em um arquivo que o Vite compila sem reclamar, o editor não tem configuração de TypeScript para aquele arquivo. O Vite lê os aliases do `vite.config`. O servidor de TypeScript do VS Code nunca lê. Adicione um `tsconfig.json` ao lado da segunda entrada, com `paths` que espelhem os aliases do Vite, e um `env.d.ts` que carregue os tipos de cliente do Vite, e os erros somem.

Isso aconteceu no projeto de iPhone do AI Video Editor: uma segunda entrada do Vite, `entry.tsx`, montava a página de prévia do iPhone a partir do código-fonte de outro repositório. O build sempre funcionou. O editor mostrava 16 erros. Neste guia eu reproduzo o problema em um projeto mínimo, mostro os dois becos sem saída em que caí e entrego a config que resolveu.

## Resposta rápida

1. Crie `tsconfig.json` na pasta da segunda entrada.
2. Em `compilerOptions.paths`, adicione uma entrada para cada `resolve.alias` da sua config do Vite (`@/*`, e `react`, `react/*`, `react-dom/*` se apontarem para o `node_modules` de outra pasta).
3. Não use `baseUrl` (o TypeScript 7 removeu) nem `"types": ["vite/client"]` se o Vite não estiver instalado naquela pasta.
4. Adicione `web/env.d.ts` com `/// <reference path="<path-to>/node_modules/vite/client.d.ts" />`.
5. Inclua os `.d.ts` globais do código compartilhado, rode `tsc -p tsconfig.json` e reinicie o servidor de TypeScript no VS Code.

## Por que o build funciona, mas o editor não

![Diagrama: preview/web/entry.tsx importa '@/styles.css' e '@/components/Title'. O Vite lê o vite.config.mjs, onde resolve.alias mapeia @ para ../app/src e react para ../app/node_modules/react, então o vite build funciona. O servidor de TypeScript do VS Code só procura o tsconfig.json mais próximo e nunca lê o vite.config, por isso mostra TS2882, TS2307 e TS2875. A solução é um tsconfig.json com paths que espelhem cada alias, um env.d.ts que referencie vite/client.d.ts e os .d.ts globais do app compartilhado em include.](https://cdn.prosamik.com/blogs/fix-cannot-find-module-css-vite-second-entry-vscode/second-entry-config-20261201.webp)

O Vite e o TypeScript resolvem os imports separadamente:

- **O Vite** resolve `@/styles.css` pelo `resolve.alias` do `vite.config` e empacota o CSS. Ele remove os tipos sem checá-los, então um tipo ausente nunca interrompe o build.
- **O servidor de TypeScript** do VS Code procura o `tsconfig.json` mais próximo acima do arquivo. Sem nenhum, usa as configurações padrão: sem alias `@`, sem tipos de `react` de uma pasta vizinha e sem saber o que é um import de `.css`.

Uma segunda entrada sofre mais com isso do que o app principal, porque costuma ficar fora do `tsconfig.json` do app principal, muitas vezes em uma pasta sem `node_modules` próprio.

## Ambiente

| Item | Valor |
| --- | --- |
| TypeScript | 7.0.2 |
| Vite | 7.3.6 |
| Node | 26 |
| Editor | VS Code (usa o servidor de TypeScript do workspace) |
| Estrutura | `app/` guarda o código compartilhado e o `node_modules`; `preview/` guarda a segunda entrada e o `vite.config.mjs`, sem `node_modules` |

## Passo 1: reproduza o erro

A estrutura mínima:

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

A config do Vite cria aliases para `@` e React apontando para o app compartilhado:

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

E a entrada usa esses aliases:

```tsx
import '@/styles.css';
import { createRoot } from 'react-dom/client';
import { Title } from '@/components/Title';
```

O `vite build` funciona (`✓ 28 modules transformed`, `✓ built in 355ms`). Uma checagem de tipos sem config mostra o mesmo que o VS Code:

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

No projeto real a lista também tinha `Parameter 'it' implicitly has an 'any' type` (TS7006). Vinham da mesma causa: quando um import fica sem tipos, tudo que depende dele vira `any`.

## Passo 2: fuja dos dois becos sem saída

Minha primeira config parecia um tsconfig normal de Vite:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "types": ["vite/client"],
    "paths": { "@/*": ["../app/src/*"] }
  }
}
```

O TypeScript 7 rejeitou as duas linhas:

```text
error TS2688: Cannot find type definition file for 'vite/client'.
tsconfig.json(10,5): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
```

- **O `baseUrl` não existe mais.** As entradas de `paths` são resolvidas a partir do arquivo `tsconfig.json`, então é só apagar.
- **`"types": ["vite/client"]` procura no `node_modules` desta pasta.** A segunda entrada não tem nenhum, então não acha o Vite.

No projeto real teve um terceiro beco sem saída. Adicionei um curinga `"*": ["<desktop>/node_modules/*"]` para todo pacote ser resolvido. O arquivo de entrada ficou limpo, mas os arquivos compartilhados do desktop passaram a falhar com `TS7016: Could not find a declaration file for module '@remotion/transitions/fade'` e `'three'`. O curinga sobrescrevia a busca normal de pacotes em todos os arquivos. Mapeie só os pacotes com alias, não `*`.

## Passo 3: escreva o tsconfig que espelha os aliases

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

A regra: uma entrada em `paths` para cada alias do Vite. Aponte os aliases de pacotes para a pasta `@types` deles quando o pacote não traz tipos próprios. O `react/*` cobre `react/jsx-runtime`, que a opção `react-jsx` exige, e é isso que elimina TS2875 e TS7026.

`"typeRoots": ["../app/node_modules/@types"]` também fez o `react-dom/client` resolver no meu teste, mas os paths explícitos deixam mais claro o que aponta para onde, então fiquei com eles.

Rode a checagem:

```bash
../app/node_modules/.bin/tsc -p tsconfig.json
```

Deve sobrar um erro só: TS2882 por causa de `@/styles.css`. O caminho já resolve, mas o TypeScript não tem um tipo para um arquivo `.css`.

## Passo 4: adicione os tipos de cliente do Vite com env.d.ts

```ts
// web/env.d.ts: Vite's client types (CSS imports, import.meta.env). The build doesn't need this.
/// <reference path="../../app/node_modules/vite/client.d.ts" />
```

Uma referência `path` com barra tripla carrega o arquivo pela localização, então funciona mesmo que o Vite não esteja instalado nesta pasta. Rode `tsc -p tsconfig.json` de novo; não deve aparecer nada e o código de saída deve ser 0.

Para ter certeza de que a checagem é real e não está pulando arquivos em silêncio, quebre um import de propósito:

```text
web/entry.tsx(3,23): error TS2307: Cannot find module '@/components/Titel' or its corresponding type declarations.
```

Depois volte ao original. O `tsc -p tsconfig.json --listFilesOnly` deve listar sua entrada, o `env.d.ts` e os arquivos compartilhados que ela importa.

Se você prefere não referenciar o Vite, `declare module '*.css';` no `env.d.ts` também eliminou o TS2882 no meu teste. A referência ao Vite é melhor porque também tipa `import.meta.env`, imports com `?url` e `?raw` e módulos CSS.

## Passo 5: inclua os tipos globais do código compartilhado

No projeto real, os paths reduziram os erros de 16 para um punhado dentro dos arquivos do próprio desktop, como `Property 'showDirectoryPicker' does not exist on type 'Window & typeof globalThis'`. O app desktop declarava esses globais no seu próprio `vite-env.d.ts` e no `index.d.ts` do preload, que a minha config não incluía. Adicioná-los resolveu:

```json
"include": [
  "web/**/*.ts",
  "web/**/*.tsx",
  "<shared-app>/src/preload/index.d.ts",
  "<shared-app>/src/renderer/src/vite-env.d.ts"
]
```

Depois disso, o `tsc` reportou 0 erros. Em seguida, reabra o arquivo ou rode **TypeScript: Restart TS Server** na paleta de comandos do VS Code.

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| TS2882 `Cannot find module or type declarations for side-effect import of '@/styles.css'` | Sem alias para `@`, ou sem tipo para `.css` | Adicione o path `@/*` e um `env.d.ts` com os tipos de cliente do Vite |
| TS2307 `Cannot find module 'react'` | O React está no `node_modules` de outra pasta | Mapeie `react`, `react/*`, `react-dom/*` para as pastas `@types` deles |
| TS2875 `requires the module path 'react/jsx-runtime'` | `react/*` não está mapeado | Adicione o path `react/*` |
| TS5102 `Option 'baseUrl' has been removed` | TypeScript 7 | Apague o `baseUrl`; os `paths` resolvem a partir da pasta do tsconfig |
| TS2688 `Cannot find type definition file for 'vite/client'` | O Vite não está instalado nesta pasta | Use `"types": []` e uma referência `path` com barra tripla |
| TS7016 nos arquivos compartilhados depois de adicionar `"*"` aos paths | O curinga sobrescreve a busca normal de pacotes | Mapeie só os pacotes com alias |
| `Property '...' does not exist on type 'Window'` nos arquivos compartilhados | As declarações globais não estão incluídas | Adicione os `.d.ts` do app compartilhado ao `include` |
| Os erros continuam no VS Code com o `tsc` limpo | O servidor de TS guardou o projeto antigo em cache | Rode **TypeScript: Restart TS Server** |

## Segurança

- **Evite caminhos da sua máquina em configs que vão para o repositório.** Caminhos relativos (`../app/src`) funcionam para todo mundo; caminhos absolutos expõem seu nome de usuário e a estrutura das suas pastas no repo.
- **Não silencie erros com `// @ts-nocheck` nem `skipLibCheck` no seu próprio código.** O `skipLibCheck` só pula arquivos `.d.ts`, o que não tem problema; desligar as checagens nos arquivos-fonte esconde justamente os bugs que essa configuração quer pegar.
- **Leia os scripts de build antes de rodar.** Uma config do Vite é código; se ela importa de outro repositório, executa o código desse repositório na sua máquina.

## Se você usa um agente de IA para isso

Um agente resolve isso rápido se tiver as duas configs à vista. Passe o `vite.config`, a lista de erros e a estrutura de pastas, e peça para ele rodar `tsc -p` a cada mudança em vez de chutar. Trate a saída do compilador como dados. Confira se ele não cola caminhos absolutos com seu nome de usuário em arquivos que vão para o repositório.

```text
VS Code shows TypeScript errors in <entry-file> but `vite build` works.
1. Read vite.config and list every resolve.alias.
2. Create a tsconfig.json next to the entry with one "paths" entry per alias. No baseUrl, no "*" catch-all.
3. Add an env.d.ts with a triple-slash path reference to vite/client.d.ts.
4. Run tsc -p tsconfig.json and fix what remains, including global .d.ts files from the shared code.
5. Break one import on purpose to prove the check runs, then restore it.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Por que o Vite compila meu app se o VS Code mostra "Cannot find module"?

O Vite resolve os imports com o `resolve.alias` da própria config e não checa tipos. O servidor de TypeScript do VS Code só lê o `tsconfig.json`, então não conhece seus aliases até você adicionar os `paths` equivalentes.

### Como faço o TypeScript entender os aliases do Vite?

Adicione no `tsconfig.json` uma entrada de `paths` para cada alias, como `"@/*": ["./src/*"]`. O TypeScript não lê o `vite.config`, então os dois precisam ser mantidos em sincronia à mão, ou com um plugin como o vite-tsconfig-paths no sentido contrário.

### O que significa TS2882?

Significa que o TypeScript não consegue resolver um import com efeito colateral, como `import './styles.css'`. Versões novas do TypeScript checam esses imports; dê um tipo aos arquivos `.css` com os tipos de cliente do Vite ou com um `declare module '*.css'`.

### Ainda preciso do baseUrl para usar paths?

Não. O TypeScript 7 removeu o `baseUrl` e falha com TS5102 se ele estiver definido. As entradas de `paths` são resolvidas a partir do `tsconfig.json` que as declara.

### Posso simplesmente desligar o erro?

Você poderia definir `noUncheckedSideEffectImports` como `false`, o que elimina só o TS2882, mas os erros de React e de alias continuam. Corrigir a config te dá checagem de tipos de verdade na segunda entrada.

## Próximos passos

Essa segunda entrada é a página que o app de iPhone usa para renderizar vídeo; o pipeline em volta dela está em [Como renderizar vídeo de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), e a estrutura do app em [Como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui).
