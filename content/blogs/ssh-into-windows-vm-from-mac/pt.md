---
title: Como fazer SSH em uma VM Windows a partir de um Mac (OpenSSH Server no Windows 11)
seoTitle: Como fazer SSH em uma VM Windows pelo Mac (OpenSSH)
description: Instale o OpenSSH Server em uma VM com Windows 11, resolva a instalação travada e as chaves de administrador, e acesse pelo Mac para reiniciar seu servidor MCP.
category: Acesso remoto
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: ssh no windows pelo mac
keywords: [ssh no windows pelo mac, openssh server windows 11, administrators_authorized_keys, ssh vm windows, scp windows mac, serviço sshd não encontrado]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, útil para transformar uma sessão gravada de depuração remota em um tutorial curto.
rankizzBlurb: O Rankizz acompanha se seus guias publicados ranqueiam e são citados em buscas com IA, pelo web app, pela API REST e pelo servidor MCP.
---

Este guia leva você do Terminal do Mac até uma VM Windows 11 por SSH, com login por chave, para reiniciar o servidor MCP do Windows e ler os logs sem abrir a janela da VM. Você precisa de uma VM Windows 11 que o Mac consiga acessar (a minha é uma VM do UTM na rede compartilhada padrão, `192.168.x.x`) e de um PowerShell como administrador dentro dela. Já aviso onde parei: na minha VM a instalação do OpenSSH Server travou, e minhas anotações não mostram que ela terminou. Por isso a seção de instalação traz os passos da documentação, e depois vem uma seção de solução de problemas para esse travamento exato. Os comandos vêm da documentação do OpenSSH da Microsoft.

