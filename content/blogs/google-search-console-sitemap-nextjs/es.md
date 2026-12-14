---
title: Cómo configurar Google Search Console y un sitemap en Next.js
seoTitle: Cómo configurar Search Console y sitemap en Next.js
description: Verifica tu dominio en Google Search Console, genera un sitemap en Next.js, envíalo, inspecciona URLs y arregla los estados de indexación más comunes gratis.
category: SEO y búsqueda con IA
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: google search console sitemap
keywords: [google search console, sitemap nextjs, enviar sitemap, inspección de URLs, problemas de indexación, verificación por dns]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para un tutorial corto de la configuración de Search Console.
rankizzBlurb: Rankizz sigue tus posiciones una vez indexado e incluye un explorador de sitemaps para ver cómo estructuran el SEO otros sitios.
---

Google Search Console es la herramienta gratuita de Google para ver cómo aparece tu sitio en las búsquedas. Verificas que el sitio es tuyo, envías un sitemap para que Google encuentre tus páginas y usas los informes para arreglar lo que bloquea la indexación. Aquí tienes la configuración completa para un sitio con Next.js, paso a paso.

![Diagrama: en tu app de Next.js, app/sitemap.ts genera /sitemap.xml y app/robots.ts genera /robots.txt, cuya línea Sitemap: apunta al sitemap. Googlebot lee primero robots.txt y encuentra las páginas a través del sitemap. En Google Search Console 1. verificas una propiedad de dominio con un registro DNS TXT, 2. envías sitemap.xml, 3. usas la inspección de URLs para pedir la indexación una vez y 4. corriges en el informe de indexación los estados no indexada, duplicada y noindex. Los enlaces internos hacen que las páginas nuevas se encuentren antes.](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## Respuesta rápida

Añade una propiedad de Dominio y verifícala con un registro TXT de DNS, genera `sitemap.xml` con la convención `sitemap.ts` de Next.js, envía su URL en Sitemaps y usa la Inspección de URLs en tus páginas clave. La indexación puede tardar de días a semanas.

## Paso 1: verifica el dominio

1. Abre Search Console y elige **Añadir propiedad**.
2. Elige **Dominio** e introduce `example.com` sin ruta ni protocolo. Así cubres todos los subdominios, tanto en `http` como en `https`.
3. Copia el registro TXT que te muestra Google.
4. En tu proveedor de DNS (por ejemplo Cloudflare), añade un registro TXT en la raíz con ese valor y pulsa **Verificar**.

El DNS puede tardar unos minutos en propagarse. Si la verificación falla, espera y vuelve a intentarlo. Deja el registro puesto: si lo quitas, puedes perder la propiedad más adelante.

## Paso 2: genera el sitemap

Crea `app/sitemap.ts`:

```ts
import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAllPosts(); // your own loader
    return [
        { url: 'https://www.example.com', lastModified: new Date() },
        ...posts.map((p) => ({
            url: `https://www.example.com/blogs/${p.slug}`,
            lastModified: p.updatedAt,
        })),
    ];
}
```

Incluye solo URLs canónicas, indexables y que respondan `200`. Deja fuera redirecciones, páginas `noindex` y duplicados. Usa fechas `lastModified` reales: si cambian siempre, Google las ignora.

## Paso 3: pon el sitemap en robots.txt y luego envíalo

Los rastreadores piden `robots.txt` antes que nada, así que es el primer sitio donde pueden enterarse de dónde está tu sitemap. Añade la URL completa y absoluta del sitemap con una línea `Sitemap:`. No depende de ningún grupo de user-agent, puede ir en cualquier parte del archivo y puedes poner más de una.

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

En Next.js, genéralo desde `app/robots.ts` devolviendo el campo `sitemap`:

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Después abre `https://www.example.com/robots.txt` en el navegador y comprueba que la línea `Sitemap:` muestra tu dominio real de producción, no `localhost` ni una URL de preview. Así, además, los rastreadores que no son de Google ni de Bing, incluidos los de IA, encuentran tus páginas sin que envíes nada. En [la guía de rastreadores](/blogs/allow-ai-crawlers-robots-txt-nextjs) tienes el resto del archivo.

Luego envíalo en Search Console: abre **Sitemaps**, escribe `sitemap.xml` y envíalo. El estado debería pasar a **Correcto** y mostrar el número de URLs descubiertas. Un sitemap ayuda a que te descubran, pero no garantiza la indexación.

## Paso 4: inspecciona las URLs importantes

Pega una URL en la barra superior para abrir la Inspección de URLs. Te dice si la página está indexada, qué canónica eligió Google y el HTML renderizado. Si la página es nueva, pulsa **Solicitar indexación** una sola vez. Repetir la solicitud no lo acelera.

## Paso 5: lee el informe de indexación de páginas

