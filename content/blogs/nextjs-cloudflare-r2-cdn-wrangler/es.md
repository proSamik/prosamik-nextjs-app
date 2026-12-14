---
title: Cómo servir imágenes y assets de Next.js desde Cloudflare R2 en tu propio dominio con Wrangler
seoTitle: Servir imágenes de Next.js desde Cloudflare R2 (Wrangler)
description: Pon un bucket de Cloudflare R2 en tu dominio, sube archivos versionados con wrangler, cárgalos con next/image y, si quieres, sirve _next/static desde el CDN.
category: Despliegue
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 dominio personalizado nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, dominio personalizado r2, cors r2]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip graba y edita demos de producto, útil cuando quieres un clip corto de un deploy o de una comprobación del CDN para enseñárselo a tu equipo.
rankizzBlurb: Rankizz sigue cómo posicionan tus guías y cuándo las citan en la búsqueda con IA, para que veas si un post técnico como este está funcionando.
---

Puedes servir imágenes y assets estáticos de Next.js desde un bucket de Cloudflare R2 en tu propio dominio, por ejemplo `cdn.example.com`, con un bucket público, un dominio personalizado, `images.remotePatterns` en `next.config` y `wrangler` para las subidas. Lo uso en dos apps de Next.js alojadas en Coolify. La primera es un sitio pequeño que solo necesita las imágenes en el CDN. La segunda sirve también sus archivos de `_next/static` desde R2.

Este post cubre los dos niveles. El nivel uno es la configuración sencilla que necesitan la mayoría de las apps. El nivel dos es el patrón con `assetPrefix`, que da más trabajo y tiene aristas más afiladas. Necesitas una cuenta de Cloudflare con el DNS del dominio en Cloudflare, Node.js y una app de Next.js ya creada.

