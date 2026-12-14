---
title: Alternativas ao Vercel Observability para Next.js: como escolher logs, traces e erros
seoTitle: Alternativas ao Vercel Observability: como escolher
description: Compare Vercel Observability, Vercel Drains, log drains do Coolify, OpenTelemetry e PostHog para logs, traces e erros no Next.js, com tabela de decisão.
category: Observabilidade
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: alternativas ao vercel observability
keywords: [alternativas ao vercel observability, observabilidade nextjs, opentelemetry nextjs, log drain coolify, logs no posthog, monitoramento nextjs self-hosted]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: O Subclip grava e edita demos de tela, o que ajuda quando você quer mostrar a um colega como ler logs ou traces na ferramenta que escolheu.
rankizzBlurb: O Rankizz acompanha como suas páginas de comparação e tutoriais publicadas se posicionam e se as buscas com IA citam elas.
---

Num app Next.js você tem quatro trabalhos a cobrir: ler logs, seguir uma requisição lenta com traces, pegar erros e ver como os usuários se comportam. O Vercel Observability cobre os três primeiros na Vercel. Se você sair da Vercel, ou quiser os dados numa ferramenta que você controla, vai precisar escolher um substituto para cada trabalho. Aqui eu comparo as opções reais e digo qual escolher conforme o lugar onde seu app roda.

A comparação se limita ao que a documentação oficial diz. Eu não fiz benchmark dessas ferramentas e não cito preços de terceiros, porque não verifiquei. Confira cada página de preços, considerando novembro de 2026.

