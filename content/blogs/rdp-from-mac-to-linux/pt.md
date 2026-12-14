---
title: Como usar RDP de um Mac para controlar o Linux
seoTitle: RDP do Mac para Linux: acesse o desktop do Ubuntu
description: Configure o xrdp com XFCE no Ubuntu, conecte pelo macOS com o Windows App, resolva a tela preta e saiba quando o GNOME Remote Desktop ou o VNC servem melhor.
category: Acesso remoto
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: área de trabalho remota mac para linux
keywords: [rdp do mac para linux, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp tela preta, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: O Subclip é um editor de vídeo com IA que se conecta a servidores MCP, então dá para transformar a gravação de uma sessão remota de Linux em uma demo curta ou em um clipe de bug.
rankizzBlurb: O Rankizz acompanha suas posições nos buscadores e as citações em buscas com IA por um app web, uma API REST e MCP, e assim você vê se um guia de acesso remoto está sendo encontrado.
---

Este guia mostra como ver e usar um desktop Ubuntu a partir do seu Mac por RDP: você instala o `xrdp` e o XFCE no Ubuntu, conecta com o Windows App da Microsoft e resolve a tela preta de sempre. Também é o jeito mais fácil de dar um desktop a uma máquina Ubuntu sem monitor, para que um agente a controle por um servidor MCP.

Os comandos vêm da documentação do Ubuntu e do xrdp e de guias da comunidade, conferidos em 2026-11-17. Eu mesmo não rodei essa configuração exata em Linux. O que não consegui verificar está marcado.

![Diagrama: o Windows App no Mac adiciona o PC pelo <vm-ip> e conecta via RDP na TCP 3389 ao serviço xrdp do Ubuntu. O xrdp lê o ~/.xsession com xfce4-session e abre uma nova sessão X11 com XFCE a cada login, onde pode rodar um servidor MCP de controle do desktop. Notas: entre redes, use um túnel com ssh -N -L 3390:127.0.0.1:3389, e se a tela ficar preta, use XFCE em vez de GNOME e saia da sessão local.](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## Resposta rápida

1. No Ubuntu: `sudo apt install -y xfce4 xfce4-goodies xrdp`
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. Abra a porta 3389 só se o `ufw` estiver ativo: `sudo ufw allow 3389/tcp`
5. No Mac, abra o Windows App, escolha Add PC, digite o IP do Ubuntu e entre com o usuário e a senha do Ubuntu.
6. Confira se esse usuário não está logado também na tela física ou no console.

## O que você precisa

Você precisa de uma máquina Ubuntu com um usuário que tenha senha, do endereço IP dela (`ip -br addr`) e de um Mac na mesma rede. Um convidado do UTM em Shared Network costuma ficar em `192.168.x.x`. Ter acesso por SSH ([SSH em uma VM Linux a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac)) facilita a configuração, porque você cola os comandos direto do terminal do Mac.

O RDP é uma boa escolha quando você quer uma janela com cara de nativa, com área de transferência e resolução dinâmica. Se o que você precisa é ver a sessão local que já está aberta, leia a seção de VNC mais abaixo.

## Passo 1: instale o xrdp e um desktop leve

O xrdp é um servidor RDP de código aberto para Linux. Ele inicia uma nova sessão X11 a cada login, e é por isso que um desktop leve como o XFCE é a escolha confiável. XFCE com xrdp também é o padrão que o guia da Microsoft para área de trabalho remota no Ubuntu usa.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

Escolha `lightdm` ou `gdm3` se o instalador perguntar. Tanto faz para o xrdp, que não usa o gerenciador de login nas sessões remotas.

## Passo 2: diga ao xrdp para iniciar o XFCE

```bash
echo "xfce4-session" > ~/.xsession
```

Rode isso com o usuário que vai entrar remotamente, não como root. O `startwm.sh` padrão do xrdp procura o `~/.xsession` primeiro. Se você quiser o GNOME, use uma sessão baseada em Xorg. O GNOME no xrdp é a fonte mais comum de tela preta e de caixas de diálogo a mais, então eu só tentaria depois que o XFCE estiver funcionando.

## Passo 3: corrija a permissão do certificado e inicie o serviço

O xrdp lê uma chave TLS que fica em `/etc/ssl/private`. Adicionar o usuário `xrdp` ao grupo `ssl-cert` é a correção padrão, como na maioria dos guias de xrdp para Ubuntu.

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

Você deve ver `active (running)`. O servidor escuta na porta TCP 3389.

## Passo 4: abra o firewall, se ele estiver ligado

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

Se o `ufw` disser `inactive`, pule o segundo comando. Se puder, restrinja a regra ao endereço do seu Mac com `sudo ufw allow from <mac-ip> to any port 3389 proto tcp`. Na Shared Network do UTM, o Mac é o lado host da rede virtual, mas eu não conferi o endereço dele. Descubra o real (por exemplo com `ipconfig getifaddr` no Mac) antes de usar.

## Passo 5: conecte com o Windows App no Mac

O Windows App da Microsoft é o app de macOS que substituiu o Microsoft Remote Desktop. A página de visão geral da Microsoft lista o Windows App para macOS como capaz de se conectar a um PC remoto e diz que dá para usá-lo com PCs remotos sem fazer login. A Microsoft documenta o app para dispositivos Windows. Conectar a um xrdp no Linux é um uso padrão de RDP que a Microsoft não documenta, então trate como confirmado pela comunidade, e não como suporte oficial.

1. Instale o Windows App pela Mac App Store.
2. Clique em `+` e depois em Add PC.
3. Digite o IP do Ubuntu em PC name (o `<vm-ip>` que você achou com `ip -br addr`).
4. Salve e dê dois cliques na entrada.
5. Aceite o aviso de certificado na primeira conexão.
6. Na tela de login do xrdp, escolha `Xorg` e digite o usuário e a senha do Ubuntu.

Você deve ver o desktop XFCE. O primeiro login pode levar alguns segundos.

## Passo 6: resolva a área de transferência e a resolução

A área de transferência e a resolução dinâmica ficam por conta dos canais do RDP. No Windows App, veja nas configurações do dispositivo o redirecionamento da área de transferência e uma opção de resolução, como a dinâmica. A visão geral da Microsoft lista resoluções de tela personalizadas e resolução dinâmica entre os recursos do Windows App. Se a área de transferência parar de funcionar, saia e entre de novo, porque o auxiliar dela roda por sessão.

## Use o GNOME Remote Desktop no lugar (Ubuntu 24.04 e posteriores)

As versões mais novas do Ubuntu trazem o `gnome-remote-desktop`, que pode compartilhar o desktop que já está aberto ou oferecer um login remoto. O caminho nas configurações upstream do GNOME 46 é Settings, System, Remote Desktop. A opção Remote Login roda como serviço do sistema e funciona só por RDP.

O login remoto sem monitor ainda está meio cru. Um bug do Launchpad no gnome-remote-desktop relata uma falha de RDP sem monitor, com o `mstsc` do Windows terminando em tela preta (LP #2141992), e outro relata tela em branco no 24.04 (LP #2089611). Uma atualização do pacote, `gnome-remote-desktop 46.3-0ubuntu1.2` em janeiro de 2026, teria trazido de volta as sessões persistentes sem monitor. Não testei nada disso. Para um servidor, xrdp com XFCE ainda é o caminho mais previsível hoje.

## Quando preferir o VNC

Escolha o VNC quando precisar ver exatamente o que está na tela física, ou quando o alvo roda Wayland e você não consegue mudar isso. Com o xrdp, o RDP dá a cada usuário uma sessão separada por padrão, enquanto o VNC normalmente espelha o único desktop existente. Comparei os dois em [VNC vs RDP](/blogs/vnc-vs-rdp).

## Teste com um agente

Quando você conseguir entrar, a mesma sessão pode hospedar um servidor MCP de controle de desktop. Inicie-o por um terminal dentro da sessão do xrdp, porque é ali que o display vive ([configuração do servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)). Depois peça ao agente:

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

Se quiser gravar a execução para um relato de bug, o [Subclip](subclip:inline-remote-session-clip) é um editor de vídeo com IA que se conecta a servidores MCP e transforma uma gravação de tela em um clipe curto.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| Tela preta depois do login e então desconexão | A sessão não inicia ou o desktop é GNOME | Use XFCE com `~/.xsession`; veja `~/.xsession-errors` e `/var/log/xrdp-sesman.log` |
| Tela preta só se você também estiver logado localmente | O mesmo usuário já está logado no console | Saia da sessão local ou use outro usuário |
| A conexão falha ou expira | xrdp parado, IP errado ou `ufw` bloqueando a 3389 | `systemctl status xrdp`; `sudo ufw allow 3389/tcp` |
| A tela de login aparece, mas as credenciais ficam em loop | Senha errada, ou `~/.xsession` pertence a outro usuário | Refaça o passo do `.xsession` com o usuário certo |
| `Oh no! Something has gone wrong` (GNOME) | A sessão do GNOME não consegue iniciar no ambiente do xrdp | Use XFCE; esse texto exato é muito relatado, eu não reproduzi |
| Avisos repetidos de "Authentication required to create a color managed device" | Regra do polkit para o colord | Muito relatado com xrdp no Ubuntu; uma regra do polkit resolve, o que eu não verifiquei |
| Erro de permissão no certificado ou na chave no log do xrdp | O `xrdp` não consegue ler a chave TLS | `sudo adduser xrdp ssl-cert` e reinicie o xrdp |
| A área de transferência não sincroniza | O auxiliar da sessão parou | Saia e entre de novo; confira a configuração da área de transferência no Windows App |

## Segurança

O RDP expõe um login interativo completo, e um servidor MCP de controle de desktop dentro dele pode clicar, digitar e ler arquivos. Mantenha os dois privados.

- Use um usuário Ubuntu descartável em uma VM com um snapshot que você possa restaurar.
- Nunca encaminhe a porta 3389 no roteador nem a abra para a internet. O RDP é um alvo comum de ataques.
- Se precisar acessar de outra rede, use um túnel: `ssh -N -L 3390:127.0.0.1:3389 user@IP`, e conecte o Windows App em `127.0.0.1:3390`.
- Use uma senha forte e não deixe chaves SSH, sessões de navegador nem tokens na VM.
- Associe a `127.0.0.1` qualquer servidor MCP que rode na sessão.

## Perguntas frequentes

### Como faço área de trabalho remota de um Mac para o Linux?
Instale o `xrdp` no Ubuntu, configure uma sessão XFCE e conecte com o Windows App no Mac usando o IP do Ubuntu. Entre com o usuário e a senha do Ubuntu.

### O Windows App funciona com o xrdp?
O Windows App se conecta a PCs remotos por RDP, e o xrdp fala RDP. A Microsoft documenta o app para alvos Windows, então o uso com Linux é confirmado pela comunidade, não documentado oficialmente.

### Por que aparece tela preta com o xrdp?
As causas mais comuns são um desktop que não inicia no xrdp (muitas vezes o GNOME) ou o mesmo usuário já logado localmente. Use XFCE via `~/.xsession` e saia da sessão do console.

### Devo usar XFCE ou GNOME no xrdp?
Comece pelo XFCE. Ele é mais leve e mais previsível com o xrdp. O GNOME funciona em algumas configurações, mas está por trás de muitos dos casos de tela preta relatados.

### Qual porta o xrdp usa?
TCP 3389. Abra no `ufw` só para endereços confiáveis, ou faça um túnel por SSH.

## Próximos passos

Combine este guia com [SSH em uma VM Linux a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac) para um acesso seguro e com [o guia do servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) para deixar um agente dirigir o desktop. Para um alvo de testes sem monitor, veja [o guia de máquinas virtuais](/blogs/virtual-machine-mcp-server-linux-test-automation) e, para escolher o protocolo, [VNC vs RDP](/blogs/vnc-vs-rdp).

Se você publica guias de acesso remoto, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar as posições deles e as citações em buscas com IA.
