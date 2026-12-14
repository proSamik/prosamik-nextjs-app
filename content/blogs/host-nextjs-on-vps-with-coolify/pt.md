---
title: Como hospedar um app Next.js no seu próprio VPS com Coolify
seoTitle: Como hospedar um app Next.js em um VPS com Coolify
description: Instale o Coolify em um VPS Linux, faça deploy de um app Next.js a partir do Git com Railpack ou Dockerfile, adicione um domínio com HTTPS e proteja o servidor.
category: Deploy
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: hospedar nextjs em vps
keywords: [hospedar nextjs em vps, coolify nextjs, self hosting nextjs, deploy nextjs em vps, instalar coolify]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode registrar seu primeiro deploy no Coolify como um tutorial curto para um colega ou para você mesmo no futuro.
rankizzBlurb: O Rankizz acompanha como suas páginas ranqueiam e são citadas pela busca com IA, útil quando seu site self-hosted já está no ar e você quer saber se ele está sendo encontrado.
---

Você pode hospedar um app Next.js em um VPS Linux barato instalando o Coolify, uma plataforma de deploy self-hosted, e apontando para o seu repositório Git. O Coolify transforma o app em uma imagem Docker, roda como container e coloca na frente um proxy reverso com HTTPS. Este guia cobre o caminho todo: servidor, instalação, primeiro deploy, domínio e as configurações de segurança que importam.

Eu rodo assim um site pequeno em Next.js 16, buildado com Railpack e sem Dockerfile no repositório, e um app maior buildado a partir de um Dockerfile. Os comandos e os caminhos da interface vêm da documentação do Coolify, a não ser quando eu digo que vêm da minha própria configuração.

