---
title: Como usar um servidor MCP no UTM para automatizar testes de apps no macOS
seoTitle: UTM MCP server: automação de testes no macOS
description: Rode o macOS no UTM, ative o SSH, instale um servidor MCP de macOS dentro dele, dê as permissões uma vez na mão e comande testes de app pelo agente do seu host.
category: Automação de testes com VM
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: utm mcp server
keywords: [utm macos vm, máquina virtual macos no mac, utm convidado macos, macos mcp em vm, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP e tem app para macOS, útil para transformar a gravação de um teste do agente em um clipe curto do passo que falhou.
rankizzBlurb: O Rankizz ajuda você a acompanhar se um guia técnico ranqueia para buscas como "utm macos vm" e como a busca com IA o cita, por web app, API REST e MCP.
---

Neste guia eu mostro como rodar o macOS dentro do UTM em um Mac com Apple Silicon, instalar um servidor MCP de macOS nesse convidado e deixar um agente do seu host testar um app lá dentro. O agente clica em um macOS descartável, não na sua área de trabalho de verdade.

Ainda não rodei exatamente essa configuração. Os detalhes do UTM, da Apple e do servidor MCP vêm da documentação oficial, conferida em 2026-11-17. O que eu testei foi a versão para Windows (host macOS, UTM, convidado Windows 11 ARM64), e a ligação entre host e convidado segue a mesma ideia. Essa história está em [UTM MCP server para automação de testes no Windows](/blogs/utm-mcp-server-windows-test-automation).

![Diagrama: seis passos transformam um convidado macOS no UTM numa VM pronta para o agente. Crie uma VM com Virtualization para macOS 12+, adicione um usuário descartável com Remote Login e inicie o macos-mcp por SSH em localhost. Conceda Accessibility e Screen Recording uma vez na interface gráfica do convidado, porque pelo SSH não dá. Faça um snapshot ou clone como cópia mestre, abra um túnel para a porta 8000 a partir do host e adicione macos-vm ao Claude Code.](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## Resposta rápida

1. Crie uma VM de macOS no UTM (Virtualization, macOS 12+) e deixe que ele baixe o IPSW mais recente.
2. Termine a configuração, crie um usuário descartável e ative **Login Remoto** (Remote Login) em Ajustes do Sistema > Geral > Compartilhamento.
3. Descubra o IP do convidado (rede compartilhada, normalmente `192.168.x.x`) e entre por SSH a partir do host.
4. Instale o `uv` no convidado e rode `uvx macos-mcp serve`.
5. Na interface gráfica do próprio convidado, dê as permissões de **Acessibilidade** e **Gravação de Tela** ao app que inicia o servidor. Esse passo não dá para pular nem fazer por SSH.
6. Tire um snapshot da VM, registre o servidor no agente do seu host e rode um prompt de teste.

## O que você precisa

| Item | Requisito |
|---|---|
| Host | Mac com Apple Silicon. Segundo a documentação do UTM, convidados macOS exigem um host Apple Silicon com macOS 12 ou superior |
| Hypervisor | UTM, com o backend Apple Virtualization (convidados macOS não são emulados) |
| Convidado | macOS, baixado pelo UTM como IPSW |
| Disco | Reserve dezenas de GB. Uma imagem base de macOS do Tart tem uns 25 GB, uma boa comparação |
| Servidor MCP no convidado | `macos-mcp` (CursorTouch). Exige Python 3.11+ e uv |
| Cliente no host | Claude Code ou Cursor |

Confira os limites antes de se comprometer:

- **Duas VMs ao mesmo tempo.** A licença da Apple permite até duas cópias adicionais do macOS por Mac para desenvolvimento e testes. Um engenheiro de DTS da Apple afirma nos fóruns de desenvolvedores que o framework Virtualization impõe um limite rígido de duas VMs macOS, e que a terceira não inicia. Eu mesmo não conferi o texto atual da licença.
- **Limites do UTM por versão.** Segundo a documentação do UTM sobre convidados macOS: compartilhar a área de transferência exige macOS 15+, resolução de tela dinâmica 14+, salvar estados 14+, e snapshots e modo descartável macOS 27+. Se o seu host for mais antigo, use clones.
- **Não verificado:** GPU passthrough (parta do princípio de que não existe; o convidado usa o gráfico paravirtualizado da Apple) e o comportamento do login do iCloud em convidados. Teste com uma conta local e pule o Apple ID.

## Crie a VM de macOS no UTM

Crie com a opção Virtualization, não com Emulate. No UTM, escolha Create a New Virtual Machine, depois Virtualization e então macOS 12+. Se nenhuma das duas opções aparecer, o UTM avisa que o seu sistema não suporta convidados macOS.

Se você não escolher um IPSW, o UTM baixa automaticamente o macOS compatível mais recente, e a documentação recomenda isso. Dá para usar um IPSW de um site de terceiros, mas o UTM não garante esses arquivos.

Defina memória e CPU, inicie a VM e passe pela configuração do macOS. Você deve chegar a uma área de trabalho. Crie um usuário descartável (por exemplo `testuser`) e pule o Apple ID.

## Ative o Login Remoto e descubra o IP

O Login Remoto (Remote Login) é o servidor SSH do macOS. Ative no convidado e depois entre por SSH a partir do host para rodar comandos sem precisar clicar.

No convidado: Ajustes do Sistema > Geral > Compartilhamento > Login Remoto, ative e permita o seu usuário de teste.

Descubra o endereço no terminal do convidado:

```bash
ipconfig getifaddr en0
```

Na rede compartilhada que o UTM usa, os convidados costumam cair em `192.168.x.x`. Depois, a partir do host:

```bash
ssh testuser@<vm-ip>
```

Você deve ver um prompt de shell depois de aceitar a chave do host. Copie a sua chave para o agente não precisar de senha:

```bash
ssh-copy-id testuser@<vm-ip>
```

Para comparar, os equivalentes de Windows e Linux estão em [entrar por SSH em uma VM Windows a partir do Mac](/blogs/ssh-into-windows-vm-from-mac) e [entrar por SSH em uma VM Linux a partir do Mac](/blogs/ssh-into-linux-vm-from-mac).

## Instale um servidor MCP de macOS no convidado

Instale o uv e rode o servidor por stdio primeiro, só para confirmar que ele sobe. Estes comandos vêm do README do `macos-mcp`.

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

Você deve ver o processo iniciar e ficar esperando. Para deixá-lo acessível pelo host, sirva por streamable HTTP no loopback do convidado:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Deixe em `localhost` e acesse por um túnel SSH a partir do host, em vez de expor a porta 8000 para a rede:

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

Depois, no host, teste o endpoint. Com o Windows-MCP, `curl -v http://<ip>:8000/mcp` retornou `400 Bad Request: Missing session ID`, o que provou que o endpoint estava acessível. Espero um 4xx parecido em um endpoint MCP com streamable HTTP, mas não vi a resposta exata do `macos-mcp`.

```bash
curl -v http://localhost:8000/mcp
```

## Dê Acessibilidade e Gravação de Tela uma vez só, na interface gráfica

Esta é a pegadinha de verdade. O macOS não deixa um script conceder essas duas permissões, então você as concede uma vez pela área de trabalho gráfica do convidado.

Abra a janela da VM no UTM (ou compartilhe a tela com ela), vá em Ajustes do Sistema > Privacidade e Segurança e ative:

- **Acessibilidade** para o app que inicia o servidor (o Terminal, se você iniciar por ele, além de Python e uv segundo o README oficial).
- **Gravação de Tela** para esse mesmo app.

Reinicie o terminal depois de conceder. Segundo o repositório oficial, iniciar o `macos-mcp` v0.3.10 ou mais recente pede o consentimento de Acessibilidade, então o pedido aparece na interface do convidado, não na sua sessão SSH.

Por que isso incomoda no uso sem tela: as concessões do TCC ficam em um banco de dados protegido. Ferramentas corporativas conseguem pré-aprovar algumas permissões por um perfil de gerenciamento, mas as fontes que encontrei dizem que a Gravação de Tela, em geral, não pode ser concedida em silêncio assim e precisa da aprovação do usuário. Uma VM comum, sem gerenciamento de dispositivos, não tem esse caminho. Não achei nenhuma forma suportada de conceder qualquer uma das duas permissões pela linha de comando, então conte com uma passada manual por imagem de VM. O `tccutil reset` só limpa as concessões, não adiciona nenhuma.

Depois de concedidas, tire um snapshot ou faça um clone da VM para nunca repetir isso. O próximo post fala das [imagens de referência (golden images) em vários hypervisors](/blogs/virtual-machine-mcp-server-macos-test-automation).

## Tire um snapshot ou clone da VM

Tire o snapshot depois de conceder as permissões, com o convidado parado. A documentação do UTM sobre convidados macOS diz que snapshots e modo descartável só são suportados a partir do macOS 27, então em hosts mais antigos faça um clone da VM pelo menu VM do UTM. Use o clone nas execuções e guarde o original como cópia de referência.

## Rode um teste de app macOS pelo agente do host

Registre o endpoint do túnel no seu cliente no host, com um nome que diga o que ele controla. O meu para Windows se chama `windows-vm`; aqui use `macos-vm`.

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

A flag `--transport http` é o jeito padrão do Claude Code de adicionar um servidor MCP por HTTP; a URL é o túnel que montamos acima. Depois, dê ao agente um teste bem delimitado:

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

Você deve ver o app abrir dentro da janela da VM enquanto o seu host fica intacto. Se quiser a execução em vídeo, o [Subclip](subclip:inline-test-recording) é um editor de vídeo com IA que conecta servidores MCP e tem app para macOS, então uma gravação da janela do UTM pode virar um clipe curto do passo que falhou.

## Solução de problemas

| Erro ou sintoma | Causa | Solução |
|---|---|---|
| Sem a opção "Virtualization" ou "macOS 12+" no UTM | O host não é Apple Silicon ou é antigo demais | Segundo a documentação do UTM: use um Mac Apple Silicon com macOS 12+ |
| A terceira VM de macOS não inicia | Limite de duas VMs no framework Virtualization | Pare outra VM de macOS primeiro |
| `ssh: connect to host ... port 22: Connection refused` | Login Remoto desativado | Ative em Compartilhamento, no convidado |
| `Permission denied (publickey,...)` | Usuário sem permissão ou chave não copiada | Permita o usuário em Login Remoto e rode `ssh-copy-id` |
| Captura de tela em branco | Gravação de Tela não concedida no convidado | Conceda na interface do convidado e reinicie o terminal |
| Os cliques não fazem nada | Acessibilidade não concedida | Conceda ao Terminal, Python e uv |
| A checagem de permissão falha sem motivo | O processo pai já tem acesso | `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (README) |
| `curl: (7) Failed to connect to localhost port 8000` | Túnel ou servidor não está rodando | Inicie o servidor e depois o túnel `ssh -L` |
| Snapshots ausentes | O UTM só os suporta a partir do macOS 27 | Faça um clone da VM |

## Segurança

A VM é a fronteira de segurança, então mantenha assim. Um agente com Acessibilidade e Gravação de Tela controla tudo que está dentro desse convidado.

- Tire um snapshot ou faça um clone antes de cada execução e descarte depois.
- Use um usuário local descartável. Não entre com o seu Apple ID nem adicione contas reais.
- Nunca exponha a porta do MCP. Vincule a `localhost` no convidado e use um túnel SSH.
- Não monte pastas do host nem compartilhe a área de transferência se o teste não precisar.
- Limite o Login Remoto ao usuário de teste, com autenticação por chave.
- Diga ao agente para parar em diálogos de senha ou autenticação. Esses servidores não conseguem operá-los mesmo.

## Perguntas frequentes

### Dá para rodar uma VM de macOS no UTM em Apple Silicon?
Dá. Escolha Virtualization e macOS 12+ no assistente de nova VM. O UTM pode baixar o IPSW mais recente para você. O host precisa ser Apple Silicon.

### Quantas VMs de macOS posso rodar ao mesmo tempo?
Duas. A licença da Apple permite duas cópias adicionais por Mac para desenvolvimento e testes, e o framework Virtualization impõe um limite rígido de duas, segundo um engenheiro de DTS da Apple nos fóruns de desenvolvedores.

### Dá para conceder Acessibilidade e Gravação de Tela por SSH?
Não achei nenhuma forma suportada. Conceda uma vez na interface gráfica do convidado, em Privacidade e Segurança, e depois tire um snapshot ou faça um clone da VM para manter as concessões.

### O UTM suporta snapshots em convidados macOS?
Segundo a documentação do UTM, snapshots e modo descartável em convidados macOS exigem macOS 27 ou superior. Em versões anteriores, você pode clonar a VM.

### Devo expor a porta do MCP na rede da VM?
Não. Sirva em `localhost` no convidado e faça um túnel com `ssh -L`. Quem alcançar a porta consegue controlar a VM.

## Próximos passos

Experimente o mesmo fluxo em outros convidados: [Windows](/blogs/utm-mcp-server-windows-test-automation) e [Linux](/blogs/utm-mcp-server-linux-test-automation). Para o lado do host, veja [como configurar um servidor MCP de macOS](/blogs/macos-mcp-server-computer-use). Quando você publicar o seu próprio artigo, o [Rankizz](rankizz:inline-guide-tracking) mostra se ele ranqueia para "utm macos vm" e se é citado pela busca com IA.
