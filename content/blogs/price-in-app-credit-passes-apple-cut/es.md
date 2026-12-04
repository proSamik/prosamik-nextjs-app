---
title: Cómo poner precio a los pases de créditos in-app sin perder dinero (30 % de Apple, comisiones y coste de IA)
seoTitle: Cómo poner precio a pases de créditos in-app sin perder
description: Pon precio a pases de créditos en iOS para una app de IA: el 30 % de Apple, un 10 % de margen, coste por crédito, la fórmula de beneficio y un ejemplo real.
category: Apple App Store
publishedAt: 2026-12-01T02:12:22+05:30
updatedAt: 2026-12-01T03:30:02+05:30
order: 93
readTime: 13 min
primaryKeyword: cómo poner precio a compras dentro de la app
keywords: [cómo poner precio a compras dentro de la app, precio app de ia comisión apple, precio de créditos in-app, comisión app store 30 por ciento, fórmula precio pack de créditos, precio pase consumible ios, coste de créditos de ia por usuario, precio para uso completo]
related: [build-video-editor-app-iphone-swiftui, revenuecat-virtual-currency-shared-credits, launch-mobile-app-with-payments-revenuecat, byok-openrouter-ai-agent-ios-app]
subclipBlurb: El AI Video Editor de Subclip vende pases de créditos por días con el precio calculado con este método, y cada crédito sirve en sus apps de iPhone y en la web.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las citan los buscadores de IA guías de precios y monetización como esta, con app web, API REST y MCP.
---

Al terminar esta guía sabrás poner precio a pases o packs de créditos de una app de IA para que cada venta deje beneficio aunque el comprador gaste todos sus créditos. Tendrás una fórmula, una regla de créditos por dólar que puedes aplicar de cabeza y un ejemplo de un pase que pierde dinero a pleno uso y cómo arreglarlo.

Es para desarrolladores indie que venden uso de IA dentro de una app de iPhone (pases consumibles, packs de créditos o "días de acceso con N créditos"). Necesitas dos números: cuánto te cuesta servir un crédito y qué parte del precio de la App Store te queda de verdad.

**Todos los precios, cantidades de créditos y costes de este post son un ejemplo ilustrativo con números redondos, no mis precios reales.** El método es el mismo con tus números.

![Diagrama con números ilustrativos: a dónde va el precio de un pase si se usan todos los créditos. Un pase Starter de $6 con 250 créditos se reparte entre el 30 % de Apple ($1.80), el 10 % de comisiones ($0.60) y $5.00 de coste de IA, que se pasa de la línea de $6 y deja una pérdida de $1.40. Un pase fijo de 7 días a $5.99 con 90 créditos se reparte entre Apple $1.80, comisiones $0.60, coste de IA $1.80 y $1.79 de beneficio. Beneficio = 0.6 x precio - $0.02 x créditos.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/pass-price-breakdown-20261201b.webp)

## Por qué tuve que cambiar los precios

Estaba añadiendo un pase de 15 días al AI Video Editor de Subclip y le pregunté a mi agente de código cuánto debería costar. Antes de proponer un precio, listó lo que daba cada pase existente y cada plan web. Luego le di el único número que importaba: lo que me cuesta servir un crédito de IA. En este post uso un ejemplo redondo de **$0.02 por crédito**.

Aun así, la primera respuesta asumía que Apple se queda un 15 % (la tarifa del Small Business Program). Lo corregí: pon el precio como si Apple se llevara el **30 %** y reserva otro **10 %** para gestión de pagos y otras comisiones. Este es el mismo tipo de problema que encontré, con pases de ejemplo:

| Pase (antes, ejemplo) | Precio | Créditos | Coste de IA si se usan todos | Me quedo (60 %) | Beneficio a pleno uso |
|---|---|---|---|---|---|
| Day | $3 | 40 | $0.80 | $1.80 | $1.00 (33 %) |
| Starter (7-Day) | $6 | 250 | $5.00 | $3.60 | **-$1.40 (pérdida)** |
| 30-Day | $12 | 250 | $5.00 | $7.20 | $2.20 (18 %) |
| Lifetime | $50 | 1,200 | $24.00 | $30.00 | $6.00 (12 %) |

El pase Starter pierde dinero con cada comprador que gasta sus 250 créditos. Además da los mismos 250 créditos que el pase de 30 días por $6 menos, así que la mejor oferta de la app es la que pierde dinero.

## Respuesta rápida

