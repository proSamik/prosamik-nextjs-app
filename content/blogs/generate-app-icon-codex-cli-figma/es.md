---
title: Cómo generar opciones de icono de app con Codex CLI y revisarlas en Figma
seoTitle: Generar iconos de app con Codex CLI y revisarlos en Figma
description: Genera opciones de icono para tu app de iOS con codex exec y su herramienta de imágenes, edítalas por rondas, revísalas en Figma e instala la elegida en Xcode.
category: Agentes de IA
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: generar icono de app con ia
keywords: [generar icono de app con ia, codex cli generación de imágenes, codex exec imagen, ideas de icono de app con ia, icono de app ios 1024, prompt para icono de app con ia, codex exec -i imagen, revisar iconos de app en figma, appiconset un solo tamaño, tamaño de icono en pantalla de inicio]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: El editor de vídeo con IA de Subclip para iPhone lleva el icono del pingüino sentado de este post, elegido entre varias rondas de opciones generadas con Codex y revisadas en Figma.
rankizzBlurb: Rankizz mide si tus guías sobre apps y herramientas de IA posicionan en Google y si las citan los buscadores con IA, con una app web, una API REST y un servidor MCP.
---

Codex CLI puede generar opciones de icono a partir de un brief escrito y una imagen de referencia, y un agente puede colocarlas todas en Figma para que las compares. Al terminar esta guía tendrás un ciclo repetible: brief, generar con `codex exec`, revisar en Figma, editar la favorita, comprobarla en tamaño de pantalla de inicio e instalarla en Xcode.

Es el ciclo que usé para AI Video Editor by Subclip. En una tarde salieron rondas de opciones con letras de la A a la T: marcas de play abstractas, una mascota pingüino en muchas poses, variaciones del logo "Sub" y, al final, un pingüino sentado detrás de una línea de tiempo curva, que es el icono que tiene la app ahora. Claude Code manejaba Codex y Figma; yo elegía y corregía.

