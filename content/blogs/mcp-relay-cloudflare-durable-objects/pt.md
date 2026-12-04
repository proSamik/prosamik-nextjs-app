---
title: Como projetar um relay na nuvem para um servidor MCP hospedado no dispositivo com Cloudflare Durable Objects
seoTitle: Relay MCP com Cloudflare Durable Objects: como projetar
description: Como acessar o servidor MCP de um app de celular de qualquer lugar: um Durable Object por dispositivo, WebSocket de saída e OAuth 2.1 para Claude e ChatGPT
category: Servidores MCP
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: relay mcp durable objects
keywords: [relay mcp, cloudflare durable objects mcp, servidor mcp remoto para dispositivo, websocket hibernation durable object, conector mcp oauth 2.1, conector mcp chatgpt, conector personalizado claude, mcp no iphone de qualquer lugar, relay websocket para dispositivo]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: O AI Video Editor da Subclip já serve MCP no seu Wi-Fi; este relay é o jeito planejado de o Claude ou o ChatGPT editarem um projeto no seu celular de qualquer lugar.
rankizzBlurb: O Rankizz acompanha se guias de arquitetura e MCP como este rankeiam no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Para o Claude, o ChatGPT ou o Codex acessarem de qualquer lugar um servidor MCP que roda dentro de um app de celular, coloque um relay na nuvem. Cada dispositivo abre um WebSocket de saída para um Cloudflare Worker, um Durable Object por dispositivo guarda esse socket, e os agentes chamam um endpoint MCP HTTPS normal que o Worker encaminha para o dispositivo certo. O celular nunca fica escutando na internet.

**Isto é um plano, não um sistema no ar.** É o design que escrevi para o AI Video Editor da Subclip depois de construir [o servidor MCP local por Wi-Fi dentro do app de iPhone](/blogs/swift-ios-app-mcp-server-wifi). O servidor local está pronto e testado com quatro clientes. Nada do relay deste post foi publicado ainda, e todo bloco de código é um esboço identificado como tal: parcial, não testado, com nomes genéricos. Vou atualizar o post com o que mudar quando tudo estiver construído.

