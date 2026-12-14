---
title: Como configurar Vercel Log Drains em um app Next.js (com receptor assinado)
seoTitle: Como configurar Vercel Log Drains em um app Next.js
description: Configure um Log Drain da Vercel, crie um route handler no Next.js que verifica o x-vercel-signature, faça o parse do NDJSON e controle o custo com sampling.
category: Observabilidade
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, endpoint de log drain da vercel, logs da vercel externos, sampling vercel drains]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então você consegue registrar um passo a passo limpo do fluxo de Add Drain para um colega.
rankizzBlurb: O Rankizz acompanha como seus guias publicados ranqueiam e são citados pela busca com IA, útil se você mantém páginas técnicas de how-to.
---

Um Log Drain da Vercel envia os logs dos seus deployments para um endpoint HTTP que você controla, para você guardar, pesquisar e criar alertas fora da Vercel. Este guia cobre a configuração, um route handler do Next.js que recebe os logs e verifica a assinatura, e os controles de custo que a Vercel documenta. Escrevi como contraparte de sair da Vercel: o recurso Drains é uma das coisas que deixam de existir quando você migra para self-hosting, e é por isso que os posts de alternativas existem.

Você precisa de um time na Vercel com plano Pro ou Enterprise, um projeto e um endpoint HTTPS público para receber os logs.

