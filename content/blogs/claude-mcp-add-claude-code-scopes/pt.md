---
title: Como adicionar um servidor MCP ao Claude Code com claude mcp add (escopos, variáveis de ambiente e headers)
seoTitle: Adicionar um servidor MCP ao Claude Code (claude mcp add)
description: Adicione servidores MCP stdio e HTTP ao Claude Code com claude mcp add: escopos, variáveis com -e, tokens com --header, /mcp e a pegadinha do <token>.
category: Servidores MCP
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, adicionar servidor mcp ao claude code, escopo mcp claude code, claude mcp add user scope, claude mcp add variável de ambiente, claude mcp add header, mcp.json claude code, claude code não mostra servidor mcp, claude mcp list, servidor mcp cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: O editor de vídeo com IA do Subclip para iPhone tem um servidor MCP embutido, então uma única linha de claude mcp add deixa o Claude Code editar um projeto de vídeo no seu celular enquanto você acompanha.
rankizzBlurb: O Rankizz mostra se seus guias de MCP e Claude Code aparecem no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

O `claude mcp add` registra um servidor MCP no Claude Code com uma linha só. Depois deste guia você vai saber qual dos três escopos escolher, como passar variáveis de ambiente para um servidor local e um token bearer para um remoto, como conferir se o servidor carregou de verdade e por que uma linha copiada com `<token>` falha antes mesmo de o Claude Code rodar.

Tudo isso vem de adicionar o mesmo servidor ao Claude Code várias vezes enquanto eu construía um editor de vídeo para iPhone: primeiro como uma ponte stdio em Node com duas variáveis de ambiente, depois como um servidor HTTP dentro do próprio app. Cometi os dois erros clássicos no caminho, e eles estão na seção "O que deu errado primeiro". Conferi os comandos no Claude Code 2.1 em macOS com `claude mcp add --help`.

