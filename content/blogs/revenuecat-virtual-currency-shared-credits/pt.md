---
title: Como compartilhar o mesmo saldo de créditos entre dois apps iOS e a web com o RevenueCat Virtual Currency
seoTitle: Compartilhe créditos entre apps iOS com o RevenueCat
description: Compartilhe um saldo de créditos entre dois apps iOS e um site com RevenueCat virtual currency: um projeto, grants por app, webhook e correções da rc CLI.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat virtual currency
keywords: [revenuecat virtual currency, revenuecat cli, compartilhar créditos entre apps, revenuecat vários apps um projeto, revenuecat webhook créditos, virtual_currency_transaction webhook, revenuecat product grants, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: O AI Video Editor e o Viral Captions, do Subclip, compartilham um único projeto do RevenueCat assim, então os créditos comprados em qualquer um dos apps de iPhone ou no site caem na mesma conta do Subclip.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este ranqueiam e são citados pelas buscas com IA, com um app web, uma API REST e MCP.
---

Ao final deste guia, dois apps de iPhone e um site vendem créditos num único saldo de conta. Um passe comprado no app A, um passe comprado no app B e um plano comprado na web somam nos mesmos créditos, e o usuário pode gastar em qualquer lugar onde fizer login. Cada app ainda pode dar uma quantidade própria para o mesmo tipo de passe.

É para desenvolvedores com mais de um app sobre o mesmo sistema de contas que vendem passes consumíveis ou pacotes de créditos pelo RevenueCat. Você precisa de um projeto no RevenueCat, produtos no App Store Connect, um servidor com contas de usuário e um endpoint de webhook, e, de preferência, a `rc` CLI. Essa é a configuração por trás do AI Video Editor do Subclip e do Viral Captions.

![Diagrama: o app de iPhone A e o app de iPhone B enviam as compras para um único projeto do RevenueCat que guarda os dois apps da App Store mais uma Test Store, os produtos, packages, o offering, um entitlement premium e as virtual currencies WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS e LIFE_CREDITS com product grants (100 unidades = 1 crédito). O RevenueCat chama o webhook do servidor, que confere o header Authorization, trata os eventos VIRTUAL_CURRENCY_TRANSACTION de compras in-app, exige que o mapeamento produto-currency bata, registra a janela do passe e concede os créditos uma única vez por ID de evento num saldo de conta único. O checkout do próprio site grava na mesma conta, e os apps leem o saldo em GET /billing/access.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## Por que um projeto só para os dois apps

Quando adicionei o segundo app de iPhone, meu agente o colocou no projeto do RevenueCat que já existia, ao lado do primeiro. Depois percebi e perguntei por que ele não tinha criado um projeto novo e se eu deveria criar. A resposta dele me convenceu a ficar com um só:

- **Um saldo de créditos.** O que a pessoa comprar em qualquer um dos apps cai na conta única dela, e ela pode entrar em qualquer app e usar.
- **Nada para reconstruir.** O webhook que transforma compras em créditos já cobria os dois apps, e o entitlement, o offering e a lista de clientes também.
- **Um dashboard.** A receita dos dois apps num lugar só, ainda filtrável por app.
- **Menos para manter.** Um único lugar para mudar produtos, grants e configurações do webhook.

Com dois projetos, eu teria que copiar cada produto, entitlement e offering, adicionar um segundo webhook e alterar o servidor para aceitá-lo. Até isso ir para produção, as compras do app novo não virariam créditos. Projetos separados fazem sentido quando os apps têm contas ou cobrança separadas. Os meus não têm.

A única coisa que eu mudaria é o nome: o projeto ainda tinha o nome do primeiro app.

## Resposta rápida

1. Coloque todos os apps que compartilham contas em **um único projeto do RevenueCat** e use o ID da sua conta como app user ID do RevenueCat em todos eles.
2. Crie **uma virtual currency por duração de passe** (por exemplo, uma de 7 dias, uma de 15, uma de 30 e uma vitalícia). Guarde os valores em centésimos (100 unidades = 1 crédito) para custos fracionados funcionarem.
3. Dê a cada currency **product grants**: um grant para cada grupo de produtos que deve dar a mesma quantidade. Dois apps podem vender "o passe de 7 dias" com quantidades de créditos diferentes na mesma currency.
4. Aponte o **webhook** do projeto para o seu servidor. Trate os eventos `VIRTUAL_CURRENCY_TRANSACTION` de compras in-app, confira um mapeamento de produto para currency e conceda os créditos uma única vez por ID de evento.
5. **Adicione cada novo ID de produto ao mapeamento do servidor** antes de publicar. Uma compra cujo produto não está mapeado não faz nada.
6. Teste com a **Test Store** do RevenueCat nos builds de debug e mantenha um launch argument que force o sandbox real da App Store.

## Em que ambiente eu rodei isso

| Item | Valor |
|---|---|
| Apps | Dois apps de iPhone (SwiftUI) mais um app Test Store, num único projeto do RevenueCat |
| Tipos de passe | Consumíveis de 7, 15 e 30 dias; Lifetime não consumível |
| Créditos | Virtual currencies `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS` (mais uma currency aposentada do passe de um dia) |
| Servidor | Next.js com Better Auth, Postgres e uma rota de webhook do RevenueCat |
| Ferramentas | `rc` CLI (a linha de comando do RevenueCat) conduzida pelo Claude Code |
| Placeholders | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## Passo 1: use o mesmo app user ID em todo lugar

Configure o RevenueCat com o ID da sua própria conta, não com um anônimo, em todos os apps. Assim toda compra pertence à conta, não importa qual app a fez.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

Depois da primeira compra, você deve ver o cliente no RevenueCat sob o ID da sua conta. Se aparecer `$RCAnonymousID:...`, a compra aconteceu antes do login. Meu servidor ignora IDs anônimos, então exija login antes de mostrar o paywall.

## Passo 2: crie uma currency por duração de passe

Uma virtual currency é um saldo que o RevenueCat mantém por cliente, preenchido por **product grants**: "quando o produto X for comprado, some N unidades". Fiz uma currency por duração de passe, porque o servidor lê o código da currency para saber quanto tempo o passe dura:

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

Quando adicionei um passe de 15 dias, isso significou uma nova currency, criada com o comando de API bruta da CLI:

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

Você deve receber a currency de volta como JSON com `"state":"active"`. `18000` unidades são 180 créditos.

## Passo 3: dê a cada app a sua quantidade com grants separados

Depois de [reajustar o preço dos passes](/blogs/price-in-app-credit-passes-apple-cut), o passe de 7 dias do app novo dá 90 créditos, enquanto o do app mais antigo continua dando 250 (valores de exemplo, não os meus reais). Os dois são "créditos do passe de 7 dias", então os dois ficam em `WEEK_CREDITS`, como dois grants:

![Diagrama com valores de exemplo: quatro currencies com seus product grants. WEEK_CREDITS tem o passe de 7 dias do app A e o produto de teste em 25000 unidades (250 créditos) e o de 7 dias do app B em 9000 (90 créditos). HALF_CREDITS, nova para o passe de 15 dias, tem o passe de 15 dias do app B e o produto de teste em 18000 (180 créditos). MONTH_CREDITS tem o passe de 30 dias do app A e o produto de teste em 25000 (250 créditos) e o de 30 dias do app B em 27000 (270 créditos). LIFE_CREDITS tem o Lifetime dos dois apps e o produto de teste em 120000 (1.200 créditos). O código da currency diz ao servidor quanto tempo o passe dura; o grant diz ao RevenueCat quantos créditos dar. Uma nova duração de passe ganha uma nova currency; uma quantidade diferente para um app ganha um novo grant na mesma currency.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**A atualização substitui a lista inteira de grants.** Leia primeiro os grants atuais (`rc api GET /projects/<project-id>/virtual_currencies`), adicione a sua mudança e envie tudo de volta. Se você enviar só o grant novo, os produtos do outro app param de dar créditos.

A regra a que cheguei: uma nova **duração** de passe ganha uma nova currency; uma **quantidade** diferente para um app ganha um novo grant dentro da mesma currency.

## Passo 4: ligue produtos, packages e o entitlement

Cada produto também precisa estar num package do offering que o app mostra e vinculado ao entitlement. Com o `rc`, são alguns comandos:

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

Para tirar um produto de um app sem apagar o package que os outros apps usam, desvincule-o: `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`. Foi assim que o app novo perdeu o passe diário enquanto o app mais antigo continuou vendendo o dele.

## Passo 5: transforme os eventos do webhook em créditos no seu servidor

No RevenueCat, adicione um webhook para o seu servidor com um valor de header de autorização. O servidor confere o header, ignora tudo que não seja compra e só confia num grant quando o produto mapeia para a mesma currency:

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

Alguns detalhes que importam:

- **Compare o segredo em tempo constante** (`timingSafeEqual`) e rejeite quando o header estiver ausente.
- **Ignore as expirações.** Os créditos dos meus apps acumulam, então só `source: in_app_purchase` soma acesso e créditos.
- **Trate os reembolsos.** Um reembolso chega como um `CANCELLATION` com motivo `CUSTOMER_SUPPORT` mais um ajuste negativo de currency. Expire o passe daquela transação em vez de apagar a linha, para que um evento de compra reenviado não consiga registrá-la de novo.
- **Deixe toda escrita idempotente** pelo ID do evento. O RevenueCat tenta de novo as entregas que falham.

O mapeamento é uma lista simples de IDs de produto (tanto os `prod_` do RevenueCat quanto os identificadores da loja) para códigos de currency:

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

Como rede de segurança, o servidor também reconcilia: a cada consulta de saldo (no máximo a cada cinco minutos por usuário), ele lista as compras do cliente pela API REST do RevenueCat e registra as que perdeu. Ele ainda precisa do mapeamento, então isso não te livra do Passo 6.

## Passo 6: adicione os produtos novos ao mapeamento antes de publicar

Esse foi o erro que eu cometi de verdade. Depois de criar os produtos e os grants do app novo, o agente me disse: "a lista de produto-para-passe do servidor precisa dos novos IDs de produto do iPhone, isso entra na mesma mudança que você vai publicar". Ele listou as linhas e nunca as adicionou.

Publiquei o servidor no dia seguinte, e uma checagem depois do deploy mostrou que os IDs de produto do app novo ainda não estavam no arquivo de mapeamento. O agente os tinha escrito no relatório, não no código. Mandei ele fazer a mudança. Até lá, um passe comprado no app novo teria cobrado o usuário, o RevenueCat teria concedido a currency e o meu servidor teria ignorado, porque o produto não estava na lista. A correção foram oito linhas no arquivo de mapeamento e um deploy.

Desde então, meu checklist para qualquer produto novo é:

1. Produto no App Store Connect.
2. Produto no RevenueCat, num package e no entitlement.
3. Produto num grant de currency com a quantidade certa.
4. **ID do produto e identificador da loja no mapeamento do servidor, já em produção.**
5. Uma compra no sandbox que mostre os créditos chegando.

## Passo 7: teste com a Test Store e depois com o sandbox

A Test Store do RevenueCat deixa você testar compras sem o App Store Connect: aparece um diálogo de compra e nada é cobrado. Os builds de debug usam a chave da Test Store e os de release a da App Store, com um launch argument para forçar o sandbox real no debug:

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Os produtos da Test Store são produtos à parte, então precisam dos próprios grants e das próprias linhas no mapeamento do servidor (por isso os diagramas listam o "produto de teste" em cada grant). Depois de uma compra, leia o saldo do seu servidor algumas vezes, porque o webhook chega um instante depois.

## O que deu errado no começo

| Sintoma | Causa | Correção |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | Atualizar uma currency com `rc api PATCH` | Envie `POST` para o mesmo caminho da currency |
| Erros de parse de JSON e depois `rc api --help` | Usei `--data` para o corpo da requisição | O `rc api` usa `--body` (uma string JSON, `@file` ou `@-` para stdin) |
| `parameter_error: '' is too short` | No zsh, `set -- $pair` não divide uma string em palavras, então o ID do package ficou vazio | Use `set -- ${=pair}` no zsh, ou um array do bash |
| `unknown flag: --product-id` | Chutei um flag para o `rc packages attach` | Os IDs são posicionais: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | O mesmo problema de divisão de palavras do zsh | `${=pair}` de novo |
| Um passe comprado no app novo não somaria créditos | Os IDs de produto estavam num relatório, mas nunca foram adicionados ao mapeamento do servidor, e o deploy saiu sem eles | Adicione-os, publique de novo e teste uma compra no sandbox |
| "Por que não tem um projeto novo?" | O segundo app foi adicionado ao projeto do primeiro de propósito | Mantenha um projeto por sistema de contas; renomeie se o nome confundir |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| A compra funciona, mas não vêm créditos | O produto não está em nenhum grant de currency | Procure o ID do produto em `rc api GET /projects/<project-id>/virtual_currencies` |
| Créditos concedidos no RevenueCat, mas não no seu servidor | Produto fora do mapeamento do servidor, ou falha na autenticação do webhook | Confira o mapeamento e o log de entregas do webhook no RevenueCat |
| O webhook retorna 500 "did not map to a user" | Compra feita com um app user ID anônimo | Configure o RevenueCat com o ID da conta depois do login |
| O passe do outro app parou de dar créditos | Uma atualização da currency substituiu a lista de grants dele | Reenvie a lista completa de grants, com os produtos de todos os apps |
| Créditos em dobro | Um webhook reenviado foi processado duas vezes | Use o ID do evento mais a currency como chave de cada escrita |
| As compras de debug nunca chegam ao sandbox da App Store | Os builds de debug usam a chave da Test Store | Abra com `-appStoreSandbox` (ou o equivalente) |

## Segurança

- **Publique só chaves públicas do SDK.** O app guarda a chave pública do RevenueCat; o segredo da API REST e o do webhook ficam no servidor. Veja [como manter segredos fora de um app iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Autentique o webhook.** Confira o header de autorização em tempo constante e retorne 401 sem ele.
- **Confie no mapeamento, não só no evento.** Só conceda um passe quando o produto mapear para a mesma currency que o evento ajustou.
- **Mantenha os créditos no servidor.** O app lê o saldo do seu servidor e nunca decide por conta própria.
- **Limite o alcance da CLI.** Use uma chave do RevenueCat restrita ao projeto em que o agente está trabalhando.

## Se você usa um agente de IA para isso

- **Peça que ele leia o estado primeiro.** Que liste produtos, packages e currencies antes de mudar qualquer coisa e imprima a lista completa de grants que pretende enviar.
- **Faça-o mostrar os comandos destrutivos.** Desvincular produtos, apagar packages ou substituir grants devem ser mostrados e aprovados antes.
- **Peça que ele edite o mapeamento, não que o descreva.** "Adicione estas linhas" e "me mostre o diff" funcionam melhor do que "estas linhas precisam ser adicionadas".
- **Nunca cole chaves secretas do RevenueCat no chat.** Faça login na CLI pelo fluxo de autenticação dela.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## Perguntas frequentes

### Dois apps iOS podem compartilhar um projeto do RevenueCat?

Sim. Adicione os dois apps da App Store a um projeto e use o mesmo app user ID (o ID da sua conta) nos dois. As compras de qualquer um passam a pertencer ao mesmo cliente.

### Devo usar um projeto do RevenueCat ou dois para vários apps?

Um, se os apps compartilham contas e créditos. Dois só se tiverem contas ou cobrança separadas, porque dois projetos significam produtos, entitlements e offerings duplicados e um segundo webhook.

### A mesma virtual currency pode dar quantidades diferentes por app?

Pode. Uma currency tem uma lista de product grants, cada um com seus próprios IDs de produto e sua quantidade. Coloque os produtos de cada app no grant correspondente.

### Como atualizo uma virtual currency com a rc CLI?

Use `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`. O `PATCH` me retornou 405. O `product_grants` do corpo substitui a lista existente, então inclua todos os grants.

### Por que uma compra não somou créditos?

Em geral porque o produto não está num grant de currency ou não está no mapeamento de produtos do seu servidor. Confira os dois e depois o log de entregas do webhook no RevenueCat.

### O que é a Test Store do RevenueCat?

Uma loja do RevenueCat para testar compras sem o App Store Connect: aparece um diálogo de compra e nada é cobrado. Ela usa uma chave própria e produtos próprios, que precisam dos próprios grants e de entradas no mapeamento.

### Os créditos devem ficar no RevenueCat ou no meu servidor?

O saldo pode ficar na virtual currency do RevenueCat, mas o seu servidor deve decidir o que uma compra concede e quanto uma ação custa. Meu servidor registra cada passe e espelha os créditos, então a web e os dois apps leem um número só dele.

## Próximos passos

Para decidir quantos créditos cada passe deve dar, leia [Como precificar passes de créditos in-app sem perder dinheiro](/blogs/price-in-app-credit-passes-apple-cut). Para criar as compras in-app em si, veja [como configurar um app no App Store Connect quando a API não deixa](/blogs/app-store-connect-api-iap-territories-browser-fallback). Para o básico do RevenueCat, veja o [tutorial de configuração do dashboard do RevenueCat](/blogs/revenuecat-tutorial-for-ios-dashboard-setup) e [o guia do servidor MCP do RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Os apps que usam essa configuração fazem parte do [Subclip](subclip:inline-shared-credits).

Para saber se um guia como este ranqueia e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações em buscas com IA.
