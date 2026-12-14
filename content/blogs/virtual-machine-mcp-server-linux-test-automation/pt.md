---
title: Como configurar um servidor MCP de máquina virtual para automatizar testes no Linux
seoTitle: Testes no Linux com um servidor MCP de máquina virtual
description: Escolha um hipervisor ou um Ubuntu dedicado, dê um desktop a ele e crie testes de GUI no Linux com agente: evidências, imagens golden e controle de flakiness.
category: Automação de testes com VM
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: servidor mcp de máquina virtual
keywords: [servidor mcp para vm, agente de automação de testes linux, xvfb mcp, desktop ubuntu sem monitor, imagem golden para testes com vm, máquina ubuntu dedicada mcp]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, útil para transformar gravações de testes em clipes curtos que você anexa às notas de uma falha no CI.
rankizzBlurb: O Rankizz pesquisa palavras-chave e acompanha rankings e citações em buscas com IA por web app, API REST e MCP, para você ver se seus guias de automação de testes estão sendo encontrados.
---

Este guia mostra como preparar uma máquina Linux, virtual ou física, que um agente de IA consiga testar por meio de um servidor MCP de controle de desktop, e como criar testes que dão a mesma resposta duas vezes. Ele não depende de hipervisor. Para os passos específicos do UTM, leia [o guia do UTM](/blogs/utm-mcp-server-linux-test-automation). Para instalar o servidor em si, leia [o guia do servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).

Este é um guia pesquisado, conferido com a documentação oficial em 2026-11-17. Eu ainda não rodei essa configuração no Linux. Rodei o equivalente no Windows (um convidado Windows 11 ARM64 no UTM em Shared Network, um endereço `192.168.x.x`, com `windows-mcp` na porta 8000), e a arquitetura abaixo é a mesma.

