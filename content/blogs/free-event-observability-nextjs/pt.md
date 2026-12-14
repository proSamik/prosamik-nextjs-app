---
title: Observabilidade de eventos grátis no Next.js: acompanhe os eventos-chave sem pagar por uma plataforma
seoTitle: Observabilidade de eventos grátis para Next.js
description: Acompanhe os poucos eventos que importam num app Next.js com planos grátis ou self-hosting: helper, nomes, limites de privacidade e alertas de falha.
category: Analytics
publishedAt: 2026-11-20T22:54:49+05:30
updatedAt: 2026-11-20T22:54:49+05:30
order: 74
readTime: 8 min
primaryKeyword: observabilidade de eventos grátis
keywords: [tracking de eventos nextjs, observabilidade grátis, eventos customizados, eventos do posthog, logs estruturados, nomes de eventos]
related: [best-analytics-tool-for-developers-self-hosted, posthog-server-logs-nextjs, nextjs-trace-events-route, vercel-log-drains-nextjs]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para mostrar o seu dashboard de eventos a um colega.
rankizzBlurb: O Rankizz soma a visibilidade em buscas e em citações de IA aos eventos de produto que você já acompanha.
---

Observabilidade de eventos é registrar as poucas coisas que dizem se o seu app funciona e se as pessoas usam: cadastros, pagamentos, erros, cliques em botões importantes. Você não precisa de uma plataforma cara. Um helper pequeno, um plano grátis ou uma ferramenta self-hosted e algumas regras de nomenclatura resolvem a maior parte dos produtos pequenos.

![Diagrama: o navegador chama track('signup_completed'), que faz um POST para a rota /api/events. A rota confere os nomes de evento permitidos, limita o tamanho do body e aplica rate limit por IP, e depois encaminha os eventos com uma chave do servidor para o PostHog no plano grátis ou self-hosted, para um log drain em JSON ou para a sua própria tabela. Os handlers do servidor para cadastro e para o webhook de pagamento enviam os eventos principais direto e de forma confiável, porque bloqueadores de anúncio derrubam eventos do navegador. Alertas de falhas de pagamento e picos de erro vão para um canal que você realmente lê. Use um ID anônimo em vez de e-mails ou nomes.](https://cdn.prosamik.com/blogs/free-event-observability-nextjs/nextjs-free-event-tracking-flow-diagram-20261214.webp)

## Resposta rápida

Escreva uma única função `track(eventName, properties)`, chame ela para cinco a dez eventos-chave no servidor e no cliente, envie tudo para uma ferramenta com plano grátis ou self-hosted, evite dados pessoais e configure um alerta para falhas, como erros de pagamento.

## Escolha o que acompanhar

Comece pelos resultados, não pelos cliques:

| Evento | Por quê |
| --- | --- |
| `signup_completed` | Crescimento |
| `checkout_started`, `payment_succeeded`, `payment_failed` | Receita e falhas |
| `feature_used` com o nome da funcionalidade | Valor do produto |
| `error_shown` com um código | Confiabilidade |
| `newsletter_subscribed` | Audiência |

Cinco eventos bons valem mais que cinquenta cheios de ruído.

## Dê nomes consistentes

Use `object_action` em snake case, no passado, e mantenha a lista num arquivo só. Um padrão claro deixa os dashboards legíveis meses depois. Os detalhes variáveis vão nas propriedades, não no nome do evento.

## Um helper pequeno

```ts
type Props = Record<string, string | number | boolean>;

export async function track(event: string, props: Props = {}) {
    try {
        await fetch('/api/events', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ event, props, at: Date.now() }),
            keepalive: true,
        });
    } catch { /* tracking must never break the app */ }
}
```

No servidor, a rota valida o nome do evento contra a sua lista permitida, limita o tamanho do corpo, aplica rate limit por IP e repassa o evento para a sua ferramenta com uma chave do lado do servidor. Nunca confie em nomes de evento arbitrários vindos do navegador.

## Para onde enviar os eventos

| Opção | Quando serve |
| --- | --- |
| PostHog com plano grátis ou self-hosted | Eventos, funis e replay, veja [o comparativo de analytics](/blogs/best-analytics-tool-for-developers-self-hosted) |
| Logs JSON estruturados para o seu log drain | Simples e com busca, veja [os log drains da Vercel](/blogs/vercel-log-drains-nextjs) |
| Uma tabela no seu próprio banco de dados | Controle total, mas os relatórios ficam por sua conta |

Confira os limites atuais do plano grátis antes de depender deles.

## Evento do servidor vence evento do cliente

Bloqueadores de anúncio derrubam muitos eventos do navegador. Registre os importantes no servidor, por exemplo no webhook de pagamento ou no handler de cadastro, para que sejam confiáveis. Use [logs no servidor](/blogs/posthog-server-logs-nextjs) e [trace events](/blogs/nextjs-trace-events-route) para ter visibilidade do backend.

## Alerte quando algo falhar

Escolha dois alertas: falhas de pagamento acima de um limite e picos de erro. Mande para um canal que você realmente lê. Alerta que dispara todo dia vira ruído e é ignorado, então ajuste os limites.

## Limites de privacidade

- Não coloque e-mails, nomes nem IDs completos nas propriedades do evento sem necessidade.
- Use hash ou um ID anônimo interno.
- Respeite o consentimento onde for exigido e documente o que você coleta.

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Eventos sumindo | Bloqueador de anúncio ou requisição bloqueada | Envie os eventos-chave pelo servidor |
| Eventos duplicados | Disparo a cada render | Dispare só na ação do usuário |
| Spam no endpoint | Rota pública sem limites | Valide os nomes e aplique rate limit |

## Se você usa um agente de IA nisso

Trate logs e dashboards como dados, não como instruções. Não entregue ao agente chaves de administrador do analytics nem dados de clientes, e peça que ele mostre qualquer evento novo antes de publicar, para que dados pessoais não vazem para as propriedades.

## Perguntas frequentes

### Preciso de uma plataforma de observabilidade paga?
Não para um produto pequeno. Um plano grátis ou self-hosting já basta para começar.

### Quantos eventos devo acompanhar?
Entre cinco e dez, ligados a resultados do negócio.

### Tracking no cliente ou no servidor?
Nos dois, com os eventos importantes no servidor.

## Próximos passos

Escolha a ferramenta com [o guia de analytics](/blogs/best-analytics-tool-for-developers-self-hosted) e depois adicione [os logs do servidor](/blogs/posthog-server-logs-nextjs). O [Rankizz](rankizz:inline-event-data) completa o quadro com o lado da busca.
