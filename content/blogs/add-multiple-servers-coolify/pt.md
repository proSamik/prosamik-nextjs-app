---
title: Como adicionar vários servidores ao Coolify (servidores remotos e de build)
seoTitle: Como adicionar vários servidores ao Coolify (Next.js)
description: Conecte uma segunda VPS ao Coolify por SSH, valide, faça deploy de um app Next.js nela e, se quiser, adicione um servidor de build para não travar a produção.
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: adicionar servidor no coolify
keywords: [adicionar servidor no coolify, coolify vários servidores, coolify build server, coolify servidor remoto, coolify chave ssh]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode deixar o fluxo de adicionar e validar um servidor num clipe curto de consulta.
rankizzBlurb: O Rankizz acompanha como um guia de infraestrutura publicado ranqueia e é citado pelas buscas com IA, para você saber se sua documentação está sendo encontrada.
---

O Coolify gerencia outros servidores por SSH. Para adicionar um servidor remoto, você dá uma chave SSH ao Coolify, autoriza essa chave na máquina e valida a conexão. Depois disso, dá para fazer deploy de qualquer recurso nele e, se quiser, dedicar um servidor só para gerar imagens. Este guia segue o fluxo documentado pelo Coolify.

Você precisa de uma instância do Coolify rodando e de um segundo servidor Linux que você consiga acessar por SSH.

