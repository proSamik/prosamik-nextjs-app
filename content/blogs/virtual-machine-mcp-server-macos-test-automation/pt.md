---
title: Como montar um servidor MCP de máquina virtual para automatizar testes no macOS
seoTitle: Testes no macOS com servidor MCP de máquina virtual
description: Compare UTM, Tart, Parallels, VMware Fusion e Lume para convidados macOS e monte uma imagem base e um ciclo de testes repetível para um agente com servidor MCP.
category: Automação de testes com VM
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: servidor mcp de máquina virtual
keywords: [vm macos tart, imagem base macos vm, lume macos vm, parallels macos mcp, máquina virtual macos para ci, automação de testes com agente de ia no macos]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: O Subclip é um editor de vídeo com IA que conecta servidores MCP e tem app para macOS, útil para transformar execuções gravadas do agente em clipes de evidência quando um teste falha.
rankizzBlurb: O Rankizz acompanha palavras-chave e citações em buscas com IA de guias como este, com app web, API REST e servidor MCP.
---

Neste guia você monta um ambiente de testes de macOS repetível para agentes de IA: escolhe um hipervisor, prepara uma imagem base com um servidor MCP de macOS, clona uma VM nova a cada execução e guarda as evidências. É a versão pensada para CI do [passo a passo com UTM](/blogs/utm-mcp-server-macos-test-automation), que cobre uma única VM e uma única pessoa.

Ainda não rodei essa configuração. Os comandos e os dados dos produtos vêm da documentação oficial, conferida em 2026-11-17. Quando uma fonte não dizia nada ou se contradizia, eu aviso.

