---
title: Cómo dejar de hacer scraping de tu propia web desde tu app (pasa los datos a un feed JSON con respaldo)
seoTitle: Deja de hacer scraping de tu propia web en tu app iOS
description: Cambia el scraping de HTML de tu app iOS por un feed JSON de tu API Next.js, publica con respaldo y cachea la lista para usarla sin conexión.
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: api vs web scraping app móvil
keywords: [api vs web scraping app móvil, dejar de hacer scraping de tu propia web, feed json para app ios, caché y luego red en swift, route handler de nextjs feed json, parsear html en app ios es frágil, api retrocompatible ios, caché json con urlsession swift, desacoplar la app del html de la web]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: AI Video Editor de Subclip para iPhone carga sus 281 plantillas de motion graphics desde el feed de subclip.app que describo aquí, con pósteres y previsualizaciones en una sola respuesta JSON.
rankizzBlurb: Rankizz mide si tus guías para desarrolladores posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Si tu app lee datos del HTML de tu propia web, se romperá el día que alguien rediseñe esa página. La solución es pequeña: añade los campos que necesita la app a un endpoint JSON, haz que la app lea eso primero y deja el parseo del HTML antiguo solo como respaldo hasta que el cambio del servidor esté en producción. Tras esta guía sabrás hacer ese cambio sin coordinar lanzamientos y cómo cachear la lista para que se vea también sin conexión.

Esto me pasó en mi app de iPhone. AI Video Editor de Subclip muestra las 281 plantillas de motion graphics de subclip.app. Los nombres y las categorías venían de una API como Dios manda, pero la imagen de póster y el vídeo de previsualización de cada plantilla los sacaba de la galería pública con una expresión regular. El código de abajo es una versión simplificada de los archivos reales de Swift y Next.js.

