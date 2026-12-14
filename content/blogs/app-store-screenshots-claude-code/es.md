---
title: Cómo hice las capturas, la cabecera y el vídeo de búsqueda del App Store con Claude Code
seoTitle: Capturas, cabecera y vídeo del App Store con Claude Code
description: Cómo Claude Code creó capturas, vídeos de cabecera y de búsqueda del App Store para cuatro apps con Figma y HyperFrames, y los subió por API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, generador de capturas app store, capturas app store con ia, capturas app store claude code, imagen de cabecera app store, vídeo de resultados de búsqueda app store, tamaños de capturas app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS y herramientas MCP, así que un agente puede generar las manos, los retratos y los avatares parlantes que piden las capturas y los previews del App Store.
rankizzBlurb: Rankizz sigue tus posiciones por palabra clave en el App Store y cómo posicionan tus guías y si las citan los buscadores con IA, ideal tras publicar una ficha nueva.
---

Le di a Claude Code un solo encargo: hacer la ficha completa del App Store para la versión 2.0 de mi app de iOS, Viral Captions de [Subclip](subclip:inline-viral-captions). Eso eran 6 capturas de iPhone, 6 de iPad, la nueva imagen de cabecera de la página de producto y un vídeo de resultados de búsqueda de 5 segundos, todo subido al borrador de la 2.0. Lo hizo todo desde una sola sesión de terminal, manejando Figma con un servidor MCP, pantallas reales de la app, imágenes con IA y un avatar parlante, ImageMagick, HyperFrames y la API de App Store Connect. Después usé el mismo pipeline con otras tres apps, AI Video Editor, Mirror Howl y Panda Stream, esta vez con un vídeo de cabecera y un vídeo de resultados de búsqueda para cada una.

Este post es la ejecución entera, en orden, con las partes que fallaron. Es para desarrolladores indie que quieren un "generador de capturas para el App Store" que use su app real en vez de una plantilla, y que no tienen problema en dejar que un agente haga los clics. Necesitas un Mac, Figma, Claude Code (u otro agente con soporte para MCP) y una cuenta de App Store Connect.

