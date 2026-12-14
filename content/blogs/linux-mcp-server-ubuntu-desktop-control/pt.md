---
title: Como configurar um servidor MCP para Linux e controlar um desktop Ubuntu
seoTitle: Servidor MCP para Linux: controle um desktop Ubuntu
description: Instale um servidor MCP de controle de desktop no Ubuntu, compare as opções reais, escolha X11 em vez de Wayland e acesse pelo Mac com um túnel SSH.
category: Servidores MCP
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: servidor mcp para linux
keywords: [linux mcp, servidor mcp ubuntu, servidor mcp para desktop linux, computer use linux, mcp computer use linux, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, então você pode cortar um clipe claro de um agente usando seu desktop Linux, para um bug report ou uma demo.
rankizzBlurb: O Rankizz acompanha posições no Google e citações em buscas com IA por web app, API REST e MCP, e é assim que você confere se um guia como este está sendo encontrado.
---

No fim deste guia você vai ter um servidor MCP rodando num desktop Ubuntu que deixa um agente de IA tirar screenshots, ler a árvore de acessibilidade, clicar, digitar e focar janelas. Você também vai saber como acessá-lo com segurança a partir de um Mac. O guia é para quem já controla Windows ou macOS com um agente e quer a versão para Linux.

Um aviso de honestidade. Este é um guia de configuração pesquisado. Os comandos vêm dos READMEs e da documentação oficiais, conferidos em 2026-11-17. Eu ainda não rodei exatamente esta configuração no Linux. Rodei a versão do Windows (um guest Windows 11 ARM64 no UTM, com `windows-mcp` via HTTP na porta 8000), e o formato no Linux é o mesmo: o agente no Mac e o servidor MCP dentro da máquina que você quer controlar. Onde não consegui verificar algo na documentação oficial, eu aviso.

![Diagrama: no Mac, o Claude Code tem uma entrada linux-vm para http://127.0.0.1:5200/mcp com um bearer token. Um túnel ssh -N -L 5200 chega ao computer-use-linux mcp --listen 127.0.0.1:5200, iniciado na sessão de desktop do Ubuntu on Xorg. O servidor lê a árvore de acessibilidade AT-SPI e usa xdotool, wmctrl e xprop para entrada e janelas, tirando capturas, clicando e digitando nos apps do desktop. Uma requisição sem token recebe 401, o que prova que o túnel funciona. O Wayland exige mais configuração, então comece pelo X11.](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## Resposta rápida

O caminho documentado mais curto é o `computer-use-linux` numa sessão X11 do Ubuntu, escutando em localhost e acessado por um túnel SSH.

1. Entre no Ubuntu 24.04 com "Ubuntu on Xorg" (ou use XFCE).
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. Crie um arquivo de token e rode `computer-use-linux mcp --listen 127.0.0.1:5200` dentro da sessão de desktop.
5. No Mac: `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`
6. Adicione `http://127.0.0.1:5200/mcp` ao seu cliente MCP com um bearer token.

## O que é um servidor MCP de controle de desktop para Linux

Um servidor MCP de controle de desktop dá ao agente as mesmas entradas que uma pessoa tem: tela, mouse, teclado e janelas. Ele é diferente de um servidor MCP de shell ou de SSH, que executa comandos mas não enxerga nem clica num app com interface gráfica. Para testar um aplicativo gráfico de Linux, você precisa do primeiro tipo. Para instalar pacotes e ler logs, o segundo basta, e dá para usar os dois.

A maioria dos servidores para Linux é construída em três camadas. O AT-SPI fornece uma árvore estruturada de botões e campos. Ferramentas de X11 como `xdotool` e `wmctrl` injetam entrada e gerenciam janelas. Um caminho de captura pega os pixels.

## As opções reais

Conferi cada uma na página oficial. A coluna de transporte importa, porque seu agente está em outra máquina.

| Servidor | Suporte a Linux | Transporte | Observações |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME, KDE, Hyprland, niri, COSMIC, i3, Sway, X11 genérico | stdio por padrão; HTTP com `--listen` | Rust, MIT, no npm e no crates.io. X11 funciona, mas não é o alvo principal |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | Linux X11 via AT-SPI2, X11, XTest; também macOS e Windows | só stdio (documentado) | MIT. Você compila o binário do Linux a partir do código em Go. O README avisa para usar uma VM descartável |
| gui-user (Yaskawa-Global) | X11 via AT-SPI2 e xdotool | não conferi | Listado no Glama; não verifiquei |
| desktop-mcp | O pacote do PyPI com esse nome parece ser só para Windows | n/a | Não consegui confirmar uma versão para Linux, então deixei de fora |

Se você viu `desktop-mcp` ou `linux-computer-use` em outras listas, trate como não verificados. Não achei páginas oficiais que eu pudesse confirmar para um desktop Linux.

## Comece pelo X11, não pelo Wayland

O X11 é o primeiro caminho fácil porque `xdotool`, `wmctrl` e XTest conseguem clicar e digitar sem pedir permissão. No Wayland, por padrão um app não pode injetar entrada em outras janelas. O `computer-use-linux` resolve isso com `/dev/uinput`, o portal RemoteDesktop ou uma extensão do GNOME Shell, o que exige mais configuração e um logout.

Tem um porém. O Ubuntu 25.10 e posteriores removeram a sessão Xorg do GNOME, então não existe a opção "Ubuntu on Xorg" no login. O Ubuntu 22.04 e o 24.04 não são afetados. Se você está numa versão mais nova, instale o Xubuntu ou adicione o XFCE (`sudo apt install xfce4`) e escolha essa sessão.

## Passo 1: consiga uma sessão de desktop X11

Você precisa de uma sessão gráfica logada, não só de um shell. No Ubuntu 24.04, faça logout, clique no seu nome, clique na engrenagem e escolha "Ubuntu on Xorg". Confirme:

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

Você deve ver `x11` e algo como `:0`. Se aparecer `wayland`, você está na sessão errada.

Numa máquina headless ainda não existe sessão. Veja [o guia do servidor MCP para máquinas virtuais](/blogs/virtual-machine-mcp-server-linux-test-automation) para XFCE com xrdp ou um display virtual.

## Passo 2: instale o servidor e os helpers de X11

Instale os helpers que o README oficial lista para X11 (`xdotool` para entrada, `wmctrl` e `xprop` para janelas). O `xprop` vem no `x11-utils`.

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

Você deve ver uma lista de subcomandos incluindo `mcp`, `doctor` e `setup`. Os binários pré-compilados exigem glibc 2.28 ou mais nova, que o Ubuntu 22.04 e o 24.04 têm. Não verifiquei se existe um binário ARM64 pré-compilado para toda versão. Se o npm não achar um, `cargo install computer-use-linux` compila a partir do código-fonte.

Uma resposta anterior de um chat também sugeria `scrot`, `imagemagick` e `zenity`. O README que li não os lista como obrigatórios, então deixei fora da instalação base.

## Passo 3: rode a verificação de prontidão

Rode isto dentro da sessão de desktop, com o mesmo usuário que está logado:

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Segundo a documentação, `can_register_mcp_tools`, `can_build_accessibility_tree`, `can_send_development_input` e `can_query_windows` devem ser `true` e `blockers` deve vir vazio. O comando `doctor` não tira screenshot, então o caminho de captura pode aparecer como `unverified` até o agente fazer a primeira captura.

## Passo 4: inicie o servidor para o Mac conseguir acessar

O `computer-use-linux` usa stdio por padrão. Para um agente remoto, inicie o modo HTTP em loopback com um token:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Segundo o README, o endpoint é `/mcp`, os clientes enviam `Authorization: Bearer <token>`, e um token ausente ou errado retorna 401. Um bind fora do loopback, como `0.0.0.0`, também exige `--allowed-host NAME` para cada hostname de cliente. O modo HTTP se recusa a iniciar se `COMPUTER_USE_LINUX_ENABLE_SHELL=1` estiver definido. A porta é HTTP puro, então mantenha em loopback e use um túnel.

Inicie a partir de um terminal dentro da sessão de desktop. O servidor precisa do D-Bus e do AT-SPI da sessão, que um login SSH puro não tem.

## Passo 5: acesse pelo Mac

Existem três rotas. Listo na ordem em que eu tentaria.

1. **Túnel SSH para o servidor HTTP (só as partes documentadas).** Mantenha o bind em `127.0.0.1` e encaminhe a porta. Veja [como fazer SSH numa VM Linux a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac).
2. **HTTP direto numa rede privada.** Faça o bind no endereço da VM com `--allowed-host` e um token. Isso espelha a minha configuração do Windows, em que o Mac acessava `http://<vm-ip>:8000/mcp`.
3. **stdio por SSH ou por uma ponte.** Para servidores só com stdio, como o Hybrid Computer Use, dá para usar algo como `ssh user@host computer-use-linux mcp` ou uma ponte como `supergateway` ou `mcp-proxy`. O `supergateway` documenta `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` com o endpoint em `/mcp`. O `mcp-proxy` documenta `mcp-proxy --port=8080 -- <cmd>` e faz bind em `127.0.0.1` por padrão. Não consegui verificar se algum dos dois funciona com um servidor de controle de desktop. O lançamento via stdio por SSH também não foi verificado, e ele ainda precisa levar `DISPLAY`, `DBUS_SESSION_BUS_ADDRESS` e `XDG_RUNTIME_DIR`.

Para a rota 1, abra o túnel no Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

Depois teste. Uma requisição crua sem token deve ser rejeitada:

```bash
curl -i http://127.0.0.1:5200/mcp
```

Segundo o README, você deve ver `401`. No Windows, o mesmo teste retornou `400 Bad Request: Missing session ID`. De qualquer forma, um erro HTTP rápido significa que o Mac chegou ao servidor.

## Passo 6: conecte o agente do Mac

Com o Claude Code, adicione o servidor via HTTP com o header do token:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

Outros clientes pedem os mesmos dois valores, uma URL e um header bearer. Dei à entrada o nome `linux-vm`, combinando com a minha entrada `windows-vm`.

## Teste com um agente

Cole isto no agente. Rode só num snapshot de uma máquina descartável.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

O servidor também expõe `list_windows`, `click`, `type_text`, `press_key` e `perform_action`. Repare que `get_app_state` deve vir primeiro em todo turno, como dizem as instruções do próprio servidor.

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `401` no curl | Sem bearer token | Esperado. Envie `Authorization: Bearer <token>` pelo cliente |
| `403` do servidor | Host não permitido, ou há um header `Origin` | Adicione `--allowed-host NAME`; clientes de navegador não são suportados |
| `404 Session not found` | A sessão ociosa expirou depois de uma hora | Reinicialize a sessão MCP |
| `doctor` mostra blockers | Falta AT-SPI ou D-Bus, ou a sessão está errada | Rode `computer-use-linux setup` e inicie a partir da sessão de desktop |
| O servidor se recusa a iniciar em modo HTTP | `COMPUTER_USE_LINUX_ENABLE_SHELL=1` está definido | Remova a variável, ou use stdio |
| `can_query_windows` false no GNOME Wayland | Falta a extensão do Shell | Rode `computer-use-linux setup-window-targeting`, faça logout e login, ou troque para Xorg |
| O clique no elemento é recusado | `snapshot_id` desatualizado | Chame `get_app_state` de novo e use o novo ID |

## Segurança

Um servidor de controle de desktop pode clicar, digitar, ler arquivos visíveis na tela e, se você ativar, executar comandos de shell. Trate a máquina como descartável.

- Use um usuário Ubuntu descartável e um snapshot ou clone para o qual você possa voltar.
- Não deixe chaves SSH, sessões de navegador nem tokens de API nela.
- Deixe o `run_shell` desligado. Ele roda com todas as permissões do usuário do servidor.
- Faça o bind em `127.0.0.1`, use o bearer token e entre por um túnel. Nunca exponha a porta para a internet nem para o roteador.
- O README do Hybrid Computer Use, da Microsoft, diz que tarefas não confiáveis devem rodar num desktop dedicado ou numa VM descartável.

Para gravar uma execução para um bug report, o [Subclip](subclip:inline-agent-run-clip) é um editor de vídeo com IA que conecta servidores MCP, útil para transformar uma gravação de tela do agente num clipe curto.

## Perguntas frequentes

### Existe um servidor MCP para Linux?
Existe. O `computer-use-linux` e o Hybrid Computer Use, da Microsoft, controlam um desktop Linux. Também existem servidores MCP de shell e de SSH, mas eles não enxergam nem clicam numa interface gráfica.

### Um servidor MCP para Linux funciona no Wayland?
O `computer-use-linux` suporta vários desktops Wayland, mas a entrada passa por `/dev/uinput`, um portal ou uma extensão do GNOME Shell. O X11 exige menos configuração, então comece por ele.

### Um agente no Mac consegue usar um servidor MCP que só suporta stdio?
Em princípio, sim, lançando-o por SSH ou envolvendo-o numa ponte de stdio para HTTP. Não verifiquei esse caminho com um servidor de controle de desktop. O `computer-use-linux` evita o problema com o próprio modo HTTP `--listen`.

### Qual escolher, computer-use-linux ou Hybrid Computer Use?
Escolha o `computer-use-linux` se você quer instalar um pacote e ter um modo HTTP remoto. Escolha o Hybrid Computer Use se quer um único servidor MCP para Linux, macOS e Windows e não se importa em compilar do código-fonte para usar stdio local.

### Eu preciso de uma VM?
Não. Uma máquina Ubuntu dedicada funciona, desde que tenha uma sessão gráfica. A VM só deixa os snapshots mais fáceis.

## Próximos passos

Se a sua máquina Linux é um guest do UTM, siga [o guia do UTM](/blogs/utm-mcp-server-linux-test-automation). Para uma configuração de testes que não dependa do hypervisor, leia [o guia de máquinas virtuais](/blogs/virtual-machine-mcp-server-linux-test-automation). O equivalente para Windows é [servidor MCP do Windows para Mac](/blogs/windows-mcp-server-for-mac-utm-vm), e o de macOS é [servidor MCP do macOS com computer use](/blogs/macos-mcp-server-computer-use).

Se você publica um guia como este, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se ele ranqueia e se é citado em buscas com IA.
