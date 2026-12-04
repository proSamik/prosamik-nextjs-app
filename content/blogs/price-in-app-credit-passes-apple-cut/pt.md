---
title: Como precificar passes de créditos in-app sem perder dinheiro (30% da Apple, taxas e custo de IA)
seoTitle: Como precificar passes de créditos in-app sem prejuízo
description: Precifique passes de créditos no iOS para um app de IA: os 30% da Apple, 10% de folga para taxas, custo por crédito, a fórmula de lucro e um exemplo prático.
category: Apple App Store
publishedAt: 2026-12-01T02:12:22+05:30
updatedAt: 2026-12-01T03:30:02+05:30
order: 93
readTime: 13 min
primaryKeyword: como precificar compras dentro do app
keywords: [como precificar compras dentro do app, preço de app de ia comissão apple, preço de créditos in-app, comissão app store 30 por cento, fórmula preço pacote de créditos, preço passe consumível ios, custo de créditos de ia por usuário, preço para uso total]
related: [build-video-editor-app-iphone-swiftui, revenuecat-virtual-currency-shared-credits, launch-mobile-app-with-payments-revenuecat, byok-openrouter-ai-agent-ios-app]
subclipBlurb: O AI Video Editor do Subclip vende passes de créditos por dias com preço calculado por este método, e cada crédito vale nos apps de iPhone e no site.
rankizzBlurb: O Rankizz acompanha como guias de preços e monetização como este ranqueiam e são citados pelas buscas com IA, com app web, API REST e MCP.
---

Depois deste guia, você vai saber precificar passes ou pacotes de créditos de um app de IA de um jeito que cada venda ainda dê lucro, mesmo que o comprador use todos os créditos. Você vai ter uma fórmula, uma regra de créditos por dólar que dá para aplicar de cabeça e um exemplo de um passe que perde dinheiro no uso total, com a correção.

É para devs indie que vendem uso de IA dentro de um app de iPhone (passes consumíveis, pacotes de créditos ou "dias de acesso com N créditos"). Você precisa de dois números: quanto custa atender um crédito e que parte do preço da App Store realmente fica com você.

**Todos os preços, quantidades de créditos e custos deste post são um exemplo ilustrativo com números redondos, não os meus preços reais.** O método é o mesmo com os seus números.

![Diagrama com números ilustrativos: para onde vai o preço de um passe se todos os créditos forem usados. Um passe Starter de $6 com 250 créditos se divide entre os 30% da Apple ($1.80), 10% de taxas ($0.60) e $5.00 de custo de IA, que passa da linha de $6 e dá um prejuízo de $1.40. Um passe fixo de 7 dias a $5.99 com 90 créditos se divide entre Apple $1.80, taxas $0.60, custo de IA $1.80 e $1.79 de lucro. Lucro = 0.6 x preço - $0.02 x créditos.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/pass-price-breakdown-20261201b.webp)

## Por que eu precisei repensar os preços

Eu estava adicionando um passe de 15 dias ao AI Video Editor do Subclip e perguntei ao meu agente de código quanto ele devia custar. Antes de sugerir um preço, ele listou o que cada passe e cada plano web já oferecia. Aí eu passei o único número que importava: quanto me custa atender um crédito de IA. Neste post uso um exemplo redondo de **$0.02 por crédito**.

Mesmo assim, a primeira resposta assumia que a Apple fica com 15% (a taxa do Small Business Program). Eu corrigi: precifique como se a Apple levasse **30%** e separe mais **10%** para processamento de pagamento e outras taxas. Este é o mesmo tipo de problema que encontrei, mostrado com passes de exemplo:

| Passe (antes, exemplo) | Preço | Créditos | Custo de IA se tudo for usado | Fica comigo (60%) | Lucro no uso total |
|---|---|---|---|---|---|
| Day | $3 | 40 | $0.80 | $1.80 | $1.00 (33%) |
| Starter (7-Day) | $6 | 250 | $5.00 | $3.60 | **-$1.40 (prejuízo)** |
| 30-Day | $12 | 250 | $5.00 | $7.20 | $2.20 (18%) |
| Lifetime | $50 | 1,200 | $24.00 | $30.00 | $6.00 (12%) |

O passe Starter dá prejuízo em cada comprador que usa os 250 créditos. Ele ainda entrega os mesmos 250 créditos do passe de 30 dias por $6 a menos, então a melhor oferta do app é justamente a que perde dinheiro.

## Resposta rápida

