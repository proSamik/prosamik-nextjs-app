---
title: "Cómo crear capturas para el App Store: rápido y fácil con Figma"
seoTitle: "Cómo crear capturas para el App Store con Figma"
description: Diseña capturas del App Store en Figma: tamaños correctos, plantilla reutilizable, textos cortos y ajustes de exportación, y súbelas a App Store Connect.
category: Apple App Store
publishedAt: 2026-11-21T03:11:31+05:30
updatedAt: 2026-11-21T03:11:31+05:30
order: 79
readTime: 8 min
primaryKeyword: capturas app store figma
keywords: [capturas del app store, plantilla figma app store, tamaños de captura iphone, ficha del app store, capturas aso, capturas app store connect]
related: [publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide, how-to-use-testflight-for-ios-app-testing]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para el vídeo de vista previa que acompaña a tus capturas.
rankizzBlurb: Rankizz sigue cómo posiciona y cómo citan en la búsqueda con IA la web de tu app, un buen complemento para una ficha del App Store bien cuidada.
---

Las capturas son lo primero que ve la gente en la página de tu app en el App Store, y la mayoría de los visitantes ni lee la descripción. No necesitas un diseñador: te basta un archivo de Figma con un frame reutilizable, textos cortos y pantallas reales. Apple cambia los tamaños requeridos con el tiempo, así que confirma la lista actual en App Store Connect antes de exportar.

::youtube[RDbkDFaxaq4] Cómo crear capturas para el App Store: rápido y fácil con Figma

![Diagrama: revisa los tamaños requeridos en App Store Connect, como 1320 x 2868, captura pantallas limpias desde el simulador o un iPhone y colócalas en un componente de Figma con fondo, titular y pantalla del dispositivo. Duplica el frame para cada slot: Main benefit, Best features, Real proof y Call to action. Exporta PNG a 1x y súbelas en orden, porque ese es el orden que se muestra.](https://cdn.prosamik.com/blogs/how-to-create-app-store-screenshots-figma/figma-app-store-screenshot-workflow-diagram-20261214.webp)

## Respuesta rápida

1. Mira qué tamaños de dispositivo te pide App Store Connect.
2. Captura pantallas limpias desde el simulador o desde un dispositivo real.
3. En Figma, crea un frame por cada tamaño con un fondo, un titular corto y la pantalla del dispositivo.
4. Duplica el frame para cada pantalla y cambia el texto y la imagen.
5. Exporta con el tamaño exacto en píxeles y sube las capturas en orden.

## Paso 1: comprueba los tamaños requeridos

En la página de versión de tu app, App Store Connect lista los huecos de capturas y el tamaño exacto en píxeles para cada tipo de dispositivo. Sube el tamaño de iPhone más grande y, si tu app soporta iPad, también los de iPad. Una captura de iPhone de 6,9 pulgadas mide 1320 por 2868 píxeles, por ejemplo, pero verifícalo con la lista actual.

## Paso 2: captura pantallas limpias

Usa una cuenta de prueba con datos realistas, la batería llena y una barra de estado limpia. Quita los banners de depuración y los textos de relleno. Captura desde el simulador con el dispositivo que pide la tienda o desde tu iPhone.

## Paso 3: monta el frame en Figma

Crea un frame con el tamaño exacto de exportación. Añade un color de fondo, un titular de pocas palabras arriba y coloca debajo la captura, si quieres dentro de un marco de dispositivo. Convierte el frame en un componente para que los cambios se apliquen a todas las capturas.

## Paso 4: escribe textos cortos

Cada captura debería responder a una pregunta: ¿qué me permite hacer esta pantalla? Usa resultados, como "Controla cada hábito con un toque", y no nombres de funciones. Haz el texto lo bastante grande para leerse en miniatura.

| Hueco | Contenido |
| --- | --- |
| 1 | El beneficio principal |
| 2 a 3 | Tus dos mejores funciones |
| 4 a 5 | Pruebas, como un resultado o una señal social que realmente tengas |
| Última | Una llamada a la acción o una función secundaria |

## Paso 5: exporta y sube

Selecciona los frames, configura la exportación en PNG a 1x y asegúrate de que las dimensiones coincidan exactamente. Arrástralos al hueco correspondiente en App Store Connect. El orden en que los subes es el orden en que se muestran.

## Errores comunes

- Tamaño en píxeles incorrecto, que App Store Connect rechaza.
- Pantallas con datos de prueba que parecen falsos.
- Texto demasiado pequeño para leerse en los resultados de búsqueda.
- Promesas en los textos que la app no cumple, que pueden provocar un rechazo.

## Seguridad y privacidad

No muestres nombres, emails ni mensajes de clientes reales en las capturas.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. Un agente puede ayudarte a escribir textos o a generar variantes, pero revisa cada afirmación contra lo que la app hace de verdad.

## Preguntas frecuentes

### ¿Necesito capturas para cada tamaño de dispositivo?
Normalmente basta con el tamaño más grande de cada tipo de dispositivo y App Store Connect lo escala, pero revisa los requisitos actuales.

### ¿Puedo añadir un vídeo?
Sí, un vídeo de vista previa de la app puede ir antes de las capturas. Grábalo con una herramienta de pantalla como [Subclip](subclip:inline-preview-video).

### ¿Puedo usar IA para diseñarlas?
Puedes usarla para ideas y textos, pero conserva las pantallas reales y verifica las afirmaciones.

## Próximos pasos

Sigue con [la guía completa de publicación](/blogs/publish-ios-app-app-store-step-by-step), prepara los tamaños de iPad con [la guía de iPad](/blogs/ipad-app-app-store-guide) y prueba tus builds con [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing).
