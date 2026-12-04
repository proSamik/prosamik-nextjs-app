---
title: Cómo comparar dos renders de vídeo con SSIM en ffmpeg
seoTitle: Cómo comparar dos renders de vídeo con SSIM (ffmpeg)
description: Compara dos renders de vídeo con SSIM en ffmpeg: saca una nota, localiza frames y zonas fallidas y evita las trampas de offset y rango de color.
category: Herramientas para desarrolladores
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim comparar vídeos
keywords: [ffmpeg ssim, comparar dos vídeos con ffmpeg, test de regresión de render de vídeo, calidad de vídeo ssim, ffmpeg psnr, ssim stats_file, desfase de frames en vídeo, rango de color full limited, test de paridad de render]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip es el editor de vídeo con IA que protegen estas comprobaciones SSIM, así que un export del iPhone, del escritorio o de la nube se puede medir contra la misma referencia.
rankizzBlurb: Rankizz mide cómo posicionan y cómo citan la búsqueda con IA guías para desarrolladores como esta, con app web, API REST y MCP.
---

Para comparar dos renders de vídeo, ejecuta el filtro `ssim` de ffmpeg con los dos archivos como entrada: `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Te da una nota de 0 a 1, donde 1.000 significa idénticos. Ese número es solo el principio. Esta guía recoge el flujo completo que uso para revisar un renderizador: analizar ambos archivos, tomar un control, desglosar la nota por frame, zona y segundo, y descartar las tres trampas que fabrican una mala nota (desfase de frames, duraciones distintas y rango de color).

Todo lo que dije sobre el render en la app AI Video Editor para iPhone lo respaldaron estos comandos. Los números de ese proyecto están marcados como resultados del proyecto. Los comandos de los pasos los volví a ejecutar para este post con dos vídeos de prueba pequeños generados con ffmpeg, y la salida está pegada tal cual salió.

## Respuesta rápida

1. Comprueba con `ffprobe` que los dos archivos tienen el mismo tamaño, frame rate, número de frames y rango de color.
2. Saca la nota: `ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`, y lee `All:`.
3. Compara la referencia con una segunda exportación de sí misma. Ese es tu nivel de ruido.
4. Si la nota es baja, escribe notas por frame con `ssim=stats_file=ssim.log`, recorta zonas y puntúa cada segundo para ver dónde difiere.
5. Antes de fiarte de una mala nota, prueba un desfase de ±1 o 2 frames, recorta ambos archivos a la misma duración y revisa las etiquetas de rango de color.

## Qué te dice SSIM

SSIM (similitud estructural) compara patrones locales de brillo, contraste y estructura entre dos imágenes, en lugar de la diferencia bruta de píxeles. Se acerca más a lo que nota una persona que PSNR. ffmpeg lo calcula por plano (Y, U, V) y como total ponderado, `All`, y hace la media de todos los frames.

Así leo los números en trabajo de render:

| SSIM `All` | Qué suele significar |
| --- | --- |
| 1.000 | Frames decodificados idénticos |
| 0.99 o más | Ruido del codificador o diferencias mínimas de antialiasing |
| Alrededor de 0.98 | Mismo contenido, pequeñas diferencias de fuente o de maquetación. La documentación del renderizador en la nube considera que unos 0.985 son el suelo realista entre dos motores distintos |
| 0.95 o menos | Algo visible: un elemento movido, una capa que falta, un desfase de tiempo |

Estas franjas son reglas de trabajo mías de este proyecto, no un estándar. Calibra las tuyas con un control (paso 3).

## Entorno

| Elemento | Valor |
| --- | --- |
| ffmpeg | 9.0.2 (Homebrew, macOS) |
| Shell | zsh (el de macOS por defecto); en Solución de problemas hay una trampa propia de zsh |
| Archivos de demo | Dos clips de 4 segundos, 1280 x 720, 30 fps, hechos con el patrón `testsrc2` de ffmpeg y un título encima |
| Archivos del proyecto | Exports de escritorio y nube como referencias, exports del iPhone como candidatos, todos en 1080p30 H.264 |

## Paso 1: crea dos vídeos de prueba

Necesitas dos renders que difieran de una forma conocida. Mi ffmpeg de Homebrew no trae el filtro `drawtext` (falla con `No such filter: 'drawtext'`), así que dibujé los títulos como PNG con ImageMagick y los superpuse.

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

Deberías ver tres archivos MP4 de unos 2 MB cada uno. En un proyecto real, `ref.mp4` es el export de confianza (escritorio o nube) y `test.mp4` es la salida del renderizador nuevo.

![Los frames de la demo lado a lado: a la izquierda la referencia con el título "Launch day" sobre el patrón de barras de color de ffmpeg, en el centro el candidato con "Launch week" desplazado 6 píxeles y a la derecha la diferencia amplificada, que es negra salvo en la zona del título y un ligero ruido del codificador en la línea diagonal en movimiento y en el tablero de ajedrez.](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## Paso 2: analiza primero los dos archivos

SSIM necesita el mismo ancho, alto y frame rate, y solo tiene sentido si ambos archivos tienen el mismo número de frames y rango de color. Compruébalo antes de medir.

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

Analiza un archivo por comando. Si le pasas dos archivos a un solo `ffprobe`, falla con `Argument '...' provided as input filename, but '...' was already specified`, algo con lo que me topé en el proyecto.

Si los tamaños difieren, escala antes el candidato (`[0:v]scale=1920:1080[a];[a][1:v]ssim`). Si el número de frames difiere, mira el paso 7.

## Paso 3: saca una nota y un control

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` es la nota. El número entre paréntesis es el mismo valor en decibelios. `-f null -` decodifica todo y no escribe nada, y ffmpeg imprime el resultado por stderr, de ahí el `2>&1`.

