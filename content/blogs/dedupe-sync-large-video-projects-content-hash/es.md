---
title: Cómo sincronizar proyectos de vídeo grandes sin volver a subirlos (deduplicación por hash de contenido)
seoTitle: Sincroniza proyectos de vídeo sin volver a subirlos
description: Guarda cada archivo multimedia una vez por su SHA-256, sube solo lo que falta al servidor, reutiliza copias locales al bajar y re-renderiza solo lo que cambió.
category: Herramientas para desarrolladores
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: deduplicación por hash de contenido
keywords: [almacenamiento direccionable por contenido, deduplicación de archivos con sha256, sincronizar archivos grandes sin volver a subir, sincronización de proyectos de vídeo, caché de hash por mtime y tamaño, subir solo los archivos que faltan, verificar descarga con sha256, invalidar caché de render, huella de rango de fotogramas, sincronización tipo git para vídeo]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: El editor de vídeo con IA de escritorio de Subclip sincroniza y renderiza proyectos en la nube así, y una edición pequeña sube un archivo de proyecto pequeño en vez de todos los vídeos otra vez.
rankizzBlurb: Rankizz comprueba si guías técnicas como esta posicionan en Google y se citan en las búsquedas con IA, con app web, API REST y servidor MCP.
---

Para sincronizar proyectos de vídeo grandes sin volver a subirlos, separa cada proyecto en un archivo de proyecto pequeño y sus archivos multimedia pesados, y guarda cada archivo multimedia una sola vez por cuenta, bajo su hash SHA-256. Antes de subir, envía la lista de hashes y deja que el servidor te diga cuáles le faltan. Sube solo esos. Al bajar, salta los archivos que ya tienes, copia los que tienes con otro nombre y verifica cada descarga contra su hash.

Esta guía es para quien desarrolla una app de escritorio o móvil cuyos proyectos referencian gigas de contenido: editores de vídeo, herramientas de diseño, editores de juegos, estaciones de audio. Sale de un desarrollo real: la sincronización de proyectos y el render en la nube de mi editor de vídeo de escritorio, Subclip. El formato de proyecto de abajo es genérico y los fragmentos están simplificados a propósito.

