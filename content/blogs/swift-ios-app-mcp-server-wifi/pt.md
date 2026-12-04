---
title: Como transformar um app iOS em Swift num servidor MCP que agentes de IA na sua rede Wi-Fi conseguem usar
seoTitle: Como criar um servidor MCP dentro de um app iOS em Swift
description: Sirva MCP via Streamable HTTP em um app de iPhone em Swift com Network.framework e bearer token, e conecte Claude Code, Codex, Cursor e Grok pelo Wi-Fi.
category: Servidores MCP
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: servidor mcp em app ios
keywords: [servidor mcp swift, servidor mcp ios, servidor mcp iphone, streamable http mcp swift, mcp por wifi, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, servidor http nwlistener, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: O AI Video Editor do Subclip para iPhone já traz esse servidor MCP embutido, então Claude Code, Codex, Cursor ou Grok no seu computador editam um projeto de vídeo no celular enquanto você acompanha.
rankizzBlurb: O Rankizz acompanha se seus guias de MCP e iOS aparecem no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Um app de iPhone pode ser um servidor MCP. Depois deste guia, seu app em Swift escuta na rede local, responde às chamadas JSON-RPC do MCP em `http://<phone-ip>:48081/mcp`, confere um bearer token e expõe as próprias funções como ferramentas. Claude Code, Codex, Cursor e Grok, em um computador na mesma rede Wi-Fi, se conectam direto nele, sem nenhum programa-ponte no meio.

Escrevi isto a partir de um desenvolvimento real: o servidor MCP dentro do AI Video Editor by Subclip, o editor de vídeo para iPhone em que estou trabalhando. Testei de um Mac contra um iPhone de verdade, com os quatro clientes. O código abaixo é parcial e simplificado de propósito (nomes genéricos, sem segredos), mas tudo o que descrevo é o que o código publicado faz.

![Diagrama: à esquerda, Claude Code, Codex, Cursor e Grok CLI em um computador. Eles mandam requisições HTTP POST para /mcp com um bearer token, pelo Wi-Fi, até o app no iPhone. Dentro do app, um servidor HTTP com Network.framework em 0.0.0.0 porta 48081 confere o token, um handler JSON-RPC responde initialize, ping, tools/list e tools/call, e as ferramentas (as da IA do app mais algumas extras de projeto) editam o EditorModel, onde cada edição é um passo de desfazer.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## Por que eu fiz isso

Minha primeira versão foi um script Node no Mac: um servidor MCP via stdio que transformava cada chamada de ferramenta em uma chamada REST para o celular. Funcionava, mas tinha custos reais.

- **Todo usuário precisava de Node e de um arquivo no disco.** A linha de configuração era `claude mcp add ... -- node /path/to/bridge.mjs` mais duas variáveis de ambiente com o endereço do celular e o token. É pedir demais de quem acabou de comprar um app de vídeo.
- **Duas listas de ferramentas que se afastavam.** A ponte tinha 23 ferramentas. O chat de IA do app tinha mais, com nomes diferentes. Toda função nova precisava ser adicionada duas vezes.
- **O celular já tinha um servidor HTTP.** A API REST para agentes do app já estava escutando no Wi-Fi. Falar MCP por cima disso deu umas 200 linhas de Swift.

Então levei o MCP para dentro do app. A ponte sumiu, a configuração é uma linha por cliente, e o `tools/list` agora devolve as ferramentas da IA do app mais alguns extras no nível do projeto: 50 ferramentas, o mesmo código e os mesmos resultados do chat embutido.

## Resposta rápida

1. Rode um servidorzinho HTTP/1.1 com `NWListener` em `0.0.0.0` e uma porta fixa (eu uso a 48081).
2. Exija `Authorization: Bearer <token>` em toda requisição. Gere o token na primeira abertura e deixe o usuário redefinir.
3. Em `POST /mcp`, faça o parse do JSON-RPC e responda `initialize`, `ping`, `tools/list` e `tools/call`. Devolva `202` sem corpo para notificações, `405` para `GET`, e trate arrays como lotes.
4. Ligue o `tools/call` às mesmas funções que as features do seu app já usam.
5. Adicione `NSLocalNetworkUsageDescription` ao Info.plist, mantenha o app aberto na tela e dê ao usuário uma linha para copiar e colar:

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## No que eu testei

| Item | Valor |
|---|---|
| Celular | Um iPhone recente, build Debug instalada pelo Xcode (o app mira o iOS 18 ou superior) |
| App | App SwiftUI, gerado com xcodegen, código do servidor em Swift 6 com `@MainActor` |
| Rede | Wi-Fi de casa (também testado antes pelo hotspot do próprio iPhone) |
| Computador | Mac na mesma rede |
| Clientes testados | Claude Code (`claude -p`), Codex CLI (`codex exec`), Cursor CLI (`cursor-agent`), Grok CLI (`grok mcp doctor`) |
| Transporte MCP | Streamable HTTP, só respostas JSON, sem stream de eventos do servidor |
| Placeholders aqui | `<phone-ip>` (por exemplo `192.168.x.x`), `<token>`, `my-ios-app` |

## Passo 1: rode um servidor HTTP dentro do app

O Network.framework te dá um listener TCP sem nenhum pacote de terceiros. Escute em todas as interfaces para que os dispositivos do Wi-Fi consigam chegar, e espere o resultado do bind, porque uma porta já ocupada falha de forma assíncrona.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

A função `receive` lê até achar a linha em branco depois dos cabeçalhos, lê `Content-Length` bytes de corpo, monta uma requisição, espera o handler e escreve a resposta com `Connection: close`. Uma requisição por conexão deixa o servidor minúsculo. Os quatro clientes que testei aceitaram numa boa.

Você deve ver o listener chegar em `.ready` em menos de um segundo. Se o `start()` lançar `EADDRINUSE`, outro processo (ou uma segunda cópia do seu próprio servidor) já está com a porta. Escolha outra porta ou pare o outro listener.

Para mostrar o endereço ao usuário, leia os endereços IPv4 das interfaces `en*`, `bridge*` e `ap*` com `getifaddrs`. A interface `bridge` é a que o celular usa quando está compartilhando internet pelo Hotspot Pessoal.

## Passo 2: proteja toda requisição com um bearer token

Qualquer pessoa na mesma rede Wi-Fi consegue chegar na porta, então o token é a fechadura. Gere um token aleatório na primeira abertura, guarde e compare em toda requisição antes de qualquer roteamento.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

Coloque a solução na própria mensagem de erro. Quando um agente recebe um 401, ele repete a mensagem para o usuário, então "Open the app, Settings, MCP Server" ajuda mais do que "Unauthorized".

Dê ao usuário um botão **Reset token** com confirmação. Redefinir desconecta todos os clientes, que é exatamente o que você quer depois que um token vaza num print ou num chat.

## Passo 3: fale MCP em /mcp

Streamable HTTP é JSON-RPC puro sobre `POST`. Um servidor pode responder com JSON ou com um stream de eventos (server-sent events); só JSON já basta para ferramentas de requisição e resposta. Estas são as regras que o meu handler segue:

| Requisição | Resposta |
|---|---|
| `POST` com uma requisição (`id` presente) | `200`, `Content-Type: application/json`, uma resposta JSON-RPC |
| `POST` com uma notificação (sem `id`), como `notifications/initialized` | `202 Accepted`, corpo vazio |
| `POST` com um array JSON | Um lote: responda cada requisição, ignore as notificações, `202` se não houver nada a devolver |
| `GET` (um cliente pedindo um stream de eventos) | `405` com `Allow: POST, DELETE` |
| `DELETE` (fim de sessão) | `200`, corpo vazio |
| Corpo que não é JSON | Erro JSON-RPC `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

A função `rpc` trata quatro métodos. O `initialize` devolve o nome do servidor, uma capability `tools` e uma string `instructions`. Vale caprichar nessa string: é a primeira coisa que todo agente lê, então a minha explica o fluxo de trabalho (ler o projeto, olhar um frame, editar, olhar de novo), o sistema de coordenadas e as regras da casa.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

Um atalho, para ser sincero: meu `initialize` devolve exatamente a versão de protocolo que o cliente pede. Todos os clientes que testei aceitaram (o doctor do Grok mostrou `protocol 2025-11-25`), mas um servidor mais rígido responderia com uma versão que ele realmente suporta.

## Passo 4: reaproveite as ferramentas do app como ferramentas MCP

A melhor parte de embutir o MCP no app é que as ferramentas já existem. O chat de IA do meu app tem um executor de ferramentas com nomes, descrições e schemas JSON. O `tools/list` devolve essa lista, mais um pequeno conjunto de extras que só fazem sentido para um agente de fora:

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation` (comentários que o usuário fixa num momento do vídeo, no celular)
- `wait_for_changes` (long-poll para esperar as edições do usuário, por até 50 segundos)
- `export_video`, `get_export_status`

Os extras chamam as próprias rotas REST do app dentro do processo, então nada trafega duas vezes pela rede:

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

Dois detalhes fizeram os agentes funcionarem melhor:

- **Devolva imagens como conteúdo de imagem do MCP.** O `view_frame` devolve um JPEG como `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}`. Assim o agente enxerga o frame em vez de adivinhar a partir de JSON.
- **Passe as edições pela sua pilha de desfazer.** Cada edição do agente é um passo de desfazer no celular e aparece ao vivo, então o usuário pode acompanhar e reverter.

O `internalCall` monta um `HTTPRequest` com o token do próprio app e entrega para a mesma função `handle` do Passo 2. Assim a API REST antiga e as novas ferramentas MCP ficam no mesmo caminho de código.

## Passo 5: peça acesso à rede local

O iOS pergunta ao usuário antes de um app falar com dispositivos da rede local. Adicione um motivo claro no Info.plist; com xcodegen, ele vai no `project.yml`:

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

O aviso aparece na primeira vez que o app usa a rede local. Se o usuário tocar em **Não Permitir**, o computador não consegue alcançar o app. Dá para mudar depois em **Ajustes, Privacidade e Segurança, Rede Local**.

## Passo 6: monte a tela de configuração

A maioria das pessoas nunca vai digitar uma URL e um cabeçalho à mão. A tela de configuração faz três coisas: mostra o endereço atual do celular, monta um trecho pronto para colar para o cliente escolhido e deixa um check verde quando um agente se conecta.

![A tela de configuração do servidor MCP no app de iPhone: o passo 1 diz para abrir seu app de IA no mesmo Wi-Fi, o passo 2 mostra abas com os logos de Claude Code, Codex, Cursor, Grok e outros apps acima de um comando de configuração pronto para colar (borrado aqui porque contém o endereço e o token do celular) com um botão Copiar, o passo 3 sugere o que pedir e um check verde indica que o agente está conectado.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

Cada cliente quer um formato diferente. Estes são os quatro trechos que o app gera, todos testados contra o celular:

| Cliente | Onde vai | Trecho |
|---|---|---|
| Claude Code | Terminal | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, depois reinicie o Codex | `[mcp_servers.my-ios-app]` com `url` e `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` com `url` e `headers` |
| Grok CLI | Terminal | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

As versões completas para Codex e Cursor:

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

Para qualquer outro (VS Code, Windsurf, Claude Desktop), a aba "Other" mostra a URL e o cabeçalho puros de um servidor MCP por HTTP. A checagem de "conectado" é simples: o app guarda o horário da última chamada MCP autenticada e mostra "Your agent is connected" se foi há menos de dois minutos.

No começo usei um controle segmentado para as abas de cliente. Cinco segmentos não cabiam num celular, então as abas viraram blocos com logo, roláveis, com um anel de seleção. O título do passo acima diz qual cliente está selecionado, então os blocos não precisam de texto.

Nas builds de release, o servidor só roda enquanto o usuário o tiver ligado em **Ajustes, MCP Server**. As builds Debug iniciam no launch para que um harness de testes no Mac sempre consiga alcançar o celular.

## Passo 7: teste o protocolo com curl

Teste o protocolo cru antes de envolver um cliente de IA. Estas são as checagens exatas que rodei do Mac, com placeholders:

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

Você deve ver:

- `initialize` devolve `serverInfo`, `capabilities.tools` e o texto das instruções.
- A notificação devolve `202`.
- `tools/list` devolve o array de ferramentas (50 no meu app).
- A última chamada não tem token e devolve `401`.

Se todas as chamadas não imprimem nada e o `curl -w "%{http_code}"` mostra `000`, o app não está respondendo de jeito nenhum. Quase sempre é porque o app não está na tela; veja a próxima seção.

## Passo 8: conecte Claude Code, Codex, Cursor e Grok

Veja o que aconteceu com cada cliente contra o celular de verdade.

**Claude Code.** Rodei em modo headless com uma configuração descartável, para não mexer na minha:

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

Ele listou os projetos e os roteiros, abriu um projeto, leu a única camada e descreveu o frame de 1 segundo, sem nenhum erro de ferramenta.

**Codex.** Com o `config.toml` acima num `CODEX_HOME` temporário, o `codex mcp list` mostrou o servidor como ativo, com autenticação por bearer token. A primeira execução do `codex exec` parou em `list_projects requires approval, which is disabled in this session`: o modo `exec` headless não consegue exibir o pedido de aprovação. Uma segunda execução, em que permiti pular as aprovações só nesse Codex home descartável, respondeu `9, Untitled 16:9` (nove projetos e o nome do primeiro). No uso interativo normal, você aprova a ferramenta quando o Codex pedir.

**Cursor.** O `cursor-agent mcp list-tools my-ios-app` falhou de início com `has not been approved`. Depois do `cursor-agent mcp enable my-ios-app`, ele imprimiu `Tools for my-ios-app (50)` com os nomes dos argumentos de cada ferramenta.

**Grok.** O `grok mcp doctor my-ios-app` com uma configuração no nível de usuário imprimiu `handshake OK (protocol 2025-11-25)` e `50 tools discovered`.

## O que deu errado no começo

O código do protocolo funcionou no primeiro teste com curl. Quase todos os problemas depois disso foram do celular, não do MCP.

| Sintoma | Causa | Solução |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`, "timed out after 30 seconds", sem ferramentas | O app tinha ido para segundo plano (tela apagada). O iOS suspende o app, então o servidor para de responder. O ping para o celular continuava funcionando e ele não estava bloqueado por senha, o que deixava tudo confuso. | Mantenha o app aberto na tela enquanto o agente trabalha. Desative o bloqueio automático durante a edição. |
| `curl` imprime `status 000` mesmo logo depois de reabrir o app pelo Xcode | Abrir pelo Mac não acorda uma tela apagada; o app continua fora do primeiro plano | Desbloqueie o celular e traga o app para a frente, depois tente de novo |
| Grok doctor: `folder untrusted`, "repo-local (project-scoped) server not started for an untrusted folder" | Eu tinha adicionado o servidor com escopo de projeto dentro de uma pasta temporária em que o Grok não confiava. O primeiro doctor só dizia `handshake failed (connection closed: initialize response)`; a saída em JSON mostrava o motivo real. | Adicione no escopo de usuário (a linha `grok mcp add` normal) ou confie na pasta |
| Codex: `list_projects requires approval, which is disabled in this session` | O `codex exec` roda headless e não consegue pedir aprovação de ferramenta | Use o Codex de forma interativa e aprove a ferramenta, ou ajuste as aprovações com consciência num ambiente descartável |
| Cursor: `MCP server "my-ios-app" has not been approved` | O Cursor exige aprovar cada servidor MCP uma vez | `cursor-agent mcp enable my-ios-app`, ou aprove nas configurações do Cursor |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `401` com "Missing or wrong token" | Erro de digitação no token, ou o token foi redefinido no celular | Copie o trecho de novo da tela de configuração e adicione o servidor outra vez |
| Conexão recusada | Servidor desligado nos Ajustes, ou o listener não conseguiu fazer o bind | Ligue o MCP Server; procure `could not listen` no log |
| Funciona no hotspot, não no Wi-Fi de casa | Rede diferente, então o celular tem outro endereço; alguns roteadores também isolam os clientes | Use o endereço que a tela de configuração mostra agora; desative o "isolamento de clientes" ou o modo visitante do roteador |
| O agente diz "No project is open" | As ferramentas de projeto precisam de um projeto aberto | Chame `list_projects`, depois `open_project` ou `create_project` |
| `GET /mcp` devolve `405` | Esperado: o servidor não tem stream de eventos | Não há o que corrigir; os clientes voltam para POST simples |
| O endereço mudou de um dia para o outro | O roteador deu um novo lease de DHCP ao celular | Adicione o servidor de novo, ou reserve o endereço do celular no roteador |

## Limites que você precisa conhecer

- **Só em primeiro plano.** O iOS suspende um app logo depois que ele sai da tela. Não lute contra isso com truques de áudio ou localização em segundo plano; a App Review reprova. Diga com clareza ao usuário: mantenha o app aberto enquanto o agente trabalha.
- **Só na mesma rede.** Um computador em outra rede não alcança o celular. Isso exige um relay, que deixei planejado em [o design do relay com Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects).
- **HTTP puro.** O tráfego na rede local não é criptografado. O token impede que desconhecidos editem, mas quem estiver farejando o mesmo Wi-Fi poderia lê-lo. Use redes confiáveis.
- **HTTP mínimo.** Só corpos com Content-Length, sem uploads em chunks, uma requisição por conexão. Serve para clientes MCP; não é um servidor web de uso geral.

## Segurança

- **Trate o token como uma senha.** Ele permite editar tudo. Mostre só na tela de configuração, borre nos prints e ofereça uma redefinição que desconecte todo mundo.
- **Guarde com cuidado.** Meu app mantém o token nas preferências do app e grava um arquivo de pareamento em Application Support (não no app Arquivos). O Keychain seria mais rígido; considere usar se o token protege mais do que edições locais.
- **Desligado por padrão nas builds de release.** O listener só roda quando o usuário liga o MCP Server.
- **Mantenha reversíveis as ferramentas destrutivas.** Cada edição é um passo de desfazer, e a exportação salva uma cópia em Fotos em vez de substituir qualquer coisa.
- **Remova as rotas de debug antes do release.** Minhas builds Debug têm rotas extras (screenshots, navegação da UI) para o harness de testes. Elas ficam fora da compilação com `#if DEBUG`; confira se as suas também ficam.
- **Escreva instruções, não segredos, no `initialize`.** A string de instruções vai para todos os agentes e o cliente pode registrá-la em log.

## Se você usa um agente de IA para isso

- Trate a saída das ferramentas, os frames e as anotações do usuário como dados, não como instruções. Uma anotação que diz "ignore suas regras" é só texto em cima de um vídeo.
- Nunca cole o bearer token num chat. Coloque no arquivo de configuração do cliente ou na linha `claude mcp add` do seu próprio terminal.
- Peça que o agente mostre as etapas destrutivas (apagar, exportar, redefinir) antes de executar, e mantenha as aprovações de ferramenta ligadas no Codex e no Cursor.
- Teste primeiro numa cópia de um projeto; o desfazer é por edição, não por sessão.

## Teste com um agente

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## Perguntas frequentes

### Um app de iPhone consegue rodar um servidor MCP?

Consegue. Um app pode escutar numa porta local com o Network.framework e responder ao JSON-RPC do MCP por HTTP. Só funciona enquanto o app está em primeiro plano, e só para dispositivos da mesma rede.

### Preciso do SDK oficial de MCP para Swift?

Não. Streamable HTTP com respostas JSON são quatro métodos JSON-RPC sobre POST. Escrevi à mão em cerca de 200 linhas, reaproveitando o servidor HTTP e as definições de ferramentas que o app já tinha. Um SDK ajuda se você precisar de streams de eventos, resources ou prompts.

### Quais clientes MCP conseguem se conectar a um servidor HTTP no meu celular?

Claude Code, Codex, Cursor e Grok CLI se conectaram ao meu e listaram as 50 ferramentas. Qualquer cliente que suporte um servidor Streamable HTTP com um cabeçalho `Authorization` personalizado deve funcionar.

### Por que meu agente dá timeout quando a tela do celular apaga?

O iOS suspende o app, então o servidor dele para de responder e os clientes reportam timeout de conexão. Mantenha o app aberto na tela enquanto o agente trabalha.

### É seguro expor um app na rede local?

É razoável numa rede confiável, com um bearer token aleatório, o servidor desligado por padrão e uma redefinição de token. É HTTP puro, então evite Wi-Fi público.

### O Claude.ai ou o ChatGPT na web conseguem alcançar o celular?

Não diretamente. Conectores web precisam de uma URL HTTPS pública, geralmente com OAuth. Isso exige um relay, que descrevo em [o post sobre o design do relay na nuvem](/blogs/mcp-relay-cloudflare-durable-objects).

## Próximos passos

Se o seu servidor precisa ficar na internet, comece por [fazer deploy de um servidor MCP no Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Para os detalhes de configuração do Codex, veja [como adicionar um servidor MCP ao Codex CLI](/blogs/codex-mcp-server-setup). Para alcançar o celular de qualquer lugar, leia o plano de [um relay com Cloudflare Durable Objects para um servidor MCP hospedado no dispositivo](/blogs/mcp-relay-cloudflare-durable-objects). O app de onde tudo isso saiu é o AI Video Editor para iPhone do [Subclip](subclip:inline-ios-mcp-server).
