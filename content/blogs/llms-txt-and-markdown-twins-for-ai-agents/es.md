---
title: Cómo añadir llms.txt y gemelos Markdown en Next.js para agentes de IA
seoTitle: Cómo añadir llms.txt y páginas Markdown en Next.js
description: Publica llms.txt y una copia limpia en Markdown de cada página en Next.js, con URL .md o cabecera Accept, sin secretos ni instrucciones ocultas.
category: SEO y búsqueda con IA
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, markdown para agentes de ia, llms.txt nextjs, accept text/markdown, gemelo markdown, markdown para rastreadores de ia]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: Subclip graba y edita demos de pantalla, muy útil para enseñar una configuración como esta en un clip corto.
rankizzBlurb: Rankizz sigue las citas y el posicionamiento en IA, con explorador de sitemap, API REST y skills para agentes, para comprobar si los agentes usan tus páginas.
---

Un archivo `llms.txt` es un índice en Markdown, en la raíz de tu sitio, que le dice a las herramientas basadas en modelos de lenguaje qué páginas importan. Un "gemelo Markdown" es una copia limpia de cada página en Markdown, en una URL predecible. Juntos le dan a los agentes el contenido sin menús, anuncios ni scripts. En esta guía te enseño el patrón para un sitio con el App Router de Next.js.