![Las seis capturas finales de iPhone de Viral Captions 2.0 para el App Store, una al lado de otra sobre un degradado de blanco a lavanda. 1: logo de Subclip, "Add viral captions in one tap" con "in one tap" en caligrafía azul marino, y una mano sujetando un iPhone que muestra a un hombre con el subtítulo "Dynamic Captions". 2: "12 caption styles that keep them watching" con la cuadrícula de Styles y la tarjeta Spotlight saliendo de la pantalla. 3: "Every word perfectly timed" con el editor, una mujer con un jersey mostaza y la línea de tiempo de subtítulos saliendo de la pantalla. 4: "Captions in 99 languages" con las etiquetas de idiomas saliendo de la pantalla. 5: "Export in 1080p ready for every feed" con la tarjeta de ajustes de exportación (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) saliendo de la pantalla. 6: "Make it yours fonts and colors" con las filas de colores saliendo de la pantalla.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagrama: el pipeline en ocho pasos. 1 Referencia, tableros de la competencia, da el estilo a 2 Diseño en Figma con Talk to Figma MCP, que da las capas a 3 Pantallas reales de la app, que rellenan la capa Screen para 4 Limpieza, 9:41 y sin precios. Los recortes que salen de la pantalla llevan a 5 Avatar y manos con IA, cuyas portadas llevan a 6 Imagen de cabecera de 3840x1646, la misma marca a 7 Vídeo de búsqueda de 1920x1280 y 5 s, y los archivos PNG y MP4 a 8 Subida, por la web o por API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Respuesta rápida

1. Junta entre 5 y 10 sets de capturas de la competencia en un archivo de Figma y elige un estilo a seguir.
2. Conecta Claude Code a Figma con el servidor MCP Talk to Figma y haz que construya cada captura en capas separadas: fondo, pantalla, marco del dispositivo, tarjeta que sale de la pantalla y titular.
3. Saca pantallas reales de la app en un dispositivo real. Para esto te recomiendo el servidor MCP de [Mirror Howl](/projects/mirror-howl) ([última versión](https://github.com/proSamik/mirror-howl/releases/latest), [beta en TestFlight](https://testflight.apple.com/join/3zDd4t7f)): el agente abre la app, navega y hace las capturas él solo. Con argumentos de lanzamiento solo para debug que abren una pantalla directamente, va rapidísimo.
4. Limpia cada captura: barra de estado a las 9:41, y nada de precios, planes ni créditos.
5. Genera las personas y las manos con IA sobre una pantalla verde pura, y luego quita el verde para que tu pantalla real quede dentro.
6. Crea en HyperFrames la cabecera (3840x1646, unos 6 s) y el vídeo de resultados de búsqueda (1920x1280, 5 s): enseña lo que produce la app, no su interfaz, deja el texto clave dentro de la zona segura y haz que cada movimiento se repita en bucle sin cortes.
7. Súbelo en App Store Connect arrastrando los archivos, o con la API de App Store Connect: sets de capturas para las capturas, y la App Asset Library para la cabecera y el vídeo de búsqueda.

## El montaje

| Herramienta | Qué hizo en esta ejecución |
|---|---|
| Claude Code | El agente. Manejó todo lo de abajo desde una sola sesión de terminal |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | Plugin de Figma de código abierto más un servidor MCP por WebSocket. Creó y editó cada captura en Figma |
| Mirror Howl MCP | Mi app para Mac y servidor MCP para pantallas reales de iPhone, iPad y Android: abrir, tocar, deslizar, capturar. La forma recomendada de sacar pantallas reales |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` para las imágenes de manos y tablet, un retrato de creadora y el vídeo del avatar parlante |
| HyperFrames | HTML más GSAP renderizado fotograma a fotograma a MP4, para los vídeos de cabecera y de resultados de búsqueda |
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

El MCP Talk to Figma deja que Claude Code cree y edite capas reales de Figma: marcos, rectángulos, texto, rellenos de imagen desde un archivo local, clones, jerarquía, movimientos, cambios de tamaño, rellenos, bordes, radio de esquina, renombrados, borrados y exportaciones. Claude se unió al canal del plugin, leyó el documento y construyó 6 capturas de iPhone a 1290x2796 y 6 de iPad a 2732x2048 (en horizontal) en una página llamada My Apps, y luego las mismas filas para las otras tres apps. La configuración la expliqué en [diseñar mockups de apps en Figma con un agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp), y cómo usarlo sin escritorio en [ejecutar el servidor MCP de Figma en un VPS Linux sin pantalla](/blogs/figma-mcp-server-linux-vps-headless).

![La página My Apps de Figma con las cuatro apps, un bloque por app. Arriba, Viral Captions: seis capturas de iPhone, la cabecera y un diseño antiguo de resultados de búsqueda, y seis capturas de iPad. Después AI Video Editor ("Edit videos with AI, just say what you want", Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), Mirror Howl ("Your iPhone on your Mac's screen", Share your screen, Your camera, Control it, Send files, Stays on your local network) y Panda Stream (solo iPad: "Your iPad is the streaming studio", Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac). A la derecha de cada bloque, los pósteres de los vídeos de cabecera y de resultados de búsqueda con un enlace al proyecto editable.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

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

El MCP tenía algunos bordes mientras hacía todo esto. Ya están todos arreglados en mi fork del MCP Talk to Figma, y las herramientas nuevas vienen en su [última versión en GitHub](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest): `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, coordenadas absolutas, clonar dentro de un padre, `pageId` y reducción de imágenes. Esto es lo que era cada límite y lo que puedes usar ahora:

- **No había herramienta de rotación.** Ahora `set_rotation` con `nodeId` y `degrees` gira un nodo sobre su propio centro, así que una tarjeta inclinada se queda donde la pusiste.
- **`create_text` solo usaba Inter.** Ahora `create_text` acepta `fontFamily` y `fontStyle` (por ejemplo "Montserrat" y "Bold"), y `fontWeight` sigue funcionando. `set_text_style` cambia la fuente, el tamaño, `lineHeight`, `letterSpacing` y `textAlign` de un texto que ya existe. Si una fuente no está disponible, usa el estilo más parecido o Inter, y lo dice en el resultado.
- **Los rellenos de imagen tienen un tope de 4096 px.** Figma sigue teniendo ese tope, pero ahora `set_image_fill` reduce antes en el servidor los PNG y JPEG más grandes, mantiene la proporción e indica el tamaño original y el enviado. Los GIF y WEBP de más de 4096 px todavía hay que reducirlos antes.
- **Las coordenadas de `move_node` y `set_parent` eran relativas al padre.** Añade `absolute: true` y x e y pasan a ser coordenadas de página, incluso dentro de marcos anidados.
- **`clone_node` dejaba el clon en el padre del original**, que dentro de un grupo de plantilla significaba que desaparecía dentro del grupo. Ahora `clone_node` acepta `parentId` (un marco o el ID de una página) más x e y, así que el clon cae directamente donde quieres.
- **`create_text` sin `parentId` acababa en la página que estuviera abierta.** `create_text`, `create_rectangle` y `create_frame` aceptan ahora un `pageId`, y el resultado siempre dice en qué página ha caído el nodo.
- **No había color de texto por rangos.** El wordmark de dos colores ("Sub" en azul marino #153591, "clip" en turquesa #26C9D5) eran dos capas de texto en un grupo. Ahora es una sola capa de texto y una llamada a `set_text_range_fill` con una lista `ranges`.
- **No había enlaces en el texto.** Ahora `set_hyperlink` pone una URL en una capa de texto (o en un rango de ella). Así es como el bloque de cada app en el tablero enlaza a su proyecto de vídeo editable.

Estos cambios necesitan el servidor MCP y el plugin de Figma actualizados de la [última versión](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest), así que reinicia el servidor y vuelve a ejecutar el plugin después de actualizar.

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

Para hacer las capturas en sí, te recomiendo [Mirror Howl](https://github.com/proSamik/mirror-howl), mi app de código abierto para Mac que comparte y controla un iPhone, iPad o Android real y lo expone a los agentes por MCP. Descarga la app de Mac de la [última versión en GitHub](https://github.com/proSamik/mirror-howl/releases/latest) y la app de iPhone y iPad de la [beta pública en TestFlight](https://testflight.apple.com/join/3zDd4t7f). Con él conectado, el agente puede hacer todo el ciclo de captura él solo:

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

### Tres apps más, el mismo pipeline

Después de Viral Captions repetí los mismos pasos con otras tres apps mías: el mismo patrón de capas en Figma, capturas reales, la limpieza a las 9:41 y las manos con IA en las portadas. Cada app tuvo su propio tema de color y sus titulares, y solo lo que la app hace de verdad.

| App | Dispositivos | Titulares (línea 1 / línea 2) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | Solo iPad | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![Las seis capturas de iPhone de AI Video Editor para el App Store en fila sobre un degradado de blanco a azul: la portada con una mano sujetando un iPhone y "Edit videos with AI, just say what you want"; "Edit on a timeline, trim, layer and arrange" con la línea de tiempo saliendo de la pantalla; "Animated captions, pick a style, see it live" con tarjetas de estilos de subtítulos; "Style captions, fonts, colors and size" con la lista de fuentes; "Motion graphics, add them to any video" con el panel de motion graphics; y "Motion templates, product demos, titles and more" con la galería de plantillas.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![Las seis capturas de iPad de AI Video Editor para el App Store en dos filas de tres: la portada con dos manos sujetando un iPad que muestra el editor con el avatar de IA, y luego las capturas de la línea de tiempo, los subtítulos animados, los estilos de subtítulos, los motion graphics y las plantillas animadas, cada una con su titular de dos líneas sobre una pantalla real de iPad.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Las seis capturas de iPhone de Mirror Howl para el App Store en fila sobre un degradado gris claro: la portada con una mano sujetando un iPhone y "Your iPhone on your Mac's screen"; "Share your screen live on your Mac"; "Your camera as your Mac's webcam"; "Control it from your Mac"; "Send files to and from your Mac"; y "Stays on your local network", cada una con una pantalla real de Mirror Howl y una tarjeta saliendo de la pantalla.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Las seis capturas de iPad de Mirror Howl para el App Store en dos filas de tres, en modo oscuro sobre un degradado gris claro: la portada con dos manos sujetando un iPad y "Your iPad on your Mac's screen", y luego compartir pantalla con la Calculadora reflejada saliendo de la pantalla, tu cámara, contrólalo, enviar archivos y se queda en tu red local.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Las seis capturas de iPad de Panda Stream para el App Store en dos filas de tres sobre un degradado gris claro: la portada con dos manos sujetando un iPad y "Your iPad is the streaming studio", y luego "Five scenes, one tap to switch", "Auto-zoom clicks or follow the cursor", "Magnify any detail with a lens on the cursor", "Any camera, Mac, iPhone, webcam or iPad" y "Light on your Mac, the iPad mixes the show", cada una con el estudio de Panda Stream, una pantalla de Mac y el avatar de IA como cámara.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl y Panda Stream son de código abierto. Para probarlas: Mirror Howl desde sus [versiones en GitHub](https://github.com/proSamik/mirror-howl/releases/latest) y su [beta en TestFlight](https://testflight.apple.com/join/3zDd4t7f), y Panda Stream desde sus [versiones en GitHub](https://github.com/proSamik/panda-stream/releases/latest) y su [beta en TestFlight](https://testflight.apple.com/join/Yv1tAyzA).

## Paso 6: planifica los vídeos de cabecera y de resultados de búsqueda

La cabecera de la página de producto y el asset de resultados de búsqueda pueden ser una imagen fija o un vídeo corto. Yo hice vídeos para las cuatro apps: una cabecera de 6 segundos a 3840x1646 y un vídeo de resultados de búsqueda de 5 segundos a 1920x1280. Viral Captions salió primero con una cabecera fija y un vídeo de búsqueda; cuando las otras tres apps ya tenían vídeos de cabecera, su cabecera fija también pasó a ser un vídeo.

### Enseña el resultado, no la interfaz

La regla que hizo que funcionaran: **enseña lo que produce la app, no sus pantallas.** Mis primeras versiones para AI Video Editor, Mirror Howl y Panda Stream eran "tarjetas de interfaz", capturas enmarcadas de la app flotando sobre un degradado. Las rechacé las tres. Las capturas ya enseñan la interfaz dos scrolls más abajo; la cabecera y la miniatura de búsqueda son donde alguien decide si quiere ese resultado. Así que ahora cada vídeo muestra resultados terminados: clips con subtítulos y motion graphics para AI Video Editor, un escritorio de Mac donde un agente maneja un móvil para Mirror Howl, fotogramas de directos para Panda Stream y estilos de subtítulos para Viral Captions.

### Tamaños y formato

| | Vídeo de cabecera | Vídeo de resultados de búsqueda |
|---|---|---|
| Tamaño | 3840x1646 | 1920x1280 (3:2; hasta 3840x2560) |
| Duración | unos 6 s | 5 s (se permiten de 5 a 30 s) |
| Fotogramas por segundo | 30 fps | 30 fps |
| Códec | H.264, yuv420p | H.264, yuv420p |
| Audio | Sin pista de audio (`ffmpeg -an`) | Sin pista de audio (`ffmpeg -an`) |
| Tiene que verse siempre | La zona segura: x de 1097 a 2743, y de 493 a 1154 | Zona segura de 2168x1030 en x 836, y 765 a 3840x2560 |

La cabecera se recorta en pantallas estrechas, así que el nombre de la app, el titular y lo único que quieres que se vea van dentro de la zona segura (1646x661 en el centro). Todo lo que queda fuera es decoración que puede desaparecer. Los dos vídeos se reproducen sin sonido, así que quité la pista de audio del todo en vez de subir silencio.

### Solo contenido real

Cada píxel de estos vídeos sale de algo real: capturas de las apps reales, previews reales de plantillas y exportaciones reales de AI Video Editor, los layouts de escena reales de Panda Stream, y el mismo avatar de IA del Paso 5 como única persona. Nada de personas de stock, nada de interfaz de app generada con IA, nada de funciones que la app no tiene y nada de precios.

### Los cuatro resultados

Viral Captions toca "tap" y luego llegan sus estilos de subtítulos; su vídeo de búsqueda es el muro de estilos de subtítulos:

![El vídeo de cabecera de Viral Captions, animado: el logo de Subclip y "Add viral captions in one tap" empiezan en el centro mientras una mano amarilla en 3D toca la palabra "tap" con una onda; el texto se desliza hacia arriba, siete vídeos verticales de estilos de subtítulos con creadores llegan uno a uno de izquierda a derecha ("building with Subclip", "If your videos", "feel boring", "Dynamic Captions" en la tarjeta central más grande, "moments people REMEMBER", "right captions can", "that already look good feel native"), y al final todas las tarjetas brillan a la vez con un pequeño aumento de tamaño que vuelve a su sitio.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![El vídeo de resultados de búsqueda de Viral Captions, animado: el logo de Subclip y "Add viral captions in one tap" se quedan fijos arriba mientras debajo se desplazan siete columnas de tarjetas reales de estilos de subtítulos, una columna hacia arriba y la siguiente hacia abajo, en un bucle de 5 segundos sin cortes.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor enseña cómo se escribe un prompt y el vídeo editado que sale de él:

![El vídeo de cabecera de AI Video Editor, animado: el icono de la app, "AI Video Editor" y el eslogan "Edit videos with AI, just say what you want" arriba, y debajo una fila de siete tarjetas verticales (un gráfico circular, la mujer del avatar de IA con jersey mostaza y subtítulos, un gráfico de crecimiento, motion graphics como "4 HOOK MISTAKES" con el dibujo de un anzuelo y una hoja de ruta numerada). Una barra de prompt escribe "Add captions and a punchy title", y la tarjeta central recibe el título "my little SECRET" y subtítulos palabra a palabra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![El vídeo de resultados de búsqueda de AI Video Editor, animado: el icono de la app y "Edit videos with AI, just say what you want" a la izquierda; a la derecha, una tarjeta grande del avatar de IA entre una tarjeta con un gráfico y otra de "4 HOOK MISTAKES". Debajo, una barra de prompt escribe "Add captions and a punchy title", el botón de enviar se convierte en un check, y la tarjeta del avatar se acerca un poco mientras aparecen el título "my little SECRET" y los subtítulos "I add captions" e "in one tap".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl enseña a un agente en un Mac manejando un dispositivo real:

![El vídeo de cabecera de Mirror Howl, animado: un iPhone a la izquierda con el avatar de IA, el icono de Mirror Howl con "Your iPhone and iPad live on your Mac's screen" en el centro, y un escritorio de Mac a la derecha con una ventana de webcam, un panel de agente cuyas líneas de log se van escribiendo y la Calculadora del iPad reflejada. El agente pulsa 9, por, 8 e igual y la pantalla muestra 72; luego el cursor del ratón pulsa AC, y una foto vuela del iPhone a la carpeta de Mirror Howl en el Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![El vídeo de resultados de búsqueda de Mirror Howl, animado: el iPhone con el avatar de IA a la izquierda, la marca Mirror Howl y "Your iPhone and iPad live on your Mac's screen", y un escritorio de Mac donde un cursor pulsa 9, por, 8 e igual en la Calculadora reflejada para mostrar 72 y luego AC, mientras una foto vuela del iPhone a la carpeta de Mirror Howl del Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream enseña los directos que produce el iPad:

![El vídeo de cabecera de Panda Stream, animado: el icono de Panda Stream y "Your iPad is the streaming studio" arriba, y debajo una fila de cinco fotogramas de directos: un plano de cámara del avatar de IA, una escena lado a lado con la pantalla del Mac y la cámara, un directo grande en el centro que cambia entre las escenas de imagen en imagen, pantalla completa, cámara y "Be right back", con zoom automático en los clics y una lupa, y una tarjeta de "Be right back" a la derecha del todo.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![El vídeo de resultados de búsqueda de Panda Stream, animado: el icono de Panda Stream, "Your iPad" en letra grande y "is the streaming studio" a la izquierda; a la derecha, dos columnas de tarjetas de directos con etiquetas rojas de LIVE suben sin fin: pantallas de Mac con la cámara en una esquina, escenas lado a lado, primeros planos del avatar de IA, una lupa sobre una pantalla de Mac y tarjetas de "Be right back".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

Cada uno también está como un MP4 pequeño por si quieres ir fotograma a fotograma: AI Video Editor, [cabecera](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4) y [búsqueda](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4); Mirror Howl, [cabecera](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4) y [búsqueda](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4); Panda Stream, [cabecera](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4) y [búsqueda](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4); y Viral Captions, [cabecera](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4) y [búsqueda](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4).

### Ábrelos como proyectos editables

Los vídeos de cabecera y de resultados de búsqueda de cada app también son un proyecto editable de [Subclip](subclip:inline-showcase-projects), con cada composición de HyperFrames en su propia capa, así que puedes abrir uno, cambiar el titular o una tarjeta y exportar el tuyo:

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## Paso 7: crea los vídeos en HyperFrames

HyperFrames convierte en vídeo una página HTML con una línea de tiempo de GSAP en pausa: lleva la línea de tiempo a cada fotograma, hace una captura y codifica los fotogramas. Como cada fotograma se calcula a partir del tiempo, el render es determinista, y el mismo archivo se abre en un navegador para echar un vistazo rápido.

### Empieza un proyecto

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### El esqueleto de la composición

Este es un `index.html` recortado pero que funciona, para un vídeo de resultados de búsqueda de 1920x1280 y 5 segundos: una raíz de composición con sus atributos de tiempo, un clip de vídeo con su propio tiempo y una línea de tiempo de GSAP en pausa registrada en `window.__timelines`. Cada tween vuelve a su punto de partida al final, así que hace bucle. Para la cabecera, cambia el tamaño a 3840x1646 y la duración a 6.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

Lo que necesita HyperFrames: `data-composition-id`, `data-start`, `data-duration`, `data-width` y `data-height` en la raíz; `data-start`, `data-duration` (y opcionalmente `data-media-start`) en cada clip `<video>`, que HyperFrames recorre fotograma a fotograma por su cuenta (cada `<video>` necesita un `id`, o sale congelado en el render); y una línea de tiempo creada en `paused` y registrada con el ID de la composición. No llames a `tl.play()` y no uses `setTimeout` ni animaciones CSS: lo que no mueva la línea de tiempo no sale en el render.

### Haz que el bucle no tenga cortes

El App Store reproduce estos vídeos en bucle, así que el último fotograma tiene que enlazar con el primero. Tres reglas lo cubren:

1. **Cada tween vuelve a su punto de partida al final.** Una tarjeta que baja vuelve a subir; un zoom que se acerca se aleja; un texto que aparece vuelve a desaparecer (o vuelve a su estado de t = 0) antes de `D`.
2. **Los desplazamientos avanzan exactamente un periodo.** Una columna que repite su contenido cada `P` píxeles avanza exactamente `P` en `D` segundos con `ease: "none"`, así que el fotograma de `D` es igual que el de 0. El diagrama de abajo es el muro de Viral Captions: un set de 2 tarjetas de 880 px cada 5 s.
3. **Los vídeos dentro de una tarjeta hacen un fundido hacia su propio primer fotograma.** Un clip no hace bucle a los 5 s por sí solo, así que pongo encima una segunda copia durante los últimos 0.5 s, empezando 0.5 s antes en el original, y la hago aparecer con un fundido. En `D`, la copia muestra exactamente el fotograma que el clip principal mostraba en 0.

![Diagrama: por qué el vídeo de búsqueda de 5 s hace un bucle sin cortes. En t = 0 s una columna está en y = 0. En t = 2.5 s ha avanzado 440 px, una tarjeta, de forma lineal. En t = 5.0 s ha avanzado 880 px, un set de 2 tarjetas. Así que el fotograma de 5.0 s es idéntico al de 0 s, y el bucle vuelve a empezar en 0 s. Siete columnas, cada una repite 2 estilos de subtítulos; paso de tarjeta 440 px, set 880 px; las columnas pares suben, las impares bajan, ease "none", duración 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

El truco del fundido para un clip en una cabecera de 6 segundos:

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### Patrón 1: se escribe el prompt y aparece el resultado editado

Toda la propuesta de AI Video Editor es "di lo que quieres", así que el vídeo de búsqueda enseña justo eso: una barra de prompt escribe "Add captions and a punchy title", se pulsa el botón de enviar y la tarjeta de encima se convierte en el vídeo editado, con un título y subtítulos palabra a palabra. Cada carácter es su propio span y aparece en la línea de tiempo; el resultado llega después del envío.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

La cabecera usa el mismo momento en una fila de siete tarjetas, cada una una preview real de plantilla o una exportación real: gráficos, "4 HOOK MISTAKES", una hoja de ruta y el avatar.

### Patrón 2: los subtítulos y las etiquetas nunca tapan una cara

Aquí los subtítulos son el producto, así que tienen que parecer la salida de la propia app, y un subtítulo encima de la boca de alguien parece un error. Miré dónde está la cara en cada clip original y coloqué el texto alrededor: los subtítulos en el tercio inferior, bajo la barbilla; la etiqueta del título encima de la cabeza; la píldora del prompt debajo de la tarjeta, no encima.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

Si una cara se mueve dentro de un clip, revisa unos cuantos fotogramas con `npx hyperframes snapshot` y mueve el texto para ese clip, en vez de elegir una sola posición para todo el vídeo.

### Patrón 3: cortes secos entre líneas de subtítulos

Las líneas de subtítulos cambian con un corte seco: la línea que sale desaparece en el mismo fotograma en el que empieza la siguiente, como se comportan los subtítulos en una exportación real. Si haces un fundido entre dos líneas, las dos se vuelven ilegibles durante unos fotogramas. Las palabras dentro de una línea siguen apareciendo en sus tiempos hablados, que salen de la transcripción del clip del avatar.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### Patrón 4: un desplazamiento vertical infinito de tarjetas de resultados

El vídeo de búsqueda de Panda Stream son dos columnas de fotogramas de directos que suben sin fin. Cada columna tiene 9 tarjetas de 3 tipos (imagen en imagen con zoom de seguimiento, lado a lado y "Be right back" en una columna; lupa, cámara y pantalla con zoom en los clics en la otra), así que el contenido se repite cada 3 tarjetas. Cada fotograma de directo está reconstruido a partir de la geometría real de las escenas de la app, con la captura real del Mac y el avatar como cámara, incluidos el muelle de zoom de la propia app y su fundido de 300 ms. La composición se construye a 3840x2560 y se escala a 1920x1280 al final, lo que mantiene nítido el texto pequeño de los fotogramas.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

Dale a cada columna más tarjetas de las que pide la altura visible, incluso después de haber avanzado un periodo completo (aquí 9 tarjetas para 3 tipos), o se abrirá un hueco abajo cerca del final del bucle. Una máscara CSS que difumina las columnas arriba y abajo esconde dónde entran y salen las tarjetas.

### Patrón 5: una escena de escritorio donde un agente maneja el dispositivo

La propuesta de Mirror Howl es "tu iPhone y tu iPad en directo en la pantalla de tu Mac", y el resultado más potente es un agente usando eso. La cabecera muestra un iPhone y un escritorio de Mac con la Calculadora del iPad reflejada: un panel de agente escribe sus pasos mientras parpadean las teclas correspondientes y la pantalla pasa a 9 y luego a 72; después el ratón toma el control y pulsa AC; y una foto vuela del iPhone a la carpeta de Mirror Howl del Mac. Todo está hecho con capturas reales de las ventanas de la app; solo el timing está compuesto.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

Pulsar AC al final no es solo un buen remate: es lo que devuelve la pantalla a su estado del primer fotograma, para que el bucle encaje.

### Patrón 6: un toque, luego las tarjetas llegan una a una y al final brillan

La cabecera de Viral Captions cuenta "in one tap" como una pequeña historia. Durante el primer segundo, el logo y el titular están en el centro, y una mano toca la palabra "tap" con una onda. Luego el texto se desliza hacia arriba, los siete vídeos de subtítulos entran uno a uno de izquierda a derecha y, al final, todas las tarjetas brillan a la vez con un pequeño aumento de tamaño que vuelve a su sitio. Es una historia más que un bucle sin cortes: cuando el App Store la vuelve a reproducir, empieza otra vez desde el toque.

Un esbozo recortado de la línea de tiempo (no el código exacto de la capa):

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

La hice editando la capa de HyperFrames dentro del [proyecto compartido de Viral Captions](https://www.subclip.app/showcase/o66Hn37), que es de 3840x2160, la rendericé en 4K y recorté la franja de la cabecera del centro:

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### Itera con feedback

Ninguno salió bien a la primera. Las rondas de feedback, todas de una línea:

- "Tarjetas de interfaz": rechazadas, solo resultados (ver arriba).
- Tarjetas más grandes.
- Un eslogan en la cabecera, no solo el nombre de la app: "Edit videos with AI, just say what you want", "Your iPhone and iPad live on your Mac's screen", "Your iPad is the streaming studio".
- Nada de espacio vacío a la izquierda. Los layouts que dejaban una franja en blanco se reequilibraron para que el contenido llene el encuadre.
- Para Viral Captions: una tarjeta protagonista a la derecha, luego un carrusel horizontal y luego el desplazamiento vertical; después, "sube el texto" y "usa el wordmark de colores".

Mira fotogramas después de cada ronda (`npx hyperframes snapshot --at 0,1,2.5,4`) en vez de renderizarlo todo.

### Comprueba, renderiza y codifica

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

La línea de `ffprobe` debería mostrar un solo stream de vídeo (h264, tu tamaño, 30/1, yuv420p), ningún stream de audio y una duración de exactamente 5.000000 (o 6.000000 para la cabecera).

La comprobación marcó el "clip" turquesa del wordmark de Subclip por contraste (unos 2:1 sobre blanco). Lo dejé a propósito porque es el color de la marca y la palabra es grande. Ese tipo de aviso decídelo tú; no dejes que el agente "arregle" tu marca en silencio.

### Comprueba el bucle con números

Mira el primer y el último fotograma uno al lado del otro, y mídelos. Primero, la composición en sí: el fotograma de 0 y el de `D` deberían ser la misma imagen.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Luego el archivo renderizado, primer fotograma contra último:

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Lo que me salió: los fotogramas fijos de 0 s y 5 s de Panda Stream dieron SSIM 0.987 y PSNR 38 dB (las únicas diferencias eran los clips del avatar reproduciéndose dentro de las tarjetas de cámara). En los archivos renderizados, primer fotograma contra último: la cabecera de Mirror Howl, 0.997 y 44 dB, y su vídeo de búsqueda, 0.991 y 39 dB. El último fotograma está un fotograma antes del punto de bucle, así que nunca es idéntico, y un desplazamiento rápido puntúa más bajo en esta segunda prueba aunque el bucle sea perfecto; en ese caso, fíate de la prueba con los fotogramas fijos y mira la pareja. Un bucle roto, como una tarjeta que acaba 40 px desplazada o un texto que nunca desaparece, se nota como una caída clara y salta a la vista en cuanto lo miras.

## Paso 8: súbelo por la web o por API

Puedes subir todo esto arrastrando los archivos a App Store Connect, o con la API de App Store Connect. Yo usé la API para que lo hiciera el agente con las cuatro apps, pero aquí tienes las dos formas. Los scripts completos, con cada petición, están en [la guía de la API de App Store Connect para capturas, cabecera y assets de búsqueda](/blogs/app-store-connect-api-screenshots-header-search-assets).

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

Con las otras tres apps fue igual. Cuando rehíce capturas más tarde, el script borraba primero las capturas del set de ese tipo de pantalla y luego subía los PNG de la carpeta por orden de nombre, así que los nombres de archivo (`01-cover.png`, `02-...`) marcan el orden en la tienda.

### Cabecera y vídeo de resultados de búsqueda desde la web

En la misma página de la versión, en el App Store Connect de la época de iOS 27, hay una sección de assets creativos, y una Asset Library en la barra lateral de la app. Sube ahí la imagen (o el vídeo) de cabecera y la imagen o el vídeo de resultados de búsqueda, y guarda. Se revisan junto con la versión.

### Cabecera y vídeos de resultados de búsqueda con la API

Estos pasan por la **App Asset Library**, no por los sets de capturas. Encontré los endpoints en la especificación OpenAPI de App Store Connect (versión 4.6.1), porque las páginas de documentación se renderizan con JavaScript y al agente solo le devolvían títulos. El flujo para un archivo:

1. `GET /v1/apps/{id}/assetLibrary` para obtener la biblioteca de la app.
2. `POST /v1/appAssetLibraryVideos` (o `/v1/appAssetLibraryImages` para una imagen fija) con `category: "CREATIVE_ASSETS"`, el nombre del archivo, el tamaño y un `referenceName`.
3. `PUT` de cada parte a su URL de `uploadOperations` y luego `PATCH` del asset con `uploaded: true`.
4. Consulta hasta que el estado salga de `AWAITING_UPLOAD` y `UPLOAD_COMPLETE`. El mío pasó a `PREPARE_FOR_SUBMISSION`; `FAILED` viene con `stateDetails`.
5. `POST /v1/appAssetLibraryPlacements` con `placementType` `PRODUCT_PAGE_HEADER_ASSET` o `APP_STORE_SEARCH_RESULTS_ASSET` en la `appStoreVersionLocalization` en-US de la versión.

**Reemplazar** un vídeo de cabecera o de búsqueda que ya colocaste lleva un paso más. Una localización tiene un placement por tipo, así que primero lista sus placements y borra el antiguo del mismo tipo: `GET /v1/appStoreVersionLocalizations/{id}/placements` y luego `DELETE /v1/appAssetLibraryPlacements/{id}`. El asset antiguo se queda en la biblioteca; solo se va su placement.

**Un detalle que pilla:** un `referenceName` no se puede reutilizar. Mi segunda subida con el mismo nombre que la primera fue rechazada, así que dale a cada subida un nombre nuevo, por ejemplo con la versión y una fecha o un "v2".

Este es el script que usé con las cuatro apps, generalizado. Busca la versión de iOS en borrador de la app, reemplaza cualquier placement del mismo tipo que ya exista en la localización en-US, sube el archivo y lo coloca:

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Ejecútalo una vez por archivo:

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

Todos los placements volvieron en `ACTIVE`, y los vídeos se quedaron en `PREPARE_FOR_SUBMISSION` hasta que la versión pase a revisión. Otros tipos de placement de la especificación son `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` y los assets de eventos in-app. La guía hermana, [la guía de la API de App Store Connect para capturas, cabecera y assets de búsqueda](/blogs/app-store-connect-api-screenshots-header-search-assets), entra más a fondo: los estados que verás, el resto de la biblioteca y cómo leer la especificación. Para enviar una versión completa con la API, mira [lanzar una app de iOS con la API de App Store Connect y un agente](/blogs/launch-ios-app-app-store-connect-api-agent).

En esta sesión no se envió nada a revisión. Todo espera en el borrador de la 2.0 hasta que lo envíe yo.

## Detalles del envío

Hacer las imágenes y los vídeos me llevó un día. Dejar las cuatro apps (Viral Captions, AI Video Editor, Mirror Howl y Panda Stream) listas para App Review el 14 de diciembre de 2026 me llevó otro día de pequeños arreglos. Aquí va cada uno con lo que lo resolvió. Las llamadas a la API que hay detrás, con scripts, están en [la guía de la API de App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets).

### El Media Manager también quiere un set de iPhone de 6.1"

El Media Manager nuevo de App Store Connect muestra vacío el hueco "iPhone with Dynamic Island (medium display)" cuando solo has subido el set de 6.7" (`APP_IPHONE_67`). Redimensioné las mismas capturas a 1179x2556 y las subí como `APP_IPHONE_61`:

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

Después de eso, la asset library muestra los grupos de placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` e `IPAD_13_PROFILE`. El tipo de pantalla nuevo aún no tenía set de capturas, así que un script de reemplazo tiene que crear el set cuando falta en vez de dar por hecho que existe. Una app solo para iPad (`TARGETED_DEVICE_FAMILY = 2`, como Panda Stream) puede dejar vacías las pestañas de iPhone.

### TestFlight: cada build necesita su propia revisión beta

- Cada build necesita su propia aprobación de Beta App Review. Una build anterior aprobada no le pasa la aprobación a la nueva, y las builds de TestFlight caducan a los 90 días de todos modos.
- `POST /v1/betaAppReviewSubmissions` respondió `422 ENTITY_UNPROCESSABLE` con "Please try again later" y sin motivo. Revisamos las causas habituales: el "What to Test" estaba vacío en una build, así que lo rellenamos; el email de feedback y el contacto estaban puestos; `usesNonExemptEncryption` era false; y las builds se hicieron con el Xcode de release. Aun así lo rechazó.
- El diseño web nuevo no tiene botón de Submit en la página del grupo de TestFlight. Mira primero si hay un banner de acuerdo pendiente y luego envía desde App Store Connect, que muestra el motivo real en vez de un 422 a secas.

### Support URL, marketing URL y What's New

- **La Support URL no puede ser un enlace `mailto:`.** El PATCH respondió 409. Pon una sección de soporte con tu email de soporte en una página real (nosotros añadimos `#support` a la web de GitHub Pages de cada app) y apunta la Support URL ahí. La marketing URL puede ser otra página; las nuestras son las páginas de proyecto en prosamik.com.
- **What's New no se puede poner en una primera versión 1.0.** `whatsNew` respondió `409 STATE_ERROR`. Déjalo vacío hasta la primera actualización.

### Campos que rellenar antes de Add for Review

App Store Connect pide todo esto antes de Add for Review, y la API puede rellenar cada uno:

- `copyright` en la versión del App Store.
- La categoría principal y la secundaria en la app info. Si la secundaria ya tiene la categoría que quieres como principal, te sale "You may not select the same category twice" (no puedes elegir la misma categoría dos veces), así que cambia primero la secundaria.
- `contentRightsDeclaration` en la app.
- La declaración completa de la clasificación por edades. Tiene unas 26 preguntas, y una app nueva empieza con la mayoría sin responder.
- El contacto de revisión y las notas para App Review. Copiamos el contacto de los datos de revisión beta de TestFlight de la app.

### App Privacy solo se hace en la web

Las respuestas de App Privacy no se pueden poner por API, así que hazlas en App Store Connect:

- Una app sin analítica y sin servidor: "Data Not Collected".
- Una app con PostHog: Email, User ID, Product Interaction y Diagnostics para "Analytics", más Coarse Location (por GeoIP) y Device ID (el ID de instalación de la analítica). Todo vinculado al usuario, nada usado para tracking.
- Cada tipo de dato se publica por su cuenta al terminar su diálogo. No hay un único botón de publicar al final.
- Al añadir una finalidad a un tipo de dato ya guardado, "Linked to user" volvió a No. Abre otra vez cada tipo al final y compruébalo.

### Notas de revisión para apps que necesitan otra app

Mirror Howl necesita Mirror Howl para Mac, y su función de control necesita el Developer Mode de iOS 27. Un revisor que no lo sepa la rechazará, así que las notas para App Review dicen:

- cómo conseguir la app de Mac (un enlace a las releases de GitHub);
- cómo probarla, paso a paso;
- que la app de iOS solo usa APIs públicas, y que el control viene de los servicios de dispositivo para desarrolladores de macOS, los mismos que usa Xcode;
- que todo lo demás funciona sin Developer Mode.

Las notas de Panda Stream explican dónde descargar el emisor para Mac y cómo emparejarlo, y que emitir en directo es opcional porque necesita una clave de stream.

### Una checklist de riesgos de revisión

Antes de enviar repasé cada app buscando lo que suele hacer que rechacen una app:

- **Pases con tiempo limitado vendidos como consumibles.** Un acceso que caduca debería ser una suscripción o una suscripción sin renovación automática.
- **Marcas de la competencia en las keywords**, por ejemplo "tiktok editor". Quítalas.
- **"Beta" o TestFlight en la descripción del App Store.** La ficha describe la app publicada.
- **Código GPL o AGPL** en una build para el App Store. Revisa tu propia licencia y la de cada dependencia.
- **Sign in with Apple** cuando la app ofrece inicio de sesión con Google.
- **Borrado de cuenta** dentro de la app cuando tiene cuentas.
- **Restore Purchases** (restaurar compras) cuando vende algo.

### Dos bugs nuestros

**El vídeo de HyperFrames se congelaba en las exportaciones de Subclip.** Un vídeo dentro de una capa de HyperFrames mostraba su primer fotograma durante todo el clip. El renderizador solo pedía fotogramas de vídeo a direcciones HTTPS públicas, y el media del proyecto le llegaba como una dirección `127.0.0.1`. Una segunda ruta de captura, usada para exportar segmentos y para los fotogramas fijos de `view_frame`, ni siquiera inyectaba fotogramas de vídeo. El arreglo, en el código del AI Editor y que llega con la próxima build de la app, enlaza el vídeo del proyecto en la carpeta de render como archivos locales y usa el inyector de fotogramas de vídeo del motor de HyperFrames. Dentro de una capa de HyperFrames, el media del proyecto se referencia así:

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

Un proyecto de Subclip compartido solo reproduce un vídeo en su página de presentación cuando tiene una exportación completa terminada de su versión actual. Después de editar, exporta otra vez para que la página tenga un vídeo de la versión actual.

**El editor de iOS redondeaba la duración del proyecto hacia arriba a segundos enteros.** Un clip que acababa en 12.03 s daba un proyecto de 13 s. Ahora la duración siempre es igual al final del último elemento, crece en directo mientras arrastras y se ajusta al soltar. Hiciera lo que hiciera tu vídeo, comprueba su duración real antes de subirlo: la línea de `ffprobe` del Paso 7 te la muestra.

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
| Una segunda subida de cabecera o de búsqueda con el mismo `referenceName` fue rechazada | Los nombres de referencia no se pueden reutilizar en la asset library | Dale a cada subida un `referenceName` nuevo (añade "v2" o una fecha) |
| Un vídeo nuevo de cabecera o de búsqueda tiene que reemplazar a uno ya colocado | La localización ya tiene un placement de ese tipo | `GET /v1/appStoreVersionLocalizations/{id}/placements`, `DELETE /v1/appAssetLibraryPlacements/{id}` del mismo tipo, y luego coloca el asset nuevo |
| Un salto visible cuando el vídeo vuelve a empezar | Un tween no vuelve a su punto de partida, o un desplazamiento avanza más o menos de un periodo | Termina cada tween donde empezó, haz que los desplazamientos avancen exactamente un periodo con `ease: "none"` y compara los fotogramas fijos de 0 s y del final |
| Un clip dentro de una tarjeta salta en el punto de bucle | El clip no está en su primer fotograma al final | Haz un fundido con una segunda copia en los últimos 0.5 s para que acabe en el primer fotograma |
| Las primeras versiones de tres vídeos se rechazaron | Enseñaban la interfaz de la app, no lo que produce | Enseña resultados: vídeos terminados, directos, un dispositivo manejado por un agente |
| El Media Manager muestra vacío el hueco de iPhone de 6.1" | Solo se subió el set de 6.7" (`APP_IPHONE_67`) | Sube copias de 1179x2556 como `APP_IPHONE_61` y crea el set si no existe |
| `POST /v1/betaAppReviewSubmissions` responde 422 "Please try again later" | No da motivo; en nuestro caso no era el What to Test vacío, ni el contacto, ni el cifrado | Mira si hay un banner de acuerdo pendiente y luego envía desde App Store Connect para ver el motivo real |
| Guardar la Support URL responde 409 | No acepta un enlace `mailto:` | Apúntala a una página real con una sección de soporte |
| Poner What's New responde `409 STATE_ERROR` | La versión es la primera de la app, la 1.0 | Sáltate What's New hasta la primera actualización |
| "You may not select the same category twice" | La categoría secundaria ya tiene la que quieres como principal | Cambia primero la secundaria y luego la principal |
| "Linked to user" vuelve a estar en No en App Privacy | Añadir una finalidad a un tipo de dato guardado lo restableció | Vuelve a abrir cada tipo de dato al final y márcalo otra vez |
| Un vídeo en una capa de HyperFrames sale congelado en su primer fotograma en una exportación de Subclip | Las builds antiguas de la app le pasaban el media del proyecto al renderizador como una dirección `127.0.0.1` | Actualiza la app; referencia el media como `subclip-media://asset/<id>` |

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

En esta ejecución: capturas de iPhone a 1290x2796 (el set de 6.9 pulgadas), capturas de iPad a 2732x2048 para el set de 13 pulgadas, una cabecera de 3840x1646 (un vídeo de 6 segundos para las cuatro apps; Viral Captions empezó con un PNG) con el contenido clave dentro de la zona segura, x de 1097 a 2743 e y de 493 a 1154, y un vídeo de resultados de búsqueda 3:2 a 1920x1280 (hasta 3840x2560). Los vídeos van en H.264, yuv420p, 30 fps, sin pista de audio. Confirma la lista actual en App Store Connect antes de exportar, porque Apple la cambia.

### ¿Se permiten personas y manos generadas con IA en las capturas del App Store?

Yo usé personas y manos generadas con IA, y las pantallas que sujetan son la app real. Lo importante es que la interfaz que se muestra sea real y que los textos no prometan funciones que la app no tiene. No presentes a personas generadas con IA como clientes reales ni como testimonios.

### ¿Qué diferencia hay entre la imagen de cabecera y el asset de resultados de búsqueda?

La cabecera es la imagen (o el vídeo) ancha de arriba de la página de producto en iOS 27, de 3840x1646 aquí. El asset de resultados de búsqueda es una imagen o un vídeo 3:2 que aparece cuando tu app sale en la búsqueda del App Store. Son subidas separadas con placements separados, y los dos se revisan con la versión.

### ¿Cuánto puede durar el vídeo de resultados de búsqueda y necesita sonido?

De 5 a 30 segundos, a 30 o 60 fps. Se reproduce sin sonido, así que los míos no tienen pista de audio (`ffmpeg -an`). Cada vídeo de resultados de búsqueda dura exactamente 5 segundos y cada vídeo de cabecera unos 6 segundos, a 30 fps, pensados para repetirse sin saltos.

### ¿Puede la API de App Store Connect subir la cabecera y el vídeo de resultados de búsqueda?

Sí. Pasan por la App Asset Library: crea un asset de imagen o vídeo en la biblioteca con un `referenceName` nuevo, sube los bytes y luego crea un placement de tipo `PRODUCT_PAGE_HEADER_ASSET` o `APP_STORE_SEARCH_RESULTS_ASSET` en la localización de la versión. Para reemplazar uno, borra antes el placement antiguo del mismo tipo. Los míos volvieron en `ACTIVE`.

### ¿Cuántas capturas debería subir?

Yo usé 6 por dispositivo: una portada con la promesa principal y luego una función por captura. Apple permite hasta 10 por tamaño de pantalla. Sube el tamaño de iPhone más grande y Apple lo reduce para los iPhone más pequeños; por eso borré el set antiguo de 6.5 pulgadas. El Media Manager nuevo sigue mostrando vacío el hueco de 6.1 pulgadas "iPhone with Dynamic Island (medium display)", así que también subí copias de 1179x2556 como `APP_IPHONE_61`.

### ¿Qué necesita App Store Connect para que funcione Add for Review?

Además de las capturas y una build: el copyright, una categoría principal y otra secundaria, la declaración de derechos de contenido, el cuestionario completo de clasificación por edades, un contacto de revisión con notas, una Support URL que sea una página web real (no `mailto:`) y las respuestas de App Privacy. Todo menos App Privacy se puede poner con la API de App Store Connect; App Privacy solo se hace en la web.

### ¿Puedo saltarme Figma y generar las capturas directamente?

Puedes, pero mantener Figma en el proceso hace que cada captura siga siendo editable a mano. Con el MCP, el agente hace la maquetación repetitiva y tú sigues pudiendo arreglar un titular en diez segundos.

## Siguientes pasos

Si quieres las capturas sin un agente, empieza por [crear capturas para el App Store en Figma a mano](/blogs/how-to-create-app-store-screenshots-figma). Para el camino con agente, configura Figma con [la guía de mockups con el MCP de Figma](/blogs/design-app-mockups-figma-ai-agent-mcp), instala [Mirror Howl](/projects/mirror-howl) para las pantallas reales ([última versión](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), crea los vídeos en HyperFrames o parte de uno de los [proyectos editables del showcase](https://www.subclip.app/showcase/1QjBf6T), y usa [la guía de la API de App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets) para los scripts de subida. Cuando estés listo para enviar a revisión, [lanzar una app de iOS con la API de App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) cubre el resto del lanzamiento.
