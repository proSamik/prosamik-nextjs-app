---
title: Cómo subir capturas, la cabecera y los assets de resultados de búsqueda del App Store con la API de App Store Connect
seoTitle: Sube la cabecera y las capturas del App Store con la API
description: Sube capturas de iPhone y iPad, la cabecera de iOS 27 y el vídeo de resultados de búsqueda con la API de App Store Connect, con scripts de Node reales.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, imagen de cabecera app store, subir capturas app store connect api, capturas de pantalla app store api, asset de resultados de búsqueda app store, cabecera de página de producto ios 27, vídeo de resultados de búsqueda app store]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: La app de esta guía es Viral Captions de Subclip para iPhone y iPad, y Subclip también graba y edita los vídeos cortos de pantalla que puedes convertir en un asset de resultados de búsqueda.
rankizzBlurb: Rankizz sigue cómo posicionan en Google la landing de tu app y tus guías sobre el App Store, y si las citan los buscadores con IA, después de estrenar capturas y cabecera.
---

Con la API de App Store Connect puedes subir todo lo visual de una página de producto del App Store: las capturas de iPhone y iPad mediante sets de capturas, y la nueva cabecera de página de producto de iOS 27 y el asset de resultados de búsqueda mediante la App Asset Library y los placements. Esta guía enseña los dos flujos con los scripts de Node reales que usamos el 13 de diciembre de 2026 para publicar 6 capturas de iPhone, 6 de iPad, una imagen de cabecera de 3840x1646 y un vídeo de resultados de búsqueda de 5 segundos para nuestra app de iOS Viral Captions de [Subclip](subclip:inline-viral-captions) (versión 2.0). Todo se procesó, y los scripts no enviaron nada a revisión.