![Diagrama: Nivel uno, imágenes: wrangler r2 object put --remote sube un nombre con versión y una cabecera de caché immutable al bucket R2 my-bucket, servido en el dominio propio cdn.example.com, que next/image permite en remotePatterns. Sin --remote, el archivo va al simulador local y la URL pública da 404. Nivel dos, _next/static con assetPrefix: el build de Docker escribe un manifiesto con ruta, SHA-256 y MIME, sube a releases/<release>/_next/static, verifica bytes, MIME, CORS y un cache HIT, y luego publica la imagen con assetPrefix apuntando al prefijo del release. Si la verificación falla, falla el deploy y la versión anterior sigue sirviendo. Los releases viejos nunca se borran, así que hacer rollback es volver a desplegar.](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## Respuesta rápida

1. Crea un bucket y asócialo a un dominio personalizado.
2. Sube archivos con `wrangler r2 object put ... --remote`, con un nombre de archivo versionado y una cabecera de caché immutable.
3. Permite el host del CDN en `images.remotePatterns`.
4. Comprueba la URL pública con `curl`.

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

El error más común es olvidar `--remote`. Lo explico en el paso 3.

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16 (App Router) |
| Node.js | 22 o superior |
| Wrangler | v4, con `npx` |
| Almacenamiento | Cloudflare R2, bucket público en un dominio personalizado |
| Hosting | Coolify (Railpack o Dockerfile) |
| Placeholders | `my-bucket`, `cdn.example.com`, `app.example.com`, `<ZONE_ID>` |

## Nivel uno: un bucket público y un dominio personalizado

### 1. Inicia sesión y crea el bucket

Wrangler inicia sesión con OAuth en el navegador, así que no hace falta guardar ningún token de API en tu portátil para esto.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami` debería mostrar tu cuenta. `bucket list` debería mostrar `my-bucket`. Si no aparece nada, has iniciado sesión en otra cuenta.

### 2. Asocia un dominio personalizado

El dominio tiene que ser una zona de la misma cuenta de Cloudflare que el bucket. La documentación de Cloudflare indica la ruta del panel (bucket, Settings, Custom Domains, Add) y la CLI hace lo mismo:

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` y `--zone-id` son obligatorios. Según la referencia de wrangler, `--min-tls` vale 1.0 por defecto si lo omites, así que yo pongo 1.2 de forma explícita. Espera a que el estado del dominio diga Active en el panel. Si se queda atascado en Initializing, el panel tiene una acción Retry connection.

Usa un dominio personalizado, no la URL de `r2.dev`. Cloudflare dice que `r2.dev` tiene límite de peticiones y está pensado para desarrollo, y que las reglas WAF, la caché y los controles de acceso solo funcionan en un dominio personalizado.

### 3. Sube con `--remote`

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote` importa. En mi experiencia con wrangler v4, si lo omites, escribe en el simulador local. El comando parece haber funcionado y luego la URL pública devuelve 404 porque no llegó nada al bucket real. La referencia de wrangler documenta tanto `--local` como `--remote`, pero no dice cuál es el valor por defecto. Pasa siempre `--remote` y reconoce ese 404 como el síntoma.

Dos hábitos mantienen las cachés a raya:

- Pon una versión en el nombre del archivo, como `-20261118a`.
- Envía un `Cache-Control` immutable de un año.

Para cambiar una imagen, sube un nombre nuevo y sube la versión en el código. Nunca sobrescribas un archivo que los navegadores y Cloudflare pueden tener en caché durante un año.

### 4. Verifica con curl

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

Así debería verse la salida:

```text
200 image/webp <size>B
```

Si ves `404`, la subida fue al simulador o la clave es distinta. Si el tipo es `application/octet-stream`, te faltó `--content-type`.

Los dominios personalizados pueden usar la caché de Cloudflare, pero Cloudflare avisa de que por defecto solo se cachean ciertos tipos de archivo. Para ver qué pasa con los tuyos, ejecuta `curl -sI` dos veces y lee la cabecera `cf-cache-status`.

### 5. CORS para peticiones desde el navegador

Las etiquetas `<img>` normales no necesitan CORS. Las fuentes, `fetch()` y todo lo que se cargue con `crossorigin` sí. Para archivos estáticos públicos y sin credenciales, una regla anónima de solo lectura está bien.

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

Mantenlo separado del CORS de la API de tu app. La regla del bucket solo controla quién puede leer los archivos públicos. Para subidas directas desde el navegador usarías URLs prefirmadas y una regla que también permita `PUT`, pero no la mezcles con la regla de lectura pública sin pensarlo bien.

### 6. Cuéntale a Next.js el host

`next/image` rechaza los hosts remotos que no hayas listado.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

Después construye las URLs con un helper pequeño para que la versión viva en un solo sitio.

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

Si lees el host de una variable de entorno (`MY_CDN_URL`), recuerda que todo lo que el navegador necesite tiene que estar disponible en tiempo de build. Mira mis [notas de migración de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify) para ver cómo Coolify separa las variables de build y de runtime.

Eso es toda la configuración sencilla. La mayoría de las apps pueden quedarse aquí.

## Nivel dos: servir `_next/static` desde el CDN

Hazlo solo si tienes un motivo, por ejemplo quitarle tráfico estático al servidor de tu app. Next.js lo soporta con `assetPrefix`. La documentación dice que entonces Next.js usa el prefijo para el JS y el CSS que carga desde `/_next/`, y que tú alojas el contenido de `.next/static/` en el CDN como `_next/static/`. También dice que no subas el resto de `.next`.

Lo uso en la más grande de mis dos apps. Estas son las reglas a las que llegué.

### Rutas con prefijo de release

En vez de poner los archivos en `_next/static/...`, subo cada build bajo su propio prefijo:

```text
releases/<release>/_next/static/chunks/<hash>.js
```

y pongo `assetPrefix` en `https://cdn.example.com/releases/<release>`. Cada archivo se sube con su tipo MIME y la cabecera de caché immutable. Las subidas nunca borran releases antiguas.

Así tienes el rollback casi gratis. Para volver atrás, redespliega la imagen anterior. Su HTML apunta a su propio prefijo de release, y esos archivos siguen ahí.

### Un manifiesto con SHA-256

En el build, escribe un manifiesto que liste cada archivo: ruta, SHA-256, tipo MIME. Lo leen tanto el uploader como el verificador.

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Publica y verifica dentro del build de Docker

El paso de publicar y verificar se ejecuta dentro del build, así que si una subida falla, falla el despliegue y la versión antigua sigue en marcha. En mi Dockerfile va dentro del paso de build. La subida necesita credenciales en tiempo de build, así que pásalas como valores solo de build y no las dejes en la imagen final.

Mi verificador descarga los archivos públicos reales, compara los bytes con el manifiesto, comprueba los tipos MIME y el CORS anónimo, y exige un HIT de la caché de Cloudflare ya caliente. Esta es una versión reducida de la comprobación de bytes y MIME:

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

Salida esperada si todo va bien:

```text
OK: <n> file(s)
```

Para la comprobación del HIT de caché, haz una segunda petición y lee `cf-cache-status`. Que la primera petición sea un MISS depende de tus reglas de caché, así que yo solo exijo HIT tras una petición de calentamiento.

### Las reglas que muerden

- **Nunca cambies el prefijo antes de subir los assets correspondientes.** Si el HTML de producción apunta a un prefijo que todavía no existe, todas las páginas cargan sin JS ni CSS. Construye el prefijo a partir de la release, sube, verifica y solo entonces publica la imagen.
- **No dejes que un cambio de env en runtime redirija una app ya construida.** Meto el prefijo del CDN en un pequeño archivo JSON dentro de la imagen y mi script de arranque lo lee, así una variable de entorno modificada no puede apuntar un build antiguo a otra release.
- **La Content-Security-Policy debe permitir el origen exacto del CDN** para scripts, estilos, fuentes y conexiones. Usa el origen completo `https://cdn.example.com`, no un comodín.
- **Los web workers no pueden cargarse desde otro origen.** Los scripts de entrada de los workers tienen que quedarse en el origen de tu app. En webpack eso es `output.workerPublicPath = '/_next/'`.
- **`assetPrefix` no cubre `public/`.** Lo dice la documentación de Next.js. A los archivos de `public/` tienes que añadirles tú el prefijo, por ejemplo con un helper como `cdnAsset`.

## Casos límite

| Situación | Qué pasa | Qué hacer |
| --- | --- | --- |
| Sobrescribiste una imagen con el mismo nombre | Los navegadores y el edge conservan la copia vieja hasta un año | Sube un nombre versionado nuevo |
| Subiste sin `--remote` | Solo al simulador local, la URL pública da 404 | Vuelve a ejecutarlo con `--remote` |
| Desplegaste una release nueva antes de que acabara la subida | El HTML referencia archivos que no existen | Publica y verifica en el build, antes del rollout |
| Volviste a la imagen anterior | Funciona si los prefijos de las releases viejas siguen existiendo | No borres nunca releases antiguas en el uploader |
| Script de worker en el origen del CDN | El navegador bloquea el worker de otro origen | Deja los workers en el origen de la app |
| Origen del CDN ausente en la CSP | Scripts y fuentes bloqueados | Añade el origen exacto a las directivas correspondientes |
| Assets en `public/` | Se siguen sirviendo desde el origen de la app | Añade tú el prefijo a esas URLs |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `curl` devuelve 404 tras un `put` correcto | La subida fue al simulador local | Añade `--remote` y sube de nuevo |
| `next/image` da un error de host sin configurar | El host o la ruta no están en `remotePatterns` | Añade `protocol`, `hostname` y `pathname` |
| El dominio personalizado se queda en Initializing | El DNS o el estado de la zona no están listos | Comprueba que la zona está en la misma cuenta y usa Retry connection |
| Se descarga en vez de mostrarse, el tipo es `application/octet-stream` | Faltó `--content-type` al subir | Vuelve a subirlo con el tipo correcto |
| Las fuentes fallan con un error de CORS | No hay regla CORS en el bucket | `wrangler r2 bucket cors set` con el origen de tu app |
| La página se ve sin estilos tras el deploy | `assetPrefix` apunta a archivos que no se han subido | Vuelve a la imagen anterior, sube y verifica, y redespliega |
| `Refused to load the script` en la consola | La CSP no incluye el origen del CDN | Añade el origen exacto a `script-src`, `style-src`, `font-src` |
| El worker no arranca | La URL del worker apunta al CDN | Pon `workerPublicPath` en la ruta del origen de la app |

## Seguridad

Guarda las credenciales de subida en tu máquina o en los secretos del host. No pongas nunca claves de acceso de R2 en código de cliente, en una variable `NEXT_PUBLIC_` ni en la imagen. Para un build que publica assets, marca la clave como solo de build en Coolify y prefiere un token limitado a un bucket con permiso solo de escritura. Los buckets públicos son públicos: no subas nada que no quieras que un desconocido pueda abrir. Deja los archivos `.env*` fuera del contexto de Docker y fuera de `.next/standalone`. Si una clave aparece alguna vez en un log o en un chat, rótala.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues secretos en el chat y no dejes que el agente los imprima.
- Haz que te muestre los comandos destructivos (borrar objetos o buckets, cambios de DNS, deploys forzados) y que espere tu aprobación.
- Dale los permisos mínimos: un token de API limitado y, primero, un bucket de staging.

## Preguntas frecuentes

### ¿Necesito `assetPrefix` para usar R2 con imágenes?

No. Las imágenes con `next/image` solo necesitan `images.remotePatterns` y un bucket público en un dominio personalizado. `assetPrefix` es solo para los archivos de build de `_next/static`.

### ¿Por qué mi URL pública devuelve 404 tras `wrangler r2 object put`?

En mi experiencia con wrangler v4, el comando escribió en el simulador local porque faltaba `--remote`. Añade `--remote` y sube de nuevo.

### ¿Debería usar la URL de `r2.dev`?

Solo para desarrollo. Cloudflare dice que tiene límite de peticiones y que no ofrece WAF, caché ni controles de acceso, así que en producción usa un dominio personalizado.

### ¿`assetPrefix` también mueve los archivos de `public/`?

No. La documentación de Next.js dice que `assetPrefix` no afecta a `public/`, así que el prefijo del CDN lo añades tú.

### ¿Cómo hago rollback de una release que usa un prefijo de CDN?

Redespliega la imagen anterior. Mientras no borres los prefijos de las releases viejas, sus assets siguen en el CDN.

## Próximos pasos

Si vas a sacar un sitio de Vercel, empieza por [cómo moví Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify) y luego configura un [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) para que una release mala nunca reciba tráfico. Si además quieres publicar una demo corta del resultado, [Subclip](subclip:inline-cdn-walkthrough) puede grabar un recorrido y recortarlo con su editor con IA. Para un endpoint pensado para agentes en la misma app, mira [cómo desplegar tu propio servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