![Diagrama: antes, la app del iPhone llamaba a la API de búsqueda para los nombres y las categorías, descargaba el HTML de la galería pública y usaba una regex para sacar los enlaces del póster y de la previsualización, algo que se rompe si cambia el diseño de la página. Después, la app muestra su lista en caché y recibe name, category, posterUrl, previewUrl y portrait de la API de búsqueda en una sola respuesta. Solo pide la página de la galería si alguna entrada no trae posterUrl, guarda la lista en web-templates.json dentro de la carpeta Caches y descarga el código de una plantilla únicamente cuando alguien la usa.](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## Por qué es un problema hacer scraping de tu propia web

Parece inofensivo porque controlas los dos lados. No lo es:

- **La página está hecha para personas.** Quien rediseña la galería piensa en los visitantes, no en una app que rastrea su HTML. Un diseño nuevo, un campo renombrado o otra versión del framework cambia en silencio lo que ve la regex.
- **La app no se arregla rápido.** Una página web cambia con un despliegue. Una app rota espera a una build nueva, a la revisión de App Review y a que los usuarios actualicen.
- **Falla en silencio.** En mi caso no habría ningún crash. Las plantillas seguirían saliendo, con su nombre, pero como tarjetas grises sin miniatura ni previsualización. Nadie recibe un error que reportar.
- **Es pesado.** La app descargaba la página entera de la galería en cada actualización solo para leer unos cientos de enlaces.

Mi reacción cuando Claude me avisó del riesgo fue "perdona, no lo he entendido". La versión sencilla: la app saca los detalles de una lista hecha para apps, pero las imágenes de una página hecha para personas, y las páginas hechas para personas cambian.

## Respuesta rápida

1. Localiza qué rasca la app (aquí: `posterUrl`, `previewUrl` y la orientación) y comprueba que el servidor ya tiene esos valores.
2. Añádelos al endpoint JSON al que la app ya llama. Añadir campos no rompe a los clientes existentes.
3. En la app, usa los campos del JSON cuando existan y descarga y parsea el HTML solo cuando falten.
4. Publica la app cuando esté lista y despliega el servidor cuando esté listo. Funciona en cualquier orden.
5. Cachea en el dispositivo la última lista buena, muéstrala primero y reemplázala cuando responda la red.
6. Borra el respaldo de HTML cuando todos los servidores devuelvan los campos nuevos.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Web | Route handler del App Router de Next.js en `/api/motion-templates/search` |
| App | App de iPhone en SwiftUI, `URLSession`, `JSONSerialization` |
| Datos | 281 plantillas (HyperFrames, Remotion y HTML/CSS), cada una con una imagen de póster y un vídeo de previsualización |
| Caché | Un archivo JSON en el directorio Caches de la app |
| Marcadores de posición aquí | `app.example.com`, `/api/templates/search`, `/templates` |

## Paso 1: averigua qué rasca la app

Busca parseo de HTML en la app. En la mía, una función aplicaba una expresión regular a los datos de página incrustados en la galería:

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

Ese patrón depende del orden exacto de los campos y del escapado de unos datos que un framework web serializa dentro de la página. Cualquier cambio en el componente de la galería lo rompería. Apunta cada valor que extrae el scraper. Esos son los campos que necesita tu feed.

## Paso 2: añade los campos al feed JSON

Mira de dónde saca la página esos valores. En mi caso, cada registro de plantilla del servidor ya tenía `posterUrl`, `previewUrl`, `width` y `height`; el feed de búsqueda simplemente no los incluía. El cambio fueron tres líneas en el route handler:

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

Añadir campos es retrocompatible. El buscador de la web, que también usa este feed, ignora los campos que no lee. Deja un comentario diciendo que una app depende de esta forma, para que la siguiente persona no lo recorte.

Después de desplegar, deberías ver los campos nuevos con curl:

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## Paso 3: lee primero el feed y usa la página como respaldo

La app no debería esperar al despliegue del servidor, y los servidores antiguos (o una respuesta cacheada en la CDN) pueden seguir devolviendo la forma vieja un tiempo. Así que la app usa los campos nuevos cuando están y solo descarga la página cuando a alguna entrada le faltan:

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

Tres detalles importan:

- **El respaldo es un `try?`.** Si falla la descarga de la página o la regex, las plantillas se muestran igualmente, solo que sin imágenes. El feed decide si la lista carga o no.
- **Respaldo por campo.** Cada campo prefiere el feed y usa el valor rascado solo si el feed no lo envió.
- **Un comentario con fecha de caducidad.** El mío dice que el respaldo "puede irse cuando todos los servidores los devuelvan". Sin esa nota, el código muerto se queda para siempre.

Lo probé en el teléfono antes del despliegue del servidor: las 281 plantillas mostraron miniaturas, gracias al respaldo. Tras el despliegue, la misma build usa el feed y nunca descarga la página.

## Paso 4: cachea la lista y actualiza en segundo plano

Las plantillas están en la pantalla de inicio, en la pestaña Templates y en la hoja Motion del editor, así que la lista tiene que aparecer al instante y funcionar sin conexión. La app muestra primero la última lista guardada y la reemplaza cuando responde la red:

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **Nunca reemplaces una lista buena por una vacía.** Una respuesta vacía se trata como error, así que un mal despliegue no puede vaciar la caché.
- **Muestra un error solo cuando no hay nada que mostrar.** Con una lista en caché, una actualización fallida pasa en silencio.
- **Caches, no Documents.** iOS puede vaciar el directorio Caches cuando falta espacio, y no pasa nada con datos que puedes volver a descargar.
- **Descarga lo pesado solo al usarlo.** La lista es pequeña. El código fuente de una plantilla viene de otro endpoint solo cuando alguien toca "Use template", y ese endpoint exige una cuenta con sesión iniciada.

Las plantillas nuevas que publiques en la web aparecen la próxima vez que alguien abra una de esas pantallas, sin actualizar la app. Al hacer pull to refresh en la pestaña Templates se llama a `load(force: true)`.

## Paso 5: publica en cualquier orden y luego borra el respaldo

Como la app entiende las dos formas, no hace falta coordinar lanzamientos:

| Situación | Qué hace la app |
|---|---|
| Servidor viejo, app nueva | El feed no trae `posterUrl`, la app descarga la página y la parsea (como antes) |
| Servidor nuevo, app vieja | La app vieja ignora los campos nuevos y sigue parseando la página |
| Servidor nuevo, app nueva | La app usa solo el feed; la página nunca se descarga |
| Sin conexión | La app muestra la lista en caché; las imágenes y previsualizaciones cargan desde sus URLs al volver la conexión |

Cuando el servidor esté desplegado y las versiones antiguas de la app hayan dejado de usarse, borra el respaldo y la regex. Hasta entonces no cuestan nada si el feed está completo, porque la página no se descarga.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Las plantillas salen con nombre pero como tarjetas grises | El scraper dejó de coincidir tras un cambio en la página | Añade los campos de media al feed; es justo el fallo que evita este cambio |
| Los campos nuevos no aparecen tras desplegar | La CDN sigue sirviendo la respuesta vieja cacheada (`s-maxage=3600`) | Espera a que caduque la caché o purgala; mientras tanto la app usa el respaldo |
| La app sigue descargando la página tras el despliegue | Al menos una entrada no tiene `posterUrl` | Busca en el servidor las plantillas sin media; la comprobación es "cualquier entrada", a propósito |
| La lista sale vacía sin conexión en el primer arranque | Todavía no hay caché | Es lo esperado; el primer arranque necesita red una vez |
| El feed devuelve un array `entries` vacío | Un mal despliegue o un bug de filtro en el servidor | La app conserva la lista en caché porque las respuestas vacías cuentan como error; arregla el servidor |

## Seguridad

- **Devuelve solo datos públicos en los feeds públicos.** Las URLs del póster y de la previsualización ya eran públicas en la página. El código fuente de las plantillas sigue detrás de un endpoint con sesión iniciada.
- **No te fíes ciegamente de las URLs.** La app carga imágenes y vídeos de lo que diga el feed. Sírvelos desde tu propio dominio de CDN y mantén el feed en HTTPS.
- **Identifica a tu cliente.** Mi app envía una cabecera `X-Subclip-Client`. No es seguridad, pero te deja ver el tráfico de la app en los logs y aplicarle un rate limit aparte.
- **Las cabeceras de caché en un feed público están bien; en datos personalizados, no.** `public, s-maxage` es lo correcto aquí porque todos los usuarios reciben la misma lista.

## Si usas un agente de IA para esto

- Pídele al agente que liste todos los sitios donde la app parsea HTML de tus dominios. Es una auditoría rápida y de mucho valor.
- Que añada campos a la API sin quitar ni renombrar ninguno, y que ejecute el type-check de la web antes de desplegar.
- Haz que pruebe la app contra el servidor de producción actual antes del despliegue, para demostrar que el camino de respaldo funciona.
- Pídele también la explicación en lenguaje llano del riesgo. Yo la necesité, y fue lo que hizo que el cambio fuera un sí fácil.

## Pruébalo con un agente

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## Preguntas frecuentes

### ¿Está mal que una app haga scraping de su propia web?

Sí, para todo lo que la app necesita para funcionar. La página está pensada para personas y cambia con los rediseños, y la app no se puede arreglar sin una versión nueva. Un endpoint JSON es un contrato estable.

### ¿Tengo que lanzar la app y el servidor a la vez?

No. Si la app prefiere los campos JSON nuevos y recurre a la fuente antigua cuando faltan, puedes publicar cualquiera de los dos primero.

### ¿Añadir campos a mi API rompe a los clientes existentes?

Normalmente no. Los clientes JSON ignoran los campos que no leen. Lo que rompe a los clientes es quitar o renombrar campos.

### ¿Cómo hago que una lista cargue al instante en una app SwiftUI?

Guarda la última respuesta buena en un archivo del directorio Caches, muéstrala primero, y luego actualiza desde la red y reemplázala solo si la lista nueva no está vacía.

### ¿Necesito actualizar la app para mostrar elementos nuevos de mi web?

No, si la app lee la lista de una API en tiempo de ejecución. Los elementos nuevos aparecen la próxima vez que la app actualice la lista.

### ¿Cuándo puedo quitar el respaldo de HTML?

Cuando todos los servidores devuelvan los campos nuevos y ya no se usen las versiones viejas de la app que necesitan la página. Deja un comentario en el código con esa condición.

## Siguientes pasos

Para ver cómo encaja el resto de la app, lee [la arquitectura de AI Video Editor de Subclip](/blogs/build-video-editor-app-iphone-swiftui). Para la parte del servidor, mira [cómo alojar una app de Next.js en tu propio VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify). La misma idea, una copia limpia y legible por máquinas en vez de rascar páginas, está detrás de [llms.txt y los gemelos en Markdown para agentes de IA](/blogs/llms-txt-and-markdown-twins-for-ai-agents). Las plantillas de este post son las de la app de iPhone de [Subclip](subclip:inline-templates-feed).
