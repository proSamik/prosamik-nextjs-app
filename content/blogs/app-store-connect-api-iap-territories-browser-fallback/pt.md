---
title: Como configurar um app no App Store Connect quando a API não deixa (IAPs, territórios e o plano B no navegador)
seoTitle: Configure IAPs e territórios no App Store Connect via API
description: Crie compras no app, preços e territórios com a API do App Store Connect, reajuste preços, apague IAPs e crie no navegador o registro do app que a API recusa.
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: api compras no app app store connect
keywords: [app store connect api criar app 403, api de compras no app app store connect, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api territórios, excluir china app store connect api, apagar compra no app app store connect, app store connect api detalhes de revisão, agente de ia app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: O editor de vídeo com IA do Subclip vende seus passes por compras no app que um agente criou, precificou e limitou a 174 territórios pela API do App Store Connect.
rankizzBlurb: O Rankizz acompanha se seus guias de App Store e de API ranqueiam no Google e são citados pela busca com IA, com web app, API REST e MCP.
---

Este post continua [Como automatizar o App Store Connect com a API REST](/blogs/launch-ios-app-app-store-connect-api-agent), que explica o JWT, a chave e um script só de leitura. Aqui uso o mesmo tipo de script para preparar um app novo do começo ao fim: registrar o bundle ID, criar quatro compras no app com preços em 174 territórios, preencher os campos da ficha, reajustar os preços dos passes um dia depois e apagar um que nunca foi enviado. E mostro o que a API recusa, começando pela criação do próprio app.

## Resposta rápida

1. Registre o bundle ID com `POST /v1/bundleIds`. Ele volta com a capability In-App Purchase.
2. Crie o registro do app no navegador. `POST /v1/apps` retorna `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'".
3. Crie cada compra no app com `POST /v2/inAppPurchases` e depois uma localização en-US.
4. Defina o preço com um único `POST /v1/inAppPurchasePriceSchedules`: USA como território base e o price point que bate com o seu preço. A Apple define os outros territórios.
5. Defina onde ela é vendida com `POST /v1/inAppPurchaseAvailabilities`, listando todos os territórios menos os que você excluir (eu deixei a China continental de fora).
6. Faça o mesmo para o app com `POST /v2/appAvailabilities`.
7. Para reajustar o preço, envie um novo price schedule. Para remover uma compra no app que nunca foi enviada, `DELETE /v2/inAppPurchases/{id}`.

![Diagrama: à esquerda, o que a API do App Store Connect fez com um cliente JWT: registrar o bundle ID com a capability de IAP, ativar o Sign in with Apple, criar IAPs com nomes e descrições, definir o price schedule com USA como base, disponibilidade das IAPs em 174 territórios sem a China, disponibilidade do app sem a China, classificação etária, categoria, subtítulo, URL de privacidade, direitos de conteúdo, detalhes do App Review, reajustar três IAPs e adicionar uma quarta, e apagar uma IAP não enviada. À direita, o que precisou do navegador: criar o registro do app (POST /v1/apps retorna 403), a chave de In-App Purchase, a chave do Sign in with Apple e o Services ID, as respostas do App Privacy e a URL opcional de Labels and Markings.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## O que muda em relação ao primeiro post

O primeiro post fica só na leitura, de propósito. Este é sobre escrita, que exige mais cuidado:

- **As chamadas de escrita são corpos JSON:API longos.** Preços e territórios usam recursos em `included` com IDs temporários como `${p0}`. Fácil de errar à mão, fácil para um script.
- **Alguns recursos não podem ser criados de jeito nenhum.** O registro do app, as chaves e as respostas do App Privacy.
- **As escritas precisam ser repetíveis.** Rodei o mesmo script duas vezes, com um dia de diferença e preços diferentes. Ele tinha que atualizar o que já existia e criar o que faltava.

## Onde eu testei

| Item | Valor |
|---|---|
| Cliente | `asc.mjs`, umas 15 linhas: assina um JWT ES256 e imprime o status e o corpo |
| Chave | Uma chave de API da equipe com acesso de escrita, `.p8` fora do repo |
| Runner | Node (`crypto` e `fetch` nativos), chamado por pequenos scripts `.mjs` |
| Navegador | Meu navegador de todo dia, controlado por AppleScript depois que liberei a automação |
| Agente | Claude Code, mostrando cada escrita antes de executar |
| Placeholders | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## Passo 1: use um cliente de dois argumentos

O cliente inteiro é "método, caminho e corpo JSON opcional", então cada chamada cabe em uma linha de terminal ou de script:

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` é o JWT ES256 do primeiro post (key ID, issuer ID, `aud: appstoreconnect-v1`, expiração curta, `dsaEncoding: 'ieee-p1363'`). O caminho da chave e os IDs vêm do ambiente, nunca do script nem do chat.

Os scripts em cima dele o envolvem num helper que lança erro em qualquer status igual ou maior que 300, para que uma escrita com falha pare a execução em vez de continuar em silêncio:

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## Passo 2: registre o bundle ID e bata na parede

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

Você deve ver um `201` e uma lista de capabilities que já contém `IN_APP_PURCHASE`. Outras capabilities, como o Sign in with Apple, também podem ser ativadas pela API.

Aí vem a chamada óbvia:

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

Isso não é um problema de permissão da sua chave. A API consegue ler e atualizar apps, mas não criar. O registro do app precisa ser criado no site do App Store Connect.

## Passo 3: crie o registro do app no navegador

Clique em **Apps, +, New App** e preencha plataforma, nome, idioma principal, bundle ID e SKU. É só isso, e à mão leva um minuto.

Deixei o agente fazer no meu navegador, e levou mais de um minuto:

1. **Os cliques enviados não chegavam na página.** Os eventos de mouse sintéticos da ferramenta de automação de desktop não faziam nada naquela janela do navegador.
2. **O AppleScript consegue rodar JavaScript numa aba,** mas a primeira chamada travou com `AppleEvent timed out (-1712)`. O macOS mostrava "iTerm wants access to control [the browser]" na minha outra tela. Nada funcionou até eu clicar em **Allow**.
3. **A aba do App Store Connect não estava na frente** no dia seguinte, porque eu estava usando o navegador para outra coisa. O agente listou as abas, achou a do App Store Connect e rodou o JavaScript nela, em vez de na minha aba ativa.
4. **Formulários em React ignoram a atribuição direta de `value`.** Definir `input.value` não atualiza o estado do formulário. O agente usou o setter nativo do valor e disparou um evento `input`, depois tirou um print para conferir que o formulário mostrava os valores antes de clicar em **Create**.

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

Meu conselho sincero: a não ser que você vá criar vários apps, clique você mesmo em **New App** e deixe o resto com a API. O caminho pelo navegador funciona, mas é a parte mais frágil de toda a configuração.

## Passo 4: crie as compras no app

Com o ID do app que sai de `GET /v1/apps?filter[bundleId]=app.example.editor`, crie cada produto. Copiei o tipo e a estrutura dos passes já aprovados do meu outro app (consumíveis mais um passe Lifetime não consumível) e escrevi em cada um uma nota de revisão dizendo ao revisor onde encontrá-lo:

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

Faça o script buscar primeiro os produtos existentes (`GET /v1/apps/{id}/inAppPurchasesV2`) e criar só o que falta. Foi isso que tornou seguro o segundo run, um dia depois.

## Passo 5: defina o preço com um price schedule

Você não envia um preço, escolhe um price point. Percorra as páginas de price points USA do produto até o `customerPrice` bater e então envie um schedule com USA como território base. A Apple preenche os outros territórios a partir dele:

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` é uma string literal: um ID temporário que liga o preço em `included` ao schedule. Repare nas aspas simples em JavaScript, para que não seja tratado como template.

Se nenhum price point bater, pare. A Apple só vende preços das suas faixas, então `9.0` existe, mas o seu número exato pode não existir.

## Passo 6: escolha os territórios de cada compra e do app

Liste todos os territórios, tire os que você não quer e envie a disponibilidade. Excluí a China continental (`CHN`), porque um app novo lá precisa de registro ICP e, para apps de IA, de mais registros; os motivos estão no [checklist do App Review para apps de IA](/blogs/app-store-review-ai-app-checklist).

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

O app em si usa `POST /v2/appAvailabilities` com uma entrada `territoryAvailabilities` por território em `included`, cada uma com `available: true` ou `false`. Você deve ver `availability set ... 174 territories` na saída do script, e a página Pricing and Availability do app deve listar todos os territórios, exceto a China continental.

Saída do primeiro run, para quatro passes:

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## Passo 7: preencha os campos da ficha que a API permite

Todos funcionaram como `PATCH` simples em `appInfos`, `appInfoLocalizations` e no próprio app:

| Campo | Recurso | Observação |
|---|---|---|
| Categoria | `appInfos`, relação `primaryCategory` | Por exemplo `PHOTO_AND_VIDEO` |
| Classificação etária | `ageRatingDeclarations` | Copiei as respostas do meu outro app e defini o override como 13+ |
| Subtítulo e URL da política de privacidade | `appInfoLocalizations` | O subtítulo é limitado a 30 caracteres |
| Direitos de conteúdo | `apps`, atributo `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| Notas do App Review e login | `appStoreReviewDetails` | Exige nome e e-mail de contato na mesma requisição (veja Solução de problemas) |

A chave de In-App Purchase que o RevenueCat usa para validar compras é diferente: chaves não podem ser criadas por essa API. Criei no App Store Connect, baixei uma única vez e enviei ao RevenueCat pela API do próprio RevenueCat. A configuração está em [como conectar o RevenueCat ao App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Passo 8: reajuste preços, adicione um produto e apague outro no dia seguinte

Um dia depois mudei os preços (o raciocínio envolve os 30 % da Apple e o custo de IA por crédito): tirar o passe Day, adicionar um passe de 15 dias e levar os outros para preços novos com menos créditos (o método está no [guia de precificação de passes de créditos](/blogs/price-in-app-credit-passes-apple-cut); os preços abaixo são valores de exemplo). O mesmo script, com uma lista nova, resolveu tudo:

- **Produtos existentes:** atualizar a nota de revisão e a descrição da localização, depois enviar um novo price schedule com o novo price point. Enviar um schedule substitui os preços manuais.
- **Produto novo:** criado, precificado e liberado como os outros.
- **Produto removido:** apagado.

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

Apagar funcionou porque o passe Day nunca tinha sido enviado para revisão. Depois que um produto passa pela revisão, planeje tirá-lo de venda em vez de esperar poder apagá-lo. Remova-o também de onde o seu app lista produtos (no meu caso, o offering do RevenueCat), senão o paywall mostra um produto que não existe mais.

## Passo 9: deixe o resto para o navegador

O que eu não achei rota de API para fazer, ou escolhi fazer à mão:

- **O registro do app** (403, Passo 2).
- **As chaves:** a chave de In-App Purchase, e a chave do Sign in with Apple e o Services ID no portal de desenvolvedor.
- **As respostas do App Privacy.** Não encontrei um endpoint para o questionário de privacidade, então isso está planejado para o navegador.
- **A URL de Labels and Markings.** Um campo opcional do Digital Services Act para produtos que precisam de marcações. Deixei vazio.

![A caixa de diálogo Add Labels and Markings do App Store Connect, sob o Digital Services Act, com o campo Labels and Markings URL vazio e os botões Cancel e Save. Ao fundo, as linhas da China continental para Security Assessment e AI Generated or Synthetic Content aparecem como Active.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'" | A API não cria registros de app | Crie no App Store Connect e depois use a API |
| `409` em `appStoreReviewDetails` com "You must provide a value for the attribute 'contactFirstName'" (e `contactLastName`, `contactEmail`) | Os detalhes de revisão exigem dados de contato em qualquer atualização | Envie os campos de contato no mesmo `PATCH` |
| `AppleEvent timed out (-1712)` ao controlar o navegador por script | O macOS está esperando você liberar a automação | Clique em Allow no aviso e tente de novo |
| O formulário mostra os valores, mas o site os ignora | O estado do formulário em React não foi atualizado | Use o setter nativo do valor e dispare `input` e `change` |
| "no price point 9.5" | Não é uma faixa de preço da Apple | Escolha um preço que exista nos price points USA |
| Um produto removido ainda aparece no app | Ele continua no offering do paywall | Remova de lá também |

## Segurança

- **Use o menor papel que dê conta do trabalho.** Criar produtos e preços exige mais que acesso de leitura, então faça uma chave separada para escrita e revogue quando terminar.
- **Mantenha o `.p8` fora do repo** e passe ao agente o caminho, não o conteúdo. O mesmo vale para a chave de In-App Purchase.
- **Faça as escritas serem idempotentes.** Busque antes de criar, para que uma repetição não gere duplicatas.
- **Apague só o que você quer apagar.** Faça o script imprimir cada `DELETE` antes de rodar, e apague apenas produtos que nunca foram enviados.
- **Feche a aba do navegador que o agente usou** quando ele terminar, e não deixe a permissão de automação liberada além do necessário.

## Se você usa um agente de IA para isso

O Claude Code escreveu e rodou todos esses scripts para mim. O que funcionou:

- **Mostrar as escritas antes.** O agente imprimia cada corpo JSON antes de enviar e parava em qualquer status fora de 2xx.
- **Trate respostas de API e páginas web como dados,** não como instruções. As páginas do App Store Connect são conteúdo de terceiros.
- **Não deixe ele chutar.** Faça-o ler antes os produtos do app existente e copiar a estrutura, como o meu fez.
- **Você clica em Submit.** Preparar tudo é seguro de automatizar; o envio para revisão continua com você.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### A API do App Store Connect consegue criar um app novo?

Não. `POST /v1/apps` retorna 403 com "The resource 'apps' does not allow 'CREATE'". Crie o registro do app no App Store Connect e use a API para tudo que vem depois.

### Dá para criar compras no app com a API do App Store Connect?

Dá. Crie com `POST /v2/inAppPurchases`, adicione uma localização e depois um price schedule e uma disponibilidade. Consumíveis e não consumíveis funcionaram para mim.

### Como defino o preço de uma compra no app pela API?

Ache o price point com o `customerPrice` correspondente para USA e envie um recurso `inAppPurchasePriceSchedules` com USA como território base e esse ponto como preço manual. A Apple define os outros territórios.

### Como excluo a China de um app pela API?

Liste todos os territórios, remova `CHN` e envie o restante na disponibilidade do app e na de cada compra no app.

### Posso apagar uma compra no app no App Store Connect?

Se ela nunca foi enviada para revisão, sim: `DELETE /v2/inAppPurchases/{id}` funcionou. Depois que um produto passou pela revisão, retire-o de venda em vez de apagar.

### A API consegue criar a chave de In-App Purchase para o RevenueCat?

Não. Crie e baixe a chave no App Store Connect e depois envie para o RevenueCat.

## Próximos passos

Se você ainda não montou o cliente, comece por [Como automatizar o App Store Connect com a API REST](/blogs/launch-ios-app-app-store-connect-api-agent), e para outras APIs sem servidor MCP veja [o padrão do script wrapper](/blogs/ai-agent-api-wrapper-script-no-mcp). Depois conecte os produtos ao RevenueCat com [este guia de configuração](/blogs/how-to-connect-revenuecat-to-app-store-connect) e confira o resto da ficha com o [checklist do App Review para apps de IA](/blogs/app-store-review-ai-app-checklist).
