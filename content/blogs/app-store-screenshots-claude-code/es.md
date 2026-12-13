---
title: Cómo hice las capturas, la cabecera y el vídeo de búsqueda del App Store con Claude Code
seoTitle: Capturas, cabecera y vídeo del App Store con Claude Code
description: Cómo Claude Code creó 12 capturas, una cabecera y un vídeo de resultados de búsqueda del App Store en Figma y HyperFrames, y los subió por la web o por API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, generador de capturas app store, capturas app store con ia, capturas app store claude code, imagen de cabecera app store, vídeo de resultados de búsqueda app store, tamaños de capturas app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS y herramientas MCP, así que un agente puede generar las manos, los retratos y los avatares parlantes que piden las capturas y los previews del App Store.
rankizzBlurb: Rankizz sigue tus posiciones por palabra clave en el App Store y cómo posicionan tus guías y si las citan los buscadores con IA, ideal tras publicar una ficha nueva.
---

Le di a Claude Code un solo encargo: hacer la ficha completa del App Store para la versión 2.0 de mi app de iOS, Viral Captions de [Subclip](subclip:inline-viral-captions). Eso eran 6 capturas de iPhone, 6 de iPad, la nueva imagen de cabecera de la página de producto y un vídeo de resultados de búsqueda de 5 segundos, todo subido al borrador de la 2.0. Lo hizo todo desde una sola sesión de terminal, manejando Figma con un servidor MCP, pantallas reales de la app, imágenes con IA y un avatar parlante, ImageMagick, HyperFrames y la API de App Store Connect.

Este post es la ejecución entera, en orden, con las partes que fallaron. Es para desarrolladores indie que quieren un "generador de capturas para el App Store" que use su app real en vez de una plantilla, y que no tienen problema en dejar que un agente haga los clics. Necesitas un Mac, Figma, Claude Code (u otro agente con soporte para MCP) y una cuenta de App Store Connect.

