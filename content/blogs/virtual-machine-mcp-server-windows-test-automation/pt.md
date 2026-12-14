---
title: Como configurar um servidor MCP de máquina virtual para automatizar testes no Windows
seoTitle: Testes no Windows com um servidor MCP de máquina virtual
description: Um jeito independente de hypervisor para um agente testar apps Windows: arquitetura, casos de teste, imagem golden, o que roda onde e os limites da GUI.
category: Automação de testes com VM
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: servidor mcp de máquina virtual
keywords: [servidor mcp de máquina virtual, automação de testes windows vm, teste de gui com agente de ia, imagem golden, parallels vs utm vs vmware fusion, hyper-v mcp]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP, então um teste que falhou vira um clipe curto para anexar ao relatório do bug.
rankizzBlurb: O Rankizz acompanha se seus guias publicados ranqueiam e são citados pela busca com IA, pelo app web, pela API REST e pelo servidor MCP.
---

Este guia é sobre desenhar a estrutura de testes, não sobre instalar uma ferramenta específica. No fim você terá um layout que funciona em qualquer hypervisor: o agente roda em um host, fala MCP via HTTP com um servidor dentro de uma VM Windows, restaura uma imagem em bom estado antes de cada execução e gera um relatório de passou/falhou com screenshots como evidência. A única instalação que eu realmente rodei foi o Windows-MCP no UTM, em um Mac. Para ela, veja [o guia de instalação](/blogs/windows-mcp-server-for-mac-utm-vm). Os controles específicos do UTM estão no [post do UTM](/blogs/utm-mcp-server-windows-test-automation). Aqui eu fico num nível que vale também para Parallels, VMware Fusion, Hyper-V ou uma VM na nuvem.

