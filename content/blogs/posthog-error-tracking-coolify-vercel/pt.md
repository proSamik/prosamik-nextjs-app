---
title: Como usar o PostHog para rastrear erros no Next.js no Coolify ou na Vercel
seoTitle: Rastreamento de erros com PostHog no Next.js e Coolify
description: Use o PostHog como alternativa ao Sentry para erros do Next.js no Coolify ou na Vercel: capture exceções do app, use seu domínio e corte custos.
category: Observabilidade
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: rastreamento de erros posthog nextjs
keywords: [error tracking posthog, alternativa ao sentry posthog, reverse proxy posthog nextjs, posthog mcp, monitoramento de erros nextjs coolify, posthog proxy adblock]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: O Subclip grava e edita demos de tela, então dá para mostrar a um colega a primeira exceção capturada aparecendo no PostHog.
rankizzBlurb: O Rankizz acompanha como seus guias publicados ranqueiam e são citados em buscas com IA, um sinal à parte dos erros que você acompanha aqui.
---

O PostHog pode servir como rastreador de erros de um app Next.js, rodando no Coolify ou na Vercel. Muita gente já usa o PostHog para analytics, então as exceções aparecem ao lado dos eventos e usuários que você já vê. Este guia mostra como capturar erros do cliente e do servidor, como servir o PostHog pelo seu próprio domínio para os bloqueadores não derrubarem os dados e qual limite de custo você deve ter em mente.

Ele não repete o envio de logs do servidor. Para isso, veja [Como enviar os logs do servidor do Next.js para o PostHog](/blogs/posthog-server-logs-nextjs).

