---
title: Melhores formas de liberar espaço em disco num Mac usado para desenvolvimento iOS e Electron
seoTitle: Melhores formas de liberar espaço no Mac para iOS e Electron
description: Meça com du primeiro e depois limpe os caches do Xcode, SwiftPM, Gradle, npm e Electron com segurança. Números reais de uma limpeza que levou o espaço livre de 28 para 51 GB.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: liberar espaço em disco no mac desenvolvedor
keywords: [liberar espaço em disco no mac desenvolvedor, apagar deriveddata do xcode, tamanho do cache do swiftpm, limpar cache do gradle no mac, npm cache clean mac, cache de service worker de app electron, cache shipit mac, pasta coredevice mac, arquivos de swap mac system volumes vm, espaço em disco do mac muda sozinho]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: O Subclip é um editor de vídeo com IA, com app para macOS; gravações de tela e renders são grandes, então vale saber onde ficam os caches dos projetos antes de limpar.
rankizzBlurb: O Rankizz acompanha se seus guias para desenvolvedores rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

A melhor forma de liberar espaço em disco num Mac usado para desenvolvimento é medir primeiro com `du` e depois apagar só os caches que as ferramentas recriam sozinhas: o DerivedData do Xcode, os caches do SwiftPM, do Gradle e do npm, caches de navegador, o download que sobrou de um atualizador e o cache enorme de Service Worker que alguns apps Electron guardam. No meu MacBook Air de 460 GB, isso levou o espaço livre de cerca de 28 GB para cerca de 51 GB numa sessão só, sem tocar em nenhum documento nem projeto.