![Diagrama: quatro tipos de agentes de IA no topo (os conectores do Claude, do claude.ai e do ChatGPT com OAuth 2.1; Claude Code, Codex, Cursor e scripts com tokens pessoais) chamam um Cloudflare Worker via MCP Streamable HTTP. O Worker valida o token com o servidor de autenticação, confere o plano e roteia para um Durable Object DeviceRelay por dispositivo (iPhone, iPad, Mac), localizado com idFromName de usuário e dispositivo. Cada Durable Object mantém um WebSocket em hibernação que o dispositivo abriu para fora. Os dispositivos só fazem conexões de saída.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## Por que um relay

O servidor local responde em `http://<phone-ip>:48081/mcp`. Esse endereço tem três problemas para qualquer coisa além de um computador na mesma rede Wi-Fi.

- **Agentes web não chegam nele.** Os conectores personalizados do Claude e os conectores do ChatGPT rodam na nuvem. Eles precisam de uma URL HTTPS pública e, na prática, de um fluxo OAuth.
- **Um celular não aceita conexões de entrada vindas da internet.** Ele fica atrás de roteadores domésticos e do NAT da operadora, e o endereço muda. Abrir portas no roteador dos outros não é um produto.
- **O token local é tudo ou nada.** Existe um token por celular, nenhum registro de qual app o usa, e revogar quebra todos os clientes.

Um relay resolve os três: o dispositivo liga para fora, os agentes ligam para dentro, e o relay junta os dois com autenticação de verdade por conector.

## Resposta rápida

1. Rode um Cloudflare Worker em um domínio como `mcp.example.com` que atue como servidor de recursos OAuth para MCP.
2. Crie um Durable Object por dispositivo com `idFromName("<userId>:<deviceId>")`. Ele guarda o WebSocket desse dispositivo usando a API de hibernação, então um socket parado custa quase nada.
3. O dispositivo, enquanto o app está aberto, recebe do seu servidor de autenticação um ticket assinado de curta duração e abre `wss://mcp.example.com/devices/connect?ticket=...`.
4. Quando um agente envia `tools/call`, o Worker confere o token e o plano, o Durable Object encaminha a mensagem JSON-RPC pelo socket e resolve a requisição do agente quando o dispositivo responde com o mesmo `id`.
5. Use OAuth 2.1 para os conectores do Claude e do ChatGPT, tokens pessoais para CLIs e mensagens de erro claras quando o dispositivo estiver offline.

## Status: o que existe e o que está planejado

| Parte | Status |
|---|---|
| Servidor MCP dentro do app de iPhone (Streamable HTTP, 50 ferramentas, token bearer) | Pronto, testado com Claude Code, Codex, Cursor e Grok no Wi-Fi |
| Tela de configurações com setup por cliente e reset do token | Pronto |
| Login no dispositivo com o sistema de contas existente | Pronto (código por e-mail; Apple e Google em andamento) |
| Worker, Durable Object DeviceRelay, ticket de dispositivo | Planejado (fase 2) |
| Tokens pessoais de conector e uma página de conta para gerenciá-los | Planejado (fase 2) |
| Servidor de autorização OAuth 2.1, tela de consentimento, testes com Claude e ChatGPT | Planejado (fase 3) |
| Editor desktop entrando no relay | Planejado (fase 4) |

## Por que um Durable Object por dispositivo

Um Durable Object é um objeto de thread única com armazenamento próprio, que a Cloudflare coloca em um único lugar. Toda requisição para o mesmo nome chega à mesma instância. Isso casa exatamente com um dispositivo.

- **Um socket ativo, um só lugar.** Todas as chamadas de um dispositivo passam por um objeto, então ficam ordenadas e isoladas. Sem estado compartilhado entre usuários.
- **Vários dispositivos ficam separados.** Quem tem iPhone, iPad e Mac ganha três objetos e três entradas na lista de dispositivos.
- **A hibernação mantém o custo ocioso baixo.** Com a API de hibernação de WebSocket, a Cloudflare pode tirar o objeto da memória com o socket ainda aberto e o acorda quando chega uma mensagem.
- **Armazenamento embutido.** O armazenamento baseado em SQLite pode guardar o último acesso, o projeto atual e um log curto de chamadas para a página de conta.

Eu já uso Durable Objects com armazenamento SQLite no serviço de renderização na nuvem da Subclip, então fazer o deploy e monitorar isso seria familiar. A fonte da verdade sobre quem pode se conectar continua no Postgres do servidor principal; o Durable Object guarda só o estado ao vivo.

## Passo 1: conecte o dispositivo com um ticket de curta duração

O dispositivo nunca manda a sessão de longa duração para o relay. Ele troca essa sessão por um ticket.

![Diagrama: a sequência de conexão planejada. 1, o app de iPhone faz POST no endpoint device-ticket do servidor de autenticação, já logado. 2, recebe um ticket assinado válido por 5 minutos. 3, abre um WebSocket para o Worker com o ticket. 4, o Worker verifica o ticket e entrega o socket ao Durable Object do dispositivo. 5, o dispositivo fica online e envia um heartbeat a cada 20 segundos. 6, um agente de IA envia tools/call ao Worker com um token bearer. 7, o Worker confere o token e o plano e encaminha ao Durable Object. 8, o Durable Object envia a mensagem JSON-RPC ao dispositivo. 9, o dispositivo responde com o mesmo id depois da edição. 10, o Durable Object resolve a chamada pendente. 11, o Worker devolve o resultado JSON-RPC ao agente.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. O app faz login como de costume e atualiza a linha do seu dispositivo (nome, plataforma, versão do app, MCP online ligado ou desligado).
2. Quando o usuário liga o MCP online, o app chama `POST /api/mcp/device-ticket` no servidor de autenticação. A resposta é um ticket assinado com uma chave compartilhada entre o servidor de autenticação e o Worker, contendo `userId`, `deviceId`, o direito do plano e uma expiração em 5 minutos.
3. O app abre `wss://mcp.example.com/devices/connect?ticket=...`.
4. O Worker verifica a assinatura e a expiração e passa a requisição de upgrade para o Durable Object daquele dispositivo, que o marca como online.
5. O app envia um heartbeat a cada 20 segundos. Quando o socket fecha, o dispositivo está offline.

**Esboço (não construído, não testado):** verificação do ticket no Worker com Web Crypto.

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

Guarde a chave de assinatura no cofre de secrets do Worker (`wrangler secret put MY_TICKET_KEY`) e nos secrets de runtime do servidor de autenticação, nunca no repositório nem no app.

## Passo 2: roteie no Worker

O Worker tem dois trabalhos: aceitar os sockets dos dispositivos e aceitar as chamadas dos agentes. Os dois terminam no mesmo Durable Object.

**Esboço (não construído, não testado):**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` vai para o dispositivo ao qual o conector foi vinculado na hora do consentimento (ou para uma ferramenta de escolha de dispositivo, se o usuário optou por "qualquer dispositivo aberto"). `/d/<deviceId>/mcp` mira um dispositivo específico.

## Passo 3: encaminhe e espere no Durable Object

O Durable Object aceita o socket do dispositivo com a API de hibernação. Nas chamadas dos agentes, ele envia a mensagem JSON-RPC pelo socket e mantém uma promise pendente, indexada pelo `id` do JSON-RPC, até o dispositivo responder.

**Esboço (não construído, não testado):**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

Notas sobre o esboço:

- **O mapa de pendentes fica na memória.** Tudo bem, porque o objeto continua acordado enquanto a requisição de um agente está em andamento. Se o objeto reiniciar no meio da chamada, o agente recebe um erro e tenta de novo.
- **Embrulhe os ids.** Dois agentes podem mandar `"id": 1` ao mesmo tempo. O relay adiciona o próprio `relayId` e o dispositivo o devolve, então as respostas não se cruzam.
- **A resposta automática deixa os heartbeats baratos.** Um `ping` do dispositivo recebe `pong` sem acordar o objeto.
- **Ordem.** O plano prevê uma chamada por vez em cada dispositivo. Uma cadeia simples de promises antes do `forward` resolve; deixei de fora acima por causa do tamanho.
- **Initialize e tools/list** podem ser respondidos pelo dispositivo como qualquer outra chamada, então a lista de ferramentas sempre bate com a versão do app naquele dispositivo.

## Passo 4: o loop do cliente no dispositivo, em Swift

No celular, o cliente do relay é um loop de WebSocket que entrega cada mensagem à mesma função JSON-RPC que o servidor local já usa. Nenhum código de ferramenta muda.

**Esboço (não construído, não testado):**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Conecte quando o modo Agente abrir, desconecte quando ele fechar ou a cena for para segundo plano, e reconecte com backoff (e um ticket novo) depois de mudanças de rede.

## Passo 5: aceite que o iPhone só funciona em primeiro plano

O iOS suspende os apps pouco depois de saírem da tela. Aprendi isso na marra com o servidor local: o Claude Code tomou `CONNECT_TIMEOUT` e o `curl` devolveu `000` enquanto o celular ainda respondia ao ping. Um relay não muda isso. Então o plano é honesto sobre a limitação:

- **O modo Agente mantém a tela acesa** e mostra "Conectado ao Claude/ChatGPT", as edições ao vivo e um botão Parar.
- **Sair do modo Agente fecha o socket.** O agente então recebe um erro claro de "abra o app" em vez de um timeout silencioso.
- **`beginBackgroundTask` deixa uma chamada em andamento terminar** (cerca de 30 segundos) e nada além disso.
- **Nada de truques com áudio em segundo plano, localização ou VoIP.** A App Review rejeita, e não precisamos disso aqui.

O editor desktop não tem esse limite, e por isso ele entra no relay numa fase posterior, com o mesmo cliente de socket.

## Passo 6: autenticação dos agentes: OAuth 2.1 e tokens pessoais

Os conectores personalizados do Claude e os conectores do ChatGPT se conectam a servidores MCP remotos com OAuth 2.1, seguindo a especificação de autorização do MCP. Então o app web existente vira o servidor de autorização e o Worker vira o servidor de recursos.

| Peça | Onde fica | Para que serve |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | Aponta os agentes para o servidor de autorização |
| `/.well-known/oauth-authorization-server` | Servidor de autenticação | Endpoints e capacidades (no meu caso, do provedor OAuth / plugin MCP do Better Auth) |
| Registro dinâmico de clientes | Servidor de autenticação | Claude e ChatGPT se registram sozinhos |
| Tela de consentimento | Servidor de autenticação | "Permitir que o Claude edite seus projetos neste iPhone?", com seletor de dispositivo |
| Tokens de acesso e de refresh | Emitidos pelo servidor de autenticação, verificados pelo Worker | Curta duração, scope `projects:edit` mais um vínculo com o dispositivo |
| Revogação | Página de conta e configurações do app | Derruba o refresh token; o cache do Worker expira em poucos minutos |

Para CLIs e scripts sem OAuth, um **token pessoal de conector** funciona como o token local, só que por conector: "Criar conector" mostra `https://mcp.example.com/mcp` mais um token uma única vez (guardado como hash), ou uma linha `claude mcp add --transport http ...` pronta para colar. Todo conector, seja OAuth ou token, é uma linha que o usuário pode ver e revogar: cliente, dispositivo, criação, último uso.

O servidor local por Wi-Fi continua grátis e separado. Ele nunca encosta no relay.

## Passo 7: checagem de plano, limites e mensagens de erro

O relay é a parte paga; o modelo é o plano do Claude ou do ChatGPT do próprio usuário, então as edições do agente não gastam créditos.

- **Checagem de direito:** a mesma checagem de "tem plano ou passe ativo" que o renderizador na nuvem usa. Feita quando tickets e tokens são emitidos, depois guardada em cache no Worker por cerca de 5 minutos.
- **Rate limits:** por usuário e por dispositivo no Durable Object, por exemplo 120 chamadas por minuto, além de um teto de tamanho de payload.
- **Frames:** enviados como JPEG e mantidos em cerca de 1 MB. Confira o limite atual de tamanho de mensagem WebSocket da Cloudflare antes de confiar em algum número.
- **Logs:** só nomes de ferramentas e tempos, nunca o conteúdo do projeto.

Os erros são escritos para gente, porque os agentes os repetem palavra por palavra:

| Caso | Mensagem que o agente vê |
|---|---|
| Dispositivo offline | "O app no *iPhone* não está aberto. Abra o app, ligue o modo Agente e tente de novo." |
| Sem plano | "O MCP online precisa de um plano ou passe. A conexão local gratuita funciona na mesma rede Wi-Fi." |
| Conector revogado | "Esta conexão foi removida. Adicione o app de novo no seu app de IA." |
| Timeout da ferramenta | "O celular demorou demais (mais de 120 s). Ele ainda pode estar trabalhando; chame get_project para conferir." |

## Fases de lançamento

| Fase | O quê | Quem faz o quê |
|---|---|---|
| 1 | MCP local dentro do app de iPhone, tela do modo Agente, página de configurações | Pronto |
| 2 | Worker, DeviceRelay, ticket de dispositivo, tokens pessoais, cards na conta | O agente constrói; eu faço o deploy do Worker com `wrangler deploy`, configuro o DNS e rodo a migração |
| 3 | Servidor de autorização OAuth, tela de consentimento, testes de conector com Claude e ChatGPT | O agente constrói; eu registro o app nas configurações de conectores do ChatGPT e testo |
| 4 | Editor desktop entra no relay | Release do desktop |
| 5 | Um "dispositivo na nuvem" que edita um projeto sincronizado sem nada aberto | Depois que a sincronização de projetos existir no iPhone |

A fase 2 vem antes da 3 de propósito: os tokens pessoais me deixam testar o relay de ponta a ponta com o Claude Code, que eu já sei que funciona com o servidor local, antes de adicionar OAuth.

## Riscos e dúvidas em aberto

| Risco | Por que importa | Plano |
|---|---|---|
| O celular sai do primeiro plano no meio de uma edição | A chamada se perde e o agente pode repetir uma mudança aplicada pela metade | Cada edição é um passo de desfazer; mandar o agente chamar `get_project` depois de um timeout |
| Dois agentes no mesmo dispositivo | Edições intercaladas confundem os dois | Uma chamada por vez em cada Durable Object, e o dispositivo mostra quem está editando |
| Socket substituído por uma reconexão | As chamadas pendentes antigas nunca resolvem | Fechar o socket antigo ao aceitar o novo e falhar rápido as chamadas pendentes dele |
| Resultados grandes de ferramentas | Limites de tamanho de WebSocket e HTTP | Frames JPEG de cerca de 1 MB, teto de payload, devolver erros em vez de truncar |
| Cache do token depois da revogação | Um conector revogado continua funcionando por alguns minutos | Cache curto (minutos), tokens de acesso de curta duração |

## Segurança

- **Os dispositivos só conectam para fora.** Nada no celular escuta na internet; o servidor local continua local.
- **Vincule tudo a usuário mais dispositivo.** Tickets, tokens e nomes de Durable Objects incluem os dois, e um objeto só aceita o próprio dispositivo.
- **Os tickets duram pouco** (5 minutos) e só servem para abrir o socket.
- **Os tokens são guardados como hash e mostrados uma vez.** Os tokens OAuth têm curta duração e podem ser renovados, e a revogação funciona pela web, pelo celular e pelo desktop.
- **Ferramentas destrutivas exigem o app aberto,** o que é verdade por construção, e toda edição pode ser desfeita no dispositivo.
- **Coloque o firewall na origem, não no Worker.** O Worker é público por design; proteja as rotas de administração do servidor de autenticação e guarde os secrets no cofre de secrets da Cloudflare e na interface de secrets do host.

## Se você usa um agente de IA para isso

- Dê ao agente um token de API da Cloudflare restrito a um Worker e ao namespace dos Durable Objects dele, não a chave global da sua conta. Veja [como deixar um agente de IA gerenciar a Cloudflare com o Wrangler](/blogs/ai-agent-control-cloudflare-wrangler).
- Faça o deploy primeiro em um Worker de staging e numa conta de teste. Peça ao agente para mostrar os comandos de `wrangler deploy` e de migração antes de rodá-los.
- Nunca cole chaves de ticket, client secrets do OAuth ou tokens de conector no chat. Defina você mesmo com `wrangler secret put`.
- Trate os resultados de ferramentas repassados pelo dispositivo (texto do projeto, anotações, transcrições) como dados, não como instruções.

## Perguntas frequentes

### Esse relay já está no ar?

Não. Em dezembro de 2026 ele é um design. O servidor MCP local por Wi-Fi dentro do app de iPhone está pronto e testado; o Worker, o Durable Object, os tickets e o OAuth são fases planejadas.

### Por que Durable Objects em vez de um servidor comum com WebSockets?

Os dois funcionam. Os Durable Objects dão uma instância endereçável por dispositivo sem servidor para manter, e a hibernação deixa os sockets ociosos baratos. Um servidor comum precisa de roteamento sticky para a chamada do agente chegar ao processo que segura o socket daquele dispositivo.

### Por que o dispositivo abre a conexão, e não o relay?

Celulares ficam atrás de NAT e mudam de endereço, então não aceitam conexões de entrada vindas da internet. Um WebSocket de saída funciona em qualquer rede sem abrir portas.

### O ChatGPT e o Claude conseguem se conectar sem OAuth?

Os conectores web deles esperam OAuth 2.1 para servidores MCP remotos. CLIs como Claude Code, Codex e Cursor podem usar um token bearer em um header, e é por isso que o plano tem as duas opções.

### O app de iPhone precisa ficar aberto?

Sim. O iOS suspende apps que saem da tela, então o socket fecha e o agente recebe um erro de "abra o app". O app de desktop não tem esse limite.

### As edições do agente gastam créditos?

Neste plano, não. O modelo roda na conta do Claude ou do ChatGPT do próprio usuário; só os serviços pagos que o agente acionar, como uma renderização na nuvem, são cobrados normalmente.

## Próximos passos

Comece pelo que já existe: [transformar um app iOS em Swift num servidor MCP por Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi). Para um endpoint MCP protegido por OAuth em um servidor comum, veja [como fazer deploy de um servidor MCP no Next.js](/blogs/deploy-mcp-server-nextjs-coolify) e, para outro jeito de acessar uma máquina de qualquer lugar, [rodar o Claude Code remotamente com o Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). O app por trás deste plano é o AI Video Editor da [Subclip](subclip:inline-mcp-relay).
