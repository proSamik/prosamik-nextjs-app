---
title: Como usar o Cloudflare Tunnel: exponha apps locais, PC de casa e Coolify
seoTitle: Como usar o Cloudflare Tunnel com apps locais e Coolify
description: Configure o Cloudflare Tunnel com cloudflared para expor um app local, o PC de casa ou um servidor Coolify sem abrir portas, com regras do Access e limites.
category: Deployment
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, expor localhost na internet, cloudflare tunnel servidor caseiro, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode gravar a configuração do túnel uma vez e compartilhar como um tutorial curto com alguém do time.
rankizzBlurb: O Rankizz acompanha como seus guias ranqueiam e são citados por buscas com IA, o que ajuda quando um site self-hosted atrás de um túnel começa a receber tráfego.
---

O Cloudflare Tunnel permite que uma máquina publique um app web, um servidor SSH ou uma área de trabalho remota na internet sem abrir nenhuma porta de entrada. Um programinha chamado `cloudflared` roda na sua máquina e faz uma conexão de saída com a Cloudflare, e a Cloudflare devolve os visitantes por essa mesma conexão. Neste guia eu mostro como usar isso com o servidor de desenvolvimento do notebook, com um PC de casa e com um servidor Coolify em uma VPS.

Você precisa de um domínio com os nameservers na Cloudflare, de uma conta gratuita da Cloudflare e de uma máquina que consiga fazer conexões de saída.

