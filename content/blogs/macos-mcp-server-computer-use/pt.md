---
title: Como configurar um servidor MCP de macOS para a IA usar seu Mac
seoTitle: Como configurar um servidor MCP de macOS com IA
description: Instale um servidor MCP de macOS, libere Acessibilidade e Gravação de Tela, conecte ao Claude Code ou Cursor e veja se dá para embutir um em um app Electron.
category: Servidores MCP
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: servidor mcp macos
keywords: [servidor mcp para mac, computer use macos mcp, mcp server para mac, api de acessibilidade macos mcp, peekaboo mcp, servidor mcp electron]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP e tem app para macOS, então dá para transformar a gravação de tela de um agente em uma demo ou um clipe de bug limpo.
rankizzBlurb: O Rankizz acompanha palavras-chave e mostra se um guia como este ranqueia e é citado pelas buscas com IA, por app web, API REST e MCP.
---

Ao final deste guia, você terá um servidor MCP de macOS rodando no seu Mac, com as permissões de privacidade certas, conectado ao Claude Code ou ao Cursor, para que um agente consiga ler a tela, clicar, digitar e inspecionar a interface dos apps. Você também vai saber onde esses servidores deixam de funcionar e se dá para embutir um dentro de um app Electron.

Uma nota sobre as fontes. Eu ainda não rodei exatamente essa configuração. Os comandos abaixo vêm do README de cada projeto, conferido em 2026-11-17. Onde a documentação oficial não dizia nada, eu aviso.

