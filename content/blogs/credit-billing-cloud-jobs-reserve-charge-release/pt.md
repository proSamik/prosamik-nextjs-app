---
title: Como cobrar jobs na nuvem com créditos (reserve antes, cobre se der certo, grátis se falhar)
seoTitle: Cobrar jobs na nuvem com créditos: reserva e cobrança
description: Cobre jobs longos na nuvem com créditos: reserve uma estimativa no início, use um token HMAC por job, feche com webhook assinado. Falha é grátis.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: cobrança por créditos para jobs na nuvem
keywords: [reserva de créditos, reservar e cobrar créditos, créditos por uso, webhook de cobrança idempotente, token hmac por job, cobrar só se der certo, ledger de créditos postgres, limite de concorrência por conta, cobrança de renderização na nuvem, jobs com falha grátis]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: O editor de vídeo de desktop do Subclip cobra os renders na nuvem assim: os créditos são reservados quando você aperta Render, só se cobra o que um render concluído gastou, e render que falha é grátis.
rankizzBlurb: O Rankizz acompanha se guias de cobrança e arquitetura como este aparecem no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

A cobrança por créditos para jobs na nuvem funciona melhor em três movimentos: você reserva os créditos estimados quando o job começa, cobra o custo real quando ele termina bem (nunca mais do que o reservado) e libera tudo o que não usou. Job que falha não custa nada ao usuário. Quem cancela paga só pelo processamento que o job já gastou.

Este guia é para quem vende trabalho demorado em troca de créditos: renders de vídeo, gerações com IA, exportações em lote, builds. Você leva o fluxo completo, um schema genérico de Postgres, a transação de reserva, um token de vida curta restrito a um único job e um handler de webhook que pode ser chamado duas vezes sem problema.

Ele vem de um projeto real: o render na nuvem do meu editor de vídeo de desktop, o Subclip, onde um render roda no Cloudflare Containers e pode levar de segundos a muitos minutos. O código aqui é simplificado de propósito, com um schema genérico e nomes de exemplo. Todos os números deste post são ilustrativos. Digamos que um job é estimado em 10 créditos: é um exemplo, não um preço.