![La sección "App icon options" en Figma: filas de candidatos de icono, desde marcas de play abstractas y los primeros pingüinos con auriculares, pasando por pingüinos con un botón de play o un triángulo "AI", seis variaciones del logo "Sub", pingüinos de cuerpo entero con el logo Sub, pingüinos con el editor en un móvil, y los pingüinos sentados T1 a T3 con una línea de tiempo curva, además de un T3W con fondo blanco y tres marcas 3D redondeadas por capas.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## Por qué generar opciones en vez de un solo icono

- **No puedes describir un icono que no has visto.** Mis primeros briefs eran razonables y aun así el resultado fallaba. Ver diez opciones a la vez me dijo lo que quería ("la cuarta, pero con un botón de play sencillo").
- **Editar sale barato.** Codex puede editar una imagen adjunta, así que "el mismo pingüino, con fondo blanco" es una ejecución más, no un diseño nuevo.
- **Figma guarda el historial.** Cada ronda se queda en el tablero, y así pude volver a una opción de tres rondas atrás (K pasó a K2, K3 y luego a la serie T).
- **Nada se publica sin verlo.** Mi regla para el agente fue: muestra siempre las opciones en Figma antes de instalar ninguna.

## Respuesta rápida

1. Escribe el brief en un archivo (`BRIEF.md`): qué dibujar, nombres de archivo exactos, 1024 x 1024, cuadrado a sangre, sin transparencia y una lista de cosas prohibidas.
2. Ejecuta `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`. El prompt antes de `-i`, y stdin cerrado.
3. Revisa cada PNG con `sips` (1024 de ancho, `hasAlpha: no`) y míralo.
4. Pon todas las opciones en una sola sección de Figma, como marcos de imagen de 450 x 450 con su leyenda, usando `set_image_fill` con la ruta local.
5. Elige una, edítala en otra ejecución de Codex con la favorita adjunta y compruébala entre 60 y 180 px.
6. Copia la ganadora a `AppIcon.appiconset/AppIcon-1024.png` y recompila.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Generación de imágenes | Codex CLI 0.172 (`codex exec`), su herramienta de generación de imágenes integrada (no hace falta `OPENAI_API_KEY` para la herramienta integrada) |
| Quien dirige | Claude Code, ejecutando Codex en segundo plano y colocando los resultados en Figma |
| Figma | Talk to Figma MCP y su plugin, una sola sección "App icon options" |
| App | App de iPhone en SwiftUI, catálogo de assets con un único icono de 1024 x 1024 |
| Marca | Cian `#26C9D6`, azul marino `#153592`, blanco y una mascota pingüino de la página 404 de la web |

## Paso 1: escribe el brief en un archivo

Los prompts largos en la línea de comandos se rompen con las comillas y se cortan en los logs. En cada ronda escribía el brief en un archivo dentro de la carpeta de salida y le dije a Codex que lo siguiera. Así era la primera ronda de pingüinos (abreviada):

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

Lo que hizo que los briefs funcionaran:

- **Nombres de archivo exactos**, para que el agente pueda esperarlos y colocarlos sin adivinar.
- **"Full-bleed square, no rounded corners, no transparency".** iOS aplica las esquinas redondeadas por su cuenta, y los iconos del App Store no pueden tener canal alfa.
- **Una lista "STRICT" de cosas prohibidas.** Cada punto de esa lista es una corrección que di en una ronda anterior.
- **"Readable at 60px".** Empuja al modelo hacia formas grandes y sencillas.
- **"Do not stop until the files exist".** Sin eso, a veces la ejecución terminaba después de describir el plan.

## Paso 2: ejecuta codex exec sin caer en las dos trampas

Este es el comando que funcionó, lanzado desde la carpeta con el brief y la imagen de referencia:

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

Por el camino caí en dos trampas:

| Síntoma | Causa | Solución |
|---|---|---|
| Codex termina al instante con `Reading prompt from stdin...` y `No prompt provided via stdin.` | `-i` acepta una lista de archivos (`-i, --image <FILE>...`). Con `-i ref.png "prompt"`, el prompt se leyó como una segunda imagen y Codex se quedó sin prompt | Pon el prompt antes de `-i` |
| La ejecución se queda colgada para siempre tras `Reading additional input from stdin...` y no aparece ninguna imagen | Al correr en segundo plano, `codex exec` esperaba más entrada por stdin | Cierra stdin con `< /dev/null` |

Después, espera a los archivos en vez de calcular un tiempo a ojo:

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

Deberías ver `pixelWidth: 1024` y `hasAlpha: no` en cada archivo. Si una imagen tiene canal alfa, pide que se regenere con "no transparency" o aplánala sobre el color de fondo.

Los logs también mostraron errores de MCP al arrancar Codex (servidores de mi configuración de Codex que piden iniciar sesión). No afectaron a la generación de imágenes, pero con una configuración de Codex ligera el log se lee mejor.

## Paso 3: edita la favorita en vez de empezar de cero

Cuando elegía una opción, el siguiente brief adjuntaba esa imagen y cambiaba una sola cosa. Así el personaje y el estilo se mantuvieron estables entre rondas:

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

"Keep everything the same except" es la frase clave. Mis rondas, en orden, con lo que fui diciendo:

| Ronda | Qué probaba | Mi feedback |
|---|---|---|
| A a D | Marcas de play abstractas y una primera mascota | D estuvo instalada un tiempo |
| I | Pingüino con auriculares | "Don't use headset" |
| K a N | Pingüino con un móvil, gafas, bocadillo y botón de play neuronal | "I like the 4th, but use a simple play button" |
| N2 a N6 | Botón de play sencillo, "AI" dentro, centrado, fondos blanco y degradado | "Penguin to the center, looking at the camera"; "use white background" |
| S1 a S6 | El logo "Sub" sin pingüino | "Show other options than the penguin" |
| P1 a P3 | Pingüino de cuerpo entero con el logo Sub | Se quedaron como opciones |
| K2, K3 | Vuelta a K, con el editor real en la pantalla del móvil | "Use this image but with our editor interface" |
| T1 a T3 | Pingüino sentado detrás de una línea de tiempo curva, a partir de una miniatura que me gustó | Instalada T3 |
| T3W | T3 sobre blanco | Se quedó como opción |

De aquí salieron dos reglas. Nunca uses estrellas ni destellos para decir "IA" (se parecen a las de cualquier otra app de IA). Y enseña siempre la imagen antes de que entre en la app.

## Paso 4: coloca todas las rondas en Figma

Una cuadrícula de opciones gana a una carpeta de archivos. Le pedí a Claude Code que colocara cada ronda en una sola sección de Figma con Talk to Figma MCP, una fila por ronda:

- Marcos de 450 x 450, separados 600 px, filas separadas 700 px.
- Cada marco rellenado con `set_image_fill` y un `imagePath` local; sin base64.
- Una leyenda bajo cada uno ("T3 Timeline, close crop") y un título por fila ("Full penguin holding Sub logo"), en Inter 28.
- Radio de esquina en las marcas abstractas para previsualizar la máscara de iOS; ninguno en las imágenes del pingüino.
- Tras cada fila, exporta la sección a escala 0.25 y mírala.

Hay una regla que importa más que el layout: **el agente nunca mueve la sección**. La coloqué yo a mano, así que las filas nuevas van debajo de la última y la sección solo crece en altura. Lo aprendí después de que un agente la reposicionara una vez. Cómo trabaja un agente en Figma en general lo cuento en [diseñar mockups de apps en Figma con un agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp).

## Paso 5: comprueba el icono en tamaño de pantalla de inicio

Una imagen de 1024 px esconde problemas que aparecen a 60 px. No lo comprobé durante la sesión; hice la comparación de abajo mientras escribía este post, con ImageMagick y la máscara redondeada al estilo iOS:

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![Los candidatos finales a 180, 120 y 60 píxeles sobre fondo claro y oscuro: K3 (pingüino con móvil), T1, T2, T3 (instalado) y T3W. A 60 píxeles todavía se leen la cara del pingüino y las barras de colores de la línea de tiempo de T1 y T3, mientras que la pantalla del móvil de K3 se convierte en ruido.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

Lo que muestra: los diseños T mantienen una cara legible y barras de colores a 60 px, mientras que la pantalla del móvil de K3 queda como una mancha. El recorte más cerrado de T3 hace que la cara sea lo más grande, y por eso es el que mejor se lee. El fondo blanco de T3W desaparece sobre una pantalla de inicio clara. Haz esta comprobación antes de elegir, no después.

## Paso 6: instala la ganadora

Las versiones recientes de Xcode aceptan un único icono de app de 1024 x 1024 y generan los tamaños menores. Mi `Contents.json` tiene una sola entrada:

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

Instalarla es copiar un archivo, con una copia de seguridad del icono anterior:

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

También puse una copia de 256 px en un image set aparte (`sips -Z 256`) para el logo de la cabecera dentro de la app, de modo que la mascota de dentro coincida con la de la pantalla de inicio. Recompila e instala y el icono nuevo aparece en el dispositivo. Si no aparece, borra la app del móvil una vez; la pantalla de inicio cachea los iconos.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `No prompt provided via stdin.` | El prompt va después de `-i` y se lee como una imagen | Primero el prompt, luego `-i file.png` |
| La ejecución se cuelga en `Reading additional input from stdin...` | stdin se quedó abierto | Añade `< /dev/null` |
| Salen menos archivos de los pedidos | La ejecución paró tras una o dos imágenes | Añade "Do not stop until all N files exist" y espera según el número de archivos |
| `hasAlpha: yes` | Fondo transparente | Pide "no transparency" o aplánala sobre el color de fondo |
| Siguen apareciendo estrellas o destellos | Es la forma por defecto del modelo de decir "IA" | Ponlos en la lista STRICT de cada brief |
| El personaje cambia entre rondas | Un prompt nuevo sin la referencia | Adjunta la favorita con `-i` y di "keep everything the same except" |
| El icono viejo sigue en el móvil | Caché de iconos de la pantalla de inicio | Borra y reinstala la app |

## Seguridad

- **No adjuntes imágenes privadas a un modelo en la nube.** Las referencias van al servicio de imágenes. Usa recursos de marca que sean tuyos, no fotos de personas.
- **Deja fuera los logos de otras empresas.** Mi idea de la línea de tiempo salió de una miniatura con logos de marcas de editores de vídeo. El brief decía que solo se tomara la composición. App Review y la ley de marcas se fijan en eso.
- **Ejecuta Codex en un sandbox estrecho.** `-s workspace-write` con `-C` apuntando a la carpeta de iconos evita que escriba en otro sitio. No uses flags de bypass para trabajos de imagen.
- **Guarda el icono anterior.** Haz una copia antes de cada instalación para poder volver atrás con una sola copia.

## Si usas un agente de IA para esto

- Que escriba el brief en un archivo y te lo enseñe antes de ejecutar Codex.
- Que ponga cada opción en Figma y espere a que elijas. Instalar un icono que no has visto es gastar una compilación.
- Dale en cada ronda la lista de cosas prohibidas de tu feedback anterior.
- Dile que la posición de la sección de Figma es tuya, así que solo añade filas y hace crecer la altura.
- Pídele que compruebe tamaño, alfa y la vista a 60 px antes de dar el resultado.

## Pruébalo con un agente

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## Preguntas frecuentes

### ¿Puede Codex CLI generar imágenes?

Sí. `codex exec` puede usar la herramienta de generación de imágenes integrada de Codex. En mi configuración no hizo falta una API key aparte, y además puede editar una imagen que adjuntes con `-i`.

### ¿Por qué codex exec dice "No prompt provided via stdin"?

Porque el prompt venía después de `-i`. Ese flag acepta una lista de archivos, así que el prompt se leyó como otra imagen. Pon el prompt primero.

### ¿Por qué codex exec se cuelga en un script?

Está esperando entrada por stdin. Añade `< /dev/null` al comando cuando lo ejecutes en segundo plano o desde otro agente.

### ¿Qué tamaño debe tener un icono de app de iOS generado con IA?

1024 x 1024 píxeles, cuadrado, sin esquinas redondeadas y sin transparencia. iOS aplica la máscara redondeada y el Xcode actual genera los tamaños menores a partir de esa imagen.

### ¿Cómo reviso opciones de icono de app con mi equipo?

Pon todas las opciones en una sola sección de Figma con leyendas, una fila por ronda. Se pueden comparar una al lado de otra y comentar, y el historial de rondas sigue a la vista.

### ¿Cómo hago que un icono de IA se lea bien en la pantalla de inicio?

Pide formas grandes y sencillas, "readable at 60px", y luego míralo de verdad entre 60 y 180 px con la máscara redondeada, sobre fondos claros y oscuros, antes de elegir.

## Siguientes pasos

Para el resto del trabajo de diseño en el mismo archivo, lee [diseñar mockups de apps en Figma con un agente de IA](/blogs/design-app-mockups-figma-ai-agent-mcp). Para usar Codex con otras herramientas, mira [cómo añadir un servidor MCP a Codex CLI](/blogs/codex-mcp-server-setup) y, para las imágenes de la tienda, [crear capturas del App Store en Figma](/blogs/how-to-create-app-store-screenshots-figma). El pingüino vive en el AI Video Editor para iPhone de [Subclip](subclip:inline-app-icon).
