---
title: Cómo diseñar mockups de apps en Figma con un agente de IA (Talk to Figma MCP)
seoTitle: Diseña mockups de apps en Figma con un agente de IA
description: Deja que Claude Code diseñe mockups de iPhone en Figma con Talk to Figma MCP: canales, secciones, imágenes, exportaciones de revisión, subagentes y límites.
category: Servidores MCP
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, generar mockups en figma con ia, diseño con figma mcp, claude code figma, figma mcp set_image_fill, figma mcp exportar imagen, mockup de onboarding de app con ia, límites de figma mcp, agente de ia para diseñar ui en figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip es el editor de video con IA para el que se diseñaron estos mockups, y su app de iPhone y Viral Captions usan las pantallas que un agente construyó en Figma.
rankizzBlurb: Rankizz te dice si tus guías de Figma y de diseño con IA posicionan en Google y salen citadas en la búsqueda con IA, con app web, API REST y servidor MCP.
---

Un agente de IA puede diseñar pantallas de app de verdad en Figma: frames, textos, imágenes y flujos que puedes abrir, editar y pasarle a un desarrollador. Al terminar esta guía sabrás montarlo con Claude Code y el servidor gratuito Talk to Figma MCP, cómo evitar que el agente destroce un archivo compartido, cómo revisa su propio trabajo y dónde deja de servir el plugin.

Lo cuento a partir de dos trabajos de diseño en el archivo de Figma de mis apps de iPhone. Claude Code construyó el onboarding de AI Video Editor by Subclip y, más tarde, un subagente diseñó 16 pantallas para Viral Captions v2. Los dos pasaron por varias rondas de correcciones mías, y esas correcciones fueron lo más útil, así que las dejo todas abajo.