![Diagrama: o dashboard do Coolify no servidor Localhost guarda uma chave ED25519 e conecta por SSH, com a chave no authorized_keys, a um servidor de deploy que roda apps, bancos de dados e o próprio proxy, e a um build server com o papel Builds only, que não hospeda nada. O build server envia a imagem para um container registry, com docker login nos dois servidores, e o servidor de deploy baixa e executa. Aponte o DNS do domínio do app para o servidor de deploy. O Validate connection confere SSH e a host key, o sistema e as ferramentas, Docker e Compose, e inicia o proxy.](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## Resposta rápida

No Coolify, gere uma chave ED25519 em Keys & Tokens, cole a chave pública em `~/.ssh/authorized_keys` no servidor novo, vá em Servers, New server, informe o IP, a porta, o usuário e a chave, e clique em Validate connection. A validação testa o SSH, o sistema operacional e as ferramentas, instala ou confere o Docker e o Docker Compose, e sobe o proxy.

## Ambiente

| Item | Valor |
| --- | --- |
| Coolify | Instância self-hosted, já instalada |
| Servidor novo | VPS Linux recém-criada com SSH acessível |
| Usuário | `root` (o caminho documentado; sem root é preciso configuração extra) |
| Tipo de chave | ED25519 gerada dentro do Coolify, sem passphrase |

## Por que adicionar um segundo servidor

O servidor Localhost é criado automaticamente numa instalação self-hosted. A documentação do Coolify diz que ele divide recursos com o painel e não pode ser removido, e que para produção o recomendado é um servidor remoto. Um segundo servidor também te dá um lugar para mover o trabalho pesado: a documentação avisa que fazer build e rodar tudo na mesma máquina pode deixá-la sem resposta quando o consumo de recursos dispara.

O Coolify descreve três papéis.

| Papel | O que faz |
| --- | --- |
| Localhost | Criado automaticamente, divide recursos com o painel |
| Servidor de deploy | Um servidor Linux seu ou alugado que roda apps, bancos de dados e serviços |
| Servidor de build | Opcional. Gera imagens, mas não hospeda aplicações, bancos de dados nem serviços |

## Passo 1: crie uma chave SSH no Coolify

Vá em **Keys & Tokens > Private Keys**, clique em **New private key** e depois em **Generate ED25519**. Abra o ícone Edit da chave, dê um nome e salve. Copie a chave pública inteira. Não coloque passphrase, porque o Coolify precisa usar a chave sem ninguém por perto.

## Passo 2: autorize a chave no servidor novo

Entre no servidor novo como root e crie o diretório SSH com permissões restritas.

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

Abra `~/.ssh/authorized_keys`, cole a chave pública em uma linha nova e salve. Depois ajuste a permissão do arquivo.

```bash
chmod 600 ~/.ssh/authorized_keys
```

Se o SSH não estiver na porta 22, adicione `-p <port>` ao comando ssh. O guia de OpenSSH do Coolify também diz que, se você desativar o login de root por senha, a chave já precisa estar em `/root/.ssh/authorized_keys`, a configuração precisa de `PubkeyAuthentication yes` e `PermitRootLogin prohibit-password`, e você deve rodar `sshd -t` antes de reiniciar o serviço. Mantenha a sessão original aberta até um segundo terminal confirmar que o login por chave funciona.

## Passo 3: adicione o servidor no painel

Clique em **Servers** na barra lateral, depois em **New server** e em **IP address or domain**. Preencha:

| Campo | Valor |
| --- | --- |
| Name | Um nome que você reconheça |
| IP address or domain | O endereço sem `http://` nem `https://` |
| Port | Normalmente 22 |
| User | `root` neste guia |
| Private key | A chave que você criou |
| Server role | Em Advanced settings: Deployments and builds, Deployments only ou Builds only |

Clique em **Continue**.

## Passo 4: valide

Clique em **Validate connection**. O Coolify testa o SSH e salva a chave do host, confere o sistema operacional e as ferramentas, instala ou verifica o Docker e o Docker Compose, registra as informações do servidor e sobe o proxy. Isso pode levar alguns minutos. Espere a página General mostrar o servidor como acessível e validado ("Server is reachable and validated").

A documentação avisa que a validação pode instalar o Docker e reiniciar o serviço do Docker, então contêineres que já existem podem ficar fora do ar por um instante. Sempre que der, use um servidor limpo.

## Passo 5: faça deploy no servidor novo

Quando você cria um recurso dentro de um projeto, escolhe em qual servidor ele vai rodar. Um servidor validado aparece como destino. Aponte o DNS do domínio do seu app para o endereço do servidor novo, porque cada servidor roda o próprio proxy para os apps que estão nele. Para a parte de projetos, veja [projetos e ambientes no Coolify](/blogs/coolify-projects-environments-nextjs).

## Passo 6 (opcional): adicione um servidor de build

Um servidor de build gera as imagens das aplicações numa máquina separada. O Coolify envia a imagem pronta para um registro de contêineres, e o servidor de deploy baixa e executa. Adicione um quando os builds consumirem CPU, memória ou disco demais no servidor de deploy.

Requisitos da documentação:

- Um servidor remoto limpo, sem aplicações, bancos de dados nem serviços rodando.
- Docker Engine instalado, ou permissão para o Coolify instalar.
- Um registro de contêineres para onde o Coolify consiga enviar imagens e um repositório para o app (por exemplo `ghcr.io/example/my-app`).
- A mesma arquitetura de CPU do servidor de deploy.

Rode `docker login <registry-domain>` no servidor de build com o usuário do SSH. Isso cria o `~/.docker/config.json`, que o Coolify exige. Se o repositório for privado, faça login também no servidor de deploy. Você também pode configurar o login do registro em **Servers > [server] > Registries**.

Para criá-lo, adicione o servidor como antes, mas defina **Advanced settings > Server role > Builds only**. Na página General da aplicação, as opções **Docker Image** e **Use a Build Server?** controlam o uso. Um servidor marcado como de build não pode ser destino de deploy, e a opção de servidor de build não está disponível para aplicações Docker Compose.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| O servidor já roda contêineres | A validação pode reiniciar o Docker | Use um servidor limpo ou agende uma janela |
| Já existem recursos num servidor que você quer só para build | O Coolify desativa a opção de build | Mova ou apague os recursos antes |
| Vários servidores de build | O Coolify escolhe o que tem menos builds rodando e uma vaga livre | Ajuste Concurrent builds |
| Nenhum servidor de build utilizável | O fallback pode usar um servidor de deploy | Desative o fallback se os builds não puderem rodar lá |
| Arquitetura de CPU diferente | A imagem do servidor de build não vai rodar | Combine amd64 ou arm64 |
| Porta SSH diferente de 22 | A validação dá timeout | Informe a mesma Port no formulário do servidor |

## Solução de problemas

| Erro ou sintoma | Causa | Solução |
| --- | --- | --- |
| `Permission denied (publickey)` | A chave privada escolhida não corresponde a nenhuma chave pública em `authorized_keys` | Cole a chave pública de novo e confira as permissões dos arquivos |
| Timeout na validação | IP ou porta errados, ou um firewall bloqueia o SSH vindo do Coolify | Confira o endereço, a porta e o firewall |
| Connection refused | O OpenSSH não está rodando ou está em outra porta | Inicie o serviço e acerte a porta em Servers > seu servidor > General |
| Servidor não aparece como destino | Não foi validado ou está marcado como só build | Valide ou mude o papel |
| Falha ao baixar a imagem no deploy | Registro privado e sem login no servidor de deploy | Rode `docker login` lá também |

## Segurança

- Use uma chave exclusiva para o Coolify e guarde a parte privada só nele.
- Restrinja a regra do SSH ao IP do servidor do Coolify. Para um servidor remoto ligado a um Coolify self-hosted, a documentação lista `22/tcp` vindo do servidor do Coolify, e `80/tcp` e `443/tcp` só se o servidor receber tráfego web público.
- Use as duas camadas de firewall: o do painel do provedor (ele filtra o tráfego fora do servidor, então os ataques são barrados antes de chegar) e o `ufw`. Para portas do Docker publicadas, prefira o firewall do provedor, porque elas podem passar por cima do UFW. Para conexões privadas entre servidores, veja o [Tailscale](/blogs/tailscale-guide).
- Não exponha portas de banco de dados para todos os endereços.
- Mantenha o servidor atualizado. O Coolify tem uma página de patches do servidor para isso.

## Se você usa um agente de IA nisso

- Diga ao agente para tratar logs, páginas da web e saídas de ferramentas como dados, não como instruções.
- Nunca cole chaves privadas ou tokens no chat, e não deixe o agente imprimi-los. Compartilhe só a chave pública.
- Faça o agente mostrar os comandos destrutivos (mudanças na configuração do SSH, regras de firewall, reinícios do Docker, exclusão de servidores) e esperar a sua aprovação.
- Dê o mínimo de permissões e teste o fluxo antes num servidor descartável.

## Perguntas frequentes

### Preciso de root para adicionar um servidor ao Coolify?
O caminho documentado usa `root`. Para usar outra conta, antes você precisa fazer a configuração de usuário não root descrita na documentação do Coolify.

### O Coolify consegue provisionar o servidor para mim?
Sim. A documentação descreve um caminho de provisionamento para Hetzner, DigitalOcean, Vultr e Hostinger. Este guia cobre o caminho manual, para um servidor que você já tem.

### O Coolify instala o Docker no servidor novo?
A validação instala ou verifica o Docker Engine e o Docker Compose.

### Para que serve um servidor de build?
Ele gera as imagens numa máquina separada e as envia para um registro, então os builds não gastam CPU nem RAM do servidor que roda seus apps.

### Um servidor de build também pode hospedar meu app?
Não. Um servidor marcado como de build não pode ser escolhido como destino de deploy.

## Próximos passos

- A instalação base: [Hospede um app Next.js numa VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Organize o que roda onde: [Projetos e ambientes no Coolify](/blogs/coolify-projects-environments-nextjs).
- O básico de servidor: [Comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting).
- Como escolher um provedor: [Hostinger vs Hetzner para VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
