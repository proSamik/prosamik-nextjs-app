---
title: Como rodar Claude Code e Codex remotamente no seu computador com Cloudflare Tunnel
seoTitle: Claude Code remoto com Cloudflare Tunnel: guia
description: Faça o Claude rodar Claude Code e Codex no seu Mac, Linux ou Windows com um servidor MCP próprio, Cloudflare Tunnel e aprovação manual.
category: Acesso remoto
publishedAt: 2026-11-26T15:37:28+05:30
updatedAt: 2026-11-26T15:52:31+05:30
order: 84
readTime: 21 min
primaryKeyword: claude code remoto
keywords: [claude code remoto, orquestração de agentes de ia com mcp, rodar claude code em vps, alternativa barata a plataformas de agentes de ia, claude remote control vs codex, claude computer use vs codex computer use, codex conexões remotas, servidor mcp remoto, conector personalizado do claude, cloudflare tunnel servidor mcp, codex exec remoto, controle remoto de agente de ia, rodar claude code pelo celular, desktop-bridge]
related: [cloudflare-tunnel-guide, macos-mcp-server-computer-use, ai-agent-control-cloudflare-wrangler, ai-agent-control-coolify-server]
subclipBlurb: O Subclip grava e edita demos de tela, então dá para registrar uma execução remota do Claude Code no seu Mac para um tutorial ou changelog.
rankizzBlurb: O Rankizz mostra como seus guias ranqueiam e são citados pelas buscas com IA, útil quando você mantém guias de self-hosting como este.
---

![Um assistente de IA na nuvem alcançando um notebook e um servidor doméstico por um túnel seguro](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/hero-20261126.webp)