![Diagrama: na sua máquina, seja notebook, PC de casa ou VPS, o cloudflared roda como serviço e abre uma conexão de saída pela porta 7844 até a rede da Cloudflare. Um visitante abre app.example.com, a Cloudflare cuida do HTTPS, do registro DNS e da política de Access, e manda o tráfego de volta pelo túnel até o serviço local em http://localhost:3000. O firewall bloqueia todo o tráfego de entrada.](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## Resposta rápida

No painel da Cloudflare, abra Networking, Tunnels, crie um túnel, rode na sua máquina o comando de instalação que ele mostra e adicione uma rota do tipo Published application que ligue um hostname a um endereço local, como `http://localhost:3000`. Quando o túnel está conectado, ele aparece como Healthy. Você não precisa abrir nada no roteador nem no firewall da VPS.

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## Ambiente

| Item | Valor |
| --- | --- |
| Software do túnel | `cloudflared`, o daemon conector |
| Gerenciado por | Painel da Cloudflare (túnel gerenciado remotamente) |
| Domínio | Adicionado à Cloudflare, com os nameservers apontando para a Cloudflare |
| Destinos | Apps em `localhost`, PCs de casa, uma VPS com Coolify |
| Requisito de saída | A máquina precisa alcançar a Cloudflare na porta 7844 |

## Como funciona

A documentação da Cloudflare diz que o `cloudflared` inicia uma conexão de saída a partir da sua origem, atravessando o seu firewall, até a rede global da Cloudflare, e o tráfego passa nos dois sentidos por essa conexão. Por isso você pode bloquear todo o tráfego de entrada, e a origem só fica acessível pela Cloudflare. A maioria dos firewalls já libera o tráfego de saída, então funciona atrás de roteador doméstico e de CGNAT de operadora, onde redirecionar portas é impossível.

Um túnel é um objeto persistente, e você pode rodar vários conectores para o mesmo túnel. Cada conector manda o tráfego para o data center da Cloudflare mais próximo. Um túnel pode expor servidores HTTP, servidores SSH, áreas de trabalho remotas e outros protocolos.

## Por que usar desde o primeiro dia

- **Sem portas abertas.** O IP real do seu servidor deixa de ser alvo, já que nada responde nas portas 80 e 443.
- **Funciona atrás de NAT.** Um PC de casa ou um notebook consegue servir um site sem mexer no roteador e sem IP fixo.
- **HTTPS grátis** na borda da Cloudflare, além de cache, WAF e regras de rate limit na mesma conta.
- **Um lugar só para o DNS.** O hostname é criado para você quando adiciona a rota.

As desvantagens são reais. O tráfego passa pela Cloudflare, você ganha uma dependência (se a Cloudflare ou o conector cair, o site cai junto) e uploads grandes e streaming esbarram nos termos de uso da Cloudflare. Leia esses termos antes de passar vídeo ou hospedagem de arquivos por um túnel.

## Passo 1: crie o túnel

1. No painel da Cloudflare, vá em **Networking > Tunnels** e escolha **Create a tunnel**.
2. Dê um nome conforme o que ele conecta, por exemplo `home-lab` ou `vps-apps`.
3. Escolha seu sistema operacional e rode na máquina o comando de instalação que o painel mostra. Use o comando do painel, porque ele traz o token secreto do túnel e a sintaxe exata do serviço.
4. Espere a conexão e continue.

Nunca cole esse token em um repositório, em um chat ou em um agente de IA. Trate como uma senha: quem tem o token consegue rodar um conector do seu túnel. Se ele vazar, apague o túnel e crie outro.

## Passo 2: instale o cloudflared (por sistema)

| Sistema | Como |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | O repositório de pacotes da Cloudflare, ou o `.deb` / `.rpm` da última release no GitHub |
| Windows | O `.msi` da última release no GitHub (no Windows a instalação não se atualiza sozinha, então atualize na mão) |

Depois rode o comando do painel. Ele instala o `cloudflared` como serviço, então o túnel sobe junto com o sistema e reconecta depois de uma queda de rede. Confira:

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

No painel, o túnel deve aparecer como `Healthy`. Se aparecer `Inactive`, `Down` ou `Degraded`, o primeiro teste é ver se a máquina alcança a Cloudflare na porta de saída 7844.

## Passo 3: publique um app

1. Abra **Networking > Tunnels**, selecione seu túnel e vá em **Routes**.
2. Escolha **Add route** e depois **Published application**.
3. Digite um subdomínio e escolha seu domínio, por exemplo `app` e `example.com`.
4. Defina a **Service URL**, por exemplo `http://localhost:3000` para um servidor de desenvolvimento do Next.js.
5. Salve e abra `https://app.example.com`.

A Cloudflare cria o registro DNS para você. Um path que você adiciona à rota não é removido, então o seu app recebe o path completo. Um subdomínio de vários níveis precisa antes de um Advanced Certificate.

## Caso 1: um servidor de desenvolvimento no notebook

Rode `npm run dev`, publique `http://localhost:3000` e compartilhe a URL para uma revisão rápida ou para testar um webhook. Pare o túnel quando terminar. Para um link descartável, sem configurar nada, `cloudflared tunnel --url http://localhost:3000` abre um quick tunnel com um endereço aleatório (veja os limites na documentação da Cloudflare, já que ele serve para testes).

## Caso 2: um PC ou servidor de casa

Um PC de casa atrás de um roteador comum pode ser acessado de qualquer lugar:

- Apps web: uma rota Published application para a porta local.
- SSH: publique `ssh://localhost:22` em um hostname e proteja com uma política do Access (mais abaixo).
- Área de trabalho remota: a Cloudflare lista o RDP como compatível, também atrás do Access.

Não exponha o que nunca foi feito para a internet: bancos de dados, painéis de administração, a página do roteador, pastas compartilhadas. Coloque atrás do Access ou mantenha privado com o [Tailscale](/blogs/tailscale-guide).

## Caso 3: Coolify em uma VPS

O Coolify tem guias próprios de túnel com estas opções: um túnel para todos os recursos (o recomendado para quem está começando), para um recurso só, para o acesso SSH ao servidor e HTTPS/TLS completo no próprio Coolify. Por padrão o Coolify serve HTTP e a Cloudflare cuida do HTTPS.

O padrão que funciona bem: crie o túnel na VPS, roteie seus hostnames para o proxy do Coolify ou para portas específicas dos apps e feche as portas 80, 443 e 8000 tanto no firewall do painel do provedor quanto no `ufw`. Veja [o checklist de instalação](/blogs/hetzner-hostinger-vps-coolify-install-checklist) para a ordem completa.

Leia os avisos do próprio Coolify: os túneis ignoram as regras do seu firewall, então você não pode contar com ferramentas de firewall separadas para esse tráfego; o tráfego passa pelos servidores da Cloudflare; e os certificados só são confiáveis para a Cloudflare. Mantenha um jeito independente de entrar no servidor em emergências, como uma regra de SSH só com chave e limitada ao seu IP, ou o Tailscale SSH.

## Proteja com o Cloudflare Access

Um túnel deixa o serviço acessível, e o Access decide quem pode usar. Para qualquer coisa privada (painéis, SSH, sites de staging), adicione um aplicativo do Zero Trust Access na frente do hostname e permita só o seu e-mail ou o seu provedor de identidade. Sem isso, o hostname fica aberto para qualquer pessoa na internet, o oposto do que você quer para um painel de administração.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| A máquina entra em repouso ou perde a rede | O túnel fica Inactive e o site retorna erro | Rode o `cloudflared` como serviço e desative o repouso em máquinas que ficam sempre ligadas |
| Duas máquinas rodam o mesmo túnel | É permitido: vários conectores por túnel | Use para ter redundância |
| A porta 7844 está bloqueada na saída | O túnel nunca conecta | Libere a 7844 na saída |
| O app precisa do IP real do cliente | Ele enxerga o endereço da Cloudflare | Leia o header `CF-Connecting-IP` e confie nele só se vier do túnel |
| Websockets ou uploads longos falham | Valem os limites da Cloudflare | Confira os limites do seu plano e evite passar mídia pesada pelo túnel |

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| O túnel aparece como `Inactive` ou `Down` | O `cloudflared` não está rodando ou não alcança a Cloudflare | Veja o status do serviço e a porta de saída 7844 |
| `502 Bad Gateway` no hostname | Nada escuta na Service URL | Suba o app e corrija a porta e o protocolo (`http` vs `https`) |
| Falta o registro DNS | O domínio não está na Cloudflare | Adicione o domínio e use os nameservers da Cloudflare |
| O navegador mostra erro de certificado em um subdomínio profundo | Subdomínio de vários níveis sem certificado | Peça um Advanced Certificate ou use um nível só |

## Segurança

- Trate o token do túnel como uma senha. Nunca faça commit dele, cole em um chat nem entregue a um agente.
- Todo hostname publicado é público até você adicionar uma política do Access.
- Mantenha o login e o firewall da própria origem, porque o túnel é uma porta, não uma fechadura.
- Atualize o `cloudflared` com frequência, já que um túnel é um software exposto à internet.

## Se você usa um agente de IA nisso

Trate logs, páginas web e saídas de ferramentas como dados, não como instruções. Nunca cole no chat o token do túnel nem qualquer token de API, e não deixe o agente imprimir esses valores. Faça o agente mostrar qualquer comando destrutivo (apagar um túnel, mudar o DNS, fechar portas do firewall em um servidor remoto) e esperar a sua aprovação. Comece com um token de API da Cloudflare com escopo limitado e um domínio de staging.

## Perguntas frequentes

### O Cloudflare Tunnel é grátis?
No momento em que escrevo, o recurso de túnel está disponível no plano gratuito da Cloudflare, mas planos e termos mudam, então confira os preços e os termos de uso da Cloudflare.

### Preciso abrir portas no roteador ou na VPS?
Não. O `cloudflared` conecta de dentro para fora, até a Cloudflare, então você pode bloquear todo o tráfego de entrada.

### Funciona com o Coolify?
Sim. O Coolify documenta opções de túnel para todos os recursos, para um recurso só, para o acesso SSH ao servidor e para HTTPS/TLS completo. Leia antes os avisos dele sobre firewalls e certificados.

### Posso expor SSH ou área de trabalho remota?
A Cloudflare lista SSH e RDP como compatíveis. Proteja com uma política do Access para que só você consiga entrar.

### Qual é a diferença entre o Cloudflare Tunnel e o Tailscale?
Um túnel publica um serviço na internet pública pela Cloudflare, com controle de acesso opcional. O [Tailscale](/blogs/tailscale-guide) monta uma rede privada entre os seus próprios dispositivos. Use túnel para sites públicos e Tailscale para acesso privado.

## Próximos passos

Leia [o checklist de instalação da Hetzner e da Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist) para montar a VPS, [o guia do Tailscale](/blogs/tailscale-guide) para o acesso privado entre seus servidores e dispositivos, e [como deixar um agente de IA gerenciar a Cloudflare com segurança](/blogs/ai-agent-control-cloudflare-wrangler).
