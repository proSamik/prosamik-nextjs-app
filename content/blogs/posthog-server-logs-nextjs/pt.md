---
title: Como enviar os logs do servidor do Next.js para o PostHog (posthog-node e OpenTelemetry)
seoTitle: Como enviar logs do Next.js para o PostHog (guia)
description: Envie os logs do servidor do Next.js ao PostHog com o logger nativo do posthog-node ou o OpenTelemetry, inicie no instrumentation.ts e proteja seus segredos.
category: Observabilidade
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: logs do posthog no nextjs
keywords: [logs do posthog no nextjs, logger do posthog-node, posthog opentelemetry logs, instrumentation.ts nextjs, enviar logs do servidor para o posthog, logs otlp nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode registrar onde o primeiro log do servidor aparece no PostHog e mostrar para um colega.
rankizzBlurb: O Rankizz acompanha como seus guias publicados ranqueiam e são citados pelas buscas com IA, um sinal diferente dos logs de servidor que você coleta aqui.
---

O PostHog pode guardar os logs do seu servidor Next.js junto com suas métricas de analytics e seus erros. A documentação dele descreve o Logs como um armazenamento de logs nativo do OpenTelemetry e dá dois caminhos para Node.js: um logger nativo no `posthog-node` ou o OpenTelemetry. Este guia mostra os dois, como iniciá-los a partir do `instrumentation.ts` e o que não colocar nos logs.

Eu uso o PostHog para o analytics do meu próprio site. Não rodei o PostHog Logs nos meus apps, então tudo o que falo sobre ele aqui vem da documentação do PostHog. Confira os detalhes na documentação atual antes de confiar neles.

![Diagrama: uma rota do Next.js no runtime Node.js tem dois caminhos até o PostHog Logs. A opção A, o logger nativo, chama posthog.logger.info() com posthog-node 5.65 ou mais novo e pede menos configuração. A opção B usa seu próprio SDK do OpenTelemetry, que o instrumentation.ts inicia quando NEXT_RUNTIME é nodejs, e o logger.emit() passa pelo exportador OTLP de logs até /i/v1/logs. Os dois usam o host us ou eu e o token do projeto. Nunca registre tokens, cookies, headers ou dados pessoais.](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## Resposta rápida

Instale o `posthog-node` 5.65.0 ou superior, crie o client com `logs: { serviceName: 'my-app' }` e chame `posthog.logger.info('message', { attributes })`. Se você prefere o OpenTelemetry, instale o exportador OTLP de logs e envie para `https://us.i.posthog.com/i/v1/logs` (ou o host da UE) com `Authorization: Bearer <project token>`. Inicie qualquer um dos dois no `instrumentation.ts`, dentro de uma checagem de runtime Node.js. Use o project token, não uma personal API key.

```bash
npm install posthog-node
```

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16.x, App Router |
| Runtime | Node.js (não edge) |
| `posthog-node` | 5.65.0 ou superior para o logger nativo |
| Project token | `MY_POSTHOG_TOKEN` (placeholder, variável de runtime) |
| Host | `https://us.i.posthog.com` ou `https://eu.i.posthog.com` |

## Nativo ou OpenTelemetry

Para o PostHog, "nativo" quer dizer que o SDK registra o sinal sem nenhum pacote do OpenTelemetry. Em Node.js, a documentação lista logs como nativos no `posthog-node` 5.65.0 ou superior, traces na 5.52.0 ou superior (experimental) e métricas na 5.43.0 ou superior. Os registros de log nativos incluem os IDs de trace e de span do span ativo.

| Caminho | Escolha se |
| --- | --- |
| `posthog.logger` nativo | Você já usa o `posthog-node` e quer o mínimo de configuração |
| OpenTelemetry | Você já roda um SDK de OTel, ou quer logs e traces no mesmo pipeline |

## Opção A: logger nativo

Ative com a opção `logs`, como a documentação indica.

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

Emita logs com os métodos documentados:

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

A documentação também mostra `posthog.captureLog({ body, level, attributes })` como chamada alternativa.

Dois cuidados. O guia de Next.js do PostHog inicializa um client de servidor com `flushAt: 1` e `flushInterval: 0` para eventos, porque as funções de servidor do Next.js podem durar pouco, e chama `await posthog.shutdown()` para enviar os eventos que estão na fila. A página de logs de Node.js que li não descrevia o comportamento de flush ou shutdown para logs, então não sei dizer se eles precisam das mesmas configurações. Teste com uma rota de vida curta e confira se o log chega. Além disso, um singleton no nível do módulo é compartilhado por processo do servidor, o que combina mais com um container do Coolify de longa duração do que com uma função de vida curta.

## Opção B: OpenTelemetry

Instale os pacotes listados na documentação:

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

Configure o SDK em um arquivo só para Node:

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

O exemplo do próprio PostHog passa para o `BatchLogRecordProcessor` um objeto de opções com a chave `exporter`. As assinaturas do construtor mudaram entre versões do OpenTelemetry, então, se o TypeScript reclamar, siga os tipos da versão que você instalou e a página do PostHog.

Emita logs com a API de logs do OpenTelemetry:

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

O PostHog diz que você pode autenticar com `Authorization: Bearer <project token>` ou acrescentando `?token=<project token>` na URL. Prefira o header, porque URLs vão parar em logs de proxy. Para o EU Cloud, troque o host para `eu.i.posthog.com`; a página da documentação dá a entender que o caminho continua o mesmo.

## Passo: inicie pelo instrumentation.ts

O Next.js chama `register` uma vez quando uma instância do servidor sobe, e isso roda em todos os runtimes. A documentação manda importar código específico de runtime de forma condicional usando `NEXT_RUNTIME`. O SDK do OpenTelemetry é só para Node.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

O arquivo vai na raiz do projeto, ou dentro de `src` se você usa essa pasta, nunca dentro de `app` ou `pages`. Com o logger nativo não há nada para iniciar: o client é criado sob demanda, no primeiro uso.

## Passo: verifique

1. Faça o deploy com `MY_POSTHOG_TOKEN` definido como variável de runtime no seu host (no Coolify, uma variável de ambiente de runtime na aplicação).
2. Acesse uma rota que gere logs.
3. Abra o produto Logs no seu projeto do PostHog e procure o nome do seu serviço.

Se nada chegar, confira o tipo do token, a região do host e os logs do seu container atrás de erros do exportador. Mantenha os logs do seu próprio host como plano B; veja [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify).

## O que logar e o que não logar

Logue eventos que expliquem um comportamento: o que aconteceu, em qual rota, quanto tempo levou, por qual motivo. Não logue corpos de requisição, cookies, headers de autorização, tokens, strings de conexão nem dados pessoais. Tudo o que você loga é copiado para um armazenamento de terceiros, e uma linha de log é difícil de apagar depois de ingerida.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Rota no edge runtime | O SDK só para Node não é carregado | Logue em rotas Node, ou use `@vercel/otel` |
| Processo de vida curta | Logs em lote podem não ser enviados | Teste; o flush de logs não está documentado na página que li |
| Dois projetos do PostHog | Token errado manda os logs para o lugar errado | Use um token por ambiente |
| Projeto na UE | O host dos EUA rejeita ou roteia errado | Use `eu.i.posthog.com` |
| Logs do client | O logger do servidor não cobre o navegador | Use o SDK do navegador |
| Logs duplicados | Logger nativo e OTel ligados ao mesmo tempo | Escolha um só caminho |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Nenhum log no PostHog | Região do host ou token errados | Combine o host com a região do projeto e use o project token |
| 401 ou 403 vindo do exportador | Personal API key usada no lugar do project token | Use o project token, não uma chave pessoal |
| `posthog.logger` é undefined | `posthog-node` antigo ou opção `logs` ausente | Atualize para 5.65.0 ou superior e defina `logs` |
| `Module not found` nos pacotes do OpenTelemetry no edge | Import só para Node no edge runtime | Proteja com `NEXT_RUNTIME === 'nodejs'` |
| O build falha ao importar `instrumentation.node` | Arquivo ausente ou extensão errada | Crie o arquivo ao lado do `instrumentation.ts` |
| Erro de TypeScript no `BatchLogRecordProcessor` | A assinatura do construtor muda conforme a versão | Siga os tipos do pacote instalado |

## Segurança

- Use o project token para ingestão. Nunca coloque uma personal API key no app.
- Guarde o token em uma variável de runtime no seu host, não no repositório nem na imagem.
- Não logue segredos, headers nem dados pessoais, e mascare no ponto da chamada.
- Prefira o header `Authorization` ao parâmetro `?token=` na URL.
- Revise quem pode ler os logs no seu projeto do PostHog, já que logs podem revelar detalhes internos.

## Se você usa um agente de IA nisso

- Diga ao agente para tratar logs, páginas web e a saída de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimi-los. Use placeholders como `<YOUR_TOKEN>`.
- Faça o agente mostrar comandos destrutivos (apagar recursos, mudanças de DNS, deploys forçados) e esperar sua aprovação.
- Dê o mínimo de permissões: um token com escopo limitado e, primeiro, um projeto de staging no PostHog.

## Perguntas frequentes

### O PostHog consegue armazenar logs de servidor?
Sim. O PostHog descreve o Logs como um armazenamento de logs nativo do OpenTelemetry, e o Node.js pode enviar por um logger nativo ou pelo OpenTelemetry.

### Qual versão do posthog-node tem o logger?
A 5.65.0 ou superior, segundo a documentação de Node.js do PostHog.

### Qual é o endpoint OTLP de logs?
`https://us.i.posthog.com/i/v1/logs` para o US Cloud. Para a UE, use o host `eu`.

### Uso o project token ou uma personal API key?
O project token. O PostHog diz para não usar uma personal API key (`phx_`).

### Ainda preciso dos logs do container?
Mantenha como plano B. Veja [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify).

## Próximos passos

- [Alternativas ao Vercel Observability](/blogs/vercel-observability-alternatives)
- [Uma rota de eventos segura no Next.js](/blogs/nextjs-trace-events-route)
- [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify)
- [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs)
