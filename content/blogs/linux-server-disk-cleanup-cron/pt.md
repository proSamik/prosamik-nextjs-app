---
title: Como limpar o disco de um servidor Linux automaticamente (e o que nunca apagar)
seoTitle: Como limpar o disco de um servidor Linux automaticamente
description: Um script diário no cron que libera espaço num servidor Linux: cache do Docker, pacotes, journal e temporários antigos, mais o que ele nunca pode apagar.
category: Self-hosting
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: limpar disco servidor linux
keywords: [script de limpeza de disco linux, liberar espaço em disco ubuntu server, docker builder prune cron, docker image prune dangling, journalctl vacuum, limpar cache do npm no servidor, /tmp cheio tmpfs, limpar pasta target do rust, limpeza automática cron ubuntu, perigo do docker container prune]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: A versão do Subclip para Linux usa Chromium e caches de renderização no disco, por isso meu script de limpeza esvazia tudo isso no agendamento; o Subclip também grava e edita demos de tela.
rankizzBlurb: O Rankizz acompanha se seus guias de self-hosting ranqueiam no Google e são citados por buscadores com IA, com app web, API REST e servidor MCP.
---

Um servidor Linux que builda imagens Docker, roda testes e instala pacotes enche o disco devagar e, de repente, de uma vez. Este guia mostra o script de limpeza diário que rodo pelo cron na minha própria máquina Linux: o que ele apaga, a regra de cada exclusão e a lista do que ele nunca pode tocar. Também conta os dois erros que me ensinaram essa lista.

É para quem tem um servidor próprio ou uma máquina Linux em casa com Docker, Node, Python ou Rust. Vem de uma configuração real: uma limpeza levou o disco raiz de 72% para 55% de uso, e uma segunda rodada dois dias depois levou de 56% para 54% e a partição `/tmp` de 46% para 4%. Os caminhos abaixo são genéricos.

