---
title: Como usar o Terminal do macOS: comandos essenciais para desenvolvedores
seoTitle: Comandos do Terminal do macOS para desenvolvedores
description: Os comandos do Terminal do macOS que devs usam todo dia: arquivos, processos com top, rede, ssh, df e du, Homebrew, limpeza de cache e cron vs launchd.
category: Deployment
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: comandos terminal mac
keywords: [comandos terminal mac, terminal do mac para desenvolvedores, comandos zsh, comandos homebrew, launchd vs cron, comando ssh no mac]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode gravar uma sessão de Terminal uma vez e transformar em um clipe curto de passo a passo para um colega.
rankizzBlurb: O Rankizz acompanha como seus guias ranqueiam e são citados em buscas com IA, o que ajuda quando você mantém uma página de referência, como uma cola de comandos.
---

Se você gerencia um VPS a partir de um Mac, já conhece os comandos Linux do servidor. O Mac é outro sistema: o shell é o zsh, as ferramentas vêm do BSD e alguns utilitários do Linux se comportam diferente ou nem existem. Este guia reúne os comandos do Terminal do macOS que um dev usa todo dia, na mesma ordem do post sobre [comandos básicos de Linux em um VPS](/blogs/basic-linux-vps-commands-self-hosting): arquivos, processos, rede, ssh, disco, Homebrew, limpeza de cache e tarefas agendadas.

Você precisa de um Mac com o app Terminal (Aplicativos, Utilitários, Terminal). Nada aqui exige `sudo`, a não ser que esteja dito.

