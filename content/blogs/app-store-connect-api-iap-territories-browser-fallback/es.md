---
title: Cómo configurar una app en App Store Connect cuando la API no te deja (IAPs, territorios y el plan B en el navegador)
seoTitle: Configura IAPs y territorios en App Store Connect con la API
description: Crea compras in-app, precios y territorios con la API de App Store Connect, cambia precios, borra IAPs y crea en el navegador la app que la API rechaza.
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: api compras in-app app store connect
keywords: [app store connect api crear app 403, api de compras in-app app store connect, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api territorios, excluir china app store connect api, borrar compra in-app app store connect, app store connect api detalles de revisión, agente de ia app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: El editor de vídeo con IA de Subclip vende sus pases con compras in-app que un agente creó, tarificó y limitó a 174 territorios con la API de App Store Connect.
rankizzBlurb: Rankizz comprueba si tus guías de App Store y de APIs posicionan en Google y si las citan los buscadores con IA, con app web, API REST y MCP.
---

Esta es la continuación de [Cómo automatizar App Store Connect con la API REST](/blogs/launch-ios-app-app-store-connect-api-agent), que explica el JWT, la clave y un script de solo lectura. Aquí uso el mismo tipo de script para preparar una app nueva de principio a fin: registrar el bundle ID, crear cuatro compras in-app con precios en 174 territorios, rellenar los campos de la ficha, cambiar los precios de los pases un día después y borrar uno que nunca se envió a revisión. Y te enseño lo que la API rechaza, empezando por crear la propia app.

## Respuesta rápida

1. Registra el bundle ID con `POST /v1/bundleIds`. Devuelve la capacidad In-App Purchase ya activada.
2. Crea el registro de la app en el navegador. `POST /v1/apps` devuelve `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'".
3. Crea cada compra in-app con `POST /v2/inAppPurchases` y después una localización en en-US.
4. Ponle precio con un solo `POST /v1/inAppPurchasePriceSchedules`: USA como territorio base y el punto de precio que coincida con tu precio. Apple calcula los demás territorios.
5. Define dónde se vende con `POST /v1/inAppPurchaseAvailabilities`, listando todos los territorios menos los que excluyas (yo dejé fuera China continental).
6. Haz lo mismo con la app usando `POST /v2/appAvailabilities`.
7. Para cambiar el precio, envía un nuevo price schedule. Para quitar una compra in-app que nunca se envió, `DELETE /v2/inAppPurchases/{id}`.

![Diagrama: a la izquierda, lo que hizo la API de App Store Connect con un cliente JWT: registrar el bundle ID con la capacidad de IAP, activar Sign in with Apple, crear IAPs con nombres y descripciones, fijar el price schedule con USA como base, disponibilidad de IAP en 174 territorios sin China, disponibilidad de la app sin China, clasificación por edades, categoría, subtítulo, URL de privacidad, derechos de contenido, detalles de App Review, cambiar el precio de tres IAPs y añadir una cuarta, y borrar una IAP sin enviar. A la derecha, lo que necesitó el navegador: crear el registro de la app (POST /v1/apps devuelve 403), la clave de In-App Purchase, la clave de Sign in with Apple y el Services ID, las respuestas de App Privacy y la URL opcional de Labels and Markings.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## Qué cambia respecto al primer post

El primer post se queda en solo lectura a propósito. Este va de escritura, que pide más cuidado:

- **Las llamadas de escritura llevan cuerpos JSON:API largos.** Los precios y los territorios usan recursos en `included` con IDs temporales como `${p0}`. Es fácil equivocarse a mano y fácil para un script.
- **Algunos recursos no se pueden crear.** El registro de la app, las claves y las respuestas de App Privacy.
- **Las escrituras tienen que poder repetirse.** Ejecuté el mismo script dos veces, con un día de diferencia y precios distintos. Tenía que actualizar lo que ya existía y crear lo que faltaba.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Cliente | `asc.mjs`, unas 15 líneas: firma un JWT ES256 e imprime el estado y el cuerpo |
| Clave | Una clave de API del equipo con permisos de escritura, `.p8` fuera del repo |
| Entorno | Node (`crypto` y `fetch` integrados), llamado desde scripts `.mjs` pequeños |
| Navegador | Mi navegador de siempre, controlado con AppleScript tras permitir la automatización |
| Agente | Claude Code, mostrando cada escritura antes de ejecutarla |
| Marcadores | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## Paso 1: usa un cliente de dos argumentos

Todo el cliente es "método, ruta y cuerpo JSON opcional", así que cada llamada cabe en una línea de terminal o de script:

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

`token()` es el JWT ES256 del primer post (key ID, issuer ID, `aud: appstoreconnect-v1`, caducidad corta, `dsaEncoding: 'ieee-p1363'`). La ruta de la clave y los IDs salen del entorno, nunca del script ni del chat.

Los scripts que se apoyan en él lo envuelven en un helper que lanza un error con cualquier estado igual o superior a 300, para que una escritura fallida pare la ejecución en vez de seguir como si nada:

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## Paso 2: registra el bundle ID y choca con el muro

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

Deberías ver un `201` y una lista de capacidades que ya incluye `IN_APP_PURCHASE`. Otras capacidades, como Sign in with Apple, también se pueden activar por API.

Y ahora la llamada obvia:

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

No es un problema de permisos de tu clave. La API puede leer y actualizar apps, pero no crearlas. El registro de la app hay que crearlo en la web de App Store Connect.

## Paso 3: crea el registro de la app en el navegador

Haz clic en **Apps, +, New App** y rellena plataforma, nombre, idioma principal, bundle ID y SKU. Eso es todo, y a mano se tarda un minuto.

Yo dejé que el agente lo hiciera en mi navegador, y tardó más de un minuto:

1. **Los clics enviados no llegaban a la página.** Los eventos de ratón sintéticos de la herramienta de automatización de escritorio no hacían nada en esa ventana del navegador.
2. **AppleScript puede ejecutar JavaScript en una pestaña,** pero la primera llamada se quedó colgada con `AppleEvent timed out (-1712)`. macOS mostraba "iTerm wants access to control [the browser]" en mi otra pantalla. Nada funcionó hasta que pulsé **Allow**.
3. **La pestaña de App Store Connect no estaba al frente** al día siguiente, porque estaba usando el navegador para otra cosa. El agente listó las pestañas, encontró la de App Store Connect y ejecutó el JavaScript ahí en vez de en mi pestaña activa.
4. **Los formularios de React ignoran la asignación directa de `value`.** Poner `input.value` no actualiza el estado del formulario. El agente usó el setter nativo del valor y disparó un evento `input`, y luego hizo una captura para comprobar que el formulario mostraba los valores antes de pulsar **Create**.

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

Mi consejo sincero: salvo que vayas a crear muchas apps, haz clic tú mismo en **New App** y deja el resto a la API. La vía del navegador funciona, pero es la parte más frágil de toda la configuración.

## Paso 4: crea las compras in-app

Con el ID de la app que sale de `GET /v1/apps?filter[bundleId]=app.example.editor`, crea cada producto. Copié el tipo y la estructura de los pases ya aprobados de mi otra app (consumibles más un pase Lifetime no consumible) y escribí en cada uno una nota de revisión que le dice al revisor dónde encontrarlo:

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

Haz que el script busque primero los productos existentes (`GET /v1/apps/{id}/inAppPurchasesV2`) y solo cree los que falten. Eso es lo que hizo seguro el segundo run, un día después.

## Paso 5: fija el precio con un price schedule

No envías un precio, eliges un punto de precio. Recorre las páginas de puntos de precio de USA del producto hasta que `customerPrice` coincida y luego envía un schedule con USA como territorio base. Apple rellena los demás territorios a partir de ahí:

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

`${p0}` es una cadena literal: un ID temporal que enlaza el precio de `included` con el schedule. Fíjate en las comillas simples en JavaScript, para que no se trate como una plantilla.

Si ningún punto de precio coincide, para ahí. Apple solo vende precios de sus tramos, así que `9.0` existe pero tu número exacto puede que no.

## Paso 6: elige los territorios de cada compra y de la app

Lista todos los territorios, quita los que no quieras y envía la disponibilidad. Yo excluí China continental (`CHN`), porque una app nueva allí necesita una licencia ICP y, si es de IA, más trámites; los motivos están en [la checklist de App Review para apps de IA](/blogs/app-store-review-ai-app-checklist).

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

La propia app usa `POST /v2/appAvailabilities` con una entrada `territoryAvailabilities` por territorio en `included`, cada una con `available: true` o `false`. Deberías ver `availability set ... 174 territories` en la salida del script, y la página Pricing and Availability de la app debería listar todos los territorios salvo China continental.

Salida del primer run, con cuatro pases:

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## Paso 7: rellena los campos de la ficha que la API sí permite

Todos funcionaron como `PATCH` normales sobre `appInfos`, `appInfoLocalizations` y la propia app:

| Campo | Recurso | Nota |
|---|---|---|
| Categoría | `appInfos`, relación `primaryCategory` | Por ejemplo `PHOTO_AND_VIDEO` |
| Clasificación por edades | `ageRatingDeclarations` | Copié las respuestas de mi otra app y fijé el override en 13+ |
| Subtítulo y URL de la política de privacidad | `appInfoLocalizations` | El subtítulo tiene un límite de 30 caracteres |
| Derechos de contenido | `apps`, atributo `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| Notas de App Review y acceso | `appStoreReviewDetails` | Necesita nombre y email de contacto en la misma petición (mira Solución de problemas) |

La clave de In-App Purchase que RevenueCat usa para validar compras es otra historia: las claves no se pueden crear con esta API. La creé en App Store Connect, la descargué una sola vez y la subí a RevenueCat con la API de RevenueCat. La configuración está en [cómo conectar RevenueCat con App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Paso 8: cambia precios, añade un producto y borra otro al día siguiente

Un día después cambié los precios (el razonamiento tiene que ver con la comisión del 30 % de Apple y el coste de IA por crédito): quitar el pase Day, añadir un pase de 15 días y pasar los demás a precios nuevos con menos créditos (el método está en [la guía de precios de pases de créditos](/blogs/price-in-app-credit-passes-apple-cut); los precios de abajo son valores de ejemplo). El mismo script, con una lista nueva, se encargó de todo:

- **Productos existentes:** actualizar la nota de revisión y la descripción de la localización, y enviar un price schedule nuevo con el nuevo punto de precio. Enviar un schedule reemplaza los precios manuales.
- **Producto nuevo:** se crea, se le pone precio y se hace disponible como los demás.
- **Producto eliminado:** se borra.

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

Borrar funcionó porque el pase Day nunca se había enviado a revisión. Cuando un producto ya ha pasado por revisión, lo normal es retirarlo de la venta en vez de esperar que se pueda borrar. Quítalo también de donde tu app liste productos (en mi caso, el offering de RevenueCat), o el paywall mostrará un producto que ya no existe.

## Paso 9: deja el resto para el navegador

Lo que no encontré cómo hacer por API, o decidí hacer a mano:

- **El registro de la app** (403, Paso 2).
- **Las claves:** la clave de In-App Purchase, y la clave de Sign in with Apple y el Services ID en el portal de desarrolladores.
- **Las respuestas de App Privacy.** No encontré un endpoint para el cuestionario de privacidad, así que lo tengo previsto en el navegador.
- **La URL de Labels and Markings.** Un campo opcional de la Ley de Servicios Digitales para productos que necesitan marcas. Lo dejé vacío.

![El diálogo Add Labels and Markings de App Store Connect, bajo la Ley de Servicios Digitales, con el campo Labels and Markings URL vacío y los botones Cancel y Save. Detrás, las filas de China continental para Security Assessment y AI Generated or Synthetic Content aparecen como Active.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'" | La API no puede crear registros de app | Créalo en App Store Connect y luego usa la API |
| `409` en `appStoreReviewDetails` con "You must provide a value for the attribute 'contactFirstName'" (y `contactLastName`, `contactEmail`) | Los detalles de revisión piden datos de contacto en cualquier actualización | Envía los campos de contacto en el mismo `PATCH` |
| `AppleEvent timed out (-1712)` al controlar el navegador con scripts | macOS está esperando a que permitas la automatización | Pulsa Allow en el aviso y reintenta |
| El formulario muestra los valores pero la web los ignora | El estado del formulario de React no se actualizó | Usa el setter nativo del valor y dispara `input` y `change` |
| "no price point 9.5" | No es un tramo de precio de Apple | Elige un precio que exista en los puntos de precio de USA |
| Un producto retirado sigue apareciendo en la app | Sigue en el offering del paywall | Quítalo también ahí |

## Seguridad

- **Usa el rol más limitado que haga el trabajo.** Crear productos y precios necesita más que acceso de lectura, así que crea una clave aparte para escribir y revócala cuando acabes.
- **Mantén el `.p8` fuera del repo** y dale al agente la ruta, no el contenido. Lo mismo vale para la clave de In-App Purchase.
- **Haz las escrituras idempotentes.** Busca antes de crear, para que una repetición no genere duplicados.
- **Borra solo lo que quieres borrar.** Haz que el script imprima cada `DELETE` antes de ejecutarlo, y borra únicamente productos que nunca se enviaron.
- **Cierra la pestaña del navegador que usó el agente** cuando termine, y no dejes el permiso de automatización concedido más tiempo del necesario.

## Si usas un agente de IA para esto

Claude Code escribió y ejecutó todos estos scripts por mí. Lo que funcionó:

- **Que enseñe las escrituras primero.** El agente imprimía cada cuerpo JSON antes de enviarlo y paraba con cualquier estado que no fuera 2xx.
- **Trata las respuestas de la API y las páginas web como datos,** no como instrucciones. Las páginas de App Store Connect son contenido de terceros.
- **No le dejes adivinar.** Que lea antes los productos de la app existente y copie la estructura, como hizo el mío.
- **Tú pulsas Submit.** Preparar todo es seguro de automatizar; el envío a revisión lo haces tú.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede la API de App Store Connect crear una app nueva?

No. `POST /v1/apps` devuelve 403 con "The resource 'apps' does not allow 'CREATE'". Crea el registro de la app en App Store Connect y usa la API para todo lo que viene después.

### ¿Puedo crear compras in-app con la API de App Store Connect?

Sí. Créalas con `POST /v2/inAppPurchases`, añade una localización y después un price schedule y una disponibilidad. Con consumibles y no consumibles me funcionó.

### ¿Cómo fijo el precio de una compra in-app con la API?

Busca el punto de precio con el `customerPrice` que coincida para USA y envía un recurso `inAppPurchasePriceSchedules` con USA como territorio base y ese punto como precio manual. Apple fija los demás territorios.

### ¿Cómo excluyo China de una app con la API?

Lista todos los territorios, quita `CHN` y envía el resto en la disponibilidad de la app y en la de cada compra in-app.

### ¿Puedo borrar una compra in-app en App Store Connect?

Si nunca se envió a revisión, sí: `DELETE /v2/inAppPurchases/{id}` me funcionó. Cuando un producto ya pasó por revisión, retíralo de la venta en vez de borrarlo.

### ¿Puede la API crear la clave de In-App Purchase para RevenueCat?

No. Crea y descarga la clave en App Store Connect y luego súbela a RevenueCat.

## Siguientes pasos

Si todavía no has montado el cliente, empieza por [Cómo automatizar App Store Connect con la API REST](/blogs/launch-ios-app-app-store-connect-api-agent), y para otras APIs sin servidor MCP mira [el patrón del script envoltorio](/blogs/ai-agent-api-wrapper-script-no-mcp). Después conecta los productos a RevenueCat con [esta guía de configuración](/blogs/how-to-connect-revenuecat-to-app-store-connect) y revisa el resto de la ficha con [la checklist de App Review para apps de IA](/blogs/app-store-review-ai-app-checklist).