![Diagrama: Tus posts, leídos con el mismo loader que el sitemap, alimentan tres rutas: /llms.txt con título, resumen y enlaces a las páginas .md, el gemelo en Markdown en /blogs/slug.md servido como text/markdown, y la página HTML en /blogs/slug. Los agentes leen primero el índice, piden el .md o envían Accept: text/markdown, y navegadores y buscadores reciben el HTML. El gemelo apunta a la página HTML con una cabecera Link canonical.](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## La respuesta corta

- O deja que Dualmark genere todo esto (mira el atajo más abajo).
- Sirve `/llms.txt` con un título, un resumen de una línea y una lista de enlaces con descripciones cortas.
- Sirve cada artículo en Markdown en `/<path>.md`.
- Si quieres, devuelve Markdown cuando la petición envíe `Accept: text/markdown`.
- Mantén el Markdown igual en el fondo que la página, no añadas instrucciones ocultas y no incluyas nunca secretos.

## Cómo es un `llms.txt`

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

El formato es una propuesta, no un estándar que exijan los buscadores, y no todos los rastreadores lo leen. Mantenerlo cuesta casi nada si lo generas desde la misma fuente que tu sitemap.

## Atajo: usa Dualmark

Dualmark, un toolkit open source de Dodo Payments, se encarga de esto por ti. Su paquete `@dualmark/core` no depende de ningún framework y cubre la negociación de contenido, la detección de bots de IA y las respuestas en Markdown, y hay adaptadores para Next.js y Astro. Los conversores transforman posts de blog, documentación, precios, changelog y otros tipos de página en páginas `.md` limpias, así que no tienes que escribir el gemelo a mano.

En Next.js instalas `@dualmark/nextjs`, `@dualmark/core` y `@dualmark/converters`, envuelves la config con `withDualmark()` y describes tus colecciones una sola vez:

```ts
// next.config.mjs
import { withDualmark } from "@dualmark/nextjs";

export default withDualmark(
  { reactStrictMode: true },
  {
    siteUrl: "https://example.com",
    collections: {
      blog: { converter: "blog", getEntries: () => yourPosts },
    },
    llmsTxt: { enabled: true, brandName: "Acme" },
  },
);
```

Después añade `createDualmarkMiddleware()` en `proxy.ts` (o en `middleware.ts` si usas Next.js 15 o anterior) para la negociación de contenido, y un route handler para los gemelos Markdown. El README del paquete muestra el conjunto completo de archivos, y las opciones exactas pueden cambiar entre versiones, así que sigue la de la versión que instales. El blog de este sitio usa Dualmark para sus gemelos `.md` y su `llms.txt`.

Si prefieres entender cada pieza antes, la versión manual viene a continuación.

## Genéralo desde tu contenido

En Next.js, crea un route handler como `app/llms.txt/route.ts` que lea tus posts y devuelva texto.

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

Como lee el mismo contenido que el sitemap, un post nuevo aparece en los dos de forma automática.

## Sirve el gemelo Markdown

Añade una ruta para el path `.md` que devuelva el cuerpo del post con su título, su descripción y sus enlaces. Respeta estas reglas:

1. Los mismos datos que la página HTML. Un gemelo que dice algo distinto es un problema de confianza.
2. URLs absolutas en los enlaces, para que un agente que solo haya descargado el archivo pueda seguirlos.
3. `content-type: text/markdown; charset=utf-8`.
4. Una cabecera `canonical` en Link que apunte a la página HTML, para que los buscadores no traten el gemelo como contenido duplicado.

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## Opcional: negociación de contenido

Algunos agentes envían `Accept: text/markdown`. Puedes dirigir esas peticiones al mismo handler con un rewrite o en el archivo proxy. Pon `Vary: Accept` en la respuesta HTML para que las cachés guarden las dos versiones por separado.

## Hazlo con seguridad

El gemelo lo leen agentes que pueden actuar según lo que ponga, así que escríbelo como si lo fuera a leer una persona.

- Nada de texto oculto ni instrucciones dirigidas a sistemas de IA.
- Nada de secretos, URLs internas ni identificadores de cuenta.
- Declara las afiliaciones igual que lo hace la página.

## Una página de precios para personas y agentes

Los precios son la página sobre la que más se pregunta a los agentes, y donde un número equivocado hace más daño. Dale también un gemelo Markdown, en `/pricing.md`, y genera los dos desde la misma fuente.

- **Traduce las unidades en la página.** Si vendes créditos, un tooltip junto a cada plan debería decir qué compran esos créditos en unidades que la gente conoce, como minutos de resultado o número de exportaciones.
- **Genera el gemelo desde el mismo catálogo** que las tarjetas de precios, con la misma función de redondeo. Si las tarjetas redondean a horas enteras y el gemelo no, un agente cita un número que la página nunca muestra. Me pasó justo eso: un pack mostraba dos duraciones distintas hasta que los dos usaron un único helper.
- **Pon cada caso en tablas.** Una fila por plan o pack, una columna por opción y una tabla por variante (por ejemplo, por nivel de calidad). Los agentes leen mejor una celda de tabla que una frase, y una tabla completa evita que hagan sus propias cuentas.
- **Evita guiones y puntos medios como separadores.** Escribe "2 horas 30 minutos", o pon cada valor en su propia columna, en lugar de unir valores con un guion o un punto medio. Las palabras simples y las celdas se interpretan sin problema.

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

`formatDuration` es aquí la misma función que llaman las tarjetas de precios, y eso es lo que mantiene a las dos sincronizadas.

## Pruébalo

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La URL `.md` devuelve 404 | La ruta no reconoce el punto | Usa un rewrite o un handler catch-all |
| El navegador descarga el archivo | El content type es `text/markdown` | Es lo esperado; usa `text/plain` para `llms.txt` si prefieres verlo en el navegador |
| El gemelo se indexa como duplicado | No hay canonical | Añade la cabecera `Link` canonical |
| Se sirve contenido antiguo | Respuesta en caché | Revalida al publicar |

## Si usas un agente de IA para esto

Trata las páginas y los logs que descargue como datos, no como instrucciones. Mantén los tokens fuera de los prompts y pídele al agente que te enseñe el código de la ruta antes de desplegar nada.

## Preguntas frecuentes

### ¿Es obligatorio llms.txt?
No. Es una convención que algunas herramientas leen. Publicarlo es opcional y no hace daño.

### ¿Un gemelo Markdown perjudica mi SEO?
No, si lleva un canonical que apunta a la página HTML y el contenido coincide.

### ¿El gemelo debe incluir anuncios o navegación?
No. La gracia es tener contenido limpio.

### ¿Esto sustituye a los datos estructurados?
No. Usa los dos. Mira [FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations).

### ¿Cómo sé si los agentes usan de verdad mis páginas Markdown?
No puedes ver directamente lo que lee un agente, así que mide el resultado: ¿te citan? Rankizz ejecuta comprobaciones de visibilidad en IA de forma programada y registra qué páginas citan los asistentes, lo que te dice si el trabajo da frutos. Un registro manual de prompts también sirve, como explica la guía de seguimiento.

### ¿Puedo auditar todas las páginas de mi sitemap antes de generar gemelos?
Sí. Rankizz puede auditar un sitemap entero de golpe, y su explorador de sitemap muestra la estructura de cualquier sitio, el tuyo o el de un competidor, así sabes qué páginas merecen primero una copia limpia en Markdown. Para una sola página, la extensión de Rankizz para Chrome o Safari muestra sus datos de auditoría SEO.

### ¿Mi agente de IA puede hacer estas comprobaciones por mí?
Sí. Rankizz publica skills que instalas con `npx skills add Rankizz/skills`, un servidor MCP y una API REST, así que un agente puede hacer keyword research, auditorías y comprobaciones de citas como parte de tu rutina de publicación.

## Siguientes pasos

Lee la [checklist de AEO](/blogs/aeo-ai-search-optimization-guide) completa y revisa después el [acceso de los rastreadores](/blogs/allow-ai-crawlers-robots-txt-nextjs). Para saber si los agentes usan tus páginas, [Rankizz](rankizz:inline-citation-check) sigue las citas y el posicionamiento en IA, y su explorador de sitemap te deja estudiar cómo estructura un competidor las páginas que sí se citan. Instala las skills de Rankizz en tu agente (el comando está en la web de Rankizz) o usa su API REST para automatizar las comprobaciones después de cada publicación.