1. Calcula tu coste por crédito (gasto en modelos por crédito, promediado sobre lo que se compra con los créditos). El ejemplo usa $0.02.
2. Decide cuánto te queda: precio menos la comisión de Apple menos un margen para tarifas. Yo uso el 60 % (30 % Apple, 10 % tarifas).
3. Beneficio a pleno uso = `keep × price − cost_per_credit × credits`. En el ejemplo: `0.6 × price − 0.02 × credits`.
4. El punto de equilibrio es `keep ÷ cost_per_credit` créditos por dólar. Con 0.6 y $0.02 son **30 créditos por dólar**.
5. Para un margen objetivo `m`, da `(keep − m) ÷ cost_per_credit` créditos por dólar. Para un 30 % de beneficio son **15 créditos por dólar**.
6. Pon el precio para el uso completo, no para el uso medio. La mayoría de compradores no usará todo; eso es tu ventaja extra, no tu plan.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| App | AI Video Editor de Subclip (iPhone), pases vendidos con RevenueCat |
| Tipo de pase | Consumible (7, 15, 30 días) y no consumible (Lifetime), no suscripciones |
| Coste por crédito | $0.02 en este ejemplo (mide tu propio gasto en IA) |
| Parte de Apple asumida | 30 % |
| Margen para tarifas | 10 % |
| Segunda app | Mismo sistema de créditos, precios sin cambios |
| Planes web | Se venden en la web con otro checkout, sin comisión de Apple |

## Paso 1: calcula tu coste por crédito

Un crédito es tu unidad de gasto en IA. Apunta cuánto te cuesta un crédito en modelos y renderizado, promediado sobre lo que la gente gasta con los créditos. Si algunas acciones son mucho más caras por crédito que otras, cóbralas con más créditos o usa la más cara como tu número.

El ejemplo usa $0.02 por crédito. Todos los números de abajo dependen de él, así que si dudas, redondea hacia arriba.

## Paso 2: decide cuánto te queda de verdad

No recibes el precio que ve el comprador. Yo descuento tres cosas:

- **La comisión de Apple: 30 %.** El Small Business Program puede bajarla al 15 %, pero depende de que te inscribas y de no pasar su límite de ingresos. Un precio que solo funciona al 15 % se rompe el día que eso cambie, así que calculo al 30 %.
- **Un 10 % de margen para gestión de pagos y tarifas.** Aparte, en muchos países el precio de la App Store incluye IVA o impuesto sobre ventas, normalmente entre el 15 % y el 30 % según el país y cerca del 20 % de media, y se descuenta antes de que te paguen. Cuenta siempre con él, o lo descubrirás en tu primer pago.
- **Lo que queda: 60 %.** Es decir, `keep = 0.6`.

Los impuestos van aparte del margen del 10 %, así que presupuéstalos encima. Es una de las razones para apuntar a un 30 % de beneficio a pleno uso en vez de solo llegar al equilibrio: en el ejemplo de abajo, los pases fijos siguen dejando alrededor de un 20 % a pleno uso después de quitar un 20 % de impuestos del precio.

## Paso 3: usa la fórmula de beneficio

```text
profit at full use = keep × price − cost_per_credit × credits
                   = 0.6 × price − 0.02 × credits
```

Pásala por cada pase que vendes. El pase Starter del ejemplo: `0.6 × 6 − 0.02 × 250 = 3.60 − 5.00 = −1.40`. La solución es subir el precio o dar menos créditos. Esperar que la gente no gaste sus créditos no es una solución.

## Paso 4: conviértela en créditos por dólar

La fórmula da una regla que se comprueba de un vistazo. Fija el beneficio en una parte objetivo `m` del precio y despeja los créditos:

```text
credits = (keep − m) × price ÷ cost_per_credit

break-even (m = 0):    0.6 ÷ 0.02        = 30 credits per $
30% profit (m = 0.3):  (0.6 − 0.3) ÷ 0.02 = 15 credits per $
```

Los pases del ejemplo daban unos 42 (Starter), 21 (30-Day) y 24 (Lifetime) créditos por dólar. Todo lo que pase de 30 pierde dinero a pleno uso, y cerca de 25 apenas deja algo.

![Gráfico con números ilustrativos: beneficio por pase a medida que el comprador usa más créditos. El pase Starter empieza con $3.60 de beneficio y cae por debajo de cero a los 180 créditos, hasta -$1.40 con 250 créditos. El pase de 30 días antiguo baja de $7.20 a $2.20. El pase de 7 días corregido baja de $3.59 a $1.79 con 90 créditos y nunca es negativo. Un recuadro con la regla práctica dice: quédate con el 60 % del precio; a $0.02 por crédito, 30 créditos por dólar es el equilibrio y 15 créditos por dólar da cerca de un 30 % de beneficio a pleno uso.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/profit-vs-credits-used-20261201b.webp)

## Paso 5: arma la nueva tabla de precios

Con unos 15 créditos por dólar, los pases del ejemplo quedan así:

| Pase (después, ejemplo) | Precio | Créditos | Coste de IA si se usan todos | Me quedo (60 %) | Beneficio a pleno uso |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $1.80 | $3.59 | $1.79 (30 %) |
| 15-Day | $11.99 | 180 | $3.60 | $7.19 | $3.59 (30 %) |
| 30-Day | $17.99 | 270 | $5.40 | $10.79 | $5.39 (30 %) |
| Lifetime | $84.99 | 1,200 | $24.00 | $50.99 | $26.99 (32 %) |

Algunas decisiones detrás de la tabla:

- **Los créditos crecen con el tiempo.** Los pases más largos dan más créditos, así que el de 30 días ya no es la misma oferta que el de 7.
- **El pase Day desapareció.** Daba beneficio, pero es más fácil elegir entre cuatro pases que entre cinco. Nunca se envió a revisión, así que pude borrarlo de App Store Connect en vez de solo retirarlo de la venta.
- **Lifetime da menos créditos por dólar (14.1).** Sus créditos no caducan y el acceso no termina nunca, así que arrastra más coste a largo plazo que los pases con fecha.
- **Los precios acaban en .99.** Encajan bien en los niveles de precio de la App Store.

Antes de decidir, pasa varias combinaciones por la fórmula (en el ejemplo, $11.99 con 250 créditos sale al 18 %, $17.99 con 400 al 16 %). Vale la pena hacerlo con un script, porque una tabla de diez opciones se juzga más rápido que una suposición cada vez.

## Paso 6: compáralo con tus precios web

En la web no hay comisión de Apple, así que los mismos créditos pueden costarle menos al comprador. Planes web de ejemplo, antes de las comisiones del proveedor de pagos:

| Plan web (ejemplo) | Precio | Créditos | Créditos por $ | Coste de IA si se usan todos | Margen |
|---|---|---|---|---|---|
| Creator | $20 / mes | 500 | 25 | $10.00 | 50 % |
| Pro | $40 / mes | 900 | 22.5 | $18.00 | 55 % |
| Business | $80 / mes | 2,200 | 27.5 | $44.00 | 45 % |
| Pack de créditos | $20 | 800 | 40 | $16.00 | **20 % (justo)** |

De una tabla así salen dos lecciones. Los pases in-app deben dar menos créditos por dólar que la web, porque el 40 % del precio nunca te llega. Y un pack de créditos que parece generoso puede quedarse corto incluso sin la comisión de Apple, así que aplica la fórmula también a los precios web.

## Paso 7: decide qué hacer con una app anterior

Los mismos créditos se venden en mi segunda app, y uno de sus pases tenía el mismo tipo de pérdida a pleno uso. Decidí dejar sus precios como están por ahora; sus pases están aprobados y activos, y cambiarlos es una decisión aparte del lanzamiento de la app nueva.

Como la cantidad de créditos se define por producto (mira [la guía de moneda virtual de RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits)), la app nueva pudo tener sus propias cantidades sin tocar la antigua. Si haces lo mismo, apunta qué app sigue con los números viejos para que no se olvide.

## Paso 8: deja la regla por escrito

Guardo la regla, las dos tablas de precios y una lista de quién hace qué en un `LAUNCH_PLAN.md` en el repo de la app, y el agente guardó la regla en su memoria para usar desde entonces el 30 % más el 10 %. La próxima vez que alguien (o algo) proponga un precio, se comprueba con la misma fórmula. Con los números del ejemplo:

```text
Pricing rule (in-app):
- 1 credit costs us about $0.02
- Apple takes 30%, set aside 10% for fees: we keep 60%
- VAT or sales tax (about 20% on average) comes off on top: keep margin for it
- profit at full use = 0.6 × price − 0.02 × credits
- target: about 15 credits per dollar (~30% profit at full use)
```

## Lo que falló al principio

| Síntoma | Causa | Solución |
|---|---|---|
| El pase Starter parecía estar casi en equilibrio (2 % de margen) | El primer cálculo asumía que Apple se queda el 15 % | Calcula al 30 % más un margen del 10 %; el mismo pase es una pérdida de $1.40 |
| Los pases Starter y 30-Day daban los dos 250 créditos | Los créditos estaban fijados por tipo de pase, no por día | Escala los créditos con la duración (90, 180, 270) |
| La primera sugerencia para el pase de 15 días daba demasiados créditos para su precio | El agente aún no sabía el coste por crédito | Dale el coste por crédito antes de pedir precios |
| Un pack web de 800 créditos dejaba solo un 20 % | Con 40 créditos por dólar queda poco margen incluso sin la comisión de Apple | Márcalo como justo en el plan; aplica la fórmula a todos los productos, no solo a los nuevos |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Los ingresos van bien pero el gasto en IA crece más rápido | Los usuarios intensivos usan todos los créditos y los ligeros compran con menos frecuencia | Pon el precio para el uso completo; mira el beneficio por comprador, no por venta |
| Los pagos son menos del 70 % de las ventas | El IVA o impuesto sobre ventas (normalmente entre el 15 % y el 30 %) se descuenta antes de que Apple te pague | Presupuesta los impuestos aparte del margen del 10 % y deja un margen por encima del equilibrio |
| Un pase sale más barato por crédito que tu plan web | Precios de iOS copiados de la web | Da menos créditos por dólar en la app |
| Un cambio de precio no aparece en la app | Los cambios de precio de la App Store y las cachés tardan | Revisa el precio en App Store Connect y en la lista de productos de tu paywall |