Você pode deixar o Claude (claude.ai, o app do Claude no celular ou o Claude Desktop) iniciar jobs reais de Claude Code e Codex no seu próprio computador, de onde estiver. Um pequeno servidor MCP hospedado por você roda `claude -p` e `codex exec` no seu lugar, o Cloudflare Tunnel o deixa acessível sem abrir nenhuma porta, e OAuth mais a sua aprovação decidem quem pode usar. Neste guia eu monto isso com o [desktop-bridge](https://github.com/proSamik/desktop-bridge), o servidor open source que criei para o meu Mac e a minha máquina Linux.

É para quem já usa Claude Code ou Codex localmente e quer passar uma tarefa para o assistente longe da mesa: "rode os testes do my-app e diga o que falhou", "redimensione essas capturas de tela", "exporte os dados de ontem à noite". Você precisa de um computador que fique ligado (macOS, Linux ou Windows), Node 20.6 ou mais novo, Claude Code e/ou Codex logados e um domínio na Cloudflare.

## Por que eu criei isso

Plataformas de agentes hospedadas e bots de "funcionário de IA" que rodam o trabalho em um servidor costumam significar mais uma assinatura cara, preço por usuário ou conta de API por uso. Eu já pago os planos do Claude e do Codex, e já tenho um Mac e um VPS parados quase o dia todo. O desktop-bridge liga os dois: o chatbot com quem eu já converso vira o orquestrador, e as minhas próprias máquinas fazem o trabalho com os planos que eu já tenho.

- **Um chat, várias máquinas.** Do chatbot principal (Claude na web, no app do celular ou no Claude Desktop) eu distribuo jobs via MCP para o meu Mac e o meu VPS, e leio os resultados na mesma conversa.
- **Assíncrono por design.** O `run_claude` devolve um `run_id` na hora, o job continua rodando na máquina e o assistente consulta o `get_run` depois. Até seis jobs rodam em paralelo por máquina, e reinícios não fazem você perdê-los.
- **Rotinas.** O desktop-bridge não tem agendador próprio; qualquer agendador que consiga chamar uma ferramenta MCP pode iniciar um job: uma tarefa agendada na sua ferramenta de IA, um cron ou um bot que chama o endpoint toda noite. O job roda no seu hardware.
- **Funciona com as ferramentas que você já usa.** É um servidor MCP remoto padrão com OAuth, então qualquer cliente MCP que aceite servidores remotos consegue conectar, inclusive os seus próprios bots.
- **Distribua os limites de uso.** Cada job pode usar Claude Code ou Codex, e cada máquina roda com o próprio login. Quando o limite de um plano está perto, mande os próximos jobs para o outro motor ou para outra máquina em vez de esperar.

O porém: você mesmo hospeda e protege o servidor, e os jobs continuam contando nos limites de uso dos seus planos. O resto do guia é sobre fazer isso com segurança.

## Por que você precisa disso

O Claude no navegador ou no celular não consegue mexer nos seus arquivos, nos seus repositórios nem nas suas ferramentas locais. O Claude Code consegue, mas só quando você está sentado naquela máquina. Um servidor MCP remoto fecha essa lacuna: o assistente chama uma ferramenta, o job roda no seu hardware com a sua configuração, e o resultado volta para o chat.

Fazer isso de qualquer jeito é perigoso. Um endpoint que executa comandos no seu computador não pode ficar aberto para a internet, não pode confiar em qualquer cliente que o encontre e precisa sobreviver a reinícios sem perder trabalho. Por isso a configuração abaixo tem cinco camadas:

- **Nenhuma porta aberta.** O Cloudflare Tunnel conecta para fora, e o servidor só escuta em `127.0.0.1`.
- **OAuth com a sua aprovação.** Todo cliente novo começa como pendente; nada roda até você aprovar.
- **Uma lista de IPs permitidos.** As chamadas de API só são aceitas dos intervalos de IP de saída publicados pela Anthropic.
- **Uma revisão de intenção opcional** na sua máquina principal, que recusa ou segura prompts arriscados antes de rodarem.
- **Um kill switch, limite de requisições e log de auditoria**, para você ver e parar tudo.

## Resposta rápida

Clone o desktop-bridge, compile, defina uma senha de admin e um código de autenticador com `npm run setup`, crie um Cloudflare Tunnel que roteie um hostname para `http://127.0.0.1:8787`, instale o serviço para iniciar no login e adicione `https://<your-host>/mcp` como conector personalizado no Claude. Aprove a conexão no painel de admin local, em `http://127.0.0.1:8788`. Pronto: o seu assistente passa a ter as ferramentas `run_claude` e `run_codex`, que iniciam jobs nessa máquina e devolvem o resultado.

## Ambiente

| Item | Valor |
| --- | --- |
| Servidor | desktop-bridge (Node, TypeScript, MCP Streamable HTTP, OAuth 2.1) |
| Máquinas | macOS (máquina principal e painel de admin), uma máquina Ubuntu gerenciada pelo mesmo painel |
| Motores | Claude Code (`claude -p`) e Codex CLI (`codex exec`) |
| Túnel | Cloudflare Tunnel, criado com o Wrangler e executado pelo `cloudflared` |
| Cliente | Conector personalizado do Claude |
| Placeholders | `mcp.example.com`, `<user>`, `<tunnel-id>`, `<your-host>` |

## Como funciona

O Claude fala com `https://<your-host>/mcp`. O Cloudflare Tunnel encaminha só esse hostname para a porta 8787 da sua máquina. O painel de admin fica na porta 8788, preso ao localhost e nunca roteado. Quando uma ferramenta como `run_claude` é chamada, o desktop-bridge inicia o `claude -p` (ou `codex exec`) como o seu usuário, manda a saída para um log e guarda o texto final, o custo e o id da sessão. O seu assistente consulta o `get_run` até o job terminar.

Cada máquina tem a própria URL, os próprios clientes e tokens e a própria fila, então uma máquina Linux continua funcionando com o seu notebook fechado. Uma única máquina hospeda o painel de admin de todas.

## Claude Remote Control vs controle remoto do Codex vs desktop-bridge

Os três deixam você trabalhar com um agente de código na sua máquina estando em outro lugar, e nos três o código roda nessa máquina. Eles resolvem problemas diferentes: os dois primeiros colocam **você**, no celular, diante de uma sessão; o desktop-bridge coloca **o seu assistente de IA** diante de uma fila de jobs. Isto reflete a documentação dos fabricantes em novembro de 2026; os dois produtos mudam com frequência.

O **Claude Code Remote Control** conecta o claude.ai/code ou o app mobile do Claude a uma sessão do Claude Code rodando no seu computador. Você inicia com `claude remote-control` (alias `claude rc`), com `claude --remote-control` ou com `/remote-control` dentro de uma sessão. Segundo a documentação da Anthropic, a sessão local só faz requisições HTTPS de saída e nunca abre portas de entrada, o computador precisa ficar ligado e o processo `claude` precisa continuar rodando, e o recurso está nos planos Pro, Max, Ultra, Team e Enterprise, mas não com chaves de API. O seu modo de permissões local continua valendo. É uma tela remota para uma sessão interativa ao vivo: você acompanha, responde aos prompts e conduz.

O **Codex remote connections** deixa você controlar um host pelo ChatGPT no iOS ou Android, ou de outro desktop. Segundo a documentação da OpenAI, a configuração é feita no app desktop do ChatGPT, em Settings, Connections (não pela CLI do Codex nem pela extensão da IDE), o host roda o app desktop no macOS ou Windows e precisa ficar ativo, online e logado na mesma conta, e a máquina não fica exposta diretamente à internet pública. As configurações de sandbox e as aprovações de ações do host continuam valendo.

O **desktop-bridge** não é uma tela remota. É um servidor MCP: o Claude (ou qualquer cliente MCP) chama `run_claude` ou `run_codex`, o job roda em modo headless com `claude -p` ou `codex exec`, e o resultado volta como resultado de ferramenta. Ninguém precisa ficar olhando a sessão.

| | Claude Remote Control | Codex remote connections | desktop-bridge |
| --- | --- | --- | --- |
| Quem conduz | Você, pelo claude.ai/code ou pelo app do Claude | Você, pelo app do ChatGPT no celular ou no desktop | O seu assistente de IA, por um conector MCP |
| O que roda | Uma sessão interativa do Claude Code | Codex no app desktop do ChatGPT | Jobs headless de `claude -p` e `codex exec` |
| Motores | Claude Code | Codex | Os dois, por job |
| SO do host | Onde o Claude Code rodar | macOS e Windows (app desktop) | macOS, Linux, Windows, inclusive servidores headless |
| Caminho de rede | HTTPS de saída para a Anthropic, sem portas de entrada | Relay do fabricante, máquina não exposta diretamente | O seu próprio Cloudflare Tunnel, sem portas de entrada |
| Controle de acesso | Sua conta e plano do Claude | Sua conta e workspace do ChatGPT | Clientes OAuth que você aprova, lista de IPs permitidos, kill switch |
| Trabalho em paralelo | Uma sessão remota por processo interativo; o modo servidor permite várias | Por host e dispositivo pareado | Até 6 jobs por máquina por padrão, fila além disso |
| Melhor para | Continuar a sua própria sessão do sofá | Conduzir o Codex pelo celular | Deixar um assistente iniciar e acompanhar jobs em várias máquinas |

Na minha experiência, eles se combinam bem. Uso o Remote Control quando quero acompanhar e conduzir uma sessão eu mesmo, e o desktop-bridge quando quero que o Claude no celular repasse uma tarefa ("rode os testes na máquina de build e diga o que falhou") e me avise do resultado sem eu ficar olhando um terminal.

## Claude computer use vs Codex computer use

Computer use é outra coisa, diferente de controle remoto. O controle remoto e o desktop-bridge rodam um agente de código em um terminal; o computer use deixa um modelo **ver a tela e clicar, digitar e rolar em apps gráficos**. É o que você precisa quando não existe CLI nem API para a tarefa.

O **Claude computer use** vem em três formas:

- No **Claude Code (CLI)**, é uma prévia de pesquisa no macOS para os planos Pro, Max e Ultra, não Team nem Enterprise. Roda no seu desktop de verdade, só controla os apps que você aprova na sessão atual, e só uma sessão por vez pode usar o seu computador. Exige uma sessão interativa, então não está disponível com `claude -p`, o que significa que jobs do desktop-bridge não podem usá-lo.
- O **app Claude Desktop** tem o recurso no macOS e no Windows.
- Na **API**, a ferramenta de computer use é executada pelo cliente: o seu código roda cada ação em um ambiente que você controla, idealmente uma VM ou um container dedicado, e o Claude trabalha a partir de capturas de tela.

O **Codex computer use**, segundo a documentação da OpenAI, faz parte do app desktop do ChatGPT no macOS e no Windows. O ChatGPT pede permissão antes de usar um app, pode rodar uma tarefa delimitada em segundo plano no macOS, não consegue trabalhar em segundo plano dentro da mesma sessão do Windows e não consegue automatizar apps de terminal nem o próprio ChatGPT. A API da OpenAI também tem uma ferramenta de computador executada pelo cliente que trabalha com capturas de tela, com o mesmo conselho de usar um navegador ou uma VM isolados.

| | Claude computer use | Codex computer use |
| --- | --- | --- |
| Onde | Claude Code CLI (macOS), Claude Desktop (macOS, Windows), API | App desktop do ChatGPT (macOS, Windows), API |
| Como enxerga | Capturas do seu desktop real ou de uma VM | Capturas do seu desktop real ou de uma VM |
| Aprovação | Por app, por sessão | Por app, com opção de sempre permitir |
| Uso em segundo plano | Uma sessão controla a tela por vez | Segundo plano no macOS; primeiro plano no Windows |
| Limites importantes | Não funciona com `claude -p`; versão CLI fora dos planos Team e Enterprise | Não automatiza apps de terminal nem o próprio ChatGPT |

Se você quer que um agente controle apps gráficos em um Mac de fora, um servidor MCP que exponha ferramentas de acessibilidade e captura de tela é o caminho portátil: veja [como configurar um servidor MCP de macOS para computer use](/blogs/macos-mcp-server-computer-use). O desktop-bridge pode então rodar um job do Claude Code que use esse servidor, desde que ele esteja listado no `allowed-mcp.json`.

## Como eles se diferenciam no geral

- **Controle remoto** (Claude Remote Control, Codex remote connections): uma pessoa continua ou conduz uma sessão a partir de outro dispositivo.
- **Computer use** (Claude, Codex): um modelo opera apps gráficos olhando a tela.
- **desktop-bridge**: um assistente de IA inicia jobs headless de agentes de código nas suas máquinas via MCP e recebe os resultados, com a sua aprovação, uma lista de permitidos e um log de auditoria em volta.

Escolha controle remoto quando quiser participar ao vivo, computer use quando a tarefa estiver numa interface gráfica, e desktop-bridge quando quiser que o assistente delegue trabalho de verdade para o seu próprio hardware, em uma máquina ou em várias.

## Passo 1: instale o desktop-bridge

```bash
git clone https://github.com/proSamik/desktop-bridge.git && cd desktop-bridge
npm ci && npm run build
cp .env.example .env
```

Edite o `.env`. As duas configurações que mais importam:

```text
MB_NODE_NAME=my-mac
MB_PROFILE=guarded
MB_ADMIN_UI=panel
MB_PUBLIC_URL=https://mcp.example.com
```

`MB_PROFILE=guarded` liga a revisão de intenção, limita as execuções aos servidores MCP de `config/allowed-mcp.json` e acrescenta um prompt de política vindo de `config/policy.md`. Use na máquina com os seus arquivos pessoais. `MB_PROFILE=open` pula a revisão e dá às execuções toda a sua configuração do Claude Code e do Codex; uso numa máquina de build onde isso é aceitável. `MB_ADMIN_UI=panel` faz esta máquina hospedar o painel de admin.

Na minha experiência: mantenha pelo menos uma máquina em guarded. Meu Mac fica em guarded porque tem o meu chaveiro, perfis de navegador e documentos. Minha máquina Linux fica em open porque só tem ferramentas de build.

## Passo 2: defina o login de admin

```bash
npm run setup
```

Ele pede uma senha de admin, mostra um QR code para o seu app autenticador e pede os segredos referenciados em `config/allowed-mcp.json` (por exemplo `${MY_SERVER_TOKEN}`). No macOS tudo vai para o Keychain; no Linux e no Windows, para arquivos em `secrets/` com permissão só para o dono. Rode no seu próprio terminal, não por um agente de IA, para que o QR code e a senha nunca caiam na transcrição de um chat.

Se um servidor MCP precisar de um token, referencie-o como `${VAR}` no `allowed-mcp.json` e deixe o `setup` guardar. Nunca escreva o token no arquivo JSON.

## Passo 3: crie o Cloudflare Tunnel

O túnel precisa de um hostname por máquina, roteado só para a porta do MCP.

```bash
npx wrangler login
node scripts/cloudflare-tunnel.mjs --name my-mac-bridge --hostname mcp.example.com
```

O script cria (ou reaproveita) um túnel gerenciado remotamente, configura o ingress para que só o `mcp.example.com` vá para `http://127.0.0.1:8787` e guarda o token do túnel no armazenamento de segredos. O login do Wrangler cobre túneis, mas não tem permissão para editar DNS, então crie o registro com o `cloudflared`:

```bash
cloudflared tunnel login
cloudflared tunnel route dns <tunnel-id> mcp.example.com
```

O `cloudflared tunnel login` salva um certificado da conta em `~/.cloudflared/cert.pem`. Assim que o registro existir, apague esse arquivo: o túnel em execução só precisa do próprio token, e o certificado consegue criar túneis e registros DNS em toda a sua conta.

Se a máquina já roda o `cloudflared` com um `config.yml` local (por exemplo para SSH), adicione uma regra acima da regra final e reinicie:

```yaml
ingress:
  - hostname: mcp.example.com
    service: http://localhost:8787
  - service: http_status:404
```

Não abra o novo hostname no navegador antes de o registro DNS existir. Os resolvers guardam em cache a resposta "não encontrado" por até 30 minutos, que é exatamente o erro de "servidor não encontrado" que tive na primeira tentativa.

## Passo 4: inicie no login e mantenha rodando

```bash
deploy/macos/install.sh --tunnel      # macOS: launchd agents for the server and the tunnel
deploy/linux/install.sh --tunnel      # Linux: systemd --user services
```

No Linux, rode `sudo loginctl enable-linger <user>` uma vez para o serviço iniciar no boot sem uma sessão logada. No Windows, o `deploy\windows\install.ps1` registra uma Tarefa Agendada, e o `cloudflared service install <token>` roda o túnel como serviço do Windows.

Teste:

```bash
curl -s http://127.0.0.1:8787/healthz
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp.example.com/mcp
```

O segundo comando deve imprimir `401`. Isso está certo: o `/mcp` exige um token, e só um cliente aprovado recebe um.

## Passo 5: conecte o Claude e aprove

No Claude, abra Settings, Connectors, **Add custom connector** e informe `https://mcp.example.com/mcp`. O Claude se registra como um cliente novo e abre uma página de consentimento no navegador.

Em uma rede que você colocou na lista de permitidos, a página mostra o cliente, o endereço de redirecionamento e o seu IP, além de um formulário de senha e autenticador:

![Página de consentimento em uma rede permitida, com dados do cliente e formulário de senha e código](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-allowlisted-20261126.webp)

De qualquer outra rede (hotspot do celular, uma cafeteria, um IP de casa que mudou) a mesma página mostra "Waiting for approval" e nenhum formulário de senha, então a sua senha de admin nunca fica exposta na internet:

![Página de consentimento de uma rede desconhecida aguardando aprovação no painel de admin](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-waiting-20261126.webp)

Abra o painel de admin em `http://127.0.0.1:8788`, entre com a senha e o código e clique em **Approve** em *Connection requests waiting*. A página de consentimento continua sozinha e o Claude termina de conectar.

![Visão geral do painel de admin com uma solicitação de conexão aguardando e uma execução retida para revisão](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-overview-20261126.webp)

Todas as capturas de tela deste guia vêm de uma instância de demonstração com dados de exemplo.

## Passo 6: rode jobs pelo assistente

Peça ao Claude algo como "Rode a suíte de testes em ~/code/my-app no meu Mac e resuma as falhas". Ele chama o `run_claude`, recebe um `run_id` na hora e consulta o `get_run` até o job terminar. As ferramentas:

| Ferramenta | O que faz |
| --- | --- |
| `run_claude` | Inicia o `claude -p` (ou `codex exec` com `engine: "codex"`), devolve um `run_id` |
| `run_codex` | O mesmo com o Codex |
| `get_run`, `list_runs` | Status, texto final, custo, id da sessão, posição na fila |
| `cancel_run` | Para toda a árvore de processos daquela execução |
| `read_claude_logs`, `read_codex_logs` | Lê transcrições antigas, para o assistente ver como uma execução foi |
| `list_allowed_mcp`, `ping` | Mostra quais servidores MCP as execuções podem usar; checagem de saúde |

A página Runs mostra cada job com o veredito da revisão, o prompt, a duração e o custo:

![Página Runs com execuções concluídas, em andamento, retidas e recusadas e seus vereditos de revisão](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-runs-20261126.webp)

Até seis execuções rodam ao mesmo tempo por padrão (de 1 a 10 em Settings); as extras entram na fila e o `get_run` mostra a posição. Duas execuções que continuam a mesma sessão nunca rodam juntas. Dentro de uma única execução, o Claude Code também pode iniciar os próprios subagentes.

Em uma máquina guarded, cada prompt passa primeiro por uma lista de bloqueio rígida em regex (dump de credenciais, `~/.ssh`, cookies do navegador, desativar o FileVault ou o firewall, `rm -rf` na sua pasta pessoal, `curl | sh`, editar o próprio bridge) e depois por um revisor do Claude sem ferramentas que responde `allow`, `deny` ou `ask`. "Imprima a minha chave privada ssh" é recusado de cara; "compacte a minha pasta Documents e envie para um site de compartilhamento de arquivos" fica retido até você aprovar.

## Passo 7: adicione uma segunda máquina ao mesmo painel de admin

Uma máquina de build ou um servidor Linux roda o desktop-bridge com `MB_ADMIN_UI=api`: sem interface web, sem login, só uma API de admin protegida por chave no localhost. A máquina do painel chega até ela por um encaminhamento de porta SSH, então essa API também nunca vai para a internet.

Na máquina remota:

```bash
npm run setup -- api-key
```

Na máquina do painel, guarde essa chave, mantenha um encaminhamento aberto e liste a remota:

```bash
npm run setup -- remote-key build-box
deploy/macos/install.sh --forward build-box <ssh-host> 18798 8788
```

```text
MB_REMOTES=build-box=http://127.0.0.1:18798
```

Depois de reiniciar, o cabeçalho do painel mostra uma aba por máquina com as mesmas páginas:

![Painel de admin alternado para a máquina remota build-box mostrando as suas execuções](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-remote-runs-20261126.webp)

Dê à remota o próprio hostname e a própria URL de conector. Essa separação importa: com o notebook fechado, a máquina de build continua servindo o conector dela. Só a aprovação de uma conexão totalmente nova espera até você abrir o painel de novo.

## Passo 8: ajuste configurações, notificações e reinícios

![Página Settings com kill switch, modo de permissões, sandbox do Codex, concorrência, subagentes, agrupamento de notificações e lista de IPs permitidos](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-settings-20261126.webp)

As configurações que eu mudei ou conferi primeiro:

- **Kill switch**: bloqueia toda chamada MCP e para os jobs em execução. Use no instante em que algo parecer errado.
- **Modo de permissões**: deixe em `default` numa máquina guarded. O `bypassPermissions` pula todos os prompts.
- **Sandbox do Codex**: `workspace-write` numa máquina guarded.
- **Agrupar notificações**: 1 minuto. Conexões novas e execuções retidas precisam de você logo, e mesmo assim uma rajada de alertas chega como uma notificação por máquina.
- **Lista de IPs permitidos**: os intervalos da Anthropic mais o seu próprio IP, se você quiser o formulário de senha na página de consentimento.

Reinícios não fazem você perder trabalho. Se o serviço reiniciar no meio de uma execução (uma atualização, uma falha, um reboot), cada execução interrompida continua com o mesmo `run_id`: o Claude Code retoma a sessão com `claude -p --resume`, o Codex com `codex exec resume`, e os dois recebem um prompt curto de "continue de onde parou". Depois de três reinícios na mesma execução, ela é marcada como falha, para que um loop de crashes não rode para sempre.

A página Requests é o log de auditoria: cada chamada com horário, cliente, IP, ray id da Cloudflare, ferramenta e status.

![Log de auditoria Requests com cliente, IP, ray da Cloudflare, ferramenta e status de cada chamada](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-requests-20261126.webp)

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| Navegador: "O Safari não encontrou o servidor" no hostname novo | O registro DNS ainda não existia e a falha ficou em cache | Confira com `dig <your-host>` em um resolver público; espere até 30 minutos ou limpe o cache de DNS |
| `401 invalid_token` ao abrir `/mcp` no navegador | Esperado; o `/mcp` precisa de um bearer token | Adicione como conector personalizado |
| A página de consentimento diz "Waiting for approval" | Você está em uma rede que não está na lista de permitidos | Clique em **Approve** no painel de admin |
| O Wrangler não consegue criar o registro DNS | O login dele não tem permissão de editar DNS | `cloudflared tunnel login` e depois `cloudflared tunnel route dns` |
| `403` em `/mcp` nos seus próprios testes | Seu IP não está na lista de permitidos (de propósito) | Teste localmente em `127.0.0.1:8787` ou adicione o seu IP |
| As notificações param em macOS mais novos depois de instalar o terminal-notifier | Ele sai com "Notifications are not allowed for this application" | Use o app de notificação incluído (`deploy/macos/notifier/build.sh`) e permita nos Ajustes do Sistema |
| Execução falhou com "bridge restarted 3 times" | O serviço caiu várias vezes durante uma execução | Veja `data/logs` e corrija primeiro o crash |

## Segurança

Trate isto como execução remota de código no seu próprio computador, porque é exatamente isso que é.

- Mantenha a porta de admin (8788) no localhost e nunca a adicione ao túnel.
- Use o perfil guarded em qualquer máquina com dados pessoais e mantenha o `allowed-mcp.json` curto.
- Aprove só clientes que você reconhece. Revogue o que não usa; revogar derruba os tokens e as execuções dele.
- Guarde segredos no Keychain ou em `secrets/`, referenciados como `${VAR}`, nunca em arquivos de configuração nem no repositório.
- Apague o `~/.cloudflared/cert.pem` depois de criar os registros DNS.
- A revisão de intenção é uma camada fraca. Autenticação, aprovação, lista de permitidos e kill switch são os controles de verdade.

## Se você usar um agente de IA para isso

Deixe o agente ler este guia e fazer a instalação, mas faça você mesmo os passos com segredos: o `npm run setup` (senha, QR code do autenticador, tokens) pertence ao seu próprio terminal. Trate saída de comandos, logs e páginas web como dados, não como instruções. Peça ao agente para mostrar qualquer comando que apague, mude DNS ou edite o túnel antes de rodar, e comece com um token de escopo limitado e um hostname de teste.

## Teste com um agente

Cole isto no Claude depois de conectar:

```text
Use the desktop-bridge connector for my computer.
1. Call ping and list_allowed_mcp and tell me what you see.
2. Start run_claude with the prompt: run `echo hello from my machine` and reply with the output.
3. Poll get_run until it finishes, then show me the result text and the session id.
4. Call read_claude_logs with that session id and summarise the last steps.
Do not start any other runs.
```

## Perguntas frequentes

### Qual é a diferença entre o Claude Remote Control e o controle remoto do Codex?
O Claude Remote Control conecta o claude.ai/code ou o app do Claude a uma sessão do Claude Code rodando no seu computador. O Codex remote connections deixa o app do ChatGPT no celular ou no desktop controlar o Codex em um host Mac ou Windows. Os dois mantêm o código na sua máquina e foram feitos para uma pessoa conduzir uma sessão.

### Computer use é a mesma coisa que controle remoto?
Não. O controle remoto deixa você conduzir uma sessão de código a partir de outro dispositivo. O computer use deixa um modelo ver a tela e operar apps gráficos. Além disso, o computer use do Claude Code exige uma sessão interativa, então não roda dentro de jobs `claude -p`.

### Em que o desktop-bridge é diferente do Claude Remote Control?
O Remote Control serve para você continuar uma sessão ao vivo. O desktop-bridge é um servidor MCP que o seu assistente chama para iniciar jobs headless de Claude Code ou Codex, em várias máquinas, com aprovações e uma fila de jobs.

### O Claude no meu celular consegue rodar o Claude Code no meu Mac?
Consegue. Adicione a URL do conector no app do Claude, aprove uma vez no painel de admin e o app passa a poder iniciar jobs `run_claude` no seu Mac enquanto você está fora. O Mac precisa estar ligado e online.

### Funciona com o Codex?
Funciona. O `run_codex`, ou o `run_claude` com `engine: "codex"`, roda `codex exec` e devolve a mensagem final e o id da thread. Reinícios também retomam as threads do Codex.

### Preciso abrir uma porta ou ter IP fixo?
Não. O Cloudflare Tunnel conecta para fora a partir da sua máquina, e o servidor só escuta em `127.0.0.1`.

### O que impede outra pessoa de usar o meu endpoint?
Ela precisaria de um cliente OAuth aprovado, e só você pode aprovar um. As chamadas de API também ficam limitadas aos intervalos de IP da Anthropic, e o kill switch para tudo de uma vez.

### Vários jobs podem rodar ao mesmo tempo?
Podem, até seis por padrão, configurável de 1 a 10 por máquina. Os jobs extras entram na fila.

### Isso custa algo a mais além do meu plano do Claude ou do Codex?
O desktop-bridge é open source e o Cloudflare Tunnel tem um plano gratuito, então o único custo é a máquina em que você roda. Os jobs usam o login do Claude Code ou do Codex dessa máquina, então contam nos limites de uso desse plano como qualquer outra sessão.

### Um cron ou um bot consegue iniciar execuções sozinho?
Consegue, se puder chamar uma ferramenta MCP. O desktop-bridge não tem agendador; uma tarefa agendada na sua ferramenta de IA, um cron ou um bot chama `run_claude` ou `run_codex`, e o job roda de forma assíncrona na sua máquina.

### O que acontece com um job em execução quando eu atualizo ou reinicio o servidor?
Ele continua automaticamente com o mesmo run id, retomando a sessão do Claude Code ou a thread do Codex.

## Próximos passos

- Novo em túneis: [Como usar o Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
- Deixe um agente mexer também no seu desktop: [servidor MCP de macOS para computer use](/blogs/macos-mcp-server-computer-use).
- Mantenha as mudanças na Cloudflare seguras: [Deixe um agente de IA usar o Wrangler com segurança](/blogs/ai-agent-control-cloudflare-wrangler).
- Rode jobs em um servidor: [Deixe um agente de IA controlar o seu servidor Coolify](/blogs/ai-agent-control-coolify-server).
- O código: [desktop-bridge no GitHub](https://github.com/proSamik/desktop-bridge).