![Diagrama: o host do agente, um Mac ou runner de CI, guarda o agente e as credenciais do modelo, os prompts de teste com os resultados esperados, os relatórios e o controle do hypervisor. Ele fala MCP por HTTP com o servidor Windows-MCP na VM Windows, que controla o app em teste e seus arquivos de entrada e devolve screenshots. Antes de cada execução, o host restaura a imagem mestre: login automático, servidor no login, atualizações pausadas e nenhum segredo.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## Resposta rápida

1. Escolha um hypervisor com CLI para iniciar, parar e fazer snapshot, e com uma rede que o host alcance.
2. Monte uma única imagem golden do Windows: sistema, app a ser testado, servidor MCP iniciando no login, um usuário descartável e o snapshot tirado.
3. Rode o agente no host, não na VM. Ele se conecta a `http://<vm-ip>:<port>/mcp`.
4. A cada execução: restaure a imagem golden, dê o boot, espere o servidor responder, rode um prompt determinístico, salve o relatório e os screenshots e desligue.
5. Trate uma falha como um resultado que precisa de olhar humano, não como veredito. Rode de novo uma vez antes de acreditar.

## A arquitetura

O host do agente chama o MCP via HTTP com streaming, e o servidor dentro da VM faz os cliques.

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

Por que o agente fica no host: é lá que estão suas credenciais, seu repositório e seu acesso ao modelo. A VM não deve ter nada disso. A VM tem o app e um desktop. O agente nunca precisa fazer login na VM, a não ser pelas ferramentas MCP.

Eu rodei exatamente isso com um MacBook como host, UTM e um convidado Windows 11 ARM na rede compartilhada do UTM (um endereço `192.168.x.x`). O servidor era o `windows-mcp 0.8.9` na porta 8000, e um GET em `/mcp` devolveu `400 Bad Request: Missing session ID`, que foi como eu soube que o caminho do host até a VM funcionava. Tudo o que digo abaixo sobre outros hypervisors vem de conhecimento geral e da documentação dos fabricantes, não dos meus testes.

## Escolha um hypervisor

Escolha pelo que você precisa automatizar e pelo lugar onde o host roda, não pela marca.

| Opção | Boa para | Atenção |
|---|---|---|
| UTM (Mac) | Grátis, Windows 11 ARM no Apple Silicon, `utmctl` para scripts | O Windows x86 é emulado e lento. Eu usei UTM. |
| Parallels Desktop (Mac) | Polido, bom suporte a Windows, tem ferramenta de linha de comando | Pago. Não usei para isso. |
| VMware Fusion (Mac) | Fluxo de VM conhecido, ferramentas de linha de comando | Licenciamento. Não usei para isso. |
| Hyper-V (host Windows) | Host Windows ou runner de CI, checkpoints | Exige um host Windows. Não testei. |
| VM Windows na nuvem | Repetível, sem recursos locais, roda no CI | Custa dinheiro enquanto roda, e a rede precisa ser bem trancada. Não testei. |

Seja qual for a escolha, confira quatro coisas na documentação antes de se comprometer: dá para iniciar e parar por script, dá para fazer snapshot e restaurar por script, o host alcança uma porta do convidado e ele roda a arquitetura de Windows que meu app precisa. Se alguma resposta for "só pela interface gráfica", a estrutura não vai rodar sem supervisão.

## Projete a imagem golden

Uma imagem golden é um snapshot dentro do qual você nunca testa. Toda execução parte de uma cópia dela, então monte com cuidado e mantenha enxuta.

- Um Windows limpo com o app a ser testado instalado, mas nunca aberto, a menos que o teste seja justamente sobre a primeira abertura.
- O servidor MCP do Windows configurado para iniciar no login. Na minha VM fiz isso com `windows-mcp install`, que cria uma tarefa agendada chamada `windows-mcp-server`.
- Login automático com um usuário local descartável; senão, a tarefa de login nunca dispara depois de um boot a frio.
- Atualizações pausadas, para o Windows não começar a atualizar no meio de um teste.
- Sem contas pessoais, sem logins no navegador, sem segredos.

Depois tire o snapshot ou exporte a imagem e coloque a data no nome. Quando o app ou a versão do servidor mudar, monte uma imagem nova em vez de remendar a antiga.

## O que roda na VM e o que roda no host

Coloque na VM só o que precisa enxergar o desktop do Windows.

| Na VM | No host |
|---|---|
| O app a ser testado | O agente e as credenciais do modelo |
| O servidor MCP | Os prompts de teste e os resultados esperados |
| Arquivos de entrada que o app abre | O relatório, os screenshots e os logs |
| Mais nada | O controle do hypervisor (iniciar, parar, restaurar) |

O servidor também consegue rodar PowerShell e editar o registro na VM. O Windows-MCP lista ferramentas como `PowerShell`, `FileSystem` e `Registry`. Para testes de interface você raramente precisa delas, e o upstream documenta o `--exclude-tools` para desligar ferramentas. Não rodei essa flag, então teste antes de confiar. Menos ferramentas também significam menos jeitos de o agente se perder.

## Escreva casos de teste que um agente consiga rodar

Um bom teste para agente é um roteiro com verificações, não um objetivo. Objetivos vagos geram execuções diferentes a cada vez.

- Dê passos numerados. "Clique em Salvar" é melhor que "salve o arquivo".
- Diga o resultado esperado de cada passo em termos que a tela possa confirmar: o texto da barra de título, uma mensagem, um nome de arquivo.
- Peça um screenshot depois de cada passo importante e do estado final.
- Diga o que ele não pode fazer: nada de PowerShell, nada de instalar software, nada de clicar fora do app.
- Exija um resultado estruturado: uma tabela com passo, esperado, obtido e PASS ou FAIL.
- Mande parar na primeira falha e reportar o texto do erro.

Os screenshots são a evidência. Um PASS do agente sem screenshot é só uma afirmação. Um PASS com o screenshot da mensagem de sucesso é algo que uma pessoa confere em cinco segundos.

## O loop de execução

O loop é o mesmo em qualquer hypervisor. Só as três linhas do hypervisor mudam.

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

A checagem do `400` é o portão de prontidão. Foi o que meu servidor devolveu para um GET simples quando estava saudável. Se a sua versão do servidor responder diferente, use o que o seu build devolver. As linhas do hypervisor ficam por sua conta. Parallels, VMware Fusion e Hyper-V trazem cada um uma ferramenta de linha de comando ou cmdlets para snapshots, mas eu não rodei nenhum, então leia a documentação para os comandos exatos. Para o UTM, a documentação lista `utmctl snapshot restore`, que explico no [post do UTM](/blogs/utm-mcp-server-windows-test-automation).

## Limites e instabilidade

Um agente dirigindo uma GUI é mais lento e menos certeiro que um teste unitário, então conte com isso.

- Ele pode ler a tela errado ou clicar na coisa errada, então rode duas vezes as verificações importantes antes de confiar numa falha.
- Um diálogo modal, um toast ou um aviso de atualização pode descarrilar uma execução. A imagem golden deve suprimir os que der.
- A resolução e a escala da tela mudam o que o agente vê. Mantenha o display da VM fixo.
- O tempo varia. Use esperas por estado ("espere até o diálogo Salvar aparecer") em vez de sleeps fixos. O Windows-MCP lista as ferramentas `Wait` e `WaitFor`.
- Ele não vai achar um bug que ninguém mandou procurar. Isso não é QA exploratório.
- Custo e tempo crescem a cada screenshot, então mantenha cada caso curto.

Não medi o quanto isso é instável em nenhum app e não vou inventar número. Meça o seu: rode o mesmo caso dez vezes e conte.

## Solução de problemas

| O que você vê | Causa | Solução |
|---|---|---|
| O loop de prontidão nunca vê `400` | A VM ainda está dando boot, a tarefa do servidor não iniciou ou a porta está bloqueada | Confira a tarefa `windows-mcp-server`, a regra do firewall e o login automático. |
| `Microsoft Visual C++ 14.0 or greater is required` ao compilar o `pyyaml` | Windows ARM64 sem pacote pré-compilado | Use `uvx --python 3.12 --no-build-package cryptography ...`. |
| O mesmo teste passa e depois falha | Timing instável da interface ou um popup | Use passos de espera por estado, rode de novo uma vez e corrija a imagem. |
| O agente edita arquivos que não devia | Ferramentas amplas demais | Exclua `PowerShell` e `Registry` e restaure a imagem golden. |
| A execução deixa o app em estado ruim | Você pulou a restauração | Restaure sempre antes de rodar, não só depois. |

## Segurança

A porta do MCP é um controle remoto da VM inteira. Eu iniciei meu servidor com `--allow-insecure-remote`, que significa sem autenticação, então o isolamento da rede é a única proteção. Em CI ou na nuvem, não exponha essa porta para a internet. Coloque a VM numa rede privada que só o host do agente alcance, use um usuário descartável, restaure a imagem golden depois de cada execução e deixe segredos de fora. O upstream documenta `--auth-key`, uma lista de IPs permitidos e opções de TLS, que eu não rodei. Para qualquer coisa compartilhada, leia o README do Windows-MCP e teste antes de confiar. Para parar o servidor, pare a tarefa agendada ou rode `windows-mcp uninstall`.

## Teste com um agente

Salve isto como `tests/save-file.md` e adapte o nome do app. Ele foi escrito para uma imagem golden recém-restaurada.

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

Quando um caso falha, a evidência pode ser uma gravação. O [Subclip](subclip:inline-failing-step-clip) é um editor de vídeo com IA que conecta servidores MCP, então você pode cortar uma execução gravada até o passo que falhou.

## Perguntas frequentes

### O que é um servidor MCP de máquina virtual?

É um servidor MCP rodando dentro de uma VM, para que um agente fora dela controle o desktop do sistema convidado por meio de ferramentas. A VM contém o app, e o agente fica no host.

### Qual hypervisor é o melhor para isso?

O que deixa você iniciar, parar e restaurar por script e alcançar uma porta do convidado. Eu usei o UTM em um Mac. Parallels, VMware Fusion, Hyper-V e VMs na nuvem se encaixam no mesmo desenho, mas não testei para isso.

### O agente deve rodar dentro da VM?

Não. Mantenha o agente no host para as credenciais ficarem fora da VM, e conecte-o ao servidor MCP da VM via HTTP.

### Dá para rodar isso no CI?

O desenho permite: restaurar imagem, dar boot, esperar, rodar, reportar. Eu só rodei à mão em um Mac. Um runner de CI precisa de uma VM que ele consiga controlar e de uma rede privada até ela.

### Quão confiáveis são os testes de GUI com agente?

Menos que testes com script. Trate uma falha como algo a confirmar, rode de novo os casos importantes e guarde a evidência. Não tenho números, então meça no seu próprio app.

## Próximos passos

Monte a estrutura uma vez em um único hypervisor. A instalação no Windows está em [Como configurar um servidor MCP do Windows em um Mac](/blogs/windows-mcp-server-for-mac-utm-vm), e os detalhes do UTM estão no [post do UTM](/blogs/utm-mcp-server-windows-test-automation). Se seu app também sai em outras plataformas, o mesmo desenho vale para [VMs Linux](/blogs/virtual-machine-mcp-server-linux-test-automation) e [VMs macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).