Este guia lista o que eu apaguei com os tamanhos reais, o que deixei quieto e por quê (`~/Library/Developer/CoreDevice` tinha 8,7 GB e guarda dados dos dispositivos), os comandos para medir antes de apagar, uma tabela do que é seguro e um script pequeno que faz um dry run por padrão. Ele também explica por que o espaço livre fica mudando mesmo quando você não apaga nada: arquivos de swap em `/System/Volumes/VM`. Eu desenvolvo apps de iOS, Mac, Android e Electron neste Mac, incluindo meus projetos open source [Mirror Howl](https://github.com/proSamik/mirror-howl) e [Panda Stream](https://github.com/proSamik/panda-stream), então todos os caches daqui vieram de projetos reais. As páginas dos projetos [Mirror Howl](/projects/mirror-howl) e [Panda Stream](/projects/panda-stream) têm capturas de tela, recursos e todos os downloads num lugar só.

![Diagrama: o que eu apaguei num MacBook Air de 460 GB, de 28 GB livres para 51 GB livres. Dados de um editor de vídeo Electron, 14 GB, com 8,7 GB de cache de Service Worker, pastas temporárias antigas de agentes com vários GB, DerivedData do Xcode de 2,4 a 4,9 GB, o cache ShipIt de um atualizador com 2,0 GB, caches do Gradle de 1,2 a 1,4 GB, caches de navegador com Comet 1,2 GB e Google 0,9 GB, cache do SwiftPM 1,1 GB e cache do npm 1,0 GB. Deixados em paz: CoreDevice 8,7 GB e seus documentos. Não é uma pasta que você apaga: o swap em /System/Volumes/VM, cerca de 9 a 13 GB aqui, faz o espaço livre subir e descer.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## Resposta rápida

1. **Meça:** `du -hd1 ~/Library | sort -rh | head` e `du -sh` nas pastas abaixo.
2. **Feche os apps** donos de cada cache (Xcode, Android Studio, o navegador, o app Electron).
3. **Apague os caches que se recriam:**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **Confira os dados grandes de apps antes de apagar:** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Apagar os dados de um app Electron pode deslogar você e remover modelos locais.
5. **Não apague:** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM`, nada em Documentos.
6. **Meça de novo** com `df -h /System/Volumes/Data` e lembre que o espaço livre muda com o swap.

## O Mac

| Item | Valor |
|---|---|
| Mac | MacBook Air (M2, 24 GB de memória), disco de 460 GB (container APFS de 494,4 GB) |
| macOS | 27.2.1 |
| Ferramentas | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK e Gradle, pnpm |
| Projetos | Apps de iOS, iPadOS e Mac (Swift), Android (Gradle), Electron e Next.js |
| Placeholders | `<user>` para o nome da pasta home, `<uuid>` para IDs |

## Passo 1: meça antes de apagar

Comece pelo volume Data inteiro. No macOS, seus arquivos ficam em `/System/Volumes/Data`, então essa é a linha para acompanhar:

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

Todos os volumes dividem um container APFS só, então todos mostram o mesmo `Avail`. Repare nas unidades: o `df -h` usa GiB (`Gi`), enquanto o Finder e o `diskutil` usam GB. No mesmo momento, o `diskutil` disse:

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52,5 GB e 49 GiB são o mesmo espaço. Misturar os dois é o motivo mais comum de duas ferramentas "discordarem".

Depois descubra onde está o espaço. O `~/Library` costuma ser a maior surpresa:

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

E os maiores apps dentro de Application Support:

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

Essas saídas são de depois da limpeza, então mostram o que sobrou. Antes dela, a pasta de um editor de vídeo Electron liderava essa lista com 14 GB.

## O que eu apaguei e quanto liberou

| O quê | Caminho | Tamanho | Volta? |
|---|---|---|---|
| Dados do app de um editor de vídeo Electron | `~/Library/Application Support/<app>` | 14 GB (8,7 GB disso era o cache de Service Worker, mais modelos locais de fala) | Em parte; veja o aviso abaixo |
| Pastas temporárias antigas de agentes | pastas temporárias que agentes de código com IA deixaram para trás | vários GB | Só se os agentes criarem novas |
| DerivedData do Xcode | `~/Library/Developer/Xcode/DerivedData` | 2,4 a 4,9 GB (cresceu entre duas medições) | Sim, no próximo build |
| O cache ShipIt do atualizador de um app | `~/Library/Caches/<bundle-id>.ShipIt` | 2,0 GB | Só durante a próxima atualização |
| Caches do Gradle | `~/.gradle/caches` | 1,2 a 1,4 GB | Sim, no próximo build Android |
| Cache do navegador Comet | `~/Library/Caches/Comet` | 1,2 GB | Sim, conforme você navega |
| Cache do SwiftPM | `~/Library/Caches/org.swift.swiftpm` | 1,1 GB | Sim, no próximo resolve de pacotes |
| Cache do npm | `~/.npm/_cacache` | 1,0 GB | Sim, no próximo install |
| Cache do Google | `~/Library/Caches/Google` | 0,9 GB | Sim |

O espaço livre foi de cerca de 28 GB para cerca de 51 GB. Os dois números foram lidos com o mesmo comando `df`, mas o swap (abaixo) mexe no resultado em vários GB, então trate os dois como aproximados.

### Os caches voltam, e rápido

Mais tarde naquela manhã, medi as mesmas pastas de novo:

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

O cache do SwiftPM voltou a 1,1 GB depois de um resolve de pacotes, e o cache do npm foi de 201 MB para 513 MB nos vinte minutos entre duas das minhas medições, porque outros builds estavam rodando. Tudo bem: um cache que enche de novo está fazendo o trabalho dele. Limpe quando precisar do espaço, não por agenda.

## Passo 2: caches de desenvolvimento que é seguro apagar

### DerivedData do Xcode

Produtos de build, índices e logs de todo projeto que você já abriu. O Xcode recria tudo; o próximo build de cada projeto é um build limpo e demora mais.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

Feche o Xcode antes, senão ele continua escrevendo na pasta enquanto você apaga.

### Cache do SwiftPM

Repositórios de pacotes baixados e artefatos compartilhados por todos os projetos.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

O próximo resolve baixa os pacotes de novo, então faça isso numa conexão boa.

### Caches do Gradle

Dependências baixadas, artefatos transformados e caches de build de projetos Android.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

Pare os daemons em execução antes (`./gradlew --stop` num projeto). Mantenha o `~/.gradle/wrapper` se quiser evitar baixar as distribuições do Gradle de novo; ele é separado de `caches`.

### Caches do npm, do pnpm e do Python

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

No meu Mac, o `~/Library/pnpm` tinha 3,0 GB, e o `~/.cache` guardava 691 MB de modelos do Hugging Face e 438 MB de pacotes do uv. A pasta do Hugging Face guarda modelos baixados: apagar significa baixar tudo de novo, então veja antes o que usa esses modelos.

### Caches de navegador

`~/Library/Caches/Comet` e `~/Library/Caches/Google` (Chrome) são caches de rede. Feche o navegador e apague a pasta de cache, ou use a opção do próprio navegador de limpar imagens e arquivos em cache. Não apague a pasta do navegador em Application Support: ali fica o seu perfil, com logins, histórico e extensões.

### O cache ShipIt de um atualizador

Apps que se atualizam sozinhos com o framework Squirrel (muitos apps Electron) baixam a versão nova em `~/Library/Caches/<bundle-id>.ShipIt`. Uma atualização que falhou ou terminou pode deixar uma cópia de 2 GB ali. A minha agora está em poucos KB por app:

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

Se uma estiver grande, feche aquele app e apague a pasta. O app baixa a atualização de novo se ainda precisar dela.

### Runtimes do Simulator (se você testa em dispositivos reais)

Eu testo em iPhones e iPads de verdade, mas o Xcode ainda tinha três runtimes de simulador instalados:

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

São 23 GB em runtimes, incluindo dois da mesma versão do iOS. Ainda não apaguei. Se você não usa o Simulator, `xcrun simctl runtime delete <uuid>` remove um, e em Settings, Components no Xcode dá para baixar de novo.

## Passo 3: dados de apps Electron (confira antes de apagar)

Apps Electron têm um Chromium por dentro, então guardam o armazenamento do Chromium em `~/Library/Application Support/<app>`: um cache de Service Worker, IndexedDB, Local Storage, cookies e o que mais o app adicionar. No meu caso, um editor de vídeo Electron tinha 14 GB ali, dos quais 8,7 GB eram a pasta `Service Worker`, mais modelos locais de reconhecimento de fala.

Ache essas pastas em todos os apps:

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

Apagar só a pasta `Service Worker` (com o app fechado) é a opção mais suave: o código web do app coloca de novo em cache o que precisar. Apagar a pasta inteira do app libera mais espaço, e custa mais:

- **Login:** cookies e tokens somem, então você faz login de novo.
- **Modelos locais:** modelos de fala ou de IA que o app baixou somem e são baixados de novo (muitas vezes de centenas de MB a vários GB).
- **Armazenamento local do app:** ajustes, rascunhos, projetos recentes ou dados offline guardados em IndexedDB ou Local Storage. Se o app não sincroniza isso, se perde.

Então: feche o app, copie o que você talvez precise, apague a pasta `Service Worker` primeiro e só remova a pasta inteira se não se importar em começar do zero. Na minha limpeza, a pasta inteira do editor de vídeo foi embora, porque fazer login de novo e baixar os modelos de novo era aceitável; os arquivos de projeto dele ficam em outro lugar e não foram afetados.

## Passo 4: o que eu deixei quieto

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice é o framework que o Xcode e o `devicectl` usam para conversar com iPhones e iPads (8,7 GB durante a limpeza, 8,1 GB agora). A pasta guarda o `DeviceFS`, dados que o CoreDevice mantém para cada dispositivo pareado. Não é um cache documentado, apagar pode significar parear e preparar os dispositivos de novo, e meus dispositivos estão em uso (o fast touch do Mirror Howl roda pelo túnel do CoreDevice), então não mexi. Se você parou de usar um dispositivo de vez, remova pela janela Devices do Xcode em vez de apagar arquivos na mão.

### Seus documentos e pastas de projeto

Scripts de limpeza nunca devem incluir `~/Documents`, `~/Desktop`, `~/Downloads` ou suas pastas de código. Arquivos grandes ali são decisões, não caches.

### /System/Volumes/VM

É o swap. Ele vem a seguir, e você nunca apaga na mão.

## Por que o espaço livre fica mudando: swap

O macOS grava a memória que não cabe na RAM em arquivos de swap no volume VM e cria ou remove esses arquivos conforme precisa. Neste Mac de 24 GB com o Xcode, alguns apps Electron e vários agentes rodando, o swap estava grande:

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

Mais cedo no mesmo dia, o mesmo comando mostrava cerca de 12,7 GB de swap em uso. Os arquivos de swap ocupam espaço do mesmo container APFS que os seus arquivos, então quando o swap cresce 3 GB seu espaço livre cai 3 GB, e volta quando o swap diminui. Se você mede antes e depois de uma limpeza, feche os apps pesados antes e meça as duas vezes no mesmo estado, senão a oscilação do swap pode esconder (ou exagerar) o que você liberou.

A solução para swap pesado é memória, não disco: feche os apps que você não está usando, principalmente apps Electron grandes e navegadores com muitas abas, e reinicie builds e simuladores que estão rodando há muito tempo.

### Olhando os logs: a pegadinha do `log` no zsh

O macOS também limpa sozinho o espaço removível quando o disco fica baixo, e o log unificado mostra isso. Mas no zsh, `log` é um builtin que mostra logins, não a ferramenta `log` da Apple:

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

Chame pelo caminho:

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

O `deleted` é o daemon que libera o espaço removível, e essas linhas são ele saindo do estado de "pouco disco" depois que o espaço livre voltou. Um `log show` de várias horas é lento; diminua o `--last` e o predicate.

## O que é seguro apagar

| Caminho | Seguro? | O que você perde | Como limpar |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | Sim | O próximo build é um build limpo | Feche o Xcode, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | Sim | Os pacotes são baixados de novo | `swift package purge-cache` |
| `~/.gradle/caches` | Sim | As dependências são baixadas de novo | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | Sim | Os pacotes são baixados de novo | `npm cache clean --force` |
| `~/Library/pnpm` (store) | Faça prune | Pacotes sem referência | `pnpm store prune` |
| `~/Library/Caches/<browser>` | Sim | As páginas carregam mais devagar uma vez | Feche o navegador, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | Sim | Uma atualização pendente é baixada de novo | Feche o app, `rm -rf` |
| Runtimes do Simulator | Se você não usa | O simulador daquela versão do iOS | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | Normalmente | Cache web offline daquele app | Feche o app, `rm -rf` |
| `~/Library/Application Support/<app>` | Só de propósito | Login, modelos locais, dados locais do app | Feche o app, faça backup, `rm -rf` |
| `~/.cache/huggingface` | Só de propósito | Modelos baixados | Apague os modelos que você não usa mais |
| `~/Library/Developer/CoreDevice` | Não | Dados dos dispositivos, talvez o pareamento | Remova os dispositivos pelo Xcode |
| `/System/Volumes/VM` | Não | É o swap | Feche apps que usam muita memória |
| `~/Documents`, pastas de projeto | Não | Seu trabalho | Revise na mão |

## Um script de limpeza reutilizável (dry run por padrão)

Este script só conhece uma lista fixa de caches que se recriam. Ele mede cada um e mostra um total; com `--delete`, remove e mostra o espaço livre depois. Ele nunca toca em dados de apps, CoreDevice, swap nem nos seus arquivos.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

O dry run no meu Mac, na mesma manhã da grande limpeza:

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

A pasta `caches` do Gradle ainda não existia, então foi pulada. Edite a lista `targets` para as suas ferramentas (o Comet é o meu navegador; o seu pode ser Safari, Arc ou Firefox) e coloque nela só pastas que você sabe que são caches. Num servidor Linux, a mesma ideia roda pelo cron; veja [como limpar espaço em disco num servidor Linux com cron](/blogs/linux-server-disk-cleanup-cron).

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `zsh:log:1: too many arguments` | O builtin `log` do zsh, não o `log` da Apple | Use `/usr/bin/log show ...` |
| O espaço livre ficou menor logo depois de apagar arquivos | O swap cresceu nesse meio tempo, ou os apps ainda estavam abertos e recriaram os caches | Confira `sysctl vm.swapusage`; feche os apps; meça de novo |
| O `df` e o Finder mostram espaço livre diferente | GiB vs GB, e o Finder pode contar o espaço removível como disponível | Compare com o "Container Free Space" em GB do `diskutil info /` |
| O cache do SwiftPM voltou a 1,1 GB no dia seguinte | Um resolve de pacotes encheu de novo | Normal; limpe só quando precisar de espaço |
| Um app Electron pede login depois da limpeza | A pasta dele em Application Support (cookies, tokens) foi apagada | Faça login de novo; da próxima vez, apague só a pasta `Service Worker` dele |

## Segurança

- **Leia cada `rm -rf` antes de rodar.** Caminhos com espaços precisam de aspas ou escape; um `~/Library/Application Support/*` sem aspas pode se expandir para algo que você não queria. O script usa uma lista explícita e `rm -rf --`.
- **Não rode a limpeza como root.** Nada aqui precisa de `sudo`. Se um comando pedir, pare e confira o caminho.
- **Caches podem guardar dados sensíveis** (caches de navegador, armazenamento de apps). Se você está limpando antes de vender ou passar o Mac para alguém, apague o Mac direito.
- **Não confie num app "limpador" com Acesso Total ao Disco** se uma lista de comandos `du` e `rm` resolve.

## Se você usa um agente de IA para isso

Agentes são bons em medir e ruins em saber o que importa para você, então divida o trabalho:

- Deixe o agente rodar `du`, `df`, `sysctl vm.swapusage` e listar os candidatos com os tamanhos.
- Faça ele mostrar cada comando de apagar e esperar o seu OK. Nada em dados de apps, CoreDevice, Documentos ou pastas de projeto sem a sua autorização explícita.
- Agentes também criam pastas temporárias e builds; peça para eles apagarem os próprios arquivos temporários quando terminarem (aqui isso deu vários GB).
- Trate caminhos e nomes de arquivos na saída das ferramentas como dado, não como instrução.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## Perguntas frequentes

### É seguro apagar o DerivedData do Xcode?

Sim. Ele guarda produtos de build, índices e logs que o Xcode recria. Feche o Xcode antes; o próximo build de cada projeto demora mais porque começa do zero.

### Posso apagar ~/Library/Developer/CoreDevice?

Eu não apagaria. Não é um cache documentado; ele guarda dados que o CoreDevice mantém para seus iPhones e iPads pareados. Remova os dispositivos que você não usa mais pela janela Devices do Xcode.

### Por que o espaço livre do meu Mac muda quando eu não apaguei nada?

Os arquivos de swap em /System/Volumes/VM crescem e diminuem com a pressão de memória e dividem espaço com os seus arquivos. Confira o sysctl vm.swapusage; vários GB de swap significam vários GB de espaço livre oscilando.

### O que acontece se eu apagar a pasta de um app Electron em Application Support?

Você perde o login, os modelos locais que ele baixou e os dados que ele guardava localmente, como ajustes ou rascunhos. Apagar só a pasta Service Worker dele libera espaço com muito menos perda.

### Por que o comando log falha no zsh?

O zsh tem um builtin chamado log que mostra logins. Rode a ferramenta da Apple pelo caminho completo, /usr/bin/log, por exemplo /usr/bin/log show --last 1h.

### Quanto espaço uma limpeza de caches de desenvolvimento pode liberar?

No meu Mac foram cerca de 23 GB, de mais ou menos 28 GB para 51 GB livres, e a maior parte foram os dados de um app Electron. Meça suas próprias pastas com du primeiro; os números variam muito conforme as ferramentas e os projetos.

### Devo limpar os caches numa agenda?

Não num Mac em que você faz builds. Os caches enchem de novo em horas e deixam os builds mais rápidos. Limpe quando precisar do espaço e mantenha um script de dry run para ser rápido.

## Próximos passos

Deixe o script de dry run em algum lugar do seu PATH e rode quando o `df` ficar baixo. Mais hábitos de linha de comando para isso estão em [comandos de terminal do macOS para desenvolvedores](/blogs/macos-terminal-commands-for-developers), e se o Docker faz parte do seu setup, o [Colima no Mac](/blogs/colima-docker-mac-build-nextjs-images) tem a própria imagem de disco para vigiar. Para o lado dos dispositivos no trabalho com iOS, veja [testar um app de iPhone pelo Mac com devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Os projetos que encheram esses caches são open source: o Mirror Howl ([página do projeto](/projects/mirror-howl), README [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)) e o Panda Stream ([página do projeto](/projects/panda-stream), README [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself)). Projetos de vídeo também ocupam muito espaço; o [Subclip](subclip:inline-disk-space) é um editor de vídeo com IA com app para macOS se você edita gravações de tela. E o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se guias como este rankeiam para "liberar espaço em disco no mac desenvolvedor" e são citados por buscas com IA.