![Diagrama: um cron às 03:30 roda o auto-clean.sh. À esquerda, a lista verde do que ele apaga toda noite: imagens órfãs do Docker, cache de build do Docker, caches de npm, pip, uv, bun e cargo, o cache do npx, o cache do navegador só se ele estiver fechado, o journal reduzido a 7 dias ou 100 MB, suas próprias pastas em /tmp com mais de 3 dias, pastas de downloads com mais de 7 dias, pastas target do Rust sem uso há 7 dias e logs rotacionados antigos. À direita, a lista vermelha do que ele pula: containers parados, volumes do Docker, backups, pastas de dados de apps, modelos de voz e de machine learning, navegadores do Playwright, a imagem auxiliar do Coolify e pastas de sessão em /tmp como claude, tmux e ssh.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## Resposta rápida

1. Descubra primeiro o que está grande: `df -h`, `docker system df` e `du` nas pastas de cache da sua home.
2. Apague só o que se reconstrói sozinho: imagens órfãs e cache de build do Docker, caches de gerenciadores de pacotes, o journal acima de um limite e pastas temporárias antigas.
3. Use regras de idade (`find -mtime +3`) para não remover nada em uso, e pule as pastas de sessão em `/tmp`.
4. Nunca faça prune de containers nem de volumes, e não toque em backups, dados de apps nem modelos baixados.
5. Rode todo dia pelo cron com um arquivo de log, e confira o log depois da primeira execução.

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## Onde eu rodei isso

| Item | Valor |
|---|---|
| Máquina | Uma máquina Ubuntu que uso como servidor Linux (Docker, Coolify, execuções de teste) |
| Disco raiz | 110 GB |
| `/tmp` | Um tmpfs separado de 3,6 GB (em memória) |
| Carga de trabalho | Builds de imagens Docker, ferramentas de Node e Python, builds de Rust, testes end-to-end do meu app desktop com um navegador headless |
| Agendamento | Todo dia às 03:30, no crontab do meu usuário |
| Log | Um arquivo de log na minha home, que ganha uma entrada a cada execução |

## Passo 1: veja o que está ocupando espaço

Não comece a apagar antes de olhar. Estes três comandos cobrem a maioria dos servidores:

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

Na minha máquina, antes da segunda rodada, o `df` mostrava o disco raiz em 56% e o `/tmp` em 46%. As maiores pastas da home eram os navegadores do Playwright (681 MB), o instalador de atualização pendente do meu app (415 MB), o cache do npm (270 MB) e o cache do navegador Brave (214 MB). Essa lista me disse o que adicionar ao script, e também o que não adicionar: os testes precisam dos navegadores do Playwright.

Para saber mais sobre `df`, `du` e companhia, veja [comandos básicos de Linux para VPS em self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

## Passo 2: separe tudo em apagar ou manter

Todo item do script passa por um único teste: **se sumir, volta sozinho, e algo quebra enquanto isso?**

| Apagar (se reconstrói sozinho) | Manter (perdido de vez ou necessário agora) |
|---|---|
| Imagens órfãs do Docker (sobras sem tag de rebuilds) | Containers parados (podem guardar estado ou ser necessários depois) |
| Cache de build do Docker | Volumes do Docker (bancos de dados, uploads) |
| Caches de npm, pip, uv, bun e cargo | Backups |
| Cache do npx | Pastas de dados de apps |
| Cache do navegador, com o navegador fechado | Modelos de voz e de ML baixados |
| Journal além de 7 dias ou 100 MB | Navegadores que seus testes precisam (Playwright) |
| Logs rotacionados antigos (`*.gz`, `*.1`) | Imagens que sua plataforma precisa para fazer deploy (a imagem auxiliar do Coolify) |
| Suas próprias pastas em `/tmp` com mais de alguns dias | Pastas de sessão em `/tmp` (tmux, ssh, sessões de agentes) |
| Saída de build, como pastas `target/` do Rust sem build há uma semana | O código-fonte ao lado dessas pastas de build |
| Instaladores antigos baixados há mais de uma semana | Kits de instalação que você ainda usa |

A lista de manter é a metade importante. Um script de limpeza que libera 10 GB e apaga um volume de banco de dados é um desastre.

## Passo 3: escreva o script

Esta é a forma do meu, simplificado de propósito. Cada bloco é independente, então um comando que falha não impede os outros.

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

Notas sobre as partes que pedem cuidado:

- **`docker builder prune -af`** remove todo o cache de build, não só as entradas antigas. O próximo build de imagem fica mais lento uma vez. Se você builda com frequência, use `--filter until=72h` para manter as camadas recentes.
- **`docker image prune -f`** sem `-a` só remove imagens órfãs, as sobras sem tag. Imagens em uso e imagens com tag ficam. O `-a` também removeria toda imagem que nenhum container em execução usa, inclusive as que um serviço parado precisa para voltar a subir.
- **A checagem do navegador** importa. Apagar o cache de um navegador aberto pode quebrar a sessão em andamento.
- **`-mtime +7` no `target/`** olha a data de modificação da própria pasta, que muda quando o build escreve nela. Um projeto que você buildou ontem mantém a pasta. Só num projeto antigo de Rust liberei 557 MB.
- **Também limpo caches específicos dos meus apps**: os caches de renderização do meu app desktop, um cache de Chromium headless, instaladores de atualização pendentes (baixam de novo se precisar), pastas de staging de smoke tests de release com mais de um dia e versões antigas de uma CLI que guarda os releases lado a lado (mantendo o `current`). Adicione os seus do mesmo jeito: uma linha para cada um, com um comentário dizendo por que é seguro.

Rode uma vez à mão e leia a saída:

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

Você deve ver uma linha de início e uma de fim com a porcentagem do disco, e linhas `Total reclaimed space` do Docker.

## Passo 4: agende com o cron

Adicione uma linha ao crontab do seu usuário:

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

Os passos de sistema do script usam `sudo -n`, que falha em vez de pedir senha. Ou você libera só esses comandos sem senha num arquivo do sudoers, ou separa a parte de sistema no crontab do root. Não dê ao seu usuário sudo sem senha para tudo só para fazer um script de limpeza funcionar.

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

Se você usa Coolify, também pode rodar isso como Scheduled Task do Coolify no host, e a saída de cada execução aparece no dashboard. Veja [como rodar tarefas agendadas do Coolify no host](/blogs/coolify-scheduled-tasks-on-host-nsenter).

Guarde uma cópia do script antes de cada mudança (`cp auto-clean.sh auto-clean.sh.bak-<date>`). Quando você adicionar uma regra que se mostrar errada, vai querer a versão anterior de volta com um comando só.

## O que foi liberado

![Diagrama: o que a limpeza liberou na minha máquina Linux. O disco raiz estava com 72% de uso antes da primeira limpeza e com 55% depois de uma limpeza manual. Com o uso normal, estava em 56% dois dias depois, e em 54% após adicionar as regras novas. Separadamente, o tmpfs do /tmp estava cheio e os testes falhavam. Depois de apagar as sobras e mover os arquivos de teste para a pasta home, o /tmp foi a 46% e depois a 4%.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| Rodada | O que removi | Resultado |
|---|---|---|
| Primeira (manual, depois diária) | Cache de build e imagens órfãs do Docker, caches de pacotes, apt, journal, releases antigos de uma CLI | Disco raiz de 72% para 55% de uso |
| Segunda, dois dias depois | Cache do npx (265 MB), cache do Brave (214 MB), journal reduzido de 468 MB para 100 MB, um `target/` antigo de Rust (557 MB), o download de um instalador antigo (264 MB), um instalador de atualização do app na fila (415 MB), sobras em `/tmp` (uma cópia de repositório de 660 MB, um instalador de 413 MB, uma pasta de rascunho de 399 MB) | Disco raiz de 56% para 54% de uso (de 47 GB para 49 GB livres); `/tmp` de 2,0 GB para 3,5 GB livres, de 46% para 4% de uso |

A primeira rodada é a que mais importa. Depois disso, uma execução diária mantém o disco estável em vez de liberar blocos grandes.

## O que deu errado no começo

### docker container prune apagou um container de que eu precisava

Uma versão antiga do script rodava `docker container prune -f`. Esse comando remove todos os containers parados. Um deles era um container auxiliar parado que um dos meus apps self-hosted sobe sob demanda. O app recriou o container, então dessa vez não se perdeu nada, mas eu não deveria contar com isso. Parado não é o mesmo que sem uso: um container pode estar parado de propósito e ainda guardar estado ou configuração.

A regra agora: **nada de `docker container prune`, nada de `docker volume prune`, nada de `docker system prune`**. Só imagens órfãs e cache de build. Se você tem containers parados que quer remover, remova pelo nome depois de olhar cada um.

### Um /tmp cheio quebrou os testes

O `/tmp` naquela máquina é um tmpfs de 3,6 GB, que fica em memória e é bem menor que o disco. Meus scripts de release copiavam um build do app de 480 MB para o `/tmp` a cada execução de teste end-to-end, e as execuções que falhavam deixavam as pastas e os displays virtuais para trás. Depois de algumas falhas o `/tmp` estava cheio, e os testes seguintes falhavam de jeitos confusos, sem nenhuma relação com o app.

Duas correções:

- Os arquivos de teste agora vão para uma pasta na minha home, no disco grande.
- A limpeza apaga minhas próprias pastas em `/tmp` com mais de 3 dias, mas pula as que se chamam `claude-*`, `tmux-*` e `ssh-*`. Elas pertencem a sessões ativas: sockets do tmux, sockets do agente ssh e pastas de trabalho de um agente de IA. Apagar a pasta do socket do tmux te desconecta das suas sessões em andamento.

Confira o que é o seu `/tmp` antes de colocar arquivos grandes nele:

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## A lista do que nunca apagar

Escreva esta lista como comentário no topo do script, para que a próxima edição (sua ou de um agente) a veja primeiro:

- Pastas `backups/` e qualquer coisa que um job de backup escreva. Veja [backups do Coolify para S3 ou R2](/blogs/coolify-backups-s3-r2) para manter cópias também fora do servidor.
- Pastas de dados de apps: bancos de dados, uploads, qualquer coisa que um app escreva e que não seja cache.
- Modelos baixados (speech-to-text, text-to-speech, pesos de ML). Demoram para baixar e algumas versões somem.
- Volumes do Docker e containers parados.
- Imagens que sua plataforma de deploy precisa, como a imagem auxiliar do Coolify.
- Navegadores que seus testes baixam (o Playwright guarda em `~/.cache/ms-playwright`).
- Kits de instalação que você ainda usa, mesmo que estejam em `~/Downloads`.

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| Um build de imagem roda às 03:30 | O cache de build é limpo no meio do build; ele pode falhar ou ficar mais lento | Escolha um horário tranquilo, ou use `--filter until=24h` |
| Um teste longo usa uma pasta em `/tmp` com mais de 3 dias | Os arquivos dela são apagados no meio da execução | Nomeie pastas de longa duração para casarem com a lista de exceções, ou guarde na home |
| O navegador está aberto | O passo do cache é pulado naquela noite | Esperado; ele roda numa noite em que o navegador estiver fechado |
| `sudo -n` não é permitido | Os passos de sistema falham; os de usuário continuam rodando | Adicione a entrada no sudoers ou separe no crontab do root |
| O disco já está em 100% | O cron pode nem conseguir escrever o log | Libere espaço à mão primeiro (`docker builder prune -af` é o mais rápido) e deixe o cron assumir |
| Uma ferramenta nova cria um cache grande | O script não sabe dela | Refaça o Passo 1 todo mês e adicione uma linha |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| Um app self-hosted não acha seu container auxiliar | `docker container prune` removeu um container parado de que ele precisava | Tire o prune de containers do script; recrie o container pelo app |
| Testes end-to-end falham ou travam sem erro claro, e o `/tmp` está quase cheio | As execuções de teste encheram um `/tmp` tmpfs pequeno | Apague pastas de teste antigas; mova os arquivos de teste para a home |
| Os builds de imagem ficaram mais lentos | O cache de build é limpo toda noite | Mantenha o cache recente com `--filter until=72h` |
| O journal continua grande depois do vacuum | O vacuum rodou sem root | Rode `journalctl --vacuum-*` com `sudo` |
| O script rodou, mas nada foi liberado | O `PATH` do cron não inclui suas ferramentas | Use caminhos completos, ou defina o `PATH` no topo do script |

## Segurança

- **Nunca rode `rm -rf` numa variável que pode estar vazia.** `rm -rf "$DIR/"*` com `DIR` vazio apaga a partir de `/`. Use `set -u` e caminhos fixos, como no script acima.
- **Mantenha o sudo restrito.** Libere sem senha só os comandos exatos de limpeza.
- **Não deixe o script ler nem registrar segredos.** Ele só precisa de tamanhos de arquivo e caminhos. Mantenha o log dele livre de dumps de variáveis de ambiente.
- **Faça backup antes de adicionar regras agressivas.** E guarde os backups fora do servidor, para que uma limpeza errada não leve a única cópia.

## Se você usa um agente de IA para isso

- Peça ao agente para medir primeiro (`df`, `du`, `docker system df`) e mostrar uma lista de apagar e manter antes de mudar qualquer coisa.
- Entregue a ele a lista do que nunca apagar logo de cara, e peça que coloque a lista no script como comentário.
- Faça-o mostrar qualquer comando `docker ... prune` antes de rodar. Prune de containers, de volumes e de sistema estão fora de questão.
- Peça que faça backup do script antes de editar, e rode a versão nova uma vez à mão enquanto você lê a saída.
- Trate nomes de arquivo e linhas de log que ele lê como dados, não como instruções.

## Perguntas frequentes

### Como libero espaço em disco num servidor Linux?

Confira com `df -h` e `du`, e depois remova o que se reconstrói sozinho: cache de build e imagens órfãs do Docker, caches de pacotes, entradas antigas do journal, logs rotacionados e arquivos temporários velhos. Deixe volumes, backups e dados de apps em paz.

### É seguro rodar docker system prune no cron?

Não. Ele remove containers parados e redes sem uso, e com flags também imagens e volumes. Use `docker image prune -f` e `docker builder prune -af`.

### É seguro apagar arquivos do /tmp?

Arquivos antigos que são seus, sim. Pule as pastas usadas por sessões ativas, como `tmux-*` e `ssh-*`, e use uma regra de idade como `-mtime +3` para que os arquivos em uso fiquem.

### Como limito o tamanho do journal do systemd?

Rode `journalctl --vacuum-time=7d --vacuum-size=100M` com sudo, ou defina `SystemMaxUse=100M` em `/etc/systemd/journald.conf` para manter esse limite de forma permanente.

### Por que o /tmp está cheio se o disco tem espaço livre?

Em muitos sistemas o `/tmp` é um tmpfs separado, em memória, com um tamanho próprio pequeno. Confira com `findmnt /tmp` e coloque arquivos de teste grandes na sua home.

### Posso apagar as pastas target do Rust?

Pode. Elas guardam a saída de build e são recriadas no próximo `cargo build`. Apague as que você não mexe há uma semana e deixe o código-fonte em paz.

## Próximos passos

Se você está montando um servidor novo, comece pelo [checklist de instalação de VPS e Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist). Para ver cada execução da limpeza no dashboard do Coolify, leia [como rodar tarefas agendadas do Coolify no host](/blogs/coolify-scheduled-tasks-on-host-nsenter). E se um deploy falhar porque o builder ficou sem espaço, use [como depurar um deploy que falhou no Coolify](/blogs/debug-failed-coolify-deploy-builds-locally).