![Diagrama: a VM mestre tem macOS, um usuário descartável, Remote Login, macos-mcp e as permissões de Accessibility e Screen Recording concedidas uma vez. Cada execução copia a VM com tart clone, liga com tart run, pega o IP com tart ip, abre um túnel SSH para a porta 8000, roda o teste do agente pelo servidor macos-vm e apaga o clone com tart stop e tart delete. A VM mestre fica intocada.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## Resposta rápida

1. Escolha um hipervisor que suporte convidados macOS em Apple Silicon. O Tart é o mais fácil de automatizar; o UTM é a opção gráfica mais simples.
2. Monte uma VM base: macOS, um usuário descartável, SSH ligado e um servidor MCP de macOS instalado.
3. Conceda Acessibilidade e Gravação de Tela uma única vez na interface do convidado e salve essa VM como imagem base.
4. A cada execução, clone a imagem base, inicie, pegue o IP e conecte seu agente por um túnel SSH.
5. Rode um prompt de teste bem delimitado, salve capturas de tela como evidência e apague o clone.

## Conheça as restrições de qualquer convidado macOS

Esses limites valem para qualquer hipervisor, porque vêm da Apple, não da ferramenta.

- **Host com Apple Silicon.** A documentação do UTM diz que convidados macOS exigem um host com Apple Silicon. O Tart também pede isso (macOS 13 ou mais recente).
- **Duas VMs de macOS ao mesmo tempo por Mac.** Um engenheiro de DTS da Apple conta nos fóruns de desenvolvedores que o framework de virtualização tem um limite rígido de duas, e um terceiro convidado não inicia. Isso limita a duas as execuções de agente em paralelo por máquina. Se for escalar, confira a licença atual.
- **Finalidade da licença.** A licença do macOS permite cópias virtuais para desenvolvimento de software, testes durante o desenvolvimento, macOS Server e uso pessoal. Não li o texto atual, e algumas fontes dizem que o uso comercial é uma zona cinzenta. Leia a licença da Apple para a sua versão do macOS.
- **As permissões são manuais.** Veja a seção sobre imagens base mais abaixo.

## Escolha um hipervisor

Para convidados macOS, na prática a escolha fica entre quatro ferramentas, mais uma para evitar. Este é o que consegui confirmar.

| Ferramenta | Convidado macOS em Apple Silicon | Superfície de automação | Custo e licença |
|---|---|---|---|
| UTM | Sim, via virtualização da Apple (host com Apple Silicon, macOS 12+) | Foco na interface gráfica. Snapshots e modo descartável para convidados macOS exigem macOS 27+ | Não verifiquei aqui, veja o site do UTM |
| Tart (cirruslabs/tart) | Sim. Imagens OCI a partir de registries | `tart clone`, `tart run`, `tart ip`; instalação com `brew install openai/tools/tart` | A licença mudou. Os termos Fair Source antigos tinham limite de 100 núcleos; há relatos de uma licença nova, mas não consegui confirmar. Leia o LICENSE do repositório |
| Parallels Desktop | Sim | A linha de comando `prlctl` exige a edição Pro ou Business | Assinatura paga |
| VMware Fusion | Fraco. A base de conhecimento da Broadcom diz que a VMware não se compromete a suportar novas versões do macOS como convidado | Não recomendado para convidados macOS | Há relatos de uso pessoal gratuito, não verificado |
| Lume (trycua/cua) | Sim, baseado no Virtualization.Framework da Apple | CLI para criar, rodar e acessar VMs macOS por SSH | MIT para o Lume, segundo o README do repositório |

Escolha conforme o seu fluxo:

- **Local, de vez em quando, com interface gráfica:** UTM.
- **Repetível, com scripts, estilo CI:** Tart ou Lume.
- **Você já paga o Parallels e quer o `prlctl`:** Parallels Pro.
- **Fusion:** só se você precisa de outro tipo de convidado. Não conte com convidados macOS nele.

## Desenhe a arquitetura

O agente fica no host. O servidor MCP de macOS roda no convidado. Os dois conversam por um túnel SSH.

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

Mantenha o servidor ligado a `localhost` dentro do convidado. O túnel é o único caminho de entrada. É o mesmo padrão da versão para Windows, [servidor MCP de máquina virtual para Windows](/blogs/virtual-machine-mcp-server-windows-test-automation), só que lá o servidor ficava acessível pelo endereço da VM, e por isso é importante blindá-lo.

## Monte a imagem base

A imagem base é uma VM macOS com tudo instalado e as permissões já concedidas, para que cada execução parta de um estado conhecido.

Com o Tart, os passos documentados são:

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

A imagem de exemplo do README tem cerca de 25 GB. A documentação do Tart diz que todas as imagens usam o usuário `admin` com a senha `admin` para login gráfico e por SSH. Troque isso em qualquer imagem que você mantiver, porque essas credenciais são públicas.

Dentro do convidado, ative o Login Remoto (Ajustes do Sistema > Geral > Compartilhamento) e instale o servidor:

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

O `tart ip` devolve o endereço do convidado quando ele está rodando e aceitando SSH, e `ssh admin@$(tart ip tahoe-base)` é o padrão do guia de início rápido do Tart.

### O que dá e o que não dá para conceder de antemão

Acessibilidade e Gravação de Tela precisam ser aprovadas uma vez na interface do convidado. Faça isso na janela da VM ou pelo Compartilhamento de Tela: abra Ajustes do Sistema > Privacidade e Segurança e ative os dois para o app que inicia o servidor MCP.

O que consegui verificar:

- O macOS guarda essas permissões no TCC e as associa à assinatura e à identidade de um app.
- Perfis de privacidade MDM (PPPC) podem pré-aprovar alguns serviços, como Acessibilidade. Gravação de Tela, segundo as fontes que achei, só aceita "aprovação do usuário padrão", então não dá para conceder em silêncio.
- Não achei nenhum comando suportado para conceder nenhuma das duas permissões. O `tccutil` só reseta.
- Editar o banco de dados do TCC por script é citado para câmera e microfone, não para Gravação de Tela, e eu não construiria nada em cima disso.

Então o jeito sensato é conceder manualmente uma vez e salvar a VM. Cada clone herda as permissões. Se você trocar o app que inicia o servidor (outro terminal ou um binário assinado de novo), a permissão pode deixar de valer e você precisa de uma nova imagem base.

Um detalhe para rodar sem tela, da FAQ do Tart: desde o macOS 15, uma VM não inicia sem um chaveiro de login desbloqueado. As duas soluções deles: fazer login uma vez pela interface (via Compartilhamento de Tela) ou criar e desbloquear o chaveiro pelo terminal com comandos `security`.

## Um clone por teste

Clonar, iniciar, abrir o túnel, testar, apagar. Esse é o ciclo que vale a pena automatizar.

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

Depois inicie o servidor no convidado e registre-o no seu agente:

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

A documentação do Tart não descreve uma flag headless nas páginas que consultei, então veja `tart run --help` para as opções de gráficos antes de rodar isso num servidor sem monitor. O `sleep` fixo é só um quebra-galho; consulte o `tart ip` em loop.

Quando a execução termina:

```bash
tart stop run-001
tart delete run-001
```

Você deve ver o clone sumir e a imagem base intacta. A documentação do Tart não cobria `stop` e `delete` nas páginas que li, então confirme com `tart --help`.

## Desenhe testes que um agente consiga executar

Um bom teste para agente é curto, delimitado e tem uma condição de sucesso sem ambiguidade. É nos testes longos e abertos que mora a instabilidade.

- Um objetivo por teste: "crie um projeto e veja o banner de sucesso", não "explore o app".
- Nomeie o servidor no prompt, para o agente não mexer no host.
- Descreva o sinal de sucesso com as palavras que a interface mostra ("um banner dizendo Project saved").
- Exija uma captura de tela a cada verificação, não só no final.
- Diga ao agente para parar diante de diálogos de senha ou autenticação. Esses servidores MCP não conseguem operá-los.

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## Guarde as evidências

Trate as capturas de tela e o registro de passos do agente como os artefatos do teste, e salve-os fora da VM antes de apagá-la. Copie os arquivos com `scp` ou grave numa pasta do host que o agente controle.

Se quiser vídeo, grave a janela da VM no host. O [Subclip](subclip:inline-test-recording) é um editor de vídeo com IA que conecta servidores MCP e tem app para macOS, então dá para cortar uma execução gravada até o passo que falhou.

## Reduza a instabilidade

A maioria dos testes de agente instáveis vem de tempo e estado, não do modelo.

- Comece sempre de um clone novo, nunca de um reaproveitado.
- Espere por texto, não por atrasos fixos. Peça ao agente para confirmar que um elemento existe antes de agir.
- Fixe a versão do macOS e o build do app na imagem base.
- Fixe a resolução da tela, já que cliques por coordenadas dependem dela.
- Desative a proteção de tela e a suspensão no convidado.
- Rode uma falha mais uma vez num clone novo antes de chamá-la de regressão.

## Solução de problemas

| Erro ou sintoma | Causa | Solução |
|---|---|---|
| Uma terceira VM macOS não inicia | Limite de duas VMs do framework de virtualização | Rode no máximo dois clones ao mesmo tempo |
| `tart ip` não retorna nada | VM ainda não iniciou ou Login Remoto desativado | Espere o boot e ative o Login Remoto no convidado |
| `Permission denied` no SSH | Usuário ou senha errados | As imagens do Tart usam `admin` / `admin`; use chaves nas suas próprias imagens |
| A VM não inicia sem tela no macOS 15+ | Sem chaveiro de login desbloqueado | Faça login uma vez pela interface ou desbloqueie o chaveiro com `security` (FAQ do Tart) |
| Captura em branco ou cliques ignorados num clone | Permissões não concedidas antes de salvar a imagem | Conceda na interface do convidado e salve a imagem base de novo |
| As permissões somem depois de atualizar o servidor | O app que inicia o servidor ou a assinatura mudou | Conceda de novo e reconstrua a imagem |
| `permission_denied` vindo de um servidor | Falta uma permissão do sistema | Restaure a permissão e reinicie o servidor |
| Convidado Fusion não suporta o novo macOS | A Broadcom não se compromete com novos convidados macOS | Use UTM, Tart, Parallels ou Lume |

## Segurança

O clone é descartável, mas a imagem base e o host não são, então proteja os dois.

- Nunca coloque seu Apple ID, contas reais ou segredos na imagem base.
- Troque a senha `admin` padrão em qualquer imagem que você mantiver.
- Ligue o servidor MCP a `localhost` no convidado e use um túnel SSH. Nunca exponha a porta.
- Não compartilhe pastas do host nem a área de transferência, a menos que um teste precise.
- Limite o Login Remoto a um único usuário com autenticação por chave.
- Apague os clones depois de cada execução, para não sobrar dado de teste.
- Mantenha enxuta a lista de servidores do agente, para que um prompt não alcance o seu host.

## Perguntas frequentes

### Qual hipervisor devo usar para automatizar testes no macOS?
Tart ou Lume para execuções repetíveis e com scripts, UTM para uma configuração pela interface gráfica, Parallels se você já tem a edição Pro para usar o `prlctl`. O VMware Fusion é uma escolha ruim para convidados macOS.

### Dá para conceder Acessibilidade e Gravação de Tela de antemão numa imagem base?
Você pode conceder uma vez, manualmente, na interface do convidado e salvar a imagem, e os clones herdam as permissões. Não achei nenhum comando suportado para isso, e perfis MDM não conseguem conceder Gravação de Tela em silêncio.

### Quantas VMs macOS podem rodar em paralelo em um Mac?
Duas. O framework de virtualização recusa a terceira, segundo um engenheiro de DTS da Apple nos fóruns de desenvolvedores.

### Preciso de uma imagem base diferente para cada versão do macOS?
Sim. Monte uma para cada versão do macOS e build do app que você testa, e conceda as permissões de novo em cada uma.

### A mesma configuração serve para testar apps de Windows e Linux?
A estrutura é a mesma, com um servidor MCP diferente por convidado. Veja as versões para [Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) e [Linux](/blogs/virtual-machine-mcp-server-linux-test-automation).

## Próximos passos

Comece com uma VM no [UTM](/blogs/utm-mcp-server-macos-test-automation) e depois transforme-a numa imagem base. Para o servidor em si, veja [como configurar um servidor MCP de macOS](/blogs/macos-mcp-server-computer-use). Quando o seu próprio texto estiver no ar, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se ele posiciona e se é citado por buscas com IA.