![La sección Viral Captions v2 en Figma, construida por un agente de IA: ocho pantallas de onboarding en la fila de arriba (bienvenida, dónde publicas, estilo de subtítulos, idioma hablado, tu look, inicio de sesión, paywall, permiso de Fotos) y la app principal en la fila de abajo (inicio, importar, editor de subtítulos, exportar en iPhone, render en la nube y listo), cada una con una leyenda de una línea encima.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## Por qué diseñar con un agente

- **Velocidad en lo aburrido.** Doce frames de iPhone coherentes, con textos, precios y estados reales, salieron de una sola ejecución de un subagente, no de un día empujando rectángulos.
- **El diseño sigue siendo editable.** A diferencia de un generador de imágenes, el resultado son capas de Figma. Puedo corregir una palabra o cambiar una foto yo mismo.
- **El agente conoce el código.** Leyó los archivos SwiftUI de la app y la lista de precios antes de dibujar, así que los mockups coincidían con lo que la app podía hacer.
- **La revisión pasa donde ya trabajo.** Cada opción, flujo y ronda de iconos fue al mismo archivo de Figma, y ahí aprobaba o rechazaba antes de tocar el código.

La contrapartida: el gusto del agente es genérico hasta que lo corriges, y el plugin tiene límites reales (fuentes, efectos, gestión de archivos). Cuenta con varias rondas de revisión.

## Respuesta rápida

1. Instala el servidor Talk to Figma MCP y su plugin de Figma ([mi fork gratuito](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)), añade el servidor a Claude Code con `claude mcp add -s user` y ejecuta el plugin en un archivo de diseño ligero.
2. Pásale al agente el nombre del canal del plugin y dile que haga `join_channel` primero.
3. Dile exactamente dónde trabajar: una sección nueva en una posición fija, y qué secciones existentes no debe mover nunca.
4. Deja que construya frames con `create_frame`, `create_text` y `set_image_fill` (que acepta una ruta de archivo local), usando assets reales que le indiques.
5. Haz que exporte cada frame con `export_node_as_image` y mire el PNG antes de reportar.
6. Revisa en Figma, escribe tus correcciones como reglas y lanza la siguiente ronda.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Agente | Claude Code en macOS, más subagentes para los trabajos largos de diseño |
| Servidor MCP | Talk to Figma ([mi fork gratuito](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin) de [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), con Bun), stdio, alcance de usuario |
| Figma | App de escritorio de Figma con el plugin corriendo en el archivo |
| Archivo | Un archivo de diseño con una sección por proyecto, de unos 20.000 px de alto al final |
| Frames | iPhone 393 x 852 |
| Assets | Logos de apps, miniaturas reales de los estilos de subtítulos, iconos de marca renderizados a PNG |

## Paso 1: Conecta el agente con Figma

La configuración de Talk to Figma tiene tres piezas: un servidor MCP que arranca el agente, un pequeño relay WebSocket y un plugin de Figma que ejecuta los comandos dentro del archivo abierto. El plugin muestra un nombre de canal al conectarse, y el agente tiene que unirse a ese canal antes de cualquier otra llamada.

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

Después, en la sesión del agente:

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

El nombre del canal cambia cada vez que relanzas el plugin. Si las llamadas empiezan a fallar con `Request to Figma timed out` después de reabrir el plugin, el agente sigue en el canal viejo. Pásale el nuevo. Para los alcances y comprobar que el servidor cargó, mira [cómo añadir un servidor MCP a Claude Code](/blogs/claude-mcp-add-claude-code-scopes). Para tener Figma y el plugin en un servidor las 24 horas, mira [la configuración headless de Figma MCP](/blogs/figma-mcp-server-linux-vps-headless).

## Paso 2: Empieza en un archivo ligero, no en un volcado de plantillas

Mi primer intento fue en una copia de un archivo de la comunidad con más de 500 plantillas de capturas de la App Store. El agente pidió con `get_node_info` los detalles de un frame de plantilla enorme y el plugin se congeló. Después hasta `get_pages` daba timeout, y volver a unirse al canal no ayudó.

La solución fue un archivo de diseño nuevo y vacío y relanzar el plugin. Todo lo demás fue rápido. Dos lecciones:

- **Mantén ligero el archivo de trabajo.** Las instancias anidadas pesadas hacen las lecturas tan lentas que el plugin se atasca. Copia solo los frames que necesitas.
- **Nunca dejes que el agente lea nodos grandes a ciegas.** Pide primero `get_document_info` y luego `get_node_info` sobre nodos pequeños y concretos.

El plugin tampoco puede crear ni renombrar archivos. El agente abrió un archivo nuevo manejando la app de Figma en mi Mac, y más tarde me pidió que renombrara el archivo a mano.

## Paso 3: Dale al agente una sección y una lista de prohibidos

En un tablero compartido, la instrucción más importante es dónde no tocar. Cada brief que di después del primer día empezaba así:

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

Esta regla nació de un incidente real. Un agente añadió una fila de iconos a la sección "App icon options", la sección creció por encima de otros frames y la movió por código para hacerse sitio. Yo la arrastré a mano a donde de verdad la quería y le dije a Claude que lo recordara, y eso quedó como una regla de memoria: **añade filas dentro de una sección que el usuario ya colocó y solo aumenta su alto, nunca llames a `move_node` sobre ella**. Los agentes siguientes leyeron esa regla y redimensionaron la sección en vez de moverla.

## Paso 4: Construye con assets reales

El plugin puede crear frames, rectángulos, textos y secciones, definir rellenos, trazos, radio de esquina, auto layout y padding, y rellenar un nodo con una imagen. Esto último es lo que hace que los mockups parezcan reales. `set_image_fill` acepta una ruta de archivo local, así que el agente puede meter cualquier PNG o JPG del disco:

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

El subagente que diseñó Viral Captions v2 construyó cada pantalla así:

1. `create_frame` para la pantalla de 393 x 852 dentro de la sección.
2. `create_frame` o `create_rectangle` hijos con `parentId`, para tarjetas, botones y huecos de imagen.
3. `create_text` para cada etiqueta, con textos reales.
4. `set_image_fill` para fotos, logos e iconos.
5. `clone_node` sobre una pantalla terminada como punto de partida de la siguiente, para mantener márgenes y escala tipográfica coherentes.

**Los iconos tienen que ser imágenes.** En Figma no hay SF Symbols y el plugin no puede importar SVG. El subagente sacó los logos de marca de simple-icons y los iconos de interfaz de Lucide (ambos con licencia abierta), los renderizó a PNG con Chrome headless y rellenó con ellos frames pequeños. La G de Google y el logo de Apple de los botones de inicio de sesión se hicieron igual.

![Tres pantallas de onboarding de Viral Captions v2 del archivo de Figma: la pantalla de bienvenida con tres tarjetas de estilos de subtítulos en 9:16, el logo de Subclip y el titular "Captions people stop for."; la pantalla "Where do you post?" con una cuadrícula compacta de dos columnas con los logos reales de TikTok, Instagram, Shorts, YouTube, LinkedIn, X, Facebook y Snapchat; y la pantalla "Pick your caption style" con seis miniaturas reales de estilos como Bold Clean, Spotlight y Kinetic Yellow.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## Paso 5: Haz que el agente revise sus propios frames

Los resultados de las herramientas solo dicen que se creó un nodo. No dicen si se ve bien. Todos mis briefs terminan con esta regla:

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

Esto cazó problemas reales. En la primera pantalla del editor, la exportación mostró las etiquetas de la bandeja de herramientas pegadas al indicador de inicio y una franja de texto quemado al pie del fotograma del video. En otra pasada, una pantalla había perdido en silencio los hijos de su barra de chips y del teclado, y solo la exportación enseñó los contenedores vacíos. El agente los reconstruyó.

Una rareza de Figma que conviene conocer: tras un nuevo `set_image_fill` sobre el mismo nodo, Figma siguió mostrando la imagen vieja aunque el plugin reportaba un hash de imagen nuevo. Otro nodo con el mismo hash sí mostraba la nueva. Lo arreglé rellenando un rectángulo nuevo, poniéndolo en el mismo índice de capa y borrando el viejo.

## Paso 6: Dibuja los flujos como un tablero con ramas

Para el onboarding no basta una fila de pantallas. Quería ver qué pasa después de cada elección. Los conectores de verdad solo existen en FigJam, así que `set_default_connector` falló con "No connector found in the current page". El agente dibujó las flechas como frames finos de 4 px con etiquetas de texto para cada opción ("Subclip AI", "Claude / ChatGPT", "Own API key", "Not now").

![Diagrama en Figma del onboarding de AI Video Editor como un flujo con ramas: bienvenida, qué vas a crear, permisos y "How should AI edit for you?" en una fila, y después tres ramas con etiqueta. Subclip AI va directo a la pantalla de inicio; Claude o ChatGPT va a una pantalla de conexión, la pantalla del pase, el inicio de sesión y un código por correo; la API key propia va a una pantalla de clave y después al inicio. El campo del correo está difuminado.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

La primera versión tenía la palabra "arrow" flotando sobre cada línea. Figma muestra en el lienzo el nombre de un frame, y todos los frames de flecha se llamaban "arrow". Dejar esos nombres en blanco limpió el tablero.

El tablero también cambió el producto. Al ver las ramas me di cuenta de que el inicio de sesión no debería ir justo después de los permisos, y de que elegir Subclip AI debería llevar directo al editor, con las pantallas del pase y del correo solo en el primer envío de un prompt. Es una decisión que no habría tomado mirando una lista de pantallas.

## Capas editables o pantallas renderizadas

En un momento pedí 24 pantallas en tema oscuro y claro. Construir unas 2.000 capas con llamadas al plugin no era viable, así que el agente armó las pantallas en un kit HTML, las renderizó a PNG con Chrome headless y las colocó como rellenos de imagen. Fue rápido, pero los frames eran imágenes planas.

| Enfoque | Bueno para | Flojo en |
|---|---|---|
| Capas editables con el plugin | Pantallas finales que vas a retocar en Figma, handoff | Lento con decenas de pantallas complejas; fuentes y efectos limitados |
| Kit HTML renderizado a PNG y colocado en Figma | Muchas pantallas, dos temas desde un mismo token de color, exploración rápida | No puedes editar una palabra en Figma; cambias el HTML y renderizas de nuevo |

Mi regla ahora: exploro con pantallas renderizadas y luego construyo la dirección elegida como capas editables.

## Mis correcciones, convertidas en reglas

Estas son las correcciones que di en los dos trabajos. Ya están en todos los briefs de diseño que escribo, porque los agentes repiten estos errores.

| Lo que hizo el agente | Lo que dije | La regla |
|---|---|---|
| Usó fotos mías del video de prueba como "creador" en todos los frames | No uses mi imagen | Nada de fotos personales. Usa assets reales del producto o personas con licencia clara o generadas |
| Pasó a fotos de stock genéricas y luego a avatares generados | Usa nuestras miniaturas reales de estilos de subtítulos | Prefiere los assets del propio producto; muestran la función real |
| Dibujó los logos de las plataformas como formas simples | Los logos están mal, mal diseño | Usa logos de marca reales renderizados a imagen |
| Escribió etiquetas tipo "Subclip AI · Claude · Own key" | Quita los puntos entre palabras, parece generado por IA | Sin separadores con punto medio; usa saltos de línea, comas o chips separados |
| Repartió el selector de plataformas en una lista larga | Hazlo compacto en conjunto | Cuadrículas de dos columnas y espaciado ajustado en los selectores |
| Mostró una insignia del pase en la primera pantalla | No enseñes el pase en la puerta de entrada | Nada de paywall ni inicio de sesión antes de que el usuario haya hecho algo |
| Usó un logo de relleno | Usa el logo de Subclip de verdad | Solo archivos de logo reales |

El subagente aplicó el último lote revisando los 176 nodos de texto en busca de puntos medios, sustituyendo todos los rellenos de imagen con fotos mías y reexportando cada frame. También reportó sus propias decisiones de criterio ("Recommended" en el Pase de 30 días, cifras de ejemplo inventadas como "260 credits"), lo que aceleró la revisión.

## Límites del plugin

| Límite | Qué pasa | Cómo sortearlo |
|---|---|---|
| Fuentes | Todo salió en Inter; el plugin no pudo elegir otra familia | Muestra las fuentes especiales con imágenes (las miniaturas de los estilos llevaban las serif) |
| Degradados, blur, rotación | No están disponibles en las herramientas | Rellenos planos, o renderiza el efecto a PNG |
| Radio por esquina | No lo soporta esta versión del plugin | Radio uniforme; deja que un frame padre recorte las esquinas |
| Conectores | Solo FigJam | Frames finos como líneas, etiquetas de texto, nombres de frame en blanco |
| Archivos | No puede crear ni renombrar archivos | Hazlo a mano o maneja la app de Figma |
| Archivos pesados | Lecturas grandes con `get_node_info` pueden congelar el plugin | Trabaja en un archivo ligero; relanza el plugin y vuelve a unirte |
| Importar SVG | No | Renderiza el SVG a PNG y usa `set_image_fill` |

## Usa un subagente para los trabajos largos de diseño

El diseño de Viral Captions v2 corrió en un subagente mientras yo trabajaba en el código de inicio de sesión en la sesión principal. Así, cientos de llamadas a Figma quedaron fuera de mi contexto principal. Las correcciones le llegaban a mitad de ejecución como mensajes, y las aplicaba antes de reportar. Tres cosas hicieron que funcionara:

- **Un brief completo.** El canal, la posición de la sección, la lista de prohibidos, los datos del producto (precios que no pueden cambiar, colores de marca, la especificación del botón de inicio de sesión), la lista de frames y las rutas de los assets.
- **Autorrevisión dentro del brief.** Exportar cada frame, mirarlo y solo entonces reportar.
- **Un reporte estructurado.** Ids de los frames, qué muestra cada uno, qué cambió tras las correcciones y cada decisión de criterio.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `Request to Figma timed out` en cada llamada | Plugin cerrado o congelado, o el agente está en un canal viejo | Relanza el plugin y pásale al agente el canal nuevo |
| El plugin se congeló tras una lectura | `get_node_info` sobre un frame de plantilla enorme | Archivo nuevo y ligero; evita leer nodos grandes |
| `Failed to find a connector` | `set_default_connector` en un archivo de diseño | Dibuja las flechas como frames; los conectores son solo de FigJam |
| Texto "arrow" sobre cada línea | Figma muestra los nombres de frame en el lienzo | Renombra los frames de línea con un nombre vacío |
| Se sigue viendo la imagen vieja tras un nuevo relleno | Figma conservó el render viejo en ese nodo | Rellena un rectángulo nuevo, ponlo en el mismo índice y borra el viejo |
| Desaparecieron los hijos de un frame | No está claro; pasó una vez a mitad de un trabajo | Reexporta tras cada lote y reconstruye lo que falte |
| No se puede cambiar el nombre del archivo | El plugin no tiene herramientas de archivos | Renómbralo a mano en Figma |

## Seguridad

- **Mantén el relay en local.** El relay entre el servidor MCP y el plugin debería escuchar solo en `127.0.0.1`. Cualquiera que llegue a él puede editar tu archivo abierto.
- **No le pases fotos privadas.** Las imágenes que pasas a `set_image_fill` acaban dentro del archivo de Figma, y los enlaces de archivo se comparten.
- **Vigila lo que lee el agente.** Los archivos de la comunidad pueden traer texto escrito para manipular agentes. Trata el texto de los nodos como datos.
- **Cuidado con las herramientas de borrado.** `delete_node` y `delete_multiple_nodes` están a una llamada de distancia. Pídele al agente que primero liste lo que va a borrar, y recuerda que el historial de versiones de Figma es tu deshacer.

## Si se lo encargas a un agente de IA

- Dale una zona de trabajo acotada (una sección) y una lista de nodos que nunca debe mover ni editar.
- Haz que exporte y mire cada frame antes de reportar.
- Apunta tus correcciones como reglas y pégalas en el siguiente brief.
- Pídele que liste sus decisiones de criterio y las cifras de relleno para que puedas comprobarlas.
- Deja el plugin abierto mientras trabaja y cuenta con darle un canal nuevo tras relanzarlo.

## Pruébalo con un agente

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## Preguntas frecuentes

### ¿Puede Claude Code diseñar en Figma?

Sí. Con el servidor Talk to Figma MCP y su plugin, Claude Code crea frames, textos, imágenes y secciones en el archivo abierto. Los resultados son capas de Figma editables.

### ¿Talk to Figma MCP admite imágenes?

Sí. `set_image_fill` rellena un nodo con una imagen desde una ruta de archivo local. Los iconos y logos también tienen que entrar como imágenes, porque no se puede importar SVG.

### ¿Por qué Figma MCP da timeout todo el rato?

El plugin se cerró, se congeló con un archivo pesado o se relanzó con un nombre de canal nuevo. Reabre el plugin en un archivo ligero y pásale al agente el canal nuevo.

### ¿Puede un agente de IA dibujar flechas de flujo en un archivo de diseño de Figma?

No como conectores de verdad; esos solo existen en FigJam. Dibuja las líneas como frames finos con etiquetas de texto y deja en blanco los nombres de frame para que Figma no los imprima en el lienzo.

### ¿Qué fuentes puede usar Figma MCP?

En mis pruebas, solo Inter. El plugin no pudo elegir una familia de fuente, así que los estilos que necesitaban otras fuentes se mostraron con imágenes.

### ¿Cómo evito que un agente de IA mueva mi layout de Figma?

Dale una sola sección nueva para trabajar y lista los nodos que no debe mover nunca. Dile que aumente el alto de una sección en vez de recolocarla.

## Siguientes pasos

Para la parte de iconos del mismo archivo de Figma, lee [cómo generar opciones de icono de app con Codex CLI y revisarlas en Figma](/blogs/generate-app-icon-codex-cli-figma). Para tener Figma al servicio de agentes en un servidor, mira [la guía del servidor Figma MCP headless](/blogs/figma-mcp-server-linux-vps-headless), y para las imágenes de la tienda, [crear capturas de la App Store en Figma](/blogs/how-to-create-app-store-screenshots-figma). Las pantallas de aquí son para las apps de iPhone de [Subclip](subclip:inline-figma-mockups).
