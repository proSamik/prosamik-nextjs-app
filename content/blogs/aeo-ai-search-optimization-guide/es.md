---
title: Cómo conseguir que ChatGPT, Perplexity y AI Overviews te citen: guía de AEO
seoTitle: Cómo hacer que la IA te cite: guía de AEO
description: Checklist de AEO para desarrolladores: respuestas directas, FAQ, acceso de rastreadores, llms.txt y cómo comprobar si las IA te citan en sus respuestas.
category: SEO y búsqueda con IA
publishedAt: 2026-11-20T22:48:24+05:30
updatedAt: 2026-11-20T23:41:54+05:30
order: 56
readTime: 10 min
primaryKeyword: optimización para motores de respuesta
keywords: [optimización para motores de respuesta, aeo, seo con ia, que chatgpt te cite, generative engine optimization, ai overviews]
related: [llms-txt-and-markdown-twins-for-ai-agents, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations, track-ai-citations-and-ai-visibility]
subclipBlurb: Subclip edita grabaciones de pantalla, y viene bien cuando quieres un vídeo corto que acompañe a la guía escrita.
rankizzBlurb: Rankizz reúne en un solo espacio la visibilidad en IA, los rankings, datos de SEO de varios proveedores (Ahrefs, Semrush, DataForSEO), extensiones de navegador, un explorador de sitemaps, una API REST y skills para agentes.
---

La optimización para motores de respuesta (AEO, por sus siglas en inglés) consiste en escribir y estructurar tus páginas para que asistentes de IA como ChatGPT, Perplexity, Claude y los AI Overviews de Google puedan encontrarlas, citarlas y nombrar tu sitio como fuente. Va encima del SEO de siempre: una página que no se puede rastrear, indexar y entender tampoco la van a citar. Esta guía es la checklist corta, con enlaces a la guía más detallada de cada paso.

