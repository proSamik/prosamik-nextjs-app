---
title: Como fazer deploy do seu próprio servidor MCP em um app Next.js no Coolify
seoTitle: Como fazer deploy de um servidor MCP no Next.js
description: Adicione um endpoint MCP stateless protegido por OAuth a um route handler do Next.js, faça deploy no Coolify, teste com curl e conecte o Claude Code ou o Codex.
category: Deploy
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: deploy de servidor mcp
keywords: [servidor mcp nextjs, servidor mcp remoto, streamable http mcp, mcp oauth, servidor mcp coolify, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: O Subclip grava e edita demos de produto, ótimo para mostrar em um clipe curto um agente chamando a sua nova ferramenta MCP.
rankizzBlurb: O Rankizz é um espaço de trabalho de SEO e busca com IA, com API REST e servidor MCP próprios, um exemplo real de produto que expõe ferramentas para agentes.
---

Dá para rodar um servidor MCP remoto dentro de um app Next.js que você já tem: um único route handler, stateless, só POST, com OAuth na frente. Eu uso isso em um site pequeno com Next.js 16 hospedado no Coolify. Neste post eu mostro o formato da rota, as verificações ao redor, como fazer o deploy e como testar com `curl` antes de adicionar ao Claude Code ou ao Codex.

Você precisa de um app Next.js, um banco Postgres, um provedor OAuth que você controle (eu uso os plugins de OAuth provider e de MCP do Better Auth) e um servidor Coolify com domínio. Meus posts anteriores sobre MCP ([macOS](/blogs/macos-mcp-server-computer-use), [Windows](/blogs/windows-mcp-server-for-mac-utm-vm), [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)) rodam servidores MCP localmente. Este aqui é o outro tipo: um endpoint HTTPS público.

![Diagrama: o Claude Code ou o Codex envia um POST com tools/list por HTTPS ao proxy do Coolify (Traefik), que repassa ao route handler sem estado POST /api/mcp. Em seguida a requisição passa por três checagens em ordem: Origin igual a MY_PUBLIC_APP_URL, senão 403 Forbidden; o rate limit com janelas guardadas no Postgres, senão 429; e um bearer token válido, senão 401 com WWW-Authenticate. Só então o createMcpHandler executa a ferramenta. Notas ao lado: o discovery de OAuth em /.well-known/* passa pelo proxy e nunca é reescrito, um 401 inicia o login OAuth (/mcp no Claude Code) e o healthcheck usa GET /api/health retornando 200, não /api/mcp.](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## Resposta rápida

1. Crie `app/api/mcp/route.ts` com `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` e só um export `POST`.
2. Exija um bearer token. Devolva `401` com `WWW-Authenticate` quando ele faltar.
3. Confira o `Origin` contra a URL pública que você configurou, nunca contra `Host` nem `X-Forwarded-*`.
4. Sirva a descoberta do OAuth em `/.well-known/` e garanta que o proxy não mexa nela.
5. Faça deploy no Coolify com os segredos como variáveis de runtime e teste:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Esperado: `HTTP/2 401` e um header `www-authenticate: Bearer ...`. Isso prova que o roteamento, o proxy e a autenticação estão vivos.

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16, App Router |
| Node.js | 22 ou mais novo |
| SDK do MCP | SDK oficial em TypeScript (`@modelcontextprotocol/server`, linha v2) |
| Autenticação | OAuth com bearer tokens, descoberta em `/.well-known/` |
| Banco de dados | Postgres, um recurso separado no Coolify |
| Host | Coolify com Traefik, build pack Railpack ou Dockerfile |
| Placeholders | `app.example.com`, `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL` |

## 1. A rota

Meu endpoint é um route handler em `POST /api/mcp`. Ele é stateless, então não há um armazenamento de sessões para compartilhar entre instâncias. Só o `POST` está montado, o que significa que um `GET` simples devolve 405 do Next.js.

O SDK agora é dividido em pacotes. No momento em que escrevo, o repositório do SDK lista `@modelcontextprotocol/server` para servidores, e a documentação mostra um helper de handler web-standard chamado `createMcpHandler`, que recebe uma factory que devolve um `McpServer` novo a cada requisição. Verifiquei esses nomes na documentação do SDK. Não verifiquei todas as opções desse helper, e a documentação v2 do SDK pode mudar, então confira a [documentação de serving do SDK](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html) para a versão que você instalar. Se você está no pacote antigo `@modelcontextprotocol/sdk`, a configuração do transporte é diferente.

Aqui está o esqueleto. As chamadas ao SDK são como na documentação. O código em volta é meu, e as partes marcadas com TODO dependem da sua biblioteca de autenticação.

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

O ponto a confirmar é o `handler(request)`: a documentação que li mostra o handler como export default para runtimes web-standard, e os route handlers do Next.js também recebem um `Request` e devolvem um `Response`, mas não rodei esse esqueleto exato de ponta a ponta para este post. Teste com as chamadas `curl` abaixo.

Os códigos de status que eu devolvo, todos com `Cache-Control: private, no-store` e `Vary: Authorization, Origin`:

| Status | Quando |
| --- | --- |
| `401` | Token ausente ou inválido, com `WWW-Authenticate: Bearer error="invalid_token"` |
| `403` | O header `Origin` não é permitido |
| `429` | Limite de requisições atingido |
| `503` | Falta uma configuração obrigatória, com um corpo genérico |

Os corpos de erro ficam genéricos. Nunca coloque stack traces, nomes de tabelas ou nomes de variáveis de ambiente neles.

## 2. A verificação de origem

Um endpoint MCP sobre HTTP deve validar o `Origin`, porque senão uma página web aberta no navegador da vítima poderia chamá-lo. Atrás de um proxy, a armadilha é sutil. Dentro do container, `Host` e `X-Forwarded-*` descrevem o salto do proxy, e o cliente muitas vezes também consegue definir esses valores. Se você monta a origem permitida a partir desses headers, um atacante pode ampliar o que você aceita.

Por isso eu comparo com uma única URL pública configurada. Se ela não estiver configurada, caio em uma verificação estrita de mesma origem.

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

Duas decisões de julgamento aqui. Primeira: requisições sem `Origin` passam, porque clientes de linha de comando não enviam esse header. O que protege essas requisições é o bearer token. Segunda: meu código real faz uma verificação explícita de mesma origem quando não há URL pública definida. A versão acima é mais estrita e simplesmente recusa. Escolha a que fizer sentido para você, mas nunca leia a origem permitida dos headers da requisição.

Essa mesma URL configurada tem que ser a que a sua biblioteca de autenticação usa como base URL. Se as duas forem diferentes, os tokens emitidos para um issuer falham na validação contra o outro.

## 3. Rate limits no Postgres

Contadores em memória quebram assim que você tem duas instâncias ou faz um novo deploy. Eu guardo contadores de janela fixa no Postgres, assim todas as instâncias enxergam os mesmos números. As janelas expiradas são limpas de forma oportunista com `FOR UPDATE SKIP LOCKED`, então a limpeza nunca trava uma requisição. O tráfego não autenticado tem limites mais rígidos que o autenticado, porque é o mais barato de abusar.

O formato da tabela é simples: uma chave (token ou bucket de IP), o início da janela e uma contagem. Incremente em um único statement, compare com o limite e devolva `429` quando passar. Faça essa checagem antes da verificação do token no tráfego anônimo, para que uma enxurrada de tokens ruins nunca chegue ao seu código de autenticação.

## 4. Descoberta do OAuth em `/.well-known`

Os clientes MCP descobrem como fazer login buscando metadados em `/.well-known/...` no seu host. No meu app, uma rota catch-all em `/.well-known/` encaminha para o handler de autenticação, e ele valida os caminhos exatos de issuer e de recurso que espera.

No Coolify o proxy é o Traefik. Nada na frente do app pode interceptar ou reescrever `/.well-known/*`. Se você tem uma regra de redirect, uma resposta estática catch-all ou um middleware que pega caminhos amplos, exclua esse prefixo. Em um arquivo `proxy`/middleware do Next.js, garanta também que o matcher não o capture.

Confira de fora:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

Você deve receber JSON, não HTML. O caminho exato que o seu servidor publica depende da sua biblioteca de autenticação e da revisão da especificação do MCP, então confirme na documentação do seu provedor.

## 5. Registro dinâmico de clientes nativos

O Claude Code e o Codex se registram sozinhos com registro dinâmico de clientes e usam redirect URIs de loopback como `http://127.0.0.1:<port>/callback`. Algumas bibliotecas de OAuth rejeitam o registro quando o tipo de aplicação não é óbvio. Adicionei uma lógica que infere um tipo de aplicação nativa quando as redirect URIs são de loopback, para o registro funcionar, junto com testes unitários. Se o registro falhar para um cliente de CLI com um erro do tipo invalid-request, olhe aqui primeiro.

Mantenha a exceção estreita. Redirects para loopback são ok para clientes nativos. Não afrouxe a validação para redirects `https` arbitrários só para um cliente funcionar.

## 6. Logs de acesso

Eu mantenho uma tabela `mcp_access_logs` que registra o uso das ferramentas. Ela responde a duas perguntas: quais ferramentas são usadas e quem está chamando o endpoint. Guarde o nome da ferramenta, o código de status e o tempo. Não guarde os argumentos das ferramentas nem os tokens, porque ambos podem conter dados privados.

## 7. Deploy no Coolify

1. **Variáveis.** Defina `MY_DB_URL`, `MY_AUTH_SECRET` e `MY_PUBLIC_APP_URL` como variáveis de runtime no Coolify. Não marque "Available at Buildtime" para segredos, a menos que o build realmente precise deles. Só os valores `NEXT_PUBLIC_*` são necessários em build time.
2. **Domínio e HTTPS.** Associe `app.example.com` à aplicação no Coolify e deixe que ele emita o certificado. `MY_PUBLIC_APP_URL` tem que ser exatamente `https://app.example.com`.
3. **Migrations.** O Coolify não roda o `vercel-build` da Vercel. Rode as migrations você mesmo, no build do Docker ou como etapa do deploy, para que a tabela de logs e a de rate limit existam antes de o código novo subir.
4. **Healthcheck.** Adicione um `GET /api/health` público que devolva `200 {"status":"ok"}`. O healthcheck do Coolify roda dentro do container com `curl` ou `wget`, então a imagem precisa de um dos dois. Veja [o post sobre healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).
5. **Healthcheck versus a rota com autenticação.** Não aponte o healthcheck para `/api/mcp`. Ele receberia `401` ou `405` e o deploy seria marcado como não saudável. Uma rota separada, sem autenticação, mantém a checagem de vida longe da autenticação.
6. **Logs.** Use os logs da aplicação no Coolify. Sem a observabilidade da Vercel, a tabela de acessos e os logs do Coolify são o que você tem.

Jobs recorrentes do mesmo app funcionam do mesmo jeito, como mostro em [cron jobs do Coolify para Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).

## 8. Teste com curl

POST sem autenticação:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Esperado:

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

Origem inválida:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

Esperado: `403`. Um `GET` simples em `/api/mcp` deve devolver `405`, já que só o `POST` está montado.

Se a primeira chamada devolver um 404 do Traefik ou uma página HTML, o roteamento está errado. Se devolver 503, falta uma variável obrigatória em runtime.

## 9. Adicione ao Claude Code e ao Codex

Claude Code, segundo a documentação atual:

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

Depois rode `/mcp` dentro do Claude Code e siga o login no navegador. O Claude Code trata um `401` como "precisa autenticar", e é por isso que o `401` da seção 1 importa. Se você passar um header `Authorization`, o Claude Code o usa como credencial e não cai para o OAuth. Para usar OAuth, deixe o header de fora. Pelo terminal, a documentação também lista `claude mcp login <name>`.

Codex, segundo a documentação dele:

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

A entrada equivalente em `~/.codex/config.toml`:

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

O Codex usa OAuth por padrão em servidores HTTP. Flags e chaves de configuração mudam entre versões, então rode `codex mcp --help` se algo for rejeitado.

O [Rankizz](rankizz:inline-mcp-example) é um exemplo real desse padrão em um produto: ele expõe uma API REST e um servidor MCP, então agentes podem chamá-lo como ferramentas.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Deploy marcado como não saudável, mas o site funciona | A imagem não tem `curl` nem `wget` para o healthcheck da UI | Adicione um deles, ou desative a checagem até lá |
| O healthcheck devolve 401 ou 405 | A checagem aponta para `/api/mcp` | Use um `GET /api/health` separado |
| O cliente diz que não consegue descobrir a autenticação | `/.well-known/*` interceptado ou reescrito | Exclua o prefixo das regras do proxy e dos matchers do middleware |
| Token válido, mas sempre 401 | A URL pública é diferente da base URL da biblioteca de autenticação | Use a URL pública `https` exata nas duas |
| `403` para um cliente baseado em navegador | A origem dele não é a sua URL configurada | Permita só a origem que você quer, nunca derive dos headers |
| O cliente de CLI não consegue se registrar | Tipo de aplicação não inferido para redirect URI de loopback | Infira o tipo nativo para redirect URIs de loopback |
| `503` em toda chamada | Falta uma variável de runtime obrigatória | Defina no Coolify e faça deploy de novo |
| Os rate limits zeram a cada deploy | Contadores em memória | Guarde as janelas no Postgres |
| Resposta cacheada por CDN ou navegador | Faltam headers de cache | Envie `Cache-Control: private, no-store` e `Vary` |

## Segurança

Defina `MY_AUTH_SECRET` e `MY_DB_URL` apenas como variáveis de runtime, nunca no repositório, em uma camada da imagem ou em código de cliente. Use um role de banco com só as permissões de que o app precisa. Trate os argumentos das ferramentas como entrada não confiável e mantenha cada ferramenta enxuta, porque um agente conectado vai chamar tudo que você expuser. Devolva erros genéricos. Registre nomes de ferramentas e códigos de status, não payloads nem tokens. Mantenha os escopos do OAuth pequenos e exija HTTPS em todo lugar. Nunca confie em `Host` ou `X-Forwarded-*` para decidir quem tem permissão.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar logs, páginas web e saída de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat e não deixe o agente imprimi-los.
- Faça com que ele mostre comandos destrutivos (apagar tabelas, excluir volumes, mudanças de DNS, deploys forçados) e espere a sua aprovação.
- Dê a ele o mínimo de permissões: tokens de API restritos e, antes de tudo, um projeto de staging.

## Perguntas frequentes

### Preciso de sessões para um servidor MCP remoto?

Não. Um servidor stateless que trata cada POST de forma independente funciona bem para ferramentas que não precisam guardar estado de conversa no servidor. Ele também escala entre instâncias sem um armazenamento de sessões.

### Por que devolver 401 com `WWW-Authenticate`?

Clientes como o Claude Code leem um `401` como o sinal para iniciar o OAuth. O header informa o esquema e que o token estava ausente ou inválido.

### Por que não usar o header `Host` para montar a origem permitida?

Atrás de um proxy, `Host` e `X-Forwarded-*` podem ser definidos por quem chama ou descrever o salto interno. Compare com uma única URL pública configurada.

### Onde os rate limits devem ficar?

Em um armazenamento compartilhado, como o Postgres. Contadores em memória dão a cada instância o seu próprio limite e zeram a cada deploy.

### O healthcheck deve chamar a rota do MCP?

Não. Use um `GET /api/health` separado e sem autenticação, para que um `401` da rota do MCP nunca seja confundido com um deploy que falhou.

## Próximos passos

Configure primeiro o [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) e depois leia [como eu saí da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify) para ver as regras de variáveis de build time versus runtime. Se você quer uma demo curta de um agente chamando a sua ferramenta, o [Subclip](subclip:inline-mcp-demo) consegue gravar e editar. Para o lado do MCP na sua máquina local, veja [servidor MCP do UTM para automação de testes no Windows](/blogs/utm-mcp-server-windows-test-automation) e [VNC vs RDP](/blogs/vnc-vs-rdp).