1. Descubra seu custo por crédito (gasto com modelos por crédito, na média do que os créditos compram). O exemplo usa $0.02.
2. Defina o que fica com você: preço menos a comissão da Apple menos uma folga para taxas. Eu uso 60% (30% Apple, 10% taxas).
3. Lucro no uso total = `keep × price − cost_per_credit × credits`. No exemplo: `0.6 × price − 0.02 × credits`.
4. O ponto de equilíbrio é `keep ÷ cost_per_credit` créditos por dólar. Com 0.6 e $0.02, dá **30 créditos por dólar**.
5. Para uma margem-alvo `m`, dê `(keep − m) ÷ cost_per_credit` créditos por dólar. Para 30% de lucro, são **15 créditos por dólar**.
6. Precifique para o uso total, não para o uso médio. A maioria dos compradores não vai usar tudo; isso é lucro extra, não o plano.

## Em que eu rodei isso

| Item | Valor |
|---|---|
| App | AI Video Editor do Subclip (iPhone), passes vendidos via RevenueCat |
| Tipo de passe | Consumível (7, 15, 30 dias) e não consumível (Lifetime), não são assinaturas |
| Custo por crédito | $0.02 neste exemplo (meça o seu gasto real com IA) |
| Parte da Apple assumida | 30% |
| Folga para taxas | 10% |
| Segundo app | Mesmo sistema de créditos, preços mantidos |
| Planos web | Vendidos no site por outro checkout, sem comissão da Apple |

## Passo 1: descubra seu custo por crédito

Um crédito é sua unidade de gasto com IA. Anote quanto um crédito te custa em modelo e renderização, na média do que as pessoas gastam com créditos. Se algumas ações custam bem mais por crédito que outras, cobre mais créditos por elas ou use a mais cara como seu número.

O exemplo usa $0.02 por crédito. Todos os números abaixo dependem dele, então, na dúvida, arredonde para cima.

## Passo 2: defina o que realmente fica com você

Você não recebe o preço que o comprador vê. Eu desconto três coisas:

- **A comissão da Apple: 30%.** O Small Business Program pode reduzir para 15%, mas isso depende de inscrição e de ficar abaixo do limite de receita. Um preço que só funciona com 15% quebra no dia em que isso mudar, então eu precifico a 30%.
- **Uma folga de 10% para processamento de pagamento e taxas.** Além disso, em muitos países o preço da App Store já inclui imposto (IVA ou imposto sobre vendas), em geral de 15% a 30% conforme o país e cerca de 20% na média, e ele sai antes de você ser pago. Conte sempre com ele, ou você vai descobrir no primeiro repasse.
- **O que sobra: 60%.** Ou seja, `keep = 0.6`.

O imposto é separado da folga de 10%, então reserve ele por cima. Esse é um dos motivos para mirar em cerca de 30% de lucro no uso total em vez de só empatar: no exemplo abaixo, os passes fixos ainda dão cerca de 20% no uso total depois de tirar uns 20% de imposto do preço.

## Passo 3: use a fórmula de lucro

```text
profit at full use = keep × price − cost_per_credit × credits
                   = 0.6 × price − 0.02 × credits
```

Rode em cada passe que você vende. O passe Starter do exemplo: `0.6 × 6 − 0.02 × 250 = 3.60 − 5.00 = −1.40`. A correção é subir o preço ou dar menos créditos. Torcer para as pessoas não usarem os créditos não é correção.

## Passo 4: transforme em créditos por dólar

A fórmula vira uma regra que dá para conferir de relance. Defina o lucro como uma parte-alvo `m` do preço e resolva para os créditos:

```text
credits = (keep − m) × price ÷ cost_per_credit

break-even (m = 0):    0.6 ÷ 0.02        = 30 credits per $
30% profit (m = 0.3):  (0.6 − 0.3) ÷ 0.02 = 15 credits per $
```

Os passes do exemplo davam cerca de 42 (Starter), 21 (30-Day) e 24 (Lifetime) créditos por dólar. Qualquer coisa acima de 30 perde dinheiro no uso total, e perto de 25 mal sobra algo.

![Gráfico com números ilustrativos: lucro por passe conforme o comprador usa mais créditos. O passe Starter começa com $3.60 de lucro e cai abaixo de zero em 180 créditos, terminando em -$1.40 com 250 créditos. O passe de 30 dias antigo cai de $7.20 para $2.20. O passe de 7 dias corrigido cai de $3.59 para $1.79 com 90 créditos e nunca fica negativo. Uma caixa com a regra prática diz: fique com 60% do preço; a $0.02 por crédito, 30 créditos por dólar é o ponto de equilíbrio e 15 créditos por dólar dá cerca de 30% de lucro no uso total.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/profit-vs-credits-used-20261201b.webp)

## Passo 5: monte a nova tabela de preços

Com cerca de 15 créditos por dólar, os passes do exemplo ficam assim:

| Passe (depois, exemplo) | Preço | Créditos | Custo de IA se tudo for usado | Fica comigo (60%) | Lucro no uso total |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $1.80 | $3.59 | $1.79 (30%) |
| 15-Day | $11.99 | 180 | $3.60 | $7.19 | $3.59 (30%) |
| 30-Day | $17.99 | 270 | $5.40 | $10.79 | $5.39 (30%) |
| Lifetime | $84.99 | 1,200 | $24.00 | $50.99 | $26.99 (32%) |

Algumas escolhas por trás disso:

- **Os créditos crescem com o tempo.** Passes mais longos dão mais créditos, então o de 30 dias deixou de ser o mesmo negócio que o de 7 dias.
- **O passe Day saiu.** Ele dava lucro, mas é mais fácil escolher entre quatro passes do que entre cinco. Ele nunca foi enviado para revisão, então deu para excluí-lo no App Store Connect em vez de só tirar da venda.
- **O Lifetime dá menos créditos por dólar (14.1).** Os créditos dele não expiram e o acesso nunca acaba, então ele carrega mais custo de longo prazo que os passes com prazo.
- **Os preços terminam em .99.** Eles encaixam bem nas faixas de preço da App Store.

Antes de fechar, rode várias combinações na fórmula (no exemplo, $11.99 com 250 créditos dá 18%, $17.99 com 400 dá 16%). Vale a pena fazer um script, porque uma tabela com dez opções é mais rápida de julgar do que um palpite de cada vez.

## Passo 6: compare com seus preços na web

Na web não tem comissão da Apple, então os mesmos créditos podem custar menos para o comprador. Planos web de exemplo, antes das taxas do provedor de pagamento:

| Plano web (exemplo) | Preço | Créditos | Créditos por $ | Custo de IA se tudo for usado | Margem |
|---|---|---|---|---|---|
| Creator | $20 / mês | 500 | 25 | $10.00 | 50% |
| Pro | $40 / mês | 900 | 22.5 | $18.00 | 55% |
| Business | $80 / mês | 2,200 | 27.5 | $44.00 | 45% |
| Pacote de créditos | $20 | 800 | 40 | $16.00 | **20% (apertada)** |

Uma tabela assim deixa duas lições. Os passes in-app devem dar menos créditos por dólar que a web, porque 40% do preço nunca chega até você. E um pacote de créditos que parece generoso pode ficar apertado mesmo sem a comissão da Apple, então rode a fórmula nos preços da web também.

## Passo 7: decida o que fazer com um app mais antigo

Os mesmos créditos são vendidos no meu segundo app, e um dos passes dele tinha o mesmo tipo de prejuízo no uso total. Decidi deixar os preços dele como estão por enquanto; os passes estão aprovados e no ar, e mudar isso é uma decisão separada do lançamento do app novo.

Como a quantidade de créditos é definida por produto (veja [o guia de moeda virtual do RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits)), o app novo pôde ter quantidades próprias sem mexer no antigo. Se você fizer o mesmo, anote qual app ainda carrega os números antigos para não esquecer.

## Passo 8: deixe a regra por escrito

Eu guardo a regra, as duas tabelas de preços e um checklist de quem faz o quê em um `LAUNCH_PLAN.md` no repositório do app, e o agente salvou a regra na memória dele para usar 30% mais 10% dali em diante. Da próxima vez que alguém (ou alguma coisa) propuser um preço, ele é conferido com a mesma fórmula. Com os números do exemplo:

```text
Pricing rule (in-app):
- 1 credit costs us about $0.02
- Apple takes 30%, set aside 10% for fees: we keep 60%
- VAT or sales tax (about 20% on average) comes off on top: keep margin for it
- profit at full use = 0.6 × price − 0.02 × credits
- target: about 15 credits per dollar (~30% profit at full use)
```

## O que deu errado no começo

| Sintoma | Causa | Correção |
|---|---|---|
| O passe Starter parecia quase empatar (2% de margem) | O primeiro cálculo assumiu que a Apple fica com 15% | Precifique a 30% mais 10% de folga; o mesmo passe é um prejuízo de $1.40 |
| Os passes Starter e 30-Day davam os dois 250 créditos | Os créditos eram definidos por tipo de passe, não por dia | Escale os créditos com a duração (90, 180, 270) |
| A primeira sugestão para o passe de 15 dias tinha créditos demais para o preço | O agente ainda não sabia o custo por crédito | Informe o custo por crédito antes de pedir preços |
| Um pacote web de 800 créditos dava só 20% | Com 40 créditos por dólar sobra pouco, mesmo sem a comissão da Apple | Marque como apertado no plano; rode a fórmula em todo produto, não só nos novos |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| A receita parece boa, mas o gasto com IA cresce mais rápido | Usuários intensos gastam todos os créditos, os leves compram menos vezes | Precifique para o uso total; olhe o lucro por comprador, não por venda |
| Os repasses ficam abaixo de 70% das vendas | O imposto (IVA ou imposto sobre vendas, em geral de 15% a 30%) é tirado antes de a Apple te pagar | Reserve o imposto separado da folga de 10% e mantenha margem acima do equilíbrio |
| Um passe sai mais barato por crédito que o seu plano web | Preços do iOS copiados da web | Dê menos créditos por dólar no app |
| Uma mudança de preço não aparece no app | Mudanças de preço da App Store e caches demoram | Confira o preço no App Store Connect e na lista de produtos do seu paywall |

