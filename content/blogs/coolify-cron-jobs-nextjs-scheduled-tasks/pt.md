---
title: Como rodar cron jobs de um app Next.js no Coolify (Scheduled Tasks)
seoTitle: Cron jobs no Next.js com Coolify (Scheduled Tasks)
description: Troque os crons da Vercel pelas Scheduled Tasks do Coolify no Next.js: comando de 255 caracteres, rota com bearer token, testes, logs e um cron local.
category: Deploy
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: cron job no coolify
keywords: [cron job no coolify, coolify scheduled tasks, cron nextjs coolify, alternativa ao vercel cron, tarefa agendada docker node fetch]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então você captura um clipe limpo de uma Scheduled Task rodando, para um runbook ou para um colega.
rankizzBlurb: O Rankizz acompanha como suas páginas publicadas ranqueiam e são citadas pela busca com IA, com API REST e servidor MCP para relatórios agendados.
---

Um cron da Vercel não roda no Coolify. O substituto é uma Scheduled Task: um comando que roda dentro do container do seu app, seguindo um agendamento cron. Aqui eu mostro a configuração exata que uso num site Next.js que tinha um cron no `vercel.json`: um comando curto com `node -e fetch` que chama uma rota protegida dentro do mesmo container.

Você precisa de um app Next.js já no ar no Coolify, da rota que quer agendar e de um segredo para protegê-la.

