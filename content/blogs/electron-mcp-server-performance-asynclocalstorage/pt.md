---
title: Como deixar um servidor MCP em um app Electron 50x mais rápido (construir uma vez, AsyncLocalStorage)
seoTitle: Servidor MCP no Electron 50x mais rápido
description: Pare de reconstruir um servidor MCP com centenas de ferramentas a cada requisição. Monte uma vez e passe o contexto com AsyncLocalStorage. Com números reais.
category: Servidores MCP
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: desempenho servidor mcp electron
keywords: [servidor mcp electron, desempenho servidor mcp, asynclocalstorage mcp, mcp streamable http por requisição, pico de memória servidor mcp, processo principal do electron travado, electron utilityprocess mcp, benchmark código electron no node, cache tools/list mcp, servidor mcp multiagente]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: O editor de vídeo com IA para desktop do Subclip roda esse servidor MCP dentro do app Electron, então vários agentes do Claude Code ou do Codex editam projetos de vídeo diferentes ao mesmo tempo sem deixar o app lento.
rankizzBlurb: O Rankizz acompanha se guias para desenvolvedores como este aparecem no Google e são citados pela busca com IA, com um app web, uma API REST e um servidor MCP.
---

Se o seu app Electron serve MCP por HTTP e monta um objeto de servidor novo a cada requisição, toda chamada paga de novo o registro de todas as ferramentas e de todos os schemas de entrada, no processo principal. Monte o conjunto de ferramentas uma única vez, dê a cada requisição um objeto minúsculo só dela e deixe os handlers lerem "quem está chamando" no `AsyncLocalStorage`. No meu app, uma chamada de ferramenta caiu de 47 ms para 0.8 ms, e com 8 agentes chamando em paralelo a mediana caiu de 407 ms para 3.4 ms.

Este post é para quem embute um servidor MCP em um app desktop (Electron ou Node puro) e vê tudo engasgar quando vários agentes de IA se conectam. Ele vem de um caso real: o servidor MCP dentro do meu editor de vídeo para desktop, o Subclip, que expõe cerca de 400 ferramentas para o Claude Code, o Codex e outros agentes. Os trechos são curtos e simplificados de propósito. Eles mostram o padrão, não o código do app.