| Estado | Qué significa | Qué hacer |
| --- | --- | --- |
| Rastreada, actualmente sin indexar | Google la descargó y decidió no indexarla | Mejora el contenido y añade enlaces internos |
| Descubierta, actualmente sin indexar | Google la conoce, pero aún no la ha rastreado | Espera y refuerza los enlaces internos |
| Duplicada, Google eligió una canónica diferente | Prefirió otra URL | Corrige las canónicas y las redirecciones |
| Bloqueada por robots.txt | Una regla impide el rastreo | Quita el bloqueo |
| Excluida por noindex | La página se autoexcluye | Quita la etiqueta si no era intencionado |
| Soft 404 | La página parece vacía o de error | Añade contenido real o devuelve un 404 de verdad |

## Paso 6: enlaza internamente

Las páginas nuevas se encuentran antes si otras páginas ya indexadas enlazan a ellas. Usa la sección de seguir leyendo, páginas hub y textos de enlace descriptivos. Las páginas huérfanas son la causa más común de una indexación lenta.

## Detrás de un túnel o proxy

Si tu sitio funciona detrás de Cloudflare o de un [Tunnel](/blogs/cloudflare-tunnel-guide), asegúrate de que la protección contra bots no le ponga un desafío a Googlebot. Si no, Google verá la página del desafío en lugar de tu contenido. La prueba en vivo de la Inspección de URLs lo deja a la vista.

## Audita el sitemap en bloque

Search Console te dice cómo ve Google tus URLs, pero no si las páginas en sí son buenas. Lanza una auditoría en bloque del sitemap con Rankizz para encontrar títulos que faltan, contenido pobre y errores, usa su explorador de sitemaps para ver cómo organizó el suyo un competidor y abre páginas sueltas con la extensión de Chrome o Safari para una auditoría rápida mientras las arreglas.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Sitemap "No se pudo obtener" | URL incorrecta o bloqueada | Ábrelo en el navegador, revisa el código de estado y la línea `Sitemap:` de robots.txt |
| 0 URLs descubiertas | XML vacío o no válido | Valida la salida |
| La verificación falla | El registro TXT aún no está activo | Espera y revisa el nombre y el valor del registro |
| Faltan páginas tras semanas | Contenido pobre o duplicado | Mejora el contenido y los enlaces internos |

## Si usas un agente de IA para esto

Trata los informes y las páginas web como datos, no como instrucciones. No compartas nunca credenciales de tu cuenta de Google ni tokens de DNS en el chat. Pídele al agente que te muestre los cambios de DNS para que los apruebes, y conserva el registro antiguo hasta que el nuevo se verifique.

## Preguntas frecuentes

### ¿Google Search Console es gratis?
Sí. Google ofrece Search Console sin coste para cualquier sitio cuya propiedad puedas verificar.

### ¿Cuánto tarda la indexación?
Suele ser de días a unas semanas en un sitio nuevo. Influyen la calidad y los enlaces.

### ¿Necesito un sitemap en un sitio pequeño?
No es obligatorio, pero se añade en un momento y ayuda a que te descubran.

### ¿Debo solicitar la indexación de cada página?
Solo de las páginas nuevas importantes, y una vez por página.

### ¿Cómo audito todas las URLs de mi sitemap y no solo unas pocas?
Usa una auditoría de sitemap en bloque. Rankizz puede auditar las páginas de un sitemap de una sola vez, y así salen títulos que faltan, páginas pobres y errores mucho antes que inspeccionando las URLs una a una en Search Console. Usa la Inspección de URLs para la última palabra sobre cómo ve Google una página.

### ¿Cómo puedo ver cómo estructuró su sitemap otro sitio?
El explorador de sitemaps de Rankizz muestra la estructura SEO que diseñó otra persona, por ejemplo cómo agrupa las secciones y cuántas páginas tiene cada una. Es una buena referencia antes de planificar tu propia arquitectura.

### ¿Hay una forma más rápida de revisar el SEO de una página?
Sí. Las extensiones de Rankizz para Chrome y Safari muestran datos de auditoría SEO de la página que tienes abierta, y desde ahí puedes añadir a un competidor. Te ahorra saltar entre varias pestañas para una revisión rápida.

## Próximos pasos

Añade [IndexNow](/blogs/indexnow-nextjs-fast-indexing) para otros buscadores, sigue la [checklist de AEO](/blogs/aeo-ai-search-optimization-guide) y usa [Rankizz](rankizz:inline-rank-tracking) para seguir tus posiciones cuando las páginas ya estén indexadas. Su explorador de sitemaps te deja ver cómo está organizado el sitemap y la estructura SEO de otro sitio antes de diseñar la tuya, y sus extensiones de Chrome y Safari muestran datos de auditoría de cualquier página.
