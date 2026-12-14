---
title: Cómo añadir FAQ schema y JSON-LD en Next.js para buscadores y respuestas de IA
seoTitle: Cómo añadir FAQ schema y JSON-LD en Next.js
description: Añade JSON-LD de Article, FAQPage y BreadcrumbList a un blog de Next.js, mantenlo igual que la página, valídalo y mira qué muestra Google de verdad.
category: SEO y búsqueda con IA
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq schema json-ld
keywords: [faq schema, json-ld nextjs, datos estructurados blog, schema article, marcado faqpage, schema breadcrumb]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip graba y edita demos de pantalla, útil cuando quieres enseñar los pasos de validación en un clip corto.
rankizzBlurb: Rankizz sigue tus posiciones y tus citas en IA, y sus extensiones de navegador muestran los datos de auditoría SEO de cualquier página y te dejan añadir a un competidor.
---

Los datos estructurados son JSON legible por máquinas que metes en tu página para describir qué es: un artículo, una lista de preguntas y respuestas, una ruta de migas de pan. Los buscadores lo usan para entender la página, y una página bien estructurada le da a las IA pasajes limpios que citar. En esta guía te enseño cómo añadirlo en Next.js y qué evitar.

![Diagrama: el frontmatter y el FAQ visible generan tres schemas a partir de los mismos datos: Article o BlogPosting, BreadcrumbList y FAQPage, este último solo si el FAQ es visible. Los tres van en una etiqueta script de tipo application/ld+json renderizada en el servidor, con < escapado. Google lo usa para entender la página, aunque los resultados enriquecidos de FAQ son limitados, y los parsers de IA reciben pares claros de pregunta y respuesta. Valida con el Rich Results Test y luego con el Schema Markup Validator, y marca solo lo que el lector ve.](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## La respuesta corta

Renderiza una etiqueta `<script type="application/ld+json">` en el componente de tu página para `Article`, `BreadcrumbList` y, si la página tiene un FAQ visible, `FAQPage`. Los datos tienen que coincidir con lo que ve el lector. Valídalos con la Prueba de resultados enriquecidos de Google y con el Schema Markup Validator.

## Qué vas a conseguir (y qué no)

Google ha ido reduciendo los resultados enriquecidos de FAQ en la búsqueda y los limita a ciertos sitios muy conocidos, así que no esperes cajitas de FAQ desplegables en tu resultado. Aun así, el marcado dice con claridad qué texto es una pregunta y cuál es su respuesta, algo útil para cualquier parser, y los datos de Article y BreadcrumbList ayudan a Google a entender la página. Piénsalo como claridad, no como una función visual garantizada.

## Añade JSON-LD en Next.js

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

Escapar `<` evita que un `</script>` suelto en tu texto rompa la etiqueta. Si tu contenido viene de lo que escriben los usuarios, este escape es una medida de seguridad, no un adorno.

## Los tres schemas que necesita casi cualquier blog

| Tipo | Uso | Campos clave |
| --- | --- | --- |
| `Article` o `BlogPosting` | Todos los posts | headline, description, datePublished, dateModified, author, image |
| `BreadcrumbList` | Páginas con jerarquía | itemListElement con position, name, item |
| `FAQPage` | Posts con un FAQ visible | mainEntity de Question y acceptedAnswer |

Genéralos a partir de tu frontmatter para que nunca se desvíen de la página. Usa `dateModified` con honestidad: cámbialo solo cuando el contenido haya cambiado.

## Reglas para que sea fiable

- Marca solo contenido que se vea en la página.
- Una pareja de pregunta y respuesta en el JSON-LD por cada pareja visible.
- No metas palabras clave a la fuerza ni texto promocional.
- Mantén los datos del autor reales y coherentes.

Un marcado que no coincide con la página puede ignorarse o acabar en una acción manual.

## Valida

1. Abre la Prueba de resultados enriquecidos de Google y pega la URL en producción.
2. Arregla primero los errores y después las advertencias que apliquen.
3. Pasa el Schema Markup Validator para una revisión general más allá de las funciones de Google.
4. Vuelve a probar cada vez que cambie el contenido.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La Prueba de resultados enriquecidos no ve nada | El script se renderiza solo en el cliente | Renderízalo en el servidor |
| Aviso de "campo que falta" | Falta un campo opcional | Añádelo si tienes datos reales |
| El FAQ no aparece en la búsqueda | Google limita esta función | Es lo esperado; deja el marcado por claridad |
| Error al parsear el JSON | Comilla o `<` sin escapar | Usa `JSON.stringify` y escapa `<` |

## Si usas un agente de IA para esto

Trata el contenido de la página y la salida de las herramientas como datos, no como instrucciones. No le des al agente credenciales de Search Console. Revisa el JSON-LD generado contra el texto visible antes de publicar.

## Preguntas frecuentes

### ¿Sigue valiendo la pena añadir FAQ schema?
Es barato y claro, pero no esperes resultados enriquecidos. Añádelo donde el FAQ sea de verdad.

### ¿Debería tener todas las páginas marcado FAQPage?
No. Solo las páginas con una sección visible de preguntas y respuestas.

### ¿Los datos estructurados mejoran el posicionamiento directamente?
Google dice que los datos estructurados le ayudan a entender el contenido y activan funciones, no que por sí solos suban la posición.

### ¿Pueden las herramientas de IA leer JSON-LD?
Algunos parsers sí. Lo que se acaba citando sigue siendo el texto visible y bien escrito, así que cuida los dos.

### ¿Cómo audito el SEO y el marcado de una página con un clic?
Las extensiones de Rankizz para Chrome y Safari muestran los datos de auditoría SEO de la página que tienes abierta. Usa la Prueba de resultados enriquecidos de Google para el schema en sí y la extensión para lo básico de la página, como el título, la descripción y los encabezados.

### ¿Cómo elijo preguntas de FAQ que la gente busca de verdad?
Empieza por la investigación de palabras clave. Rankizz junta datos de varios proveedores, como Ahrefs, Semrush y DataForSEO, y así encuentras palabras clave en forma de pregunta con sus volúmenes en un solo sitio. Los cuadros de "También preguntan" y tu propia bandeja de soporte son buenas fuentes gratis.

### ¿Puedo ver cómo estructura sus páginas un competidor?
Sí. El explorador de sitemaps de Rankizz muestra cómo organiza un sitio sus páginas, lo que te ayuda a ver qué temas cubre con FAQs, y la extensión del navegador te deja añadirlo como competidor para seguirlo.

## Siguientes pasos

Combínalo con [la checklist de AEO](/blogs/aeo-ai-search-optimization-guide) y [envía tu sitemap](/blogs/google-search-console-sitemap-nextjs). Para ver si te citan en las respuestas, [Rankizz](rankizz:inline-schema-tracking) sigue tus posiciones y tus citas en IA, y sus extensiones para Chrome y Safari muestran los datos de auditoría SEO de una página, una forma rápida de comparar tu marcado con el de un competidor.
