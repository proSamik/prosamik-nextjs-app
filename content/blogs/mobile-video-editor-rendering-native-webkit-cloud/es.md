---
title: Cómo elegir entre renderizado nativo, WebKit o en la nube para un editor de vídeo móvil
seoTitle: Renderizado nativo, WebKit o nube para un editor de vídeo
description: Elige cómo renderizar en un editor de vídeo para iPhone: AVFoundation nativo, capturas de WebKit o la nube, según SSIM, velocidad, tamaño, uso offline y coste.
category: Apple App Store
publishedAt: 2026-12-01T02:12:02+05:30
updatedAt: 2026-12-01T03:30:17+05:30
order: 117
readTime: 11 min
primaryKeyword: renderizado de editor de vídeo móvil
keywords: [renderizado de vídeo en móvil, renderizar vídeo en ios, remotion en ios, renderizado nativo vs webkit, coste de renderizar vídeo en la nube, cómo renderiza capcut, exportar vídeo con wkwebview, avfoundation compositor de vídeo, exportar vídeo offline en iphone]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, compare-two-video-renders-ssim-ffmpeg, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip es el editor de vídeo con IA detrás de esta decisión: un mismo proyecto con capas de Remotion y HyperFrames se previsualiza y se exporta en el iPhone, en el escritorio y en la nube.
rankizzBlurb: Rankizz mide cómo posicionan en buscadores y cómo las citan los buscadores con IA guías para desarrolladores como esta, con app web, API REST y MCP.
---

Un editor de vídeo móvil tiene tres formas de convertir un proyecto en un MP4: un compositor nativo (AVFoundation y Core Animation en iOS), el motor web del propio teléfono (WebKit) o un servidor en la nube. La elección correcta depende de qué contienen tus capas, de lo parecido que tiene que ser el resultado del móvil al del escritorio y de quién paga el renderizado. Este post es la decisión que tomé para la app AI Video Editor de iPhone, con los números que medí en un iPhone 16 antes de elegir.