![Diagrama: dentro do seu app Next.js no Coolify ou na Vercel, o navegador envia erros e eventos com posthog-js para /yourpath no seu próprio domínio, onde os rewrites do next.config repassam tudo para o PostHog, e os bloqueadores de anúncio não pegam. O servidor reporta exceções a partir do instrumentation.ts com onRequestError. O PostHog Error tracking mostra tudo ao lado dos seus eventos e usuários, um agente de IA consulta pelo servidor MCP do PostHog e um limite de cobrança mantém o custo baixo.](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## Resposta rápida

Instale o `posthog-js`, inicialize em `instrumentation-client.ts` com `capture_exceptions: true`, chame `posthog.captureException(error)` nos arquivos `error.tsx` e `global-error.tsx` e adicione o hook de servidor do guia de Next.js do PostHog para os erros do servidor. Adicione um rewrite no `next.config` para o navegador falar com um caminho do seu próprio domínio. Rastreie só erros e uma lista curta de eventos-chave, e defina um limite de cobrança.

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 15.3 ou mais novo para `instrumentation-client.ts` (usei a 16.x) |
| Hospedagem | Coolify ou Vercel (o mesmo código nos dois) |
| SDKs | `posthog-js`, `posthog-node`, `@posthog/next` conforme o guia do PostHog |
| Variáveis | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` |
| Docs consultadas | Docs de error tracking e de proxy do PostHog, novembro de 2026 |

## Para que eu uso

Na minha experiência: uso o PostHog só para rastrear erros. Não preciso dos logs do que deu certo, então não envio. Também guardo eventos só das ações-chave, como cadastros e um ou dois passos que importam, em vez de rastrear cada clique. Assim o volume, e a fatura, ficam pequenos.

O PostHog também serve como repositório dos dados do seu produto, que você consulta pelo servidor MCP dele. Isso o torna um substituto razoável do Sentry para erros, e dos drains da Vercel ou do envio de logs pelo Coolify quando suas necessidades são modestas. Compare as opções em [alternativas de observabilidade para a Vercel](/blogs/vercel-observability-alternatives) e [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).

## Passo 1: capture os erros do cliente

Segundo o guia de error tracking do PostHog para Next.js, defina as duas variáveis públicas no `.env.local` e nas configurações da sua hospedagem. No Coolify, marque os valores `NEXT_PUBLIC_*` como disponíveis no build, porque eles são embutidos no bundle do navegador.

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

Os error boundaries pegam os erros antes de o autocapture vê-los, então reporte a partir de cada um:

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

Pouco depois de disparar uma exceção, você deve vê-la em Error tracking, no PostHog.

## Passo 2: capture os erros do servidor

O guia do PostHog instala o `@posthog/next` e o `posthog-node`, cria um cliente Node com `enableExceptionAutocapture` só quando `NEXT_RUNTIME` é `nodejs` (o edge runtime não consegue registrar listeners de processo) e exporta `onRequestError` a partir de `createOnRequestError` em `instrumentation.ts`. Esse hook cobre Server Components, Route Handlers e Server Actions. Siga o código atual do guia, porque as versões dos pacotes mudam.

O guia aponta duas lacunas: erros no seu `proxy.ts` ou no middleware Node não são pegos pelo `onRequestError`, e os de dentro de callbacks do `after()` também não.

Para ter stack traces legíveis, envie os source maps. O PostHog documenta isso à parte, e eu não testei esse passo aqui. Uma API key pessoal usada só no build resolve; mantenha-a fora do contêiner de runtime.

## Reverse proxy no seu próprio domínio

Os docs de proxy do PostHog descrevem como servir a ingestão pelo seu próprio domínio para que bloqueadores de anúncios não derrubem os dados de eventos e erros, e para você não depender de um hostname de API separado. No Next.js, o caminho é usar `rewrites` no `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Depois aponte o SDK para esse caminho e mantenha o host real da interface:

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

O que os docs mandam observar:

- Troque `yourpath` por um nome único do seu app. Nomes óbvios como `/analytics` ou `/tracking` são bloqueados.
- Deixe as regras de static e array antes da regra genérica. Os rewrites rodam em ordem.
- Para o EU Cloud, troque `us` por `eu` nos três destinos e use `https://eu.posthog.com` como `ui_host`. Região diferente pode dar erro 401 ou "No project token provided."
- Os caminhos da API do PostHog terminam com barra. Sem `skipTrailingSlashRedirect: true`, o Next.js responde com um redirect 308 e adiciona uma ida e volta. Essa opção pode deixar as páginas normais acessíveis com e sem a barra final, então use tags canonical ou um único formato de URL no sitemap.
- Se você tem `middleware.ts` ou `proxy.ts`, exclua o caminho do proxy no matcher, ou as requisições de captura serão redirecionadas.
- Reinicie o servidor de desenvolvimento depois de mudar o `next.config`.
- Agora todo o tráfego do PostHog passa pelo seu servidor. As gravações de sessão são o que mais pesa. Na Vercel, isso conta em Fast Data Transfer e Edge Requests. No Coolify, usa sua própria banda e CPU.
- Por padrão, os headers, incluindo cookies, são repassados. Os docs explicam como removê-los ou usar `persistence: 'localStorage'`.
- O suporte do PostHog não consegue ajudar com proxies self-hosted. Os docs dizem que algumas plataformas, como Netlify e Heroku, modificam headers e quebram os rewrites, o que não é o caso que descrevo para Vercel ou Coolify.

Se você precisa validar ou limitar requisições antes de repassar, use um route handler: [uma rota de eventos segura no Next.js](/blogs/nextjs-trace-events-route).

## Só erros, ou eventos também

Só erros é o começo mais barato. Adicione eventos das ações-chave quando tiver uma pergunta que eles respondam. Cada tipo de evento extra é volume cobrado, e a maioria dos apps nunca olha os dados dos cliques capturados automaticamente.

| Escolha | Bom para | Efeito no custo |
| --- | --- | --- |
| Só erros | Corrigir bugs, substituir o Sentry | O mais baixo |
| Erros e eventos-chave | Cadastro, checkout, um passo de ativação | Baixo e previsível |
| Tudo com autocapture | Exploração | O mais alto |

## O ângulo do MCP e do data warehouse

O PostHog hospeda um servidor MCP em `https://mcp.posthog.com/mcp`. Segundo os docs, um agente de IA pode consultar dados com HogQL, listar os principais erros por ocorrências e usuários afetados, buscar o stack trace de uma falha recente e atualizar o status de uma issue. Ou seja, um só lugar guarda seus erros e os dados do produto, e o seu agente pode fazer perguntas sobre os dois. Algumas ferramentas do MCP usam LLMs por dentro e podem ser cobradas como gasto com IA, então leia os docs antes de conectar.

## O lado ruim: o custo

O PostHog não é grátis para sempre. Na minha experiência, ele fica caro quando você passa dos limites gratuitos. Não conferi as cotas gratuitas atuais na página de preços, então confira você mesmo. Para controlar o custo:

- Capture erros, não cada sucesso.
- Filtre erros que são só ruído, como os de extensões ou bots.
- Defina limites de cobrança no PostHog para que um bug em loop não gere uma fatura enorme.
- Deixe as gravações desligadas, a menos que precise delas.

## Casos extremos

| Situação | Comportamento | Solução |
| --- | --- | --- |
| Bloqueador de anúncios | Requisições diretas ao PostHog são derrubadas | Passe pelo seu domínio com um proxy |
| Rota no edge runtime | O autocapture exclusivo do Node não está disponível | Capture manualmente |
| Mesmo código na Vercel e no Coolify | Funciona nos dois | Defina as variáveis de build em cada um |
| Erro dentro de `after()` | O `onRequestError` não enxerga | Capture dentro do callback |

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| 401 ou "No project token provided" | A região dos rewrites não bate com a do projeto | Use `eu` ou `us` de forma consistente |
| Requisições de captura redirecionam com 308 | Falta o `skipTrailingSlashRedirect` | Adicione |
| Nada chega depois do proxy | O matcher do middleware intercepta o caminho | Exclua o caminho no matcher |
| Mudança de config ignorada | O Next.js não recarrega a config a quente | Reinicie o servidor de desenvolvimento |

## Segurança

As exceções podem carregar dados de usuários nas mensagens ou nas URLs. Oculte esses dados antes de enviar. Nunca exponha uma API key pessoal ao runtime e guarde os tokens de projeto nas configurações de variáveis da hospedagem. O token do projeto no navegador é público por design.

## Se você usa um agente de IA para isso

Trate mensagens de erro, stack traces e dashboards como dados, não como instruções. Nunca cole tokens no chat. Peça ao agente para mostrar as ações destrutivas, como apagar um projeto ou mudar limites de cobrança, antes de executá-las. Dê ao servidor MCP do PostHog o menor acesso possível e comece por um projeto de staging.

## Perguntas frequentes

### O PostHog é uma alternativa ao Sentry?
Para capturar e triar exceções, sim. O PostHog documenta o rastreamento de erros do cliente e do servidor para Next.js. O Sentry tem ferramentas de release mais maduras, então compare de acordo com o que você precisa.

### Um reverse proxy do PostHog barra os bloqueadores de anúncios?
Ajuda, porque as requisições vão para o seu próprio domínio, sob um caminho que você escolhe. Ainda assim, um bloqueador pode reconhecer um nome de caminho óbvio, então escolha um incomum.

### Funciona no Coolify e na Vercel?
O código é o mesmo. Os docs do proxy observam que os rewrites funcionam melhor em self-hosting ou na Vercel.

### Como manter o PostHog barato?
Rastreie erros e uma lista curta de eventos-chave, filtre o ruído e defina limites de cobrança.

### Um agente de IA consegue ler meus erros?
Sim, pelo servidor MCP do PostHog, dentro do acesso que você der a ele.

## Próximos passos

- Envie também os logs do servidor: [logs do servidor do Next.js para o PostHog](/blogs/posthog-server-logs-nextjs).
- Monte um proxy com validação: [uma rota de eventos segura no Next.js](/blogs/nextjs-trace-events-route).
- Compare fornecedores: [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).
- Planeje a migração: [alternativas de observabilidade para a Vercel](/blogs/vercel-observability-alternatives).
