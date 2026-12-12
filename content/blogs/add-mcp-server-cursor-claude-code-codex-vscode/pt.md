---
title: Como criar um botão de conexão com um clique para Claude Code, Codex, Cursor e VS Code
seoTitle: Como adicionar um servidor MCP ao Cursor, Codex e VS Code
description: Onde Claude Code, Codex, Cursor, VS Code e Claude Desktop guardam servidores MCP, e como criar um botão Connect que mescla, remove e testa com segurança.
category: Servidores MCP
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: adicionar servidor mcp no cursor
keywords: [adicionar servidor mcp no cursor, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, instalar mcp com um clique, onde fica a config mcp no mac, botão conectar servidor mcp, mesclar config mcp]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS e servidor MCP, então um fluxo de Connect com um clique como este é como as ferramentas dele chegam ao Claude Code e ao Cursor.
rankizzBlurb: O Rankizz acompanha se seus guias de configuração de MCP rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para adicionar um servidor MCP no Cursor, coloque uma entrada em `"mcpServers"` no `~/.cursor/mcp.json` (todos os projetos) ou no `.cursor/mcp.json` (um projeto só). Um servidor remoto precisa de uma `"url"` e, se usar token, de `"headers"`. Claude Code, Codex, VS Code e Claude Desktop guardam a mesma ideia cada um num arquivo e num formato diferente, e é por isso que vale a pena criar um botão "Connect" no seu app: um clique e a ferramenta de IA do usuário já pode usar o seu servidor.