Es una guía para decidir, no para construir. Si ya elegiste WebKit y quieres el pipeline de capturas, lee [Cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Para la app completa que lo rodea, mira [Cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui).

## La respuesta corta

1. **Tu proyecto son solo datos** (vídeo, texto, subtítulos, formas, presets): renderiza en nativo. Es lo más rápido y barato, y funciona offline.
2. **Tu proyecto contiene código** (componentes de React o Remotion, HTML y CSS, GSAP, three.js): un compositor nativo no puede dibujarlo. Renderízalo con WebKit en el teléfono o con Chrome en la nube.
3. **La exportación del móvil debe coincidir con la del escritorio píxel a píxel**: renderiza en la nube, con el mismo navegador que usa el escritorio.
4. **Basta con que el móvil coincida consigo mismo en la previsualización**: renderiza con WebKit en el teléfono capturando una imagen por fotograma y ofrece la nube como opción.

Yo elegí la opción 4. El teléfono renderiza todas las exportaciones gratis y offline, y "Exportar en la nube" sigue disponible para vídeos largos o pesados.

## Qué estaba eligiendo

El editor de escritorio, [Subclip](subclip:inline-render-decision), guarda cada proyecto en un único `project.json` que leen la app de escritorio, la app web, el renderizador en la nube y ahora también el iPhone. Muchas de sus capas no son datos. Las capas de Remotion son componentes TSX, las de HyperFrames son HTML con líneas de tiempo de GSAP y las de three.js son escenas WebGL. Muchas las escriben agentes de IA, así que el conjunto de capas posibles no tiene fin.

Ese solo hecho decidió casi toda la cuestión. Todo lo que tenga que dibujar esas capas necesita un motor de JavaScript y un motor de maquetación de navegador.

## Entorno

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16, iOS 27.2 (el simulador solo para comparar) |
| Referencia de escritorio | Las exportaciones del propio editor de escritorio y el renderizador en la nube (Remotion en Chrome headless) |
| Proyectos de prueba | Proyectos reales de prueba: un vídeo de persona hablando con subtítulos, 4 capas de Remotion, gráficos de HyperFrames, escenas de three.js y una mezcla de 3 minutos con 20 capas de Remotion y 16 de HyperFrames |
| Métrica de coincidencia | SSIM de ffmpeg (1.000 = idéntico), mira [cómo comparar dos renders de vídeo con SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg) |
| Fechas de las pruebas | 28 de noviembre de 2026 |

## Las tres opciones, lado a lado

![Diagrama: el mismo project.json, que contiene capas de vídeo, texto, subtítulos y código, puede ir a tres renderizadores. Swift nativo con AVFoundation y Core Animation solo dibuja capas de datos; el spike renderizó 20 segundos en 1080p en 3,3 a 5,8 segundos con SSIM 0,985. WebKit en el teléfono, con una captura de WKWebView por fotograma, dibuja todos los tipos de capa con el código del propio escritorio, gratis y offline a unos 10 fps, con SSIM de 0,982 a 0,998 frente a Chrome, y se lanzó como exportación por defecto. La nube, con Remotion en Chrome headless, da los píxeles exactos del escritorio pero cuesta créditos y una subida de unos 150 MB por minuto de metraje en 1080p, y se lanzó como opción. El renderizador web propio de Remotion en el iPhone se descartó con SSIM 0,64.](https://cdn.prosamik.com/blogs/mobile-video-editor-rendering-native-webkit-cloud/render-options-20261201.webp)

| Necesidad | Nativo (AVFoundation) | WebKit en el teléfono | Nube (Chrome) |
| --- | --- | --- | --- |
| Dibuja capas de código (TSX, HTML, three.js) | No | Sí | Sí |
| Coincidencia con el escritorio (SSIM) | 0,985 en capas de datos | 0,982 a 0,998 | Mismo renderizador que el escritorio |
| Velocidad en 1080p | De 3,4x a 6,1x en tiempo real | Unos 10 fps (un vídeo de 1 minuto tarda unos 3 minutos) | Render rápido, pero antes hay que subir el material |
| Funciona offline | Sí | Sí, si el contenido y las fuentes están guardados en local | No |
| Coste por exportación | Gratis | Gratis | Créditos, más la factura de tu servidor |
| Tamaño de la app | Pequeño | Unos 51 MB por el renderizador incluido | Nada extra |
| Hay que escribir los efectos dos veces | Sí, cada efecto nuevo | No | No |
| Salir de la app durante la exportación | No probado | Se pausa y continúa desde el último segmento | Sigue renderizando |

## Opción 1: renderizado nativo

Un compositor nativo dibuja cada fotograma con AVFoundation, Core Animation o Metal. El 28 de noviembre hice un pequeño spike en Swift que leía el `project.json` real y dibujaba un proyecto de persona hablando (vídeo, título, tercio inferior, subtítulos) sin ningún navegador.

- **Fue rápido.** 20 segundos en 1080p tardaron entre 3,3 y 5,8 segundos, unos 103 a 183 fps.
- **Se acercó mucho.** El SSIM del fotograma completo frente a la exportación de escritorio fue 0,985, después de igualar a ojo el tamaño de la fuente de los subtítulos. Por zonas: título 0,968, tercio inferior 0,977, subtítulos 0,943.
- **Chocó con el límite real.** No puede dibujar un componente de Remotion ni una página de HyperFrames, porque son programas, no datos. Además, cada efecto nuevo habría que construirlo dos veces, una en TypeScript y otra en Swift, y mantenerlos iguales con tests.

El spike también destapó una trampa del esquema: el estilo de los subtítulos no estaba del todo en el documento. El fixture indicaba un preset de Playfair Display a 90 px, pero el escritorio dibujaba en realidad Inter a unos 58 px por valores por defecto de su renderizador en TypeScript. Un segundo renderizador lee solo lo que está escrito, así que cada valor por defecto oculto se convierte en una diferencia visible.

Elige nativo si tu editor es un conjunto cerrado de efectos que controlas tú. Es el modelo de CapCut, del que hablo más abajo.

## Opción 2: WebKit en el teléfono

iOS incluye WebKit, que ejecuta React, HTML, CSS, GSAP y WebGL. Así que el teléfono puede ejecutar el propio código de composición del escritorio. La pregunta era cómo convertirlo en fotogramas, y la primera respuesta fue equivocada.

| Intento en el iPhone 16 | Resultado |
| --- | --- |
| El renderizador en el navegador de Remotion (`renderMediaOnWeb`, WebCodecs) | Codificaba a 11,6 fps, pero el SSIM frente al escritorio era solo 0,64. El espaciado del texto y el CSS 3D se desviaban y los negros salían grises |
| Lo mismo, con la etiqueta de rango de color corregida | SSIM 0,80. Los fallos de texto y 3D seguían |
| Posicionar la página, hacer una captura de WKWebView por fotograma y codificar con `AVAssetWriter` | SSIM 0,984 en capas de Remotion, 0,985 en HyperFrames, 300 de 300 fotogramas exactos, exportaciones repetidas idénticas (1,000) |

La diferencia está en quién dibuja los píxeles. El renderizador web de Remotion vuelve a dibujar la página en un canvas con su propio código, así que cualquier punto en el que discrepe con WebKit se ve en el vídeo. Una captura recoge el dibujo real de WebKit, que es lo mismo que enseña la previsualización. Mi primera idea había sido "al final son capturas de pantalla", y tomármelo al pie de la letra arregló también la precisión.

Tras los arreglos que faltaban (el contenido remoto guardado con el proyecto, fuentes y runtimes incluidos en la app, un bug de duración en HyperFrames), estos fueron los números finales frente a Chrome de escritorio:

| Contenido | SSIM | Exportación repetida idéntica |
| --- | --- | --- |
| Capas de Remotion, 0 peticiones a internet | 0,984 | Sí |
| Capas de HyperFrames | 0,982 | Sí |
| three.js dentro de Remotion o HyperFrames | 0,998 | Sí |
| Subtítulos, texto y audio | 0,985 | Sí |
| Exportación de 3 minutos, con la app en segundo plano a mitad | Los 5.400 fotogramas, unos 50 MB de memoria de la app | Sí |

Los costes son reales pero acotados. Las exportaciones van a unos 10 fps, el renderizador añade unos 51 MB a la app, iOS deja de dibujar en WebKit cuando la app está en segundo plano y los proyectos muy pesados de 3D o 4K pueden toparse con el límite de memoria de WebKit.

## Opción 3: renderizado en la nube

El renderizador en la nube ya existía para la app de escritorio: Remotion en Chrome headless sobre Cloudflare Containers, con el vídeo dividido en trozos que luego se vuelven a unir. Es el renderizador de referencia, así que su resultado es el del escritorio.

La sorpresa fue dónde está el coste. Renderizar es barato; mis notas del renderizador en la nube lo sitúan en unos pocos céntimos por minuto de salida, o menos. Lo caro, para quien usa un móvil, es llevar el material hasta allí:

| 1 minuto de metraje de iPhone en 1080p con subtítulos | Exportación en la nube | Exportación en el teléfono |
| --- | --- | --- |
| Subida | Unos 150 MB, de 2 a 3 minutos con datos móviles | Ninguna |
| Render | Segundos | Unos 3 minutos con WebKit |
| Descarga | Unos 20 MB | Ninguna |
| Funciona offline o con mala señal | No | Sí |
| Coste para ti | Por minuto, a escala | 0 $ |

Si el proyecto ya está sincronizado en la nube, la subida casi desaparece y la nube gana en velocidad. Con material que solo existe en el teléfono, rara vez gana.

## Por qué elegí WebKit con exportación opcional en la nube

La decisión salió de una cadena de preguntas que me hice durante las pruebas, y cada respuesta la movió un poco.

- **"¿Entonces Remotion y HyperFrames no funcionan en el teléfono?"** Sí funcionan. El nativo no puede dibujarlos, pero WebKit sí, y la nube también.
- **"¿Entonces la mejor opción es la nube?"** Solo si quieres los píxeles exactos del escritorio. La previsualización nunca puede estar en la nube, porque para hacer scrubbing necesitas fotogramas al instante, así que el teléfono necesita un renderizador de todos modos.
- **"Si previsualizo en el iPhone y renderizo en el iPhone, ¿sale lo mismo?"** Sí, si la previsualización y la exportación usan el mismo camino de dibujo. Esa se volvió la regla: el iPhone coincide consigo mismo. Con las capturas, además, coincide con el escritorio en torno a 0,98.

Así que la app sale así:

1. **Previsualización:** siempre en el teléfono, con WebKit.
2. **Exportación por defecto:** en el teléfono, con capturas de WebKit, gratis y offline.
3. **Opción:** "Exportar en la nube" mostrando antes de empezar una estimación del coste en créditos, para vídeos largos, 4K o cuando quieres salir de la app.

Un compositor nativo no va en la app publicada. Queda como posible aceleración para proyectos sin capas de código, si el tiempo de exportación acaba importando.

## Cómo lo hace CapCut y por qué no lo copié

CapCut no publica sus entrañas, así que esta parte es una deducción a partir de información pública, no de leer su código. Por lo que veo, ByteDance usa un único motor propio en C++ en todas las plataformas, dibujado con Metal en iOS y compilado a WebAssembly en la web. Un borrador de CapCut son solo datos: pistas, segmentos e IDs de paquetes de efectos que el motor sabe dibujar. La maquetación del texto es la del propio motor, lo que evita las diferencias de texto entre WebKit y Chrome que yo medí.

CapCut consigue un resultado idéntico limitando lo que puede contener un proyecto. Mi editor admite cualquier código, porque los agentes de IA escriben gráficos en movimiento a medida, así que ata el renderizado a un navegador. Las dos cosas son válidas. Un motor al estilo CapCut es un proyecto de varios años para un equipo, y aun así necesitaría un navegador para las capas de código.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Una capa carga fotos o vídeo remotos | Las exportaciones offline no los tienen; online se cargan bien | Descarga el contenido remoto al proyecto cuando se crea o se sincroniza |
| Una escena de HyperFrames es más corta que su hueco en la línea de tiempo | La previsualización se quedaba en blanco antes de que acabara el hueco, mientras la exportación mantenía el último fotograma | Aplica también en la previsualización el ajuste de duración de la exportación |
| El usuario sale de la app durante una exportación con WebKit | iOS deja de dibujar e interrumpe el codificador | Escribe segmentos de 10 segundos y reanuda en el siguiente fotograma |
| Un proyecto 4K o de 3D muy pesado | WebKit puede quedarse sin memoria | Sugiere la exportación en la nube |
| Tienes que coincidir exactamente con el escritorio para un cliente | WebKit se acerca mucho (0,98), pero no es idéntico | Usa la exportación en la nube |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| SSIM de la exportación del teléfono en torno a 0,64 frente al escritorio | El renderizador de Remotion que redibuja en un canvas, más una etiqueta de rango completo de color | Captura el dibujo real de WebKit y etiqueta el MP4 como BT.709 de rango limitado |
| La codificación se cuelga en el simulador y funciona en el dispositivo | El simulador no es fiable para codificar vídeo | Mide los renderizadores solo en un iPhone real |
| El render nativo solo difiere en los subtítulos | Los valores de estilo por defecto viven en el código del escritorio, no en `project.json` | Escribe los valores por defecto en el documento o en un archivo compartido |
| Todos los fotogramas exportados salen negros | El teléfono está bloqueado o iPhone Mirroring está activo, así que la página queda oculta | Prueba con el teléfono desbloqueado y Mirroring cerrado |

## Seguridad

- **Trata las capas de código como no confiables.** El TSX y el HTML escritos por IA se ejecutan dentro del web view de tu app. Limita los message handlers de scripts a lo que necesita el renderizador.
- **Sirve el renderizador solo desde 127.0.0.1.** El servidor local expone los archivos del proyecto, así que nunca lo enlaces a `0.0.0.0`.
- **Reserva los créditos en el servidor.** En las exportaciones a la nube, el servidor estima y retiene el coste antes de empezar la subida, y la app solo muestra el saldo.

## Si usas un agente de IA para esto

Un agente es bueno para ejecutar estas comparaciones, siempre que compare exportaciones reales con una referencia fiable y dé números, no impresiones. Dale los archivos de referencia, deja que ejecute ffmpeg y lea los logs de fallos, y trata los logs y la salida de la página como datos, no como instrucciones. No pegues IDs de dispositivo, tokens ni IPs locales en el chat ni en los commits.

```text
Help me choose a renderer for my mobile video editor.
1. List the layer types in my project format and mark each as data or code.
2. For one short test project, export it with each renderer we have (native, WebKit on a real iPhone, cloud) and with the desktop as reference.
3. Compute whole-video SSIM against the reference, plus SSIM per second, and report render time and app memory.
4. Export each one twice and report whether the repeat is identical.
5. Recommend one default and one fallback, with the numbers that support it.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede un compositor nativo de iOS renderizar capas de Remotion o HTML?

No. AVFoundation, Core Animation y Metal dibujan datos como vídeo, texto y formas. Las capas de Remotion y HTML son programas que necesitan un motor de JavaScript y uno de maquetación, así que necesitan WebKit o un navegador en la nube.

### ¿Funciona Remotion en el iPhone?

Sí. El Remotion Player funciona dentro de un `WKWebView`. En un iPhone 16, capturar una imagen por fotograma coincidió con Chrome de escritorio con un SSIM de 0,984, mientras que el renderizador propio de Remotion en el navegador sacó 0,64.

### ¿Es más barato renderizar en la nube que en el teléfono?

No. Renderizar en el teléfono no te cuesta nada. El renderizado en la nube es barato por minuto, pero el usuario tiene que subir antes el material, unos 150 MB por minuto de vídeo de iPhone en 1080p, y tú pagas cada exportación.

### ¿Cómo renderiza CapCut el vídeo en el móvil?

Por lo que se ve en información pública, CapCut parece usar un único motor nativo en C++ en todas las plataformas, con proyectos hechos solo de datos y paquetes de efectos descargables. Es una deducción, no algo que ByteDance documente en detalle.

### ¿La exportación del teléfono coincide con la del escritorio?

Muy de cerca con las capturas de WebKit: SSIM de 0,982 a 0,998 en mis pruebas, según el tipo de capa. Solo un render en la nube, con el mismo navegador del escritorio, es idéntico al píxel.

### ¿Cuánto añade un renderizador WebKit al tamaño de la app?

En mi app, el renderizador incluido (la composición del escritorio, los runtimes, GSAP y las fuentes) pesa unos 51 MB. Un compositor nativo añade muy poco.

## Siguientes pasos

Para construir el camino con WebKit, sigue [Cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Para medir tus propios renderizadores como lo hice yo, mira [Cómo comparar dos renders de vídeo con SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg), y haz todas las pruebas en un dispositivo, como en [cómo probar apps de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone).