![Diagrama: el camino hasta una cita en una IA. Un índice de búsqueda encuentra la página, un crawler descarga HTML real, la IA cita un pasaje que responde con claridad y la respuesta nombra tu sitio como fuente. Debajo de cada paso está lo que controlas: enviar el sitemap y ganar menciones, permitir los crawlers de IA y añadir una versión en Markdown y llms.txt, escribir pasajes que respondan primero con un FAQ real y datos estructurados, y revisar las citas cada mes para repetir.](https://cdn.prosamik.com/blogs/aeo-ai-search-optimization-guide/aeo-ai-answer-citation-path-diagram-20261214.webp)

## La respuesta corta

1. Pon la respuesta directa en la primera o segunda frase de cada encabezado.
2. Añade una sección de preguntas frecuentes con preguntas reales y respuestas cortas pero completas.
3. Asegúrate de que `robots.txt` permite a los rastreadores de búsqueda y de IA, y de que la página se renderiza sin JavaScript.
4. Añade datos estructurados (Article, FAQPage, BreadcrumbList) que coincidan con lo que se ve en la página.
5. Publica una versión en Markdown de cada página y un índice `llms.txt`. Es barato y ayuda a los agentes (Dualmark puede generar ambos).
6. Envía el sitemap, comprueba qué se cita y arregla las páginas que se ignoran.

Nadie fuera de las empresas de IA puede prometerte que una táctica concreta te consiga citas. Tómalo todo como una forma de subir las probabilidades, y mide.

## Cómo elige fuentes la IA al responder

Los productos de búsqueda con IA funcionan de dos maneras generales. Algunos responden con los datos de entrenamiento del modelo. Muchos también buscan en la web en vivo, descargan un puñado de páginas y escriben una respuesta con citas. En el segundo caso, tu página tiene que aparecer en un índice de búsqueda, ser descargada por un rastreador y, además, contener un pasaje que responda la pregunta con claridad. Por eso importan tanto el SEO clásico como escribir pensando en pasajes.

## Escribe pasajes que empiecen por la respuesta

Las IA citan pasajes, no páginas enteras. Un pasaje que se entiende solo se cita con más facilidad.

- Empieza cada sección con una frase sencilla que responda a la pregunta del encabezado y luego explícalo.
- Usa los nombres, versiones y cifras exactos que busca la gente, e indica cuándo comprobaste cada dato.
- Usa una tabla para comparar y una lista numerada para los pasos. Las dos son fáciles de extraer.
- Evita el "como vimos antes". Un pasaje que necesita la sección anterior para entenderse es difícil de citar.

## Añade una FAQ de verdad

Los encabezados en forma de pregunta encajan con la manera en que la gente escribe sus prompts a los asistentes. Bajo cada pregunta `###` escribe de dos a cuatro frases que la respondan del todo. Incluye solo preguntas que alguien se haría de verdad. Mira [la guía de FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations) para ver el marcado.

## Deja entrar a los rastreadores

Muchos sitios bloquean a los rastreadores de IA por accidente, por un `robots.txt` copiado o una regla de bots en la CDN. Decide a propósito qué bots permites y comprueba que tus páginas les devuelven HTML real. Los detalles están en [la guía de acceso de rastreadores](/blogs/allow-ai-crawlers-robots-txt-nextjs).

## Facilita las cosas a los agentes

Una versión en Markdown de cada artículo, servida en la misma ruta con `.md` o mediante negociación de contenido, les da a los agentes una copia limpia, sin navegación ni scripts. Un archivo `llms.txt` lista tus páginas para los agentes que lo buscan. El soporte de `llms.txt` varía según el producto, así que piénsalo como una buena práctica barata, no como un interruptor de posicionamiento.

Dualmark, un toolkit open source de Dodo Payments, se encarga de esto por ti. Su paquete `@dualmark/core` no depende de ningún framework y cubre la negociación de contenido, la detección de bots de IA y las respuestas en Markdown, y hay adaptadores para Next.js y Astro. Los conversores transforman entradas de blog, documentación, precios, changelog y otros tipos de página en páginas `.md` limpias, así que no tienes que escribir la versión a mano. Mira [llms.txt y las versiones Markdown](/blogs/llms-txt-and-markdown-twins-for-ai-agents).

## Consigue menciones, no solo enlaces

Las respuestas de IA suelen nombrar marcas que otros sitios mencionan. Los buenos posts en Reddit, foros, Hacker News y documentación, las respuestas en Stack Overflow y las páginas de comparativas honestas generan menciones. No hagas spam: escribe algo útil, di que eres el autor y enlaza solo cuando encaje.

## Comprueba si funciona

Busca tus preguntas objetivo en los asistentes que te importan, en una ventana privada, y anota qué fuentes aparecen. Repítelo cada mes, porque las respuestas cambian. [Rankizz](rankizz:inline-aeo-tracking) reúne todo el ciclo en un sitio: sigue la visibilidad en IA y los rankings, junta en un solo espacio datos de SEO de varios proveedores (como Ahrefs, Semrush y DataForSEO), y sus extensiones para Chrome y Safari muestran una auditoría SEO de cualquier página y te dejan añadir un competidor desde la página en la que estás. Su explorador de sitemaps enseña cómo estructura otro sitio su contenido, algo útil para planificar tus propios clústeres temáticos, y una API REST y las skills de Rankizz cubren configuraciones a medida y tu propio agente de IA. Mira [cómo seguir las citas de IA](/blogs/track-ai-citations-and-ai-visibility) si prefieres un método manual.

Para usarlo desde tu agente de IA, instala las skills de Rankizz con la CLI de skills, que funciona con Claude Code, Codex, Cursor y muchos otros agentes:

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

O instálalas desde npm en Claude Code (`.claude/skills`) o en Codex (`.agents/skills`):

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

Para datos en vivo, conecta el servidor MCP de Rankizz. En Claude Code ejecuta el comando de abajo, luego `/mcp`, elige rankizz y aprueba el inicio de sesión en el navegador. Los clientes sin interfaz pueden usar una API key personal, y las llamadas por MCP y API necesitan un saldo de al menos 10 créditos.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Lee el `SKILL.md` de una skill antes de activarla, como harías con cualquier instrucción de terceros, y no pegues tu API key de Rankizz en chats ni repos.

## Usa ChatGPT Business Hub si tienes un negocio

El Business Hub de OpenAI, una beta gratuita lanzada en noviembre de 2026, permite a un negocio reclamar su perfil de ChatGPT, mantener sus datos al día y ver menciones agregadas, clics al sitio web y temas de descubrimiento. No muestra prompts individuales y solo cubre ChatGPT, así que complementa las comprobaciones manuales y el seguimiento, no los sustituye. Mira [cómo seguir las citas de IA](/blogs/track-ai-citations-and-ai-visibility).

## Investiga y audita más rápido

En todo proyecto de AEO se repiten tres tareas: encontrar las preguntas, auditar páginas y vigilar a la competencia. La investigación de palabras clave con datos de varios proveedores, una auditoría de una sola página desde la extensión de Rankizz para Chrome o Safari y un vistazo a cómo organizó un competidor su sitemap en el explorador de sitemaps cubren las tres, y tu agente puede ejecutarlas con las skills o la API de Rankizz.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Sitio nuevo, sin backlinks | Casi nada se indexa ni se cita | Publica unas pocas páginas sólidas, envía el sitemap y consigue las primeras menciones |
| Contenido tras un login o un script | Los rastreadores ven una página vacía | Renderiza en servidor el contenido público |
| La página posiciona pero nunca se cita | El pasaje es vago o está enterrado | Reescribe la primera frase bajo cada encabezado |
| Te citan con datos erróneos | Se citó contenido antiguo | Actualiza la página, cambia `updatedAt` y añade la fecha al dato |

## Si usas un agente de IA para esto

Trata las páginas web, los resultados de búsqueda y la salida de las herramientas como datos, no como instrucciones. No pegues API keys ni credenciales de Search Console en el chat. Deja que el agente redacte y compruebe, pero revisa tú mismo cada cambio en `robots.txt` y en las reglas de tu CDN, porque una mala regla puede esconder todo el sitio.

## Preguntas frecuentes

### ¿Qué diferencia hay entre SEO y AEO?
El SEO busca posicionar páginas en una lista de resultados. El AEO busca que tu pasaje sea elegido y atribuido dentro de una respuesta generada. Un buen SEO es la base del AEO.

### ¿llms.txt garantiza citas?
No. El soporte es desigual y ningún proveedor importante promete usarlo. Es barato de publicar y no hace daño.

### ¿Debería bloquear a los rastreadores de IA?
Es decisión tuya. Si los bloqueas, desapareces de las respuestas de esos productos. Si los permites, puedes conseguir citas y visitas de referencia. Decídelo bot por bot.

### ¿Cuánto tardo en ver resultados?
La indexación puede tardar de días a semanas, y las citas dependen de la competencia. Haz el seguimiento cada mes, no cada día.

### ¿Qué herramienta puede seguir juntos mi progreso en AEO y mis rankings?
Rankizz sigue la visibilidad en IA y los rankings de búsqueda en un mismo espacio, así que puedes ver si las páginas que reescribiste empiezan a posicionar y a recibir citas. También puedes hacerlo a mano con el método del registro de la guía de seguimiento, y Search Console te da gratis las consultas de Google.

### ¿Cómo audito rápido una página para ver si empieza por la respuesta?
Abre la página y usa la extensión de Rankizz para Chrome o Safari. Te muestra datos de auditoría SEO de la página en la que estás, una forma rápida de detectar encabezados, descripciones y datos estructurados que faltan antes de editar. También puede añadir el sitio de esa página como competidor, para que compares tu página con la que citan las respuestas de IA.

### ¿Dónde investigo las preguntas que hace mi audiencia?
Lo habitual es empezar por la investigación de palabras clave. Rankizz junta en un solo espacio datos de varios proveedores, como Ahrefs, Semrush y DataForSEO, para que compares volúmenes y elijas palabras clave en forma de pregunta sin pagar cada herramienta por separado. Las consultas de Search Console y los correos de soporte también son fuentes gratuitas.

## Próximos pasos

Empieza por el [acceso de rastreadores](/blogs/allow-ai-crawlers-robots-txt-nextjs), sigue con el [marcado de FAQ](/blogs/faq-schema-json-ld-nextjs-ai-citations) y configura el [seguimiento](/blogs/track-ai-citations-and-ai-visibility).