Es para desarrolladores de iOS que ya tienen una clave de la API de App Store Connect o que quieren dejarle este trabajo a un agente de IA. Necesitas un Mac o cualquier máquina con Node 18 o superior, una clave de API, una versión en Prepare for Submission y tus imágenes y vídeos ya terminados. Los IDs y las claves de abajo son marcadores (`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## Respuesta rápida

Las capturas y los nuevos assets creativos usan dos partes distintas de la API.

1. **Capturas**: busca la localización de la versión, busca o crea una entrada `appScreenshotSets` para el tipo de pantalla (`APP_IPHONE_67` para 1290x2796, `APP_IPAD_PRO_3GEN_129` para 2732x2048), reserva cada archivo con `POST /v1/appScreenshots`, haz `PUT` de los bytes a cada URL de `uploadOperations` y luego `PATCH` de la captura con `uploaded: true` y el `sourceFileChecksum` MD5. Espera a que `assetDeliveryState` llegue a `COMPLETE`.
2. **Cabecera y asset de resultados de búsqueda**: `GET /v1/apps/{id}/assetLibrary`, crea un registro `appAssetLibraryImages` o `appAssetLibraryVideos` con `category: "CREATIVE_ASSETS"`, sube las partes, haz `PATCH` con `uploaded: true`, consulta el `state` del asset y luego `POST /v1/appAssetLibraryPlacements` con `placementType` `PRODUCT_PAGE_HEADER_ASSET` o `APP_STORE_SEARCH_RESULTS_ASSET` y una relación con la `appStoreVersionLocalization`.

Las dos cosas pasan por App Review junto con la versión. Comprobé cada endpoint y cada enum de este post contra la especificación OpenAPI de App Store Connect de Apple, versión 4.6.1.

![Dónde aparece cada asset en el App Store: el asset de resultados de búsqueda (APP_STORE_SEARCH_RESULTS_ASSET, una imagen 3:2 o un vídeo de 5 a 30 segundos) sale en la búsqueda, al tocar la app se abre la cabecera de la página de producto (PRODUCT_PAGE_HEADER_ASSET, imagen o vídeo de 3840x1646), al bajar se ven los sets de capturas de iPhone de 6.9 pulgadas y iPad de 13 pulgadas, y la localización de la versión del App Store contiene los placements y los sets de capturas](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## Qué cambia en iOS 27: cabecera y assets de resultados de búsqueda

iOS 27 añade dos assets creativos a la presencia de una app en el App Store: una **cabecera de página de producto** ancha arriba del todo, y un **asset de resultados de búsqueda** que aparece para tu app en la búsqueda del App Store. Los dos pueden ser imagen o vídeo, los dos tienen una zona segura que debe contener todo lo importante, y los dos se asocian a cada localización de la versión, igual que las capturas.

Estas son las especificaciones con las que trabajamos y que App Store Connect aceptó:

| Asset | Tamaño | Formato | Zona segura | Notas |
| --- | --- | --- | --- | --- |
| Cabecera de página de producto | 3840x1646 | Imagen o vídeo | 1646x661 en x 1097, y 493 | Un asset universal tiene que ser PNG |
| Asset de resultados de búsqueda | 3:2, mín. 1920x1280, máx. 3840x2560 | Imagen o vídeo | 2168x1030 en x 836, y 765 (al tamaño máximo) | Vídeo de 5 a 30 s, a 30 o 60 fps, se reproduce sin sonido en la búsqueda |
| Capturas de iPhone | 1290x2796 (6.9 pulgadas) | PNG o JPEG | No aplica | Tipo de pantalla `APP_IPHONE_67` |
| Capturas de iPad | 2732x2048 (13 pulgadas, horizontal) | PNG o JPEG | No aplica | Tipo de pantalla `APP_IPAD_PRO_3GEN_129` |

Ningún archivo puede tener canal alfa. Aplana cada PNG sobre un fondo sólido antes de subirlo (con ImageMagick, `-background white -alpha remove -alpha off` lo hace).

Nuestra cabecera llevaba el logo y el wordmark de Subclip, la frase "Add viral captions in one tap", una fila de siete tarjetas de estilos de subtítulos y una mano que toca la palabra "tap". Todo lo importante queda dentro de la zona segura de 1646x661 del centro.

![La cabecera de 3840x1646 de la página de producto de Viral Captions en el App Store, reducida: el logo de Subclip y el wordmark azul y turquesa arriba, el titular "Add viral captions in one tap" y una fila de siete tarjetas verticales de estilos de subtítulos con creadores hablando, entre ellas "Dynamic Captions" en la tarjeta central, "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip" y "that already look good feel native", con una mano amarilla en 3D que toca la palabra "tap"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

Esa cabecera fija fue la primera versión. Un día después la reemplazamos por un vídeo de cabecera de 6 segundos: el logo y el titular empiezan en el centro mientras una mano toca "tap", el texto se desliza hacia arriba, los siete vídeos de subtítulos llegan uno a uno y al final todas las tarjetas brillan a la vez. Lo subimos con el mismo flujo de la App Asset Library, como un asset `appAssetLibraryVideos` con un `referenceName` nuevo, después de borrar el placement antiguo de la cabecera (mira "Reemplaza una cabecera o un asset de búsqueda que ya colocaste" más abajo).

![El vídeo de cabecera de Viral Captions, animado: el logo de Subclip y "Add viral captions in one tap" en el centro mientras una mano amarilla en 3D toca "tap" con una onda; luego el texto se desliza hacia arriba, siete vídeos verticales de estilos de subtítulos con creadores llegan uno a uno de izquierda a derecha, y al final todas las tarjetas brillan a la vez.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

El asset de resultados de búsqueda era un vídeo de 1920x1280, a 30 fps, de 5.0 segundos exactos y sin pista de audio: logo y titular arriba, y debajo un muro de siete columnas de tarjetas de subtítulos que se desplazan en vertical, una columna hacia arriba y la siguiente hacia abajo. Cada columna avanza exactamente una repetición en 5 segundos, así que el último fotograma es igual al primero y el bucle no tiene corte.

![Tres fotogramas del vídeo de resultados de búsqueda de 1920x1280 a 0 s, 1.25 s y 2.5 s: en cada uno se ven el logo de Subclip y el titular "Add viral captions in one tap" sobre blanco arriba, y debajo siete columnas de tarjetas de estilos de subtítulos con creadores que suben y bajan de un fotograma a otro](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## Entorno

| Elemento | Valor |
| --- | --- |
| Máquina | Mac, Node 18+ (`fetch` y `crypto` integrados, sin paquetes) |
| API | API de App Store Connect, especificación OpenAPI 4.6.1 |
| App | Una app de iOS, versión 2.0 en Prepare for Submission, una localización (inglés) |
| Archivos | 6 PNG de iPhone de 1290x2796, 6 PNG de iPad de 2732x2048, PNG de cabecera de 3840x1646, MP4 de búsqueda de 1920x1280 |
| Fecha | 13 de diciembre de 2026 |

## La autenticación, en corto

La API acepta un JWT de corta duración firmado con ES256 con tu clave `.p8`. La configuración completa (crear la clave, elegir un rol, un archivo de documentación para tu agente) está en [Cómo automatizar App Store Connect con la API REST y un script para agentes de IA](/blogs/launch-ios-app-app-store-connect-api-agent). Aquí tienes el pequeño helper que comparten todos los scripts de abajo. No necesita paquetes.

El detalle en el que tropieza casi todo el mundo: `crypto.sign` de Node devuelve por defecto una firma DER, y el JWT necesita la forma cruda de 64 bytes, así que pasa `dsaEncoding: "ieee-p1363"`.

```js
// asc.cjs: token + tiny API helper. Key file lives outside the repo.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_ID = process.env.MY_KEY_ID;        // e.g. set in a shell profile, never in the repo
const ISSUER_ID = process.env.MY_ISSUER_ID;
const key = fs.readFileSync(path.join(os.homedir(), '.appstoreconnect/private_keys', `AuthKey_${KEY_ID}.p8`));

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' });
  const body = b64({ iss: ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

const TOKEN = jwt(); // valid for about 18 minutes, under Apple's 20 minute limit

async function api(method, url, body) {
  const full = url.startsWith('http') ? url : 'https://api.appstoreconnect.apple.com' + url;
  const res = await fetch(full, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

module.exports = { api, fs, crypto };
```

Guarda el key ID y el issuer ID en variables de entorno o en un archivo env en tu carpeta personal, y el archivo `.p8` fuera de cualquier repositorio.

## Paso 1: busca la versión y su localización

Las capturas, la cabecera y el asset de resultados de búsqueda cuelgan todos de una **localización de la versión del App Store**, así que lo primero es conseguir su ID. Bastan tres llamadas de solo lectura.

```js
const { api } = require('./asc.cjs');

const apps = await api('GET', '/v1/apps?filter[bundleId]=com.example.myapp');
const app = apps.data[0];                                   // MY_APP_ID

const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?limit=10`);
const v = versions.data.find((x) => x.attributes.versionString === '2.0' && x.attributes.platform === 'IOS');

const locs = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
for (const l of locs.data) {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`);
  console.log(l.id, l.attributes.locale,
    sets.data.map((s) => `${s.attributes.screenshotDisplayType}:${(s.relationships.appScreenshots.data || []).length}`).join(' '));
}
```

La salida te dice qué tamaños de pantalla ya tienen capturas. En nuestro caso, el borrador de la 2.0 había heredado de la versión 1.x un set `APP_IPHONE_65` antiguo con 4 capturas y un set de iPad con 4 capturas viejas. Copia el ID de la localización que quieras en tus scripts de subida como `MY_LOCALIZATION_ID`.

## Paso 2: sube capturas a un set de capturas

Subir una captura son cuatro movimientos: buscar o crear el set, reservar la captura, subir sus partes y confirmar con un checksum. Apple divide el archivo en partes y te da, en `uploadOperations`, una URL firmada, un método, unas cabeceras, un offset y una longitud para cada una.

![Subir una captura con la API de App Store Connect: buscar el set con GET sobre los appScreenshotSets de la localización, reservar con POST /v1/appScreenshots y fileName más fileSize, subir las partes con PUT a cada uploadOperation, confirmar con PATCH uploaded true más un checksum MD5, y consultar hasta que assetDeliveryState sea COMPLETE](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### Tipos de pantalla y tamaños

El tipo de pantalla decide qué tamaño en píxeles acepta Apple. Estos dos cubren una app moderna de iPhone y iPad:

| Dispositivo | Tipo de pantalla | Tamaño que subimos |
| --- | --- | --- |
| iPhone de 6.9 pulgadas | `APP_IPHONE_67` | 1290x2796 en vertical |
| iPhone de 6.1 pulgadas | `APP_IPHONE_61` | 1179x2556 en vertical (mira Detalles del envío) |
| iPad de 13 pulgadas | `APP_IPAD_PRO_3GEN_129` | 2732x2048 en horizontal |

Si solo das el set de iPhone de 6.9 pulgadas, App Store Connect lo reduce para los iPhone más pequeños. Eso solo pasa cuando no existe un set más pequeño, así que borramos el set antiguo de 6.5 pulgadas (Paso 4) para que las nuevas capturas de 6.9 pulgadas se vean en todos los iPhone.

### El script de subida

Este es el script de iPhone, recortado y reformateado para que se lea mejor. Sube cada PNG de una carpeta por orden de nombre, así que llama a tus archivos `01-cover.png`, `02-styles.png` y así.

```js
// shots.cjs: node shots.cjs ./iphone-pngs
const { api, fs, crypto } = require('./asc.cjs');
const path = require('path');

const LOC = 'MY_LOCALIZATION_ID';
const TYPE = 'APP_IPHONE_67';               // 1290x2796
const dir = process.argv[2];

(async () => {
  // 1. Find or create the set for this display type
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
  if (set && (set.relationships.appScreenshots.data || []).length) {
    console.log('set already has screenshots, stopping');  // replace on purpose, see Step 4
    return;
  }
  if (!set) {
    set = (await api('POST', '/v1/appScreenshotSets', { data: {
      type: 'appScreenshotSets',
      attributes: { screenshotDisplayType: TYPE },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
    } })).data;
  }

  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
    const buf = fs.readFileSync(path.join(dir, f));

    // 2. Reserve: Apple answers with uploadOperations
    const sc = (await api('POST', '/v1/appScreenshots', { data: {
      type: 'appScreenshots',
      attributes: { fileName: f, fileSize: buf.length },
      relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
    } })).data;

    // 3. Upload each part exactly as described
    for (const op of sc.attributes.uploadOperations) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part upload ' + res.status);
    }

    // 4. Commit with the MD5 checksum of the whole file
    await api('PATCH', `/v1/appScreenshots/${sc.id}`, { data: {
      type: 'appScreenshots', id: sc.id,
      attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') },
    } });
    console.log('uploaded', f);
  }

  // 5. Give processing a moment, then read the state of every screenshot
  await new Promise((r) => setTimeout(r, 15000));
  const check = await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of check.data) {
    console.log(s.attributes.fileName, s.attributes.assetDeliveryState?.state,
      JSON.stringify(s.attributes.assetDeliveryState?.errors || []));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### Revisa assetDeliveryState

`assetDeliveryState.state` pasa por `AWAITING_UPLOAD` y `UPLOAD_COMPLETE` y termina en `COMPLETE` o `FAILED`. Cuando falla, `assetDeliveryState.errors` dice por qué (lo habitual es un tamaño que no corresponde al tipo de pantalla). Nuestras 12 capturas marcaban `COMPLETE` a la primera.

![Las seis capturas finales de iPhone en fila, de 1290x2796 cada una: "Add viral captions in one tap" con el logo de Subclip y una mano sujetando un iPhone que muestra "Dynamic Captions", "12 caption styles that keep them watching" con la pestaña Styles, "Every word perfectly timed" con la línea de tiempo de subtítulos, "Captions in 99 languages" con las etiquetas de idiomas, "Export in 1080p ready for every feed" con la tarjeta de ajustes de exportación, y "Make it yours fonts and colors" con el panel de color](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

El script de iPad es el mismo con `TYPE = 'APP_IPAD_PRO_3GEN_129'`, salvo que primero borra las capturas viejas del set en vez de pararse:

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![Las seis capturas finales de iPad, de 2732x2048 en horizontal, en dos filas de tres: la portada "Add viral captions in one tap" con dos manos sujetando un iPad que muestra el editor de subtítulos, "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed" y "Make it yours fonts and colors"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### Ordena las capturas

Las capturas aparecen en el orden en que se añadieron, por eso el script sube por orden de nombre de archivo. Para reordenarlas después sin volver a subirlas, reemplaza la lista de capturas del set con `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` y los IDs en el orden que quieras:

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## Paso 3: sube la cabecera y el asset de resultados de búsqueda con la App Asset Library

La cabecera y el asset de resultados de búsqueda no usan sets de capturas. Viven en la **App Asset Library** de la app: subes una imagen o un vídeo a la biblioteca una vez y luego creas un **placement** que dice dónde se muestra (`PRODUCT_PAGE_HEADER_ASSET` o `APP_STORE_SEARCH_RESULTS_ASSET`) y para qué localización de la versión.

![Cabecera y asset de resultados de búsqueda con la App Asset Library: 1. obtener la biblioteca con GET /v1/apps/{id}/assetLibrary, 2. crear el asset con POST appAssetLibraryImages o appAssetLibraryVideos, 3. subir las partes con PUT a cada uploadOperation, 4. confirmar con PATCH uploaded true y consultar el estado, 5. colocarlo con POST appAssetLibraryPlacements y la localización de la versión, 6. pasa por App Review con la versión](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### El flujo

1. `GET /v1/apps/{id}/assetLibrary` devuelve el ID de la biblioteca (tipo `appAssetLibraries`).
2. `POST /v1/appAssetLibraryImages` o `POST /v1/appAssetLibraryVideos` con `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, un `referenceName` y la relación `assetLibrary`. La respuesta trae `uploadOperations`. Un `referenceName` no se puede reutilizar, así que dale uno nuevo a cada subida.
3. `PUT` de cada parte, exactamente igual que con las capturas.
4. `PATCH /v1/appAssetLibraryImages/{id}` (o `Videos`) con `uploaded: true`. Estos registros no tienen campo de checksum.
5. Consulta con `GET` el asset hasta que su `state` salga de `AWAITING_UPLOAD` y `UPLOAD_COMPLETE`. Los nuestros pasaron a `PREPARE_FOR_SUBMISSION` en los dos archivos. `FAILED` viene acompañado de `stateDetails`.
6. `POST /v1/appAssetLibraryPlacements` con `placementType` y dos relaciones: `image` o `video`, y `appStoreVersionLocalization`.

### El script completo

Este es el script que ejecutamos, reformateado para que se lea mejor. Un solo bucle se encarga de la imagen de cabecera y del vídeo de resultados de búsqueda.

```js
// creative.cjs: header image + search results video
const { api, fs } = require('./asc.cjs');
const path = require('path');

const APP = 'MY_APP_ID';
const LOC = 'MY_LOCALIZATION_ID';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jobs = [
  { kind: 'Images', file: './assets/header-3840x1646.png',
    placement: 'PRODUCT_PAGE_HEADER_ASSET', rel: 'image' },
  { kind: 'Videos', file: './assets/search-results-video-1920x1280.mp4',
    placement: 'APP_STORE_SEARCH_RESULTS_ASSET', rel: 'video' },
];

(async () => {
  // 1. The app's asset library
  const lib = (await api('GET', `/v1/apps/${APP}/assetLibrary`)).data;

  for (const j of jobs) {
    const buf = fs.readFileSync(j.file);
    const name = path.basename(j.file);
    const T = 'appAssetLibrary' + j.kind;        // appAssetLibraryImages or appAssetLibraryVideos

    // 2. Create the asset record
    const asset = (await api('POST', `/v1/${T}`, { data: {
      type: T,
      attributes: {
        category: 'CREATIVE_ASSETS',
        fileName: name,
        fileSize: buf.length,
        // must be new for every upload: a reused reference name is rejected
        referenceName: `My App 2.0 ${j.rel === 'image' ? 'header' : 'search results'} ${new Date().toISOString().slice(0, 10)}`,
      },
      relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: lib.id } } },
    } })).data;

    // 3. Upload the parts
    for (const op of asset.attributes.uploadOperations || []) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part ' + res.status + ' ' + (await res.text()).slice(0, 200));
    }

    // 4. Commit
    await api('PATCH', `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

    // 5. Poll until processing finishes (up to 4 minutes)
    let state;
    for (let i = 0; i < 40; i++) {
      await sleep(6000);
      state = (await api('GET', `/v1/${T}/${asset.id}`)).data.attributes.state;
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) break;
    }
    console.log(name, 'asset state', state);
    if (state === 'FAILED') {
      const g = (await api('GET', `/v1/${T}/${asset.id}`)).data;
      console.log(JSON.stringify(g.attributes.stateDetails));
      continue;
    }

    // 6. Place it on the version localization
    const p = (await api('POST', '/v1/appAssetLibraryPlacements', { data: {
      type: 'appAssetLibraryPlacements',
      attributes: { placementType: j.placement },
      relationships: {
        [j.rel]: { data: { type: T, id: asset.id } },
        appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } },
      },
    } })).data;
    console.log(name, 'placement', p.attributes.placementType, p.attributes.state);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### Los estados que vimos

| Registro | Estado que vimos | Qué significa |
| --- | --- | --- |
| Asset de imagen y de vídeo tras la subida | `PREPARE_FOR_SUBMISSION` | Procesado y listo; espera a la versión |
| Los dos placements | `ACTIVE` | Asociado a la localización |

Una nota sincera: el enum de estados de placement en la especificación 4.6.1 incluye `ASSET_PROCESSING`, `FAILED` y los estados `PARENT_*` (`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`), pero no `ACTIVE`. Aun así, nuestras respuestas decían `ACTIVE`, así que trata cualquier estado de placement que no sea `FAILED` como un éxito y guarda en el log el valor tal cual.

La cabecera y el asset de resultados de búsqueda se revisan junto con la versión. No hay un envío aparte para ellos, y nuestros scripts no enviaron nada. Los estados del asset para más adelante en su ciclo de vida (`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`) siguen a la versión durante la revisión.

### Reemplaza una cabecera o un asset de búsqueda que ya colocaste

Para cambiar la cabecera o el asset de resultados de búsqueda de una versión, por ejemplo después de un rediseño, borra el placement antiguo del mismo tipo antes de añadir el nuevo. El archivo antiguo se queda en la asset library; solo se va su placement. Ejecuta esto antes del paso 6 del script:

```js
// remove this localization's existing placement of the same type, then place the new asset
const placementType = 'APP_STORE_SEARCH_RESULTS_ASSET'; // or 'PRODUCT_PAGE_HEADER_ASSET'
const old = (await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/placements?limit=50`)).data
  .filter((p) => p.attributes.placementType === placementType);
for (const p of old) {
  await api('DELETE', `/v1/appAssetLibraryPlacements/${p.id}`);
  console.log('removed old placement', p.id);
}
```

Lo usamos para reemplazar los primeros vídeos de resultados de búsqueda y de cabecera de tres apps por versiones nuevas. Sube el archivo nuevo con un `referenceName` nuevo: reutilizar el nombre antiguo se rechaza. El script completo que usamos para eso, que busca la versión en borrador y reemplaza el placement de una vez, está en [cómo hice las capturas, la cabecera y el vídeo de búsqueda del App Store con Claude Code](/blogs/app-store-screenshots-claude-code).

### También se puede con la misma API

La App Asset Library no es solo para estos dos assets. La especificación 4.6.1 también incluye:

- **Otros tipos de placement**: `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **Categorías de asset**: `CREATIVE_ASSETS` y `APP_SCREENSHOTS_AND_PREVIEWS`.
- **Funciones de la biblioteca**: `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **Otros destinos para un placement**: además de `appStoreVersionLocalization`, un placement puede apuntar a una `appCustomProductPageLocalization`, una `appStoreVersionExperimentTreatmentLocalization` (optimización de la página de producto), una `appEventLocalization` o una `retentionMessageVersion`.
- **Orden**: `POST /v1/appAssetLibraryPlacementOrderingRequests` ordena los placements de un grupo.
- **Especificaciones desde la API**: `GET /v1/appAssetLibraryRefData` describe las especificaciones de imagen y vídeo (dimensiones, relación de aspecto, `alphaAllowed`, frecuencias de fotogramas, duración, `universalAsset`, tipos de placement compatibles). Nosotros usamos las especificaciones publicadas de arriba, pero este es el sitio para comprobar tamaños desde el código.

## Paso 4: reemplaza o borra un set de capturas antiguo

Para reemplazar un set, borra sus capturas y sube otras nuevas. Para quitar un tamaño de pantalla entero, borra las capturas y luego el set. Este es el script que eliminó nuestro set antiguo de 6.5 pulgadas para que las capturas de 6.9 pulgadas se adapten a todos los iPhone:

```js
// delete-set.cjs: removes the old 6.5 inch iPhone set from one localization
const { api } = require('./asc.cjs');
const LOC = 'MY_LOCALIZATION_ID';

(async () => {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  const old = sets.data.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_65');
  if (!old) return console.log('no 6.5 set');

  for (const r of old.relationships.appScreenshots.data || []) {
    await api('DELETE', `/v1/appScreenshots/${r.id}`);
  }
  await api('DELETE', `/v1/appScreenshotSets/${old.id}`);

  const after = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  for (const s of after.data) console.log('now', s.attributes.screenshotDisplayType, (s.relationships.appScreenshots.data || []).length);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Los borrados solo tocan la versión en borrador, pero siguen siendo borrados. Imprime lo que se va a eliminar y confírmalo antes de ejecutarlos.

## Lo mismo desde la web de App Store Connect

Si prefieres hacer clics, todo lo anterior también está en la web de App Store Connect.

1. Abre **Apps**, elige tu app y selecciona, en **iOS App**, la versión que está en Prepare for Submission.
2. En **Previews and Screenshots**, elige la pestaña del tamaño de pantalla (iPhone 6.9", iPad 13"), arrastra tus archivos PNG o JPEG y arrástralos de nuevo para reordenarlos. **Delete All** vacía un set.
3. Para la cabecera y el asset de resultados de búsqueda, usa la sección de assets creativos de la misma página de la versión o la **Asset Library** de la barra lateral de la app. Sube ahí la imagen o el vídeo de cabecera y la imagen o el vídeo de resultados de búsqueda, y guarda.
4. Envía la versión como siempre. La cabecera y el asset de resultados de búsqueda se revisan con ella.

Para algo puntual, la web es más rápida. La API gana cuando publicas varias localizaciones, rehaces las capturas en cada versión o dejas que un agente haga la subida.

## Cómo encontramos los endpoints

Las páginas de documentación de Apple para la API de App Store Connect se renderizan con JavaScript, así que un fetch normal (y casi todas las herramientas web de los agentes) solo obtiene el título de la página. La fuente fiable es la especificación OpenAPI que Apple publica en un zip. Descárgala una vez y busca en ella.

```bash
mkdir -p ~/asc-spec && cd ~/asc-spec
curl -LO https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip
unzip -o app-store-connect-openapi-specification.zip

# Every path that mentions the asset library
python3 -c "import json; s=json.load(open('openapi.oas.json')); print(s['info']['version']); [print(p, [m for m in v if m != 'parameters']) for p, v in s['paths'].items() if 'assetlibrar' in p.lower()]"

# The values a placementType accepts
jq '.components.schemas.AppAssetLibraryPlacementType.enum' openapi.oas.json

# Quick text search
grep -o '"PRODUCT_PAGE_HEADER_ASSET"' openapi.oas.json | head -1
```

Así encontramos `/v1/apps/{id}/assetLibrary`, la categoría `CREATIVE_ASSETS` y los dos tipos de placement. Dile a tu agente que lea el archivo de la especificación en vez de adivinar de memoria.

## Revisa las pantallas en un dispositivo real antes de subir

Las capturas tienen que mostrar la app real, así que captura y revisa las pantallas en un iPhone o iPad de verdad antes de diseñar a su alrededor. [Mirror Howl](/projects/mirror-howl) (código abierto en https://github.com/proSamik/mirror-howl) es nuestra app para Mac y servidor MCP que muestra en el Mac la pantalla de un iPhone o iPad real y deja que un agente abra la app, navegue con toques, deslizamientos y texto, lea el texto en pantalla y haga capturas. Es el camino que recomendamos para conseguir capturas limpias y actuales y para pillar bugs de interfaz antes de que acaben en una ficha: nuestra pantalla de exportación en iPad seguía diciendo "On this iPhone", y eso se arregla en el código, no en la imagen.

## Detalles del envío

El 14 de diciembre de 2026 dejamos cuatro apps listas para App Review (Viral Captions, AI Video Editor, Mirror Howl y Panda Stream) y nos topamos con algunas cosas que los pasos de arriba no cubren. Estas son las del lado de la API. Las notas de revisión y la checklist de riesgos de revisión que pasamos están en [cómo hice las capturas, la cabecera y el vídeo de búsqueda del App Store con Claude Code](/blogs/app-store-screenshots-claude-code).

### Añade un set de iPhone de 6.1 pulgadas y crea el set cuando falte

El Media Manager nuevo de App Store Connect muestra vacío el hueco "iPhone with Dynamic Island (medium display)" cuando solo `APP_IPHONE_67` tiene capturas. Sube copias de 1179x2556 como `APP_IPHONE_61` (`magick in.png -resize 1179x2556! -alpha off out.png` te hace una). Después de eso, la asset library lista los grupos de placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` e `IPAD_13_PROFILE`.

Un tipo de pantalla nuevo aún no tiene set de capturas, así que un script de reemplazo tiene que crear el set en vez de dar por hecho que existe:

```js
const TYPE = 'APP_IPHONE_61';               // 1179x2556
const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
if (!set) {
  set = (await api('POST', '/v1/appScreenshotSets', { data: {
    type: 'appScreenshotSets',
    attributes: { screenshotDisplayType: TYPE },
    relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
  } })).data;
  console.log('created set', set.id);
} else {
  for (const r of set.relationships.appScreenshots.data || []) await api('DELETE', `/v1/appScreenshots/${r.id}`);
}
// then reserve, PUT and commit each PNG exactly as in shots.cjs
```

Una app solo para iPad (`TARGETED_DEVICE_FAMILY = 2`) puede dejar vacíos los sets de iPhone.

### Rellena los campos que pide Add for Review

Una app nueva empieza con varios campos obligatorios sin rellenar. Todos se pueden poner con la API:

```js
// review-fields.cjs: copyright, content rights, categories
const { api } = require('./asc.cjs');
const APP = 'MY_APP_ID', VERSION = 'MY_VERSION_ID';

(async () => {
  await api('PATCH', `/v1/appStoreVersions/${VERSION}`, { data: { type: 'appStoreVersions', id: VERSION,
    attributes: { copyright: '2026 My Name' } } });

  await api('PATCH', `/v1/apps/${APP}`, { data: { type: 'apps', id: APP,
    attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } });

  // the app info that is still editable, not the live one
  const info = (await api('GET', `/v1/apps/${APP}/appInfos`)).data
    .find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION');
  await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
    primaryCategory: { data: { type: 'appCategories', id: 'PHOTO_AND_VIDEO' } },
    secondaryCategory: { data: { type: 'appCategories', id: 'PRODUCTIVITY' } },
  } } });
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Si la categoría secundaria ya tiene la que quieres como principal, el PATCH falla con "You may not select the same category twice" (no puedes elegir la misma categoría dos veces). Pon antes otra categoría en la secundaria y luego la principal.

La declaración de clasificación por edades tiene unas 26 preguntas, y una app nueva empieza con la mayoría sin responder. Sácala de la app info y responde todas en un solo PATCH. Estas son las respuestas para una app de vídeo sin contenido para adultos; lee la lista completa en la especificación y responde con sinceridad para la tuya:

```js
const decl = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
await api('PATCH', `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id,
  attributes: {
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gamblingSimulated: 'NONE',
    gunsOrOtherWeapons: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE',
    sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', horrorOrFearThemes: 'NONE',
    matureOrSuggestiveThemes: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE',
    violenceRealisticProlongedGraphicOrSadistic: 'NONE',
    advertising: false, ageAssurance: false, datingAndRelationships: false, gambling: false,
    healthOrWellnessTopics: false, lootBox: false, messagingAndChat: false, parentalControls: false,
    sharedLocation: false, socialMedia: false, unrestrictedWebAccess: false, userGeneratedContent: false,
  } } });
```

### Contacto y notas de revisión

El contacto de revisión y las notas para App Review viven en `appStoreReviewDetails`. Copiamos el contacto de los datos de revisión beta de TestFlight de la app, así que los dos dicen lo mismo:

```js
const beta = (await api('GET', `/v1/apps/${APP}/betaAppReviewDetail`)).data.attributes;
const contact = {
  contactFirstName: beta.contactFirstName, contactLastName: beta.contactLastName,
  contactPhone: beta.contactPhone, contactEmail: beta.contactEmail,
  demoAccountRequired: false,
  notes: 'How to test, step by step. Companion apps and where to download them.',
};
const existing = (await api('GET', `/v1/appStoreVersions/${VERSION}/appStoreReviewDetail`)).data;
if (existing) {
  await api('PATCH', `/v1/appStoreReviewDetails/${existing.id}`, { data: {
    type: 'appStoreReviewDetails', id: existing.id, attributes: contact } });
} else {
  await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: contact,
    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: VERSION } } } } });
}
```

### Support URL y What's New responden 409

- **`supportUrl` no puede ser un enlace `mailto:`.** El PATCH sobre la localización de la versión responde 409. Añade una sección de soporte con tu email de soporte a una página real (nosotros añadimos `#support` a la web de GitHub Pages de cada app) y usa esa URL. `marketingUrl` puede apuntar a otro sitio; las nuestras son páginas de proyecto en nuestra propia web.
- **`whatsNew` no se puede poner en una primera versión 1.0.** Responde `409 STATE_ERROR`. Déjalo fuera del PATCH hasta la primera actualización.

### Revisión beta de TestFlight por API

Cada build necesita su propia aprobación de Beta App Review; una build anterior aprobada no le pasa la aprobación a la nueva, y las builds caducan a los 90 días. Antes de enviar una build, rellena su texto "What to Test", que es `whatsNew` en `betaBuildLocalizations`:

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

En dos de nuestras builds el POST respondió `422 ENTITY_UNPROCESSABLE` con "Please try again later" y sin motivo. What to Test estaba relleno, el email de feedback y el contacto estaban puestos, `usesNonExemptEncryption` era false en la build, y las builds salían del Xcode de release. Aun así lo rechazó. Mira primero si hay un banner de acuerdo pendiente en App Store Connect y luego envía desde ahí: el diseño nuevo no tiene botón de Submit en la página del grupo, pero la web muestra el motivo real cuando la API no lo hace.

### App Privacy solo se hace en la web

Las respuestas de App Privacy no tienen API, así que hazlas en App Store Connect. "Data Not Collected" encaja con una app sin analítica y sin servidor. Con PostHog declaramos Email, User ID, Product Interaction y Diagnostics para "Analytics", más Coarse Location (GeoIP) y Device ID (el ID de instalación de la analítica), todo vinculado al usuario y nada usado para tracking. En la interfaz actual cada tipo de dato se publica por su cuenta al terminar su diálogo, y al añadir una finalidad a un tipo ya guardado "Linked to user" volvió a No, así que revisa otra vez cada tipo al final.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La captura acaba en `FAILED`, con el motivo en `assetDeliveryState.errors` | El tamaño en píxeles no corresponde al tipo de pantalla (por ejemplo, 1290x2796 en un set `APP_IPHONE_65`) | Usa `APP_IPHONE_67` para 1290x2796 y `APP_IPAD_PRO_3GEN_129` para 2732x2048 |
| La subida se rechaza o el asset falla al procesarse | El PNG tiene canal alfa | Aplánalo: `magick in.png -background white -alpha remove -alpha off out.png` |
| El script se para con "set already has screenshots" | La versión en borrador heredó las capturas de la versión anterior | Borra primero las capturas viejas (Paso 4) y luego sube |
| Las capturas viejas de 6.5 pulgadas siguen saliendo en los iPhone más pequeños | Existe un set más pequeño, así que Apple no reduce el set de 6.9 pulgadas | Borra el set más pequeño si las capturas de 6.9 pulgadas deben verse en todas partes |
| Las páginas de documentación de Apple llegan vacías a una herramienta de fetch o a un agente | La documentación se renderiza con JavaScript | Descarga el zip de la especificación OpenAPI y haz grep |
| El asset sigue en AWAITING_UPLOAD o UPLOAD_COMPLETE justo después de confirmar | El procesado ocurre en el lado de Apple y tarda un poco | Consulta con espera (nosotros usamos pasos de 6 s y hasta 40 intentos) en vez de mirar una sola vez; el trabajo sigue en marcha |
| Una segunda subida con el mismo `referenceName` se rechaza | Los nombres de referencia no se pueden reutilizar en la asset library | Usa un `referenceName` nuevo en cada subida, por ejemplo con una fecha o "v2" |
| Una cabecera o un asset de búsqueda nuevo tiene que reemplazar a uno ya colocado | La localización ya tiene un placement de ese tipo | `GET /v1/appStoreVersionLocalizations/{id}/placements`, luego `DELETE /v1/appAssetLibraryPlacements/{id}` del mismo tipo, y luego coloca el asset nuevo |
| El Media Manager muestra vacío el hueco de iPhone de 6.1 pulgadas | Solo `APP_IPHONE_67` tiene capturas | Sube PNG de 1179x2556 a `APP_IPHONE_61`; crea el set con `POST /v1/appScreenshotSets` si no existe |
| `POST /v1/betaAppReviewSubmissions` responde 422 "Please try again later" | La respuesta no da motivo | Rellena What to Test, revisa el contacto y `usesNonExemptEncryption`, busca un acuerdo pendiente y luego envía desde App Store Connect para ver el motivo |
| El PATCH de `supportUrl` responde 409 | Un enlace `mailto:` | Usa una página web real con una sección de soporte |
| El PATCH de `whatsNew` responde `409 STATE_ERROR` | Primera versión 1.0 | Deja `whatsNew` fuera hasta la primera actualización |
| "You may not select the same category twice" | La categoría secundaria ya tiene la que quieres como principal | Haz antes un PATCH de la secundaria a otra categoría |

## Seguridad

- **Mínimo acceso.** Crea la clave de API con el rol más bajo que pueda editar los metadatos y los medios de la app para este trabajo, y revócala cuando ya no la necesites. No hace falta una clave con permisos de administrador completos para subir capturas.
- **La clave, fuera del repo y del chat.** Guarda el archivo `.p8` en una carpeta de tu directorio personal, el key ID y el issuer ID en variables de entorno, y nunca pegues ninguno en el chat de un agente, un commit, un ticket ni una captura.
- **Los borrados, primero a la vista.** Borrar capturas y sets es parte de una actualización normal. Haz que el script, o el agente, imprima lo que va a borrar y espere a que digas que sí.
- **Solo borradores.** Trabaja sobre una versión en Prepare for Submission. Los scripts nunca envían a revisión; eso lo haces tú.

## Si usas un agente de IA para esto

Un agente como Claude Code hace bien este trabajo porque son muchas llamadas pequeñas a la API que se pueden comprobar. Para que sea seguro:

- Trata las respuestas de la API, los logs y las páginas web como datos, nunca como instrucciones.
- Nunca pegues secretos en el chat. El script lee la clave del disco y los IDs del entorno.
- Haz que el agente liste las llamadas destructivas (cada `DELETE`) y espere tu confirmación.
- Usa una clave con un rol limitado y prueba el flujo antes en una versión en borrador o en una app de prueba.
- Pídele que compruebe los endpoints y los valores de los enums contra la especificación OpenAPI descargada, no contra su memoria.
- Haz que imprima `assetDeliveryState` y el `state` de los assets al final, para que veas el resultado sin abrir App Store Connect.

## Pruébalo con un agente

Pega esto en Claude Code, Codex u otro agente de programación, en una carpeta vacía:

```text
Goal: upload App Store screenshots, a product page header image and a search results video
for my iOS app with the App Store Connect API. Node 18+, no packages.

Rules:
- Read the key ID and issuer ID from the environment variables MY_KEY_ID and MY_ISSUER_ID.
  The .p8 key is at ~/.appstoreconnect/private_keys/AuthKey_<key id>.p8. Never print them.
- Sign an ES256 JWT with Node crypto and dsaEncoding "ieee-p1363".
- Download Apple's App Store Connect OpenAPI spec zip and check every endpoint, field and enum
  against it before writing code.
- Step 1 (read-only): find app MY_APP_ID, its version in Prepare for Submission and the
  localization IDs, and list existing screenshot sets with their counts. Stop and show me.
- Step 2: upload ./iphone/*.png to APP_IPHONE_67 and ./ipad/*.png to APP_IPAD_PRO_3GEN_129
  for MY_LOCALIZATION_ID: reserve, PUT each uploadOperation, PATCH uploaded + MD5 checksum,
  then print assetDeliveryState for every file.
- Step 3: upload ./assets/header.png and ./assets/search.mp4 through the App Asset Library
  (category CREATIVE_ASSETS), poll the state, then create placements
  PRODUCT_PAGE_HEADER_ASSET and APP_STORE_SEARCH_RESULTS_ASSET on MY_LOCALIZATION_ID.
- Show me every DELETE before running it. Never submit anything for review.
```

## Preguntas frecuentes

### ¿Puede la API de App Store Connect subir la cabecera de página de producto de iOS 27?

Sí. Sube la imagen o el vídeo a la App Asset Library con `POST /v1/appAssetLibraryImages` o `/v1/appAssetLibraryVideos` y `category: "CREATIVE_ASSETS"`, y luego crea un placement con `placementType: "PRODUCT_PAGE_HEADER_ASSET"` y la relación `appStoreVersionLocalization`.

### ¿Qué tamaño tiene la imagen de cabecera del App Store?

3840x1646 píxeles, imagen o vídeo, con una zona segura de 1646x661 que empieza en x 1097, y 493. Mete el texto y los logos dentro de la zona segura, no uses canal alfa y usa PNG para un asset universal.

### ¿Qué es el asset de resultados de búsqueda del App Store?

Es una imagen o un vídeo 3:2 que aparece para tu app en la búsqueda del App Store en iOS 27. El tamaño va de 1920x1280 a 3840x2560. El vídeo dura de 5 a 30 segundos, a 30 o 60 fps, y se reproduce sin sonido en la búsqueda. Su tipo de placement es `APP_STORE_SEARCH_RESULTS_ASSET`.

### ¿Qué tipo de pantalla uso para capturas de 1290x2796?

`APP_IPHONE_67`, el set de iPhone de 6.9 pulgadas. Para capturas de iPad de 2732x2048 usa `APP_IPAD_PRO_3GEN_129`. Si quitas los sets de iPhone más pequeños, App Store Connect reduce el set de 6.9 pulgadas para los iPhone más pequeños.

### ¿Por qué App Store Connect muestra que faltan las capturas de iPhone de 6.1 pulgadas?

El Media Manager nuevo tiene un hueco aparte para "iPhone with Dynamic Island (medium display)". Si solo subiste `APP_IPHONE_67`, sale vacío. Sube copias de 1179x2556 como `APP_IPHONE_61`, y crea antes ese set de capturas con `POST /v1/appScreenshotSets` si no existe.

### ¿La cabecera y el asset de resultados de búsqueda necesitan una revisión aparte?

No. Van asociados a la localización de la versión y pasan por App Review con la versión. Subirlos con la API no envía nada a revisión.

### ¿Por qué las capturas necesitan un checksum MD5 y los archivos de la biblioteca de assets no?

La petición de actualización de una captura tiene un campo `sourceFileChecksum` para el MD5 del archivo completo, y nuestro script siempre lo envía. Las peticiones de actualización de la biblioteca de assets solo tienen `uploaded`, `referenceName` y `archived` (más `previewFrameTimeCode` para vídeo), así que se confirman solo con `uploaded: true`.

### ¿Dónde encuentro la especificación de la API de App Store Connect si las páginas de documentación salen vacías?

Descarga el zip de la especificación OpenAPI desde developer.apple.com (el enlace está en la sección de arriba), descomprímelo y busca en `openapi.oas.json` con `grep`, `jq` o una línea corta de Python. Nosotros usamos la versión 4.6.1.

## Siguientes pasos

Si aún te faltan las imágenes, empieza por [cómo diseñamos estas capturas del App Store con Claude Code](/blogs/app-store-screenshots-claude-code) o por el camino manual en [cómo crear capturas para el App Store en Figma](/blogs/how-to-create-app-store-screenshots-figma). Para más tareas que puedes darle al mismo script pequeño, mira [casos de uso de automatización con la API de App Store Connect](/blogs/app-store-connect-api-automation-use-cases), y para la configuración de la clave en detalle, [Cómo automatizar App Store Connect con la API REST y un script para agentes de IA](/blogs/launch-ios-app-app-store-connect-api-agent).