![Diagrama: o Claude Code ou o Cursor fala MCP via stdio com o servidor macos-mcp, iniciado com uvx macos-mcp serve. Dentro de uma caixa TCC, com a permissão dada ao app que o inicia, como Terminal ou Cursor, o servidor usa Accessibility para clicar, digitar e ler a árvore de UI, e Screen Recording para as capturas de tela, controlando apps do Mac como TextEdit e Finder. Uma seta "blocked" aponta para campos de senha e diálogos de autenticação que ele não consegue controlar. Teste com um usuário descartável ou uma VM.](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## Resposta rápida

Um servidor MCP de macOS é um processo local que dá a um agente de IA ferramentas de desktop (captura de tela, clique, digitação, leitura da árvore de acessibilidade) pelo Model Context Protocol. O caminho mais curto:

1. Instale o `uv` e o Python 3.11 ou mais novo.
2. Registre o servidor: `claude mcp add macos-mcp -- uvx macos-mcp serve`.
3. Abra Ajustes do Sistema > Privacidade e Segurança e ative **Acessibilidade** e **Gravação de Tela** para o app que inicia o servidor (seu terminal, o Cursor ou o VS Code).
4. Reinicie esse app e peça ao agente para tirar uma captura de tela e listar as janelas abertas.
5. Para qualquer coisa além de um primeiro teste, use um usuário de macOS descartável ou uma VM.

O passo 2 foi montado a partir do comando stdio do repositório (`uvx macos-mcp serve`). O README traz uma entrada JSON para o Claude Desktop, não uma para o Claude Code.

## O que um servidor MCP de macOS faz

Ele expõe ao agente um conjunto pequeno de ferramentas de desktop. A maioria faz as mesmas três coisas: olhar (capturas e árvore de acessibilidade), agir (mouse, teclado, controle de apps e janelas) e rodar scripts (shell ou AppleScript).

Por baixo há duas APIs. A **API de Acessibilidade** deixa um processo ler elementos da interface e enviar entrada, e o macOS a protege com a permissão de Acessibilidade. A **captura de tela** fica atrás da Gravação de Tela. As duas são aplicadas pelo TCC, o sistema de Transparência, Consentimento e Controle da Apple, e por isso o macOS pede aprovação na primeira vez que uma ferramenta roda.

Servidores baseados em acessibilidade são mais confiáveis do que os que usam só captura de tela. O agente clica no botão chamado "Salvar" em vez de chutar coordenadas de pixel.

## Escolha um servidor MCP de macOS

Não existe um padrão único. Estas são as opções reais que consegui confirmar nos repositórios, cada uma com um escopo diferente.

| Servidor | Abordagem | Instalação (segundo o repositório) | Notas |
|---|---|---|---|
| Microsoft Hybrid Computer Use (`microsoft/Hybrid-Computer-Use`) | Multiplataforma; AXUIElement e ScreenCaptureKit no macOS | Servidor `computer-use`, iniciado com `computer-use mcp` | MIT. Expõe duas ferramentas, `AX` e `GUI`. O guia de configuração é `docs/MCP.md`; não consegui confirmar os passos de permissão do macOS nele |
| CursorTouch `MacOS-MCP` | API de Acessibilidade | `uvx macos-mcp serve` | Python 3.11+ e uv. Ferramentas incluem Snapshot, Click, Type, Scroll, Shortcut, App, Shell. Suporta stdio, SSE e HTTP streamable |
| `macos-computer-use-mcp` (PyPI) | Capturas, entrada, árvore de acessibilidade, OCR e ferramentas por app | `pip install macos-computer-use-mcp` | Python 3.12+. 146 ferramentas na v0.2.0. Permissão faltando não impede a inicialização; as ferramentas retornam erros |
| Peekaboo (`steipete/Peekaboo`) | Captura de tela mais Acessibilidade; também tem CLI e app de Mac | `brew install openclaw/tap/peekaboo` ou o pacote npm `@steipete/peekaboo` (Node 22+) | MIT. O MCP expõe as mesmas ferramentas da CLI. A configuração está em `docs/MCP.md` |
| Servidores de AppleScript / osascript | Scripts via Automação de apps | varia | Bons para apps com suporte a scripts, como Notas ou Finder. Fracos em apps sem dicionário de scripts |

A contribuição da Apple é a infraestrutura, não um servidor: a API de Acessibilidade, o ScreenCaptureKit, o AppleScript e o sistema de permissões. Não encontrei nenhum servidor MCP oficial da Apple para recomendar.

Para testar apps, comece com um servidor focado em acessibilidade (`macos-mcp` ou Hybrid Computer Use). Use um baseado em captura de tela só quando o app expuser poucos dados de acessibilidade.

## Instale o servidor

Instale o uv primeiro, se ainda não tiver, e rode o servidor uma vez para confirmar que ele inicia.

```bash
brew install uv
uvx macos-mcp serve
```

Você deve ver o processo iniciar e ficar esperando no stdin. Desde a v0.3.10, o README diz que iniciar o servidor faz o macOS pedir o consentimento de Acessibilidade. Aperte Ctrl+C para parar.

Para rodar como serviço em segundo plano que inicia no login, o repositório documenta:

```bash
macos-mcp install
macos-mcp uninstall
```

Para servir por HTTP no localhost em vez de stdio:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Mantenha `--host localhost`. Não exponha na sua rede local.

## Libere Acessibilidade e Gravação de Tela

Abra Ajustes do Sistema > Privacidade e Segurança e ative duas entradas para o app que inicia o servidor.

- **Acessibilidade**: mouse, teclado e inspeção da interface.
- **Gravação de Tela**: capturas de tela.

O macOS associa a permissão ao app que iniciou o processo, não ao script Python. Se o Claude Code roda dentro do Terminal, libere o Terminal. Se roda dentro do Cursor, libere o Cursor. O README também lista Python e uv para Acessibilidade. Feche e reabra o app depois de liberar; o macOS costuma precisar reiniciar o processo para a nova permissão valer.

Se você não tem certeza do que aconteceu, o comando de reset é `tccutil reset ScreenCapture` (e `tccutil reset Accessibility`). Ele só limpa os pedidos para o macOS perguntar de novo. Não concede nenhuma permissão.

## Conecte ao Claude Code ou ao Cursor

O Claude Code resolve com um comando de uma linha. Use `--scope user` para deixá-lo disponível em todos os projetos.

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

O Cursor e o Claude Desktop usam JSON. O README traz esta entrada para o Claude Desktop (`~/Library/Application Support/Claude/claude_desktop_config.json`); o Cursor lê o mesmo formato `mcpServers` no arquivo de configuração de MCP dele.

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

Reinicie o cliente depois de editar. Você deve ver `macos-mcp` listado como conectado.

Se você também controla uma VM Windows, dê a cada entrada o nome do destino, como `macos-local` e `windows-vm`, para o agente escolher a certa. O lado Windows está em [como rodar o Windows-MCP em uma VM UTM](/blogs/windows-mcp-server-for-mac-utm-vm) e o lado Linux em [controle de desktop Linux com MCP](/blogs/linux-mcp-server-ubuntu-desktop-control).

## Teste com um agente

Comece com pedidos só de leitura e depois uma ação inofensiva. Cole isto:

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

Você deve receber a descrição da captura, uma lista de janelas e o TextEdit mostrando seu texto. Se a captura vier vazia ou a ferramenta der erro, vá para Solução de problemas.

Se quiser revisar ou compartilhar a execução, o [Subclip](subclip:inline-test-recording) é um editor de vídeo com IA que conecta servidores MCP e tem app para macOS, ótimo para cortar uma gravação de tela em um clipe curto.

## Saiba o que os agentes conseguem e não conseguem fazer

Agentes dominam boa parte da interface comum dos apps: menus, botões, campos de texto, gerenciamento de janelas, área de transferência e apps com suporte a scripts. Eles travam em pontos específicos.

- **Campos de entrada seguros.** Campos de senha ativam a entrada segura de eventos, e o macOS bloqueia teclas sintéticas ali. O README do `macos-mcp` é direto: "Some specialized input fields may not properly receive keystrokes."
- **Diálogos de autenticação do sistema.** O mesmo README diz que "Cannot interact with system authentication dialogs." Eles rodam em um contexto protegido. Uma pessoa precisa clicar.
- **Apps pouco acessíveis.** Apps com interface desenhada do zero expõem pouco para a API de Acessibilidade, então o agente volta para capturas e coordenadas.
- **Outras permissões.** O `macos-computer-use-mcp` também lista Automação (controle por AppleScript de Calendário, Notas, Mail e afins) e Acesso Total ao Disco para as ferramentas de arquivos. Libere só o que precisar.

## Embuta um servidor MCP de macOS dentro de um app Electron

Sim, dá para distribuir um servidor MCP dentro de um app Electron para ele ser instalado no desktop do usuário, mas faça um servidor enxuto para o seu próprio app em vez de embutir um que controla tudo. Funciona assim.

1. O processo principal do Electron inicia um servidor MCP embutido como processo filho. O servidor fala stdio, ou HTTP apenas em `127.0.0.1`.
2. O cliente MCP do usuário (Claude, Cursor, VS Code) se conecta a ele. Com stdio, o cliente inicia o binário; com HTTP, o usuário adiciona a URL local.
3. As ferramentas que você expõe são específicas do seu app, como `myapp.get_ui_tree`, `myapp.click_element` e `myapp.get_logs`, e não "clique em qualquer lugar da tela".

As permissões são a parte chata. O TCC amarra a concessão à assinatura de código, ao identificador de bundle e ao caminho do app. Se o app não estiver assinado ou a identidade mudar, o macOS o trata como um app novo e pergunta de novo. As fontes que achei dizem que processos filhos normalmente herdam o processo responsável, mas a cadeia pode quebrar, e o bundle ID padrão do helper do Electron é genérico. São relatos de fóruns e de issue trackers, então teste você mesmo.

Para funcionar na prática:

- Assine com uma identidade Developer ID estável e **notarize** o app. Mantenha o bundle ID igual entre atualizações.
- Adicione uma tela de primeiro uso que explique por que você precisa de Acessibilidade e Gravação de Tela antes de o macOS mostrar o pedido.
- Se suas ferramentas só inspecionam a interface do seu próprio app, talvez você não precise de nenhuma das duas permissões. Prefira hooks dentro do app (seu próprio renderer, o protocolo do DevTools ou uma ponte IPC) a controle em nível de sistema.
- Nunca embuta em silêncio um servidor genérico de computer use. Isso entrega o Mac inteiro do usuário a cada agente conectado.

## Solução de problemas

| Erro ou sintoma | Causa | Solução |
|---|---|---|
| A captura vem em branco ou a ferramenta dá erro | Gravação de Tela não liberada para o app que inicia o servidor | Ative em Privacidade e Segurança, feche e reabra o app |
| Cliques e digitação não fazem nada | Acessibilidade não liberada | Ative Acessibilidade para o terminal ou editor, e para Python/uv conforme o README, e reinicie |
| `permission_denied` (Hybrid Computer Use) | Falta permissão do sistema | O repositório diz: "Restore the operating-system permission and restart the provider." |
| A checagem de permissão falha mesmo com o processo pai já tendo acesso | Checagem espúria no `macos-mcp` | Defina `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (rebaixa para um aviso) |
| A digitação funciona mas nada aparece em um campo | Campo de entrada seguro ou especializado | Digite você mesmo, ou use um campo não seguro no teste |
| Não consegue clicar em um pedido de autenticação | "Cannot interact with system authentication dialogs" | Aprove na mão |
| O servidor não inicia | Python ou uv antigo demais | O `macos-mcp` precisa de Python 3.11+, o `macos-computer-use-mcp` precisa de 3.12+ |
| Os pedidos de permissão voltam após atualizações | A concessão estava amarrada a um caminho ou assinatura de binário que mudou | Use um app assinado e estável, ou libere de novo |

## Segurança

Um servidor MCP de macOS é controle total do desktop. Tudo que o agente enxerga, ele consegue clicar, então trate como entregar seu teclado a alguém.

- Use outro usuário do macOS, ou melhor, uma VM, nas execuções do agente. Veja [UTM para automação de testes no macOS](/blogs/utm-mcp-server-macos-test-automation).
- Feche gerenciadores de senha, abas de banco e apps de chat antes de começar.
- Libere o mínimo de permissões. Pule Acesso Total ao Disco e Automação, a menos que uma ferramenta precise.
- Desative ferramentas de shell ou AppleScript arbitrário quando você só precisar de ações de interface.
- Vincule transportes HTTP ao `localhost` e nunca exponha a porta.
- Pare o servidor quando terminar e desinstale o serviço launchd, se você instalou um.
- Revise o que o agente pretende fazer antes de aprovar passos destrutivos.

## Perguntas frequentes

### O que é um servidor MCP de macOS?
É um programa local que expõe ações do desktop do Mac (capturas, cliques, digitação, árvore de acessibilidade, AppleScript) para um agente de IA pelo Model Context Protocol. O agente chama essas ferramentas no seu lugar.

### Quais permissões um servidor MCP de macOS precisa?
Acessibilidade para entrada e inspeção da interface, e Gravação de Tela para capturas. Alguns servidores também usam Automação para AppleScript e Acesso Total ao Disco para ferramentas de arquivos. Libere para o app que inicia o servidor.

### Um agente consegue digitar em campos de senha?
Em geral não. Campos de entrada seguros bloqueiam teclas sintéticas, e esses servidores não conseguem operar diálogos de autenticação do sistema. Uma pessoa precisa concluir.

### Posso embutir um servidor MCP de macOS dentro de um app Electron?
Pode. Inicie como processo filho por stdio ou HTTP no localhost, assine e notarize o app e exponha só ferramentas do seu próprio app. Os pedidos de permissão ficam presos à identidade assinada do seu app, então mantenha essa identidade estável.

### É seguro rodar um servidor MCP de macOS no meu Mac principal?
É arriscado. O agente pode agir como você em qualquer app aberto. Use um usuário descartável ou uma VM para testar.

## Próximos passos

Rode o mesmo agente em um convidado descartável, que é o padrão mais seguro: [UTM para automação de testes no macOS](/blogs/utm-mcp-server-macos-test-automation), e a versão pensada para CI em [servidores MCP de máquina virtual para macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Se você publica um guia como este, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se ele ranqueia para termos como "macos mcp" e é citado pelas buscas com IA.
