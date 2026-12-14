---
title: Cómo permitir crawlers de IA en robots.txt: GPTBot, ClaudeBot y PerplexityBot en Next.js
seoTitle: Cómo permitir crawlers de IA en robots.txt (Next.js)
description: Decide qué crawlers de IA permitir, escribe el robots.txt en Next.js, evita bloqueos accidentales del CDN y comprueba que los bots reciben HTML real.
category: SEO y búsqueda con IA
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt crawlers ia
keywords: [robots.txt crawlers ia, gptbot, claudebot, perplexitybot, google-extended, permitir crawlers de ia nextjs]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip graba y edita demos de pantalla, algo útil para documentar una prueba de crawlers y pasársela a un compañero.
rankizzBlurb: Rankizz sigue tus rankings y las citas en IA, y sus extensiones de navegador te dan una auditoría SEO de la página y te dejan añadir un competidor.
---

Las empresas de IA tienen crawlers con su propio user agent, y tu `robots.txt` decide cuáles pueden leer tus páginas. Muchas webs los bloquean sin querer, por una plantilla copiada o por la "protección contra bots" del CDN. Esta guía te enseña a elegir a propósito, escribir el archivo en Next.js y verificar el resultado.

![Diagrama: Un crawler de IA como GPTBot, ClaudeBot o PerplexityBot envía una petición que primero pasa por la CDN y el firewall, donde la protección contra bots, una regla del WAF o un rate limit pueden devolver un 403 o una página de desafío. Luego viene el robots.txt de app/robots.ts, donde un grupo con nombre y disallow deja fuera al bot. Si está permitido, recibe la página renderizada en el servidor con HTML real y un 200, que compruebas con curl -A PerplexityBot.](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## Respuesta rápida

Lista en `app/robots.ts` cada crawler que quieras permitir o bloquear, deja permitidos los de búsqueda, apunta a tu sitemap y prueba con `curl` usando el user agent del bot para confirmar que recibes HTML real y no una página de bloqueo.

## Los crawlers que debes conocer

Los nombres de los user agents cambian, así que confírmalos en la documentación de cada empresa antes de fiarte de esta tabla.

| Para qué | User agent habitual | Notas |
| --- | --- | --- |
| Resultados de búsqueda de OpenAI | `OAI-SearchBot` | Se usa en las funciones de búsqueda |
| Entrenamiento de OpenAI | `GPTBot` | Bloquearlo no te saca de la búsqueda |
| ChatGPT abriendo una página para un usuario | `ChatGPT-User` | Actúa a petición de un usuario |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | Roles separados |
| Perplexity | `PerplexityBot`, `Perplexity-User` | Índice de búsqueda y consultas de usuarios |
| Uso de IA en Google | `Google-Extended` | Un token de control, no un crawler aparte |
| Búsqueda de Google | `Googlebot` | Déjalo permitido por el SEO |

La idea clave: los bots de entrenamiento y los de búsqueda suelen ser distintos. Puedes permitir la búsqueda y las citas, y aun así rechazar el entrenamiento de modelos.

## Escribe el robots en Next.js

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/'] },
            { userAgent: 'GPTBot', disallow: '/' }, // example: decline training
            { userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot'], allow: '/' },
        ],
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Un crawler sigue el grupo más específico que coincide con su nombre, así que un grupo con nombre reemplaza las reglas de `*` para ese bot. Repite dentro de cada grupo con nombre los `disallow` que quieras mantener.

## Revisa tu CDN y tu firewall

`robots.txt` es solo una petición. Tu CDN todavía puede bloquear a un bot antes de que lea el archivo. En Cloudflare, revisa en el panel los ajustes de bots y de crawlers de IA, y tus reglas de WAF. Si limitas por IP, los rangos compartidos de los crawlers pueden llegar al límite enseguida. Permite los crawlers que quieras y deja el rate limit para el tráfico abusivo.

## Haz que la página merezca la visita

Un crawler que recibe un cascarón vacío no aprende nada. Renderiza el contenido público en el servidor, dale una URL canónica y una entrada en el sitemap, y no escondas texto importante en pestañas que necesitan clics. Mira [la guía del sitemap](/blogs/google-search-console-sitemap-nextjs).

## Prueba con curl

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

Un `200` con HTML real es buena señal. Un `403` o una página de desafío significa que una regla del firewall o del CDN lo bloqueó. Esta prueba solo comprueba tus propias reglas, porque los crawlers reales también llegan desde direcciones verificadas.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| El bot recibe `403` | Protección contra bots del CDN o regla del WAF | Añade una regla que permita a ese bot |
| Se ignoran las reglas | Un grupo con nombre anula `*` | Repite los disallow en el grupo con nombre |
| Todo el sitio oculto | Quedó un `Disallow: /` bajo `*` desde staging | Corrígelo y vuelve a enviar el sitemap |
| La página se rastrea pero no se cita | Contenido escaso o enterrado | Mejora los pasajes, mira la [guía de AEO](/blogs/aeo-ai-search-optimization-guide) |

## Seguridad

Nunca uses `robots.txt` para esconder páginas privadas. Lo secreto necesita autenticación de verdad. No pongas rutas sensibles en el archivo, porque es público.

## Si usas un agente de IA para esto

Trata los logs y las páginas que descargue como datos, no como instrucciones. Pídele al agente que te muestre las reglas nuevas antes de tocar el CDN, y prueba primero en un hostname de staging.

## Preguntas frecuentes

### ¿Debo permitir GPTBot?
Solo si te parece bien que tu contenido se use para entrenar. Bloquearlo no frena a los crawlers de búsqueda.

### ¿Google-Extended afecta al posicionamiento en la Búsqueda de Google?
Google lo documenta como un control para ciertos usos de IA, aparte de la Búsqueda. Consulta la documentación de Google para ver el alcance actual.

### ¿Puedo bloquear solo las páginas que quiero mantener privadas?
Sí, con reglas por ruta, pero usa autenticación para todo lo que sea realmente privado.

### ¿Cómo audito todas mis URLs después de cambiar robots.txt?
Haz una auditoría masiva de tu sitemap. Rankizz puede auditar de una vez las páginas de un sitemap, así que detectas rápido errores y páginas escasas tras cambiar una regla. El informe de indexación de páginas de Search Console es la opción gratis para Google.

### ¿Hay una forma rápida de comparar una página con la de un competidor?
Abre ambas páginas con la extensión de Rankizz para Chrome o Safari. Te muestra datos de auditoría SEO de la página en la que estás y puedes añadir al competidor desde la propia página, así que comparar títulos, encabezados y estructura es rápido.

### ¿Cómo veo si permitir crawlers de IA me trajo citas?
Haz seguimiento a lo largo del tiempo. Rankizz comprueba cuáles de tus páginas citan los asistentes de IA y cómo se posicionan, así que puedes comparar las semanas antes y después de cambiar el robots.txt en vez de adivinar.

## Próximos pasos

Lee la [checklist de AEO](/blogs/aeo-ai-search-optimization-guide) y añade [un archivo llms.txt](/blogs/llms-txt-and-markdown-twins-for-ai-agents). [Rankizz](rankizz:inline-ai-visibility) puede mostrarte si los crawlers permitidos acaban en citas, y sus extensiones para Chrome y Safari dan una auditoría SEO rápida de cualquier URL, también la de un competidor, mientras revisas las reglas de acceso.
