---
title: Cómo compartir un mismo saldo de créditos entre dos apps de iOS y la web con RevenueCat Virtual Currency
seoTitle: Comparte créditos entre apps de iOS con RevenueCat
description: Comparte un saldo de créditos entre dos apps de iOS y una web con RevenueCat virtual currency: un proyecto, grants por app, webhook y arreglos con la rc CLI.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat virtual currency
keywords: [revenuecat virtual currency, revenuecat cli, compartir créditos entre apps, revenuecat varias apps un proyecto, revenuecat webhook créditos, virtual_currency_transaction webhook, revenuecat product grants, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: AI Video Editor y Viral Captions, de Subclip, comparten un mismo proyecto de RevenueCat así, de modo que los créditos comprados en cualquiera de las dos apps de iPhone o en la web acaban en la misma cuenta de Subclip.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las búsquedas con IA citan guías para desarrolladores como esta, con una app web, una API REST y MCP.
---

Al terminar esta guía, dos apps de iPhone y una web venden créditos sobre un único saldo de cuenta. Un pase comprado en la app A, otro comprado en la app B y un plan comprado en la web suman a los mismos créditos, y el usuario puede gastarlos en cualquier sitio donde inicie sesión. Cada app puede seguir dando una cantidad distinta por el mismo tipo de pase.

Es para desarrolladores con más de una app sobre un mismo sistema de cuentas que venden pases consumibles o paquetes de créditos con RevenueCat. Necesitas un proyecto de RevenueCat, productos en App Store Connect, un servidor con cuentas de usuario y un endpoint de webhook, y lo ideal es tener la `rc` CLI. Es la configuración que hay detrás de AI Video Editor de Subclip y Viral Captions.

![Diagrama: la app de iPhone A y la app de iPhone B envían sus compras a un único proyecto de RevenueCat que contiene las dos apps de App Store más una Test Store, los productos, paquetes, el offering, un entitlement premium y las virtual currencies WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS y LIFE_CREDITS con product grants (100 unidades = 1 crédito). RevenueCat llama al webhook del servidor, que comprueba la cabecera Authorization, procesa los eventos VIRTUAL_CURRENCY_TRANSACTION de compras in-app, exige que coincida el mapeo de producto a currency, registra la ventana del pase y concede los créditos una sola vez por ID de evento en un único saldo de cuenta. El checkout propio de la web escribe en la misma cuenta, y las apps leen el saldo con GET /billing/access.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## Por qué un solo proyecto para las dos apps

Cuando añadí la segunda app de iPhone, mi agente la metió en el proyecto de RevenueCat que ya existía, junto a la primera. Más tarde me di cuenta y le pregunté por qué no había creado un proyecto nuevo y si debía hacerlo yo. Su respuesta me convenció de quedarme con uno:

- **Un solo saldo de créditos.** Lo que alguien compre en cualquiera de las apps cae en su única cuenta, y puede entrar en cualquiera de las dos y usarlo.
- **Nada que reconstruir.** El webhook que convierte compras en créditos ya cubría las dos apps, y también el entitlement, el offering y la lista de clientes.
- **Un solo panel.** Los ingresos de las dos apps en un mismo sitio, y aun así filtrables por app.
- **Menos que mantener.** Un único lugar para cambiar productos, grants y ajustes del webhook.

Con dos proyectos tendría que copiar cada producto, entitlement y offering, añadir un segundo webhook y cambiar el servidor para que lo aceptara. Hasta desplegar eso, las compras de la app nueva no se habrían convertido en créditos. Tiene sentido separar proyectos cuando las apps tienen cuentas o facturación distintas. Las mías no.

Lo único que cambiaría es el nombre: el proyecto seguía llamándose como la primera app.

## Respuesta rápida

1. Mete todas las apps que comparten cuentas en **un solo proyecto de RevenueCat**, y usa el ID de tu cuenta como app user ID de RevenueCat en todas.
2. Crea **una virtual currency por duración de pase** (por ejemplo una de 7 días, otra de 15, otra de 30 y una vitalicia). Guarda las cantidades en centésimas (100 unidades = 1 crédito) para que funcionen los costes fraccionarios.
3. Dale a cada currency **product grants**: un grant por cada grupo de productos que deba dar la misma cantidad. Dos apps pueden vender "el pase de 7 días" con cantidades de créditos distintas en la misma currency.
4. Apunta el **webhook** del proyecto a tu servidor. Procesa los eventos `VIRTUAL_CURRENCY_TRANSACTION` de compras in-app, comprueba un mapeo de producto a currency y concede los créditos una sola vez por ID de evento.
5. **Añade cada ID de producto nuevo al mapeo del servidor** antes de publicar. Una compra cuyo producto no esté mapeado no hace nada.
6. Prueba con la **Test Store** de RevenueCat en las builds de debug, y deja un launch argument que fuerce el sandbox real de App Store.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Apps | Dos apps de iPhone (SwiftUI) más una app Test Store, en un único proyecto de RevenueCat |
| Tipos de pase | Consumibles de 7, 15 y 30 días; Lifetime no consumible |
| Créditos | Virtual currencies `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS` (más una currency retirada del pase de un día) |
| Servidor | Next.js con Better Auth, Postgres y una ruta de webhook de RevenueCat |
| Herramientas | `rc` CLI (la línea de comandos de RevenueCat) manejada por Claude Code |
| Placeholders | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## Paso 1: usa el mismo app user ID en todas partes

Configura RevenueCat con el ID de tu propia cuenta, no con uno anónimo, en cada app. Así cada compra pertenece a la cuenta, la haga la app que la haga.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

Tras la primera compra deberías ver al cliente en RevenueCat bajo el ID de tu cuenta. Si ves `$RCAnonymousID:...`, la compra se hizo antes de iniciar sesión. Mi servidor ignora los IDs anónimos, así que exige inicio de sesión antes de mostrar el paywall.

## Paso 2: crea una currency por duración de pase

Una virtual currency es un saldo que RevenueCat guarda por cliente y que se rellena con **product grants**: "cuando se compre el producto X, suma N unidades". Hice una currency por duración de pase, porque el servidor lee el código de la currency para saber cuánto dura el pase:

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

Cuando añadí un pase de 15 días, eso significó una currency nueva, creada con el comando de API en bruto de la CLI:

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

Deberías recibir la currency de vuelta como JSON con `"state":"active"`. `18000` unidades son 180 créditos.

## Paso 3: da a cada app su propia cantidad con grants separados

Después de [reajustar el precio de los pases](/blogs/price-in-app-credit-passes-apple-cut), el pase de 7 días de la app nueva da 90 créditos y el de la app anterior sigue dando 250 (cantidades de ejemplo, no las reales). Los dos son "créditos del pase de 7 días", así que los dos se quedan en `WEEK_CREDITS`, como dos grants:

![Diagrama con cantidades de ejemplo: cuatro currencies con sus product grants. WEEK_CREDITS tiene el pase de 7 días de la app A y el producto de prueba a 25000 unidades (250 créditos) y el de 7 días de la app B a 9000 (90 créditos). HALF_CREDITS, nueva para el pase de 15 días, tiene el pase de 15 días de la app B y el producto de prueba a 18000 (180 créditos). MONTH_CREDITS tiene el pase de 30 días de la app A y el producto de prueba a 25000 (250 créditos) y el de 30 días de la app B a 27000 (270 créditos). LIFE_CREDITS tiene el Lifetime de las dos apps y el producto de prueba a 120000 (1.200 créditos). El código de la currency le dice al servidor cuánto dura el pase; el grant le dice a RevenueCat cuántos créditos. Una duración de pase nueva lleva una currency nueva; una cantidad distinta para una app lleva un grant nuevo en la misma currency.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**La actualización reemplaza la lista entera de grants.** Lee primero los grants actuales (`rc api GET /projects/<project-id>/virtual_currencies`), añade tu cambio y devuelve todo. Si envías solo el grant nuevo, los productos de la otra app dejan de dar créditos.

La regla a la que llegué: una **duración** de pase nueva lleva una currency nueva; una **cantidad** distinta para una app lleva un grant nuevo dentro de la misma currency.

## Paso 4: conecta productos, paquetes y el entitlement

Cada producto también tiene que estar en un paquete del offering que muestra la app y asociado al entitlement. Con `rc` son unos pocos comandos:

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

Para quitar un producto de una app sin borrar el paquete que usan las demás, desvincúlalo: `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`. Así fue como la app nueva perdió su pase de un día mientras la anterior seguía vendiendo el suyo.

## Paso 5: convierte los eventos del webhook en créditos en tu servidor

En RevenueCat, añade un webhook hacia tu servidor con un valor para la cabecera de autorización. El servidor la comprueba, ignora todo salvo las compras y solo se fía de un grant cuando el producto se mapea a la misma currency:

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

Algunos detalles que importan:

- **Compara el secreto en tiempo constante** (`timingSafeEqual`) y rechaza si falta la cabecera.
- **Ignora las expiraciones.** Los créditos de mis apps se acumulan, así que solo `source: in_app_purchase` suma acceso y créditos.
- **Gestiona los reembolsos.** Un reembolso llega como una `CANCELLATION` con motivo `CUSTOMER_SUPPORT` más un ajuste de currency negativo. Caduca el pase de esa transacción en vez de borrar la fila, para que un evento de compra repetido no pueda registrarla otra vez.
- **Haz que toda escritura sea idempotente** sobre el ID de evento. RevenueCat reintenta las entregas fallidas.

El mapeo es una lista simple de IDs de producto (tanto los `prod_` de RevenueCat como los identificadores de la tienda) a códigos de currency:

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

Como red de seguridad, el servidor también concilia: en cada consulta de saldo (como mucho cada cinco minutos por usuario) lista las compras del cliente con la API REST de RevenueCat y registra las que se le hayan escapado. Sigue necesitando el mapeo, así que no te salva del Paso 6.

## Paso 6: añade los productos nuevos al mapeo antes de publicar

Este es el error que cometí de verdad. Después de crear los productos y grants de la app nueva, el agente me dijo "la lista de productos a pases del servidor necesita los IDs de producto del iPhone nuevo, eso va en el mismo cambio que vas a desplegar". Me listó las líneas y nunca las añadió.

Desplegué el servidor al día siguiente y, al comprobarlo después, los IDs de producto de la app nueva seguían sin estar en el archivo del mapeo. El agente los había escrito en su informe, no en el código. Le dije que hiciera el cambio. Hasta entonces, un pase comprado en la app nueva habría cobrado al usuario, RevenueCat habría concedido la currency y mi servidor lo habría ignorado, porque el producto no estaba en la lista. El arreglo fueron ocho líneas en el archivo del mapeo y un deploy.

Desde entonces, mi checklist para cualquier producto nuevo es:

1. Producto en App Store Connect.
2. Producto en RevenueCat, en un paquete y en el entitlement.
3. Producto en un grant de currency con la cantidad correcta.
4. **ID de producto e identificador de tienda en el mapeo del servidor, desplegado.**
5. Una compra en sandbox que muestre cómo llegan los créditos.

## Paso 7: prueba con la Test Store y después con el sandbox

La Test Store de RevenueCat te deja probar compras sin App Store Connect: sale un diálogo de compra y no se cobra nada. Las builds de debug usan la clave de la Test Store y las de release la de App Store, con un launch argument para forzar el sandbox real en debug:

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Los productos de la Test Store son productos aparte, así que necesitan sus propios grants y sus propias líneas en el mapeo del servidor (por eso los diagramas incluyen el "producto de prueba" en cada grant). Después de una compra, vuelve a leer el saldo de tu servidor varias veces, porque el webhook llega un momento después.

## Lo que salió mal al principio

| Síntoma | Causa | Solución |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | Actualizar una currency con `rc api PATCH` | Envía `POST` a la misma ruta de la currency |
| Errores al parsear JSON y luego `rc api --help` | Usé `--data` para el cuerpo de la petición | `rc api` usa `--body` (un string JSON, `@file` o `@-` para stdin) |
| `parameter_error: '' is too short` | En zsh, `set -- $pair` no divide un string en palabras, así que el ID del paquete quedó vacío | Usa `set -- ${=pair}` en zsh, o un array de bash |
| `unknown flag: --product-id` | Me inventé un flag para `rc packages attach` | Los IDs son posicionales: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | El mismo problema de zsh al dividir palabras | `${=pair}` otra vez |
| Un pase comprado en la app nueva no habría sumado créditos | Los IDs de producto estaban en un informe pero nunca se añadieron al mapeo del servidor, y el deploy salió sin ellos | Añádelos, vuelve a desplegar y prueba una compra en sandbox |
| "¿Por qué no hay un proyecto nuevo?" | La segunda app se añadió al proyecto de la primera a propósito | Mantén un proyecto por sistema de cuentas; renómbralo si el nombre confunde |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| La compra funciona, pero no hay créditos | El producto no está en un grant de currency | Revisa el ID del producto en `rc api GET /projects/<project-id>/virtual_currencies` |
| Créditos concedidos en RevenueCat, no en tu servidor | El producto no está en el mapeo del servidor, o falló la autenticación del webhook | Revisa el mapeo y el registro de entregas del webhook en RevenueCat |
| El webhook devuelve 500 "did not map to a user" | Compra hecha con un app user ID anónimo | Configura RevenueCat con el ID de cuenta después de iniciar sesión |
| El pase de la otra app dejó de dar créditos | Una actualización de la currency reemplazó su lista de grants | Vuelve a enviar la lista completa de grants, con los productos de todas las apps |
| Créditos duplicados | Un webhook reintentado se procesó dos veces | Usa como clave de cada escritura el ID de evento más la currency |
| Las compras de debug nunca llegan al sandbox de App Store | Las builds de debug usan la clave de la Test Store | Lanza con `-appStoreSandbox` (o tu equivalente) |

## Seguridad

- **Publica solo claves públicas del SDK.** La app lleva la clave pública de RevenueCat; el secreto de la API REST y el del webhook viven en el servidor. Mira [cómo mantener los secretos fuera de una app de iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Autentica el webhook.** Comprueba la cabecera de autorización en tiempo constante y devuelve 401 si falta.
- **Fíate del mapeo, no solo del evento.** Concede un pase solo cuando el producto se mapea a la misma currency que ajustó el evento.
- **Guarda los créditos en el servidor.** La app lee el saldo de tu servidor y nunca lo decide.
- **Acota la CLI.** Usa una clave de RevenueCat limitada al proyecto en el que trabaja el agente.

## Si usas un agente de IA para esto

- **Que lea el estado primero.** Que liste productos, paquetes y currencies antes de cambiar nada, y que imprima la lista completa de grants que piensa enviar.
- **Que te muestre los comandos destructivos.** Desvincular productos, borrar paquetes o reemplazar grants debe mostrarse y aprobarse antes.
- **Pídele que edite el mapeo, no que lo describa.** "Añade estas líneas" y "enséñame el diff" funcionan mejor que "hay que añadir estas líneas".
- **No pegues nunca claves secretas de RevenueCat en el chat.** Inicia sesión en la CLI con su propio flujo de autenticación.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## Preguntas frecuentes

### ¿Pueden dos apps de iOS compartir un mismo proyecto de RevenueCat?

Sí. Añade las dos apps de App Store a un proyecto y usa el mismo app user ID (el ID de tu cuenta) en ambas. Las compras de cualquiera de las dos pertenecen entonces al mismo cliente.

### ¿Uso un proyecto de RevenueCat o dos para varias apps?

Uno, si las apps comparten cuentas y créditos. Dos solo si tienen cuentas o facturación separadas, porque dos proyectos implican duplicar productos, entitlements y offerings, y un segundo webhook.

### ¿Puede la misma virtual currency dar cantidades distintas por app?

Sí. Una currency tiene una lista de product grants, cada uno con sus propios IDs de producto y su cantidad. Pon los productos de cada app en su propio grant.

### ¿Cómo actualizo una virtual currency con la rc CLI?

Usa `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`. A mí `PATCH` me devolvió 405. El `product_grants` del cuerpo reemplaza la lista existente, así que incluye todos los grants.

### ¿Por qué una compra no sumó créditos?

Normalmente porque el producto no está en un grant de currency, o no está en el mapeo de productos de tu servidor. Revisa las dos cosas y luego el registro de entregas del webhook en RevenueCat.

### ¿Qué es la Test Store de RevenueCat?

Una tienda de RevenueCat para probar compras sin App Store Connect: te sale un diálogo de compra y no se cobra nada. Usa su propia clave y sus propios productos, que necesitan sus propios grants y entradas en el mapeo.

### ¿Los créditos deben vivir en RevenueCat o en mi servidor?

El saldo puede vivir en la virtual currency de RevenueCat, pero tu servidor debería decidir qué concede una compra y cuánto cuesta una acción. Mi servidor registra cada pase y refleja los créditos, así que la web y las dos apps leen un único número de él.

## Siguientes pasos

Para decidir cuántos créditos debe dar cada pase, lee [Cómo poner precio a los pases de créditos in-app sin perder dinero](/blogs/price-in-app-credit-passes-apple-cut). Para crear las compras in-app en sí, mira [cómo configurar una app en App Store Connect cuando la API no te deja](/blogs/app-store-connect-api-iap-territories-browser-fallback). Para lo básico de RevenueCat, mira el [tutorial de configuración del panel de RevenueCat](/blogs/revenuecat-tutorial-for-ios-dashboard-setup) y [la guía del servidor MCP de RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Las apps que usan esta configuración forman parte de [Subclip](subclip:inline-shared-credits).

Para saber si una guía como esta posiciona y se cita en las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en búsquedas con IA.
