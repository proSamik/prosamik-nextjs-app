---
title: Como usar um servidor MCP com UTM para automatizar testes de apps Windows
seoTitle: Servidor MCP com UTM para automatizar testes no Windows
description: Use o UTM como bancada de testes para um servidor MCP do Windows com agentes: escolha a rede, ache o IP, restaure com snapshots e controle o UTM pelo Mac.
category: Automação de testes com VM
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: servidor mcp utm
keywords: [servidor mcp utm, automação de testes windows utm, utmctl, snapshots utm, rede compartilhada utm, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, útil quando você quer um clipe curto de uma execução de teste no UTM em vez de um monte de prints.
rankizzBlurb: O Rankizz acompanha se os seus guias publicados ranqueiam e são citados pela busca com IA, pelo app web, pela API REST e pelo servidor MCP.
---

Este guia mostra como transformar uma VM Windows no UTM em uma bancada de testes repetível para um agente: escolher o modo de rede certo, achar o IP do convidado sem erro, voltar a VM para um estado limpo antes de cada execução e controlar o próprio UTM pela linha de comando do Mac. Ele parte do princípio de que o servidor MCP do Windows já roda na VM. Se não roda, comece pelo [passo a passo de instalação](/blogs/windows-mcp-server-for-mac-utm-vm). Tudo aqui é sobre o UTM, não sobre o servidor.

Eu mesmo testei o convidado Windows 11 ARM, a Shared Network e a parte do servidor MCP. As partes de `utmctl` e AppleScript vêm da documentação do UTM e eu não rodei esses comandos exatamente como estão. Aviso onde isso importa.

![Diagrama: antes de cada teste no Windows roda um ciclo de seis passos. O utmctl para a VM, restaura o snapshot clean-with-mcp e liga de novo. Depois você descobre o IP do convidado com utmctl ip-address ou arp -a, consulta a porta 8000 com curl até voltar 400 e deixa o agente rodar o prompt de teste. O snapshot é feito uma vez, com o Windows logado, o servidor MCP rodando e o app intocado.](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## Resposta rápida

1. Use Shared Network, a menos que tenha um motivo para não usar. O Mac alcança o convidado em um endereço como `192.168.x.x`.
2. Tire um snapshot da VM limpa, com a sessão iniciada e o servidor MCP do Windows já rodando.
3. Antes de cada execução de teste, restaure esse snapshot, inicie a VM, descubra o IP e confira se `curl http://<ip>:8000/mcp` retorna `400 Bad Request: Missing session ID`.
4. Aponte o agente para `http://<ip>:8000/mcp` e rode o prompt de teste.
5. Use Windows 11 ARM em Apple Silicon. Windows x86 emulado é muito mais lento.
6. Faça o UTM abrir com o login do Mac e deixe o Windows entrar sozinho, assim a VM fica pronta sem você mexer em nada.

## Em que ambiente testei

| Item | Valor |
|---|---|
| Host | MacBook (macOS), Apple Silicon |
| Hipervisor | UTM, Shared Network |
| Convidado | Windows 11 ARM64, Shared Network (um endereço `192.168.x.x`) |
| Servidor MCP | windows-mcp 0.8.9, streamable HTTP na porta 8000 |

## Escolha um modo de rede do UTM

Shared Network é o padrão certo, porque dá ao Mac e ao convidado uma rota direta um para o outro. A documentação do UTM descreve quatro modos:

| Modo | O que faz | Use quando |
|---|---|---|
| Shared Network | O host roteia o tráfego; convidado e host se alcançam sem configurar nada. O UTM recomenda para VMs novas. | Agente no Mac, servidor na VM. Foi o que usei. |
| Host Only | Igual ao Shared, mas o convidado não acessa a internet. | Você quer o isolamento mais rígido e o app não precisa de internet. |
| Bridged | Bridge de camada 2 com uma interface à sua escolha, então o convidado ganha um endereço na sua LAN. | Você quer que outras máquinas alcancem a VM. A documentação avisa que o Wi-Fi exige trabalho extra. |
| Emulated VLAN | Rede privada em espaço de usuário por VM; o tráfego parece vir do processo do UTM. | Você não precisa de acesso de entrada vindo do Mac. Aqui não serve. |

Para um servidor MCP sem autenticação, Shared ou Host Only mantêm a porta fora da sua LAN. O Bridged a coloca na LAN. O Host Only tem um porém: o Windows não consegue baixar o app nem as atualizações, e a documentação diz que o Host Only não tem DHCP em uma rede de host separada, então talvez você precise definir o IP na mão. Não testei o Host Only.

## Ache o IP do convidado sem abrir a janela da VM

O IP pode mudar entre boots, então descubra a cada execução. Dentro do Windows, o `ipconfig` mostra. No Mac, o `utmctl ip-address` lista os endereços de uma VM, segundo a documentação do UTM:

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

Não rodei esses comandos. A documentação diz que o `exec` precisa do guest agent, e o guia do Windows diz que as SPICE guest tools trazem os drivers de rede, então instale as guest tools primeiro. Se o `ip-address` não retornar nada no seu caso, use `arp -a` no Mac e procure uma entrada `192.168.x.x`, ou dê à VM um endereço fixo.

Depois confirme que o servidor está de pé antes de o agente começar. Isso é uma barreira, não um luxo, já que um teste que não alcança o servidor não diz nada sobre o app:

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

No meu setup, um GET simples retornou `400`. Um `400` aqui significa que o servidor está acessível. Qualquer outra coisa, ou um timeout, significa que é hora de parar e consertar a bancada.

## Reinicie o estado de teste com snapshots

O snapshot faz cada execução partir do mesmo Windows. Tire um uma vez, com o Windows logado, o servidor MCP rodando e o seu app instalado mas intocado. O UTM tira snapshot pelo menu da VM. A documentação também lista um comando `snapshot` no `utmctl` com `create`, `list`, `restore`, `overwrite`, `rename`, `delete` e `scan`, e dá estes exemplos para uma VM chamada "Ubuntu":

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

Troque pelo nome da sua VM. Não rodei isso no Windows, e os subcomandos de snapshot dependem da sua versão do UTM, então rode `utmctl help snapshot` antes. A documentação avisa que o `delete` não pede confirmação.

Um loop por execução fica assim:

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

Restaurar um snapshot tirado com a VM ligada pode trazer o estado de execução de volta, e aí o servidor já está de pé. Se a sua VM retoma ou faz boot a frio depende de como você tirou o snapshot, então teste uma vez. Como a tarefa agendada do guia de instalação começa no login, o boot a frio só funciona se o Windows entrar sozinho.

## Controle o UTM pelo host

O `utmctl` é um wrapper de linha de comando sobre a interface AppleScript do UTM, segundo a documentação. Os comandos que li lá são `list`, `status`, `start` (com `--disposable` para descartar as mudanças), `suspend`, `stop`, `ip-address`, `exec` e `snapshot`. As VMs são identificadas por nome ou UUID. A documentação também diz que nem todo recurso está disponível por automação.

Vale conhecer o `start --disposable`. Ele roda a VM sem salvar mudanças, outro jeito de ter um estado limpo. Não testei com Windows.

## Escolha ARM64 ou x86 no Apple Silicon

Use a imagem do Windows 11 ARM64. O guia de Windows do UTM diz que arm64 é para Apple Silicon e amd64 para Intel. Emular x86 no Apple Silicon funciona, mas o guia observa que o padrão é um núcleo só, porque vários núcleos emulados rodam em um núcleo real, e forçar mais pode causar travamentos estranhos. Tudo neste post, e a instalação do servidor, foi feito em ARM64.

O limite é o seu app. Um build ARM64 nativo roda melhor. O Windows 11 ARM consegue rodar muitos apps x86 com a emulação própria, mas não testei quais, então teste o seu app cedo. Se ele precisa de um driver só x86, uma VM ARM não serve como bancada.

## Deixe a VM pronta para testes no login

Duas coisas precisam subir sozinhas: a VM e o servidor dentro dela.

- Dentro do Windows, a tarefa agendada `windows-mcp-server` do guia de instalação inicia o servidor no login. Isso exige que o Windows entre sozinho. Não configurei o login automático. É uma configuração do Windows e guarda credenciais, então use uma conta descartável.
- No Mac, adicione o UTM aos Itens de Login e inicie a VM com `utmctl start "Windows 11"` a partir de um launch agent ou de um script de login. Não montei isso. É simples com os comandos acima, mas teste.

Não use isso em um notebook que você leva de um lado para o outro, já que a VM consome memória o dia todo.

## Solução de problemas

| O que você vê | Causa | Solução |
|---|---|---|
| `curl` para o IP do convidado trava depois do restore | O convidado ainda está subindo, ou a tarefa do servidor não começou | Faça polling com o loop `until` e um timeout. |
| `curl` trava e a VM está ligada | Porta 8000 bloqueada | Adicione a regra de firewall de entrada do guia de instalação. |
| O IP do convidado é outro hoje | A concessão DHCP mudou | Descubra a cada execução (`ipconfig`, `utmctl ip-address`). |
| `utmctl ip-address` ou `exec` não retorna nada | Falta o guest agent ou as ferramentas SPICE | Instale as SPICE guest tools no Windows. |
| `Microsoft Visual C++ 14.0 or greater is required` na primeira execução do servidor | Não há pacote ARM64 pré-compilado | Use `--python 3.12 --no-build-package cryptography`, veja o guia de instalação. |
| Outros dispositivos da LAN alcançam a porta 8000 | Modo Bridged | Troque para Shared ou Host Only. |

## Segurança

A Shared Network deixa a porta MCP sem autenticação acessível só pelo seu Mac e pelo convidado. Esse é o principal motivo para usá-la. O modo Bridged expõe a porta a toda a sua LAN, e o servidor iniciado com `--allow-insecure-remote` não tem autenticação. Sempre restaure um snapshot depois de uma execução que instalou ou mudou alguma coisa. Use um usuário Windows descartável e deixe segredos fora da VM. Nunca faça port-forward da porta 8000. Para parar, use `Stop-ScheduledTask -TaskName "windows-mcp-server"` dentro do Windows, ou `utmctl stop` no Mac.

## Teste com um agente

Rode depois do loop de reset, com o servidor conectado como `windows-vm`:

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

Para uma falha que você quer mostrar a alguém, uma gravação de tela curta vale mais que dez prints. O [Subclip](subclip:inline-test-recording) conecta servidores MCP dentro do editor de vídeo com IA, e isso deixa rápido cortar a gravação no passo que falhou.

## Perguntas frequentes

### O UTM tem um servidor MCP?

Não que eu tenha encontrado. Neste setup, o servidor MCP roda dentro do Windows, e o UTM é o host da VM que você controla com `utmctl` ou AppleScript. "Servidor MCP do UTM" aqui quer dizer um servidor MCP do Windows rodando em uma VM do UTM.

### Qual modo de rede do UTM devo usar para MCP?

Shared Network. O Mac e o convidado se alcançam sem configurar nada, e a porta fica fora da sua LAN. Use Bridged só se outras máquinas precisarem alcançar a VM.

### Posso resetar a VM entre as execuções de teste?

Sim, com um snapshot. Tire um quando a VM estiver limpa e o servidor rodando, e restaure antes de cada execução. A documentação do UTM lista o `utmctl snapshot restore`, embora eu não tenha rodado no Windows.

### Windows 11 ARM ou x86 é melhor no Apple Silicon?

ARM64. O próprio guia do UTM diz que arm64 é para Apple Silicon, e a emulação x86 usa um núcleo só por padrão. Minha instalação e meus testes usaram ARM64.

### O UTM consegue iniciar a VM automaticamente?

Não configurei isso. A documentação mostra o `utmctl start`, então um script de login ou um launch agent rodando esse comando é o caminho provável. O Windows também precisa de login automático para a tarefa de login do servidor rodar.

## Sobre esta série

Eu desenvolvo em um Mac, mas os apps que publico também precisam funcionar no Windows e no Linux. Testar na mão significava ligar uma VM, clicar de novo no mesmo fluxo e torcer para lembrar de cada passo. Um servidor MCP dentro de uma máquina virtual do UTM dá a um agente de IA no Mac uma tela, um mouse e um teclado, então o agente consegue abrir o app, seguir um roteiro de teste e contar o que viu. Esta série mostra como montei isso, com os comandos exatos e os erros que encontrei.

Comecei pelo Windows porque era a lacuna nos meus próprios testes, e funciona de ponta a ponta: uma VM com Windows 11 no meu Mac inicia o servidor MCP no login, e o Mac chega até ele pela rede local. Não foi um comando só. O Python padrão tentou compilar pacotes a partir do código-fonte no Windows ARM, e depois um segundo pacote falhou por falta do linker de C++. Fixar o Python 3.12 resolveu, depois de cerca de uma hora de builds com falha. Quando o OpenSSH Server não terminava de instalar, culpei o comando; eu deveria ter conferido antes se o Windows conseguia acessar o Windows Update.

Duas lições moldaram estes guias. Iniciar o servidor como tarefa agendada no login é o que transforma uma demo em algo em que você pode confiar. E um agente que controla um desktop é tão poderoso quanto parece: o servidor não tem autenticação, então mantenha a VM na Shared Network, tire um snapshot antes de cada execução, use uma conta descartável e nunca faça port-forward da porta. Os guias de Linux e macOS foram pesquisados na documentação oficial, e eu ainda não rodei essas configurações.

Leia a série nesta ordem:

1. Windows: este guia, depois da [instalação do servidor MCP do Windows](/blogs/windows-mcp-server-for-mac-utm-vm).
2. Linux: [Linux no UTM](/blogs/utm-mcp-server-linux-test-automation), junto com a [configuração do servidor MCP do Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
3. macOS: [macOS no UTM](/blogs/utm-mcp-server-macos-test-automation), junto com a [configuração do servidor MCP do macOS](/blogs/macos-mcp-server-computer-use).

## Próximos passos

Se você usa mais de um hipervisor, ou quer isso em CI, leia [Como montar um servidor MCP em máquina virtual para automatizar testes no Windows](/blogs/virtual-machine-mcp-server-windows-test-automation). As versões desta bancada para Linux e macOS são [Linux no UTM](/blogs/utm-mcp-server-linux-test-automation) e [macOS no UTM](/blogs/utm-mcp-server-macos-test-automation). A instalação do Windows está no [guia principal](/blogs/windows-mcp-server-for-mac-utm-vm).