![Diagrama: seja qual for o destino, uma VM, uma máquina Ubuntu dedicada ou uma instância na nuvem, primeiro veja se $DISPLAY está definido. Se estiver, use a sessão X11 que já existe. Se não, instale XFCE com xrdp, ou teste Xvfb com um gerenciador de janelas e dbus-run-session. O computer-use-linux roda nessa sessão em 127.0.0.1:5200 com um token, e o agente no Mac chega até ele por um túnel SSH.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## Resposta rápida

1. Escolha um alvo: uma VM no seu Mac ou uma máquina Ubuntu dedicada.
2. Garanta que ele tenha uma sessão de desktop X11. Em uma máquina sem monitor, adicione XFCE com xrdp ou um display virtual.
3. Instale um servidor MCP de controle de desktop (`computer-use-linux`) preso ao loopback e protegido por token.
4. Acesse-o a partir do Mac por um túnel SSH.
5. Tire um snapshot ou uma imagem do estado limpo, rode o teste com o agente, colete as capturas de tela e restaure.

## Como as peças se encaixam

O agente fica no Mac. O servidor MCP roda na máquina Linux, dentro da sessão gráfica que ele controla. O agente conversa com ele por HTTP, geralmente por um túnel.

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

Nada nesse desenho depende do tipo de alvo. Por isso a mesma configuração serve para VMs, um desktop sobrando e uma instância na nuvem.

## Escolha o alvo

O alvo define como você reseta, não o seu agente. Conferi na documentação de cada um o que oferece de snapshots e rede, quando deu. Os detalhes de Parallels, VMware Fusion e VirtualBox abaixo são conhecimento geral, não testei.

| Alvo | Reset | Rede até o Mac | Observações |
|---|---|---|---|
| UTM (grátis) | `utmctl snapshot`, clone | Shared Network, `192.168.x.x` | Documentado em [o guia do UTM](/blogs/utm-mcp-server-linux-test-automation) |
| Parallels, VMware Fusion | Snapshots nativos | NAT ou somente host | Pagos; confira o suporte a Ubuntu ARM64 na sua versão |
| VirtualBox | Snapshots | NAT, somente host | O suporte a Mac ARM64 é relativamente novo; confirme |
| Máquina Ubuntu dedicada | Imagem de disco ou reinstalação | Mesma LAN, SSH comum | Hardware real, kernel real, sem snapshots |
| Instância Ubuntu na nuvem | Imagem ou snapshot | IP público, então só com túnel SSH | Nunca abra a porta do MCP |

Além do Mac, tenho uma máquina Ubuntu dedicada com kernel Linux. Ela serve bem para um teste em hardware real, mas resetar custa mais, então prefira uma VM para testes destrutivos.

## Passo 1: dê um desktop à máquina

Um servidor de controle de desktop precisa de uma sessão gráfica rodando. Verifique:

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

Se as duas saídas vierem vazias, você está em um servidor sem interface gráfica. Há duas opções.

**Opção A: XFCE mais xrdp.** Você ganha um desktop de verdade que também dá para acompanhar por RDP. O XFCE é um desktop X11 leve, e a orientação da própria Microsoft para desktop remoto no Ubuntu usa esse padrão.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

Conecte uma vez a partir do Mac com os passos de [RDP de um Mac para o Linux](/blogs/rdp-from-mac-to-linux) e depois inicie o servidor MCP em um terminal dentro dessa sessão. Uma sessão criada pelo xrdp é o próprio display X, então o servidor precisa rodar nessa sessão, não pelo SSH.

**Opção B: um display virtual.** Para CI sem ninguém olhando, `Xvfb` ou `Xvnc` cria um display sem monitor. Por exemplo, `Xvfb :99 -screen 0 1280x800x24 &` e depois `export DISPLAY=:99`. Um Xvfb puro não tem gerenciador de janelas, sessão D-Bus nem AT-SPI. A árvore de acessibilidade da qual o `computer-use-linux` depende precisa deles, então inicie também um gerenciador de janelas e um barramento de sessão (`dbus-run-session`). Não testei essa combinação e não consegui confirmar o suporte no projeto original, então trate como experimento.

## Passo 2: instale o servidor e prenda-o com segurança

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Segundo o README do projeto, o endpoint é `/mcp`, as requisições precisam de `Authorization: Bearer <token>` e um bind fora do loopback exige `--allowed-host`. Rode antes `computer-use-linux doctor | jq .readiness` e resolva o que estiver bloqueando.

Se você usar um servidor só com stdio, como o Hybrid Computer Use da Microsoft, vai precisar de uma etapa de inicialização ou de uma ponte. O `supergateway` documenta `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`. Não testei com um servidor de desktop.

## Passo 3: acesse a partir do Mac

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

Depois registre-o com um nome que diga o que ele é, como `linux-vm`. O básico de SSH está em [SSH em uma VM Linux a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac). O mesmo padrão para Windows está em [SSH em uma VM Windows a partir de um Mac](/blogs/ssh-into-windows-vm-from-mac).

## Passo 4: monte uma imagem golden

Uma imagem golden é uma máquina limpa com o sistema, a sessão de desktop, o servidor MCP e o seu app instalados, e mais nada. Toda execução de teste começa dela.

- Instale o app e as dependências e faça login uma vez na sessão X11.
- Desative o bloqueio de tela, o protetor de tela e as notificações. Tela bloqueada é o motivo mais comum de o agente perder o desktop.
- Fixe a resolução, o tema e o idioma. Mudanças de layout quebram cliques por coordenada.
- Tire um snapshot ou, em uma máquina dedicada, salve uma imagem de disco.
- Recrie a imagem quando o app ou o sistema atualizar e anote a data.

## Passo 5: crie testes que um agente consiga rodar

Agentes vão mal com objetivos vagos e bem com passos curtos e verificáveis. Escreva os testes assim.

- Um comportamento por teste. "Criar um projeto e salvar" é um teste; "experimentar o app" não é.
- Diga a evidência esperada de cada passo: o título de uma janela, um arquivo no disco, o texto de um diálogo.
- Prefira ações pela árvore de acessibilidade (`perform_action`, `set_value`) a cliques por pixel quando o app as expõe. O servidor oferece as duas.
- Sempre chame `get_app_state` no início de cada turno e use o `snapshot_id` dele nas ações sobre elementos. IDs antigos são recusados.
- Adicione uma linha de passou ou falhou por passo e peça ao agente para parar na primeira falha.

## Passo 6: colete evidências e controle a flakiness

Peça uma captura de tela depois de cada passo. O servidor devolve as capturas inline por HTTP, porque `screenshot_file_path` é recusado no modo HTTP, então quem precisa salvá-las é o cliente do agente.

Contra a flakiness, restaure a imagem golden antes de cada execução, espere por uma janela ou um arquivo em vez de usar sleep e rode cada teste três vezes antes de confiar no resultado. Se um teste só passa às vezes, conserte o teste: adicione uma espera, um seletor mais específico ou uma resolução fixa. Não mande o agente tentar de novo até passar.

Para guardar uma execução que falhou, o [Subclip](subclip:inline-failing-run-clip) é um editor de vídeo com IA que conecta servidores MCP, então uma gravação de tela pode virar um clipe para a issue.

## Teste com um agente

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `Cannot open display` | `DISPLAY` não definido ou sessão errada | Inicie o servidor em um terminal dentro da sessão de desktop |
| O login do xrdp mostra tela preta | O script de início de sessão falha | Veja [RDP de um Mac para o Linux](/blogs/rdp-from-mac-to-linux) |
| `doctor` informa que não há AT-SPI | Xvfb puro ou sem barramento de sessão | Rode um gerenciador de janelas e `dbus-run-session`, ou use XFCE |
| `404 Session not found` | Sessão ociosa por mais de uma hora | Inicialize a sessão MCP de novo |
| `403` do servidor | Falta `--allowed-host`, ou há um cabeçalho `Origin` | Adicione o nome do host ou fique no loopback com túnel |
| O agente perde o desktop no meio da execução | Bloqueio de tela ou protetor de tela | Desative os dois na imagem golden |
| Resultado diferente a cada execução | Sem reset entre as execuções | Restaure a imagem golden primeiro |

## Segurança

O servidor pode clicar, digitar, ler a tela e, se você ativar, executar comandos de shell. Considere que tudo na máquina fica exposto ao agente.

- Rode os testes com um usuário descartável em uma VM ou em uma máquina que você possa apagar. Tire antes um snapshot ou uma imagem.
- Não deixe no alvo chaves SSH, sessões de navegador, credenciais de nuvem nem tokens.
- Deixe `COMPUTER_USE_LINUX_ENABLE_SHELL` sem definir.
- Faça o bind em `127.0.0.1`, exija o token bearer e entre por um túnel SSH. Nunca exponha a porta 5200 nem qualquer porta de MCP na internet, muito menos no endereço público de uma instância na nuvem.
- O README do Hybrid Computer Use da Microsoft diz para rodar tarefas não confiáveis em um desktop dedicado ou em uma VM descartável.

## Perguntas frequentes

### Preciso de uma VM para um servidor MCP no Linux?
Não. Uma máquina Ubuntu dedicada funciona se tiver sessão gráfica. A VM serve principalmente para ter snapshots e resetar.

### Posso usar um servidor Ubuntu sem interface gráfica?
Só depois de adicionar um desktop. Instale XFCE e xrdp, ou um display virtual com gerenciador de janelas e barramento de sessão, para haver algo a controlar.

### Qual hipervisor é o melhor para isso?
Qualquer um que dê snapshots e uma rede privada até o Mac. O UTM é grátis e está documentado aqui, mas a configuração do MCP é a mesma no Parallels, no VMware Fusion ou no VirtualBox.

### Como deixo os testes com agente repetíveis?
Comece sempre de uma imagem golden, fixe a resolução e o tema, espere por condições em vez de timers e rode cada teste várias vezes.

### Dá para rodar no CI?
Em princípio, sim, com um display virtual e um runner que você controle. Não testei, e o caminho com Xvfb não foi verificado.

## Próximos passos

Faça uma única execução manual com o guia do UTM e só depois automatize. Veja [o guia do UTM](/blogs/utm-mcp-server-linux-test-automation), [o guia do servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) e os equivalentes para Windows e macOS: [servidor MCP de máquina virtual para Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) e [para macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Se você publica seus próprios textos sobre automação de testes, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar rankings e citações em buscas com IA deles.
