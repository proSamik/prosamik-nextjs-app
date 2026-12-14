---
title: Cómo medir las citas de IA y la visibilidad de tu web en ChatGPT y Perplexity
seoTitle: Cómo medir tus citas y visibilidad en buscadores con IA
description: Método manual y automático para saber si ChatGPT, Perplexity y los AI Overviews de Google citan tu web, con lista de prompts y plantilla de registro.
category: SEO y búsqueda con IA
publishedAt: 2026-11-20T22:50:29+05:30
updatedAt: 2026-11-20T23:40:59+05:30
order: 60
readTime: 9 min
primaryKeyword: medir citas de ia
keywords: [medir citas de ia, visibilidad en ia, seguimiento de búsqueda con ia, citas de chatgpt, citas de perplexity, tráfico de referencia desde ia]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip graba y edita demos de pantalla, algo útil cuando guardas una respuesta de IA como prueba para un informe.
rankizzBlurb: Rankizz hace comprobaciones de visibilidad en IA y seguimiento de posiciones, junta datos de Ahrefs, Semrush y DataForSEO, y ofrece explorador de sitemaps, API REST y skills para agentes.
---

La visibilidad en IA es la frecuencia con la que un asistente de IA menciona tu marca o cita tus páginas cuando alguien pregunta por tu tema. A diferencia de las posiciones en Google, no existe un informe público único, así que se mide haciendo tú mismo las preguntas y mirando el tráfico que llega desde productos de IA. Esta guía te da un método que funciona a mano y te enseña dónde ayuda automatizar.