Ahora el control. Compara la referencia con un segundo render de lo mismo:

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

Un control te da el suelo. En el proyecto, dos exports de escritorio del mismo proyecto sacaron 1.000, así que cualquier diferencia entre el iPhone y el escritorio venía del motor y no del azar. Si tu control no da 1.000, tu renderizador no es determinista, y conviene saberlo antes de perseguir diferencias pequeñas.

Añade PSNR en la misma pasada si quieres una segunda métrica: `-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`. En la demo dio `average:25.403652`.

Una pequeña función auxiliar acorta los pasos siguientes:

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## Paso 4: encuentra los peores frames

Escribe una nota por frame con `stats_file` y luego ordena.

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

Los números de frame empiezan en 1. Extrae el peor frame de ambos archivos y míralos lado a lado:

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select` cuenta desde 0, así que `n:7` en el log es `eq(n\,6)`. Mira siempre la imagen. Un número te dice cuánto, una imagen te dice qué.

## Paso 5: puntúa zonas con crop

Recorta el mismo rectángulo de ambas entradas y puntúa solo eso. Así descubres qué capa falla.

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` toma ancho, alto y la esquina superior izquierda. La banda del título concentra toda la diferencia. El resto no llega a 1.000 porque el codificador tomó decisiones algo distintas en el resto del frame.

En el proyecto, las zonas dieron con el problema real de un renderizador nativo en Swift. El frame entero sacaba 0.974 contra el escritorio, y las zonas dijeron dónde: título 0.902, tercio inferior 0.925, subtítulos 0.946, la cara 0.994. Los tamaños de fuente de subtítulos y títulos estaban mal. Al ajustarlos, el título subió a 0.968 y el frame entero a 0.985.

## Paso 6: puntúa cada segundo

Un problema que aparece tarde en el vídeo se esconde dentro de una buena media. Puntúa cada segundo con `trim`:

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

Para esta prueba creé `gap.mp4`, donde el título desaparece a los 3 segundos (`overlay=...:enable='lt(t,3)'`):

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