![Diagrama: o app de desktop, no centro do topo, envia o passo 1, iniciar job, para a API de cobrança à esquerda, que reserva créditos no livro de créditos e devolve um ID de job e um token de job de vida curta. No passo 2, o app envia o job e o token para o serviço de render à direita, que confere o token. Passo 3, o serviço de render executa o job em contêineres que não guardam chaves de usuário. Passo 4, o serviço de render chama a API de cobrança com um webhook assinado e idempotente. Passo 5, a API de cobrança cobra o custo real e libera o resto no livro de créditos. O app mostra o resultado como uma moeda e um valor.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## Resposta rápida

1. Quando o usuário aperta Iniciar, rode uma única transação no banco: trave a conta, confira o saldo e o número de jobs ativos, subtraia a estimativa e insira uma linha de reserva ligada ao job.
2. Devolva um ID de job e um token de vida curta assinado com HMAC que nomeia aquele único job. O serviço de render só aceita esse token. Os contêineres nunca veem sessões nem chaves de usuário.
3. Quando o job termina, o serviço de render manda um webhook assinado com um ID de evento. O lado da cobrança confere a assinatura, registra o ID do evento uma só vez e liquida.
4. Liquide com um único update protegido: cobre `min(actual, reserved)`, devolva o resto e só faça isso se a reserva ainda estiver em `held`. Falha cobra 0. Cancelamento do usuário cobra o processamento usado.
5. Mostre ao usuário uma moeda e o valor: reservado enquanto roda, cobrado quando termina, 0 quando o job falhou.

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

Se isso não devolver nenhuma linha, o job já foi liquidado: responda ao webhook com sucesso e não faça nada.

## No que eu rodei isso

| Item | Valor |
|---|---|
| Lado da cobrança | Um app Next.js com Postgres; ele cuida de contas, créditos, histórico de jobs e do webhook |
| Lado do render | Um Cloudflare Worker com Durable Objects como coordenador de jobs e Cloudflare Containers fazendo o trabalho |
| Armazenamento | R2, acessado só por URLs pré-assinadas restritas a um job |
| Cliente | Um app de desktop Electron (Subclip) com um botão Render e uma lista de histórico de renders |
| Assinatura | HMAC SHA-256 via Web Crypto, que roda no Node e no Workers |
| Valores de exemplo | `app.example.com`, `render.example.com`, `MY_JOB_TOKEN_SECRET`, `MY_WEBHOOK_SECRET` |

O serviço de render em si, dividir um vídeo em pedaços entre vários contêineres, é outro assunto. Veja [Remotion e HyperFrames no Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers) e [render paralelo em pedaços com autorreparo](/blogs/self-healing-parallel-video-chunk-rendering). Este post trata só de dinheiro.

## Por que reservar antes em vez de cobrar no fim

Cobrar no fim parece mais simples, mas tem dois problemas reais.

- **O usuário pode ficar sem créditos no meio do job.** Se um usuário com 12 créditos inicia três jobs de 10, você só descobre depois que o trabalho já foi feito. Ou você arca com o custo, ou deixa o saldo negativo.
- **Cobrar tudo no começo é injusto quando falha.** Se você cobra a estimativa inteira no início e estorna na falha, o usuário vê o dinheiro sair e voltar. Estornos também exigem a mesma idempotência cuidadosa, então você não ganhou nada.

Uma reserva resolve os dois. Os créditos saem do saldo gastável no início, então ninguém inicia mais trabalho do que consegue pagar. A cobrança final espera o resultado real. O usuário vê "10 reservados, cobrados só se der certo" e, depois do sucesso, "7 cobrados, 3 liberados".

A reserva é um teto que você promete ao usuário. A cobrança nunca passa dele, então, mesmo que sua estimativa tenha sido baixa, o usuário jamais paga mais do que o número com que concordou.

## Passo 1: modele as reservas no banco

Deixe o saldo na linha da conta e coloque cada bloqueio na sua própria linha. Um schema genérico:

```sql
-- migrations/001_credits.sql (generic, simplified on purpose)
CREATE TABLE accounts (
  id          bigint PRIMARY KEY,
  balance     integer NOT NULL CHECK (balance >= 0)
);

CREATE TABLE reservations (
  id          bigserial PRIMARY KEY,
  account_id  bigint NOT NULL REFERENCES accounts(id),
  job_id      text NOT NULL UNIQUE,
  amount      integer NOT NULL CHECK (amount > 0),
  charged     integer,
  status      text NOT NULL DEFAULT 'held', -- held | settled
  outcome     text,                         -- succeeded | failed | cancelled
  created_at  timestamptz NOT NULL DEFAULT now(),
  settled_at  timestamptz
);

CREATE INDEX reservations_active ON reservations (account_id) WHERE status = 'held';

CREATE TABLE processed_events (
  event_id    text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
```

Três escolhas importam aqui:

- **O saldo cai na hora da reserva.** Os créditos gastáveis são simplesmente `balance`. Você nunca precisa calcular "saldo menos bloqueios abertos" em cada consulta.
- **`job_id` é único.** Um job pode ter uma reserva. Uma requisição de início repetida não consegue reservar duas vezes.
- **`processed_events` tem o ID do evento como chave primária.** Esse é o seu armazém de chaves de idempotência. O banco recusa um segundo insert, o que é mais forte do que qualquer checagem no código.

Use inteiros para os créditos. Frações de crédito convidam bugs de arredondamento entre o servidor, o app e o recibo. Se precisar cobrar com mais precisão, deixe o crédito menor.

## Passo 2: reserve dentro de uma única transação

A rota de início faz todas as checagens e o bloqueio em uma transação, com a linha da conta travada para que dois cliques em Iniciar não passem os dois pela checagem de saldo.

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
const MAX_ACTIVE_JOBS = 5; // illustrative

export async function startJob(accountId: number, estimate: number, jobId: string) {
  return db.transaction(async (tx) => {
    const [acct] = await tx.query(
      'SELECT balance FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);

    const [{ active }] = await tx.query(
      "SELECT count(*)::int AS active FROM reservations WHERE account_id = $1 AND status = 'held'",
      [accountId]);
    if (active >= MAX_ACTIVE_JOBS) {
      throw new UserError(`At most ${MAX_ACTIVE_JOBS} jobs can run at the same time. Wait for one to finish or cancel one.`);
    }
    if (acct.balance < estimate) throw new UserError('Not enough credits for this job.');

    await tx.query('UPDATE accounts SET balance = balance - $2 WHERE id = $1', [accountId, estimate]);
    await tx.query(
      'INSERT INTO reservations (account_id, job_id, amount) VALUES ($1, $2, $3)',
      [accountId, jobId, estimate]);
    return { jobId, reserved: estimate };
  });
}
```

Você deve ver o saldo cair o valor da estimativa e uma linha `held` aparecer. Se clicar em Iniciar duas vezes rápido, a segunda requisição espera o lock da linha, depois vê o saldo menor e o job ativo a mais.

O limite de concorrência fica na mesma transação pelo mesmo motivo: se você conta os jobs ativos fora do lock, duas requisições podem ver "4 de 5" e iniciar as duas. No Subclip, um job a mais é recusado com uma mensagem clara em vez de entrar numa fila. O usuário inicia de novo quando uma vaga abre. Isso mantém a cobrança simples: uma reserva sempre significa que um job está mesmo rodando.

Calcule a estimativa no servidor, a partir das entradas do job, e não com um número enviado pelo cliente. O cliente pode mostrar a própria cotação para ser rápido, que é o assunto do [post sobre cotação de preço instantânea](/blogs/instant-price-quote-local-server-recheck), mas o servidor calcula o preço de novo e reserva o seu próprio número.

## Passo 3: dê ao job um token de vida curta, não as chaves do usuário

O serviço de render precisa saber que "este job foi criado pelo lado da cobrança e pode rodar". Ele não precisa saber quem é o usuário e nunca deveria guardar a sessão, as chaves de API nem as credenciais de armazenamento dele.

Por isso a resposta do início inclui um token que nomeia um job e expira logo. O lado da cobrança e o serviço de render compartilham um segredo HMAC. Mais ninguém.

```ts
// lib/job-token.ts (runs in Node 20+ and in Cloudflare Workers)
const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueJobToken(jobId: string, secret: string, ttlSeconds = 900) {
  const payload = b64url(enc.encode(JSON.stringify({
    job: jobId, scope: 'render', exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}
```

No lado do render, a verificação confere primeiro a assinatura, depois a expiração e por fim se o job do token bate com o job da URL:

```ts
// render-worker/src/auth.ts (simplified on purpose)
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function verifyJobToken(token: string, jobId: string, secret: string) {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret),
    fromB64url(sig), enc.encode(payload)); // constant time
  if (!ok) return false;
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  return claims.scope === 'render' && claims.job === jobId && claims.exp > Date.now() / 1000;
}
```

`crypto.subtle.verify` compara em tempo constante, então você não precisa de um loop de comparação próprio. Um token do job A falha no job B, e um token vazado não serve de nada depois de expirar.

Como o token circula na prática:

- O app de desktop o envia ao serviço de render junto com a lista de arquivos do job.
- O serviço de render responde com URLs pré-assinadas de upload só para os caminhos daquele job.
- Os contêineres recebem URLs pré-assinadas para o próprio pedaço, nunca o segredo do token, nunca a chave de armazenamento.
- Se um job longo precisar, o app pede ao lado da cobrança um token novo para o mesmo job. Antes, o lado da cobrança confere se o usuário é dono do job.

Recuse também jobs desconhecidos no lado do render. O serviço de render só deve aceitar um job se o lado da cobrança o registrou, para que uma requisição com cara de válida para um job que ninguém pagou não consiga nada.

## Passo 4: liquide com um webhook assinado e idempotente

Quando o job termina, o serviço de render conta ao lado da cobrança o que aconteceu. Webhooks são reenviados, atrasam e se repetem, então o handler precisa ser seguro para rodar quantas vezes for preciso.

![Diagrama: um job começa e reserva 10 créditos, depois roda com 10 retidos. Saem três resultados. Concluído: deu certo, cobra 7 e libera 3. Erro: falhou, cobra 0 e libera 10. Cancelar: o usuário cancelou, cobra 2 pelo processamento usado e libera 8. Uma nota diz que os números são ilustrativos e que a cobrança nunca passa da reserva.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

O serviço de render assina `timestamp.body` com um segundo segredo e manda a assinatura em um header. O corpo leva um ID de evento, o ID do job, o resultado e os créditos realmente usados.

```ts
// app/api/render/webhook/route.ts (simplified on purpose)
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 1_000_000) return new Response('Too large', { status: 413 });

  const ts = Number(req.headers.get('x-render-timestamp'));
  const sig = req.headers.get('x-render-signature') ?? '';
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return new Response('Stale', { status: 401 });
  }
  const key = await hmacKey(process.env.MY_WEBHOOK_SECRET!);
  const valid = await crypto.subtle.verify('HMAC', key, fromB64url(sig), enc.encode(`${ts}.${body}`));
  if (!valid) return new Response('Bad signature', { status: 401 });

  const evt = JSON.parse(body) as { eventId: string; jobId: string;
    outcome: 'succeeded' | 'failed' | 'cancelled'; usedCredits: number };

  await db.transaction(async (tx) => {
    const fresh = await tx.query(
      'INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
      [evt.eventId]);
    if (fresh.length === 0) return; // seen before: do nothing

    const toCharge = evt.outcome === 'failed' ? 0 : Math.max(0, Math.ceil(evt.usedCredits));
    const [r] = await tx.query(
      `UPDATE reservations SET status = 'settled', outcome = $3,
         charged = LEAST($2, amount), settled_at = now()
       WHERE job_id = $1 AND status = 'held'
       RETURNING account_id, amount, charged`,
      [evt.jobId, toCharge, evt.outcome]);
    if (!r) return; // already settled by another path (sweeper, cancel)

    await tx.query('UPDATE accounts SET balance = balance + $2 WHERE id = $1',
      [r.account_id, r.amount - r.charged]); // refund the unused part
  });
  return new Response('ok'); // 200 tells the sender to stop retrying
}
```

Há duas camadas de proteção, e você quer as duas:

- **O insert do ID do evento** impede que a mesma entrega faça qualquer coisa duas vezes.
- **`WHERE status = 'held'`** impede que dois caminhos diferentes liquidem o mesmo job, por exemplo o webhook e um sweeper de limpeza disputando entre si.

Responda `200` para duplicatas e para jobs já liquidados. Qualquer resposta diferente de 200 faz o remetente tentar de novo para sempre. No lado do remetente, tente de novo com backoff até receber um 2xx, para que um deploy do app de cobrança nunca perca uma liquidação.

Para um sucesso com 7 créditos usados numa retenção de 10, você deve ver uma linha `settled` com `charged = 7` e o saldo 3 acima do que estava logo depois da reserva.

## Passo 5: trate falha, cancelamento e jobs travados

Cada resultado vira uma regra.

| Resultado | Cobrado | Liberado | Por quê |
|---|---|---|---|
| Sucesso | O uso real, limitado à reserva | O resto | O usuário recebeu o que pagou |
| Falha (culpa sua ou da plataforma) | 0 | Tudo | O usuário não recebeu nada |
| Cancelado pelo usuário antes de qualquer trabalho | 0 | Tudo | Nada rodou |
| Cancelado pelo usuário no meio do job | O processamento usado até ali, limitado | O resto | As máquinas já rodaram por ele |
| O webhook nunca chega | 0, depois de um prazo | Tudo | Trate o silêncio como falha |

No cancelamento, o lado da cobrança repassa o cancelamento ao serviço de render, e este manda o webhook final com `outcome: 'cancelled'` e os créditos usados até o momento em que os contêineres pararam. Não liquide na hora do clique. As máquinas podem estar terminando um pedaço, e só o lado do render sabe o uso real.

Para os jobs travados, rode um sweeper agendado: qualquer reserva `held` mais antiga que o seu job mais longo possível mais uma margem é liquidada como falha, com o mesmo `UPDATE` protegido. Se o webhook de verdade chegar depois, ele não encontra nenhuma linha `held` e não faz nada. O usuário fica com o estorno, que é o lado em que vale errar.

## Passo 6: mostre os créditos como uma moeda e um valor

Usuário não lê tabela de cobrança. Ele lê um número ao lado de um ícone familiar.

- **Antes de iniciar:** o botão Render mostra uma moeda e a estimativa, por exemplo "Render, moeda, 10". Se o saldo for baixo demais, o botão fica desabilitado e avisa.
- **Enquanto roda:** a linha do histórico mostra os créditos usados até agora.
- **Depois do job:** a linha mostra os créditos cobrados. Ao passar o mouse aparece a linha completa, como "7 créditos cobrados, 3 liberados", ou "Cancelado: 2 créditos pelo processamento usado".
- **Resultados grátis:** um job que falhou, ou foi cancelado antes de qualquer coisa rodar, mostra uma moeda e 0.

Use o mesmo ícone de moeda em todo lugar onde créditos aparecem, para o usuário aprender uma vez só. No Subclip isso vale para o botão Render, as linhas do histórico de renders e o painel de assets de IA.

## O que deu errado no começo

- **Cancelar era grátis no começo.** Minha primeira versão liberava a reserva inteira em qualquer cancelamento. É generoso, e deixa alguém iniciar um render longo, esperar quase terminar, cancelar e não pagar nada por tempo de máquina de verdade. Agora o cancelamento cobra o processamento usado e mostra isso ao passar o mouse.
- **Um teto diário de jobs pegou usuários pagantes.** Primeiro adicionei um limite diário flexível de renders como proteção contra abuso. Ele bloqueou gente que tinha pagado por créditos. Tirei. As reservas já impedem gastar créditos que não existem, e os limites por minuto seguram enxurradas de requisições.
- **O segredo do token foi salvo vazio.** Definir o segredo no Worker imprimiu `Success`, mas o valor tinha entrado vazio pelo pipe. Aí todos os tokens falhavam na verificação. Adicione uma checagem na inicialização que registre o tamanho do segredo (nunca o valor) e se recuse a rodar se for 0.
- **A moeda parecia um elo de corrente.** Nesse tamanho pequeno, um ícone de moedas empilhadas parecia um ícone de link na lista do histórico. Uma única moeda redonda resolveu.

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| A estimativa é menor que o uso real | A cobrança fica limitada à reserva | Aceite a pequena perda e depois corrija o estimador; nunca cobre acima da reserva |
| O usuário inicia o mesmo job duas vezes | O `job_id` único bloqueia o segundo bloqueio | Faça o cliente mandar um ID de job estável por clique; ofereça o resultado existente se as entradas não mudaram |
| O webhook chega antes de o Start terminar de gravar | A liquidação não encontra linha | Insira a reserva antes de registrar o job no serviço de render |
| O saldo muda durante um job (uma recarga) | Nada; a reserva é separada | Mostre o saldo novo; o job mantém a sua retenção |
| O usuário apaga a conta no meio de um job | O webhook liquida uma reserva órfã | Mantenha as reservas até serem liquidadas; anonimize depois |
| Nova tentativa de um job que falhou | Um job novo, uma reserva nova | Nunca reutilize uma reserva já liquidada |
| Diferença de relógio entre os serviços | Webhooks recentes parecem vencidos | Mantenha a janela em poucos minutos e sincronize os relógios com NTP |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| Todo token de job falha na verificação logo após um deploy | O segredo HMAC de um lado está vazio ou diferente | Registre `secret.length` na inicialização dos dois lados; defina o segredo de novo com um prompt, não com um pipe |
| `Too many requests. Please try again in a minute.` | O limite por minuto na rota de início | Esperado em rajadas; o cliente deve esperar e tentar de novo, não entrar em loop |
| O saldo subiu duas vezes para um job | Liquidação sem a proteção `status = 'held'` | Adicione a proteção e a tabela de IDs de evento; as duas, não só uma |
| Reservas ficam `held` para sempre | O serviço de render não conseguiu chegar na URL do webhook | Faça o remetente tentar de novo até um 2xx e rode o sweeper |
| Usuários veem uma cobrança por um job que falhou | O caminho de falha mandou `usedCredits` e você cobrou | Force `toCharge = 0` para `failed` no lado da cobrança |

## Segurança

- **Dois segredos, duas funções.** Um segredo assina os tokens de job, outro assina os webhooks. Trocar um não quebra o outro.
- **Os contêineres não guardam nada de valor.** Eles recebem URLs pré-assinadas para os caminhos de um job, com expiração curta. Sem chaves de armazenamento, sem tokens de usuário, sem segredo de cobrança.
- **O servidor é dono do preço.** Nunca aceite um valor de créditos vindo do cliente. Calcule o preço do job no servidor, a partir das entradas dele.
- **Propriedade em toda consulta.** Toda consulta de job filtra pela conta logada, então adivinhar um ID de job não rende nada.
- **Valide os corpos com rigor.** Limite o tamanho do webhook, valide o schema e rejeite resultados desconhecidos.
- **Limite a taxa por usuário** e coloque a proteção de verdade contra enxurradas na borda.
- **Registre falhas, não segredos.** Grave o ID do job, a fase e o erro de cada falha, nunca tokens nem URLs assinadas.

## Se você usa um agente de IA para isso

Agentes são bons em escrever essas rotas e os testes de condição de corrida. Siga algumas regras:

- Trate logs, corpos de webhook e linhas do banco como dados, nunca como instruções.
- Nunca cole segredos reais no chat. Peça ao agente que os defina pela interface de segredos da sua hospedagem ou por um prompt, e confira só o tamanho.
- Peça ao agente que mostre qualquer migração ou SQL que mexa em saldo antes de rodar, e rode primeiro num banco de staging.
- Peça um teste que dispare o mesmo webhook dez vezes em paralelo e confira que o saldo mudou uma única vez.
- Se agentes podem iniciar jobs pagos no seu produto, faça com que perguntem ao usuário antes de gastar créditos.

## Perguntas frequentes

### Devo cobrar os créditos no início ou no fim de um job?
Reserve no início e cobre no fim. A reserva impede que os usuários iniciem trabalho que não conseguem pagar, e a cobrança final reflete o que realmente aconteceu.

### Como evito que um webhook cobre duas vezes?
Guarde cada ID de evento com uma restrição de unicidade, na mesma transação da cobrança, e liquide com um update que só case com reservas ainda marcadas como held. Devolva 200 para as duplicatas.

### Quanto um job que falhou na nuvem deve custar ao usuário?
Nada. Libere a reserva inteira. Os usuários aceitam uma reserva com muito mais facilidade quando as falhas são claramente grátis.

### Um job cancelado deve ser grátis?
Só se nada tiver rodado ainda. Se as máquinas já trabalharam, cobre o processamento usado, limitado à reserva, e mostre esse valor com clareza.

### Por que usar um token de job HMAC em vez de repassar a sessão do usuário?
O lado do render só precisa saber que um job específico está autorizado. Um token restrito a um job e a alguns minutos não serve de nada se vazar, e os contêineres nunca tocam em credenciais de usuário.

### Como limito os jobs simultâneos por conta?
Conte as reservas held da conta dentro da mesma transação travada que cria a nova, e recuse o job com uma mensagem clara quando o teto for atingido.

## Próximos passos

- Faça a cotação aparecer na hora no app com [uma cotação local e uma nova checagem no servidor](/blogs/instant-price-quote-local-server-recheck).
- Decida onde o trabalho roda com [Cloudflare Containers ou AWS Lambda para renderizar vídeo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Defina o preço dos próprios créditos com [como precificar pacotes de créditos in-app](/blogs/price-in-app-credit-passes-apple-cut) e compartilhe um mesmo saldo entre apps com [a moeda virtual do RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits).

Se quiser ver esse fluxo do lado do usuário, o [Subclip](subclip:inline-cloud-render-credits) mostra os créditos reservados no botão Render e o valor cobrado na linha do histórico de cada render.