## Segurança

- **Não coloque números de custo no app.** Quantidades de créditos e preços ficam no servidor e no App Store Connect; o app só mostra o que o servidor diz.
- **Mantenha os créditos no servidor.** O saldo e o custo de cada ação devem ser decididos no servidor, para que um app modificado não consiga se dar créditos.
- **Revise mudanças de preço como código.** Um número errado na configuração de um produto é prejuízo real em cada venda até alguém notar.

## Se você usa um agente de IA para isso

- **Passe o custo por crédito e a comissão logo de cara.** A primeira proposta do meu agente só estava errada porque ele não tinha esses dois números.
- **Peça a tabela, não um preço único.** Um script que imprime lucro e margem de dez opções deixa você escolher vendo os prós e contras.
- **Aprove os preços você mesmo.** Deixe o agente propor e só aplicar as mudanças no App Store Connect ou no RevenueCat depois que você disser sim. O meu perguntou antes de mudar qualquer coisa.
- **Nunca cole chaves de API das lojas no chat.** Dê ao agente chaves com escopo limitado pela configuração dele.

```text
Price my in-app credit passes. One AI credit costs me $<cost>. Assume Apple takes 30% and set aside 10% for fees, so I keep 60%. VAT or sales tax comes off on top, so leave margin for it.
1. List every product I sell (in-app and web) with price and credits, from <where they are defined>.
2. For each, print: AI cost if all credits are used, what I keep, profit at full use and margin.
3. Flag any product under <target>% margin at full use.
4. Propose new prices and credits at about <target>% margin, priced at .99 points, credits scaling with duration.
Don't change any product or price. Report a table and wait for my OK.
```

## Perguntas frequentes

### Quanto a Apple leva das compras dentro do app?

A comissão padrão da Apple é de 30%. Desenvolvedores do Small Business Program podem pagar 15%, mas isso depende de inscrição e de receita. Para precificar, assuma 30%, a menos que você tenha certeza de que a taxa menor vai se manter.

### Devo precificar os créditos de IA pelo uso médio ou pelo uso total?

Pelo uso total. Precifique para que cada passe ainda dê lucro se todos os créditos forem gastos. O uso médio é menor, então o lucro real sai mais alto, e usuários intensos nunca te colocam no vermelho.

### Quantos créditos por dólar um passe in-app deve dar?

Calcule com `(keep − margin) ÷ cost per credit`. No exemplo deste post (60% que ficam com você, $0.02 por crédito), 30 créditos por dólar é o equilíbrio e cerca de 15 créditos por dólar dá uns 30% de lucro no uso total.

### Os preços in-app devem ser mais altos que os da web?

Sim, por crédito. As vendas in-app perdem 30% para a Apple mais as taxas, então o mesmo preço compra menos créditos no app do que na web. No exemplo, os planos web dão cerca de 25 créditos por dólar e os passes in-app cerca de 15.

### Devo mudar os preços de um app mais antigo ao mesmo tempo?

Não necessariamente. Se as quantidades de créditos são definidas por produto, o app novo pode ter preços novos enquanto o antigo mantém os seus. Trate o app mais antigo como uma decisão separada e anote o que ainda está nos números antigos.

### A folga de 10% para taxas é necessária?

É uma escolha minha, não uma regra da Apple. Reembolsos e processamento de pagamento saem antes de você ser pago, e uma folga evita que seus preços dependam do melhor cenário. O imposto (IVA ou imposto sobre vendas, cerca de 20% na média) é separado, então conte com ele também.

## Próximos passos

Para ver como esses passes viram um único saldo de créditos entre dois apps e a web, leia [Como compartilhar um saldo de créditos entre dois apps iOS e a web com a moeda virtual do RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits). Para o app a que os passes pertencem, veja [Como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui), e para quando os usuários trazem a própria chave de IA em vez de comprar créditos, [o guia de BYOK com OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app). Os passes são vendidos no AI Video Editor do [Subclip](subclip:inline-pricing-passes).

Para saber se um guia como este ranqueia e é citado nas respostas de IA, o [Rankizz](rankizz:inline-guide-tracking) acompanha palavras-chave e citações em buscas com IA.