Este guia mostra o arquivo de config e o formato de cada ferramenta (conferidos na documentação delas) e depois como um botão Connect pode escrever esses arquivos sem quebrar nada: mesclar em vez de sobrescrever, fazer backup, recusar arquivos que não consegue ler, remover direitinho e testar com um handshake MCP de verdade. O código vem do [Mirror Howl](https://github.com/proSamik/mirror-howl), meu app open source para Mac (AGPL-3.0), cujo painel Settings, Agent faz isso para o servidor MCP embutido. Os arquivos são `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift` e `Apps/MirrorHowlMac/AgentClientsView.swift`. A [página do projeto Mirror Howl](/projects/mirror-howl) tem capturas de tela, recursos e todos os downloads num lugar só.

```app-card
mirror-howl
```

![Lista de dispositivos do Mirror Howl num Mac: um iPhone pareado compartilhando a tela, um iPad conectado e dois celulares Android realme narzo N53, um não conectado e outro compartilhando a tela e sendo exibido, cada um com um botão Webcam, Start ou Stop Sharing e Open, com Pair New Device e a engrenagem de ajustes no topo.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Diagrama: Connect com um clique. Settings, Agent, com Connect, Test, Remove e New Token, vai para cinco ferramentas. Claude Code: roda claude mcp add --transport http --scope user. Codex: ~/.codex/config.toml com uma tabela [mcp_servers.mirror-howl] contendo url e http_headers. Cursor: ~/.cursor/mcp.json com mcpServers, url e headers. VS Code: User/mcp.json com servers, type http, url e headers. Claude Desktop: claude_desktop_config.json com uma ponte npx mcp-remote por stdio. Toda escrita é segura: outros servidores e chaves são mantidos, um .mirror-howl-backup é salvo, o arquivo é substituído de forma atômica com modo 600 e JSON com comentários nunca é escrito. O Test roda initialize e tools/list com a URL e o token salvos.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## Resposta rápida

Adicione um servidor MCP remoto (HTTP) com bearer token em cada ferramenta assim. Troque `my-server`, a URL e `<token>`.

**Cursor**, `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**, o `mcp.json` do usuário (Command Palette, **MCP: Open User Configuration**):

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**, `~/.codex/config.toml`:

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**, pela CLI (escopo user = todos os projetos):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, pela ponte `mcp-remote`:

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

Depois reinicie ou recarregue a ferramenta (detalhes de cada uma abaixo).

## Onde eu testei

| Item | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| App | Mirror Howl 0.4.0, servidor MCP em `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (conectado pelo botão Connect) |
| Outras ferramentas | Codex, Claude Desktop, Cursor e VS Code aparecem como Not connected neste Mac; os formatos vêm do código, dos testes unitários e da documentação de cada ferramenta |
| Placeholders | `<token>`, `my-server`, `MY_SERVER_AUTH` |

Não cliquei em Connect para Cursor, VS Code, Codex ou Claude Desktop neste Mac, porque isso mudaria os arquivos de config do próprio usuário. O comportamento deles abaixo vem do código-fonte e dos testes unitários em `AgentClientsTests.swift`, que rodam numa pasta home temporária.

## Onde cada ferramenta guarda os servidores MCP

| Ferramenta | Arquivo (macOS) | Chave de topo | Entrada de servidor remoto | Recarregar |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json` (global), `.cursor/mcp.json` (projeto) | `mcpServers` | `url`, `headers` opcional | Settings, MCP; ative lá se estiver desligado |
| VS Code | `mcp.json` do usuário (MCP: Open User Configuration), `.vscode/mcp.json` (workspace) | `servers` | `type: "http"`, `url`, `headers` opcional | MCP: List Servers, inicie o servidor |
| Codex | `~/.codex/config.toml` (ou `$CODEX_HOME/config.toml`) | tabelas `[mcp_servers.<name>]` | `url`, mais `http_headers` ou `bearer_token_env_var` | Nova sessão; `/mcp` lista o servidor |
| Claude Code | `~/.claude.json` (escopos local e user), `.mcp.json` (escopo project) | gerenciado pelo `claude mcp` | `--transport http <name> <url> --header` | Nova sessão; `/mcp` lista o servidor |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | um comando (stdio); servidores remotos por uma ponte como o `mcp-remote` | Feche e abra de novo |

Notas da documentação de cada ferramenta, para o seu botão bater com elas:

- **Cursor**: a documentação manda criar `~/.cursor/mcp.json` na sua pasta home para ter as ferramentas em todo lugar, ou `.cursor/mcp.json` num projeto. Servidores remotos usam `url` com um objeto `headers` opcional.
- **VS Code**: o formato gerenciado pelo editor usa `"servers"`, com `"type": "http"`, `"url"` e `"headers"` opcional. **MCP: Open User Configuration** abre o `mcp.json` do perfil; num Mac com o perfil padrão, é `~/Library/Application Support/Code/User/mcp.json`, que é onde o Mirror Howl escreve. A documentação de MCP do VS Code está mudando rápido: a referência atual também descreve arquivos de config mais novos do Copilot (`~/.copilot/mcp-config.json` e `.mcp.json`, que usam `mcpServers`) e diz que o harness local que lê `.vscode/mcp.json` está obsoleto para novas configurações do Copilot. Confira a referência atual antes de publicar.
- **Codex**: cada servidor é uma tabela `[mcp_servers.<server-name>]`. Servidores Streamable HTTP precisam de `url`; `bearer_token_env_var` dá o nome de uma variável de ambiente com o bearer token do `Authorization`, e `http_headers` guarda valores fixos de header. `CODEX_HOME` muda a pasta inteira de lugar. `codex mcp add <name> --url <url>` adiciona um servidor pela linha de comando.
- **Claude Code**: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. Os escopos local (o padrão) e user ficam em `~/.claude.json`; o escopo project vai para `.mcp.json` no projeto. Falei dos escopos em [claude mcp add e seus escopos](/blogs/claude-mcp-add-claude-code-scopes).
- **Claude Desktop**: o arquivo de config é `~/Library/Application Support/Claude/claude_desktop_config.json` (Settings, Developer, Edit Config), com entradas em `mcpServers` que iniciam comandos locais. Para um servidor remoto, o pacote `mcp-remote` faz a ponte de stdio para HTTP. O README dele coloca o header numa variável de ambiente sem espaços em volta dos dois-pontos (`"Authorization:${AUTH_HEADER}"`), porque alguns clientes não escapam espaços dentro de `args` quando iniciam o `npx`.

Para o Codex em mais detalhe, veja [configuração de servidor MCP no Codex](/blogs/codex-mcp-server-setup).

## Como é o botão Connect

O painel Settings, Agent do Mirror Howl lista as cinco ferramentas, cada uma com seu estado e um botão: **Connect** quando não está conectada, **Test** e **Remove** quando está, **Update** quando o token salvo é antigo.

![Painel Settings, Agent do Mirror Howl: servidor MCP Running em http://127.0.0.1:48300/mcp; Connect AI tools com Claude Code Connected e os botões Test e Remove, e Codex, Claude Desktop, Cursor e VS Code Not connected com botões Connect; uma nota dizendo que o Connect escreve este servidor e o token nas configurações da própria ferramenta, mantém todo o resto e salva um backup ao lado do arquivo (.mirror-howl-backup), e que New Token atualiza todas as ferramentas conectadas.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

Os estados de cada linha vêm de uma verificação de status por ferramenta:

| Estado | Significado | Botão |
|---|---|---|
| Connected | Existe uma entrada para este servidor com o token atual | Test, Remove |
| Connected, precisa do token novo | Existe uma entrada com um token antigo | Update, Remove |
| Not connected | A ferramenta está instalada, sem entrada | Connect |
| Not installed | Nenhum app, CLI ou pasta de config encontrado | Connect (desativado para o Claude Code sem a CLI) |
| Config not readable | O arquivo tem comentários ou não é JSON válido | nenhum, mais o erro |

"Instalado" é detectado por ferramenta: a CLI `claude` para o Claude Code; `codex`, `Codex.app` ou `~/.codex` para o Codex; `Claude.app` ou a pasta dele em Application Support para o Claude Desktop; `Cursor.app` ou `~/.cursor` para o Cursor; `Visual Studio Code.app` ou `~/Library/Application Support/Code` para o VS Code.

## Regra 1: ache a "nossa" entrada pelo nome ou pelo endereço

As pessoas adicionam servidores na mão com nomes próprios. Se o seu botão só procura `my-server`, ele vai criar uma segunda entrada do lado da entrada `phone` do usuário, que aponta para a mesma URL. O Mirror Howl considera uma entrada sua quando o nome é um dos nomes conhecidos ou quando o texto da entrada aponta para o endereço local dele, em qualquer forma de escrever loopback:

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

No Connect, a primeira entrada que bate mantém o nome e recebe a URL e o token novos; duplicatas são removidas. O teste unitário `anEntryUnderAnotherNameIsUpdatedNotDuplicated` começa com duas entradas, `phone` (localhost, token antigo) e `mirror_howl`, e termina com uma entrada só, `phone`, com o token atual.

A mesma verificação alimenta o "Connected, precisa do token novo": uma entrada só está atualizada se o texto dela contém o token atual.

## Regra 2: mescle, mantenha a ordem, mantenha os números como estão

Um arquivo de config é do usuário. Seu botão deve mudar exatamente uma entrada e deixar todos os outros bytes em paz sempre que possível. O `ConfigJSON` do Mirror Howl é um tipo JSON pequeno feito para isso:

- Objetos mantêm a ordem das chaves (um array de pares, não um dicionário).
- Números mantêm o texto exato, então `1.50` continua `1.50` e `1e3` continua `1e3`.
- É JSON estrito: um arquivo com comentários (JSONC) não é lido e, portanto, nunca é reescrito.
- A saída é formatada com dois espaços e uma quebra de linha final, como essas ferramentas escrevem.

O teste unitário `cursorKeepsOtherServersAndSettingsInOrder` parte deste `~/.cursor/mcp.json`:

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

Depois do Connect, as chaves de topo continuam `theme`, `mcpServers`, `zeta` nessa ordem, os servidores são `other` e depois `mirror-howl`, `"timeout": 1.50` e `"zeta": 1e3` não mudam, e o arquivo continua sendo lido pelo próprio `JSONSerialization` da Apple. Depois do Remove, `mcpServers` volta a ter só `other`.

Para o Codex, a mesma ideia vale para TOML. O Mirror Howl não faz parse do arquivo inteiro; ele acha as tabelas `[mcp_servers.NAME]` (e as subtabelas, como `[mcp_servers.NAME.env]`) como intervalos de linhas e mexe só nelas. O teste `codexTomlKeepsEverythingElse` usa este arquivo:

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

O Connect adiciona este bloco no final e não toca em nada acima dele (o teste confere que o arquivo novo começa com o texto original):

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

Um token novo substitui o bloco em vez de adicionar um segundo, e o Remove devolve o arquivo original mais uma quebra de linha final.

## Regra 3: faça backup, escreva de forma atômica, mantenha as permissões

Toda escrita passa por uma função só:

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

Contra o que cada linha protege:

- **Configs com symlink** (repositórios de dotfiles) são escritas onde o link aponta, então o link continua existindo.
- **Um backup ao lado do arquivo** (`mcp.json.mirror-howl-backup`) deixa o usuário desfazer na mão.
- **Substituição atômica** significa que um crash nunca deixa meio arquivo.
- **Permissões:** um arquivo existente mantém o modo; um arquivo novo fica `0600`, legível só pelo dono, porque contém um token. O teste `vsCodeUsesServersWithTypeHTTP` confere que o modo do arquivo novo é `0o600`.

## Regra 4: recuse o que você não consegue ler

Usuários do VS Code costumam deixar comentários no `mcp.json`, e as configurações do Cursor podem ser editadas na mão. Se o seu parser joga os comentários fora, você acabou de apagar as anotações do usuário. O Mirror Howl recusa:

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

A linha mostra "Config not readable" e a seção Set up by hand tem o JSON exato para colar. O teste `aFileWithCommentsIsNeverWritten` confere que o arquivo fica idêntico byte a byte depois e que nenhum backup foi criado.

## Regra 5: deixe a CLI da própria ferramenta cuidar do arquivo dela

O Claude Code guarda muito mais que servidores MCP no `~/.claude.json` e reescreve esse arquivo enquanto roda. Por isso o Mirror Howl nunca escreve nele direto. O Connect remove as entradas dele no escopo user com `claude mcp remove <name> --scope user` e depois roda:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

O Remove roda `claude mcp remove mirror-howl --scope user`. O status ainda lê `~/.claude.json` para mostrar o estado. A CLI é encontrada pelo `PATH` do login shell (apps abertos pelo Finder não recebem esse `PATH`), mais as pastas de instalação de sempre, como `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` e `/usr/local/bin`. Se não existe `claude`, a linha diz Not installed e o Connect fica desativado. No meu Mac, depois do Connect:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## Regra 6: o Claude Desktop precisa de uma ponte

O Claude Desktop inicia servidores locais como comandos, então um servidor HTTP precisa de uma ponte stdio. O Mirror Howl escreve uma entrada `mcp-remote` com o caminho completo do `npx` que encontrou, o header numa variável de ambiente e sem espaço depois dos dois-pontos, como o `mcp-remote` documenta:

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

Se o `npx` não é encontrado, a linha avisa "Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first." (o Claude Desktop inicia a conexão com Node.js, que não foi encontrado; instale o Node.js primeiro). Depois do Connect, o usuário precisa fechar e abrir o Claude Desktop de novo.

## Regra 7: teste com um handshake de verdade, usando o que foi salvo

Um "Connected" verde só prova que um arquivo foi escrito. O **Test** lê de volta a URL e o header `Authorization` da config da própria ferramenta (a tabela TOML no Codex, os args e o env do `mcp-remote` no Claude Desktop, `url` e `headers` nas outras) e faz o que a ferramenta vai fazer:

1. `initialize` com a versão de protocolo `2025-06-18` e o nome de cliente `mirror-howl-connection-test`.
2. `tools/list`, contando as ferramentas.

As mensagens que ele pode mostrar são específicas:

- "Works: Claude Code can use 29 Mirror Howl tools." (funciona: o Claude Code pode usar 29 ferramentas do Mirror Howl)
- "The saved token is old. Click Update to save the current one." (HTTP 401 ou 403; o token salvo é antigo)
- "Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update." (o Mirror Howl não respondeu; se a porta mudou, clique em Update)
- "Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again." (falta o Node.js)
- "Not connected yet. Click Connect first." (ainda não conectado)

Foi isto que o Test mostrou no meu Mac. A linha de status do próprio servidor também percebeu o cliente de teste, "mirror-howl-connection-test connected, last tool: launch_app":

![Painel Settings, Agent do Mirror Howl depois de clicar em Test no Claude Code: a linha do servidor diz mirror-howl-connection-test connected, last tool launch_app, e embaixo de Claude Code, Connected, a mensagem Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

Dá para fazer a mesma checagem na mão com `curl`. Sem token, o servidor responde 401 com uma mensagem dizendo ao usuário onde encontrar o token:

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## Regra 8: troque o token em todo lugar

Quando o usuário clica em **New Token** (ou a porta muda), toda ferramenta que estava conectada com os valores antigos é conectada de novo com os novos, e a linha dela diz "Updated with the new token." (atualizado com o token novo). Sem isso, trocar um token vazado quebra todos os agentes sem avisar. O teste `codexTomlKeepsEverythingElse` confere que um token trocado substitui o bloco do Codex em vez de adicionar um segundo.

## Regra 9: sempre ofereça "Set up by hand"

Nem todo usuário roda uma das cinco ferramentas, e alguns guardam as configs num repositório. Embaixo dos botões, Set up by hand tem um seletor (as cinco ferramentas mais "Other (stdio)") e o texto exato para colar. O token aparece escondido na tela como `<token>` até alguém clicar em **Show Token**, e o **Copy** sempre copia o valor real. Para clientes só com stdio, ele oferece o proxy Node sem dependências do repositório:

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

O README lista tudo isso em [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Faça o seu: um checklist

1. Uma função por ferramenta que devolve o caminho da config, respeitando overrides como `CODEX_HOME`.
2. Uma verificação de status: instalada, conectada (pelo nome ou pelo endereço), atualizada (o token bate), legível.
3. Connect: ler, fazer parse estrito, atualizar a primeira entrada que bate ou adicionar uma, remover duplicatas, escrever com backup, substituição atômica e permissões seguras.
4. Use a CLI da ferramenta quando ela é dona do arquivo (Claude Code).
5. Remove: tire todas as suas entradas, e nada mais.
6. Test: leia de volta o que foi salvo, `initialize`, `tools/list`.
7. Reconecte tudo quando o token ou a porta mudar.
8. Testes unitários numa pasta home temporária para cada formato, incluindo um arquivo com comentários, um symlink e uma entrada duplicada.
9. Um texto de configuração manual para todo o resto.

## Solução de problemas

| Erro ou sintoma | Causa | Solução |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | JSONC ou erro de sintaxe na config | Cole a entrada de Set up by hand ou tire os comentários |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | Não há `claude` no `PATH` do login nem nas pastas de sempre | Instale o Claude Code e clique em Refresh |
| `Claude Code could not add the server: ...` | A CLI devolveu um erro | Rode o mesmo `claude mcp add` no Terminal para ver a mensagem completa |
| `The saved token is old. Click Update to save the current one.` | O token foi trocado | Clique em Update |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | Sem `npx` | Instale o Node.js |
| A linha diz Connected, mas a ferramenta não lista o servidor | A ferramenta não recarregou | Nova sessão do Claude Code ou do Codex; abra o Claude Desktop de novo; no Cursor, Settings, MCP; no VS Code, MCP: List Servers |
| `{"error":"Missing or wrong token. ..."}` vindo do `curl` | Header `Authorization` ausente ou errado | Copie o token em Settings, Agent |

## Segurança

- **A config guarda um token.** Arquivos novos ficam `0600`. Não faça commit de `mcp.json`, `.mcp.json` ou `config.toml` com token dentro; em arquivos de projeto, prefira variáveis de ambiente (`bearer_token_env_var` no Codex, `${input:...}` ou referências a env onde a ferramenta aceita).
- **Só loopback.** O servidor do Mirror Howl escuta em `127.0.0.1`. Um botão Connect para um servidor na rede deve usar HTTPS e um token com escopo limitado.
- **Faça backup e avise o usuário.** A nota embaixo da lista diz exatamente o que o Connect escreve e onde fica o backup.
- **Troque o token se vazar.** New Token atualiza todas as ferramentas conectadas com um clique.

## Se você usa um agente de IA para isso

Agentes são bons em editar esses arquivos, e também em estragar esses arquivos. Peça a versão segura:

- "Me mostre o diff antes de escrever o `~/.cursor/mcp.json`; mantenha todos os outros servidores e chaves."
- "Se o arquivo tiver comentários, pare e me dê a entrada para colar."
- "Coloque o token numa variável de ambiente, não num arquivo de projeto."
- Nunca cole o token no chat; deixe o app ou a CLI escrever.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## Perguntas frequentes

### Como adiciono um servidor MCP no Cursor?

Adicione uma entrada em `"mcpServers"` no `~/.cursor/mcp.json` para todos os projetos, ou no `.cursor/mcp.json` de um projeto. Um servidor remoto precisa de `"url"` e, se tiver token, de `"headers": {"Authorization": "Bearer <token>"}`. Depois confira nas configurações de MCP do Cursor.

### Onde fica o mcp.json do VS Code no Mac?

Abra pelo Command Palette, MCP: Open User Configuration. Com o perfil padrão, ele fica em `~/Library/Application Support/Code/User/mcp.json`. Servidores de workspace vão em `.vscode/mcp.json`. O VS Code usa a chave `servers` e `"type": "http"` para servidores remotos.

### Como adiciono um servidor MCP HTTP no Codex?

Adicione uma tabela `[mcp_servers.<name>]` ao `~/.codex/config.toml` com `url` e, para o token, `bearer_token_env_var` ou `http_headers`. Ou rode `codex mcp add <name> --url <url>`.

### Por que não escrever direto no ~/.claude.json?

O Claude Code é dono desse arquivo e guarda nele muito mais que servidores MCP. Use `claude mcp add --scope user` e `claude mcp remove`, e leia o arquivo só para mostrar o status.

### O Claude Desktop aceita servidores MCP remotos no arquivo de config?

O arquivo de config inicia comandos locais. Para chegar a um servidor HTTP a partir dele, use uma ponte como o `mcp-remote` iniciado com `npx`, com o header passado por uma variável de ambiente.

### Como evito quebrar a config de um usuário?

Faça parse estrito e recuse arquivos com comentários, mude só a sua entrada, mantenha a ordem das chaves e o texto dos números, faça backup do arquivo antigo, substitua de forma atômica e mantenha as permissões. Depois teste com um `initialize` e um `tools/list` de verdade.

## Próximos passos

Veja o servidor MCP completo do Mirror Howl em [O que é um servidor MCP mobile?](/blogs/what-is-mobile-mcp-server) e baixe o app na [última release](https://github.com/proSamik/mirror-howl/releases/latest) ou na [página do projeto](/projects/mirror-howl). Para mais detalhes de cada ferramenta, leia [claude mcp add e seus escopos](/blogs/claude-mcp-add-claude-code-scopes) e [configuração de servidor MCP no Codex](/blogs/codex-mcp-server-setup).

Se você gravar uma demo curta do seu botão Connect, o [Subclip](subclip:inline-demo-recording) é um editor de vídeo com IA com app para macOS que transforma a gravação de tela num clipe. E se você documentar a configuração do seu servidor MCP, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se o guia rankeia para termos como "adicionar servidor mcp no cursor" e é citado por buscas com IA.
