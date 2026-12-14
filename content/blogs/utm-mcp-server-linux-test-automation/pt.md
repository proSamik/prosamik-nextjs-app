---
title: Como usar um servidor MCP do UTM para automatizar testes de apps Linux
seoTitle: Servidor MCP do UTM para automatizar testes no Linux
description: Rode Ubuntu ARM64 no UTM com Apple Silicon, instale um servidor MCP de controle de desktop e deixe um agente do Mac testar seu app Linux.
category: Automação de testes com VM
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: servidor mcp utm
keywords: [utm mcp, máquina virtual ubuntu no utm, utm convidado linux, ubuntu no apple silicon, utmctl snapshot, automação de testes em máquina virtual linux no mac]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, então a gravação de tela de um teste que falhou no UTM vira um clipe curto para o relato do bug.
rankizzBlurb: O Rankizz acompanha se seus guias de UTM e MCP ranqueiam e são citados em buscas com IA, com app web, API REST e MCP.
---

Depois deste guia, você consegue subir um convidado Ubuntu no UTM em um Mac com Apple Silicon, rodar nele um servidor MCP de controle de desktop e fazer um agente no Mac abrir seu app Linux com interface gráfica, percorrer um fluxo e dizer se passou ou falhou. Aqui tudo é específico do UTM. Para a instalação geral do servidor e a lista de opções de MCP para Linux, leia antes [o guia do servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control). Para outros hipervisores, veja [o guia de máquinas virtuais](/blogs/virtual-machine-mcp-server-linux-test-automation).

Este é um guia pesquisado, não um relato de guerra. Os comandos vêm da documentação do UTM e do README do `computer-use-linux`, conferidos em 2026-11-17. Eu ainda não rodei esta configuração de Linux. Rodei a de Windows: um convidado Windows 11 ARM64 no UTM com Shared Network (um endereço `192.168.x.x`), com o `windows-mcp` na porta 8000. O fluxo de Linux abaixo segue o mesmo formato.

