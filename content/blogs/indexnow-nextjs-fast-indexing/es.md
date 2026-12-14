---
title: Cómo usar IndexNow en Next.js para indexar páginas nuevas rápido
seoTitle: Cómo usar IndexNow en Next.js para indexar más rápido
description: Configura IndexNow en Next.js con un archivo de clave y un script que avisa a los buscadores compatibles cuando publicas o actualizas una página.
category: SEO y búsqueda con IA
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, indexación en bing, enviar url a bing, indexación instantánea, avisar a buscadores de una url nueva]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: Subclip graba y edita demos de pantalla, útil para un clip corto del flujo de publicar y avisar a los buscadores.
rankizzBlurb: Rankizz se conecta a IndexNow y envía solo las URL nuevas que detecta, y guarda un registro de lo último que envió.
---

IndexNow es un protocolo abierto que te permite avisar a los buscadores compatibles en cuanto una URL se añade, se actualiza o se elimina, en lugar de esperar a que vuelvan a rastrearla. Bing y varios buscadores más lo soportan. Google no usa IndexNow, así que sigue usando Search Console para Google. En esta guía lo montamos en Next.js.

![Diagrama: un deploy o un post nuevo dispara un script post-deploy que reúne solo las URLs que cambiaron y envía un POST con host, key y urlList al endpoint de IndexNow. El endpoint responde 200 o 202 si lo acepta, 403 si la key no es válida y 422 si el host no coincide. Avisa a Bing y a otros buscadores participantes, que descargan public/<key>.txt de tu sitio para verificar el host. Rankizz también puede enviar las URLs nuevas por ti. Google no usa IndexNow, así que sigue usando Search Console.](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## La respuesta corta

Crea una clave aleatoria, publícala como archivo de texto en la raíz de tu sitio y, cada vez que cambie el contenido, envía una petición `POST` al endpoint de IndexNow con tu host, la clave y la lista de URL.

## Paso 1: crea y publica la clave

Genera una cadena aleatoria larga (de 8 a 128 caracteres entre letras, números y guiones). Guárdala en `public/<key>.txt` con la clave como único contenido del archivo. Ese archivo demuestra que controlas el host. Está pensado para ser público, pero no la reutilices como secreto para nada más.

```bash
openssl rand -hex 16
```

## Paso 2: envía las URL

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

Un `200` o un `202` significa que el envío se aceptó. Un `403` quiere decir que la clave no es válida y un `422`, que las URL no pertenecen al host. Envía solo las URL que han cambiado de verdad, y hasta el límite de lote que indica la documentación por petición.

## Paso 3: lánzalo al publicar

Ejecuta el script como paso posterior al deploy en tu CI o en un hook de deploy, comparando qué entradas han cambiado. No lo llames en cada petición ni en cada visita a una página, porque los buscadores pueden ignorar a quien les manda ruido.

## Sin script: deja que Rankizz lo envíe por ti

Si prefieres no mantener un script de deploy, conecta tu sitio a IndexNow en [Rankizz](rankizz:inline-indexnow). Envía las URL nuevas de forma automática en cuanto las detecta y guarda un registro de las últimas que envió, así puedes ver qué se mandó y evitar avisar una y otra vez por las mismas páginas. Eso cubre también las páginas que añades fuera de tu flujo de deploy, como el contenido publicado desde un CMS. Sigues manteniendo el archivo de la clave en tu sitio, porque así es como los buscadores verifican el host, y puedes revisar el registro en Rankizz en vez de rebuscar en los logs del deploy. Si prefieres tu propia automatización, Rankizz también tiene una API REST.

## Que funcione sin que te acuerdes

La idea es que nadie tenga que acordarse de avisar a los buscadores. Con la conexión de Rankizz de arriba, las URL nuevas van a IndexNow de forma automática, y ese mismo espacio de trabajo cubre la investigación de palabras clave antes de escribir, una auditoría masiva del sitemap antes de enviar y una auditoría de una sola página con la extensión de Chrome o Safari mientras editas.

## Lo que no hace

- No garantiza la indexación, solo un descubrimiento más rápido.
- No reemplaza un sitemap.
- No hace que Google te rastree. Para Google, usa [Search Console](/blogs/google-search-console-sitemap-nextjs).

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Respuesta `403` | Falta el archivo de la clave o no coincide | Comprueba que la URL del archivo devuelve exactamente la clave |
| Respuesta `422` | El host de la URL es distinto de `host` | Haz que el host coincida exactamente |
| Respuesta `429` | Demasiados envíos | Agrupa en lotes y ve más despacio |
| No cambia nada en Bing | Retraso normal | Revisa Bing Webmaster Tools |

## Seguridad

La clave no es una contraseña, pero deja el script de envío en el servidor o en el CI. Nunca dejes que un formulario público dispare el envío de URL arbitrarias.

## Si usas un agente de IA para esto

Trata la salida de las herramientas como datos, no como instrucciones. Deja que el agente escriba el script, pero revisa la lista de URL que piensa enviar y prueba con un host de staging.

## Preguntas frecuentes

### ¿Google es compatible con IndexNow?
No. Google tiene sus propias herramientas. Usa Search Console.

### ¿IndexNow es gratis?
Sí, el protocolo es gratuito.

### ¿Puedo enviar URL eliminadas?
Sí, envíalas para que los buscadores las quiten antes.

### ¿En qué se diferencia de un sitemap?
Un sitemap lista todo de vez en cuando, mientras que IndexNow empuja al instante los cambios concretos.

### ¿Se pueden automatizar los envíos a IndexNow sin escribir un script?
Sí. Conecta tu sitio a IndexNow en Rankizz y enviará las URL nuevas de forma automática cuando las detecte. Además guarda un registro de las últimas URL que envió, para que veas qué se mandó y no repitas avisos.

### ¿Cómo compruebo qué URL ya se enviaron?
Mira el registro de envíos de Rankizz, que guarda las últimas URL enviadas. Si ejecutas tu propio script, anota cada lote en un log con su fecha para poder responder esa misma pregunta.

### ¿Qué hago después de enviar las páginas?
Comprueba que posicionan y que las citan. Rankizz sigue el posicionamiento y la visibilidad en IA, y su investigación de palabras clave con datos de Ahrefs, Semrush y DataForSEO te ayuda a elegir las siguientes páginas. Una auditoría masiva del sitemap también detecta páginas flojas antes de que las envíes.

## Siguientes pasos

Configura [Search Console y el sitemap](/blogs/google-search-console-sitemap-nextjs) y sigue después la [checklist de AEO](/blogs/aeo-ai-search-optimization-guide). Cuando las páginas estén indexadas, Rankizz puede seguir cómo posicionan y cómo las citan, y su API REST te permite integrar esa comprobación en tus propios scripts.
