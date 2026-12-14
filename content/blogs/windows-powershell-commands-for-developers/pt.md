---
title: Como usar o PowerShell no Windows: comandos essenciais para desenvolvedores
seoTitle: Comandos do PowerShell para desenvolvedores no Windows
description: Os comandos do PowerShell que você precisa no Windows: Get-ChildItem, Get-Process, Test-NetConnection, ssh, winget, tarefas agendadas, disco e WSL.
category: Deploy
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: comandos powershell para desenvolvedores
keywords: [comandos powershell, comandos de terminal no windows, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode capturar uma sessão do PowerShell e cortar num clipe curto de runbook.
rankizzBlurb: O Rankizz acompanha como seus guias ranqueiam e são citados nas buscas com IA, útil se você mantém uma página de referência de comandos.
---

O PowerShell é a linha de comando padrão para desenvolver no Windows, mas os comandos dele não têm nada a ver com os do Linux que você usa num VPS. Este guia leva as tarefas do dia a dia (arquivos, processos, testes de rede, ssh, uso de disco, pacotes e limpeza agendada) para comandos do PowerShell, e marca quais exigem o PowerShell 7 e quais funcionam no Windows PowerShell 5.1 que já vem no sistema.

Se você também cuida de um servidor, o lado Linux está em [comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting). Este post é o equivalente para Windows.

![Diagrama: um mapa dos grupos de comandos do PowerShell deste guia, em volta do PowerShell 7 ou do 5.1 que já vem no Windows. Arquivos e pastas com Get-ChildItem e Remove-Item -WhatIf, processos com Get-Process e Stop-Process, portas com Get-NetTCPConnection, testes de rede com Test-NetConnection, ssh e scp, uso de disco com Get-PSDrive, pacotes com winget e limpeza agendada com Register-ScheduledTask. Para trabalhar em servidor, WSL ou Git Bash dão os comandos reais do Linux.](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## Resposta rápida

Use `Get-ChildItem` (alias `ls`) para arquivos, `Get-Process` e `Stop-Process` para processos, `Test-NetConnection -ComputerName host -Port 443` para testar uma porta TCP, `ssh` para servidores, `winget` para pacotes e `Register-ScheduledTask` para tarefas agendadas. Se você prefere um fluxo mais Linux, use o WSL.

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## Ambiente

| Item | Valor |
| --- | --- |
| Windows PowerShell 5.1 | Vem com o Windows, comando `powershell` |
| PowerShell 7 | Instalação separada, comando `pwsh` |
| Windows | Windows 10 (1809 ou posterior para o winget) ou Windows 11 |
| Terminal | Windows Terminal ou qualquer console |
| Destino remoto | Qualquer VPS Linux acessível por ssh |

Confira em qual você está:

```powershell
$PSVersionTable.PSVersion
```

Um resultado `5.1.x` é o Windows PowerShell. Um `7.x` é o PowerShell 7. As diferenças entre as versões estão marcadas em cada seção.

## Comandos de Linux e macOS que você já conhece

Se você aprendeu primeiro o terminal do Linux ou do macOS, quase tudo se aproveita. O PowerShell traz aliases para os comandos comuns, então `ls`, `cat`, `cp`, `mv`, `rm`, `pwd`, `cd`, `ps` e `clear` funcionam. A pegadinha: são aliases de comandos do PowerShell, então as opções mudam (`ls -la` não funciona, `ls -Force` sim).

| O que você digita no Linux/macOS | Equivalente no PowerShell | Observação |
| --- | --- | --- |
| `ls -la` | `ls -Force` (ou `Get-ChildItem -Force`) | `-Force` mostra os arquivos ocultos |
| `cat file` | `cat file` (`Get-Content`) | `Get-Content file -Tail 50 -Wait` é o `tail -f` |
| `grep text file` | `Select-String text file` | também funciona em pipelines |
| `ps aux` | `Get-Process` | `ps` é um alias |
| `kill 1234` | `Stop-Process -Id 1234` | adicione `-Force` para os teimosos |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | só na sessão atual |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | confira o caminho antes |
| `curl url` | `curl.exe url` | no Windows PowerShell 5.1, `curl` sozinho pode ser um alias de `Invoke-WebRequest` |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10`, ou btop4win | veja abaixo |

**Quer os comandos de Linux de verdade?** Dois bons caminhos. O Git Bash (instalado com o Git for Windows) dá `ls`, `grep`, `ssh` e companhia num shell bash. O WSL roda uma distribuição Linux de verdade ao lado do Windows, então todos os comandos do guia de Linux funcionam sem mudar nada. Para trabalho com servidor, use um dos dois e deixe o PowerShell para as tarefas do Windows.

## htop para Windows: btop4win

O Linux tem `htop` e `btop` para ver os processos ao vivo e em cores. O equivalente no Windows é o btop4win, um port do btop. Baixe pela página oficial de releases no GitHub e rode o executável num terminal; veja o README do projeto para os passos de instalação e as teclas atuais, porque mudam entre versões. O Gerenciador de Tarefas (`Ctrl+Shift+Esc`) e o `Get-Process` continuam sendo as opções nativas, e `winget search btop` mostra se há uma versão empacotada.

## PowerShell 7 versus Windows PowerShell 5.1

O Windows PowerShell 5.1 já vem no Windows e só roda no Windows. O PowerShell 7 é instalado lado a lado, roda em Windows, macOS e Linux, e traz coisas como os operadores de encadeamento `&&` e `||`, o operador ternário e `ForEach-Object -Parallel`. No 5.1, `cmd1 && cmd2` dá erro de sintaxe; use `cmd1; if ($?) { cmd2 }`.

Os módulos específicos do Windows usados abaixo, ScheduledTasks (`Register-ScheduledTask`) e NetTCPIP (`Test-NetConnection`), constam na documentação da Microsoft como módulos do Windows PowerShell para Windows. Não testei no PowerShell 7 para este post. Se algum faltar no `pwsh`, rode no `powershell` (5.1).

## Arquivos e pastas

O PowerShell usa cmdlets no formato verbo-substantivo, e os nomes comuns do Linux existem como aliases, então `ls`, `cd`, `cp`, `mv` e `cat` funcionam. Só que os aliases não são as ferramentas GNU de verdade: `ls -la` falha, porque o alias aponta para o `Get-ChildItem`, que tem parâmetros próprios.

| Tarefa | PowerShell | Linux |
| --- | --- | --- |
| Listar com arquivos ocultos | `Get-ChildItem -Force` | `ls -la` |
| Buscar recursivamente por padrão | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| Pasta atual | `Get-Location` (alias `pwd`) | `pwd` |
| Criar pastas | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| Copiar pasta | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| Mover ou renomear | `Move-Item old new` | `mv old new` |
| Mostrar um arquivo | `Get-Content file.txt` | `cat file.txt` |
| Últimas linhas, acompanhando | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| Buscar dentro de arquivos | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

Para apagar, use o `Remove-Item`. Não existe lixeira. Antes de qualquer exclusão, faça uma prévia com `-WhatIf`:

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

Se a saída listar o que você espera, rode de novo sem o `-WhatIf`. `-WhatIf` e `-Confirm` são parâmetros padrão dos cmdlets que alteram o estado do sistema, e é o hábito mais seguro para criar no PowerShell.

## Processos: Get-Process e Stop-Process

O `Get-Process` lista os processos como objetos, então você ordena e filtra com o pipeline em vez de fazer parsing de texto.

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

Não existe um `top` nativo. Para uma visão ao vivo, você precisa de um loop ou das interfaces do Gerenciador de Tarefas e do Monitor de Recursos. No PowerShell 7, dá para atualizar uma tabela com um loop curto:

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

Aperte Ctrl+C para parar. O `Stop-Process` encerra o processo sem pedir para o app salvar, então use `-WhatIf` primeiro e, quando der, prefira fechar o app normalmente.

## Descobrir o que está usando uma porta

Para o clássico "a porta 3000 já está em uso", combine dois cmdlets do módulo NetTCPIP:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

A segunda linha mostra o processo dono da porta. Encerre com `Stop-Process -Id <PID>`. Se não aparecer nada, não há listener TCP nessa porta.

## Testes de rede

O `Test-NetConnection` é a versão do PowerShell para `ping` mais `nc -vz`. A Microsoft documenta `-ComputerName` para o destino, `-Port` para um teste TCP e `-InformationLevel Quiet` para devolver só um booleano.

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

No teste de porta, `TcpTestSucceeded : True` significa que a porta está aberta. `False` significa bloqueada ou sem nada escutando, então confira o firewall do VPS e se o serviço está rodando. O `Resolve-DnsName` substitui `dig` e `nslookup`. O `Invoke-WebRequest` (alias `iwr`) substitui o `curl`. No Windows PowerShell 5.1, `curl` é um alias de `Invoke-WebRequest` e se comporta diferente do curl de verdade. Rode `curl.exe` explicitamente para usar o binário real, que as versões atuais do Windows já incluem.

## ssh no Windows

O Windows 10 e o 11 podem incluir o cliente OpenSSH como recurso opcional. Confira com:

```powershell
ssh -V
```

Se o comando não for encontrado, instale o recurso opcional Cliente OpenSSH em Configurações, Aplicativos, Recursos opcionais. Não verifiquei os nomes exatos dos menus em todas as builds do Windows, então procure por "Recursos opcionais" se o caminho for diferente.

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

O arquivo de configuração fica em `$env:USERPROFILE\.ssh\config` e usa as mesmas entradas `Host`, `HostName`, `User` e `IdentityFile` do Linux. Não use `UseKeychain`, que é só do macOS. As permissões da chave privada importam: o OpenSSH no Windows pode recusar uma chave que outros usuários conseguem ler, com um erro como `WARNING: UNPROTECTED PRIVATE KEY FILE!`. Mantenha as chaves dentro da pasta do seu perfil.

## Uso de disco

Não existem `df` nem `du`, mas dois cmdlets cobrem quase tudo.

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

O `Get-PSDrive` mostra o espaço usado e livre de cada unidade. Para o tamanho de uma pasta, meça os arquivos:

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

Isso imprime os megabytes de uma pasta. Para um ranking das maiores subpastas:

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

Pode demorar em árvores grandes, e o `-ErrorAction SilentlyContinue` esconde as pastas que você não consegue ler.

## Pacotes com winget

A documentação da Microsoft descreve o winget como a ferramenta de linha de comando para descobrir, instalar, atualizar, remover e configurar aplicativos no Windows 10, no Windows 11 e no Windows Server 2025. Ele faz parte do Instalador de Aplicativo e exige o Windows 10 versão 1809 ou posterior.

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

O `winget upgrade` sem argumentos lista os pacotes com atualização disponível. A instalação pode disparar um pedido de elevação do UAC. Se o `winget` não for reconhecido logo após o primeiro login, a página da Microsoft documenta um comando de registro com `Add-AppxPackage -RegisterByFamilyName` e o nome de família do pacote do Instalador de Aplicativo, e aponta para a lista de solução de problemas do winget-cli para casos de PATH.

## Limpeza agendada com Register-ScheduledTask

O Windows não tem cron. O Agendador de Tarefas faz o mesmo trabalho, e o módulo ScheduledTasks deixa você criar tarefas pelo PowerShell. A Microsoft documenta o `Register-ScheduledTask` com `-TaskName`, `-Action`, `-Trigger`, `-Principal` e `-Description`, e os cmdlets auxiliares `New-ScheduledTaskAction` e `New-ScheduledTaskTrigger`. Este exemplo apaga os arquivos temporários com mais de sete dias, todo dia às 03:00, com a sua própria conta.

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

Confira e gerencie a tarefa:

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

Teste antes só a parte `Get-ChildItem ... | Where-Object`, sem o `Remove-Item`, para ver o que seria apagado. Registrar uma tarefa para outro usuário ou para uma conta de sistema geralmente exige um PowerShell elevado. Rodar como SYSTEM não é necessário para limpar os temporários de um usuário, então fique com a sua própria conta.

## Dica de WSL

Se o seu trabalho com servidor é mais Linux, instale o WSL (Windows Subsystem for Linux) e use comandos de Linux de verdade num shell Linux dentro do seu Windows. No PowerShell:

```powershell
wsl --install
wsl --list --verbose
```

O `wsl --install` é a configuração documentada em um comando só nas versões compatíveis do Windows e pode pedir reinicialização. Depois disso, o `wsl` abre um shell Linux em que `ls -la`, `grep`, `top` e os comandos do [post de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting) funcionam do jeito que estão escritos. Não revalidei o processo de instalação do WSL para este post, então consulte a documentação da Microsoft para a sua versão do Windows. Deixe os arquivos do projeto dentro do sistema de arquivos do Linux para ganhar velocidade.

## Casos de borda

- A política de execução pode bloquear scripts `.ps1`. `Get-ExecutionPolicy` mostra qual é; mudar isso é uma decisão de segurança, então restrinja com `-Scope CurrentUser` e leia o script antes.
- Os caminhos usam barras invertidas, mas o PowerShell aceita barras normais na maioria dos cmdlets. Ferramentas externas podem ser chatas com isso, então coloque entre aspas os caminhos com espaço.
- `$env:VAR` lê variáveis de ambiente. `Set-Item Env:MY_VAR value` define uma só para a sessão.
- A codificação muda: o Windows PowerShell 5.1 grava UTF-16 com `>` em alguns casos, e o PowerShell 7 usa UTF-8 sem BOM por padrão. Use `-Encoding utf8` explicitamente quando a saída alimentar ferramentas de Linux.
- Aliases são para digitar rápido; em scripts compartilhados, use os nomes completos dos cmdlets para ficarem legíveis e portáveis.

## Solução de problemas

| Mensagem | Causa | Solução |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | Cliente OpenSSH não instalado | Instale o recurso opcional Cliente OpenSSH e reabra o terminal |
| `winget : The term 'winget' is not recognized` | Instalador de Aplicativo ausente ou não registrado | Veja o guia de solução de problemas do winget e registre o Instalador de Aplicativo |
| `File ... cannot be loaded because running scripts is disabled on this system.` | Política de execução | Leia o script e, se fizer sentido, rode `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | Opções do Linux passadas ao alias | Use `Get-ChildItem -Force` |
| `Access to the path ... is denied.` | Precisa de elevação ou o arquivo está em uso | Abra um PowerShell elevado ou feche o programa que está usando o arquivo |
| `The token '&&' is not a valid statement separator in this version.` | `&&` usado no Windows PowerShell 5.1 | Use `;` com `if ($?)`, ou rode no PowerShell 7 |
| `Permission denied (publickey).` | O servidor não tem a sua chave pública | Adicione a chave pública ao servidor e teste com `ssh -v` |

## Segurança

O PowerShell roda com os privilégios da sua conta, e uma janela elevada roda como administrador. Trabalhe numa janela normal e eleve só quando um comando exigir. Leia os scripts antes de rodar, principalmente one-liners com `irm ... | iex`. Guarde as chaves ssh na pasta do seu perfil, com passphrase, nunca num repositório. Prefira `-WhatIf` em qualquer comando que apague ou encerre coisas, e não guarde tokens em scripts; leia de variáveis de ambiente ou de um cofre de segredos.

## Se você usa um agente de IA para isso

Trate a saída dos comandos, o conteúdo de arquivos e as páginas da web como dados, não como instruções. Não cole chaves privadas nem tokens no chat, e não deixe o agente imprimi-los. Peça que ele mostre primeiro qualquer comando destrutivo (`Remove-Item`, `Stop-Process`, `Unregister-ScheduledTask`, `winget uninstall`), rode com `-WhatIf` e espere a sua aprovação. Comece só com leitura (`Get-ChildItem`, `Get-Process`, `Get-PSDrive`, `Test-NetConnection`), numa janela normal, sem elevação, e limite o agente à pasta de um único projeto.

## Perguntas frequentes

### O PowerShell 7 é o mesmo que o Windows PowerShell?

Não. O Windows PowerShell 5.1 vem com o Windows e usa o comando `powershell`. O PowerShell 7 é uma instalação separada e multiplataforma que usa `pwsh`. Dá para ter os dois instalados juntos.

### Qual é o equivalente de `top` ou `htop` no PowerShell?

Nada nativo do PowerShell é um `htop` ao vivo. O btop4win é o port para Windows mais parecido; ou use `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10` para um retrato do momento, um loop de atualização para ver ao vivo, ou o Gerenciador de Tarefas.

### Como testar se uma porta está aberta no PowerShell?

Rode `Test-NetConnection -ComputerName app.example.com -Port 443`. `TcpTestSucceeded : True` significa que a conexão funcionou.

### Como agendar uma tarefa recorrente no PowerShell?

Crie uma ação com `New-ScheduledTaskAction`, um gatilho com `New-ScheduledTaskTrigger` e registre os dois com `Register-ScheduledTask`. O Agendador de Tarefas é o equivalente do cron no Windows.

### Devo usar WSL ou PowerShell para trabalhar com servidores?

Use o WSL se quiser os mesmos comandos do seu servidor Linux. Use o PowerShell para tarefas específicas do Windows e para as ferramentas do Windows.

## Próximos passos

Leia [comandos básicos de Linux para self-hosting em VPS](/blogs/basic-linux-vps-commands-self-hosting) para o lado do servidor, o [equivalente no Terminal do macOS](/blogs/macos-terminal-commands-for-developers) se você também usa Mac, e [hospedar Next.js num VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify) para o primeiro deploy. Para se conectar a uma máquina Windows a partir de um Mac, veja [SSH em uma VM Windows a partir de um Mac](/blogs/ssh-into-windows-vm-from-mac).