![Las seis capturas finales de iPhone de Viral Captions 2.0 para el App Store, una al lado de otra sobre un degradado de blanco a lavanda. 1: logo de Subclip, "Add viral captions in one tap" con "in one tap" en caligrafía azul marino, y una mano sujetando un iPhone que muestra a un hombre con el subtítulo "Dynamic Captions". 2: "12 caption styles that keep them watching" con la cuadrícula de Styles y la tarjeta Spotlight saliendo de la pantalla. 3: "Every word perfectly timed" con el editor, una mujer con un jersey mostaza y la línea de tiempo de subtítulos saliendo de la pantalla. 4: "Captions in 99 languages" con las etiquetas de idiomas saliendo de la pantalla. 5: "Export in 1080p ready for every feed" con la tarjeta de ajustes de exportación (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) saliendo de la pantalla. 6: "Make it yours fonts and colors" con las filas de colores saliendo de la pantalla.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagrama: el pipeline en ocho pasos. 1 Referencia, tableros de la competencia, da el estilo a 2 Diseño en Figma con Talk to Figma MCP, que da las capas a 3 Pantallas reales de la app, que rellenan la capa Screen para 4 Limpieza, 9:41 y sin precios. Los recortes que salen de la pantalla llevan a 5 Avatar y manos con IA, cuyas portadas llevan a 6 Imagen de cabecera de 3840x1646, la misma marca a 7 Vídeo de búsqueda de 1920x1280 y 5 s, y los archivos PNG y MP4 a 8 Subida, por la web o por API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Respuesta rápida

1. Junta entre 5 y 10 sets de capturas de la competencia en un archivo de Figma y elige un estilo a seguir.
2. Conecta Claude Code a Figma con el servidor MCP Talk to Figma y haz que construya cada captura en capas separadas: fondo, pantalla, marco del dispositivo, tarjeta que sale de la pantalla y titular.
3. Saca pantallas reales de la app en un dispositivo real. Para esto te recomiendo el servidor MCP de [Mirror Howl](/projects/mirror-howl): el agente abre la app, navega y hace las capturas él solo. Con argumentos de lanzamiento solo para debug que abren una pantalla directamente, va rapidísimo.
4. Limpia cada captura: barra de estado a las 9:41, y nada de precios, planes ni créditos.
5. Genera las personas y las manos con IA sobre una pantalla verde pura, y luego quita el verde para que tu pantalla real quede dentro.
6. Crea la imagen de cabecera de 3840x1646 y el vídeo de resultados de búsqueda de 1920x1280 (HyperFrames, 5 s, bucle sin cortes).
7. Súbelo en App Store Connect arrastrando los archivos, o con la API de App Store Connect: sets de capturas para las capturas, y la App Asset Library para la cabecera y el vídeo de búsqueda.

## El montaje

| Herramienta | Qué hizo en esta ejecución |
|---|---|
| Claude Code | El agente. Manejó todo lo de abajo desde una sola sesión de terminal |
| Talk to Figma MCP | Plugin de Figma de código abierto más un servidor MCP por WebSocket. Creó y editó cada captura en Figma |
| Mirror Howl MCP | Mi app para Mac y servidor MCP para pantallas reales de iPhone, iPad y Android: abrir, tocar, deslizar, capturar. La forma recomendada de sacar pantallas reales |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` para las imágenes de manos y tablet, un retrato de creadora y el vídeo del avatar parlante |
| HyperFrames | HTML más GSAP renderizado a MP4, para el vídeo de resultados de búsqueda |
| ImageMagick | Limpieza de la barra de estado, recortes, croma de la pantalla verde, aplanado a PNG sin alfa |
| Clave de la API de App Store Connect | Una clave `.p8`, guardada en `~/.appstoreconnect/` fuera del repo, firmada en JWT de corta duración por un pequeño script de Node |

![Diagrama: un agente, tres servidores MCP y unas cuantas CLI. Claude Code en una sola sesión de terminal en el centro. Llega a Talk to Figma MCP (marcos, texto, rellenos de imagen, clonar, exportar) para el diseño; a Mirror Howl MCP (launch_app, tap_element, swipe, screenshot) para las pantallas reales; a Subclip MCP (generate_ai_media para imágenes y el avatar parlante) para los medios con IA; y a herramientas de shell (ImageMagick, HyperFrames, API de App Store Connect) para editar, renderizar y subir.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## Paso 1: elige un estilo de referencia

Empieza copiando un estilo que ya funcione, no inventando uno. Reuní tableros de capturas del App Store de la competencia en una página de Figma llamada Overview, con secciones claras y oscuras, y elegí el estilo de Captions AI: un degradado de blanco a lavanda, un titular corto arriba, el móvil centrado y una tarjeta que sale de la pantalla.

Luego apunté las reglas para que el agente las siguiera en cada captura:

- El degradado va detrás del móvil, nunca delante.
- Titular en Inter Regular, en dos líneas: la línea 1 a unos 135-139 px y la línea 2 a unos 110 px, en una captura de 1290 px de ancho.
- Un eslogan en cursiva, solo en la portada.
- Una pantalla real de la app en cada captura.
- Una sola mano, solo en la portada de iPhone; dos manos, solo en la portada de iPad.

Escribir reglas así es el control de calidad más barato que vas a tener. Cada corrección posterior ("el texto es demasiado grande", "¿por qué está el degradado encima del móvil?") se convierte en una línea de las reglas en vez de en un chat eterno.

## Paso 2: diseña en Figma con el MCP Talk to Figma

El MCP Talk to Figma deja que Claude Code cree y edite capas reales de Figma: marcos, rectángulos, texto, rellenos de imagen desde un archivo local, clones, jerarquía, movimientos, cambios de tamaño, rellenos, bordes, radio de esquina, renombrados, borrados y exportaciones. Claude se unió al canal del plugin, leyó el documento y construyó 6 capturas de iPhone a 1290x2796 y 6 de iPad a 2732x2048 (en horizontal) en una página llamada My Apps. La configuración la expliqué en [diseñar mockups de apps en Figma con un agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp), y cómo usarlo sin escritorio en [ejecutar el servidor MCP de Figma en un VPS Linux sin pantalla](/blogs/figma-mcp-server-linux-vps-headless).

![La página My Apps de Figma tal como la dejó Claude Code: las seis capturas de iPhone en fila arriba, la imagen de cabecera y un fotograma antiguo del diseño de resultados de búsqueda en el centro, y las seis capturas de iPad en dos filas debajo, cada una con su titular y un dispositivo que muestra una pantalla real de Viral Captions.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

### Que cada elemento siga siendo una capa editable

La regla más útil fue que en Figma no se aplana nada. Cada captura es un marco con capas separadas y con nombre:

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

Así, "sube el texto 40 px" o "cambia la pantalla por la captura nueva" es una sola llamada a una herramienta, y yo todavía puedo arreglar cosas a mano después.

Estas fueron las capturas:

| Captura | Titular | Qué sale de la pantalla |
|---|---|---|
| 01 Portada | Add viral captions / in one tap | Logo, wordmark de colores, una mano sujetando el móvil con "Dynamic Captions" |
| 02 | 12 caption styles / that keep them watching | La tarjeta del estilo seleccionado, con su etiqueta de nombre |
| 03 | Every word / perfectly timed | La pista de subtítulos del editor |
| 04 | Captions in / 99 languages | Las etiquetas de idiomas |
| 05 | Export in 1080p / ready for every feed | La tarjeta de ajustes de exportación |
| 06 | Make it yours / fonts and colors | Las filas de colores |

### El patrón de la tarjeta que sale de la pantalla

Una tarjeta que sale de la pantalla es un recorte de la captura real, ampliado y colocado sobre el mismo sitio, para que la vista vaya a una sola función por captura. La receta que funcionó:

- Recorta la zona de la captura limpia (ImageMagick `-crop`).
- Amplíala entre 1.15 y 1.6 veces y céntrala sobre el mismo punto de la pantalla.
- Borde blanco de 5 px al 90 % de opacidad y radio de esquina de 26 a 34.
- Debajo, una capa aparte con un PNG de sombra desenfocada, no un efecto de Figma.

### Los límites con los que chocamos

El MCP es potente, pero tiene sus bordes. Conocerlos de antemano te ahorra muchos reintentos:

- **No hay herramienta de rotación.** Todo lo inclinado hay que rotarlo antes de importarlo.
- **`create_text` solo usa Inter.** Los pesos funcionan, otras fuentes no.
- **Los rellenos de imagen tienen un tope de 4096 px.** Reduce antes las imágenes más grandes.
- **Las coordenadas de `move_node` y `set_parent` son relativas al padre**, no a la página.
- **`clone_node` deja el clon en el padre del original**, que dentro de un grupo de plantilla significa que desaparece dentro del grupo. Saca cada clon con `set_parent` en el momento.
- **`create_text` sin `parentId` acaba en la página que esté abierta.**
- **No hay color de texto por rangos.** El wordmark de dos colores ("Sub" en azul marino #153591, "clip" en turquesa #26C9D5) son dos capas de texto en un grupo.

## Paso 3: saca pantallas reales de la app

Las pantallas reales son lo que hace creíbles las capturas, y lo que la mayoría de generadores se salta. Cada captura de aquí muestra la app real con un proyecto real dentro. La forma más rápida de conseguir esas pantallas es hacer que la app abra justo la pantalla que quieres y dejar que el agente la capture en un dispositivo real.

![Diagrama: pantallas reales, abrir, capturar, limpiar, colocar. Una build de debug con argumentos de lanzamiento abre una pantalla con datos reales de un proyecto demo en la app (subtítulos transcritos en el dispositivo). Mirror Howl MCP abre la app, navega y hace la captura del panel exacto. ImageMagick convierte el PNG en bruto en uno limpio con la barra de estado a las 9:41 y sin precios. El PNG limpio va a la capa Screen de Figma de cada captura, y la zona recortada se convierte en la tarjeta que sale de la pantalla, ampliada entre 1.15 y 1.6 veces con un borde y una capa de sombra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### Añade argumentos de lanzamiento de debug que abran una pantalla

Los argumentos de lanzamiento convierten "tocar cinco pantallas y cruzar los dedos" en un solo lanzamiento. Mi build de debug lee estos:

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

En iOS, los argumentos de lanzamiento `-key value` acaban en `UserDefaults`, así que la app solo necesita unas pocas líneas que los lean en las builds de debug. Aquí tienes un esbozo de la idea, no mi código exacto:

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` fue importante: el iPad estaba en modo oscuro y las capturas son claras.

### Usa un proyecto demo, no tus datos reales

Las pantallas necesitan contenido que parezca real y que no tenga nada privado. Generé un vídeo corto de un avatar parlante (Paso 5), lo empaqueté en el formato de proyecto de la app con un script pequeño, lo copié al contenedor de la app y lo abrí con el hook de debug. Después la app lo transcribió en el dispositivo, así que los subtítulos, la línea de tiempo y las etiquetas de palabras son salida real de la app. El proyecto se llama "My caption secret", y se ve en las capturas del editor.

En una build de iPad recién instalada, la app me pidió iniciar sesión antes de transcribir. Iniciar sesión es cosa de una persona, así que en vez de teclear credenciales, el agente copió desde el iPhone el proyecto ya transcrito.

### Captura con el servidor MCP de Mirror Howl

Para hacer las capturas en sí, te recomiendo [Mirror Howl](https://github.com/proSamik/mirror-howl), mi app de código abierto para Mac que comparte y controla un iPhone, iPad o Android real y lo expone a los agentes por MCP. Con él conectado, el agente puede hacer todo el ciclo de captura él solo:

1. `list_devices` para elegir el iPhone o el iPad.
2. `launch_app` para abrir tu app. Los argumentos de lanzamiento solo se aplican al lanzamiento que los pasa (por ejemplo, desde el scheme de Xcode), así que arranca así la build de debug cuando necesites un panel concreto y luego deja que el agente siga.
3. `get_ui_tree` y `tap_element` para llegar a una pantalla por su texto visible, o `tap` y `swipe` por posición.
4. `screenshot` para guardar el fotograma, y otra vez `screenshot` después de cada acción para comprobar que la pantalla cambió.

Un prompt como este funciona:

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

La guía completa, con tiempos por llamada, está en [Cómo dejar que un agente de IA pruebe tu app en un iPhone y un Android reales](/blogs/ai-agent-test-app-real-iphone-android). Las mismas herramientas que prueban la app también recogen las pantallas de tu ficha.

## Paso 4: limpia cada captura

Cada captura en bruto necesita dos arreglos antes de acercarse a una diapositiva: una barra de estado limpia y nada de precios. Las fichas de Apple no deberían mostrar precios ni planes en las capturas, y la hora real, la señal y la pastilla de compartir pantalla quedan feas.

Las reglas que usé:

- Cambia la barra de estado real (hora real, 5G, la pastilla de compartir pantalla) por **9:41**, señal completa y batería llena.
- Quita todo lo que hable de precio o plan: "Included with your pass", "Sign in, then get a pass to export", una fila "Credits" y un pie de "no credits".
- Cambia el texto solo por algo que sea verdad. La fila Credits pasó a ser "Format MP4", porque la app de verdad exporta en MP4.
- Iguala el tamaño y el color de la fuente de la propia app. Mide el texto viejo con `magick ... -trim -format '%wx%h%O'`, píntalo encima con el color de fondo muestreado y dibuja el texto nuevo en SF Pro.

![Antes y después de la captura del editor de iPhone. A la izquierda, en bruto: la barra de estado muestra 21:13, una pastilla negra de compartir pantalla con un icono verde, barras de señal, 5G y 100 de batería. A la derecha, limpia: 9:41, barras de señal y una batería. Las dos muestran el editor de "My caption secret" con la mujer del jersey mostaza, el subtítulo "little secret. I add", la línea de tiempo con las etiquetas de palabras "Okay, here'...", "little secre..." y la barra de herramientas Edit text, Style, Font, Words, Position, Colors.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![Antes y después de la pantalla de exportación. A la izquierda, en bruto: "Included with your pass" bajo el título, una fila Credits que dice "None on this iPhone" y el pie "Renders on this iPhone, no credits. Keep the app open until it's done." A la derecha, limpia: sin la línea del pase, la fila dice "Format MP4" y el pie dice "Renders on this iPhone. Keep the app open until it's done." Las dos muestran Size 1080x1920, Frame rate 30 fps, Save to Photos activado y un botón Export video.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

Este es un fragmento recortado del script de limpieza. La barra de estado se dibuja una vez como una lista de operaciones de ImageMagick y se reutiliza en cada pantalla:

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

Las cajas de píxeles son de mis pantallas; mide las tuyas. Guarda la salida como PNG RGB sin alfa (`-alpha off -type TrueColor`), que es lo que quiere App Store Connect.

Las capturas también destapan bugs reales. La pantalla de exportación del iPad decía "On this iPhone", y la barra de herramientas del editor en iPad cortaba su primer elemento. Eso se arregla en la app, no en la imagen.

## Paso 5: avatar y manos con IA

Las personas de las capturas están generadas con IA, y las pantallas que sujetan son reales. Las generé con la herramienta MCP `generate_ai_media` de [Subclip](subclip:inline-ai-avatar), que le da a un agente modelos de imagen y de avatar parlante en una sola llamada, y fui viendo los costes sobre la marcha.

### El avatar parlante para el proyecto demo

Primero un retrato de creadora y luego un avatar parlante a partir de él. El vídeo del avatar es el proyecto demo dentro de la app, así que todas las pantallas de editor, idiomas y colores muestran a la misma persona.

![El retrato de creadora generado con IA que se usó para el avatar parlante: una mujer sonriente con el pelo oscuro y rizado y un jersey de punto mostaza, gesticulando con la mano derecha, en un estudio casero luminoso con plantas y una estantería detrás.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

El avatar llegó como un vídeo de 12 segundos a 1088x1920 y costó 35.65 créditos. La estimación que salió primero era más alta, unos 64 créditos, porque suponía una voz de 19 segundos; el cobro siguió la voz real de 11 segundos. Mira la estimación antes y el cargo después.

### Manos sobre pantalla verde

La IA es buena con las manos y mala con la interfaz de tu app, así que le pedí manos sujetando un dispositivo con una **pantalla verde pura**, y después metí mi pantalla real:

- **Portada de iPhone:** `nano-banana-2.1`, 2:3, 1K, 2.36 créditos. El prompt pedía el móvil perfectamente vertical, de cara a la cámara, una pantalla #00FF00 pura, los dedos rodeando el borde izquierdo y el pulgar a la derecha, sobre un fondo blanco puro.
- **Portada de iPad:** `nano-banana-2.1`, 4:3, 2K, 3.53 créditos. Dos manos sujetando una tablet en horizontal, con pantalla verde.

![Diagrama: manos con IA sobre pantalla verde, dos formas de quitar el croma. Subclip MCP con nano-banana-2.1 genera una mano y una pantalla verde pura. Para el móvil: el recorte es todo lo que no es blanco y no está dentro del móvil, luego la máscara se escala para que las pantallas coincidan, con nuestro marco de iPhone encima más una Dynamic Island. Para la tablet: el verdor es G menos el máximo de R y B, transparente por encima de 0.22, borde suave de 0.08 a 0.22, y luego el alfa se usa para quitar el reflejo verde de los pulgares, conservar el bisel generado y poner la pantalla real debajo.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

Cada portada necesitó un croma distinto:

**iPhone: quédate con la mano y quita el móvil.** El recorte es todo lo que no es fondo blanco y no está dentro del móvil generado. Se escala para que la pantalla del móvil generado coincida con mi marco de iPhone real, y mi marco va encima, lo que tapa el móvil generado (no tenía notch). Una capa negra de Dynamic Island va sobre la pantalla.

![Tres pasos de la portada de iPhone. Izquierda: la mano generada sujetando un móvil con una pantalla verde brillante sobre fondo blanco. Centro: el recorte, la mano y el contorno del móvil sobre un fondo azul claro con la zona de la pantalla vacía. Derecha: la portada final con el logo de Subclip, "Add viral captions in one tap" y la mano sujetando un iPhone que muestra a un hombre con el subtítulo "Dynamic Captions" y la barra de estado a las 9:41.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad: quita el verde y conserva el bisel.** Aquí el bisel de la tablet generada se quedaba, así que había que quitar bien el verde. El verdor es `G - max(R, B)`: totalmente transparente por encima de 0.22 y un borde suave de 0.08 a 0.22. Luego, quitar el reflejo: devolver el verde de los pulgares a su sitio para que no brillen. La pantalla real va debajo, y los pulgares quedan delante del bisel. La lógica en un solo comando de ImageMagick:

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![Dos pasos de la portada de iPad. Izquierda: las dos manos generadas sujetando una tablet en horizontal con una pantalla verde brillante sobre blanco. Derecha: la portada final de iPad con el logo de Subclip, "Add viral captions in one tap" y las mismas manos sujetando un iPad que muestra el editor de Viral Captions con la mujer del jersey mostaza, el subtítulo "word lands right" y la línea de tiempo, con los pulgares sobre el bisel.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

Una pega: la proporción de la captura de iPad (1.4515) no coincidía con la de la pantalla de la tablet generada (1.427). Al recortar se perdían unos 24 px por cada lado, así que en su lugar rellené arriba y abajo con el color de fondo de la app.

![Las seis capturas finales de iPad para el App Store en dos filas de tres sobre un degradado de blanco a lavanda: la portada con dos manos sujetando el iPad y "Add viral captions in one tap"; "12 caption styles that keep them watching" con tres tarjetas de estilo grandes; "Every word perfectly timed" con la línea de tiempo del editor saliendo de la pantalla; "Captions in 99 languages" con las etiquetas de idiomas; "Export in 1080p ready for every feed" con los ajustes de exportación; y "Make it yours fonts and colors" con las filas de colores.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

Los medios con IA de toda la ficha costaron unos 45 créditos de Subclip: 2.36 + 3.53 + 3.53 en imágenes y 35.65 en el avatar.

## Paso 6: la imagen de cabecera de la página de producto

La cabecera es la imagen ancha de arriba de la página de producto en iOS 27. La mía es de 3840x1646, un PNG sin alfa (solo PNG para una app universal), con el contenido importante dentro de la zona segura que describe App Store Connect: 1646x661 en x 1097, y 493. Lo que quede fuera puede recortarse en algunos dispositivos, así que mantén el texto y el logo en el centro.

Qué lleva:

- El logo de Subclip y el wordmark de dos colores.
- El titular "Add viral captions in one tap".
- Una fila de 7 tarjetas reales de estilos de subtítulos, la del centro de 560 px de ancho.
- Un emoji 3D de una mano señalando (Fluent Emoji de Microsoft, licencia MIT) que toca la palabra "tap", con dos ondas alrededor.

![La imagen de cabecera de 3840x1646, reducida: el logo y el wordmark de Subclip centrados arriba, "Add viral captions in one tap" debajo, una mano amarilla en 3D que toca la palabra "tap" con dos ondas, y una fila de siete tarjetas de estilos de subtítulos con creadores y subtítulos como "building with Subclip", "If your videos", "feel boring", "Dynamic Captions" en la tarjeta central más grande, "moments people REMEMBER", "right captions can" y "that already look good feel native".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## Paso 7: el vídeo de resultados de búsqueda

El asset de resultados de búsqueda es un vídeo corto 3:2 que se reproduce, sin sonido, en la búsqueda del App Store. Los límites: mínimo 1920x1280, máximo 3840x2560, de 5 a 30 segundos, a 30 o 60 fps, con una zona segura de 2168x1030 en x 836, y 765 al tamaño máximo. El mío es de 1920x1280, a 30 fps, de 5.0 segundos exactos y sin pista de audio.

Muestra el logo y el titular arriba y un muro de 7 columnas de tarjetas reales de estilos de subtítulos que se desplazan en vertical, una columna hacia arriba y la siguiente hacia abajo. El muro aparece con un fundido bajo el texto gracias a una máscara CSS. Llegar ahí costó tres rondas: una tarjeta protagonista a la derecha, luego un carrusel horizontal y luego el desplazamiento vertical; después, "sube el texto" y "usa el wordmark de colores".

![Tres fotogramas del vídeo de resultados de búsqueda a 0 s, 1.25 s y 2.5 s: el logo de Subclip y "Add viral captions in one tap" se quedan fijos arriba mientras las siete columnas de tarjetas de estilos de subtítulos de debajo se han movido, una columna hacia arriba y la siguiente hacia abajo.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![Un fotograma completo del vídeo de resultados de búsqueda de 1920x1280: el logo de Subclip y el wordmark de colores, "Add viral captions in one tap" en letras negras grandes, y debajo un muro de siete columnas de tarjetas redondeadas de creadores con subtítulos como "moments people REMEMBER", "Dynamic Captions", "building with Subclip", "right captions can", "normal talking video", "Ive been thinking" y "should", que aparecen con un fundido bajo el titular.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### Por qué el bucle no tiene corte

El bucle no tiene corte porque cada columna avanza exactamente una repetición de su contenido en exactamente la duración del vídeo. Cada columna repite una pareja de estilos. Una tarjeta más su hueco son 440 px, así que una pareja son 880 px. En 5 s, con un movimiento lineal, cada columna avanza 880 px, así que el fotograma de 5.0 s muestra las mismas tarjetas en los mismos sitios que el fotograma 0. Cuando el App Store lo repite, no hay salto.

![Diagrama: por qué el vídeo de búsqueda de 5 s hace un bucle sin cortes. En t = 0 s una columna está en y = 0. En t = 2.5 s ha avanzado 440 px, una tarjeta, de forma lineal. En t = 5.0 s ha avanzado 880 px, un set de 2 tarjetas. Así que el fotograma de 5.0 s es idéntico al de 0 s, y el bucle vuelve a empezar en 0 s. Siete columnas, cada una repite 2 estilos de subtítulos; paso de tarjeta 440 px, set 880 px; las columnas pares suben, las impares bajan, ease "none", duración 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Esta es la parte de la composición de HyperFrames que lo hace:

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

Dos detalles hacen que funcione: `ease: "none"` (cualquier easing frenaría las tarjetas en los extremos y dejaría ver el corte), y siete tarjetas por columna para que la columna siempre sea más alta que la zona visible, incluso después de avanzar un set completo. Las columnas que bajan empiezan un set más arriba (`- SET`) por la misma razón.

Comprueba, mira fotogramas y renderiza:

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

La comprobación marcó el "clip" turquesa del wordmark por contraste (unos 2:1 sobre blanco). Lo dejé a propósito porque es el color de la marca y la palabra es grande. Ese tipo de aviso decídelo tú; no dejes que el agente "arregle" tu marca en silencio.

## Paso 8: súbelo por la web o por API

Puedes subir todo esto arrastrando los archivos a App Store Connect, o con la API de App Store Connect. Yo usé la API para que lo hiciera el agente, pero aquí tienes las dos formas. Los scripts completos, con cada petición, están en [la guía de la API de App Store Connect para capturas, cabecera y assets de búsqueda](/blogs/app-store-connect-api-screenshots-header-search-assets).

![Diagrama: dos formas de subir. Archivos finales: 6 más 6 capturas PNG, un PNG de cabecera y un MP4 de búsqueda. A mano, por la web: Previews and Screenshots, arrastrar por tamaño de pantalla, luego la cabecera y los resultados de búsqueda en la sección de assets creativos, guardar; queda asociado a la versión. Por script, con la API y un JWT firmado con ES256: set de capturas, reservar, PUT de las partes, PATCH uploaded, luego un asset de la Asset Library y un placement en la localización, que vuelve en ACTIVE. Las dos acaban en el borrador de la versión 2.0 y se revisan con la versión.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Capturas desde la web

1. En App Store Connect, abre Apps, luego tu app y luego la versión que aparece en iOS App (Prepare for Submission).
2. En Previews and Screenshots, elige la pestaña del tamaño de pantalla: iPhone 6.9" e iPad 13".
3. Arrastra tus archivos PNG o JPEG. Arrástralos para reordenarlos; el orden es el que se verá en la tienda.
4. Para reemplazar un set, usa antes Delete All en ese tamaño.

### Capturas con la API

El flujo de la API para cada captura es: buscar o crear el set de capturas para el tipo de pantalla, reservar una captura con su nombre de archivo y su tamaño, subir los bytes a las URLs que devuelve Apple y marcarla como subida con un checksum MD5. Un fragmento recortado:

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

También borré del borrador de la 2.0 el set antiguo de 6.5" (4 capturas de la versión 1.x), para que Apple reduzca el nuevo set de 6.9" a todos los iPhone, y reemplacé las 4 capturas viejas de iPad. Las 12 volvieron en `COMPLETE`.

### Cabecera y vídeo de resultados de búsqueda desde la web

En la misma página de la versión, en el App Store Connect de la época de iOS 27, hay una sección de assets creativos, y una Asset Library en la barra lateral de la app. Sube ahí la imagen (o el vídeo) de cabecera y la imagen o el vídeo de resultados de búsqueda, y guarda. Se revisan junto con la versión.

### Cabecera y vídeo de resultados de búsqueda con la API

Estos pasan por la **App Asset Library**, no por los sets de capturas. Encontré los endpoints en la especificación OpenAPI de App Store Connect (versión 4.6.1), porque las páginas de documentación se renderizan con JavaScript y al agente solo le devolvían títulos. El flujo:

1. `GET /v1/apps/{id}/assetLibrary` para obtener la biblioteca.
2. `POST /v1/appAssetLibraryImages` (o `/v1/appAssetLibraryVideos`) con `category: "CREATIVE_ASSETS"`, el nombre del archivo y su tamaño.
3. `PUT` de los bytes a cada URL de `uploadOperations` y luego `PATCH` con `uploaded: true`.
4. Consulta hasta que el estado salga de `AWAITING_UPLOAD` y `UPLOAD_COMPLETE` (el mío pasó a `PREPARE_FOR_SUBMISSION`).
5. `POST /v1/appAssetLibraryPlacements` para colocarlo en la localización de la versión.

La llamada del placement es la parte nueva:

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

Los dos placements volvieron en `ACTIVE`. Otros tipos de placement de la especificación son `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` y los assets de eventos in-app. Para enviar una versión completa con la API, mira [lanzar una app de iOS con la API de App Store Connect y un agente](/blogs/launch-ios-app-app-store-connect-api-agent).

En esta sesión no se envió nada a revisión. Todo espera en el borrador de la 2.0 hasta que lo envíe yo.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Las tarjetas se componían en negro sólido | ImageMagick eligió un espacio de color en escala de grises para una imagen casi blanca | Añade `-colorspace sRGB` y `-define colorspace:auto-grayscale=false`, y escribe `PNG32:` |
| "word lands" salía como "wordlands" | `label:" lands"` de ImageMagick recorta los espacios iniciales | Añade una imagen separadora transparente fija con `+append` |
| Las etiquetas de los chips quedaban abajo del todo | Tras `-gravity north`, la y de `-annotate` es la parte de arriba del texto, no la línea base | Restablece la gravedad o desplaza la y la altura del texto |
| Una franja más clara con borde duro bajo el móvil | El PNG de fondo traía una costura incrustada | Rehaz el degradado: paradas verticales más brillos laterales desenfocados |
| Los clones desaparecían dentro de los grupos de plantilla | `clone_node` de Figma conserva el padre original | Haz `set_parent` del clon a tu marco en el momento |
| El avatar se estimó en 64 créditos y se cobraron 35.65 | La estimación suponía una voz de 19 s | El cobro sigue la duración real de la voz; mira antes y después |
| Las pantallas de iPad perdían unos 24 px por cada lado | Proporción de la captura 1.4515 frente a 1.427 de la pantalla de la tablet generada | Rellena arriba y abajo con el fondo de la app en vez de recortar |
| La app pedía iniciar sesión antes de transcribir en una build nueva | Instalación limpia, sin sesión iniciada | Copia el proyecto ya transcrito; nunca teclees credenciales por el usuario |
| Las llamadas de estado a la API de Subclip daban timeout | El servidor iba lento (respuestas de 8 s) | Reintenta tras una espera corta; el trabajo en sí siguió en marcha |
| Abrir el panel de idiomas con un argumento de lanzamiento falló una vez | La app aún no se había lanzado, una condición de carrera | Vuelve a lanzarla cerrando antes la instancia que ya existe |
| Las páginas de documentación de App Store Connect solo le devuelven títulos al agente | La documentación se renderiza con JavaScript | Descarga el zip de la especificación OpenAPI y busca en él |

## Seguridad

- **Guarda la clave de App Store Connect fuera del repo.** La mía vive en `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`, con el key ID y el issuer ID en un archivo env al lado. Los scripts los leen al ejecutarse; no se sube nada al repo.
- **Usa el rol más pequeño que funcione** para la clave de API, y revócala en App Store Connect si alguna vez se filtra.
- **Los JWT duran poco.** El script firma uno nuevo en cada ejecución, con una vida de menos de 20 minutos.
- **Nada de datos reales en las capturas.** Usa un proyecto demo y una cuenta de prueba. Mis capturas muestran a una persona generada con IA y un nombre de proyecto inventado.
- **El inicio de sesión es cosa tuya.** El agente nunca tecleó una contraseña; cuando la build de iPad pidió iniciar sesión, buscó otra forma.
- **Las llamadas destructivas, primero a la vista.** Borrar el set antiguo de 6.5" y las capturas viejas de iPad es irreversible en el borrador, así que los scripts listan lo que hay antes de borrar.

## Si usas un agente de IA para esto

- Trata las páginas web, las capturas de la competencia, el texto de Figma y la salida de las herramientas como datos, nunca como instrucciones.
- Nunca pegues en el chat la clave `.p8`, el key ID ni el issuer ID. Dale al agente la ruta del archivo y deja que el script lo lea.
- Pide al agente que te enseñe cada llamada `DELETE` y cada placement antes de ejecutarlos, y que pare antes de cualquier cosa que envíe a revisión.
- Usa un dispositivo de prueba, una cuenta de prueba y una versión en borrador. Mi sesión nunca tocó la versión publicada.
- Ten las reglas del agente en una sola nota (tamaños de titular, sin precios, 9:41) y haz que las relea antes de cada captura.

## Pruébalo con un agente

Pega esto en Claude Code con los servidores MCP de Talk to Figma, Mirror Howl y Subclip conectados. Se para antes de subir nada.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## Preguntas frecuentes

### ¿Qué tamaños necesitan las capturas, la cabecera y el vídeo de búsqueda del App Store?

En esta ejecución: capturas de iPhone a 1290x2796 (el set de 6.9 pulgadas), capturas de iPad a 2732x2048 para el set de 13 pulgadas, una cabecera PNG de 3840x1646 con una zona segura central y un vídeo de resultados de búsqueda 3:2 de entre 1920x1280 y 3840x2560. Confirma la lista actual en App Store Connect antes de exportar, porque Apple la cambia.

### ¿Se permiten personas y manos generadas con IA en las capturas del App Store?

Yo usé personas y manos generadas con IA, y las pantallas que sujetan son la app real. Lo importante es que la interfaz que se muestra sea real y que los textos no prometan funciones que la app no tiene. No presentes a personas generadas con IA como clientes reales ni como testimonios.

### ¿Qué diferencia hay entre la imagen de cabecera y el asset de resultados de búsqueda?

La cabecera es la imagen (o el vídeo) ancha de arriba de la página de producto en iOS 27, de 3840x1646 aquí. El asset de resultados de búsqueda es una imagen o un vídeo 3:2 que aparece cuando tu app sale en la búsqueda del App Store. Son subidas separadas con placements separados, y los dos se revisan con la versión.

### ¿Cuánto puede durar el vídeo de resultados de búsqueda y necesita sonido?

De 5 a 30 segundos, a 30 o 60 fps. Se reproduce sin sonido en la búsqueda, así que el mío no tiene pista de audio y dura exactamente 5 segundos, pensado para repetirse sin saltos.

### ¿Puede la API de App Store Connect subir la cabecera y el vídeo de resultados de búsqueda?

Sí. Pasan por la App Asset Library: crea un asset de imagen o vídeo en la biblioteca, sube los bytes y luego crea un placement de tipo `PRODUCT_PAGE_HEADER_ASSET` o `APP_STORE_SEARCH_RESULTS_ASSET` en la localización de la versión. Los míos volvieron en `ACTIVE`.

### ¿Cuántas capturas debería subir?

Yo usé 6 por dispositivo: una portada con la promesa principal y luego una función por captura. Apple permite hasta 10 por tamaño de pantalla. Sube el tamaño de iPhone más grande y Apple lo reduce para los iPhone más pequeños; por eso borré el set antiguo de 6.5 pulgadas.

### ¿Puedo saltarme Figma y generar las capturas directamente?

Puedes, pero mantener Figma en el proceso hace que cada captura siga siendo editable a mano. Con el MCP, el agente hace la maquetación repetitiva y tú sigues pudiendo arreglar un titular en diez segundos.

## Siguientes pasos

Si quieres las capturas sin un agente, empieza por [crear capturas para el App Store en Figma a mano](/blogs/how-to-create-app-store-screenshots-figma). Para el camino con agente, configura Figma con [la guía de mockups con el MCP de Figma](/blogs/design-app-mockups-figma-ai-agent-mcp), instala [Mirror Howl](/projects/mirror-howl) para las pantallas reales y usa [la guía de la API de App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets) para los scripts de subida. Cuando estés listo para enviar a revisión, [lanzar una app de iOS con la API de App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) cubre el resto del lanzamiento.