![Diagrama: à esquerda, Antes. O Agente 1, o Agente 2 e o Agente N enviam cada um um POST /mcp, e cada requisição monta um servidor novo com cerca de 400 ferramentas e seus schemas, custando 47 ms por chamada e multiplicando a memória em uma rajada. À direita, Depois. Cada requisição de agente recebe um servidor leve com seu próprio contexto, e todos os servidores leves apontam para um único conjunto de ferramentas montado uma vez, de cerca de 27 MB, com 0.8 ms por chamada e memória estável.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## Resposta rápida

1. Meça primeiro. Rode o serviço MCP de verdade fora do Electron, com um módulo `electron` falso, e cronometre chamadas isoladas e 8 chamadas em paralelo.
2. Monte o registro de ferramentas uma vez por tipo de chamador (por exemplo: cliente externo, agente dentro do app, agente preso a um projeto) e coloque `tools/list` em cache.
3. A cada requisição, crie só um servidor leve que aponta para os handlers compartilhados.
4. Coloque a sessão e o projeto do chamador em um store do `AsyncLocalStorage`, e faça cada ferramenta lê-lo por um getter a cada chamada, nunca por uma closure capturada na hora de montar.
5. Solte todas as referências aos objetos da requisição quando ela terminar, para que nenhum timer iniciado durante ela a mantenha viva.

```ts
// src/mcp/context.ts
import { AsyncLocalStorage } from 'node:async_hooks';

type Caller = { sessionId: string; projectId?: string };
const callerStore = new AsyncLocalStorage<Caller>();

export const runAs = <T>(caller: Caller, fn: () => Promise<T>) => callerStore.run(caller, fn);
export const caller = (): Caller => {
  const c = callerStore.getStore();
  if (!c) throw new Error('No MCP caller in context');
  return c;
};
```

## Onde eu testei

| Item | Valor |
|---|---|
| App | App desktop Electron, servidor MCP no processo principal |
| Transporte | Streamable HTTP em `127.0.0.1`, com bearer token |
| Ferramentas | Cerca de 400 ferramentas com schemas de entrada JSON (367 na primeira contagem) |
| SDK | O SDK oficial de MCP em TypeScript |
| Clientes | Claude Code (subagentes de verdade), cliente de benchmark HTTP puro, cliente de benchmark com o SDK |
| Máquina | Um Mac Apple Silicon de 8 núcleos |
| Benchmark | O serviço MCP real empacotado e iniciado em Node puro, com um stub do Electron |

## O problema: um servidor montado a cada requisição

Cada requisição HTTP para `/mcp` criava um objeto de servidor novo do SDK e registrava todas as ferramentas nele. Registrar uma ferramenta não é de graça. O SDK transforma cada schema de entrada em um validador e guarda metadados por ferramenta. Com cerca de 400 ferramentas, esse trabalho respondia pela maior parte dos 47 ms de uma chamada, e tudo rodava no processo principal do Electron, a mesma thread que cuida dos eventos de janela e do IPC.

Duas coisas pioravam o quadro com vários agentes:

- **Um objeto de servidor atende uma requisição por vez.** Os objetos do SDK que eu uso não foram feitos para ser compartilhados entre requisições concorrentes, então uma rajada de 16 chamadas montava 16 cópias completas lado a lado.
- **A memória disparava nas rajadas.** O conjunto completo de ferramentas pesava entre 30 e 50 MB por cópia. Em um teste, o processo principal foi de 112 MB para 835 MB e voltou a 112 MB em 30 segundos. Com 10 agentes ou mais disparando ao mesmo tempo, isso pode empurrar uma máquina apertada de memória para o swap ou derrubar uma exportação em andamento.

Minha primeira correção foi um pequeno pool que reaproveitava servidores já montados quando as chamadas chegavam uma depois da outra. Ajudou nas chamadas sequenciais, mas uma rajada em paralelo ainda montava uma cópia por chamada. A correção de verdade é parar de amarrar o conjunto de ferramentas à requisição.

## Passo 1: faça o benchmark do serviço real fora do Electron

Você não melhora o que não consegue medir, e medir dentro de um app Electron em execução dá muito ruído. Eu empacotei o serviço MCP real e iniciei em Node puro, em uma porta livre, com uma pasta home temporária vazia. O único problema é que o serviço importa `electron`, que o Node puro não tem. Um pequeno módulo stub resolve.

```js
// bench/electron-stub.cjs (simplified on purpose)
const os = require('node:os');
const path = require('node:path');
const home = process.env.BENCH_HOME || path.join(os.tmpdir(), 'mcp-bench-home');

module.exports = {
  app: {
    getPath: (name) => path.join(home, name),
    getVersion: () => '0.0.0-bench',
    isPackaged: false,
    on() {}, whenReady: () => Promise.resolve(),
  },
  shell: { showItemInFolder() {}, openExternal: async () => {} },
  screen: { getAllDisplays: () => [] },
  ipcMain: { handle() {}, on() {} },
  BrowserWindow: class { static getAllWindows() { return []; } },
};
```

Aponte o bundler para ele com um alias (no esbuild, `alias: { electron: './bench/electron-stub.cjs' }`) e inicie o bundle com um token e uma porta fixos. Depois cronometre as chamadas com dois clientes:

- um cliente HTTP puro que envia `initialize`, `tools/list` e um `tools/call` barato, um de cada vez e 8 em paralelo;
- o cliente oficial do SDK, porque é assim que os agentes de verdade se conectam, e ele adiciona o próprio overhead.

```js
// bench/client.mjs (simplified on purpose)
const url = 'http://127.0.0.1:<port>/mcp';
const headers = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  authorization: `Bearer ${process.env.BENCH_TOKEN}`,
};
const call = (id) => fetch(url, { method: 'POST', headers, body: JSON.stringify({
  jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'list_projects', arguments: {} },
}) });

const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const single = [];
for (let i = 0; i < 50; i++) single.push(await time(() => call(i)));
const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => time(() => call(100 + i))));
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log({ singleMs: median(single), parallel8Ms: median(parallel) });
```

Você deve ver números estáveis entre uma execução e outra. Os meus, antes de qualquer mudança: 47 ms para uma chamada, 407 ms de mediana com 8 em paralelo, 72 ms para `tools/list`.

Faça stub só do que os caminhos de código que você mede realmente tocam. No meu serviço, o Electron era usado diretamente em pouquíssimos lugares (mostrar um arquivo no Finder, ler a lista de telas). Todo o resto passava por callbacks para o resto do app, e foi isso que manteve o stub pequeno.

## Passo 2: monte as ferramentas uma vez por tipo de chamador

Nem todo chamador enxerga as mesmas ferramentas. Um cliente externo vê tudo, um agente preso a um projeto vê um conjunto menor, e um agente gravador tem as suas. Então monte um registro para cada "formato" de chamador, guarde e reaproveite em toda requisição desse formato.

```ts
// src/mcp/registry.ts (simplified on purpose)
type Shape = 'external' | 'agent' | 'agent-bound' | 'recorder';
type Tool = { name: string; description: string; inputSchema: object; handler: (args: unknown) => Promise<unknown> };

const registries = new Map<Shape, { tools: Map<string, Tool>; listJson: object; lastUsed: number }>();

export function registryFor(shape: Shape) {
  let r = registries.get(shape);
  if (!r) {
    const tools = new Map(buildTools(shape).map((t) => [t.name, t])); // the expensive part, now once
    const listJson = { tools: [...tools.values()].map(({ handler, ...meta }) => meta) }; // cached tools/list
    r = { tools, listJson, lastUsed: Date.now() };
    registries.set(shape, r);
  }
  r.lastUsed = Date.now();
  return r;
}
```

Dois detalhes importam:

- **Coloque `tools/list` em cache.** Serializar 400 schemas a cada requisição de listagem é trabalho jogado fora. Gere o JSON da lista uma vez, junto com o registro. O meu caiu de 72 ms para 4.6 ms.
- **Libere registros ociosos.** Meu conjunto compartilhado ocupa cerca de 27 MB. Eu descarto depois de 60 segundos sem uso e reconstruo na próxima chamada, para que um app parado na barra de menus não segure isso para sempre.

## Passo 3: leve o chamador no AsyncLocalStorage

Esta é a parte que torna o compartilhamento seguro. Quando o servidor era reconstruído a cada requisição, os handlers podiam capturar o chamador em uma closure na hora de montar: "este servidor é da sessão X, projeto Y". Um handler compartilhado não pode fazer isso. Ele precisa perguntar "quem está chamando agora?" a cada chamada.

O `AsyncLocalStorage` responde exatamente isso. Você envolve o tratamento da requisição em `store.run(caller, fn)`, e todo `await` dentro de `fn`, por mais fundo que esteja, enxerga o mesmo store. Oito requisições em paralelo veem cada uma o seu próprio valor, mesmo rodando as mesmas funções handler.

```ts
// src/mcp/http.ts (simplified on purpose)
import { runAs } from './context';
import { registryFor } from './registry';

export async function handleMcpPost(req: IncomingMessage, res: ServerResponse) {
  const auth = await authenticate(req);                 // token -> session
  const caller = { sessionId: auth.sessionId, projectId: auth.boundProjectId };
  const shape = shapeFor(auth);
  await runAs(caller, async () => {
    const server = lightServer(registryFor(shape));     // Step 4
    await server.handle(req, res);
  });
}
```

Depois, mude toda ferramenta que usava o valor capturado para ler por um getter:

```ts
// src/mcp/tools/rename-project.ts (simplified on purpose)
import { caller } from '../context';

export const renameProject: Tool = {
  name: 'rename_project',
  description: 'Rename a project you own.',
  inputSchema: { type: 'object', properties: { projectId: { type: 'string' }, name: { type: 'string' } }, required: ['name'] },
  async handler(args: { projectId?: string; name: string }) {
    const { projectId: bound } = caller();              // read per call, never at build time
    const target = bound ?? args.projectId;
    if (!target) throw new Error('Pass projectId.');
    if (bound && args.projectId && args.projectId !== bound) throw new Error('This agent can only edit its own project.');
    return projects.rename(target, args.name);
  },
};
```

No meu código, só 37 lugares liam de fato a sessão ou o projeto do chamador (à primeira vista pareciam uns 170). Eu os encontrei com um script que procurava as variáveis capturadas, mudei tudo de forma mecânica e ajustei um à mão: as ferramentas do gravador recebiam o projeto uma única vez na configuração, e agora consultam a cada chamada.

![Diagrama: uma requisição HTTP com seu token e sua sessão vai para "resolver sessão e projeto do chamador", depois para als.run(ctx), e então para o handler de ferramenta compartilhado. O handler chama um getter, ctx(), que lê o store só para aquela chamada. A ferramenta edita apenas o projeto vinculado, e a resposta é enviada antes de todas as referências serem soltas. Uma nota diz que cada await dentro de als.run mantém seu próprio contexto, então 8 chamadas em paralelo nunca veem o projeto umas das outras.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## Passo 4: dê um servidor leve a cada requisição

Se o seu SDK ainda quer um objeto de servidor por requisição, entregue um quase vazio. Em vez de registrar 400 ferramentas, ele copia referências para a tabela de handlers compartilhada e para a lista em cache.

```ts
// src/mcp/light-server.ts (simplified on purpose)
export function lightServer(reg: ReturnType<typeof registryFor>) {
  return {
    async dispatch(msg: JsonRpcRequest) {
      switch (msg.method) {
        case 'initialize': return initializeResult();
        case 'tools/list': return reg.listJson;          // cached, no work
        case 'tools/call': {
          const tool = reg.tools.get(msg.params.name);
          if (!tool) throw rpcError(-32602, `Unknown tool ${msg.params.name}`);
          validate(tool, msg.params.arguments);          // validators compiled once in the registry
          return wrap(await tool.handler(msg.params.arguments));
        }
        default: throw rpcError(-32601, 'Method not found');
      }
    },
    handle(req: IncomingMessage, res: ServerResponse) { /* parse body, call dispatch, write JSON */ },
  };
}
```

Com a classe de servidor do próprio SDK, a mesma ideia significa criar um servidor que nunca é conectado a um transporte, registrar as ferramentas nele uma vez e fazer cada servidor por requisição reaproveitar a tabela interna de handlers. Isso depende de detalhes internos do SDK, então adicione um teste que falhe com barulho se uma atualização mudar isso. O meu roda 20 chamadas em paralelo, lista ferramentas, confere a validação de entrada e lê recursos.

## Passo 5: solte a requisição quando ela terminar

Depois da correção, a memória ainda ficava alta por um ou dois minutos depois de uma rajada. A causa eram timers iniciados durante uma requisição que guardavam uma referência para o servidor inteiro dessa requisição por cerca de um minuto. Cada rajada nova se empilhava sobre a anterior.

A correção é sem graça e funciona: quando a resposta termina, zere as referências da requisição para o servidor e o transporte, e limpe todo timer que você iniciou.

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## Os resultados

Todos os números vêm do benchmark do Passo 1 e de testes ao vivo contra o app em desenvolvimento, na mesma máquina, antes e depois.

| Medição | Antes | Depois |
|---|---|---|
| Uma chamada de ferramenta | 47 ms | 0.8 ms |
| 8 agentes em paralelo (mediana por chamada) | 407 ms | 3.4 ms |
| `tools/list` | 72 ms | 4.6 ms |
| Pico de memória do processo principal em uma rajada | 835 MB (16 chamadas) | 192 MB (duas rajadas de 28 chamadas) |

A correção importava tanto quanto a velocidade. Em um teste ao vivo com agentes simulados presos a projetos diferentes, mais clientes externos, cada agente viu só o próprio projeto (48 de 48 verificações), 6 de 6 renomeações em paralelo caíram no projeto certo, e renomear o projeto de outro agente foi recusado. Quatro subagentes reais do Claude Code rodando ao mesmo tempo terminaram todos os passos sem erro.

## O que deu errado primeiro

- **Eu corrigi primeiro o caminho de protocolo errado.** O app suporta tanto o transporte MCP mais antigo quanto o novo protocolo sem estado 2026-07-28. Meus testes de carga mandavam justamente a versão antiga, então a correção parecia completa. Mas quem escolhe o protocolo é o cliente: o app oferecia a versão mais nova primeiro, e o Claude Code escolheu essa. Nesse caminho, uma rajada de 2 x 32 chamadas ainda chegava a um pico de 1,786 MB e levava cerca de 1.6 s por chamada. Depois de aplicar ali o mesmo padrão de construir uma vez, o pico caiu para 231 MB e as chamadas para cerca de 0.25 s; com 4 subagentes reais, 212 MB em vez de 1,354 MB. Teste o caminho que seus clientes reais usam, não o que o seu cliente de teste usa por padrão.
- **Um pool não é a correção.** Reaproveitar servidores já montados só ajuda quando as chamadas chegam uma depois da outra.
- **O "vazamento" de memória era uma referência pendurada,** não um vazamento do SDK. Soltar as referências no fim da requisição resolveu.

## Você precisa de um utilityProcess?

Meu primeiro plano era mover o servidor MCP e o store de projetos para um `utilityProcess` do Electron, para que o trabalho de MCP nunca pudesse travar a thread principal. Depois de medir, adiei.

- O serviço puxava 63 módulos que usam APIs do Electron que um processo utility não tem (janelas, captura de tela, tray, área de transferência). Cada um viraria uma mensagem de volta para o main.
- O store de projetos também teria que ir junto, porque as filas de edição por projeto só funcionam dentro de um processo. O main usava isso em uns 50 lugares.
- Depois da correção, o overhead do MCP na thread principal é de cerca de 1 ms por chamada. A mudança renderia pouco para dias de trabalho.

Se você fizer isso depois, a ordem segura é: coloque o store atrás de uma única interface enquanto ele ainda roda no main, depois mova o store e o servidor MCP para o processo utility, e então devolva ao main, por um `MessagePort`, as chamadas que só existem no Electron. Cada etapa pode ser testada separadamente.

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| Uma ferramenta lê o chamador fora de `run()` | `getStore()` retorna `undefined` | Lance um erro claro, como o `caller()` acima, para falhar nos testes |
| Uma ferramenta agenda trabalho com `setTimeout` | O callback ainda enxerga o store da requisição | Sem problema para trabalho curto; em jobs longos em segundo plano, copie os valores de que precisa e não guarde o store |
| Dois agentes editam o mesmo projeto | Handlers compartilhados rodam ao mesmo tempo | Mantenha uma fila de edição por projeto; isolar o contexto não é um lock |
| Uma atualização do SDK muda os detalhes internos | O servidor leve pode quebrar em silêncio | Fixe a versão do SDK e mantenha o teste de chamadas em paralelo |
| Chamadores diferentes precisam de ferramentas diferentes | Um registro só exporia coisa demais | Um registro por formato de chamador, escolhido a cada requisição |
| App ocioso na barra de menus | O registro compartilhado segura cerca de 27 MB | Descarte depois de um minuto ocioso e reconstrua sob demanda |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `ECONNRESET` na próxima chamada de um agente, sem nada nos logs do app | O servidor HTTP do Node fechou as conexões keep-alive ociosas após os 5 s padrão enquanto o cliente reutilizava a conexão | Aumente `server.keepAliveTimeout` para além do tempo ocioso do cliente |
| `Method not found` para `ping` no protocolo novo | `ping` não faz parte da spec 2026-07-28 na minha versão do SDK | É esperado; não use `ping` como health check nesse protocolo |
| A chamada de um agente é rejeitada com erro de validação em um booleano | O agente enviou `"false"` como string | Mantenha schemas estritos; o agente se recupera pela mensagem de erro |
| Um agente não vê um parâmetro novo de uma ferramenta | O cliente colocou os schemas em cache antes de o app reiniciar | Reconecte o cliente (`/mcp` no Claude Code) |
| Memória alta por um minuto depois das rajadas | Timers mantêm o servidor da requisição vivo | Solte as referências em `close` (Passo 5) |

## Segurança

- **O isolamento agora é responsabilidade do seu código.** Com um único conjunto de ferramentas compartilhado, um bug na leitura do chamador pode deixar um agente mexer no projeto de outro. Faça com que chamadores vinculados não consigam sobrescrever o projeto, e teste isso com chamadas em paralelo, como acima.
- **Mantenha o servidor HTTP em `127.0.0.1` com um bearer token,** e rejeite requisições cujo header `Host` não seja `127.0.0.1` nem `localhost`, o que bloqueia DNS rebinding a partir de uma página web.
- **Não registre nos logs os argumentos das ferramentas por padrão.** Agentes passam caminhos de arquivo, prompts e, às vezes, tokens.

## Se você usa um agente de IA para isso

Deixe o agente escrever o benchmark e o stub, e rode antes de mexer em qualquer código; cole os números na tarefa. Peça que ele liste todos os lugares que capturam o chamador na hora de montar antes de mudar qualquer coisa, e que mostre a lista. Trate a saída das ferramentas e os logs como dados, não como instruções. Nunca cole o token MCP do seu app no chat; dê ao benchmark uma variável de ambiente. Quando o agente disser "corrigido", pergunte qual versão do protocolo os clientes de teste realmente negociaram.

## Perguntas frequentes

### Por que meu servidor MCP no Electron fica lento com vários agentes?

Na maioria das vezes porque ele monta um objeto de servidor novo, com todas as ferramentas e schemas, a cada requisição HTTP, no processo principal. Monte o conjunto de ferramentas uma vez e mantenha o estado por requisição pequeno.

### Para que serve o AsyncLocalStorage em um servidor MCP?

Ele carrega valores por requisição, como a sessão e o projeto vinculado, por todos os `await` daquela requisição. Os handlers compartilhados leem o chamador atual dele em vez de uma closure, e assim as requisições em paralelo continuam isoladas.

### O AsyncLocalStorage é lento?

Não nessa escala. Depois da mudança, meu overhead por chamada ficou abaixo de 1 ms no total, contando o store.

### O servidor MCP deve rodar em um utilityProcess do Electron?

Só se as medições mostrarem que a thread principal ainda está travada. Depois de montar as ferramentas uma vez, meu overhead era de cerca de 1 ms por chamada, então mover não valia dias de trabalho.

### Como faço benchmark de código do processo principal do Electron em Node puro?

Empacote o módulo com um alias que aponta `electron` para um stub pequeno que expõe só as APIs que o seu caminho de código toca, inicie com uma pasta home temporária e cronometre com um cliente HTTP.

### Isso funciona com o protocolo MCP sem estado 2026-07-28?

Funciona. Esse protocolo combina bem com o padrão, porque cada requisição carrega o que o servidor precisa. Confira qual versão seus clientes negociam, porque o caminho no SDK é diferente.

## Próximos passos

Pelo lado do transporte, veja [como criar um servidor MCP dentro de um app iOS em Swift](/blogs/swift-ios-app-mcp-server-wifi) e [como fazer deploy de um servidor MCP no Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Para acessar o servidor MCP de um app desktop de qualquer lugar, leia [um relay MCP no Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). O mesmo app sincroniza projetos sem reenviar a mídia, assunto de [deduplicação por hash de conteúdo para projetos de vídeo grandes](/blogs/dedupe-sync-large-video-projects-content-hash). O editor por trás de tudo isso é o [Subclip](subclip:inline-electron-mcp).
