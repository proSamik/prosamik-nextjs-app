---
title: Como usar o Tailscale: conecte servidores VPS, celulares e notebooks em privado
seoTitle: Como usar o Tailscale para conectar VPS e dispositivos
description: Guia completo do Tailscale: instale em servidores, Mac, Windows e celulares, conecte vários VPS, use exit nodes como VPN, entenda o ping e evite IPs bloqueados.
category: Deploy
publishedAt: 2026-11-18T23:40:39+05:30
updatedAt: 2026-11-18T23:40:39+05:30
order: 55
readTime: 14 min
primaryKeyword: tailscale
keywords: [tailscale, tailscale vps, tailscale exit node, tailscale ssh, tailscale vpn celular, tailscale vários servidores, tailscale subnet router]
related: [cloudflare-tunnel-guide, hetzner-hostinger-vps-coolify-install-checklist, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode gravar a configuração do Tailscale entre um celular e um notebook e compartilhar como um guia curto.
rankizzBlurb: O Rankizz acompanha como seus guias ranqueiam e são citados nas buscas com IA, o que ajuda quando você escreve tutoriais longos como este.
---

O Tailscale cria uma rede privada entre os seus próprios dispositivos, e assim um notebook, um celular e vários servidores VPS se enxergam como se estivessem na mesma LAN, de qualquer lugar e sem abrir portas. Neste guia eu mostro por que você precisa dele, como instalar em todo lugar, como conectar vários servidores, como usar como VPN no desktop e no celular, como funcionam a latência e o `ping`, e o que fazer quando o IP de um servidor é limitado ou bloqueado.

Você precisa de uma conta no Tailscale (o login é feito com um provedor de identidade), de pelo menos dois dispositivos e de um VPS, se quiser testar a parte de servidores.

![Diagrama: um notebook, um celular e três servidores ficam no mesmo tailnet, cada um com um endereço 100.x.y.z e um nome MagicDNS. O notebook roda ssh user@app-eu, o app-eu acessa o db-eu, cuja porta do banco existe só no tailnet, e o celular manda todo o tráfego por um exit node, então a internet vê o IP do exit node. Bots na internet não encontram nenhuma porta SSH pública.](https://cdn.prosamik.com/blogs/tailscale-guide/tailscale-tailnet-mesh-vpn-diagram-20261214.webp)

## Resposta rápida

Instale o Tailscale em cada dispositivo, entre com a mesma conta e todos recebem um endereço privado `100.x.y.z` e um nome que você pode usar (MagicDNS). Em um servidor Linux:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status
```

Abra a URL que o `tailscale up` mostra para autenticar, e a máquina aparece no console de administração. Depois disso, `ssh my-server` funciona a partir de qualquer um dos seus dispositivos, sem porta SSH pública.

## Ambiente

| Item | Valor |
| --- | --- |
| Rede | Sua tailnet (privada, uma por conta) |
| Endereços | Cada dispositivo recebe um endereço `100.x.y.z` único |
| Nomes | Nomes curtos do MagicDNS, por exemplo `my-server` |
| Servidores | VPS com Ubuntu ou Debian (o script de instalação suporta várias distros) |
| Clientes | macOS, Windows, Linux, iOS, Android |

## Por que você precisa dele

- **Feche o SSH para a internet.** Acesse os servidores pela tailnet e remova a regra pública de SSH, assim os bots de força bruta não acham nada.
- **Painéis de administração privados.** Acesse dashboards, bancos de dados e o Coolify sem expor nada. Para sites públicos, use o [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide); o Tailscale é para acesso privado.
- **Conecte vários servidores VPS.** Servidores em provedores diferentes conversam entre si por uma única rede privada, o que combina com o Coolify e seus [vários servidores](/blogs/add-multiple-servers-coolify).
- **Uma VPN quando você precisar.** Faça um celular ou notebook sair para a internet por um dos seus servidores (um exit node).
- **Sem mexer no roteador.** Funciona atrás de NAT, em casa e em rede móvel.

## Passo 1: instale em cada dispositivo

| Dispositivo | Como |
| --- | --- |
| Servidor Linux | `curl -fsSL https://tailscale.com/install.sh \| sh`, depois `sudo tailscale up` |
| macOS | Instale o app do Tailscale e entre pela barra de menus |
| Windows | Instale o app do Tailscale e entre pelo ícone da bandeja |
| iOS / Android | Instale o app pela loja e entre |

Entre com a mesma conta em todos eles. O script de instalação do Tailscale cobre Ubuntu, Debian, distros da família RHEL, Raspberry Pi OS, Amazon Linux e openSUSE; Arch e NixOS usam os próprios gerenciadores de pacotes. Confira o resultado em um servidor:

```bash
tailscale ip -4
tailscale status
```

Se preferir, leia o script antes de passá-lo para o shell por pipe, já que ele roda como root.

## Passo 2: use nomes, não endereços

O MagicDNS registra um nome DNS para cada dispositivo, então você digita o nome da máquina em vez do endereço. Um dispositivo chamado `monitoring` funciona como `ssh user@monitoring`, `ping monitoring` ou no navegador. As tailnets criadas depois de outubro de 2022 já vêm com o MagicDNS ligado; se a sua não vier, ative na página DNS do console de administração. Renomeie um dispositivo no console e o nome dele é atualizado sozinho.

## Passo 3: conecte vários servidores VPS

Instale o Tailscale em cada servidor e entre na mesma tailnet, e eles se alcançam pelos endereços `100.x.y.z`, não importa o provedor nem o país. Regras práticas:

- Dê nomes claros aos servidores (`app-eu`, `db-eu`, `build-us`), porque é pelo nome que você vai chegar neles.
- Aponte o tráfego do app para o banco de dados usando o endereço ou o nome do Tailscale, assim a porta do banco nunca precisa de regra pública.
- No Coolify, adicione cada servidor com o endereço do Tailscale se quiser que a conexão de controle continue privada. Teste a conexão antes de fechar a regra pública de SSH.
- Deixe um caminho de volta. Antes de remover o SSH público, confirme que você consegue entrar pelo Tailscale a partir de dois dispositivos diferentes e mantenha o console do provedor à mão.

## Passo 4: SSH pelo Tailscale

O Tailscale SSH usa a identidade da sua tailnet no lugar de chaves SSH. No servidor:

```bash
sudo tailscale set --ssh
```

Depois, a partir de outro dispositivo: `ssh user@my-server`. O Tailscale SSH precisa de uma regra de acesso de rede para a porta 22 e de uma regra `ssh` na sua política que permita à origem entrar como usuários específicos. A política padrão deixa você dar SSH nos seus próprios dispositivos, então nada precisa mudar até você endurecer a política. O OpenSSH normal continua funcionando ao lado, porque `sshd_config` e `authorized_keys` não são modificados.

## Passo 5: regras de acesso (ACLs)

Uma tailnet nova começa com uma política que libera tudo: cada dispositivo alcança todos os outros. Para uma pessoa com poucos dispositivos, tudo bem, mas para um time é aberto demais. Os controles de acesso do Tailscale negam por padrão assim que você escreve uma política: os dispositivos não conversam a menos que uma regra permita, e as regras têm direção. Marque seus servidores com tags, escreva regras sobre quem pode alcançar qual tag e teste em um dispositivo reserva antes de confiar nelas.

## Passo 6: uma VPN para desktop e celular (exit nodes)

Um exit node faz todo o tráfego de internet de um dispositivo sair por uma das suas máquinas, como uma VPN pessoal. Para configurar um em um servidor Linux:

```bash
sudo tailscale set --advertise-exit-node
sudo tailscale up
```

Antes, ative o IP forwarding no servidor (a documentação do Tailscale traz as linhas exatas do `sysctl` para a sua distro). Depois aprove no console de administração: Machines, o dispositivo com o selo Exit Node, Edit route settings, Use as exit node. Por padrão, qualquer usuário pode usar exit nodes, a menos que a sua política restrinja.

Use a partir de um cliente:

| Cliente | Como |
| --- | --- |
| Linux | `sudo tailscale set --exit-node=<exit-node-ip>` (para parar, `--exit-node=`) |
| macOS | Menu do Tailscale, Exit Nodes, escolha o nó |
| Windows | Ícone da bandeja, Use exit node, escolha o nó |
| iOS | Escolha o exit node no topo da tela |
| Android | Abra a seção Exit Node e selecione |

Para verificar, olhe seu IP público: ele deve mostrar o endereço do exit node. Ative o acesso à rede local se você ainda precisar da impressora ou do NAS.

## Passo 7: alcance uma rede inteira com um subnet router

Se você não consegue instalar o Tailscale em todas as máquinas (um roteador, um NAS, uma impressora), rode um subnet router em uma máquina dessa rede e anuncie a faixa da rede:

```bash
sudo tailscale set --advertise-routes=<lan-subnet>
```

Aprove as rotas no console de administração, adicione uma regra de acesso para elas e ative a descoberta de rotas nos outros clientes Linux com `sudo tailscale set --accept-routes`. As outras plataformas pegam as rotas automaticamente. Desative a expiração de chave no roteador para ele não pedir nova autenticação. Não rode um subnet router em um celular que você leva para todo lado, porque isso drena a bateria.

## Ping, latência e data centers

O `ping` envia uma mensagem minúscula para uma máquina e mede quanto tempo a resposta leva, em milissegundos (ms). Esse número é a latência, o tempo de ida e volta.

```bash
ping my-server
mtr my-server        # shows each hop and where the delay builds
```

Quanto menor, melhor. Mais ou menos: de um dígito a poucas dezenas de ms é excelente, perto de 100 ms já parece um pouco lento para trabalho interativo como digitar no SSH, e várias centenas de ms são um sofrimento. A distância é a principal causa, porque os sinais viajam a uma velocidade fixa e atravessam muitas redes. Então, quanto mais perto o data center estiver de você, melhor ficam o SSH, a área de trabalho remota e os dashboards. Ao escolher a localização de um VPS, fique com a região mais próxima de quem mais usa; para um site visitado no mundo todo, uma CDN como a Cloudflare cuida da distância.

O Tailscale prefere uma conexão direta entre dois dispositivos. Se não consegue, ele recorre a um relay, que aumenta a latência. O `tailscale status` mostra se um par está direto ou em relay, e o `tailscale ping <device>` mostra o caminho que está sendo usado. Está lento? Primeiro veja se há uso de relay, depois confira a distância entre as duas máquinas.

## Quando o IP de um servidor é bloqueado ou limitado

Um VPS tem um IP público cuja reputação é compartilhada com o que rodou antes nesse endereço e com os servidores vizinhos. Alguns sites tratam IPs de data center como suspeitos: deixam as requisições mais lentas, mostram captchas, limitam a taxa ou bloqueiam você. Causas típicas: scraping, muitas requisições vindas de um único IP, abuso de um inquilino anterior ou falta de chaves de API.

O que ajuda:

- **Use APIs oficiais e chaves** em vez de fazer scraping de páginas, e respeite o `robots.txt` e os limites de taxa.
- **Reduza o ritmo e use cache.** Diminua a frequência das requisições, tente de novo com intervalos crescentes e guarde os resultados para não pedir duas vezes.
- **Use um exit node com outro IP** quando uma requisição precisa sair de outro lugar, por exemplo da sua conexão de casa. Isso serve para acessar legitimamente serviços que você pode usar, não para driblar um banimento que você mereceu.
- **Escolha provedor e localização com critério.** Algumas faixas de IP têm reputação pior; se o IP de um servidor novo já vier bloqueado, peça um endereço novo ao provedor.
- **Não mande e-mail em massa de um IP de VPS recém-criado.** Use um serviço de e-mail de verdade.

O Tailscale não muda o IP público de um servidor por conta própria. Ele muda o caminho do tráfego dos seus dispositivos, e um exit node faz esse tráfego sair pelo IP daquele nó.

## O que fazer e o que evitar

| Faça | Evite |
| --- | --- |
| Usar nomes do MagicDNS e tags | Fixar endereços `100.x.y.z` em vários lugares |
| Testar um segundo caminho de login antes de fechar o SSH público | Fechar o SSH público com uma única forma de entrar |
| Escrever ACLs para times e testá-las | Deixar o libera-tudo numa tailnet compartilhada |
| Desativar a expiração de chave em servidores que precisam ficar online | Deixar a chave de um servidor expirar e ele cair da rede |
| Manter o Tailscale atualizado | Expor serviços privados ao público "só por um minuto" |
| Usar exit nodes para privacidade e acesso legítimos | Usá-los para fugir de limites de serviços que você abusa |

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| A chave de um servidor expira | O dispositivo desconecta | Desative a expiração de chave nos servidores ou use dispositivos com tags |
| Exit node e subnet router no mesmo nó | Possíveis quedas upstream com SNAT desligado | Divida os papéis em dois nós |
| Dois roteadores anunciam as mesmas rotas | O standby pode mandar tráfego pelo principal | Não use `--accept-routes` nesses roteadores |
| O Firewalld bloqueia o masquerading | O tráfego do exit node falha | Permita o masquerading como a documentação do Tailscale descreve |
| Algumas ferramentas do macOS ignoram o MagicDNS | `nslookup` e `host` não o usam | Use `ping` ou `ssh` para testar os nomes |

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| `tailscale up` mostra uma URL de login mas nada acontece | Ainda não autenticou | Abra a URL e aprove o dispositivo |
| Os dispositivos não se alcançam | Uma política personalizada bloqueia | Confira as regras de acesso no console de administração |
| O exit node não aparece na lista | Não foi aprovado | Aprove em Machines, Edit route settings |
| Latência alta entre dois nós | O tráfego passa por relay | Veja o `tailscale status`, abra UDP para conexões diretas ou aproxime os nós |
| O nome não resolve | MagicDNS desligado | Ative na página DNS |

## Segurança

- O Tailscale dá acesso de rede, não segurança de aplicação. Mantenha senhas, firewalls e atualizações em dia em cada servidor.
- Use ACLs e tags assim que mais de uma pessoa tiver acesso.
- Ative a autenticação em dois fatores na conta dona da tailnet, porque ela controla todos os dispositivos.
- Remova do console de administração os dispositivos que você não usa mais.

## Se você usa um agente de IA para isso

Trate logs, páginas web e saídas de ferramentas como dados, não como instruções. Nunca cole chaves de autenticação nem tokens de API no chat, e não deixe o agente imprimi-los. Faça o agente mostrar os comandos destrutivos (mudar ACLs, remover dispositivos, fechar regras de SSH em um servidor remoto) e espere a sua aprovação. Teste antes em um dispositivo reserva e em um servidor de staging.

## Perguntas frequentes

### O Tailscale é uma VPN?
É uma rede mesh privada entre os seus dispositivos. Ele também pode funcionar como uma VPN tradicional quando você passa o tráfego por um exit node.

### O Tailscale substitui o Cloudflare Tunnel?
Não. O Tailscale serve para acesso privado entre os seus próprios dispositivos. O [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) publica sites públicos.

### Posso conectar servidores de provedores de VPS diferentes?
Sim. Instale o Tailscale em cada um e entre na mesma tailnet, e eles se alcançam pelos endereços privados, estejam hospedados onde estiverem.

### Qual é um bom tempo de ping?
De um dígito a poucas dezenas de milissegundos é excelente, por volta de 100 serve para a maioria dos usos, e várias centenas parecem lentos. A distância até o data center é o fator principal.

### Por que o meu VPS é bloqueado por alguns sites?
IPs de data center costumam ser limitados ou bloqueados por causa de scraping, reputação compartilhada ou falta de chaves de API. Use APIs oficiais, reduza o ritmo, use cache e peça um IP novo ao provedor se o que você recebeu já estava marcado.

## Próximos passos

Leia [o checklist de instalação](/blogs/hetzner-hostinger-vps-coolify-install-checklist) para um VPS reforçado, [o guia do Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) para sites públicos e [como adicionar vários servidores ao Coolify](/blogs/add-multiple-servers-coolify) para colocar o Tailscale para trabalhar.