![Diagrama: um Scheduled Task do Coolify com frequência 0 */4 * * * e timeout de 300 segundos roda dentro do container do app Next.js, sem docker exec. Lá, um comando node -e "fetch(...)" com menos de 255 caracteres chama /api/cron/<job> em 127.0.0.1:PORT com um bearer token, e a rota confere com timingSafeEqual. Exit 0 é sucesso e exit 1 uma execução com falha. Quem chamar pela internet sem o token recebe 401. Notas: os crons do vercel.json nunca rodam no Coolify, e escolha o container do app, não o do PostgreSQL.](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## Resposta rápida

No Coolify, abra a aplicação, vá em Scheduled Tasks e crie uma tarefa. Use uma expressão cron como frequência, escolha o container da aplicação (não o do banco de dados) e use um comando curto o bastante para caber no limite de 255 caracteres do Coolify. O comando chama sua rota em `127.0.0.1` com um bearer token e sai com código diferente de zero em caso de falha.

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16.x, route handler do App Router |
| Node.js | 22 ou mais novo no container |
| Host | Coolify (self-hosted) |
| Build pack | Railpack ou Dockerfile, qualquer um funciona |
| Nome do segredo | `MY_CRON_TOKEN` (placeholder, defina como variável de runtime) |
| Rota | `/api/cron/<job>` (placeholder) |

## Crons da Vercel versus Scheduled Tasks do Coolify

Na Vercel, uma entrada `crons` no `vercel.json` faz a plataforma chamar um caminho do seu deploy. O meu era assim: caminho `/api/cron/<job>`, agendamento `0 */4 * * *`. Esse arquivo só é lido pela Vercel, então depois da migração ele não faz nada, e não avisa.

O Coolify funciona de outro jeito. Uma Scheduled Task executa um comando dentro de um container. A documentação do Coolify diz para não incluir `docker exec`, porque o Coolify entra no container selecionado antes de rodar o comando. Ou seja, sua tarefa não é uma chamada HTTP de fora. É um comando executado dentro do app, que depois chama o próprio app.

Por isso a rota precisa da própria proteção. A tarefa chama por loopback, mas essa mesma rota continua acessível pela internet através do seu domínio, a não ser que você a proteja.

## Passo 1: proteja a rota

Crie um route handler que rejeite tudo que não tenha o bearer certo. Compare em tempo constante, para a verificação não vazar informação pelo tempo de resposta.

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

Três detalhes importam. O `timingSafeEqual` lança um erro se os buffers têm tamanhos diferentes, então a checagem de tamanho vem primeiro. Se `MY_CRON_TOKEN` não estiver definido, a rota devolve 401 para todo mundo, então uma variável ausente falha de forma segura. E `dynamic = 'force-dynamic'` impede o Next.js de fazer cache da resposta.

Defina `MY_CRON_TOKEN` no Coolify como variável de ambiente de runtime. Use um valor aleatório e longo. Nunca faça commit dele.

## Passo 2: crie a Scheduled Task

Na aplicação, abra Scheduled Tasks e adicione uma:

| Campo | Valor | Por quê |
| --- | --- | --- |
| Name | Sync external data | Aparece no histórico de execuções |
| Frequency | `0 */4 * * *` | A cada quatro horas, em ponto |
| Timeout (seconds) | `300` | Sua rota precisa terminar dentro desse tempo |
| Container name | O container da aplicação | Não o do PostgreSQL |
| Command | A linha `node -e` de cima | Menos de 255 caracteres |

Escolher o container errado é o erro mais comum. Se você selecionar o do banco de dados, não existe app na porta 3000 ali e o comando falha.

A documentação do Coolify diz que o agendamento segue o fuso horário do servidor que executa o recurso, então confira o fuso do seu servidor antes de contar com um horário específico. A mesma documentação descreve o timeout em segundos, com 300 como padrão.

## O comando, parte por parte

O Coolify limita o comando de uma tarefa agendada a 255 caracteres, por isso o comando é compacto. Aqui está cada pedaço.

| Parte | O que faz |
| --- | --- |
| `node -e "..."` | Roda um script de uma linha. O Node já está na imagem. |
| `fetch(...)` | O fetch nativo do Node. Não precisa de pacote. |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | Chama o app por loopback dentro do mesmo container, na porta dele. |
| `'/api/cron/<job>'` | A rota protegida. |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | Envia o segredo a partir do env de runtime, então ele nunca fica no texto do comando. |
| `console.log(await r.text())` | Imprime o corpo da resposta, que vai parar no log da tarefa. |
| `process.exit(r.ok?0:1)` | Sai com 0 num 2xx e com 1 nos outros casos. O Coolify marca uma saída diferente de zero como execução com falha. |

Eu uso `node -e` com `fetch` em vez de `curl` por um motivo. A imagem de runtime enxuta pode não ter o curl, e eu não quero adicionar um pacote só para o cron. O Node com certeza está lá, porque o app roda nele.

Como o segredo é lido de `process.env` dentro do container, ele não aparece na definição da tarefa no Coolify. Isso é melhor do que colar o token no comando.

## Passo 3: teste na mão

A documentação do Coolify recomenda usar o Execute Now na tarefa para validar o comando e o container. Faça isso primeiro. Você deve ver o corpo da resposta no log e um status de sucesso.

Você também pode rodar o mesmo comando no shell do servidor. Aqui o `docker exec` serve, porque você está no host, e não no campo de tarefa do Coolify.

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

Saída esperada em caso de sucesso:

```text
{"status":"ok"}
exit code: 0
```

Agora confira se a proteção funciona. Chame a rota de fora, sem cabeçalho:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

Esperado: `401`. Se aparecer `200`, sua rota não está checando o token.

## Lendo logs e falhas

Cada execução fica registrada no histórico da tarefa. Uma execução é bem-sucedida quando o comando sai com 0. Como o comando sai com 1 em qualquer resposta que não seja 2xx, uma rota que recusa a chamada ou quebra aparece como falha.

A documentação do Coolify também diz que uma execução é ignorada quando a tarefa está desativada, a aplicação não está rodando ou o servidor não está funcional, e que ela falha se o comando passar do timeout. Execuções ignoradas não contam como falha, então não dependa só do histórico para algo crítico. Adicione seu próprio sinal dentro da rota, como uma linha de log ou uma linha numa tabela.

## Frequência e timeout

Use uma expressão cron padrão de cinco campos. Alguns exemplos:

| Expressão | Significado |
| --- | --- |
| `0 */4 * * *` | A cada quatro horas, em ponto |
| `*/15 * * * *` | A cada 15 minutos |
| `0 3 * * *` | Todo dia às 03:00, horário do servidor |

Coloque o timeout acima da execução realista mais longa. Se o seu job pode demorar mais que o timeout, divida o trabalho em lotes que terminem rápido, ou faça a rota iniciar um job em segundo plano e responder na hora.

## Um segundo exemplo: limpeza diária de cache local (só para desenvolvimento local)

Este não tem nada a ver com o Coolify. É uma entrada de cron no meu próprio Mac que limpa os caches de desenvolvimento do Next.js uma vez por dia. Incluí aqui porque o padrão do script seguro é reaproveitável. Não rode isso num servidor.

A linha do crontab executa um script todo dia às 04:00 e grava o log num arquivo:

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

O script apaga só `.next/cache` e `.next/dev/cache`. Ele nunca remove o `.next` em si nem qualquer arquivo de código.

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

Por que esse formato é seguro:

- `set -eu` para nos erros e nas variáveis não definidas.
- A raiz vem do caminho do script, não do diretório atual de quem chama.
- A checagem do `package.json` se recusa a rodar no lugar errado.
- `rm -rf` aponta para dois caminhos fixos e nada montado a partir de entrada do usuário.
- Uma execução que falha é inofensiva. A do dia seguinte cobre.

O alerta do macOS: o cron não roda enquanto o Mac está em repouso e não recupera depois. Se o Mac estiver dormindo às 04:00, a limpeza daquele dia simplesmente é pulada. Para limpar cache, tudo bem.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Comando com mais de 255 caracteres | O Coolify impõe um limite de 255 caracteres no comando | Encurte, ou mova a lógica para a rota |
| Container errado selecionado | Conexão recusada, a execução falha | Selecione o container do app |
| `MY_CRON_TOKEN` não definido | A rota devolve 401 sempre | Defina como variável de runtime e faça novo deploy |
| O app está fora do ar durante uma execução | A execução é ignorada | Coloque alertas no app, não na tarefa |
| O job passa do timeout | A execução falha | Aumente o timeout ou divida o trabalho em lotes |
| Duas execuções se sobrepõem | As duas chamam a rota | Deixe a rota idempotente ou use um lock no banco |
| O container reinicia no deploy | Uma execução pode ser perdida | Faça o job ser seguro se rodar atrasado ou duas vezes |
| O fuso do servidor é diferente do seu | Roda num horário inesperado | Confira o fuso horário do servidor |

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| A tarefa falha com `ECONNREFUSED` | Container errado, ou o app não está nessa porta | Escolha o container do app e confira o `PORT` |
| O log da tarefa mostra `Unauthorized` | O token no env não bate com a checagem da rota | Garanta que a mesma variável de runtime alimenta os dois |
| Código de saída 1, corpo vazio | A rota lançou erro antes de responder | Leia os logs do container do app para ver o stack trace |
| A tarefa parece nunca rodar | Tarefa desativada, ou app parado | Ative, suba o app e use o Execute Now |
| O `docker exec` funciona, a tarefa falha | O campo da tarefa tem `docker exec` ou aspas estranhas | Coloque só o comando `node -e` no campo |
| A rota devolve 200 para chamadas anônimas | Proteção ausente ou errada | Reveja o handler e teste de novo com `curl` |
| Comando rejeitado por ser longo demais | Mais de 255 caracteres | Use a forma compacta de cima |

## Segurança

A rota é pública na internet, então o token é a única coisa que a protege.

- Guarde o token numa variável de runtime no Coolify. Não coloque no repositório, na imagem nem no texto do comando.
- Use um valor aleatório e longo, e troque se ele vazar algum dia.
- Compare em tempo constante e falhe de forma segura quando a variável estiver ausente.
- Não registre o token nem o cabeçalho Authorization nos logs.
- Devolva um 401 simples, sem detalhes. Não exponha informação interna no corpo dos erros.
- Mantenha as permissões do job pequenas. Se ele só lê e escreve numa tabela, dê ao usuário do banco acesso só a essa tabela.

## Se você usa um agente de IA nisso

Um agente pode rascunhar a rota e o comando, mas siga estas regras.

- Diga ao agente para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole o token no chat, e não deixe o agente imprimir. Use `<YOUR_TOKEN>` em tudo que você compartilhar.
- Faça o agente mostrar os comandos destrutivos, incluindo o script com `rm -rf` e qualquer coisa no servidor, e esperar sua aprovação.
- Dê a ele o mínimo de permissões, começando por um projeto de staging.

## Perguntas frequentes

### Os cron jobs da Vercel funcionam no Coolify?
Não. A entrada `crons` do `vercel.json` só é lida pela Vercel. No Coolify você cria uma Scheduled Task que executa um comando dentro do seu container.

### Qual é o limite do comando de uma scheduled task no Coolify?
255 caracteres. Por isso o comando usa uma chamada compacta de `node -e` com `fetch`.

### Por que usar node em vez de curl?
O Node sempre está numa imagem de Next.js, já o curl pode não estar. Com o `fetch` você evita instalar um pacote só para o cron.

### Qual container devo escolher?
O container principal da aplicação Next.js. Não escolha o do banco de dados.

### Como sei que uma tarefa falhou?
A execução falha quando o comando sai com código diferente de zero. O comando sai com 1 quando a rota devolve qualquer coisa que não seja 2xx, então um 401 ou um 500 aparece como execução com falha no histórico da tarefa.

## Próximos passos

- A migração completa: [Migrar um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Adicione um healthcheck para deploys seguros: [Healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Outra rota protegida no mesmo app: [Fazer deploy de um servidor MCP no Next.js com Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Se você documenta runbooks com clipes de tela, o [Subclip](subclip:inline-runbook-clip) pode gravar a tarefa rodando, e o editor com IA dele limpa a gravação.