## Seguridad

- **No pongas números de costes en la app.** Las cantidades de créditos y los precios van en el servidor y en App Store Connect; la app solo muestra lo que dice el servidor.
- **Guarda los créditos en el servidor.** El saldo y lo que cuesta cada acción se deciden en el servidor, para que una app modificada no pueda darse créditos a sí misma.
- **Revisa los cambios de precios como código.** Un número equivocado en la configuración de un producto es una pérdida real en cada venta hasta que alguien lo nota.

## Si usas un agente de IA para esto

- **Dale desde el principio el coste por crédito y la comisión.** La primera propuesta de mi agente fue errónea solo porque no tenía esos dos números.
- **Pide la tabla, no un único precio.** Un script que imprima beneficio y margen de diez opciones te deja elegir viendo las compensaciones.
- **Aprueba los precios tú mismo.** Deja que el agente proponga y aplique los cambios en App Store Connect o RevenueCat solo después de que digas que sí. El mío preguntó antes de cambiar nada.
- **Nunca pegues claves de API de las tiendas en el chat.** Dale al agente claves con permisos limitados a través de su configuración.

```text
Price my in-app credit passes. One AI credit costs me $<cost>. Assume Apple takes 30% and set aside 10% for fees, so I keep 60%. VAT or sales tax comes off on top, so leave margin for it.
1. List every product I sell (in-app and web) with price and credits, from <where they are defined>.
2. For each, print: AI cost if all credits are used, what I keep, profit at full use and margin.
3. Flag any product under <target>% margin at full use.
4. Propose new prices and credits at about <target>% margin, priced at .99 points, credits scaling with duration.
Don't change any product or price. Report a table and wait for my OK.
```

## Preguntas frecuentes

### ¿Cuánto se lleva Apple de las compras dentro de la app?

La comisión estándar de Apple es del 30 %. Los desarrolladores del Small Business Program pueden pagar el 15 %, pero depende de la inscripción y de los ingresos. Para poner precios, asume el 30 % salvo que estés seguro de que la tarifa baja se mantendrá.

### ¿Debo poner precio a los créditos de IA para el uso medio o el uso completo?

Para el uso completo. Pon el precio de modo que cada pase deje beneficio aunque se gasten todos los créditos. El uso medio es menor, así que el beneficio real sale más alto y los usuarios intensivos nunca te dejan en números rojos.

### ¿Cuántos créditos por dólar debe dar un pase in-app?

Calcúlalo con `(keep − margin) ÷ cost per credit`. En el ejemplo de este post (60 % que te queda, $0.02 por crédito), 30 créditos por dólar es el equilibrio y unos 15 créditos por dólar dan cerca de un 30 % de beneficio a pleno uso.

### ¿Deben los precios in-app ser más altos que los de la web?

Sí, por crédito. Las ventas in-app pierden un 30 % por Apple más las comisiones, así que el mismo precio compra menos créditos en la app que en la web. En el ejemplo, los planes web dan unos 25 créditos por dólar y los pases in-app unos 15.

### ¿Debo cambiar a la vez los precios de una app anterior?

No necesariamente. Si las cantidades de créditos se fijan por producto, la app nueva puede tener precios nuevos mientras la antigua mantiene los suyos. Trata la app anterior como una decisión aparte y anota qué sigue con los números viejos.

### ¿Es necesario el margen del 10 % para comisiones?

Es una decisión mía, no una regla de Apple. Los reembolsos y la gestión de pagos se descuentan antes de que te paguen, y un margen evita que tus precios dependan del mejor caso. El IVA o impuesto sobre ventas (cerca del 20 % de media) va aparte, así que cuenta con él también.

## Siguientes pasos

Para ver cómo estos pases se convierten en un único saldo de créditos entre dos apps y la web, lee [Cómo compartir un saldo de créditos entre dos apps de iOS y la web con la moneda virtual de RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits). Para la app a la que pertenecen los pases, mira [Cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui), y para cuando los usuarios traen su propia clave de IA en vez de comprar créditos, [la guía de BYOK con OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app). Los pases se venden en el AI Video Editor de [Subclip](subclip:inline-pricing-passes).

Para saber si una guía como esta posiciona y la citan las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en buscadores de IA.