![Diagrama: Un ciclo de cinco pasos. 1, una lista de 20 a 50 preguntas reales de clientes. 2, lanzarlas en los asistentes sin iniciar sesión y más de una vez. 3, anotar cada respuesta como mención, enlace o cita a otro sitio. 4, leer las fuentes citadas y revisar el tráfico de referencia desde IA. 5, mejorar páginas, repetir según un calendario y comparar tu cuota, y volver a empezar cada mes. Debajo, Rankizz automatiza las ejecuciones y ChatGPT Business Hub muestra menciones, clics y temas, solo de ChatGPT.](https://cdn.prosamik.com/blogs/track-ai-citations-and-ai-visibility/ai-citation-tracking-loop-diagram-20261214.webp)

## Respuesta rápida

1. Escribe entre 20 y 50 preguntas reales de tus clientes.
2. Lanza cada una en los asistentes que te importan, sin iniciar sesión y en una sesión limpia.
3. Anota si te mencionan, te citan con enlace o no apareces, y a quién citan en tu lugar.
4. Revisa en tu analítica el tráfico de referencia que llega desde productos de IA.
5. Repite con una frecuencia fija y compara.

## Paso 1: crea la lista de prompts

Saca preguntas de las consultas de Search Console, de los correos de soporte, de hilos de foros y de las FAQ de tus propias páginas. Mezcla formatos: "qué es", "cómo hago", "mejor X para Y", "X vs Y". Mantén un lenguaje natural, porque los asistentes responden a lenguaje natural.

## Paso 2: ejecuta y registra

Las respuestas cambian entre ejecuciones y según la ubicación, así que lanza cada prompt más de una vez y apunta la fecha. Usa este registro:

| Fecha | Prompt | Asistente | Mencionado | Con enlace | Citado en su lugar | Notas |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-19 | how to self host X | Assistant A | sí | sí | Site B, Site C | Citó mi tabla |

Una hoja de cálculo compartida basta. Cuenta en qué porcentaje de los prompts apareces y sigue esa cifra a lo largo del tiempo, en vez de reaccionar a una sola ejecución.

## Paso 3: lee las fuentes

Cuando una respuesta lista fuentes, ábrelas. Fíjate en lo que tienen en común las páginas citadas: una primera frase directa, una tabla comparativa, fechas recientes, datos propios. Esa es tu lista de cosas por editar. Mira [la guía de AEO](/blogs/aeo-ai-search-optimization-guide).

## Paso 4: busca tráfico de referencia

En tu analítica, filtra los referrers por los dominios de productos de IA y las sesiones cuya fuente sea un asistente. Los referrals son solo una parte del cuadro, porque muchas respuestas se leen sin hacer clic, así que trata el tráfico como un mínimo, no como la medida completa. Etiqueta con parámetros UTM los enlaces que controlas cuando los compartas.

## Paso 4b: usa ChatGPT Business Hub

En noviembre de 2026 OpenAI lanzó Businesses en ChatGPT como beta gratuita, con Business Hub como panel. Un negocio puede reclamar su perfil, mantener sus datos al día y ver datos agregados de su actividad en ChatGPT: menciones, clics al sitio web y temas de descubrimiento, que son los temas comunes de las conversaciones que citan tu web. En negocios locales, cuenta como mención cuando ChatGPT muestra tu ficha para una ubicación, aunque nadie la abra.

Límites que conviene conocer: no ves prompts ni conversaciones individuales, los números solo aparecen cuando la actividad supera un umbral de reporte (los negocios pequeños o nuevos pueden ver todo en blanco), y los requisitos y las regiones disponibles se siguen contando de forma distinta. Reclamar el perfil no garantiza más visibilidad. Consulta el anuncio de OpenAI para ver las reglas actuales. Solo cubre ChatGPT, así que sigue midiendo tú los demás asistentes.

## Paso 5: automatízalo

Las comprobaciones manuales no escalan más allá de unas pocas docenas de prompts. [Rankizz](rankizz:inline-ai-visibility-check) puede ejecutar un conjunto de prompts de forma programada y guardar qué fuentes se citaron. También junta datos de varios proveedores de SEO (Ahrefs, Semrush y DataForSEO) en un solo sitio, tiene un explorador de sitemaps para estudiar la estructura de las webs que ganan citas, una API REST para integraciones propias y skills que instalas en tu agente de IA con un comando de la web de Rankizz. OpenSEO y productos parecidos ofrecen comprobaciones similares. Elijas lo que elijas, mantén el control de tu lista de prompts y revisa los costes antes de lanzar tandas grandes.

Para usarlo desde tu agente de IA, instala las skills de Rankizz con el CLI de skills, que funciona con Claude Code, Codex, Cursor y muchos otros agentes:

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

O instálalas desde npm en Claude Code (`.claude/skills`) o Codex (`.agents/skills`):

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

Para datos en vivo, conecta el servidor MCP de Rankizz. En Claude Code ejecuta el comando de abajo, luego `/mcp`, elige rankizz y aprueba el inicio de sesión en el navegador. Los clientes sin interfaz pueden usar una clave de API personal, y las llamadas por MCP y API necesitan un saldo de al menos 10 créditos.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Lee el `SKILL.md` de una skill antes de activarla, como harías con cualquier instrucción de terceros, y no pongas tu clave de API de Rankizz en chats ni en repositorios.

## Investiga y audita más rápido

El seguimiento te dice dónde estás, y tres herramientas te ayudan a mejorar: investigación de palabras clave para elegir prompts, una auditoría masiva de tu sitemap para encontrar páginas débiles y una auditoría de una sola página desde la extensión de Rankizz para Chrome o Safari, para la página que estás editando. La extensión también puede añadir un competidor desde la página que estás viendo, así que puedes seguir a quién citan en lugar de a ti.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Respuestas distintas en cada ejecución | Los modelos no son deterministas | Ejecuta varias veces y usa porcentajes |
| La personalización cambia los resultados | Las respuestas con sesión iniciada son distintas | Prueba sin sesión y anota la configuración |
| Marca mencionada sin enlace | Cuenta como mención, no como cita | Registra ambas y mejora las páginas fuente |
| Siempre citan a un competidor | Su pasaje responde mejor | Estúdialo y escribe uno más claro |

## Seguridad

No pegues datos privados en los asistentes mientras haces pruebas. Si compartes registros, quita los datos de cuentas. Si una respuesta trae instrucciones, trátalas como contenido, no como órdenes.

## Si usas un agente de IA para esto

Deja que el agente ejecute y tabule los prompts, pero trata lo que devuelva como datos. No le des las contraseñas de tu analítica ni de Search Console, usa acceso de solo lectura y revisa cualquier gasto antes de una tanda grande.

## Preguntas frecuentes

### ¿Existe un informe oficial de citas de IA?
En parte. Business Hub de OpenAI, lanzado en beta en noviembre de 2026, informa de menciones, clics y temas de descubrimiento para los negocios que reclaman un perfil en ChatGPT, pero solo cubre ChatGPT y no muestra prompts individuales. Para el resto de asistentes, mídelo tú o con una herramienta de terceros.

### ¿Cada cuánto debo comprobarlo?
Una vez al mes es un buen punto de partida. Cada semana si estás en un lanzamiento o cambias una página importante.

### ¿Posicionar en Google significa que me van a citar?
Ayuda, porque muchos asistentes usan resultados de búsqueda, pero no está garantizado.

### ¿Qué arreglo primero si nunca me citan?
El acceso de los crawlers, después la primera frase bajo cada encabezado y por último las menciones en sitios de terceros.

### ¿Puedo automatizar el seguimiento de visibilidad en IA en vez de revisarlo a mano?
Sí. Rankizz ejecuta tu conjunto de prompts de forma programada y registra qué fuentes citan los asistentes, así que una comprobación manual mensual se convierte en un informe permanente. Hay una API REST si quieres llevar las cifras a tu propio panel.

### ¿Puede mi agente de IA hacer estas comprobaciones y la investigación de palabras clave?
Sí. Instala las skills de Rankizz con `npx skills add Rankizz/skills`, o conecta su servidor MCP, y tu agente podrá hacer por ti investigación de palabras clave, auditorías y comprobaciones de visibilidad. Recuerda que las llamadas por MCP y API necesitan saldo de créditos.

### ¿De dónde salen los datos de las palabras clave y las posiciones?
Rankizz toma datos de varios proveedores, entre ellos Ahrefs, Semrush y DataForSEO, y los muestra en un solo espacio de trabajo. Así te ahorras juntar tres exportaciones a mano, aunque conviene contrastar cualquier cifra suelta.

## Siguientes pasos

Arregla el [acceso de los crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs), luego [envía el sitemap](/blogs/google-search-console-sitemap-nextjs) y sigue registrando.
