---
title: Como usar um VPS Linux para self-hosting: comandos, htop e cron de limpeza do Docker
seoTitle: Como usar um VPS Linux: comandos, htop e limpeza Docker
description: Comandos de VPS Linux para Coolify ou Docker: SSH, atualizações, htop, disco, logs, firewall ufw e um cron que limpa imagens e cache de build do Docker.
category: Deploy
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: comandos básicos de vps linux
keywords: [comandos básicos de vps linux, htop, docker prune cron, apagar cache de build do docker, comandos de vps para desenvolvedores, self hosting linux, comandos ssh, comandos docker vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode capturar uma sessão de terminal como um clipe curto de runbook para o seu time.
rankizzBlurb: O Rankizz acompanha como seus guias publicados ranqueiam e são citados pelas buscas de IA, o que ajuda quando você escreve tutoriais de servidor e quer saber se eles são encontrados.
---

Um VPS é um servidor Linux que você controla por SSH, e uns vinte comandos cobrem quase tudo o que você precisa para fazer self-hosting de um app Next.js. Este guia lista esses comandos na ordem em que você os usa: entrar, atualizar, checar recursos, ler logs, inspecionar o Docker e configurar um firewall. Ele também cobre o `htop`, para ler a lista de processos ao vivo, e um cron que limpa imagens antigas e cache de build do Docker para o disco não encher. É para desenvolvedores que fazem deploy com Coolify ou com Docker puro e nunca administraram um servidor.

Este post é sobre o servidor Linux. Se o seu notebook roda macOS ou Windows, os comandos locais estão em [comandos do Terminal do macOS para desenvolvedores](/blogs/macos-terminal-commands-for-developers) e [comandos do PowerShell do Windows para desenvolvedores](/blogs/windows-powershell-commands-for-developers).

Uso esses comandos no servidor que roda meus apps Next.js hospedados com Coolify. Os detalhes de firewall e de Docker vêm da documentação do Ubuntu e do Docker e da página de firewall do Coolify.

![Diagrama: comandos de uma VPS Linux na ordem em que você usa. 1. Entrar com ssh root@<server-ip>. 2. Atualizar com apt update e apt upgrade -y. 3. Checar recursos com df -h, free -h e htop. 4. Docker com docker ps, docker logs e docker system df. 5. Firewall com ufw allow 22 e ufw enable, mais o firewall do provedor, porque portas publicadas passam por fora do ufw. 6. Um cron semanal de limpeza com image e builder prune, until=168h e flock -n. Uma caixa vermelha avisa para nunca fazer prune de volumes, que podem guardar os dados do seu banco, e uma caixa cinza resume a limpeza nativa do Coolify: diária, limite de disco de 80% e volumes desligados por padrão.](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## Resposta rápida

Entre com `ssh root@<server-ip>`, rode `apt update && apt upgrade -y`, veja o espaço com `df -h` e a memória com `free -h`, acompanhe os processos com `htop`, liste os contêineres com `docker ps`, leia os logs com `docker logs`, abra só as portas de que você precisa com `ufw` (lembrando que portas publicadas pelo Docker podem passar por cima do ufw) e agende `docker image prune` e uma limpeza do cache de build com cron (nunca limpe volumes no escuro).

## Ambiente

| Item | Valor |
| --- | --- |
| SO | Ubuntu LTS (comandos da família Debian) |
| Acesso | SSH com chave |
| Ferramentas | Docker Engine, instalado pelo Coolify |
| Placeholders | `<server-ip>`, `<container-name>`, `my-app` |

Os comandos de pacotes mudam em outras distribuições. O Coolify suporta sistemas baseados em Debian, Red Hat, SUSE, Arch e Alpine, mas os exemplos aqui usam `apt`.

## 1. Entre por SSH

```bash
ssh root@<server-ip>
```

Se o SSH escuta em outra porta, adicione `-p <port>`. Prefira login por chave. A documentação do Coolify define `PubkeyAuthentication yes` e `PermitRootLogin prohibit-password` em `/etc/ssh/sshd_config`, valida com `sshd -t` e manda manter sua sessão original aberta até um segundo terminal confirmar que o novo login funciona.

Copie um arquivo para o servidor e de volta:

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. Atualize o sistema

```bash
apt update
apt upgrade -y
```

O `apt update` atualiza a lista de pacotes e o `apt upgrade` instala as versões mais novas. Reinicie quando o kernel for atualizado.

```bash
reboot
```

Você perde a sessão SSH ao reiniciar. Espere um minuto e entre de novo.

## 3. Veja o que o servidor está fazendo

| Comando | O que mostra |
| --- | --- |
| `uptime` | A carga e há quanto tempo está no ar |
| `df -h` | Espaço em disco por ponto de montagem, legível |
| `free -h` | Memória e swap |
| `top` | Processos ao vivo (aperte `q` para sair), ou use o `htop` abaixo |
| `du -sh /var/lib/docker` | Espaço usado pelos dados do Docker |

```bash
df -h
free -h
```

Você deve ver espaço livre em `/` e memória disponível. O mínimo do Coolify é 2 GB de RAM e 10 GB de disco livre. Se o disco estiver cheio, os builds e o banco de dados falham de jeitos confusos, então quando algo quebrar, olhe primeiro o `df -h`.

## 4. htop: o que está consumindo CPU e memória

O `top` vem instalado em qualquer lugar, mas o `htop` é bem mais fácil de ler. É um pacote separado, então instale antes.

```bash
apt install -y htop
htop
```

A parte de cima da tela mostra uma barra por núcleo de CPU, uma barra de memória, uma de swap, a contagem de tarefas, a carga média e o uptime. Abaixo fica a tabela de processos. As colunas se leem assim:

| Coluna | Significado |
| --- | --- |
| PID | ID do processo, o número que você passa para o `kill` |
| USER | Qual usuário executa |
| CPU% | Fatia de um núcleo, então um processo multithread ocupado pode passar de 100 |
| MEM% | Fatia da RAM física |
| RES | Memória residente que o processo de fato ocupa |
| TIME+ | Tempo total de CPU usado |
| Command | A linha de comando do processo |

Teclas dentro do htop, como aparecem no rodapé da tela e no manual:

| Tecla | Ação |
| --- | --- |
| `F6` ou `<` `>` | Escolher a coluna de ordenação, por exemplo MEM% ou CPU% |
| `F4` ou `\` | Filtrar a lista por texto |
| `F3` ou `/` | Procurar um processo |
| `F5` ou `t` | Alternar a visão em árvore, que mostra processos pai e filho |
| `u` | Mostrar só os processos de um usuário |
| `F9` ou `k` | Enviar um sinal ao processo selecionado (o padrão é SIGTERM) |
| `F2` | Configuração, para colunas e medidores |
| `F10` ou `q` | Sair |

Os contêineres Docker aparecem como processos comuns do host, então um processo Node.js descontrolado dentro de um contêiner dá para ver aqui. Ordene por MEM% quando o servidor estiver lento e olhe a barra de swap: muito swap em uso quer dizer que a RAM acabou. Matar um processo no htop mata ele no host, então confira se não é o seu banco de dados antes de apertar `F9`.

Alternativas: `top` (sempre presente, `q` para sair, `M` ordena por memória e `P` por CPU), `btop` (um monitor de visual mais gráfico, instale com `apt install btop` se a sua versão do Ubuntu empacotar) e `docker stats --no-stream` para os números por contêiner. Eu não fiz benchmark comparando essas ferramentas.

## 5. Arquivos e permissões

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh` e `chmod 600 ~/.ssh/authorized_keys` são os modos que o guia de adicionar servidor do Coolify usa. Cuidado com o `rm -rf`. Ele apaga sem perguntar e não existe lixeira, então confira o caminho duas vezes antes de apertar enter.

## 6. Serviços e logs

A maioria dos serviços do sistema roda sob o systemd.

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

O `systemctl status` mostra se um serviço está ativo. O `journalctl -u <service>` lê os logs dele. Reiniciar o Docker reinicia o runtime de contêineres, então os contêineres podem ficar indisponíveis por um instante. A documentação do Coolify faz a mesma observação sobre a validação do servidor.

## 7. Comandos do Docker

O Coolify roda seus apps como contêineres Docker, então esses são os comandos que você vai usar.

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| Comando | Uso |
| --- | --- |
| `docker ps` | Contêineres em execução |
| `docker ps -a` | Inclui os parados |
| `docker logs --tail 100 <name>` | Últimas 100 linhas de log |
| `docker logs -f <name>` | Acompanhar os logs ao vivo |
| `docker stats --no-stream` | CPU e memória por contêiner |
| `docker exec -it <name> sh` | Abrir um shell dentro de um contêiner |

Os nomes dos contêineres no Coolify são gerados, então copie do `docker ps` em vez de chutar. Não cole nomes reais de contêineres em posts públicos nem em chats.

Se o próprio Coolify se comportar mal, `docker restart coolify` é o comando que a documentação dele indica quando a página de registro mostra "Setup window closed".

## 8. Limpeza de disco

Os builds deixam imagens para trás. Olhe antes de apagar.

```bash
docker system df
```

O Coolify tem um recurso de limpeza automática do Docker listado na documentação de servidores, então confira isso primeiro. Evite rodar `docker system prune -a` na mão em um servidor com imagens de que você depende, porque ele remove toda imagem que não esteja sendo usada por um contêiner em execução.

## 9. Firewall com ufw

A página de firewall do Coolify lista as portas de que um servidor Coolify self-hosted precisa: `22/tcp` (SSH), `80/tcp` e `443/tcp` (proxy), e `8000/tcp`, `6001/tcp`, `6002/tcp` para acessar o painel pelo IP, que podem ser fechadas quando o painel funcionar em um domínio.

A documentação de firewall do Ubuntu mostra estes comandos do ufw:

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

Libere o SSH antes de ativar o firewall, ou você pode se trancar para fora. Mantenha a sessão atual aberta enquanto testa em uma segunda.

O alerta importante vem tanto do Docker quanto do Coolify. A documentação do Docker diz que as portas publicadas dos contêineres são tratadas na tabela `nat`, então o tráfego é desviado antes de chegar às chains que o ufw usa, e suas regras do ufw podem ser ignoradas. Por isso a página de firewall do Coolify diz para não confiar só no UFW e preferir o firewall do seu provedor, ou a ferramenta da comunidade ufw-docker se não houver um. Seja qual for a sua escolha, teste de fora do servidor com um scan de portas ou um simples `curl`.

Então o `ufw` é a camada interna, não a única. Crie também um firewall no painel do seu provedor (Hetzner Cloud Firewall, ou o firewall do hPanel da Hostinger). Ele roda fora do seu servidor, então tentativas de força bruta e scans são bloqueados antes de chegar, e o servidor atrás dele não cai por causa desse tráfego. Mantenha os dois, com as mesmas regras. Para manter as portas web totalmente fechadas, coloque um [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) na frente do servidor.

## 10. Usuários e boas práticas de SSH

```bash
adduser deploy
usermod -aG sudo deploy
```

Um usuário que não seja root é uma boa prática, mas o caminho documentado pelo Coolify para adicionar servidor usa `root`, e outras contas precisam antes da configuração não root dele. Decida antes de adicionar o servidor ao Coolify.

## 11. Cron para limpar o Docker e caches de build antigos

Imagens antigas e cache de build são o motivo mais comum de um servidor Coolify ficar sem disco. Um cron pode limpar isso de forma agendada. Primeiro olhe os números, depois limpe com filtros e só então agende.

### Confira antes de limpar

```bash
df -h /
docker system df
```

O `docker system df` divide o uso do Docker em imagens, contêineres, volumes locais e cache de build, e mostra quanto de cada um é recuperável. Se as linhas grandes forem o cache de build ou imagens antigas, limpar é seguro em princípio. Se a linha grande for a de volumes locais, pare: volumes podem guardar os dados do seu banco.

### Comandos de limpeza que respeitam um limite de idade

A documentação de limpeza do Docker descreve estes. Cada um pede confirmação, a menos que você adicione `-f`.

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h` mantém tudo o que foi criado nos últimos sete dias, o que protege a imagem que você acabou de implantar e o seu rollback. O `docker image prune` sem `-a` remove só as imagens dangling, ou seja, sem tag e sem uso. Com `-a` ele remove toda imagem que não seja usada por um contêiner existente e que seja mais antiga que o filtro. A página de limpeza do Docker documenta o `docker buildx prune` para o cache de build; o `docker builder prune` é o mesmo tipo de comando, mas eu não verifiquei as flags dele nessa página, então rode `docker builder prune --help` no seu servidor antes. O `docker system prune --filter "until=168h"` combina contêineres parados, redes sem uso, imagens dangling e cache de build sem uso em um comando só. Ele deixa os volumes em paz por padrão.

### Por que não limpar volumes no escuro

A documentação do Docker diz que volumes nunca são removidos automaticamente porque isso poderia destruir dados. `docker system prune --volumes` e `docker volume prune` removem volumes anônimos que nenhum contêiner usa, e com `-a` removem também os volumes nomeados. O volume de um contêiner de banco de dados parado parece "sem uso" enquanto o contêiner está parado, então uma limpeza no momento errado pode apagar um banco. A documentação de limpeza do Coolify diz a mesma coisa: a opção "Delete unused volumes" vem desligada por padrão e você deve fazer backup dos volumes antes. Deixe os volumes fora do seu cron.

### Sintaxe do crontab e `crontab -e`

Uma linha de crontab tem cinco campos de tempo e depois o comando: minuto, hora, dia do mês, mês, dia da semana.

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

Essa linha roda às 03:30 todo domingo. Edite o seu crontab com `crontab -e` e liste com `crontab -l`. Use um script para o comando ficar curto e fácil de testar.

### Um script de limpeza seguro, com lock e log

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

Depois adicione o agendamento com `crontab -e`, envolvido em `flock` para duas execuções nunca se sobreporem se uma estiver lenta:

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

O `flock -n` sai na hora em vez de esperar se o lock estiver ocupado. Rode o script na mão uma vez e leia o `/var/log/docker-cleanup.log` antes de confiar no agendamento. O cron usa um ambiente mínimo, então use caminhos absolutos e confirme que o `docker` está no PATH do crontab se o log mostrar `docker: command not found`.

### A limpeza própria do Coolify

O Coolify tem uma limpeza de Docker embutida por servidor. A documentação descreve uma frequência de limpeza (padrão `0 0 * * *`, uma vez por dia à meia-noite), um gatilho que pode ser "Run on every schedule" ou "Only above disk threshold", um limite de disco que por padrão é 80, e opções de limpeza avançada: "Delete unused volumes" e "Delete unused networks" (ambas desligadas por padrão) e "Delete all old images" (por padrão o Coolify mantém as imagens retidas para rollback). Também existe uma ação manual "Run cleanup". Se você usa o Coolify, comece por essas configurações e adicione seu próprio cron só para o que elas não cobrem, como o cache de build em um servidor de build separado. Rodar os dois é seguro desde que nenhum limpe volumes.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Disco cheio | Builds e bancos de dados falham | `df -h`, depois limpe imagens e logs antigos |
| Sem memória | O kernel mata processos | `free -h`, adicione RAM ou swap, mova os builds para outro lugar |
| Firewall ativado antes de liberar o SSH | Você perde o acesso | Use o console do provedor para corrigir as regras |
| `reboot` durante um deploy | O deploy falha | Espere o deploy terminar |
| Regra do ufw para uma porta publicada de contêiner | A porta ainda pode estar acessível | Use o firewall do provedor |
| `docker logs -f` rodando por muito tempo | O terminal fica inundado | Use `--tail` e Ctrl+C |
| A limpeza do cron roda durante um deploy | Cache ou imagem pode ser apagado no meio do build | Rode em um horário calmo com um filtro `until` |
| `docker system prune --volumes` no cron | Pode apagar volumes de dados | Nunca agende |

## Solução de problemas

| Erro | Causa | Correção |
| --- | --- | --- |
| `Permission denied (publickey)` | Chave fora do `authorized_keys` ou chave errada | Adicione a chave pública de novo, confira os modos 700 e 600 |
| `Connection refused` | OpenSSH parado ou em outra porta | Inicie o serviço, use `-p <port>` |
| `Connection timed out` | O firewall bloqueia o SSH ou o endereço está errado | Confira o firewall do provedor e o IP |
| `No space left on device` | Disco cheio | `df -h`, `docker system df`, limpe |
| `Cannot connect to the Docker daemon` | O Docker não está rodando | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | Outro processo do apt está rodando | Espere e tente de novo |
| `docker: command not found` no log do cron | O cron tem um PATH mínimo | Use o caminho completo do `docker` ou defina o PATH no script |
| O cron nunca roda | Erro de sintaxe ou script não executável | `crontab -l`, `chmod +x`, veja `/var/log/docker-cleanup.log` |

## Segurança

- Use chaves SSH e desative o login root por senha quando a chave já funcionar.
- Abra só as portas que você usa e feche 8000, 6001 e 6002 depois que o painel estiver em um domínio.
- Use o firewall do provedor na frente do Docker.
- Mantenha o sistema atualizado.
- Rode `df -h` e `docker system df` primeiro, e nunca deixe uma tarefa agendada limpar volumes.
- Nunca cole chaves privadas ou tokens em uma sessão de terminal que você está gravando ou compartilhando.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar logs, páginas web e saída de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimi-los. Confira se a saída de comandos que você compartilha não tem tokens.
- Faça ele mostrar os comandos destrutivos (`rm -rf`, qualquer comando `prune`, edições de crontab, mudanças de firewall, reinicializações) e esperar a sua aprovação.
- Dê o acesso mínimo: primeiro um servidor que não seja de produção e, se der, um usuário limitado.

## Perguntas frequentes

### Que comandos Linux eu preciso para rodar um VPS?
`ssh`, `apt update && apt upgrade`, `df -h`, `free -h`, `systemctl`, `journalctl`, `docker ps`, `docker logs` e `ufw`. Eles cobrem login, atualizações, checagem de saúde, logs e firewall.

### Como vejo por que meu contêiner está falhando?
Rode `docker ps -a` para achá-lo e depois `docker logs --tail 100 <container-name>`.

### O ufw basta para proteger contêineres Docker?
Não. A documentação do Docker diz que portas publicadas podem passar por cima das regras do ufw. Use o firewall do seu provedor, como a documentação do Coolify recomenda.

### De quanto disco e RAM o Coolify precisa?
A documentação lista 2 núcleos de CPU, 2 GB de RAM e 10 GB de disco livre como mínimo.

### Como apago imagens Docker antigas e cache de build automaticamente?
Agende com cron `docker image prune -a --filter "until=168h" -f` e uma limpeza do cache de build, envolvidos em `flock -n`, e registre a saída em um log. Confira o `docker system df` antes e nunca inclua volumes. O Coolify também tem suas próprias configurações de limpeza por servidor.

### É seguro rodar docker system prune?
Com um filtro `until` e sem `--volumes`, em geral é, porque ele remove contêineres parados, redes sem uso, imagens dangling e cache de build sem uso. Contêineres parados que você quer manter também são removidos, então leia a confirmação.

### O que é o htop e como saio dele?
O `htop` é um visualizador interativo de processos. Aperte `F10` ou `q` para sair.

### Como evito me trancar para fora do SSH?
Libere o SSH primeiro, mantenha uma sessão aberta e teste um segundo login antes de fechar a primeira.

## Próximos passos

- Ponha os comandos para trabalhar: [Hospede um app Next.js em um VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Adicione outra máquina: [Adicione vários servidores ao Coolify](/blogs/add-multiple-servers-coolify).
- Comandos da máquina local: [comandos do Terminal do macOS](/blogs/macos-terminal-commands-for-developers) e [comandos do PowerShell do Windows](/blogs/windows-powershell-commands-for-developers).
- Escolha um provedor: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