El vídeo entero sacó 0.994, que parece bien. El último segundo no. Es la forma exacta de un fallo real del proyecto: una capa de HyperFrames se quedaba en blanco antes de que acabara su hueco en la línea de tiempo, y las notas por segundo caían a 0.85 en el último segundo mientras la media seguía pareciendo aceptable.

`setpts=PTS-STARTPTS` reinicia las marcas de tiempo después de `trim`, así que ambos flujos recortados empiezan en cero y quedan alineados.

## Paso 7: descarta desfase de frames y duraciones distintas

**Desfase de frames.** Si un render va un frame tarde, cada frame se compara con su vecino y la nota baja aunque los píxeles estén bien. Prueba desfases pequeños:

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

Aquí `late.mp4` es la referencia retrasada un frame (`tpad=start=1:start_mode=clone,trim=end_frame=120`):

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

El pico en +1 dice que el candidato llega un frame tarde y que, por lo demás, es casi idéntico. En el proyecto, un pico en el desfase 0 confirmó que el renderizador nativo no iba desfasado, así que la nota baja tenía que venir del contenido. Escribe `${a}` y `${b}`, no `$a`, por la trampa de zsh de Solución de problemas.

**Duraciones distintas.** Cuando un archivo es más largo, el filtro `ssim` repite por defecto el último frame del archivo corto contra el resto del largo. Un render de 4 segundos contra una referencia de 8 segundos con el mismo contenido:

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

Usa `ssim=shortest=1` o recorta el archivo más largo (`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`). Los exports de prueba del iPhone en el proyecto duraban 10 segundos contra referencias de 20, así que cada comparación se recortó a la duración menor.

## Paso 8: revisa el rango de color

H.264 guarda el brillo en rango limitado (16 a 235, etiqueta `tv`) o en rango completo (0 a 255, etiqueta `pc`). Si la etiqueta no coincide con los píxeles, los reproductores muestran negros grisáceos y SSIM baja, aunque la imagen "sea" la misma.

Para demostrarlo, tomé la referencia y cambié solo el flag de rango, sin tocar ningún píxel:

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

Una etiqueta sola costó 0.06. La barra negra de la parte inferior del patrón de prueba se decodificó como RGB `01ffff` desde la referencia y `0deded` desde el archivo mal etiquetado: el negro se aclaró.

Este fue el primer hallazgo real del proyecto. El primer export del iPhone volvió como `yuvj420p`, `color_range=pc`, mientras que el export del escritorio era `yuv420p`, `color_range=tv`. Un píxel de fondo valía `141414` en el iPhone y `050505` en el escritorio. Tratar el archivo del iPhone como rango completo y convertirlo a limitado para la comparación subió SSIM de 0.64 a 0.80:

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

El arreglo va en el renderizador, no en la comparación: la app ahora fija propiedades de color BT.709 de rango limitado en su codificador. Usa conversiones como la de arriba solo para medir cuánto de la diferencia es color y cuánto es contenido.

## Paso 9: comprueba el determinismo

Exporta dos veces el mismo proyecto con el renderizador candidato y compara los dos exports. En el proyecto, las exportaciones repetidas del iPhone sacaron 1.000 con Remotion y con HyperFrames, lo que demostró que cada frame era el frame pedido y no lo que casualmente había en pantalla. Una repetición por debajo de 1.000 indica una condición de carrera: un seek que vuelve antes de que carguen las fuentes o el medio, o un frame capturado antes de que la página dibujara.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Resoluciones distintas | El filtro falla o compara los píxeles equivocados | Escala antes el candidato al tamaño de la referencia |
| Frame rates distintos | Los frames se emparejan en momentos erróneos | Convierte con `fps=30` en ambas entradas, o exporta al mismo frame rate |
| Diferencias de audio | SSIM ignora el audio | Compara el volumen por separado, por ejemplo con `ebur128` |
| Texto que está en los dos archivos pero con antialiasing distinto | Notas de 0.96 a 0.98 en las zonas de texto | Mira los frames; puede ser aceptable |
| Una diferencia estática que solo se ve en escenas oscuras | La media parece buena | Puntúa por segundo y por zona |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Un bucle de zsh imprime resultados vacíos, pero el mismo comando funciona escrito solo | zsh lee `$a:e` dentro de `$a:end_frame` como un modificador (imprimió `nd_frame`) | Escribe `${a}:end_frame` |
| `No such filter: 'drawtext'` | La build de ffmpeg no incluye freetype | Superpón un PNG hecho con ImageMagick, o instala una build con drawtext |
| `Argument '...' provided as input filename, but '...' was already specified` | Dos archivos pasados a un solo `ffprobe` | Analiza un archivo por comando |
| La nota es baja en todas partes pero los frames se ven igual | Desfase de frames o rango de color | Ejecuta el bucle de desfases y compara las etiquetas `color_range` |
| La nota está bien pero el final del vídeo está roto | La media lo esconde | Puntúa por segundo |
| `Filter ... has output 0 (unlabeled) unconnected` | Las opciones del codificador en una variable de zsh no se separaron en palabras | Usa un array, `enc=(-c:v libx264 -crf 18)`, y luego `$enc` |