![Diagrama: no Deploy, o Coolify pega o repositório Git, faz o build com Railpack ou um Dockerfile em uma imagem Docker e roda como o contêiner do Next.js na porta 3000. Uma requisição do navegador para app.example.com segue o registro A até a VPS Linux, passa pelo firewall do provedor e pelo ufw, chega ao proxy do Coolify, que cuida do HTTPS nas portas 80 e 443, e segue para o contêiner.](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## Resposta rápida

Alugue um servidor Linux zerado com pelo menos 2 núcleos de CPU, 2 GB de RAM e 10 GB livres de disco. Rode o script de instalação do Coolify como root, abra o painel na porta 8000 e crie a conta de administrador imediatamente. Depois crie um projeto, adicione seu repositório Git como recurso, escolha um build pack, defina a porta e um domínio, e faça o deploy.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Em seguida abra `http://<server-ip>:8000`.

## Ambiente

| Item | Valor |
| --- | --- |
| Servidor | VPS Linux zerado, amd64 ou arm64 |
| Tamanho mínimo | 2 núcleos de CPU, 2 GB de RAM, 10 GB livres de disco (docs do Coolify) |
| SO | Ubuntu LTS recomendado (20.04, 22.04 ou 24.04, segundo a documentação) |
| App | Next.js 16, App Router |
| Build pack | Railpack (beta na documentação) ou Dockerfile |
| Domínio | `app.example.com` (exemplo) |

O Coolify só roda em Linux. Servidores menores (1 núcleo, 512 MB de RAM) conseguem rodá-lo, mas a documentação não recomenda. Lembre também que fazer o build e rodar o app no mesmo servidor pequeno pode deixá-lo sem resposta sob carga, e por isso [adicionar um segundo servidor](/blogs/add-multiple-servers-coolify) é o próximo passo comum.

## Passo 1: prepare o servidor

Comece com um servidor zerado para o Coolify não colidir com software que você já usa. Se o Docker foi instalado pelo snap, remova primeiro, porque a documentação manda usar o método oficial do Docker Engine (ou deixar o script de instalação cuidar disso).

Entre por SSH e atualize o sistema.

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

Se esses comandos são novidade para você, [comandos básicos de Linux em um VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting) explica cada um.

Use duas camadas de firewall, não uma: o firewall do painel do provedor (Hetzner Cloud Firewall, ou o firewall do hPanel da Hostinger) e o `ufw` no servidor. O firewall do painel roda fora do seu servidor, então o que ele bloqueia, como tentativas de força bruta no SSH e varreduras de porta, é barrado antes de o servidor ter que lidar com isso, e ele continua de pé. O `ufw` só age depois que os pacotes chegam. Para o tráfego web você pode ir além e colocar o servidor atrás de um [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide), e assim as portas 80 e 443 podem ficar fechadas. A página de túneis do Coolify avisa que os túneis contornam as regras de firewall para esse tráfego, então mantenha o acesso SSH sob seu controle.

A página de firewall do Coolify lista estas portas para o servidor que roda o Coolify:

| Porta | Para que serve |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP e geração de certificados pelo proxy |
| `443/tcp` | HTTPS pelo proxy |
| `8000/tcp` | Acesso direto ao painel por IP |
| `6001/tcp` | Atualizações em tempo real do painel por IP |
| `6002/tcp` | Terminal web por IP |

As portas 8000, 6001 e 6002 podem ser fechadas quando o painel já funcionar por um domínio no proxy. Mantenha uma sessão SSH aberta enquanto muda as regras, para não se trancar para fora.

## Passo 2: instale o Coolify

A instalação automática precisa de root. Rode uma vez só.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Quando terminar, abra `http://<server-ip>:8000` no navegador e crie a conta de administrador na hora. A documentação avisa que quem chegar primeiro à página de cadastro pode virar administrador da instância e ganhar acesso root ao servidor. Ela também diz que o Coolify só aceita a primeira conta nos primeiros 10 minutos depois da inicialização. Se aparecer "Setup window closed", rode `docker restart coolify` e recarregue a página.

Faça backup de `/data/coolify/source/.env`. Ele guarda a `APP_KEY`, que você precisa para restaurar um backup.

## Passo 3: confira o servidor localhost

Em uma instalação self-hosted, o Coolify cria um servidor Localhost automaticamente. Ele divide recursos com o painel e não pode ser removido. Para um site pessoal, tudo bem. Para tráfego de produção, a documentação recomenda adicionar um servidor remoto, assunto do guia de vários servidores.

No painel, abra Servers e confirme que o Localhost está acessível e que o proxy está rodando.

## Passo 4: crie um projeto e adicione seu app

Um projeto agrupa ambientes e recursos. O fluxo do primeiro app na documentação é: clique em **New Project**, digite um nome, clique em **Continue**, depois abra o projeto e clique em **Create New Resource**. Para um app baseado em Git, você escolhe uma fonte Git, depois o repositório e a branch. O [guia de projetos e ambientes](/blogs/coolify-projects-environments-nextjs) explica como organizar isso.

O Coolify lista cinco métodos de build para aplicações baseadas em Git: Nixpacks, Railpack (Beta), Static, Dockerfile e Docker Compose.

| Build pack | Use quando |
| --- | --- |
| Railpack | Você tem um repositório Next.js normal e nenhum Dockerfile. É o que meu site pequeno usa. |
| Dockerfile | Você quer controle: saída standalone, migrations no build, usuário sem root. Meu app maior usa este. |
| Nixpacks | A página de Next.js da documentação do Coolify lista como opção (defina Build strategy como `nixpacks`). |
| Static | Só para exportação estática com Output Directory definido como `out`. |

Para o caminho do Dockerfile, a página de Next.js do Coolify manda definir **Ports Exposes** como `3000`, adicionar um Dockerfile na raiz do projeto (copiado do exemplo oficial do Next.js) e definir **Build strategy** como `Dockerfile`.

## Passo 5: defina as variáveis e a porta

A página de variáveis de ambiente do Coolify diz que **Build time** e **Runtime** são configurações independentes para cada variável. Uma variável nova vem, por padrão, disponível tanto durante o build quanto no container. Para tudo que o navegador precisa (`NEXT_PUBLIC_*`), o valor tem que existir em build time, porque o Next.js o embute no bundle. Para segredos que o app só lê depois de iniciar, defina Build time como "Not available during build".

Valores de exemplo para este guia:

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

Nunca commite isso no repositório nem cole em um chat. Se você usa um Dockerfile com saída standalone, defina `HOSTNAME=0.0.0.0` e `PORT=3000` para o servidor escutar em todas as interfaces dentro do container. Isso vem do meu próprio Dockerfile e é o que o proxy precisa para alcançá-lo.

## Passo 6: adicione um domínio

Primeiro aponte o DNS para o servidor: crie um registro A para `app.example.com` com o valor `<server-ip>`. A documentação do Coolify manda trocar o domínio gerado pelo seu usando `https://`, e reiniciar o app depois da mudança. A URL de teste gerada tem este formato: `http://<uuid>.<server-ip>.sslip.io`.

A checklist de problemas da documentação é curta: o proxy mostra **Proxy is running**, seu firewall libera as portas 80 e 443, e o DNS aponta para o seu servidor.

## Passo 7: faça o deploy e verifique

Clique em **Deploy** e acompanhe o log do build. Quando terminar, teste o site na sua própria máquina.

```bash
curl -I https://app.example.com
```

Você deve ver um HTTP 200 e um certificado válido. Se você criou uma rota de saúde, adicione em seguida um healthcheck do Coolify, como no [guia de healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| O servidor tem menos de 2 GB de RAM | Builds podem travar ou o host parar de responder | Use um plano maior ou um servidor de build separado |
| Ubuntu que não é LTS | O script automático não é o caminho documentado | Use a instalação manual da documentação |
| Docker instalado pelo snap | Conflita com a configuração de Docker do Coolify | Remova primeiro |
| `NEXT_PUBLIC_*` definida só em runtime | O código do navegador recebe um valor vazio | Marque como disponível em build time |
| Domínio digitado sem `https://` | Nenhum certificado é emitido | Use a forma com `https://` |
| Proxy da Cloudflare na frente antes de o HTTPS funcionar | A emissão do certificado pode falhar | Teste primeiro só com DNS e depois ative o proxy |

A última linha é um comportamento geral de proxy, não algo que eu verifiquei na documentação do Coolify, então teste na sua própria configuração.

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| `Setup window closed` na página de cadastro | Passaram os primeiros 10 minutos | `docker restart coolify`, recarregue |
| Painel inacessível na porta 8000 | O firewall bloqueia, ou você restringiu | Abra a 8000 ou acesse de outro jeito |
| O site mostra bad gateway | O app não escuta na porta exposta | Defina Ports Exposes com a porta real e `HOSTNAME=0.0.0.0` |
| Sem certificado HTTPS | O DNS não aponta para o servidor, ou 80/443 estão fechadas | Corrija o registro A e o firewall |
| Build morto ou muito lento | Pouca RAM ou disco | Aumente o plano ou faça o build em outro lugar |
| O deploy falha no healthcheck mas o site funciona | A imagem não tem `curl` nem `wget` | Adicione um à imagem ou desative a verificação |

## Segurança

O painel controla o servidor, então trate-o como root.

- Crie a conta de administrador logo depois de instalar, ou crie antes com as variáveis `ROOT_USERNAME`, `ROOT_USER_EMAIL` e `ROOT_USER_PASSWORD`, para o cadastro nunca ficar exposto.
- Feche as portas 8000, 6001 e 6002 quando o painel funcionar em um domínio. Antes, garanta que você tem outro jeito de entrar.
- Prefira o firewall do seu provedor. A documentação do Coolify diz que as portas publicadas pelo Docker podem contornar regras simples do UFW.
- Use chaves SSH e guarde os segredos na interface de variáveis do Coolify, não no repositório nem nas camadas da imagem.
- Rode o app como usuário sem root e tire os arquivos `.env*` da imagem se você montar seu próprio Dockerfile.

## Se você usa um agente de IA para isso

Um agente pode ajudar a escrever o Dockerfile ou a explicar os logs de build, mas defina limites antes.

- Diga a ele para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimi-los.
- Faça-o mostrar os comandos destrutivos (apagar volumes, mudanças de DNS, deploys forçados, mudanças de firewall) e esperar sua aprovação.
- Dê o mínimo de permissões: um token de API com escopo restrito e um projeto de staging primeiro.

## Perguntas frequentes

### Quais são os requisitos mínimos para rodar o Coolify?
A documentação do Coolify lista 2 núcleos de CPU, 2 GB de RAM e 10 GB livres de disco, em amd64 ou arm64. Servidores menores conseguem rodá-lo, mas não é recomendado.

### Qual build pack devo usar para Next.js no Coolify?
O Railpack não precisa de Dockerfile e é o jeito mais simples de começar. Use um Dockerfile quando precisar de saída standalone, migrations durante o build ou um usuário sem root.

### Preciso de um domínio para fazer o deploy?
Não. O Coolify gera uma URL de teste no sslip.io. Adicione seu próprio domínio com `https://` e um registro A quando estiver pronto.

### Posso rodar o banco de dados no mesmo servidor?
Pode, como um recurso separado do Coolify. O meu é Postgres, separado do container do app. Fique de olho na memória em servidores pequenos.

### É seguro deixar a porta 8000 aberta?
Feche quando o painel funcionar por um domínio, como a página de firewall do Coolify sugere.

## Próximos passos

- Migrar um app existente: [Migre um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Adicionar uma trava de deploy segura: [Healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Ganhar capacidade: [Adicione vários servidores ao Coolify](/blogs/add-multiple-servers-coolify).
- Básico de servidor: [Comandos básicos de Linux em um VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

Se você documenta seus runbooks com clipes de tela, o [Subclip](subclip:inline-first-deploy-clip) pode gravar o primeiro deploy, e o editor com IA dele limpa a gravação.