![Diagrama: no Mac, uma chave ed25519 e uma entrada winvm no ~/.ssh/config fazem o ssh winvm conectar na porta 22. Na VM Windows 11, a regra de firewall OpenSSH-Server-In-TCP libera a conexão para o serviço sshd, que abre o PowerShell como shell padrão para reiniciar a tarefa windows-mcp-server e ler o server.log. A chave pública vai em administrators_authorized_keys para contas de administrador e, nas outras, no authorized_keys do usuário.](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## Resposta rápida

1. No PowerShell como administrador no Windows: `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`
2. `Start-Service sshd` e depois `Set-Service -Name sshd -StartupType 'Automatic'`
3. Confira se a regra de firewall `OpenSSH-Server-In-TCP` existe (a instalação normalmente cria).
4. No Mac: `ssh <windows-user>@<vm-ip>`, aceite a chave do host e digite a senha.
5. Passe para o login por chave. Para uma conta de administrador, coloque a chave pública em `C:\ProgramData\ssh\administrators_authorized_keys` e trave as permissões com `icacls`.
6. Adicione uma entrada em `~/.ssh/config` para poder digitar `ssh winvm`.

## Ambiente

| Item | Valor |
|---|---|
| Host | MacBook, macOS, cliente OpenSSH nativo |
| Convidado | Windows 11 ARM64 no UTM, rede compartilhada (um endereço `192.168.x.x`) |
| OpenSSH no Windows | Recurso opcional `OpenSSH.Server~~~~0.0.1.0` |
| Servidor MCP | windows-mcp, tarefa agendada `windows-mcp-server` |

## Passo 1: Veja o que está instalado

Primeiro confira se o OpenSSH Server já está lá. Em um PowerShell elevado:

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

Minha VM mostrou isto: o cliente instalado e o servidor ausente.

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## Passo 2: Instale o OpenSSH Server

Instale o servidor como um recurso (capability) do Windows. A documentação da Microsoft traz este comando:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

Saída esperada, segundo a documentação:

```text
Path          :
Online        : True
RestartNeeded : False
```

Na minha VM esse comando ficou muito tempo na barra de progresso. O recurso é baixado pelo Windows Update, então pode travar. Pela interface gráfica o caminho é **Configurações, depois Sistema, depois Recursos opcionais, depois Ver recursos, depois OpenSSH Server, depois Adicionar** (a documentação da Microsoft usa o termo de busca "Optional Features" no Windows 11). Se o seu travar, vá para a Solução de problemas. Não continue até a checagem do passo 1 mostrar `Installed`.

## Passo 3: Inicie o sshd e abra o firewall

Iniciar o serviço antes de o recurso estar instalado dá erro. Rodei `Start-Service sshd` cedo demais e recebi isto, o que só quer dizer que a instalação não tinha terminado:

```text
Cannot find any service with service name 'sshd'
```

Com tudo instalado, rode os comandos da documentação da Microsoft:

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

A documentação diz que instalar o servidor cria essa regra para a porta 22 automaticamente. O bloco `if` só cobre o caso de ela estar faltando.

## Passo 4: Conecte pelo Mac com senha

Teste primeiro com a senha para saber que o serviço funciona. Use o nome da sua conta do Windows e o IP da VM (o `ipconfig` no Windows mostra):

```bash
ssh <windows-user>@<vm-ip>
```

Vai pedir para confiar na chave do host e depois a sua senha. Segundo a documentação, o shell padrão é o prompt de comando do Windows, então você verá algo como `<user>@<pc-name> C:\Users\<user>>`. Se você usa uma conta Microsoft, o nome de usuário pode ser diferente do seu e-mail, então confira com `whoami` no Windows.

## Passo 5: Deixe o PowerShell como shell padrão

Defina o PowerShell como shell padrão do SSH se quiser que comandos como `Get-Content` funcionem direto. A documentação manda definir o valor de texto `DefaultShell` em `HKLM:\SOFTWARE\OpenSSH`, em um PowerShell elevado:

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

Isso vale só para o servidor. As sessões novas já pegam a mudança.

## Passo 6: Configure o login por chave

Com chaves você não precisa digitar a senha e os scripts conseguem se conectar. No Mac, crie uma chave se ainda não tiver:

```bash
ssh-keygen -t ed25519
```

Onde a chave pública vai depende do tipo de conta. Um usuário comum usa `C:\Users\<user>\.ssh\authorized_keys`. Quem está no grupo Administradores, não. A documentação da Microsoft diz que o arquivo para administradores é `C:\ProgramData\ssh\administrators_authorized_keys`, e que uma chave colocada no arquivo por usuário é ignorada para eles. Esse é o motivo mais comum de o login por chave voltar a pedir senha sem avisar.

Copie a chave, a partir do Mac:

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

Depois, em um PowerShell de administrador no Windows, adicione a chave e ajuste as permissões. São os comandos da documentação, adaptados para um arquivo local:

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

A documentação diz que esse arquivo só pode ter entradas para `SYSTEM` e `Administrators`, com `SYSTEM` em controle total. Em um Windows que não está em inglês, os nomes dos grupos mudam, então a documentação sugere a forma com SID, `*S-1-5-32-544`, para Administrators. Não rodei essa configuração de chaves na minha VM, porque minha instalação não terminou.

## Passo 7: Adicione uma entrada na config do SSH

Uma entrada na config encurta tudo. No Mac, edite o `~/.ssh/config`:

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

Agora `ssh winvm` funciona, e `scp file.txt winvm:C:/Users/<windows-user>/` também. Se o IP da VM mudar entre uma inicialização e outra, atualize o `HostName` aqui.

## Passo 8: Use o SSH para gerenciar o servidor MCP

Foi por isso que eu quis o SSH: reiniciar o servidor MCP do Windows e ler os logs pelo Mac. Com o PowerShell como shell padrão, estes comandos rodam direto. O nome da tarefa e os caminhos dos logs são os que o comando `windows-mcp install` criou na minha VM.

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

Depois confirme pelo Mac: `curl -v http://<vm-ip>:8000/mcp` deve retornar `400 Bad Request: Missing session ID`. A configuração completa do servidor está no [guia do servidor MCP do Windows](/blogs/windows-mcp-server-for-mac-utm-vm). Um cuidado que vem da documentação: uma sessão aberta com autenticação por chave não tem credenciais de usuário, então não consegue se autenticar para fora como você. Para esses comandos isso não é problema. Uma tarefa pode se comportar diferente de uma sessão interativa, então confira o resultado com o `curl`.

## Solução de problemas

| O que você vê | Causa | Correção |
|---|---|---|
| `Add-WindowsCapability` fica parado na barra de progresso | O recurso opcional é baixado pelo Windows Update, que trava ou fica lento | Espere alguns minutos. Tente a tela de Recursos opcionais. Teste a conexão com `Test-NetConnection windowsupdate.microsoft.com -Port 443`. Se continuar falhando, reinicie os serviços de atualização ou use a versão portátil abaixo. |
| `Cannot find any service with service name 'sshd'` | O recurso do servidor ainda não foi instalado | Refaça a checagem do passo 1. Inicie o serviço só quando aparecer `Installed`. |
| `Connection refused` vindo do Mac | O `sshd` não está rodando | `Start-Service sshd` no Windows. |
| O `ssh` trava e dá timeout | Falta a regra de firewall, ou o IP está errado | Confira a regra `OpenSSH-Server-In-TCP` e o IP com `ipconfig`. |
| Pede senha mesmo com a chave configurada (conta de administrador) | A chave está no arquivo do usuário, ou as permissões do `icacls` estão erradas | Use `C:\ProgramData\ssh\administrators_authorized_keys` e rode o comando `icacls`. |
| Os comandos mostram `'Get-Content' is not recognized` | O shell padrão ainda é o `cmd.exe` | Defina o `DefaultShell` como no passo 5. |

As quatro últimas linhas vêm da documentação da Microsoft e da experiência geral, não de erros que vi na minha própria sessão.

Se o recurso opcional nunca instalar, existe outro caminho: a Microsoft mantém uma versão portátil do OpenSSH, o [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases). A página de releases lista `OpenSSH-ARM64.zip` e `OpenSSH-Win64.zip`, além de instaladores MSI. Eu não instalei. Veja a wiki do projeto para saber como registrar o serviço antes de usar.

## Segurança

O SSH dá acesso completo ao shell da VM, o que é mais do que o servidor MCP dá. Mantenha a porta 22 na rede compartilhada do UTM e não faça redirecionamento pelo roteador. Use login por chave e, quando as chaves estiverem funcionando, considere desativar o login por senha em `C:\ProgramData\ssh\sshd_config` (reinicie o `sshd` depois de editar). Use um usuário do Windows descartável, não a sua conta do dia a dia. Tire um snapshot antes de mudar qualquer coisa. Para desligar, rode `Stop-Service sshd`, `Set-Service -Name sshd -StartupType 'Disabled'` e desative a regra de firewall com `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'`. Lembre que o servidor MCP do outro guia usa outra porta, a 8000, e que, se você o iniciou com `--allow-insecure-remote`, ele não tem autenticação nenhuma.

## Teste com um agente

Se o seu agente consegue rodar comandos de shell no Mac, você pode entregar a ele a entrada de config do SSH. Cole isto:

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## Perguntas frequentes

### Como ativo o SSH no Windows 11?

Instale o recurso opcional OpenSSH Server, inicie o serviço `sshd` e deixe-o em inicialização automática. No PowerShell, é `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0` seguido de `Start-Service sshd`.

### Por que o login por chave ainda pede senha no Windows?

Se a sua conta é de administrador, o Windows lê o `C:\ProgramData\ssh\administrators_authorized_keys`, não o arquivo da sua pasta de usuário. Esse arquivo também precisa de permissões limitadas a `Administrators` e `SYSTEM`, definidas com o `icacls`.

### Por que não encontro o serviço sshd?

O recurso OpenSSH Server não está instalado. Confira com `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'`. O servidor precisa aparecer como `Installed`.

### Posso usar o scp para copiar arquivos para o Windows a partir de um Mac?

Pode. `scp file.txt winvm:C:/Users/<user>/` copia um arquivo assim que o SSH funcionar. Use barras normais (/) no caminho do Windows.

### Devo expor o SSH do Windows para a internet?

Não. Deixe só em uma rede host-only ou compartilhada da VM. Nunca redirecione a porta 22 para uma VM de teste descartável.

## Próximos passos

Com o SSH funcionando, você pode reiniciar e depurar o servidor MCP pelo Mac. A configuração do servidor está em [Como configurar um servidor MCP do Windows em um Mac](/blogs/windows-mcp-server-for-mac-utm-vm), e o fluxo de testes, no [guia de automação de testes com o UTM](/blogs/utm-mcp-server-windows-test-automation). Se o seu convidado for Linux, veja [SSH em uma VM Linux](/blogs/ssh-into-linux-vm-from-mac) e [RDP de um Mac para Linux](/blogs/rdp-from-mac-to-linux).