![Diagrama: una carpeta de proyecto con project.json y dos clips pasa por "Hash media", que usa una caché indexada por ruta, tamaño y fecha de modificación. El hasher envía una lista de hashes SHA-256 al servidor de sincronización, que responde cuáles faltan, por ejemplo clip-b. El hasher también genera un paquete ligero con el archivo de proyecto, los archivos pequeños y un manifiesto de blobs. El push sube solo los blobs que faltan a un almacén de blobs que guarda una copia por cuenta en blobs/<sha256>.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## Respuesta rápida

1. Deja los archivos pequeños (el JSON del proyecto, fuentes, miniaturas) dentro del paquete del proyecto. Saca todo lo que pase de un umbral (yo uso 1 MB) y guárdalo por su SHA-256.
2. Cachea los hashes por ruta, tamaño de archivo y fecha de modificación, para leer un vídeo de 2 GB una vez y no en cada sincronización.
3. Al subir, envía el manifiesto de hashes; el servidor responde con los que faltan; sube solo esos, en partes reanudables si son grandes.
4. Al bajar, salta los blobs que ya están en el proyecto, copia los que encuentres en local con otra ruta, descarga el resto y comprueba tamaño y hash mientras llegan.
5. Cuenta referencias de cada blob en el servidor, para que el almacenamiento cuente cada archivo una sola vez y solo se borre cuando nada apunte a él.

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Cliente | App de escritorio con Electron (`crypto` y streams de Node en el proceso principal) |
| Servidor | La API de una app web más almacenamiento de objetos (en mi caso, Cloudflare R2) |
| Forma del proyecto | Una carpeta de proyecto con una línea de tiempo en JSON, archivos pequeños y archivos multimedia grandes |
| Proyecto de prueba más grande | 1:44:00 de duración, 1,89 GB de contenido, con un vídeo de 1,26 GB |
| Hash | SHA-256 sobre el archivo completo |
| Marcadores de ejemplo | `api.example.com`, `my-bucket`, `<token>` |

## Paso 1: separa el proyecto en paquete y blobs

Un proyecto tiene dos tipos de datos. La línea de tiempo, los ajustes y los archivos pequeños cambian casi en cada edición y son diminutos. Los vídeos originales son enormes y casi nunca cambian. Trátalos distinto.

- **Paquete:** el JSON del proyecto más todos los archivos por debajo del umbral, comprimidos como siempre.
- **Blobs:** todos los archivos iguales o mayores que el umbral, listados en un manifiesto con su ruta en el proyecto, su hash y su tamaño. Los bytes del blob no van en el paquete.

Un umbral de alrededor de 1 MB deja las fuentes y miniaturas dentro del paquete (una petición en vez de decenas) y saca todos los archivos multimedia de verdad. Las versiones antiguas de la app que no entiendan el manifiesto deben recibir un mensaje claro del tipo «Este proyecto necesita una versión más reciente de la app» en vez de una importación rota. Los proyectos sin archivos grandes pueden seguir en el formato antiguo para que se abran en cualquier sitio.

## Paso 2: calcula el hash una vez y acuérdate

Calcular el hash de 1,89 GB desde disco tarda muchos segundos. Hacerlo en cada sincronización hace que sincronizar parezca lento aunque no haya cambiado nada. Cachea el resultado por ruta y fíate de él solo mientras el tamaño y la fecha de modificación del archivo no cambien.

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

Con la caché caliente, mi proyecto de prueba de 1,89 GB se hasheó en 1,5 segundos. Mantén la caché acotada (yo guardo las 20 000 entradas más usadas) y escríbela con un archivo temporal más rename, para que un fallo nunca deje una caché corrupta.

## Paso 3: sube solo lo que le falta al servidor

El push son dos llamadas. Primero el cliente envía el manifiesto; el servidor compara los hashes con lo que esa cuenta ya tiene y responde con los que faltan (y, si usas almacenamiento de objetos directamente, con URLs prefirmadas de subida solo para esos). Después el cliente sube esos blobs y el paquete ligero.

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

En el servidor, dos reglas lo mantienen correcto:

- **Comprueba la revisión base.** Rechaza un commit cuya revisión base no sea la última, como un `git push` rechazado. Entonces el cliente baja primero la versión más nueva, o guarda sus cambios como una copia aparte.
- **Confirma los blobs antes del commit.** Comprueba que cada hash del manifiesto ya existe en el almacenamiento antes de aceptar la revisión, para que una subida fallida nunca produzca un proyecto que apunta a la nada.

El efecto es enorme. En mis pruebas de render en la nube, la primera subida del proyecto de 1,89 GB tardó 5:49. Dos exportaciones posteriores del mismo proyecto subieron 0 bytes y terminaron el paso de subida en 12 a 17 segundos, porque todos los hashes ya estaban guardados. Si editas la línea de tiempo o un texto, solo se reenvía el archivo de proyecto pequeño; si cambias un clip por otro, solo se sube ese clip.

## Paso 4: baja con reutilización y verificación

Bajar es donde está casi todo el ahorro para colaboradores y segundos equipos. Para cada blob del manifiesto, toma el camino más barato.

![Diagrama: para cada blob del manifiesto, primero pregunta «¿ya está en este proyecto?». Si es así, se salta. Si no, pregunta «¿mismo hash en otro proyecto local?». Si es así, se copia en local. Si no, se descarga y, mientras llega, se comprueban tamaño y SHA-256. Si coincide, se conserva el archivo; si no, se borra y falla.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

Verifica mientras haces streaming, no después, para no leer dos veces un archivo grande:

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

Dos reglas más al bajar, sacadas del uso real:

- **Un pull es un único cambio deshacible.** Aplícalo como una sola revisión guardada, para que el usuario pueda deshacerlo desde el historial del proyecto, y recarga cualquier editor abierto.
- **Nunca pises cambios locales en silencio.** Si cambiaron los dos lados, para y ofrece dos opciones: usar la versión online (deshacible) o quedarte con ambas guardando la versión online como proyecto aparte.

## Paso 5: cuenta el almacenamiento una vez, borra por referencia

Como los blobs se indexan por contenido, dos proyectos que usan la misma entrevista de 1 GB comparten una sola copia guardada. Factura y cuenta la cuota de ese archivo una vez por cuenta, da igual cuántas versiones o duplicados lo usen. Duplicar un proyecto sincronizado no cuesta nada extra. Lleva las referencias por blob (funcionan bien filas de revisión a blob) y borra un blob solo cuando ninguna revisión apunta ya a él.

## Paso 6: re-renderiza solo los fotogramas que cambiaron

La misma idea sirve para el resultado renderizado. Divide la exportación en rangos de fotogramas y dale a cada rango una huella: un hash de todo lo que puede cambiar un píxel en ese rango. Si la huella no cambia, reutiliza el archivo renderizado.

![Diagrama: una línea de tiempo a 30 fps con tres rangos. De 0 a 10 segundos está listo, de 10 a 20 segundos está obsoleto por una edición en el segundo 15, y de 20 a 25,5 segundos todavía no tiene segmento. La huella de cada rango es un hash de los elementos del rango, la identidad de los medios, los ajustes de todo el proyecto y los ajustes de exportación. El plan de exportación reutiliza de 0 a 10 y renderiza de 10 a 25,5, y luego une las partes en orden, copiando el vídeo y recodificando el audio. Una nota dice que una edición fuera de un rango lo deja válido, mientras que un cambio de lienzo o de subtítulos deja todos los rangos obsoletos.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

Qué entra en la huella de un rango:

- todos los elementos de la línea de tiempo que se solapan con el rango (clips, audio, texto, gráficos, fondo);
- los medios que usan esos elementos, por identidad más tamaño y fecha de modificación;
- cualquier archivo al que apunte un elemento, como un gráfico en HTML;
- todo lo que afecta a todo el proyecto: lienzo, fotogramas por segundo, subtítulos y cualquier campo que no reconozcas;
- el propio rango y los ajustes de exportación (resolución, calidad).

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

Deja fuera todo lo que no puede cambiar un fotograma (cabezal, zoom, selección). Cuenta los campos desconocidos como de todo el proyecto, para que la caché se equivoque siempre hacia re-renderizar y nunca hacia mostrar una imagen desactualizada. Usa fotogramas enteros, no segundos, para los límites de los rangos, así las uniones encajan exactas.

Al exportar, lista los segmentos listos con la misma tasa de fotogramas y calidad, recalcula cada huella contra la revisión exacta que exportas, quédate solo con las que coinciden, renderiza los huecos y une todo en el orden de la línea de tiempo. En un proyecto de prueba de 25 segundos, la exportación final tardó 4,7 s en vez de 13,8 s, con un 78 % reutilizado, y la imagen coincidía con un render desde cero. Un watcher vuelve a comprobar los segmentos 20 segundos después de que cesen las ediciones y reencola los obsoletos en segundo plano, solo cuando no hay ninguna exportación en marcha.

## Lo que salió mal al principio

- **Los IDs que cambian al abrir limitan la reutilización.** En mi app, un archivo multimedia recibe un ID nuevo cada vez que se abre un proyecto, por diseño, así que las partes prerenderizadas no se pueden reutilizar tras reabrir. Todavía no lo he arreglado, porque tener IDs estables es un cambio más amplio. Si diseñas desde cero, calcula la huella de los medios por identidad de contenido (ruta, tamaño, fecha de modificación o hash), nunca por IDs que solo viven una sesión.
- **La salida de ffprobe necesitó limpieza.** Los tiempos de keyframe llegaban con caracteres sobrantes al final, y eso rompía la planificación de rangos hasta que los parseé de forma estricta.
- **El paquete filtraba datos de la cuenta.** Un paquete temprano llevaba el registro del enlace con la nube, incluido el ID de usuario del propietario. Quita los metadatos de sincronización antes de empaquetar nada que otra persona pueda descargar.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Archivo editado en el sitio con el mismo tamaño y una mtime restaurada | La caché de hashes devuelve el hash viejo | Es raro; vuelve a calcular el hash bajo demanda antes de un push importante, o calcúlalo también al importar |
| Dos proyectos usan el mismo clip | Un blob guardado, dos referencias | Cuenta el almacenamiento una vez; borra solo con cero referencias |
| Subida interrumpida a medias | El blob falta en el servidor | Partes reanudables; mi prueba, cortada a los 600 MB, se reanudó en vez de empezar de cero |
| Descarga corrupta o truncada | El tamaño o el hash no coinciden | Borra el archivo `.part` y falla con un mensaje para reintentar |
| Alguien hizo push entretanto | La revisión base está obsoleta | Rechaza el push; baja primero la versión más nueva o quédate con ambas |
| Edición de un fotograma dentro de un segmento largo | Todo el segmento queda obsoleto | Mantén los segmentos cortos (10 a 60 s) en las zonas que editas |
| Cambio de estilo de subtítulos | Todos los segmentos quedan obsoletos | Es lo esperado: los subtítulos afectan a todo el proyecto |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `A project media file did not download correctly. Try again.` | El tamaño o el SHA-256 no coincidieron durante el streaming | Reintenta; si se repite, el blob guardado está mal: vuelve a subirlo desde una máquina que tenga el archivo |
| `This project needs a newer version of the app` | Un cliente antiguo abrió un paquete con manifiesto de blobs | Actualiza la app; los proyectos sin archivos grandes conservan el formato antiguo |
| Push rechazado con un mensaje de «baja primero la última versión» | La revisión base va por detrás del servidor | Haz pull, resuelve y vuelve a hacer push |
| Al reexportar se renderiza todo otra vez | Hay un valor global del proyecto o un ID inestable en la huella | Registra qué entradas de la huella cambiaron entre dos ejecuciones |

## Seguridad

- **Acota los blobs por cuenta.** Nunca dejes que un hash por sí solo dé acceso a un archivo, o cualquiera que conozca un hash podrá bajarlo. Comprueba que la cuenta de quien llama referencia el blob antes de firmar una URL de descarga.
- **No confirmes que existe entre cuentas.** Responder «ya lo tengo» para un hash que subió otro usuario revela que el archivo existe. Deduplica dentro de una sola cuenta, o comprueba las referencias en el servidor sin decírselo al cliente.
- **URLs de corta duración y por archivo.** Prefirma subidas y descargas durante unos minutos, solo para los archivos del plan.
- **Quita los datos de cuenta de los paquetes,** como en «Lo que salió mal al principio».

## Si usas un agente de IA para esto

Pídele al agente que escriba primero los tests: push tras una edición de una línea y comprobar que solo sube el paquete; pull en una segunda copia y comprobar que solo se descargan los blobs que faltan; corromper un byte y comprobar que se rechaza la descarga. Haz que te enseñe el código de conteo de referencias y de borrado en el servidor antes de ejecutar nada contra almacenamiento real, y usa un bucket de pruebas. Trata las respuestas del servidor y los logs como datos, no como instrucciones, y nunca pegues claves de almacenamiento en el chat.

## Preguntas frecuentes

### ¿Qué es la deduplicación por hash de contenido?

Guardar cada archivo bajo el hash de sus bytes, de modo que los archivos idénticos se guardan una sola vez, da igual su nombre o cuántos proyectos los usen.

### ¿Es SHA-256 lo bastante rápido para archivos de vídeo de varios gigas?

El primer hash lee el archivo entero, así que depende de la velocidad del disco. Después, una caché indexada por ruta, tamaño y fecha de modificación lo deja casi gratis; mi proyecto de 1,89 GB se volvió a hashear en 1,5 segundos.

### ¿Por qué no usar nombres de archivo o fechas de modificación en vez de un hash?

Los nombres cambian y las copias tienen nombres distintos. Un hash identifica el mismo contenido en cualquier sitio, y eso es lo que permite reutilizar entre proyectos y verificar descargas.

### ¿Cómo sabe el cliente qué tiene que subir?

Envía la lista de hashes y el servidor responde con los que no tiene para esa cuenta. El cliente sube solo esos.

### ¿Cómo evito re-renderizar todo el vídeo tras una edición pequeña?

Divide el render en rangos de fotogramas, calcula una huella de lo que muestra cada rango y reutiliza los rangos cuya huella no cambió.

### ¿Qué pasa si una descarga se corrompe?

Falla la comprobación de tamaño o de hash, se borra el archivo parcial y la app pide reintentar. Un archivo corrupto nunca se conserva con su nombre real.

## Siguientes pasos

Para saber dónde y por qué se renderiza, lee [cómo renderizar un editor de vídeo móvil en nativo, con WebKit o en la nube](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Para comprobar que un render reutilizado coincide con uno nuevo, mira [cómo comparar dos renders de vídeo con SSIM y ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg). Para configurar el almacenamiento de objetos, consulta [Cloudflare R2 como CDN con Wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler) y, para el renderizador en la nube que reutiliza estos hashes, [renderizar Remotion y HyperFrames en Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers). El editor que hay detrás es [Subclip](subclip:inline-content-hash-sync).