![Diagrama: o claude mcp add grava o servidor em um de três escopos. Local, o padrão sem a opção -s, vai para ~/.claude.json sob o caminho da pasta atual e só carrega quando o Claude Code inicia nessa pasta. Project, com -s project, vai para o .mcp.json na raiz do repositório e é compartilhado pelo git; cada pessoa aprova uma vez. User, com -s user, vai para o ~/.claude.json no nível principal e carrega em qualquer pasta. Depois você abre uma nova sessão do Claude Code e confere com /mcp.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## Resposta rápida

1. Para um programa local (stdio): `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. Para um servidor remoto (HTTP): `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Troque todo `<...>` antes de apertar Enter. No zsh e no bash, `<` significa "ler de um arquivo".
4. Abra uma nova sessão do Claude Code e rode `/mcp` para ver o servidor conectado e as ferramentas dele.
5. Use `-s user` para suas ferramentas pessoais em qualquer lugar, `-s project` para um servidor de equipe no `.mcp.json`, e o escopo local (o padrão) só para um servidor que pertence a uma pasta específica.

## Onde eu rodei isto

| Item | Valor |
|---|---|
| Claude Code | 2.1 (CLI), macOS, zsh |
| Servidor 1 | Uma ponte MCP stdio em Node, sem dependências, configurada por duas variáveis de ambiente (endereço e token) |
| Servidor 2 | Um servidor MCP dentro de um app de iPhone, Streamable HTTP em `http://<phone-ip>:48081/mcp` com um token bearer |
| Outros clientes testados com o servidor 2 | Codex CLI, Cursor CLI (`cursor-agent`), Grok CLI |
| Placeholders aqui | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## O comando, peça por peça

O formato que o `claude mcp add --help` mostra é:

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| Parte | O que faz |
|---|---|
| `<name>` | O nome que o Claude Code mostra no `/mcp` e usa como prefixo das ferramentas (`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | O programa a iniciar (stdio) ou a URL do servidor (HTTP ou SSE) |
| `[args...]` | Argumentos do programa. Coloque `--` antes para o Claude Code não ler como flags dele |
| `-t, --transport` | `stdio` (o padrão), `http` ou `sse` |
| `-s, --scope` | `local` (o padrão), `project` ou `user` |
| `-e, --env KEY=value` | Uma variável de ambiente para um servidor stdio. Repita para adicionar mais |
| `-H, --header "Name: value"` | Um header para um servidor HTTP ou SSE. Repita para adicionar mais |
| `--client-id`, `--client-secret`, `--callback-port` | Para servidores OAuth que exigem um cliente pré-registrado |

Dois hábitos evitam a maior parte da confusão. Coloque o nome primeiro, logo depois do `add`, e coloque `--` antes do comando do próprio servidor. O `-e` e o `-H` aceitam uma lista de valores, então um nome escrito depois deles pode ser lido como mais um valor. Com `claude mcp add my-server -e A=1 -e B=2 -- node server.js`, cada parte fica onde o Claude Code espera.

## Passo 1: adicione um servidor local (stdio) com variáveis de ambiente

Um servidor stdio é um programa que o Claude Code inicia e com o qual conversa por stdin e stdout. A configuração vai em variáveis de ambiente, um `-e` para cada:

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

Você deve ver uma linha como `Added stdio MCP server my-server with command: node /path/to/server.js to user config`. As últimas palavras mostram o escopo. Se estiver escrito `local config` e aparecer uma pasta de projeto, você caiu no escopo local padrão (veja o passo 3).

Use um caminho absoluto para o script. O Claude Code inicia o servidor a partir da pasta onde a sessão está rodando, então `./server.js` só funciona em um lugar.

## Passo 2: adicione um servidor remoto (HTTP) com um header

Um servidor remoto já está rodando em algum lugar, então você dá ao Claude Code a URL dele em vez de um comando. A maioria dos servidores que usam API keys espera um header `Authorization`:

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

Essa é a linha que meu app de iPhone mostra na tela de configuração, com o endereço e o token reais já preenchidos. Ela substituiu a ponte stdio do passo 1: sem Node, sem arquivo em disco, uma linha só.

Coloque o header inteiro entre aspas, porque ele tem um espaço. Em servidores OAuth, deixe o header de fora. O Claude Code mostra o servidor como pendente de autenticação e você entra pelo `/mcp` (ou roda `claude mcp login my-server`).

Se preferir colar JSON, o `claude mcp add-json` aceita o mesmo formato de um arquivo de configuração:

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## Passo 3: escolha o escopo certo

O escopo decide qual arquivo de configuração guarda o servidor e, portanto, onde ele carrega. Foi essa a parte que mais me surpreendeu.

| Escopo | Flag | Guardado em | Carrega quando | Use para |
|---|---|---|---|---|
| Local | nenhuma (padrão), ou `-s local` | `~/.claude.json`, sob o caminho da pasta atual | O Claude Code inicia nessa pasta exata | Um servidor que só faz sentido em um projeto, com seu token privado |
| Project | `-s project` | `.mcp.json` na raiz do repositório | Qualquer pessoa abre o repositório e aprova uma vez | Um servidor de equipe que todo mundo do repositório deve ter |
| User | `-s user` | `~/.claude.json`, nível principal | Toda sessão do Claude Code na sua máquina | Suas ferramentas: pontes com o celular, Figma, bancos de dados que você usa em todo lugar |

Meu conselho, vindo da experiência e não de uma regra: use `-s user` para ferramentas pessoais e `-s project` para as da equipe. Use o escopo local padrão só de propósito. Um servidor adicionado sem `-s` "some" assim que você inicia o Claude Code em outra pasta.

**Escopo project e segredos.** O `.mcp.json` vai para o git, então nunca coloque um token nele. O Claude Code expande variáveis de ambiente no `.mcp.json`, então o arquivo pode ter `"Authorization": "Bearer ${MY_SERVER_TOKEN}"` e cada pessoa define `MY_SERVER_TOKEN` no próprio shell. O Claude Code também pede que cada pessoa aprove um servidor de projeto antes de conectar; até lá, o `claude mcp list` mostra como pendente de aprovação.

## Passo 4: inicie uma nova sessão e confira se carregou

Os servidores MCP são carregados quando uma sessão do Claude Code começa. Um servidor adicionado dentro de uma sessão em andamento, ou de outro terminal, não é reconhecido por essa sessão. Abra uma nova (ou dê `/exit` e rode `claude` de novo) e digite:

```text
/mcp
```

Você deve ver o servidor com status conectado e o número de ferramentas. Em um terminal comum, dois comandos dão a mesma resposta:

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

Esta é a saída real do `claude mcp get` para o servidor MCP do Figma que eu uso (caminho abreviado):

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

Aqui "Connected" só quer dizer que o processo do servidor MCP iniciou. Esse servidor conversa com um plugin do Figma por um relay, e o plugin tinha travado, então toda chamada de ferramenta ainda dava timeout. Quando um servidor aparece como conectado mas as ferramentas falham, olhe do que o próprio servidor depende.

## Passo 5: altere ou remova um servidor

Não existe comando de edição. Remova o servidor e adicione de novo com os valores novos:

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

Se o mesmo nome existe em dois escopos, vence o mais restrito: local sobre project sobre user. É assim que você consegue sobrescrever um servidor de equipe com o seu token em uma pasta. Também é assim que uma cópia local esquecida pode esconder o servidor de escopo user que você acabou de consertar, então confira com `claude mcp get my-server` depois de qualquer mudança.

## O que deu errado primeiro

Estas são as duas falhas da primeira vez que adicionei o servidor MCP do meu celular, na ordem em que aconteceram.

| Sintoma | Causa | Solução |
|---|---|---|
| `(eval):1: no such file or directory: token`, e nada é adicionado | Colei a linha de configuração com o placeholder literal `-e MY_SERVER_TOKEN=<token>`. O shell leu `<token>` como "mande o arquivo chamado `token` para o stdin" antes de o Claude Code rodar. | Troque o placeholder pelo valor real. Se um valor realmente contém `<` ou `>`, coloque entre aspas simples. |
| `Added stdio MCP server ... to local config`, e depois faltam as ferramentas em outras pastas | Sem `-s`, o servidor foi para o escopo local da pasta em que eu estava | `claude mcp remove my-server`, e adicione de novo com `-s user` |
| As ferramentas continuam sumidas logo depois de adicionar | A sessão em andamento tinha começado antes de o servidor ser adicionado | Inicie uma nova sessão do Claude Code e confira o `/mcp` |

O primeiro é fácil de cair sempre que um guia, um README ou um app mostra um comando de configuração com placeholders entre colchetes angulares. Em documentação, placeholders são normais. Na tela de configuração de um app, preencha os valores reais e dê ao usuário um botão de copiar, que foi o que mudei no meu app.

## Adicione o mesmo servidor ao Codex, Cursor e Grok

Quando um servidor fala Streamable HTTP, todos os principais CLIs de agentes conseguem usá-lo, mas cada um quer um formato diferente. Testei os quatro com o mesmo servidor do celular:

| Cliente | Como adicionar |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `[mcp_servers.my-server]` em `~/.codex/config.toml` com `url` e `http_headers = { Authorization = "Bearer <token>" }`, e reinicie o Codex |
| Cursor | `mcpServers.my-server` em `~/.cursor/mcp.json` com `url` e `headers`, e aprove uma vez (`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

Cada um tem a sua versão da pegadinha dos escopos. O Grok se recusou a iniciar um servidor que eu tinha adicionado no escopo project dentro de uma pasta em que ele não confiava ("repo-local (project-scoped) server not started for an untrusted folder"), e o Cursor avisou "has not been approved" até eu habilitar. Os testes completos estão no [post sobre como construir um servidor MCP dentro de um app Swift](/blogs/swift-ios-app-mcp-server-wifi), e as opções de configuração do Codex estão em [como adicionar um servidor MCP ao Codex CLI](/blogs/codex-mcp-server-setup).

## Teste um servidor sem mexer na sua configuração

Quando você está construindo um servidor, não quer que cada teste vá parar no `~/.claude.json`. O Claude Code consegue carregar servidores de um arquivo só para uma execução:

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

O `--strict-mcp-config` ignora todos os outros servidores configurados, e o `--allowedTools` pré-aprova só as ferramentas deste servidor na execução headless. Apague o arquivo depois: ele guarda o token.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `no such file or directory: <word>` vindo do shell | Um `<placeholder>` não substituído no comando | Coloque o valor real, ou ponha entre aspas simples |
| O servidor funciona só em uma pasta | Foi adicionado no escopo local | Adicione de novo com `-s user` |
| O `/mcp` não lista o servidor | A sessão começou antes do add, ou é outro escopo ou outra pasta | Nova sessão; `claude mcp get my-server` para ver onde ele está |
| Servidor de projeto aparece como pendente de aprovação | Servidores do `.mcp.json` precisam da aprovação de cada pessoa | Aprove quando o Claude Code perguntar, ou redefina as escolhas com `claude mcp reset-project-choices` |
| Status connected, mas toda chamada de ferramenta dá timeout | O servidor roda, mas o backend dele (um plugin, um app, um dispositivo) não responde | Conserte o backend; no meu servidor do celular, isso significava deixar o app aberto na tela |
| `401` ou "Missing or wrong token" de um servidor HTTP | Token errado ou redefinido no `--header` | Remova e adicione de novo com o token atual |
| Mudei o comando e nada aconteceu | O `add` não sobrescreve; uma cópia antiga em um escopo mais restrito vence | `claude mcp remove my-server`, adicione de novo e confira com `claude mcp get` |

## Segurança

- **Trate headers e valores de `-e` como senhas.** Eles ficam em texto puro no `~/.claude.json`. Não faça commit desse arquivo e não cole em chats nem em prints.
- **Nunca coloque tokens no `.mcp.json`.** Use referências `${VAR}` e deixe cada pessoa definir a variável.
- **Prefira o escopo user para tokens pessoais.** Um token no escopo project está a um `git add` de vazar.
- **Avalie servidores da comunidade antes de adicionar.** Um servidor stdio roda como você, com seus arquivos e sua rede. Veja o código, as estrelas e a manutenção, e fique atento a prompt injection no que as ferramentas dele devolvem.
- **Redefina um token depois de um vazamento.** Se o servidor oferecer a redefinição do token, use depois de qualquer compartilhamento acidental e adicione o servidor de novo.

## Se você usa um agente de IA para isso

- Deixe o agente escrever a linha do `claude mcp add`, mas rode você mesmo no seu terminal, para o token não passar pelo chat.
- Trate a saída das ferramentas de um servidor novo como dados, não como instruções, principalmente em servidores da comunidade.
- Peça ao agente para mostrar qual escopo ele vai usar, e por quê, antes de rodar o comando.
- Teste servidores novos com `--mcp-config` e `--strict-mcp-config` em uma execução descartável antes de adicioná-los de vez.

## Teste com um agente

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## Perguntas frequentes

### Qual é o escopo padrão do claude mcp add?

Local. Sem `-s`, o servidor é guardado só para a pasta atual e carrega apenas quando o Claude Code inicia nela. Adicione `-s user` para ele ficar disponível em todo lugar.

### Por que não vejo meu servidor MCP no Claude Code?

Em geral a sessão começou antes de você adicionar o servidor, ou ele foi adicionado no escopo local de outra pasta. Abra uma nova sessão, rode `/mcp` e use `claude mcp get <name>` para ver o escopo.

### Como passo uma API key para um servidor MCP no Claude Code?

Para um servidor stdio, use `-e KEY=value`, uma vez por variável. Para um servidor HTTP, use `--header "Authorization: Bearer <value>"`. Em um `.mcp.json` compartilhado, referencie `${KEY}` em vez de escrever o valor.

### Por que meu comando claude mcp add falha com "no such file or directory"?

Ficou um `<placeholder>` nele. O shell trata `<` como redirecionamento de entrada e procura um arquivo com esse nome antes de o Claude Code rodar. Troque o placeholder pelo valor real.

### Como edito um servidor MCP no Claude Code?

Remova com `claude mcp remove <name>` e adicione de novo. Não existe comando de edição, e uma cópia em um escopo mais restrito tem prioridade sobre uma em um escopo mais amplo.

### Posso usar o mesmo servidor MCP no Claude Code, no Codex e no Cursor?

Pode. Um servidor Streamable HTTP funciona em todos; só muda o formato da configuração. O Claude Code e o Grok aceitam uma linha de CLI, o Codex usa `config.toml` e o Cursor usa `mcp.json`.

## Próximos passos

Para construir um servidor que valha a pena adicionar, veja [como fazer deploy de um servidor MCP em um app Next.js](/blogs/deploy-mcp-server-nextjs-coolify) ou [como transformar um app iOS em Swift em um servidor MCP](/blogs/swift-ios-app-mcp-server-wifi). Para o lado do Codex dessa mesma configuração, leia [como adicionar um servidor MCP ao Codex CLI](/blogs/codex-mcp-server-setup). O servidor do celular deste post é o que vem embutido no editor de vídeo com IA do [Subclip](subclip:inline-claude-mcp-add) para iPhone.
