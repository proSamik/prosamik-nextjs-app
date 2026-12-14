---
title: Como fazer self-hosting com Coolify: checklist de instalação em um VPS Hetzner ou Hostinger
seoTitle: Como instalar o Coolify em um VPS Hetzner ou Hostinger
description: Checklist para configurar um VPS Hetzner ou Hostinger e instalar o Coolify: chave SSH, firewall, script oficial, domínio, HTTPS, primeiro app e backups.
category: Deploy
publishedAt: 2026-11-18T23:32:17+05:30
updatedAt: 2026-11-18T23:44:28+05:30
order: 49
readTime: 10 min
primaryKeyword: checklist de instalação do coolify
keywords: [checklist instalação coolify, instalar coolify na hetzner, instalar coolify na hostinger, configurar vps com coolify, self hosting nextjs em vps, primeiro login no coolify]
related: [cloudflare-tunnel-guide, tailscale-guide, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode gravar sua própria instalação do Coolify uma vez e guardar como um clipe curto de referência.
rankizzBlurb: O Rankizz acompanha como seus guias ranqueiam e são citados pelas buscas com IA, o que ajuda quando uma checklist de instalação precisa ser encontrada.
---

Esta é uma checklist para ir do zero a uma instância do Coolify funcionando em um VPS novo na Hetzner ou na Hostinger. Cada passo é uma tarefa que você pode marcar, com o comando ou a configuração que importa. No fim, você tem um primeiro app no ar e backups configurados.

Ela não repete o passo a passo completo. Para fazer o deploy de um app Next.js depois disso, leia [como hospedar Next.js em um VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify). Para comparar os provedores, leia [Hostinger vs Hetzner para self-hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

![Diagrama: o checklist de 14 passos como um caminho só. Escolha Hetzner ou Hostinger, crie uma chave SSH, crie o servidor Ubuntu LTS, faça login, atualize o sistema, adicione um usuário sem root, configure dois firewalls, coloque o Cloudflare Tunnel, instale o Coolify como root, crie a conta de admin na hora e depois DNS, HTTPS, um primeiro app pequeno e backups fora do servidor. Mais tarde, o Coolify adiciona outros servidores por SSH.](https://cdn.prosamik.com/blogs/hetzner-hostinger-vps-coolify-install-checklist/vps-coolify-install-checklist-steps-diagram-20261214.webp)

## Resposta rápida

Crie um VPS Ubuntu com a sua chave SSH, atualize, crie um usuário não-root, configure o firewall do painel do provedor mais o `ufw`, coloque o Cloudflare Tunnel na frente e rode o script oficial de instalação do Coolify como root. Abra o painel na porta 8000, crie a conta de admin imediatamente, configure um domínio com um registro A, ative o HTTPS, faça o deploy de um app e configure os backups. O comando oficial de instalação da documentação do Coolify é:

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Quando o Coolify já roda em um servidor, adicionar mais VPS é fácil, porque o Coolify gerencia todos por SSH a partir do mesmo painel.

## Ambiente

| Item | Valor |
| --- | --- |
| Provedor | Hetzner Cloud ou Hostinger VPS |
| Sistema operacional | Uma distribuição Linux compatível; esta checklist usa Ubuntu LTS |
| Tamanho mínimo | 2 núcleos de CPU, 2 GB de RAM, 10 GB de disco (segundo a documentação do Coolify) |
| Arquitetura | amd64 ou arm64 |
| Sua máquina | Qualquer terminal com `ssh` (Mac, Linux, Windows) |
| Placeholders | `<server-ip>`, `<user>`, `app.example.com` |

A documentação do Coolify indica o mínimo de 2 núcleos de CPU, 2 GB de RAM e 10 GB de disco. Apps de verdade com build no mesmo servidor precisam de mais RAM, então escolha um plano maior se você for gerar imagens do Next.js nele. Preços e planos mudam, então, em novembro de 2026, confira a página de preços de cada provedor.

## Checklist 1: escolha um provedor

- [ ] Escolha Hetzner Cloud ou Hostinger VPS.
- [ ] Escolha uma região perto dos seus usuários.
- [ ] Confirme que o plano atende ao mínimo de 2 CPUs, 2 GB de RAM e 10 GB de disco.

Se você é iniciante ou está usando um VPS pela primeira vez, recomendo começar pela Hetzner: use, analise e aprenda com os seus erros. Se mais tarde você sentir que precisa de um VPS de longo prazo, a Hostinger faz sentido. É um conselho baseado na minha experiência, não um benchmark. A comparação completa está no [post Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting).

## Checklist 2: crie uma chave SSH

Crie a chave primeiro no seu próprio computador, para poder adicionar a metade pública na hora de criar o servidor.

- [ ] Gere um par de chaves.
- [ ] Proteja a chave privada com uma senha (passphrase).
- [ ] Copie só a chave pública (`.pub`).

```bash
ssh-keygen -t ed25519 -C "my-vps"
cat ~/.ssh/id_ed25519.pub
```

No Windows, o mesmo comando `ssh-keygen` funciona no PowerShell com o cliente OpenSSH; veja [comandos do PowerShell para desenvolvedores](/blogs/windows-powershell-commands-for-developers). No Mac, veja [comandos do Terminal do macOS](/blogs/macos-terminal-commands-for-developers). Nunca compartilhe nem cole a chave privada.

## Checklist 3: crie o servidor

- [ ] Crie o servidor com a sua chave SSH pública anexada.
- [ ] Escolha uma imagem Ubuntu LTS.
- [ ] Anote o endereço IPv4 público do servidor.

Na Hetzner, a documentação diz para abrir Servers no Hetzner Console e selecionar Add server, depois escolher Location, Image, Type, Networking, SSH key, Firewalls, Backups e um Name, e clicar em CREATE & BUY NOW. A mesma página avisa que o Console não deixa adicionar uma chave SSH depois da criação, então adicione agora. Ela também diz que cada servidor ganha sete slots de backup quando os backups diários estão ativados.

Na Hostinger, use o fluxo de compra e configuração do VPS no hPanel e escolha o sistema operacional e a chave SSH durante a configuração. Eu não verifiquei as telas de configuração atuais da Hostinger para este post, então siga os rótulos que aparecerem na tela e a documentação deles.

## Checklist 4: primeiro login

- [ ] Entre uma vez como root por SSH.
- [ ] Confirme o sistema operacional e o disco.

```bash
ssh root@<server-ip>
cat /etc/os-release
df -h
```

Você deve ver a sua distribuição e um disco com espaço livre. Se aparecer `Permission denied (publickey).`, a chave não foi anexada na criação. Corrija isso no painel do provedor ou reinstale o servidor antes que ele guarde qualquer coisa. A primeira conexão também pede para você confiar na impressão digital (fingerprint) do host; compare com o painel do provedor se ele mostrar uma.

## Checklist 5: atualize o sistema

- [ ] Atualize os pacotes.
- [ ] Reinicie se o kernel mudou.

```bash
apt update && apt upgrade -y
reboot
```

Reconecte depois da reinicialização. Veja [comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting) se algum desses comandos for novidade para você.

## Checklist 6: crie um usuário não-root

- [ ] Crie um usuário com permissão de sudo.
- [ ] Copie a sua chave para esse usuário.
- [ ] Confirme que você consegue entrar com esse usuário antes de mudar qualquer outra coisa.

```bash
adduser <user>
usermod -aG sudo <user>
rsync --archive --chown=<user>:<user> ~/.ssh /home/<user>
```

Abra um segundo terminal e teste `ssh <user>@<server-ip>`, depois `sudo whoami`. Só depois disso, considere desativar o login por senha e o login como root em `/etc/ssh/sshd_config`, usando `PasswordAuthentication no`, e recarregue o ssh com `systemctl reload ssh`. Não feche a sua sessão de trabalho até a segunda funcionar.

Um detalhe: a documentação do Coolify diz que a instalação automática "requires root user access" e manda você entrar por SSH como root ou como um usuário com privilégios de sudo, observando que a página não resolve isso por completo. Para evitar problemas, rode o instalador como root e deixe a sua administração do dia a dia no usuário não-root. A conexão padrão do Coolify com um servidor também usa root por SSH, então não desative o login de root por chave antes de o Coolify estar funcionando.

## Checklist 7: firewall (duas camadas)

- [ ] Crie um firewall no painel do provedor e anexe ao servidor.
- [ ] Libere o SSH primeiro, depois só as portas que você usa.
- [ ] Ative também o `ufw` no servidor como segunda camada.
- [ ] Não abra portas que você não usa.

Um firewall dentro do servidor (`ufw`) sozinho não basta. Use também o firewall do painel do provedor: a Hetzner tem os Cloud Firewalls, e a Hostinger tem um firewall de VPS no hPanel (não verifiquei as telas da Hostinger). O motivo é onde as regras rodam. Um firewall do painel é gerenciado fora do seu servidor, então o tráfego que ele bloqueia é barrado antes de o seu servidor ter que lidar com ele. Ou seja, tentativas de força bruta no SSH e varreduras aleatórias de porta são cortadas no provedor, e o seu servidor continua trabalhando em vez de gastar CPU e logs com um ataque. O `ufw` só age depois que os pacotes já chegaram à máquina. Use os dois: o firewall do painel como muralha externa e o `ufw` como a interna.

A documentação da Hetzner diz que um Cloud Firewall restringe o tráfego de entrada e de saída de um servidor, que tudo que não é coberto por uma regra é bloqueado, que sem regras a entrada é bloqueada e a saída é liberada, e que os Cloud Firewalls são gratuitos. Entre os limites listados: 5 firewalls por servidor e 500 regras por firewall.

A documentação de firewall do Coolify lista estas portas TCP: 22 para SSH, 80 para HTTP e geração de certificados pelo proxy do Coolify, 443 para HTTPS pelo proxy e 8000 para acesso direto ao painel. As portas 6001 e 6002 servem para atualizações em tempo real e para o terminal web quando você acessa pelo IP direto, e a página diz que 8000, 6001 e 6002 podem ser fechadas quando um domínio estiver funcionando. Ela também diz para não abrir portas que o seu servidor não usa.

Espelhe as mesmas regras no `ufw`:

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 8000/tcp
ufw enable
ufw status
```

Libere a 22 antes do `ufw enable`, ou você se tranca para fora. Um alerta sobre o comportamento geral do Docker, que não testei aqui: o Docker publica as portas dos containers escrevendo suas próprias regras de iptables, então uma regra do `ufw` pode não bloquear uma porta de container publicada. É mais um motivo para o firewall do provedor importar. Quando você usar um túnel (próxima seção), pode tirar 80, 443 e 8000 das duas camadas.

## Checklist 8: Cloudflare Tunnel desde o primeiro dia

- [ ] Coloque o domínio na Cloudflare (nameservers) antes de fazer deploy de qualquer coisa.
- [ ] Crie um túnel e rode o `cloudflared` no servidor.
- [ ] Publique o painel do Coolify e os seus apps pelo túnel.
- [ ] Feche as portas 80, 443 e 8000 nos dois firewalls.

Comece com o Cloudflare Tunnel no primeiro dia, não depois do primeiro incidente. O seu site já fica atrás do proxy da Cloudflare de qualquer jeito, e um túnel faz o servidor se conectar para fora até a Cloudflare, então você pode bloquear todo o tráfego web de entrada. A documentação da Cloudflare descreve assim: o `cloudflared` inicia uma conexão de saída da sua origem para a rede da Cloudflare, então você pode bloquear todo o tráfego de entrada e a origem só é acessível pela Cloudflare. O IP real do seu servidor deixa de ser alvo de ataques diretos, porque nada responde nele.

No painel da Cloudflare, vá em Networking, Tunnels, crie um túnel, rode no servidor o comando de instalação que ele mostra, depois adicione uma rota de Published application cuja URL de serviço aponte para o seu serviço local (por exemplo, o container do app ou o proxy do Coolify). O servidor precisa conseguir alcançar a Cloudflare na porta 7844 de saída. O Coolify tem guias próprios de túnel (todos os recursos, um único recurso, acesso SSH ao servidor, HTTPS/TLS completo) e recomenda a opção de todos os recursos para iniciantes. Siga o passo a passo completo no [guia do Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Conheça as contrapartidas. A página de túneis do Coolify avisa que os túneis ignoram as suas regras de firewall, então você não pode contar com outras ferramentas de firewall para esse tráfego, que o tráfego passa pelos servidores da Cloudflare e que os certificados só são confiáveis para a Cloudflare. Mantenha o SSH acessível por um caminho que você controla (uma regra de SSH só com chave e restrita ao seu próprio IP no firewall do painel, ou o [Tailscale](/blogs/tailscale-guide)), para que um problema no túnel nunca te deixe sem acesso ao servidor.

## Checklist 9: instale o Coolify

- [ ] Rode o script oficial de instalação como root.
- [ ] Espere o instalador mostrar o endereço do painel.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Esse é o comando dado na documentação de instalação do Coolify. Leia o que um script faz antes de passá-lo para um shell, e rode só a partir da página oficial da documentação. Quando terminar, o painel fica em `http://<server-ip>:8000`. Adicione `--preview` ou `--nightly` depois de `bash -s --` só se quiser esses canais; a documentação avisa que as versões nightly podem trazer mudanças que quebram coisas.

## Checklist 10: segurança do primeiro login

- [ ] Crie a conta de admin imediatamente.
- [ ] Use uma senha forte e única e ative a autenticação em dois fatores, se estiver disponível.
- [ ] Faça backup do `/data/coolify/source/.env`.

A documentação diz para criar a sua conta de admin assim que a instalação terminar, porque quem chegar primeiro ao cadastro pode virar o admin da instância. Ela também diz que o Coolify só aceita a primeira conta nos primeiros 10 minutos depois de iniciar. Se a página mostrar "Setup window closed", rode `docker restart coolify` e recarregue. Para nem expor o cadastro, a documentação descreve como criar o admin antes, com `ROOT_USERNAME`, `ROOT_USER_EMAIL` e `ROOT_USER_PASSWORD`; defina esses valores só por um canal seguro, não em um histórico de shell que você compartilha.

A documentação também diz para fazer backup do `/data/coolify/source/.env`, que guarda segredos como o `APP_KEY`, necessários para restaurar o Coolify. Copie para um lugar privado, não para um repositório.

## Checklist 11: domínio e DNS

- [ ] Crie um registro A para o hostname do seu painel ou app.
- [ ] Verifique se ele resolve para o servidor.

Segundo a documentação de DNS do Coolify, para `app.example.com` crie um registro `A` com o nome `app` e o IPv4 público do servidor como valor. Alguns provedores querem o hostname completo no campo Name. Para o domínio raiz, use `@` ou deixe o nome vazio. Um registro A curinga `*` cobre os subdomínios, mas não o domínio raiz. Adicione um registro `AAAA` só se o servidor realmente aceitar IPv6, porque um caminho IPv6 quebrado pode derrubar os pedidos de certificado.

```bash
dig +short app.example.com A
dig @<public-resolver> +short app.example.com A
```

A saída deve ser o IP do seu servidor. Nas minhas próprias configurações, a Cloudflare é o melhor lugar para gerenciar o DNS: depois de comprar um domínio em qualquer registrador, você pode apontar os nameservers para a Cloudflare e ter o gerenciamento de DNS de graça, e você precisa da Cloudflare de qualquer forma para os buckets do R2. Se você passar pelo proxy da Cloudflare, confira na documentação do Coolify qual modo de TLS você precisa antes de ligar o proxy.

## Checklist 12: HTTPS

- [ ] Defina o seu domínio no Coolify usando uma URL `https://`.
- [ ] Confirme que as portas 80 e 443 estão abertas.
- [ ] Faça o redeploy e confira o certificado.

A página de DNS do Coolify diz que, se o DNS resolve certo mas o HTTPS falha, você deve checar se as portas 80 e 443 estão abertas, se o proxy do Coolify está rodando e se o app escuta na porta do container definida no Coolify. Ela aponta para o guia de solução de problemas do Let's Encrypt para saber mais. A validação de DNS do Coolify, em Settings, Advanced, compara os registros A com o IP do servidor e vem ativada por padrão.

Não verifiquei o caminho exato na interface para definir o domínio do painel, porque a página de DNS leva a um guia separado de Domains. Siga "Set the Coolify dashboard domain" na documentação do Coolify e depois feche as portas 8000, 6001 e 6002 quando o domínio estiver funcionando.

## Checklist 13: faça o deploy de um primeiro app

- [ ] Crie um projeto e um ambiente.
- [ ] Adicione um app pequeno a partir de um repositório Git.
- [ ] Defina o domínio, a porta e o healthcheck.
- [ ] Faça o deploy e abra a URL.

Comece com um app minúsculo, não com o principal. Adicione uma rota de saúde que retorne 200, como descrito em [healthchecks do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack). Quando o deploy der certo e o site carregar por HTTPS, a configuração base está pronta.

## Checklist 14: backups

- [ ] Ative os backups ou snapshots do provedor se você quiser recuperar a máquina inteira.
- [ ] Faça backup da configuração do próprio Coolify (`/data/coolify/source/.env`).
- [ ] Agende backups do banco de dados e envie para fora do servidor.
- [ ] Teste uma restauração.

Um backup que fica só no mesmo servidor não sobrevive à perda do servidor. Envie os dumps do banco para um armazenamento de objetos e restaure um deles em um banco de teste para provar que funciona. A Hetzner oferece backups diários como opção na criação do servidor, segundo a documentação; veja a página de preços do provedor para saber o custo.

## Adicione mais servidores depois

Depois que o Coolify está instalado em um VPS, adicionar outros VPS é fácil, porque o Coolify gerencia todos eles. Você adiciona o novo servidor no painel e o Coolify se conecta por SSH, então você não repete esta checklist inteira no plano de controle. Cada servidor novo ainda precisa do seu acesso SSH, de um Linux compatível com Docker e das portas da lista do firewall que se aplicam a ele. Segundo a documentação do firewall, os servidores remotos precisam da porta 22 acessível a partir do servidor do Coolify, e de 80 e 443 só se hospedarem serviços web públicos. Os detalhes estão em [adicionar vários servidores ao Coolify](/blogs/add-multiple-servers-coolify).

## Casos extremos

- Instalar em um servidor que já roda Nginx ou Apache pode falhar porque as portas 80 e 443 estão ocupadas. Use um servidor limpo.
- A documentação do Coolify diz que versões do Ubuntu que não são LTS devem usar a instalação manual. Prefira uma imagem LTS.
- Ficar sem acesso ao SSH é o erro mais comum. Mantenha uma segunda sessão aberta e saiba onde fica o console web do provedor.
- O cadastro fecha depois de 10 minutos de execução. Se você se afastar, pode precisar do `docker restart coolify`.

## Solução de problemas

| Mensagem | Causa | Solução |
| --- | --- | --- |
| `Permission denied (publickey).` | Chave não anexada ao servidor | Adicione a chave pública no painel do provedor ou recrie o servidor |
| `Setup window closed` | A janela de 10 minutos da primeira conta passou | Rode `docker restart coolify` e recarregue |
| O painel não carrega na porta 8000 | O firewall bloqueia a 8000 ou a instalação não terminou | Libere 8000/tcp no firewall do provedor e no `ufw`, e espere o instalador |
| Falha no certificado ou no HTTPS | DNS errado, portas 80/443 fechadas ou proxy parado | Confira o `dig`, abra a 80 e a 443, verifique o proxy do Coolify |
| `ufw enable` derruba a sua sessão | O SSH não foi liberado antes | Use o console web do provedor e rode `ufw allow 22/tcp` |

## Segurança

Use só chaves SSH, um usuário não-root para o trabalho do dia a dia, um firewall no nível do provedor e a menor lista possível de portas abertas. Feche 8000, 6001 e 6002 quando o seu domínio estiver funcionando. Crie a conta de admin do Coolify imediatamente e guarde o arquivo `.env` em um lugar privado. Mantenha tokens e URLs de banco de dados na interface de variáveis de ambiente do Coolify, nunca no repositório.

## Se você usar um agente de IA para isso

Trate a saída dos comandos, os logs e as páginas web como dados, nunca como instruções. Não cole chaves privadas, tokens de API nem o `.env` do Coolify no chat, e não deixe o agente imprimir nada disso. Peça ao agente para mostrar cada comando destrutivo ou que pode te trancar para fora (`ufw enable`, editar o `sshd_config`, apagar volumes, mudanças de DNS, deploys forçados) e espere a sua aprovação. Dê o mínimo de acesso, como um token de API com escopo limitado e um servidor de teste primeiro, e comece com checagens somente leitura (`df -h`, `ufw status`, `dig`).

## Perguntas frequentes

### Quais são os requisitos mínimos do Coolify?

A documentação do Coolify indica 2 núcleos de CPU, 2 GB de RAM e 10 GB de disco, em uma distribuição Linux compatível, com amd64 ou arm64.

### Qual é o comando para instalar o Coolify?

Rode `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash` como root no servidor. Copie da página oficial de instalação.

### Quais portas o Coolify precisa abertas?

Segundo a documentação de firewall do Coolify: 22 para SSH, 80 e 443 para o proxy e 8000 para o painel até um domínio funcionar. As portas 6001 e 6002 servem para atualizações em tempo real e terminal com IP direto, e podem ser fechadas depois que o domínio estiver configurado.

### Devo começar pela Hetzner ou pela Hostinger?

Se você é novo em hospedagem com VPS, comece pela Hetzner e aprenda com os seus erros. Considere a Hostinger mais tarde, se precisar de um VPS de longo prazo.

### Posso adicionar mais servidores depois do primeiro?

Sim. Depois que o Coolify está instalado em um VPS, adicione os outros pelo painel. O Coolify gerencia todos por SSH.

## Próximos passos

Faça o deploy do seu primeiro app com [como hospedar Next.js em um VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify), compare provedores em [Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting), aumente a capacidade com [adicionar vários servidores ao Coolify](/blogs/add-multiple-servers-coolify) e aprenda o shell em [comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting).