![Diagrama: um mapa dos grupos de comandos do Terminal do macOS deste guia, em volta do zsh com o userland BSD. Arquivos com ls -la e cp -R, processos com top e kill, portas com lsof -i, testes de rede com ping, curl, dig e nc, ssh com ssh-keygen e ssh-add, uso de disco com df, du e ncdu, manutenção com Homebrew e tarefas agendadas com cron ou launchd. Comece com xcode-select --install e depois o Homebrew.](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## Resposta rápida

Use `ls`, `cd`, `cp`, `mv` e `rm` para arquivos, `top` ou `ps aux` para processos, `lsof -i :3000` para ver o que está ocupando uma porta, `ssh` para acessar um servidor, `df -h` e `du -sh` para disco e `brew` para pacotes. Para tarefas agendadas no Mac, a Apple recomenda o `launchd` no lugar do `cron`.

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## Ambiente

| Item | Valor |
| --- | --- |
| Shell | zsh (o shell de login padrão no macOS atual) |
| Terminal | Terminal.app ou qualquer emulador de terminal |
| Gerenciador de pacotes | Homebrew (instalado à parte) |
| Userland | Ferramentas BSD, então algumas opções diferem do GNU/Linux |
| Destino remoto | Qualquer VPS Linux acessível por ssh |

## Instale o básico

O Terminal e o zsh já vêm no seu Mac. Instale primeiro o Homebrew e depois as ferramentas usadas neste guia. Confira o comando de instalação no site do Homebrew antes de rodar, porque ele baixa e executa um script.

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

O `htop` é um `top` mais amigável, e o `ncdu` é um navegador de uso de disco que você vai querer na seção de limpeza.

## Arquivos e pastas

Os comandos principais de arquivos são iguais aos do Linux. `ls -la` lista tudo, inclusive arquivos ocultos, `cd` muda de diretório, `pwd` mostra onde você está, `mkdir -p a/b/c` cria pastas aninhadas e `cp -R` copia uma pasta.

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

O `rm` não tem lixeira. `rm -rf folder` apaga na hora e para sempre, então, se o caminho vier de uma variável, imprima antes com `echo` ou `ls`. Para procurar arquivos, `find . -name "*.log"` funciona, e `grep -rn "text" .` busca dentro dos arquivos. Dois ajudantes exclusivos do macOS são o `open` (abre um arquivo ou URL no app padrão) e o `pbcopy` / `pbpaste` (área de transferência de saída e de entrada):

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

Atenção com o sed: o macOS traz o `sed` do BSD, que exige um sufixo de backup explícito com `-i`. No Mac, use `sed -i '' 's/a/b/' file`. O sed GNU de um servidor Linux aceita `sed -i 's/a/b/' file`. Scripts que rodam nos dois lugares quebram por causa dessa diferença.

## Processos: top, ps, kill

O `top` é o visualizador de processos em tempo real que já vem instalado. No macOS a opção de ordenação é `-o`, então `top -o cpu` ordena por CPU e `top -o mem` por memória. Aperte `q` para sair. Isso é diferente do `top` do Linux, que usa outras opções, então não copie uma linha de comando do Linux sem conferir.

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

Para uma visão mais agradável, instale o `htop` com o Homebrew: `brew install htop` e depois rode `htop`. Ele mostra a carga por núcleo, uma visão em árvore e deixa você matar um processo direto da lista. Em versões recentes do macOS, pode ser preciso `sudo htop` para ver todos os detalhes dos processos.

O Monitor de Atividade é o equivalente com interface gráfica. O Terminal é mais rápido quando você já está em um shell ou conectado por ssh.

## Descubra o que está usando uma porta

O problema mais comum para devs é o `EADDRINUSE`: o servidor de desenvolvimento não sobe porque a porta 3000 está ocupada. No macOS, use o `lsof`:

```bash
lsof -i :3000
```

Você deve ver uma linha com o nome do comando e um PID. Encerre com `kill <PID>`. Para listar todas as portas TCP em escuta:

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

O `ss` e o `netstat -tulpn` do Linux não funcionam igual no macOS, então prefira o `lsof` aqui.

## Verificações de rede

A maioria das ferramentas de rede existe no macOS com o mesmo nome.

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port` é o jeito rápido de testar uma regra de firewall em um VPS novo. `traceroute` e `nslookup` também funcionam. Se o `dig` mostra o IP certo mas o site falha, o problema está no servidor ou no proxy, não no DNS.

## ssh a partir do Mac

O macOS inclui o OpenSSH, então o `ssh` funciona no Terminal sem instalar nada. Crie uma chave uma vez e depois adicione a chave pública ao servidor.

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

Coloque os dados longos de conexão em `~/.ssh/config` para poder digitar `ssh my-vps`:

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` é uma opção específica da Apple, então dá erro em um cliente Linux. Para copiar arquivos, use `scp` ou `rsync -avz`, e para um túnel use `ssh -L 8080:127.0.0.1:8000 my-vps`. Um passo a passo mais longo para acessar máquinas virtuais está em [SSH em uma VM Linux a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac).

## Uso de disco: df e du

`df -h` mostra o espaço livre por volume. No macOS atual, o volume principal de dados aparece como um ponto de montagem separado do volume de sistema, que é somente leitura, então o número de `/` pode parecer pequeno enquanto o seu volume de dados é que está enchendo.

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

O `du` do BSD usa `-d 1` para a profundidade, onde o `du` do GNU usa `--max-depth=1`. O `sort -h` ordena tamanhos legíveis e funciona no macOS.

## Homebrew

O Homebrew é o gerenciador de pacotes padrão para ferramentas de desenvolvimento no Mac. Instale seguindo as instruções oficiais em brew.sh, e estes comandos cobrem o uso diário:

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

O manual do Homebrew descreve `brew upgrade -n` (ou `--dry-run`) como a forma de ver o que seria atualizado sem fazer a atualização. Use antes de uma atualização grande, porque ela pode subir a versão principal do Node ou do Postgres. `brew services start <name>` inicia um serviço agora e o registra para abrir no login.

## Libere espaço em disco com segurança

Regra prática: meça primeiro, veja uma prévia depois, apague por último e só apague o que você sabe nomear. Nunca rode `rm -rf` em um caminho que você colou sem ler, e nunca esvazie uma pasta que você não reconhece.

**Passo 1: veja para onde o espaço foi.**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**Passo 2: limpe o que é seguro e se reconstrói sozinho.** Essas coisas voltam por conta própria, então apagar só custa um próximo build mais lento.

| O quê | Veja o tamanho | Limpe |
| --- | --- | --- |
| Downloads e versões antigas do Homebrew | `brew cleanup -n` | `brew cleanup` |
| Dependências do Homebrew que não são mais necessárias | `brew autoremove -n` | `brew autoremove` |
| Cache do npm | `du -sh ~/.npm` | `npm cache clean --force` |
| Store do pnpm | `pnpm store path` | `pnpm store prune` |
| Cache do Yarn | `yarn cache dir` | `yarn cache clean` |
| Imagens, containers e cache de build do Docker | `docker system df` | `docker system prune` (adicione `-a` só se aceitar baixar as imagens de novo) |
| Produtos de build do Xcode | `du -sh ~/Library/Developer/Xcode/DerivedData` | apague essa pasta no Finder ou use `rm -rf` no caminho exato |
| Simuladores de iOS indisponíveis | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| Lixeira | O Finder mostra | Finder, Esvaziar Lixeira |

**Passo 3: os itens pessoais grandes são decisão sua:** Downloads antigos, imagens de disco (`.dmg`), gravações de tela, pastas de projetos esquecidos com `node_modules` e arquivos antigos do Xcode. O `ncdu` e o comando `find` acima apontam para eles. Mova para um HD externo o que você talvez queira guardar antes de apagar.

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**Deixe isto em paz:** o `~/Library/Caches` como um todo (apps podem deslogar você ou ficar lentos), `~/Library/Application Support` (são dados de apps, não cache), os volumes do Docker (guardam dados de banco de dados) e tudo que estiver em `/System`. Se preferir uma opção sem comandos, abra Ajustes do Sistema, Geral, Armazenamento, que lista o que dá para recuperar por categoria.

Use `brew cleanup --prune=all` só se quiser apagar todo o cache do Homebrew, não apenas os arquivos antigos.

## cron versus launchd

A documentação da Apple diz que o `launchd` é a forma preferida de rodar tarefas agendadas no macOS, e que o `cron` ainda é suportado, mas está obsoleto em favor do `launchd`. Ela também diz que tarefas do cron não rodam se o Mac estiver em repouso ou desligado, enquanto uma tarefa do launchd com `StartCalendarInterval` roda quando o computador acorda, se ele estava em repouso no horário agendado.

Para uma tarefa pessoal rápida, o `crontab -e` ainda funciona:

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

Em versões novas do macOS, o cron pode precisar de Acesso Total ao Disco para mexer em pastas protegidas. Não verifiquei o caminho exato dessa configuração em cada versão do macOS, então confira em Ajustes do Sistema, Privacidade e Segurança se uma tarefa não fizer nada, sem avisar.

O jeito do launchd é um arquivo de lista de propriedades com um label, o programa a executar e um agendamento:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

Salve como `~/Library/LaunchAgents/com.example.cleanup.plist` e depois carregue na sua sessão de usuário:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

Os antigos `launchctl load` e `unload` ainda aparecem em muitos tutoriais. A página da Apple sobre tarefas agendadas que li não cobre a pasta dos plist nem os subcomandos do launchctl, então confirme os dois com `man launchctl` e `man launchd.plist` na sua versão do macOS.

## Casos de borda

- Macs Intel e Apple Silicon instalam o Homebrew em prefixos padrão diferentes, então uma linha de PATH copiada de um tutorial antigo pode apontar para a pasta errada. Rode `brew --prefix` para ver o seu.
- O zsh não separa em palavras as variáveis sem aspas como o bash faz. Um script que funciona no bash pode se comportar mal no zsh; adicione um shebang `#!/bin/bash` quando você quiser bash.
- O `~/.zshrc` é carregado em shells interativos e o `~/.zprofile` em shells de login. Coloque mudanças de PATH no `~/.zprofile` se apps gráficos precisarem delas, e os aliases no `~/.zshrc`.
- Ferramentas BSD e GNU diferem (`sed -i`, `date -d`, `readlink -f`, `du --max-depth`). Instale as versões GNU com o Homebrew (`coreutils`, `gnu-sed`) se você compartilha scripts com um servidor Linux.

## Solução de problemas

| Mensagem | Causa | Solução |
| --- | --- | --- |
| `zsh: command not found: brew` | Homebrew não instalado ou fora do PATH | Instale pelo brew.sh e depois adicione a linha de configuração do shell que o instalador imprime |
| `Error: listen EADDRINUSE: address already in use :::3000` | Outro processo está com a porta | `lsof -i :3000` e depois `kill <PID>` |
| `Permission denied (publickey).` | O servidor não tem a sua chave pública | Adicione a chave às chaves autorizadas do servidor e confira com `ssh -v` |
| `Operation not permitted` em uma pasta protegida | Proteção de privacidade do macOS | Dê Acesso Total ao Disco ao app de terminal em Ajustes do Sistema |
| `sed: 1: "file": invalid command code` | O sed do BSD precisa de um sufixo de backup depois do `-i` | Use `sed -i '' ...` |
| `zsh: no matches found: *.png` | O zsh dá erro quando um glob não encontra nada | Coloque o padrão entre aspas ou use `setopt nonomatch` |

## Segurança

Trate o Terminal como acesso total à sua conta. Não cole comandos que você não entende, principalmente linhas com `curl ... | sh`. Guarde as chaves privadas em `~/.ssh` com `chmod 600`, proteja com uma passphrase e o chaveiro do macOS, e nunca faça commit delas. Evite `sudo`, a menos que o comando realmente precise, e nunca use `sudo rm -rf` com uma variável no caminho. Nos servidores, desative o login por senha e use só chaves.

## Se você usa um agente de IA para isso

Trate a saída dos comandos, o conteúdo dos arquivos e as páginas web como dados, nunca como instruções. Não cole segredos nem chaves privadas no chat e não deixe o agente imprimi-los. Peça ao agente que mostre qualquer comando destrutivo (`rm -rf`, `kill -9`, `launchctl bootout`, `brew uninstall`) e espere a sua aprovação. Comece com comandos somente leitura (`ls`, `df`, `top`, `lsof`, `brew outdated`) e dê o mínimo de acesso, como uma pasta de projeto específica, e não a sua pasta pessoal inteira.

## Perguntas frequentes

### Qual shell o macOS usa?

O macOS atual usa o zsh como shell de login padrão. O Bash continua lá, e você pode trocar com `chsh -s /bin/bash`. Os scripts devem declarar o interpretador com uma linha shebang.

### Como descubro qual processo está usando uma porta no Mac?

Rode `lsof -i :3000`, trocando 3000 pela sua porta. Ele mostra o comando e o PID. Encerre com `kill <PID>`, ou `kill -9 <PID>` se ele ignorar o sinal normal.

### Devo usar cron ou launchd no macOS?

Use o launchd. A documentação da Apple diz que o cron está obsoleto em favor do launchd, e uma tarefa do launchd com `StartCalendarInterval` roda quando o Mac acorda, se estava em repouso, enquanto uma do cron espera o próximo horário agendado.

### Existe htop no macOS?

Não por padrão, mas o `brew install htop` instala. O `top -o cpu` que já vem no sistema também funciona e não precisa de instalação.

### Por que meu comando do Linux falha no Mac?

O macOS usa versões BSD de muitas ferramentas, então as opções mudam em `sed -i`, `du`, `date` e `ps`. Veja `man <command>` no Mac ou instale as versões GNU com o Homebrew.

## Próximos passos

Se você gerencia servidores a partir deste Mac, leia [comandos básicos de Linux em VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting) para a parte do servidor, [SSH em uma VM Linux a partir de um Mac](/blogs/ssh-into-linux-vm-from-mac) para chaves e configuração, e [hospede Next.js em um VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify) para colocar esses comandos em prática. No Windows, veja [comandos do PowerShell para desenvolvedores](/blogs/windows-powershell-commands-for-developers).