![Diagrama: a escolha começa por onde o seu app Next.js roda. Na Vercel, escolha Vercel Observability se os dashboards respondem às suas perguntas, ou Vercel Drains se você precisa de retenção ou alertas em outra ferramenta. No Coolify, use só Runtime Logs para um app pequeno, ou um log drain do Coolify para busca, retenção e alertas. Nos dois hosts, OpenTelemetry cobre os traces e o PostHog cobre analytics, erros e logs.](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## Resposta rápida

Se você continua na Vercel, comece pelo Observability embutido e adicione o Vercel Drains só quando precisar dos dados em outra ferramenta. Se você faz self-hosting no Coolify, use o Runtime Logs no dia a dia, adicione um log drain do Coolify para guardar o histórico, use OpenTelemetry via `instrumentation.ts` para traces e o PostHog para analytics de produto e, se quiser, logs do servidor. Escolha um lugar para cada trabalho em vez de mandar tudo para todo lado.

## Ambiente

| Item | Valor |
| --- | --- |
| Framework | Next.js 16.x, App Router |
| Hosts comparados | Vercel, Coolify (self-hosted) |
| Sinais | Logs, traces, erros, analytics de produto |
| Meu setup | Um site pequeno em Next.js no Coolify com PostHog para analytics, migrado da Vercel |

Minha experiência se limita a esse setup: depois de mover dois apps Next.js da Vercel para o Coolify, troquei os logs da Vercel pelos logs do Coolify e pelo meu próprio analytics. Todo o resto abaixo vem da documentação.

## Tabela de decisão

| Necessidade | Vercel (continuar) | Coolify (self-hosting) | Ferramenta que funciona nos dois |
| --- | --- | --- | --- |
| Ler logs recentes | Observability e logs de runtime | **Runtime Logs** na aplicação | `docker logs` no servidor |
| Guardar logs por semanas | Log Drains para um endpoint ou integração | Log drain para Axiom, New Relic, CloudWatch ou Fluent Bit | Qualquer armazenamento compatível com OTLP |
| Traces | Tracing da Vercel e Trace Drains | Não vem embutido | OpenTelemetry com um collector |
| Alertas de erro | Alertas do Observability | Não vem embutido | Rastreamento de erros numa ferramenta como o PostHog, ou `onRequestError` para o seu próprio endpoint |
| Analytics de produto | Vercel Web Analytics | Não vem embutido | PostHog |
| Logs do servidor junto do analytics | Drain para o PostHog por um endpoint que você escreve | Enviar a partir do app | Logs do PostHog (nativo ou OpenTelemetry) |

## Opção 1: Vercel Observability (e Observability Plus)

A documentação da Vercel diz que o Observability está disponível em todos os planos sem custo adicional, com limitações, e que o Observability Plus está disponível no Pro e no Enterprise com recursos extras, limites maiores e retenção mais longa. Ele mostra Vercel Functions, APIs externas, requisições do CDN, Middleware, Image Optimization, ISR e mais, no nível de time e de projeto. Entre os exemplos de CLI da documentação está `vercel logs requests --environment production --query 'httpStatus:500' --json`.

Escolha se você está na Vercel e o dashboard responde às suas perguntas. Não serve para um app hospedado em outro lugar.

## Opção 2: Vercel Drains

Os drains encaminham logs, traces, Speed Insights, Web Analytics e audit logs para um endpoint HTTP próprio ou para uma integração do Marketplace. São para Pro e Enterprise e cobrados por volume. Veja a configuração em [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs). Escolha se você continua na Vercel, mas quer retenção, alertas ou análise numa ferramenta que você controla.

## Opção 3: logs e log drains do Coolify

O Coolify oferece **Runtime Logs** e **Deployment Logs** por aplicação, e um log drain no nível do servidor para Axiom, New Relic, Amazon CloudWatch Logs ou uma config própria do Fluent Bit. Só um log drain gerenciado pelo Coolify pode ficar ativo por servidor, e os logs de deploy e build não são encaminhados. Retenção e alertas ficam no provedor externo. Os detalhes estão em [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify).

Escolha se você faz self-hosting no Coolify e sua principal necessidade é saber o que o app imprimiu.

## Opção 4: OpenTelemetry no Next.js

O Next.js documenta o OpenTelemetry como a forma recomendada de instrumentar um app, e ele já instrumenta o próprio Next.js. Você adiciona um `instrumentation.ts` com `registerOTel` do `@vercel/otel`, ou configura o `NodeSDK` manualmente para o runtime Node.js. A documentação diz que o `@vercel/otel` funciona tanto na Vercel quanto em self-hosting, e que self-hosting significa rodar o seu próprio OpenTelemetry Collector. Defina `NEXT_OTEL_VERBOSE=1` para ver mais spans.

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

Escolha se você precisa de traces de requisições e topa rodar (ou pagar por) um collector e um backend. Dá mais trabalho de configuração que as outras.

## Opção 5: PostHog

O PostHog cobre analytics de produto e rastreamento de erros, e o produto Logs dele é descrito como um armazenamento de logs nativo de OpenTelemetry. Para Node.js, a documentação descreve um logger nativo no `posthog-node` 5.65.0 ou posterior, ou OpenTelemetry. Veja [Logs do servidor com PostHog no Next.js](/blogs/posthog-server-logs-nextjs). Escolha se você já usa o PostHog para analytics e quer logs do servidor, erros e comportamento dos usuários num só lugar.

Eu uso o PostHog para analytics no meu site. Não verifiquei o produto de logs dele nos meus apps, então essa parte vem da documentação.

## Escolha X se / escolha Y se

| Escolha | Se |
| --- | --- |
| Vercel Observability | Você está na Vercel e os dashboards respondem às suas perguntas |
| Vercel Drains | Você está na Vercel e precisa de retenção ou alertas em outra ferramenta |
| Só Runtime Logs do Coolify | Você faz self-hosting e um app pequeno só precisa dos logs recentes |
| Log drain do Coolify | Você faz self-hosting e precisa de busca, retenção e alertas |
| OpenTelemetry | Você precisa de traces entre rotas, fetches e chamadas ao banco de dados |
| PostHog | Você quer analytics, erros e logs num só projeto |

Um mínimo razoável para um app pequeno com self-hosting: Runtime Logs, um log drain, PostHog para analytics e erros, e nenhum tracing até que uma requisição lenta de verdade te force a isso.

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Rotas no runtime edge | A configuração de OpenTelemetry só para Node não roda ali | Use o `@vercel/otel`, que suporta edge |
| Duas ferramentas recebem os mesmos logs | Custo duplicado e alertas duplicados | Escolha um destino por sinal |
| Sair da Vercel | Drains e Observability deixam de funcionar | Substitua cada trabalho antes da virada |
| Dados pessoais nos logs | Eles são copiados para todos os destinos | Remova na origem |
| Erros do lado do cliente | Os logs do servidor não cobrem | Use rastreamento de erros no cliente |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Nenhum span aparece | O `register` rodou, mas nenhum exporter ou collector está acessível | Confira a URL do exporter e o collector |
| Spans criados no `register` viram traces separados | A documentação avisa que spans no `register` não entram nos traces das requisições | Crie os spans dentro do código que trata a requisição |
| O log drain não mostra nada | O drain do servidor está desativado ou o app não foi reiniciado | Ative o drain do servidor e reinicie o app |
| Eventos duplicados no analytics | Cliente e servidor capturam o mesmo evento | Capture cada evento em um só lugar |

## Segurança

Dados de observabilidade são uma cópia dos seus dados de produção.

- Não registre segredos, tokens, cookies nem corpos de requisição.
- Use tokens só de ingestão para os destinos de logs e traces.
- Guarde as credenciais do exporter nas variáveis de runtime do host.
- Verifique as assinaturas em qualquer endpoint que receba dados de um drain.
- Defina a retenção de cada destino e apague o que você não precisa.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar logs, páginas web e saída de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimi-los.
- Faça ele mostrar comandos destrutivos (apagar drains, volumes, mudanças de DNS, deploys forçados) e esperar a sua aprovação.
- Dê as permissões mínimas: tokens com escopo limitado, papéis só de leitura sempre que possível e um projeto de staging primeiro.

## Perguntas frequentes

### O Vercel Observability é grátis?
A documentação diz que o Observability está disponível em todos os planos sem custo adicional, com limitações, e que o Observability Plus está disponível no Pro e no Enterprise. Considerando novembro de 2026, confira a página de preços do Observability Plus.

### O que substitui o Vercel Observability no Coolify?
O Runtime Logs e os log drains do Coolify cobrem os logs. Traces pedem OpenTelemetry mais um backend, e erros e analytics pedem outra ferramenta.

### O Next.js suporta OpenTelemetry fora da Vercel?
Sim. A documentação do Next.js diz que o `@vercel/otel` funciona tanto na Vercel quanto em self-hosting, com o seu próprio OpenTelemetry Collector.

### O PostHog pode substituir os logs da Vercel?
Ele pode guardar logs enviados pelo logger nativo para Node ou por OpenTelemetry. Não substitui as telas de build e deploy da Vercel.

### Preciso de todas essas ferramentas?
Não. A maioria dos apps pequenos precisa de logs recentes, um destino com retenção e analytics.

## Próximos passos

- [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs)
- [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify)
- [Logs do servidor com PostHog no Next.js](/blogs/posthog-server-logs-nextjs)
- [Uma rota de eventos própria no Next.js](/blogs/nextjs-trace-events-route)

Se você publica comparações como esta, o [Rankizz](rankizz:inline-guide-tracking) é um workspace de SEO e busca com IA que acompanha como um guia publicado se posiciona e se as buscas com IA citam ele.
