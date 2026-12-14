---
title: Como configurar um servidor Windows MCP no Mac (VM Windows 11 no UTM)
seoTitle: Servidor Windows MCP no Mac com uma VM no UTM
description: Transforme uma VM Windows 11 ARM no UTM em um servidor Windows MCP que o agente do seu Mac controla por HTTP. Comandos exatos, erros e correções.
category: Servidores MCP
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp
keywords: [windows mcp, servidor windows mcp, servidor mcp para windows, vm windows no utm, windows-mcp no mac, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, então você transforma a gravação de um teste do agente na VM Windows em um clipe curto do passo que falhou.
rankizzBlurb: O Rankizz acompanha se os guias que você publica ranqueiam e são citados pelas buscas com IA, pelo app web, pela API REST e pelo servidor MCP.
---

No fim deste guia, um agente no seu Mac (eu uso o Claude Code) vai conseguir tirar screenshots de uma VM Windows 11 rodando no UTM, clicar, digitar e abrir apps nela, e o servidor vai subir sozinho toda vez que o Windows iniciar sua sessão. Você precisa de um Mac, do UTM com o Windows 11 já instalado e de uns vinte minutos. O caminho abaixo é o que eu segui, incluindo os dois erros de build que me tomaram quase todo o tempo.

Um servidor Windows MCP é um programa que roda dentro do Windows e expõe ações da área de trabalho como ferramentas MCP. O agente nunca mexe no Windows diretamente. Ele chama ferramentas como `Screenshot`, `Click` e `Type` pela rede, e o servidor executa. O servidor que usei é o [Windows-MCP](https://github.com/CursorTouch/Windows-MCP), um projeto de código aberto.

![Diagrama: no Mac, a entrada windows-vm do Claude Code envia HTTP para a porta 8000 /mcp. Dentro da VM Windows 11 ARM no UTM, a requisição passa pela regra do Firewall do Windows para TCP 8000 e chega ao windows-mcp serve, que controla a área de trabalho do Windows. A tarefa agendada windows-mcp-server inicia o servidor no login. Um curl que retorna 400 Missing session ID prova que o Mac alcança o servidor.](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## Resposta rápida

Na VM Windows, nesta ordem:

1. Coloque a rede do UTM em Shared Network e inicie o Windows.
2. Instale o uv: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"` e abra um novo PowerShell.
3. Rode o servidor: `uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. Libere a porta 8000 no firewall (PowerShell como administrador).
5. Descubra o IP da VM com `ipconfig` e rode `curl -v http://<ip>:8000/mcp` no Mac. Se vier `400 Bad Request: Missing session ID`, está funcionando.
6. Adicione `http://<ip>:8000/mcp` ao agente do seu Mac como servidor MCP HTTP.
7. Rode `windows-mcp install` para ele iniciar no login.

Leia a seção de segurança antes do passo 3. Esse servidor não tem autenticação.

## Onde eu testei

| Item | Valor |
|---|---|
| Host | MacBook, macOS |
| Hypervisor | UTM, rede em Shared Network |
| Convidado | Windows 11 ARM64 |
| IP do convidado | Um endereço na faixa `192.168.x.x` (descubra o seu com `ipconfig`) |
| uv | 0.13.9, instalado com o instalador oficial do PowerShell |
| windows-mcp | 0.8.9 (depende do fastmcp) |
| Agente no Mac | Claude Code, servidor chamado `windows-vm` |

O projeto diz que o Windows-MCP exige Python 3.14 ou mais novo. Eu rodei com Python 3.12 pelo uv e funcionou, então trate isso como um padrão, não como um piso rígido no ARM64. No Windows x86, o resultado pode ser outro.

## Passo 1: coloque o UTM em Shared Network

Shared Network é o modo certo. Segundo a documentação do UTM, o host roteia o tráfego e o convidado compartilha a rede com o Mac, então um enxerga o outro sem configuração extra. Abra as configurações da VM no UTM, vá em Network, escolha Shared Network e inicie o Windows. A minha já estava assim, não mudei nada. Os outros modos e quando usar cada um estão no [post de automação de testes com UTM](/blogs/utm-mcp-server-windows-test-automation).

## Passo 2: instale o uv no Windows

A minha VM não tinha o `pip`, então `pip install uv` falhou com `The term 'pip' is not recognized`. Você não precisa dele. Rode o instalador oficial no PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Esta foi a saída:

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

Depois abra uma nova janela do PowerShell. Se não puder, coloque o uv no PATH da janela atual:

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## Passo 3: inicie o servidor (e contorne os erros de build no ARM64)

O comando simples do README, `uvx windows-mcp serve`, não funcionou na minha VM. O uv escolheu o Python 3.15, não achou pacote pré-compilado de `pyyaml` para Windows ARM64 e tentou compilar:

```text
Microsoft Visual C++ 14.0 or greater is required
```

Fixar o Python 3.12 resolveu o `pyyaml`, mas aí o `cryptography` 50.0.2 falhou. Ele precisa de Rust e do linker do MSVC, que uma instalação limpa do Windows não tem (faltava o `link.exe`). Tentei instalar o Visual Studio Build Tools pelo winget. Só veio o launcher, sem a carga de trabalho de C++, então o linker continuou faltando. Parei por aí. O que funcionou foi mandar o uv não compilar o `cryptography` e usar um pacote pré-compilado:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

Deixe essa janela aberta. `--host 0.0.0.0` faz o servidor escutar em todas as interfaces, que é o que o Mac precisa. `--allow-insecure-remote` é a opção que a minha versão exigia para escutar em um endereço não local sem autenticação. Ela não está no README oficial, que documenta o `--auth-key`. Veja a seção de segurança.

## Passo 4: abra a porta 8000 no Firewall do Windows

Se o Mac não conseguir conectar, libere a porta. Em um PowerShell como administrador:

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## Passo 5: teste a partir do Mac

Pegue o IP do convidado com `ipconfig` no Windows (a linha IPv4). No Shared Network do UTM, o meu ficou na faixa `192.168.x.x`. Depois, no Mac:

```bash
curl -v http://<vm-ip>:8000/mcp
```

Saída esperada (resumida):

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

Esse erro é boa notícia. Um GET simples não é uma requisição MCP válida, então o servidor recusa, o que prova que o Mac chegou até ele. Se o `curl` ficar travado, o servidor não está rodando ou o firewall está bloqueando. Veja a seção de solução de problemas.

## Passo 6: conecte o agente do seu Mac

Adicione a VM como servidor MCP HTTP. No Claude Code, conforme a documentação dele:

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

Ou no `.mcp.json`:

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

Outros clientes usam outra chave para o transporte, mas o que importa é a URL. Rode `/mcp` no Claude Code para ver se o servidor está conectado.

### Quais ferramentas o agente recebe

O README do projeto lista 21 ferramentas, entre elas `Click`, `Type`, `Scroll`, `Shortcut`, `Screenshot`, `Snapshot`, `App`, `PowerShell`, `FileSystem`, `Clipboard`, `Process` e `Registry`. O `Snapshot` devolve uma descrição da interface em que o agente pode agir. `PowerShell` e `Registry` são as perigosas. O README diz que dá para restringir a lista com `--exclude-tools`. Eu mesmo não testei essa opção.

## Passo 7: inicie no login

Eu não queria uma janela do PowerShell aberta para sempre. O Windows-MCP tem um comando `install` que cria uma tarefa agendada por usuário chamada `windows-mcp-server`. Rodei:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

Na primeira tentativa incluí `--allow-insecure-remote`, e o `install` recusou a opção, então não use. Funcionou sem ela e o teste com curl devolveu o mesmo 400. Foram criados:

- a tarefa agendada `windows-mcp-server`
- um script de inicialização em `C:\Users\<user>\.windows-mcp\start-server.cmd`
- os logs `server.log` e `server.error.log` na mesma pasta

Para conferir e gerenciar:

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

Para remover, rode o mesmo `uvx ... windows-mcp uninstall`. Uma tarefa que inicia no login só roda depois que alguém entra, então, em uma VM de teste sem ninguém por perto, o Windows também precisa entrar sozinho na conta. Isso eu não configurei.

## Solução de problemas

| O que você vê | Causa | Correção |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Python e pip não estão instalados | Esqueça o pip. Use o instalador do uv no PowerShell. |
| `uv` não encontrado logo após instalar | O instalador mudou o PATH, mas o shell aberto não recarregou | Abra um novo PowerShell ou defina `$env:Path` como mostrado acima. |
| `Microsoft Visual C++ 14.0 or greater is required` ao compilar o `pyyaml` | O uv escolheu o Python 3.15, sem pacote ARM64 pré-compilado | Adicione `--python 3.12`. |
| Build do `cryptography` 50.0.2 falha, maturin, `link.exe` ausente | Sem toolchain de Rust nem de MSVC no Windows | Adicione `--no-build-package cryptography`. |
| `curl` do Mac fica travado | Servidor parado ou porta 8000 bloqueada | Olhe a janela do servidor e depois adicione a regra de firewall. |
| `400 Bad Request: Missing session ID` | Não é erro. Um GET simples não é uma chamada MCP válida | Conecte com um cliente MCP. |
| `install` recusa `--allow-insecure-remote` | Na minha versão, a opção só vale para o `serve` | Tire a opção do comando `install`. |

## Segurança

`--allow-insecure-remote` significa que qualquer pessoa que alcance a porta 8000 controla a VM sem senha. Isso inclui clicar, digitar, ler a tela e, se a ferramenta estiver ativa, rodar PowerShell. Trate como se você tivesse deixado uma área de trabalho remota aberta.

O que eu faço e recomendo:

- Mantenha a VM no Shared Network do UTM. Não exponha a porta 8000 por roteador nem por túnel.
- Use um usuário do Windows descartável, sem contas pessoais, sessões de navegador ou segredos.
- Tire um snapshot do UTM antes de qualquer execução do agente, para poder voltar atrás.
- O projeto documenta `--auth-key` (um token bearer), `--ip-allowlist`, `--tools` e `--exclude-tools`. Isso vem do README. Eu não testei, então teste antes de confiar. O README não documenta nenhuma opção de autenticação para o `install`.
- Para parar: `Stop-ScheduledTask -TaskName "windows-mcp-server"`, ou rode `windows-mcp uninstall`, e remova a regra de firewall com `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"`.

## Teste com um agente

Cole isto no agente do seu Mac depois de conectar o servidor. Use o nome real do app e um snapshot ao qual você possa voltar.

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

Se uma execução falhar, uma gravação de tela do passo que quebrou poupa muita explicação. O [Subclip](subclip:inline-test-recording) é um editor de vídeo com IA que conecta servidores MCP, então você enxuga esse clipe sem sair do seu fluxo com o agente.

## Perguntas frequentes

### O que é um servidor Windows MCP?

É um programa que roda no Windows e expõe ações da área de trabalho, como screenshots, cliques, digitação e abertura de apps, como ferramentas MCP. Um agente em outra máquina chama essas ferramentas por stdio ou HTTP.

### Dá para rodar no Mac sem VM?

Não. Ele controla a área de trabalho do Windows em que roda, então precisa de Windows. No Apple Silicon isso quer dizer uma VM como o UTM, ou uma máquina Windows separada.

### Preciso instalar o Python?

Eu não precisei. O uv baixou o Python 3.12 sob demanda quando passei `--python 3.12`. Nunca instalei Python nem pip por conta própria.

### Por que o build do servidor falhou na minha VM ARM64?

Algumas dependências, `pyyaml` e `cryptography` no meu caso, não tinham pacote pré-compilado para Windows ARM64 na versão do Python que o uv escolheu, então o uv tentou compilar sem toolchain de C++. Fixe o Python 3.12 e use `--no-build-package cryptography`.

### O `--allow-insecure-remote` é seguro?

Só em uma rede isolada, com uma VM descartável. Ele remove a autenticação. Se precisar de mais que isso, use `--auth-key` e confirme antes que funciona.

## Próximos passos

O UTM oferece modos de rede, snapshots e controle por linha de comando, que fazem diferença quando você roda testes de forma agendada. Isso está em [Como usar um servidor UTM MCP para automatizar testes no Windows](/blogs/utm-mcp-server-windows-test-automation). Para reiniciar o servidor ou ler os logs sem abrir a janela da VM, configure o [SSH na VM Windows](/blogs/ssh-into-windows-vm-from-mac). E o mesmo para outros convidados: [macOS](/blogs/macos-mcp-server-computer-use) e [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
