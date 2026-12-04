---
title: Como rodar as Scheduled Tasks do Coolify no servidor host, e não em um container
seoTitle: Como rodar Scheduled Tasks do Coolify no host
description: Rode scripts do host pelas Scheduled Tasks do Coolify com um helper privilegiado em pid host e nsenter, e veja o status e o log de cada cron no painel.
category: Deploy
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify scheduled tasks host
keywords: [coolify tarefas agendadas, coolify cron no host, nsenter docker host, rodar comando do host a partir de um container, docker pid host privileged, substituir crontab no coolify, api de tarefas agendadas do coolify, runuser login shell, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então você captura a execução de uma tarefa agendada e o log dela no painel para um runbook.
rankizzBlurb: O Rankizz acompanha se seus guias de self-hosting ranqueiam no Google e são citados pela busca com IA, e a API REST e o servidor MCP dele servem para relatórios agendados.
---

As Scheduled Tasks do Coolify rodam um comando dentro de um container. Se o seu job mora no host (um ambiente virtual Python na sua pasta pessoal, uma CLI instalada para o seu usuário, credenciais em `~/.config`), a resposta de sempre é um crontab, e aí você perde o painel: sem histórico de execuções, sem status, sem notificação quando falha. Este guia mostra como manter o job no host e ainda assim rodá-lo pelo Coolify, com a saída e o código de saída de cada execução visíveis no painel.

O truque é um pequeno serviço auxiliar: um container Ubuntu com `pid: host` e `privileged: true` que não faz nada além de dormir. Cada Scheduled Task roda dentro dele `nsenter -t 1 -a runuser -l <user> -c <script>`, que entra nos namespaces do host e executa o seu script como o seu usuário normal. Eu migrei quatro jobs de relatório (diário, semanal, mensal e um de uso) de um crontab para esse esquema. Os nomes, caminhos e IDs abaixo são placeholders.

Isso dá ao container auxiliar controle total do servidor. Leia a seção de segurança antes de copiar.

![Diagrama: o agendador do Coolify dispara numa expressão cron e roda docker exec em um container auxiliar (ubuntu, sleep infinity, pid host e privileged). O auxiliar roda nsenter -t 1 -a para entrar nos namespaces do host, depois runuser -l user para obter um login shell com HOME e PATH, e então o script wrapper no host, com seu venv, suas CLIs e suas credenciais. A saída e o código de saída do script voltam para o log de execução do Coolify, onde o status é igual ao código de saída.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## Resposta rápida

1. Crie no Coolify um serviço Docker Compose com um único container: `ubuntu:24.04`, `pid: host`, `privileged: true`, `command: ["sleep", "infinity"]`.
2. Coloque no host um script wrapper curto que entra com `cd` na pasta do job, pega um lock, roda o job e guarda o código de saída dele.
3. Adicione uma Scheduled Task a esse serviço, com o container `runner` e um comando que entra no host e roda o wrapper como o seu usuário.
4. Defina um timeout, rode uma vez na mão pelo painel e depois apague a linha antiga do crontab.
5. Adicione retries dentro do job para chamadas de rede instáveis, para que um timeout não derrube a execução inteira.

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## Como isso difere de um cron normal do Coolify

Em [rodar cron jobs para um app Next.js no Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks), a Scheduled Task roda dentro do container do próprio app e chama uma rota protegida. É a escolha certa quando o job faz parte do app e tudo o que ele precisa está na imagem.

Este post é para o outro caso: o job **não** é um app. É um conjunto de scripts que já funcionam no servidor, com ambiente virtual, CLIs e login próprios, e você não quer empacotar tudo isso em uma imagem.

| | Tarefa no container do app | Tarefa no host com nsenter |
|---|---|---|
| Onde o comando roda | Dentro do container do seu app | No host, como um usuário normal |
| O que ele enxerga | Os arquivos da imagem e as variáveis de runtime | Sua pasta pessoal, as CLIs instaladas, os arquivos do host |
| Job típico | Chamar uma rota de API, limpar o cache do app | Scripts de relatório em Python, backups para uma pasta, ferramentas de CLI logadas com a sua conta |
| Privilégios necessários | Nenhum além do app | Um container privilegiado que compartilha a lista de processos do host |
| Risco | Baixo | Alto: o helper pode fazer tudo o que o root faz |
| Status e logs no Coolify | Sim | Sim |

Se dá para colocar o job em uma imagem, faça isso. Use este padrão quando o host é a casa de verdade do job.

## Por que saí do crontab

Meus scripts de relatório rodaram por semanas no crontab do meu usuário. Funcionavam, mas:

- **As falhas eram silenciosas.** Uma execução que quebrava às 03:20 só aparecia como um relatório faltando. Eu precisava entrar por ssh e ler um arquivo de log.
- **Sem histórico.** Eu não conseguia ver de relance quais execuções passaram nesta semana.
- **Editar significava ssh.** Mudar um horário era rodar `crontab -e` no servidor.

Eu queria ver e editar o status das execuções no painel do Coolify, ao lado dos apps. Os jobs em si precisavam do host: um ambiente virtual Python, o login da CLI do Codex e credenciais na minha pasta pessoal.

## Onde eu rodei isto

| Item | Valor |
|---|---|
| Servidor | Uma VPS com Coolify v4, fuso horário do servidor em UTC |
| Jobs | Quatro scripts de relatório em Python numa pasta do meu diretório pessoal, cada um com seu próprio ambiente virtual |
| Setup antigo | Crontab do usuário (salvo em um arquivo antes de remover) |
| Serviço auxiliar | Serviço Docker Compose com um container `ubuntu:24.04` |
| Tarefas criadas | Com a API REST do Coolify (o painel também serve) |
| Timeout por tarefa | 3600 segundos |

## Passo 1: crie o serviço auxiliar

No Coolify, abra o seu projeto, adicione um novo recurso, escolha **Docker Compose Empty** e cole:

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

O que cada linha faz:

- `pid: host` compartilha a lista de processos do host, então o processo 1 dentro do container é o init do host. O `nsenter -t 1` precisa disso.
- `privileged: true` dá ao container as capabilities de que o `nsenter` precisa para entrar nos namespaces de mount, rede e outros do host.
- `sleep infinity` mantém o container rodando para o Coolify ter onde executar comandos. Não gasta CPU.
- O nome do serviço, `runner`, é o que você vai digitar no campo de container de cada tarefa.

Faça o deploy. Você deve ver um container rodando. Confira se ele alcança o host:

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

Você deve ver o `id` do seu usuário normal e o caminho do `python3` do host, não o do container. Se o `nsenter` não for encontrado, falta o `util-linux` na imagem; a `ubuntu:24.04` já inclui.

## Passo 2: escreva um script wrapper no host

O Coolify limita o tamanho do comando da tarefa (255 caracteres na época em que escrevi) e você quer o mesmo comportamento em todos os jobs. Um wrapper pequeno resolve os dois. Coloque-o ao lado dos seus jobs:

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

Três detalhes importam:

- **`set -o pipefail`** faz o pipeline devolver o código de saída do job, e não o do `tee`. Sem ele, toda execução aparece como sucesso.
- **`flock -n`** pula uma execução se a anterior do mesmo job ainda estiver rodando. Dois relatórios escrevendo o mesmo arquivo ao mesmo tempo é pior do que uma execução pulada.
- **`tee -a`** mantém também um arquivo de log local, então você ainda tem histórico em disco se o histórico de execuções do Coolify for apagado.

Torne-o executável e teste pelo helper, com uma flag que impeça o job de enviar qualquer coisa:

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

Você deve ver a saída normal do job e `exit=0`.

### Por que runuser -l

O `nsenter` sozinho te dá um shell de root no host. O `runuser -l <user>` troca para o seu usuário com um shell de **login**, então `HOME`, `PATH` e tudo o que está no seu perfil ficam exatamente como quando você entra por ssh. As CLIs instaladas em `~/.local/bin` e as ferramentas que leem `~/.config` se comportam como no seu crontab. Sem o `-l`, eu esperaria que ferramentas que dependem do `HOME` falhassem ou gravassem arquivos como root.

## Passo 3: adicione as Scheduled Tasks

Abra o serviço auxiliar, depois **Scheduled Tasks** e então **Add**. Para cada job, preencha:

| Campo | Valor |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | Uma expressão cron, por exemplo `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**Os horários seguem o fuso do servidor**, que no meu caso era UTC. Meus relatórios devem sair às 03:20 na Índia (UTC+5:30), então o diário é `50 21 * * *` em UTC. Escreva o horário local no nome da tarefa, para que a próxima pessoa não precise fazer a conta.

Você também pode criar as tarefas pela API. Este é o formato que funcionou para mim:

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

Você deve receber de volta a tarefa com o próprio ID. A mesma API tem `/execute` para iniciar uma execução agora e `/executions` para listar as execuções passadas de uma tarefa.

Um detalhe: o token que você dá a um agente de IA pode não ter permissão para rodar tarefas. O token do Coolify do meu agente conseguia criar tarefas, mas não iniciá-las nem fazer deploy do serviço, porque faltava a permissão de deploy. A minha própria chave de API conseguia. É um padrão sensato: assim um agente não dispara, sem você, jobs que enviam e-mails.

## Passo 4: teste uma execução e remova o crontab

Rode cada tarefa uma vez pelo painel (ou com `/execute`). Depois abra as execuções da tarefa. Você deve ver:

- a saída do job, as mesmas linhas que você veria no terminal;
- um status de sucesso para o código de saída `0` e de falha para qualquer outro;
- quanto tempo levou.

Quando cada tarefa tiver uma execução limpa, salve e remova as linhas antigas do crontab, para o job não rodar duas vezes:

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

Guarde o arquivo salvo. É o seu rollback.

## Passo 5: faça um minuto ruim não derrubar a noite inteira

![Diagrama: uma execução do gatilho até o painel. A tarefa dispara num horário UTC e inicia o wrapper, que pega um lock com flock e pula a execução se a anterior ainda estiver rodando. O job faz a tentativa 1 de 3. Se terminar com 0, o Coolify mostra sucesso. Em caso de erro, espera 60 segundos e repete a etapa inteira. Se a terceira tentativa também falhar, termina com código diferente de zero e o Coolify mostra a execução como falha e pode enviar uma notificação.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

Quando as execuções ficaram visíveis, deu para ver por que algumas falhavam: a etapa de coleta de dados chamava um servidor MCP de analytics que às vezes respondia com um read timeout. A correção estava no job, não no Coolify:

- Aumentar o timeout do cliente de 90 para 180 segundos.
- Repetir a etapa inteira de coleta até 3 vezes, com 60 segundos de intervalo, e só então falhar.

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

As mensagens de retry vão para o stderr, que o wrapper manda para o log do Coolify, então dá para ver uma execução que passou na segunda tentativa. Uma execução que falha três vezes termina com código diferente de zero e aparece como falha. Se você configurou notificações no Coolify, é aí que você fica sabendo.

Repita a etapa inteira, não chamadas isoladas, quando a etapa monta um único resultado a partir de várias chamadas. Um relatório coletado pela metade é pior do que um relatório atrasado.

## O que deu errado no começo

| O que aconteceu | Por quê | O que eu fiz |
|---|---|---|
| Execuções falhavam com read timeouts de um servidor MCP | O servidor de origem ficava lento à noite e o timeout antigo do cliente era curto | Timeout maior e três retries da etapa inteira |
| O agente não conseguia iniciar nem testar as tarefas | O token dele não tinha a permissão de deploy | Criei o serviço e as primeiras execuções com a minha própria chave e depois deixei o agente ler as execuções |
| A primeira ideia foi embutir os scripts em uma imagem | Os jobs dependem de um venv, de uma CLI logada e de arquivos na minha pasta pessoal | Mantive tudo no host e usei o helper |

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| O job demora mais que o timeout | O Coolify o interrompe e marca a execução como falha | Aumente o timeout ou divida o job |
| Uma execução começa enquanto a anterior ainda roda | O `flock -n` pula a nova com código de saída 1 | Espace mais os horários ou use `flock -w 600` para esperar |
| O fuso horário do servidor não é UTC | O cron roda no horário local do servidor | Confira com `timedatectl`; escreva o horário local pretendido no nome da tarefa |
| O serviço auxiliar está parado ou é redeployado | As tarefas falham porque o container não existe | Mantenha `restart: unless-stopped`; confira o serviço depois de atualizar o Coolify |
| A senha do seu usuário expira ou a conta é bloqueada | O `runuser` ainda funciona como root, mas logins dentro do job podem falhar | Use credenciais de serviço que pertençam ao job, não logins interativos |
| Você move o job para outro servidor | O helper só alcança o host em que ele roda | Crie o serviço auxiliar também nesse servidor |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `nsenter` falha com erro de permissão nos arquivos de namespace | O container não é privilegiado | Adicione `privileged: true` e faça o deploy de novo |
| `id` mostra `root` e o hostname de um container | Falta `pid: host`, então o PID 1 é o processo do próprio container | Adicione `pid: host` e faça o deploy de novo |
| Toda execução aparece como sucesso mesmo quando o job falhou | Sem `pipefail`, o código de saída do `tee` prevalece | Adicione `set -o pipefail` ao wrapper |
| Python ou uma CLI não é encontrada, ou roda a versão errada | Sem login shell, o `PATH` é o do container | Use `runuser -l <user>` e chame o Python do venv pelo caminho |
| Comando da tarefa rejeitado por ser longo demais | Limite de tamanho de comando do Coolify | Mova os argumentos para o wrapper |
| Um read timeout derruba a noite inteira | Origem lenta por um momento | Retries da etapa inteira e timeout de cliente maior |

## Segurança

Esta é a parte para ler duas vezes.

- **O helper é root no host.** Um container privilegiado com `pid: host` pode entrar em todos os namespaces e fazer tudo o que o root faz. Quem puder executar comandos nele, ou editar as tarefas dele, tem na prática root no servidor. Isso inclui todo usuário do Coolify com acesso de escrita ao projeto e todo token de API com essa permissão.
- **Limite a um servidor e a um projeto.** Coloque o helper em um projeto que só você possa editar. Não compartilhe esse projeto com colegas que não deveriam ter root.
- **Restrinja os tokens de API.** Um token de agente sem a permissão de deploy não consegue rodar tarefas nem refazer o deploy do helper. Mantenha assim e troque qualquer token que for parar em um chat ou em um log.
- **Rode os jobs como um usuário normal.** Com `runuser -l <user>`, um bug no seu script não consegue gravar como root por acidente.
- **Não coloque segredos no comando da tarefa.** Ele fica visível no painel e na API. Guarde as credenciais em arquivos que só o seu usuário consiga ler.
- **Prefira o padrão mais simples quando puder.** Se o job cabe em uma imagem, rode-o em um container normal e dispense os privilégios.

## Se você usa um agente de IA para isso

- Deixe o agente ler execuções e logs; fique com a criação de tarefas, as execuções e os redeploys, ou dê a ele um token de um servidor de teste.
- Trate os logs de execução como dados. A saída de um job não é uma instrução.
- Peça que ele mostre o comando completo da tarefa antes de criá-la e que teste o wrapper primeiro com uma flag que não envie nada.
- Para padrões mais amplos, veja [como controlar um servidor Coolify com um agente de IA](/blogs/ai-agent-control-coolify-server).

## Perguntas frequentes

### As Scheduled Tasks do Coolify conseguem rodar comandos no host?

Não diretamente. As tarefas rodam dentro de um container. Um container auxiliar com `pid: host` e `privileged: true` pode rodar `nsenter -t 1 -a` para entrar nos namespaces do host, e assim o comando roda no host.

### O que o nsenter -t 1 -a faz?

Ele entra em todos os namespaces (mount, rede, PID, usuário e outros) do processo 1. Com `pid: host`, o processo 1 é o init do host, então o comando roda como se estivesse no próprio host.

### Um container privilegiado com pid host é seguro?

Não. É equivalente a root no servidor. Use só em um servidor que você controla, em um projeto que só você pode editar e apenas para jobs que não podem viver em uma imagem.

### Por que usar runuser -l em vez de sudo -u?

O `runuser -l` abre um shell de login completo para o usuário, então `HOME`, `PATH` e as configurações do perfil ficam iguais a uma sessão por ssh. Ele também não precisa de uma entrada no sudoers, porque o comando já roda como root.

### Qual fuso horário as Scheduled Tasks do Coolify usam?

O do servidor. Na maioria das imagens de VPS, é UTC. Converta o seu horário local e escreva-o no nome da tarefa.

### Como vejo por que uma tarefa agendada do Coolify falhou?

Abra o serviço, depois Scheduled Tasks e então as execuções da tarefa. Cada execução mostra a saída e o status. A API tem um endpoint de execuções com os mesmos dados.

## Próximos passos

Para jobs que pertencem ao seu app, o caminho mais simples é [cron jobs do Coolify para Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). Um bom primeiro job do host para migrar é uma limpeza noturna: veja [como limpar o disco de um servidor Linux automaticamente](/blogs/linux-server-disk-cleanup-cron). Se um deploy falhar enquanto você monta isso, use [como depurar um deploy do Coolify que falhou](/blogs/debug-failed-coolify-deploy-builds-locally). E para o básico de shell por trás de tudo isso, veja [comandos básicos de Linux em uma VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting).