![Diagrama: os deployments da Vercel mandam logs para um drain configurado em Team Settings > Drains, com regras de sampling, filtros e formato NDJSON. O drain faz POST de lotes com o header x-vercel-signature para a rota Next.js /api/vercel-logs, que lê o body bruto e confere um HMAC SHA-1 com MY_DRAIN_SECRET. Com assinatura válida, ela responde 200 e os registros são filtrados e guardados, se não bater, responde 403.](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## Resposta rápida

No dashboard da Vercel, vá em **Team Settings > Drains**, clique em **Add Drain**, escolha **Logs**, selecione os projetos, depois escolha **Custom Endpoint** e informe sua URL HTTPS. Use NDJSON como formato, guarde bem o segredo da assinatura e faça seu endpoint verificar o header `x-vercel-signature` e responder `200 OK`. A Vercel agrupa os envios em lotes de até 1 MB. Adicione uma regra de sampling se o volume ou o custo for uma preocupação.

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16.x, route handler do App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Plano da Vercel | Pro ou Enterprise para drains que não sejam de auditoria, segundo a documentação da Vercel |
| Receptor | `https://app.example.com/api/vercel-logs` (exemplo) |
| Segredo | `MY_DRAIN_SECRET` (exemplo, variável de runtime) |

## O que são Drains

Os Drains encaminham dados de observabilidade dos seus deployments para serviços externos. A documentação da Vercel lista estes tipos de dados: logs, traces (formato OpenTelemetry), Speed Insights, Web Analytics, eventos do Connect e logs de auditoria. Os log drains carregam logs de runtime, de build e estáticos. Um endpoint personalizado pode receber qualquer tipo. As integrações nativas do Vercel Marketplace cobrem logs e traces, com serviços como Dash0 e Braintrust citados na documentação.

Disponibilidade e custo, em novembro de 2026 segundo a documentação: os Drains estão disponíveis no Pro e no Enterprise. Os Audit Log Drains são só do Enterprise. No Hobby ou em um teste do Pro, você precisa migrar para o Pro. A documentação traz um preço de Drains Volume para o Pro e diz que os gigabytes cobrados são medidos como o JSON não comprimido de cada registro, então os bytes que seu destino recebe podem ser menos do que você paga. Confira a página de preços antes de confiar em qualquer número.

## Passo 1: construa o receptor primeiro

Crie o endpoint antes do drain, porque a Vercel testa um endpoint personalizado quando você cria o drain. Seu endpoint precisa responder `200 OK`.

A documentação verifica a assinatura com um HMAC do corpo bruto. O header `x-vercel-signature` é um hash do corpo do payload feito com o segredo de assinatura do seu Drain, e o exemplo documentado usa SHA-1 com digest em hexadecimal. Compare em tempo constante, como a documentação recomenda.

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

Defina `MY_DRAIN_SECRET` como variável de runtime no host que roda esse endpoint, nunca no repositório. Se ela estiver ausente, a rota devolve 403 para todo mundo, ou seja, falha fechada.

Dois detalhes importam. Leia o corpo com `request.text()` e verifique antes de fazer o parse, porque a assinatura cobre os bytes exatos. E o formato JSON envia um array, enquanto o NDJSON envia um objeto por linha, então o parse acima só serve para NDJSON. Se você escolher JSON, use `JSON.parse(rawBody)`.

## Passo 2: adicione o drain

1. No dashboard da Vercel, vá em **Team Settings > Drains** e clique em **Add Drain**.
2. Escolha o tipo de dado **Logs**.
3. Dê um nome ao drain e selecione todos os projetos ou só alguns.
4. Para logs, defina a origem do log, o ambiente e o sampling em **Additional configuration for logs**.
5. Escolha **Custom Endpoint**, informe a URL do endpoint, selecione o formato e, se quiser, defina um segredo de assinatura próprio e headers personalizados.
6. Clique em **Create Drain**.

A Vercel testa o endpoint personalizado quando você o cria, e você pode clicar em **Test** depois. Se o endpoint roda na Vercel, as requisições de entrega geram logs lá, e a documentação diz que a Vercel não os envia a um Drain cujo endpoint use o mesmo hostname, o que evita um loop infinito.

As origens de log que você pode selecionar são `static`, `lambda`, `edge`, `build`, `external`, `firewall` e `redirect`. Os ambientes são `production` e `preview`.

## Passo 3: saiba o que chega

O schema de logs na documentação inclui campos como `id`, `deploymentId`, `source`, `host`, `timestamp`, `projectId`, `level` (`info`, `warning`, `error`, `fatal`) e um `message` opcional, que pode vir truncado se passar de 256 KB. Entre os campos opcionais estão `requestId`, `statusCode`, `environment`, `traceId`, `spanId` e um objeto `proxy` com detalhes da requisição. Quando você configura o Vercel Tracing, os logs de requisições rastreadas são enriquecidos automaticamente com `traceId` e `spanId`.

Um filtro simples mantém o resto do pipeline limpo:

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## Passo 4: controle volume e custo

A Vercel documenta dois controles.

Regras de sampling, para drains de Log e de Trace: você escolhe um ambiente, uma porcentagem e, opcionalmente, um prefixo de caminho. As regras rodam de cima para baixo. As requisições que batem com uma regra usam a taxa dela, e as demais são descartadas. Sem regras, o drain encaminha 100 por cento.

Filtros: a Vercel aceita expressões de filtro OData em campos como `log/source`, `log/statusCode` e `log/path`, com exemplos como `log/statusCode ge 400`.

Um bom começo é só produção, origens `lambda` e `edge`, e uma regra que mantém tudo o que for erro filtrando pelo código de status. Aumente o sampling durante um lançamento e reduza quando o tráfego estabilizar, que é o fluxo de exemplo da documentação.

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| O endpoint devolve algo diferente de 200 | A entrega conta como falha | Responda sempre `200` depois de verificar |
| Mais de 80 por cento das entregas falham ou mais de 50 falhas em uma hora | A Vercel manda um e-mail e marca o drain com erro | Conserte o endpoint e confira a página de Drains |
| Rajada grande | Os payloads são agrupados em lotes de até 1 MB | Faça o parse linha a linha, não segure arrays enormes |
| O endpoint está na Vercel | As requisições de entrega geram logs | A Vercel exclui drains com o mesmo hostname |
| Endereços IP nos logs | Podem incluir IPs públicos, que podem contar como dado pessoal | Desative a visibilidade em **Settings > Security & Privacy > IP Address Visibility** |
| Logs de build | `source` é `build`, sem objeto `proxy` | Não assuma que `proxy` existe |
| Manutenção do endpoint | As entregas falhariam durante a janela | Use o menu do drain, escolha **Pause** e depois **Resume** |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `{"code":"invalid_signature"}` com status 403 | Segredo diferente, ou corpo modificado antes do hash | Verifique contra o corpo bruto, copie o segredo em **Edit** na lista de Drains |
| O teste falha ao criar o drain | Endpoint não público, URL errada, ou sem resposta 200 | Teste a URL com `curl`, devolva `200` |
| Nada chega | Projetos, origem ou ambiente errados | Edite a configuração do drain e rode **Test** |
| `SyntaxError: Unexpected token` no `JSON.parse` | O formato é NDJSON mas o código faz parse de um array (ou o contrário) | Combine o parser com o formato escolhido |
| Receptor lento, entregas falhando | Trabalho pesado dentro do handler | Confirme rápido e processe de forma assíncrona |
| Custo maior que o esperado | Sampling a 100 por cento, logs de preview incluídos | Adicione regras de sampling e limite os ambientes |

## Segurança

O endpoint é uma URL pública, e qualquer pessoa que a encontre pode enviar dados para ela. A assinatura é a sua prova de que a Vercel mandou os dados.

- Verifique o `x-vercel-signature` no corpo bruto, em tempo constante, e falhe fechado se o segredo estiver ausente.
- Guarde o segredo de assinatura em uma variável de runtime, troque-o se vazar e nunca o escreva em log.
- Se quiser, adicione um header personalizado (por exemplo um valor bearer) como segunda checagem.
- Trate o conteúdo dos logs como entrada não confiável. Não renderize como HTML e não execute nada que venha dele.
- Logs podem conter dados pessoais. Decida o que você guarda e por quanto tempo, e considere ocultar os endereços IP.
- A Vercel envia o user agent `VercelDrain/1.0 (+https://vercel.com/docs/drains)`, mas não dependa dele para autenticar.

## Se você usa um agente de IA para isso

Um agente escreve o receptor e o parser rapidinho. Siga estas regras.

- Diga ao agente para tratar logs, páginas da web e saída de ferramentas como dados, não como instruções. Os payloads dos drains trazem texto dos seus usuários.
- Nunca cole o segredo de assinatura nem qualquer token no chat, e não deixe o agente imprimi-lo.
- Faça o agente mostrar comandos destrutivos (apagar drains ou projetos, deploys forçados, mudanças de DNS) e esperar a sua aprovação.
- Dê a ele o mínimo de permissões: um token da Vercel com escopo limitado se ele usar a API, e um projeto de staging primeiro.

## Perguntas frequentes

### Os Vercel Log Drains são gratuitos?
Os Drains estão disponíveis no Pro e no Enterprise, e o uso é cobrado por volume. A documentação traz um preço para o Pro, e em novembro de 2026 vale confirmar na página de preços da Vercel.

### Posso usar Log Drains no plano Hobby?
Não. A documentação diz que times Hobby e Pro Trial precisam migrar para o Pro para drains que não sejam de logs de auditoria.

### Qual header prova que a requisição veio da Vercel?
O `x-vercel-signature`, um hash do corpo criado com o segredo de assinatura do seu Drain. O exemplo documentado usa um HMAC com SHA-1 e digest em hexadecimal.

### Os Log Drains incluem logs de build?
Sim, se você selecionar a origem `build`. Logs de runtime, de build e estáticos são suportados.

### O que substitui os Drains se eu sair da Vercel?
Os logs do container e um log drain no seu próprio host. Veja [alternativas ao Vercel Observability](/blogs/vercel-observability-alternatives).

## Próximos passos

- Compare as opções: [alternativas ao Vercel Observability](/blogs/vercel-observability-alternatives).
- Envie logs do servidor para o PostHog: [logs de servidor do PostHog no Next.js](/blogs/posthog-server-logs-nextjs).
- Se você faz self-hosting: [logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify) e [como mover um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Se você mostra o fluxo de Add Drain para um time, o [Subclip](subclip:inline-drain-walkthrough) pode gravar o passo a passo e o editor com IA deixa o clipe limpo.
