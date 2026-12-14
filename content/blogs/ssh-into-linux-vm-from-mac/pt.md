---
title: Como fazer SSH em uma VM Linux a partir de um Mac
seoTitle: Como fazer SSH em uma VM Linux pelo Mac (passo a passo)
description: Instale o OpenSSH no Ubuntu, ache o IP da VM, entre pelo macOS com chaves ed25519, reforce o sshd e abra um túnel para um servidor MCP em localhost.
category: Acesso remoto
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: ssh no linux pelo mac
keywords: [ssh em vm linux pelo mac, servidor openssh ubuntu, ssh-copy-id mac, túnel ssh mcp, ssh ubuntu utm, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, útil para transformar uma gravação de tela de terminal e desktop de uma sessão Linux remota em um tutorial curto.
rankizzBlurb: O Rankizz acompanha posições de palavras-chave e citações em buscas com IA por web app, API REST e MCP, para você ver se um tutorial como este está sendo encontrado.
---

Este guia leva você de uma máquina Ubuntu recém-instalada até um `ssh linux-vm` funcionando no seu Mac, com chave, sem senha e com um túnel SSH para um servidor MCP que só escuta em localhost. Vale para um convidado do UTM, qualquer outra VM ou uma máquina Ubuntu dedicada.

Os comandos vêm da documentação do OpenSSH no Ubuntu e das ferramentas padrão do OpenSSH, conferidos em 2026-11-17. Eu mesmo não rodei isso em uma VM Linux. O que eu fiz foi entrar por SSH no meu convidado Windows 11 no UTM, e isso está em [SSH em uma VM Windows a partir de um Mac](/blogs/ssh-into-windows-vm-from-mac).

![Diagrama: no Mac, um cliente MCP ou o curl chama http://127.0.0.1:5200/mcp. O ssh -N -L encaminha a porta 5200 do Mac por SSH, na porta 22, até o ssh.service na VM Ubuntu, que só aceita chaves depois que PasswordAuthentication no entra num arquivo drop-in. O túnel termina no loopback da VM, 127.0.0.1:5200, onde o computer-use-linux escuta com um token bearer. Da rede, só a porta 22 é acessível.](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## Resposta rápida

1. No Ubuntu: `sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. Descubra o IP: `ip -br addr`
3. No Mac: `ssh-keygen -t ed25519` e depois `ssh-copy-id user@IP`
4. Entre com `ssh user@IP`
5. Desative o login por senha com um arquivo em `/etc/ssh/sshd_config.d/`
6. Abra um túnel para um servidor MCP: `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## Passo 1: instale o servidor SSH no Ubuntu

O Ubuntu Desktop nem sempre vem com servidor SSH. Instale e deixe iniciar junto com o sistema. No Ubuntu o serviço se chama `ssh`, não `sshd`.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

Você deve ver `active (running)`. Se mais tarde o login disser `Connection refused`, o culpado costuma ser este passo.

## Passo 2: ache o IP da VM

```bash
ip -br addr
```

Procure a linha com estado `UP` e um endereço como `192.168.x.x/24`. No UTM com Shared Network, o convidado normalmente fica em `192.168.x.x`; meu convidado Windows também estava em um endereço privado `192.168.x.x`. Você também pode rodar `utmctl ip-address "Ubuntu"` no Mac, que aparece na documentação do UTM, mas não consegui conferir o formato da saída. A página de rede do UTM diz que o Shared Network deixa host e convidado se alcançarem diretamente. Uma rede Host Only bloqueia o acesso à internet, e Bridged coloca a VM na sua LAN.

## Passo 3: entre por SSH a partir do Mac

O macOS já vem com `ssh`. Use o nome de usuário que você criou no Ubuntu.

```bash
ssh <user>@<vm-ip>
```

Na primeira conexão aparece uma pergunta sobre a impressão digital: `Are you sure you want to continue connecting (yes/no/[fingerprint])?`. Digite `yes`. Depois informe a senha. Você deve cair no prompt do shell do Ubuntu.

## Passo 4: troque para autenticação por chave

Chaves são mais seguras que senhas e deixam as ferramentas conectarem sem perguntar nada. A documentação do Ubuntu recomenda ed25519.

No Mac:

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

O último comando deve entrar sem pedir a senha da conta. Ele pode pedir a passphrase da chave, se você definiu uma. Se ainda pedir senha, confira se `~/.ssh/authorized_keys` na VM não é gravável por outros: `chmod go-w ~/.ssh/authorized_keys`.

## Passo 5: crie um alias curto em `~/.ssh/config`

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

Agora `ssh linux-vm` funciona. Como o endereço de um convidado do UTM pode mudar depois de reiniciar, atualize o `HostName` se a conexão der timeout.

## Passo 6: copie arquivos com scp e rsync

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

O `rsync` só envia o que mudou, então é melhor para dados de teste que você repete. Os dois usam a mesma chave SSH.

## Passo 7: abra o firewall só se precisar

O Ubuntu normalmente deixa o `ufw` inativo. Confira:

```bash
sudo ufw status
```

Se estiver `active`, libere o SSH antes de qualquer outra coisa, ou você pode se trancar para fora:

```bash
sudo ufw allow OpenSSH
```

Com um túnel SSH você não abre nenhuma porta de MCP.

## Passo 8: desative a senha depois que a chave funcionar

Só faça isso depois de confirmar um login por chave em um segundo terminal. A documentação do Ubuntu usa um arquivo drop-in, que tem precedência sobre o `sshd_config` porque o Ubuntu inclui `sshd_config.d/*.conf` no topo e o OpenSSH usa o primeiro valor que lê.

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

O `sshd -t` não imprime nada se a configuração for válida. Mantenha a sessão atual aberta até um novo login funcionar. Extras opcionais: `PermitRootLogin no` e uma linha `AllowUsers <user>`.

## Passo 9: túnel para um servidor MCP em localhost

Um servidor MCP de controle de desktop deve escutar em `127.0.0.1` dentro da VM. Um redirecionamento de porta local deixa o Mac chegar até ele sem abrir nada na rede. Por exemplo, com o `computer-use-linux` rodando com `--listen 127.0.0.1:5200` ([configuração aqui](/blogs/linux-mcp-server-ubuntu-desktop-control)), rode isto no Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` significa sem comando remoto, e `-L` redireciona a porta 5200 do Mac para a porta 5200 do loopback da VM. Deixe rodando. Em outro terminal do Mac:

```bash
curl -i http://127.0.0.1:5200/mcp
```

O upstream diz que uma requisição sem o bearer token retorna `401`, o que mostra que o túnel chegou ao servidor. Depois aponte seu cliente MCP para `http://127.0.0.1:5200/mcp` com o header bearer. Para facilitar, você pode adicionar `LocalForward 5200 127.0.0.1:5200` à entrada do host `linux-vm` e depois usar `ssh -N linux-vm`.

Em princípio, também dá para usar `ssh user@host computer-use-linux mcp` como inicialização stdio. Não consegui confirmar que funciona com um servidor de controle de desktop, porque o servidor precisa das variáveis `DISPLAY` e D-Bus da sessão de desktop.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `openssh-server` ausente ou parado | `sudo apt install openssh-server`, `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | IP errado, VM desligada ou `ufw` bloqueando | Confira de novo o `ip -br addr`; `sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | `openssh-server` não está instalado | `sudo apt install openssh-server` (no Ubuntu a unit se chama `ssh`) |
| `Permission denied (publickey)` | Chave não instalada ou permissões erradas | `ssh-copy-id`; `chmod 700 ~/.ssh`; `chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | A VM foi recriada ou o IP foi reaproveitado | `ssh-keygen -R <vm-ip>` e conecte de novo |
| `bind [127.0.0.1]:5200: Address already in use` | Porta local ocupada | Escolha outra porta local, como `-L 5201:127.0.0.1:5200` |
| O túnel funciona, mas o `curl` trava | O servidor MCP não está rodando | Inicie-o dentro da sessão de desktop |
| Trancado para fora depois do reforço | Senha desativada e nenhuma chave funcionando | Use o console da VM no UTM para corrigir o arquivo drop-in |

## Segurança

O SSH dá acesso total ao shell, então proteja bem. Um MCP de controle de desktop atrás dele também pode clicar, digitar e ler arquivos.

- Use um usuário descartável e um snapshot ou clone para onde você possa voltar.
- Não deixe na VM chaves SSH reais, credenciais de nuvem nem sessões de navegador.
- Desative o login por senha quando as chaves funcionarem. Coloque uma passphrase na chave.
- Nunca redirecione a porta 22 nem a porta do MCP pelo roteador ou para a internet.
- Faça os servidores MCP escutarem em `127.0.0.1` e acesse só por `-L`.
- Não use `-L 0.0.0.0:...` nem `-g`, que expõem a porta redirecionada para a sua rede.

## Perguntas frequentes

### Como faço SSH em uma VM Linux a partir de um Mac?
Instale o `openssh-server` na VM, descubra o IP com `ip -br addr` e rode `ssh user@IP` no Terminal do macOS. Use o `ssh-copy-id` para passar ao login por chave.

### Como se chama o serviço SSH no Ubuntu?
Chama-se `ssh` (`ssh.service`), então use `sudo systemctl enable --now ssh`, como a própria documentação do Ubuntu faz.

### Por que minha VM do UTM tem um endereço 192.168.x.x?
O modo Shared Network do UTM coloca o convidado em uma rede que o host roteia diretamente, e essa faixa é a típica. A documentação do UTM descreve o modo, mas não informa a faixa.

### Consigo acessar do meu Mac um servidor MCP em localhost?
Sim, com `ssh -N -L 5200:127.0.0.1:5200 user@IP`. Depois o cliente no Mac usa `http://127.0.0.1:5200/mcp`.

### Devo deixar o login por senha ligado?
Desligue quando o login por chave estiver funcionando. Teste uma sessão nova antes de reiniciar o `ssh`.

## Próximos passos

Configure o servidor com [o guia do servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) ou siga [o guia do UTM](/blogs/utm-mcp-server-linux-test-automation). Para ver o desktop você mesmo, use [RDP de um Mac para Linux](/blogs/rdp-from-mac-to-linux).

Se você escreve guias como este, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar como eles ranqueiam e quando a busca com IA os cita.