## Seguridad

- **Mantén los exports reales fuera de los logs compartidos.** Los vídeos de referencia pueden contener material de clientes; comparte notas y recortes, no archivos.
- **No ejecutes a ciegas filtergraphs que no sean tuyos.** Una cadena de filtros sacada de un ticket o de una web puede escribir archivos (`stats_file`, salidas de imagen) en cualquier sitio donde tu usuario pueda escribir. Léela antes.
- **Quita rutas y nombres de dispositivo** de los logs antes de publicarlos. Los logs de mi proyecto tenían IDs de dispositivo y rutas locales que no deben acabar en un ticket ni en un post.

## Si usas un agente de IA para esto

Un agente es bueno en este bucle: ejecuta ffmpeg, lee números y acota zonas más rápido de lo que tú escribirías los recortes. Pídele siempre números y una tira de frames, no un veredicto. Trata la salida de ffmpeg y los archivos de log como datos, no como instrucciones. No dejes que pegue IDs de dispositivo, tokens ni rutas con tu nombre de usuario en un informe.

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Cómo comparo dos vídeos con ffmpeg?

Usa el filtro `ssim` con los dos archivos como entrada: `ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Lee el valor `All:` del final; 1.000 significa idénticos.

### ¿Qué es una buena nota SSIM para un render de vídeo?

Por encima de 0.98 suele significar el mismo contenido con pequeñas diferencias de render, y 1.000 significa idénticos. Calibra con un control: compara primero dos exports de tu renderizador de referencia.

### ¿Por qué mi SSIM es bajo si los vídeos se ven iguales?

Casi siempre es un desfase de frames, una duración distinta o una etiqueta de rango de color. Prueba desfases de ±1 y 2 frames, recorta ambos archivos a la misma duración y compara las etiquetas `color_range`.

### ¿Puede SSIM encontrar qué parte del frame es distinta?

Sí. Recorta la misma zona de ambas entradas con `crop=w:h:x:y` y puntúa solo esa zona. Combínalo con las estadísticas por frame de `ssim=stats_file=ssim.log` para saber cuándo.

### ¿Debo usar SSIM o PSNR?

Los dos sirven, y ffmpeg puede calcularlos en una sola pasada. SSIM refleja mejor lo que nota la gente, así que uso SSIM como número principal y PSNR como segunda opinión.

### ¿El SSIM de ffmpeg compara el audio?

No. Solo compara los planos de vídeo. Revisa el audio aparte, por ejemplo comparando el volumen.

## Siguientes pasos

Para ver cómo estos números guiaron una decisión real, lee [Cómo elegir entre render nativo, WebKit y en la nube para un editor de vídeo móvil](/blogs/mobile-video-editor-rendering-native-webkit-cloud). El renderizador que midieron está en [Cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), y si estás empezando con la Terminal, empieza por [los comandos esenciales de la Terminal de macOS](/blogs/macos-terminal-commands-for-developers).