![Diagrama: no Mac, a entrada linux-vm do Claude Code, com um token bearer, passa por um túnel ssh -N -L na porta 5200. No UTM, com backend QEMU e Shared Network, ela chega ao computer-use-linux, que escuta em 127.0.0.1:5200. Esse servidor controla o MyApp na sessão Ubuntu on Xorg, em cima das ferramentas do convidado e do Ubuntu 24.04 ARM64. O utmctl restaura o snapshot clean-mcp-ready depois de cada execução.](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## Resposta rápida

1. Crie uma VM Ubuntu 24.04 ARM64 no UTM com Shared Network.
2. Instale `spice-vdagent`, `openssh-server`, `xdotool`, `wmctrl` e `x11-utils`.
3. Entre com "Ubuntu on Xorg".
4. Instale `@agent-sh/computer-use-linux` e inicie `computer-use-linux mcp --listen 127.0.0.1:5200` com um token.
5. Tire um snapshot da VM com `utmctl`.
6. Abra um túnel a partir do Mac com `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` e aponte seu cliente para `http://127.0.0.1:5200/mcp`.

## O que decidir antes de criar a VM

No Apple Silicon, use uma imagem Ubuntu ARM64 e virtualize em vez de emular x86. A emulação funciona no UTM, mas é muito mais lenta, e um teste de interface gráfica já é lento o bastante. Se seu app só existe para x86, teste primeiro o build ARM64.

O UTM tem dois backends. Aqui está a comparação, segundo a documentação do UTM e relatos da comunidade:

| Backend | Bom para | Ressalvas |
|---|---|---|
| QEMU | Opções de tela, ferramentas SPICE, USB, o conjunto de recursos mais amplo | Um pouco mais de configuração |
| Apple Virtualization | Configuração simples, velocidade próxima da nativa | Marcado como experimental pelo UTM; as configurações de dispositivo específicas do QEMU não se aplicam |

Eu começaria com o QEMU. A página do UTM sobre convidados Linux diz que o agente SPICE habilita a resolução dinâmica no QEMU, e o compartilhamento de área de transferência nos dois backends. Um benchmark que encontrei mostrou desempenho parecido de boot e CPU do Ubuntu nos dois, mas de um único laboratório, então trate isso só como indício.

As ISOs do Ubuntu Desktop ARM64 variam conforme a versão. Se você não achar uma para a sua versão, um caminho comum é a ISO do Ubuntu Server ARM64 mais `sudo apt install xfce4`. Não verifiquei qual ISO de Desktop ARM64 está disponível em cada versão.

## Passo 1: Crie a VM do Ubuntu

Crie a VM no UTM, monte a ISO ARM64, dê pelo menos 4 GB de RAM e 40 GB de disco e termine o instalador. Use um usuário descartável, como `testuser`. Em Network, deixe o modo em Shared Network.

A página de rede do UTM diz que a Shared Network deixa o host rotear o tráfego diretamente, para que os serviços do convidado e do host se alcancem, e a recomenda para VMs novas. Ela não informa uma faixa de IP. Na prática, o convidado cai em `192.168.x.x`, a mesma faixa que minha VM Windows recebeu.

## Passo 2: Instale as ferramentas do convidado

Dentro do convidado, instale o agente SPICE e o servidor SSH:

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

O `spice-vdagent` é o que o UTM documenta para compartilhar a área de transferência. O `qemu-guest-agent` adiciona sincronização de horário e suporte a scripts, e o `utmctl exec` precisa de um agente do convidado. Reinicie uma vez depois. Teste a área de transferência copiando um texto no Mac e colando no convidado.

## Passo 3: Escolha Ubuntu on Xorg no login

Saia da sessão, clique no seu usuário, clique na engrenagem e escolha "Ubuntu on Xorg". Depois confirme:

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

O Ubuntu 25.10 em diante removeu a sessão GNOME Xorg, então o menu da engrenagem não vai oferecê-la. Use o Ubuntu 24.04 LTS, ou instale o XFCE e escolha essa sessão.

## Passo 4: Descubra o IP da VM

No convidado, ou no Mac com o `utmctl`:

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

Você deve ver um endereço como `192.168.x.x/24`. A documentação do UTM lista o `ip-address`, mas não mostra um exemplo de saída, então compare com `ip -br addr`. O endereço pode mudar depois de um reboot, então reserve-o ou confira de novo.

## Passo 5: Instale e inicie o servidor MCP

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Inicie em um terminal dentro da sessão de desktop, com um arquivo de token:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Segundo o README, o endpoint é `/mcp` e um cliente sem o bearer token recebe 401. Eu faço o bind no loopback e uso um túnel em vez de usar `0.0.0.0`, porque a porta é HTTP puro. Se você fizer o bind no endereço da VM, o README exige `--allowed-host` para cada nome de cliente.

## Passo 6: Tire um snapshot antes de testar

A documentação de scripting do UTM traz estes comandos do `utmctl`:

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

Tire o snapshot depois que o servidor funcionar e antes de o agente tocar em qualquer coisa. Restaure depois de cada execução. Se sua versão do UTM não tem `utmctl snapshot`, use o recurso Snapshots na janela do UTM ou clone a VM. O suporte a snapshots difere entre os backends, o que não verifiquei, então teste uma restauração antes de confiar nela.

## Passo 7: Conecte a partir do Mac

Abra o túnel a partir do Mac. A configuração do SSH está em [como acessar uma VM Linux por SSH a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac).

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

Você deve ver `401`. No meu setup de Windows, a prova equivalente foi `400 Bad Request: Missing session ID`. Depois adicione a entrada do cliente, com o nome `linux-vm`:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## Passo 8: Conduza um teste de app Linux com interface gráfica

Instale primeiro seu app no convidado. Depois cole este prompt:

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

Rode três vezes, restaurando o snapshot entre as execuções. Se os resultados mudarem, o teste é instável, não o agente.

Para guardar evidência, o [Subclip](subclip:inline-test-run-clip) conecta servidores MCP dentro do editor com IA, e um editor de vídeo com IA é um jeito razoável de cortar uma execução com falha em um clipe curto.

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | O serviço `ssh` não está instalado ou não está rodando | `sudo apt install openssh-server`, depois `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | IP errado ou a VM está suspensa | Rode `ip -br addr` de novo no convidado |
| A área de transferência não sincroniza | `spice-vdagent` ausente ou parado | Instale e reinicie |
| A resolução fica pequena | A resolução dinâmica precisa do agente SPICE no QEMU | Instale o `spice-vdagent`; teste uma placa de vídeo com aceleração por GPU |
| Sem "Ubuntu on Xorg" no menu da engrenagem | O Ubuntu 25.10+ removeu a sessão GNOME Xorg | Use o 24.04 LTS ou o XFCE |
| `utmctl exec` falha | Sem agente do convidado | Instale o `qemu-guest-agent` |
| `401` no curl | Sem bearer token | Esperado; o cliente precisa enviá-lo |
| O desktop renderiza mal | O UTM não suporta Vulkan no desktop Linux | Use o driver VirGL, conforme a documentação do UTM |

## Segurança

O agente pode clicar, digitar e ler qualquer coisa no desktop do convidado. A VM é a sandbox, então mantenha assim.

- Tire um snapshot antes e restaure depois de cada execução.
- Use um usuário descartável. Não deixe chaves SSH, sessões de navegador nem tokens no convidado.
- Não ative `COMPUTER_USE_LINUX_ENABLE_SHELL`. Ele roda com todas as permissões do usuário do servidor, e o modo HTTP se recusa a iniciar com ele ligado.
- Mantenha o servidor no loopback dentro do convidado e entre por túnel. Nunca encaminhe a porta para o roteador nem para a LAN.
- Pastas compartilhadas e sincronização de área de transferência borram a fronteira. Desative os diretórios compartilhados que você não precisa.

## Perguntas frequentes

### O UTM tem um servidor MCP?
O UTM em si não traz um. Você roda um servidor MCP de controle de desktop, como o `computer-use-linux`, dentro do convidado Linux e se conecta a ele a partir do Mac. O `utmctl` cuida de iniciar, parar e tirar snapshots pelo host.

### Devo usar QEMU ou Apple Virtualization para o Ubuntu?
Comece com o QEMU, pelas ferramentas SPICE e pelas opções de tela. O Apple Virtualization é mais simples e rápido, mas o UTM o marca como experimental e as configurações específicas do QEMU não se aplicam.

### Qual IP a VM Ubuntu vai ter?
Na Shared Network, normalmente é `192.168.x.x`. Confirme com `ip -br addr` no convidado ou com `utmctl ip-address`.

### Dá para rodar apps Linux x86 em um Mac com Apple Silicon?
O UTM consegue emular x86, mas é mais lento. Prefira um convidado ARM64 e um build ARM64 do seu app.

### Como resetar a VM entre as execuções de teste?
Crie um snapshot ou um clone e restaure com `utmctl snapshot restore`. Teste uma restauração antes de depender dela.

## Próximos passos

Leia [o guia do servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) para ver as opções de servidor, e [o guia de máquinas virtuais](/blogs/virtual-machine-mcp-server-linux-test-automation) para desenhar os testes. O mesmo fluxo para Windows é [servidor MCP do UTM para automatizar testes no Windows](/blogs/utm-mcp-server-windows-test-automation), e para macOS é [servidor MCP do UTM para automatizar testes no macOS](/blogs/utm-mcp-server-macos-test-automation).

Para saber se um guia como este ranqueia e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações em buscas com IA.
