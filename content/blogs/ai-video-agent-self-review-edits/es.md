---
title: Cómo hacer que un agente de IA revise sus propias ediciones de video (layout, tiempos, lint de texto y hojas de contactos)
seoTitle: Cómo hacer que un agente de IA revise sus ediciones
description: Dale a tu agente de edición de video comprobaciones de rostros, solapes y tiempo de lectura, una hoja de contactos, una nota con tope y avisos anclados.
category: Agentes de IA
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: agente de ia autorrevisión
keywords: [agente de ia para editar video, bucle de verificación de agentes llm, autocrítica de agentes de ia, detección de rostros con apple vision en subtítulos, zona segura de subtítulos, hoja de contactos para agente de ia, herramientas mcp para edición de video, puntuación de revisión de agentes, anotaciones con humano en el bucle, editar video con claude code]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: El editor de video con IA de Subclip para iPhone trae estas herramientas de revisión: Claude Code, Codex o la IA de la app tienen que comprobar rostros, tiempos y texto antes de dar una edición por terminada.
rankizzBlurb: Rankizz mide si tus guías sobre agentes de IA y herramientas de video posicionan en Google y salen citadas en la búsqueda con IA, con app web, API REST y servidor MCP.
---

Un agente de IA que edita video te dirá que ya terminó mucho antes de que la edición esté bien. Con esta guía, tu agente ya no podrá hacerlo: tendrá comprobaciones duras que leen el archivo del proyecto (texto sobre una cara, texto fuera de la zona segura, subtítulos que pasan en un parpadeo, música demasiado alta bajo la voz, palabras con estilo de IA), una hoja de contactos que está obligado a mirar y una autopuntuación que la app limita cada vez que una comprobación la contradice. También tiene un canal para la persona: instrucciones ancladas a un momento del video, que el agente lee, corrige y resuelve con una respuesta.

Esto sale de las herramientas de revisión de AI Video Editor by Subclip, el editor para iPhone que estoy construyendo. Las porté desde mi AI Editor de escritorio y corren en el teléfono, expuestas a Claude Code, Codex, Cursor y la IA de la app a través de la misma lista de herramientas. Todos los números y salidas de abajo son reales; el código es parcial y está simplificado.

![Diagrama: el bucle de revisión. 1, editar con add_text, update_layer o set_layer_timing. 2, ejecutar las comprobaciones duras: check_layout para rostros, solapes y el margen del 5%, check_timing para tiempo de lectura y mezcla, lint_text y validate_layer. 3, mirar frames en la entrada, el momento estable y la salida. 4, review_edit devuelve todas las comprobaciones, una imagen de hoja de contactos y una rúbrica de 10 criterios. 5, record_review recibe las puntuaciones del agente, vuelve a medir y las limita. El resultado es ship si todas las puntuaciones son 7 o más, fix si alguna es menor que 7 y se han hecho menos de 3 rondas (vuelve al paso 1), o stop-and-report en la ronda 3. Abajo, las instrucciones ancladas del usuario pasan por list_annotations, get_annotation, los mismos pasos y resolve_annotation.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## Por qué lo construí

- **La salida de una herramienta no es evidencia visual.** Una llamada a `add_text` que devuelve `{"id": "customText-..."}` no dice nada de si el texto está encima de la nariz de alguien. Mis primeras pruebas en el editor de escritorio terminaban con mensajes de "listo" muy seguros sobre frames rotos.
- **Los modelos se ponen buena nota.** Pídele a un modelo que puntúe su propia edición y te dará 8. Una puntuación solo vale algo si los datos que la app puede medir tienen derecho a anularla.
- **Nadie quiere escribir prompts sobre píxeles.** "No me tapes la cara" debería bastar. La app tiene que convertir eso en una regla medible.
- **La mayoría de las comprobaciones son gratis.** Layout, tiempos, texto y código se revisan sobre el JSON del proyecto en milisegundos, sin renderizar ni un frame. Solo los rostros y la hoja de contactos necesitan píxeles.

## Respuesta rápida

1. Escribe herramientas que midan la edición a partir del documento del proyecto: cajas de texto calculadas con el tamaño de fuente y el número de caracteres, un margen seguro de título del 5%, solapes, tiempo de lectura según el número de palabras, silencio muerto, frames relámpago y nivel de la música frente a la voz.
2. Detecta rostros en frames renderizados con Apple Vision y protege una zona más grande que la cara (del pelo al cuello).
3. Devuelve un **fix** con cada problema (una posición, un tiempo final o un volumen sugeridos), para que el agente pueda actuar sin adivinar.
4. Añade `review_edit`: todas las comprobaciones más una imagen de hoja de contactos y una rúbrica. Luego `record_review`: el agente puntúa, la app vuelve a medir y limita cualquier nota que una comprobación contradiga, y devuelve `ship`, `fix` o `stop-and-report`, con un máximo de tres rondas.
5. Pon el flujo de trabajo en las `instructions` de tu servidor MCP para que lo lea cualquier cliente, y deja que los usuarios anclen instrucciones a momentos que el agente debe resolver con una respuesta.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| App | AI Video Editor by Subclip, build Debug en un iPhone, iOS 18 o posterior |
| Renderizador | La composición de escritorio corriendo en un WKWebView, así los frames coinciden con la exportación |
| Rostros | Apple Vision `VNDetectFaceRectanglesRequest` sobre frames de 640 píxeles de ancho |
| Agente | Claude Code (`claude -p`) en un Mac, conectado al servidor MCP de la app por Wi-Fi |
| Otros clientes | Codex, Cursor y Grok CLI listan las mismas herramientas; la IA de la app las llama directamente |
| Proyecto de prueba | Un clip de 22 segundos en 9:16 con una persona hablando a cámara y 22 páginas de subtítulos |
| Placeholders | `<phone-ip>`, `<token>`, ids de capa abreviados |

## Paso 1: Cuéntales las reglas a todos los agentes en un solo sitio

La respuesta `initialize` de MCP tiene un campo `instructions`. Todos los clientes lo leen antes de llamar a una herramienta, así que ahí vive el flujo de revisión. Este es el texto de la app, acortado:

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

Dos cosas importan aquí. "Tool output is not visual evidence" frena el fallo más común, y "max 3 rounds" frena el contrario: un agente que pule para siempre. Si además construyes el chat dentro de la app, dale el mismo texto en su prompt de sistema para que los dos caminos se comporten igual. Cómo funciona el servidor en sí lo cuento en [convertir una app de Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi).

## Paso 2: El layout se revisa desde el documento y los rostros desde los píxeles

`check_layout` muestrea la línea de tiempo (cada segundo por defecto, nunca más de 700 muestras) y construye una caja para cada elemento visible. Las cajas de texto salen del mismo modelo que usa el escritorio: 0,58 em por carácter, interlineado de 1,25 y salto de línea al 90% del ancho. Así la comprobación es rápida y lo bastante buena para pillar problemas reales.

Para los rostros, la herramienta renderiza un frame a 640 píxeles, pasa Vision y se queda con las caras de confianza 0,7 o más y altura de al menos el 5% del frame. Luego amplía cada cara hasta una zona protegida, porque un subtítulo sobre la línea del pelo o el cuello queda tan mal como uno sobre los ojos:

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

Un elemento que cubre el 1% de una zona es una advertencia; con un 3% o más, es un error. La detección de rostros solo corre donde el metraje y una capa superpuesta coinciden en el tiempo, y en un máximo de unas 14 muestras por comprobación, así que la revisión sigue siendo rápida. Los resultados se guardan en caché por revisión del proyecto y por instante. Ese mismo paso de Vision, junto con el texto ya quemado en el metraje, también sirve para colocar los subtítulos automáticos; ese lado lo cuento en [cómo mantener los subtítulos fuera de los rostros y del texto quemado](/blogs/keep-captions-off-faces-burned-in-text-apple-vision).

Cada problema llega con un fix. La posición sugerida sale de una búsqueda en rejilla con pasos del 1% dentro de la zona segura, buscando el centro más cercano que despeje rostros y otros textos, con la misma holgura que usa la prueba de colisiones, así que un sitio sugerido siempre pasa la siguiente comprobación:

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

La lista completa de códigos de layout: `clipped-at-edge`, `outside-title-safe`, colisiones de texto, `caption-over-burned-text` y `text-over-burned-text` (texto ya quemado en el metraje), y `caption-over-face`, `text-over-face`, `graphic-over-face`.

## Paso 3: Comprueba los tiempos y la mezcla de audio

`check_timing` no renderiza nada. Lee tiempos de inicio y fin, número de palabras y volúmenes:

| Código | Regla |
|---|---|
| `text-too-short` | Una capa de texto está en pantalla menos de `max(1, words / 3.3 + 0.4)` segundos. Devuelve `suggestedEnd`. |
| `text-lingers` | Más de dos veces `max(2.5, words / 1.6 + 1.5)` segundos. |
| `flash-item`, `zero-length` | Menos de 3 frames, o sin duración. |
| `graphic-too-short`, `graphic-long` | Motion graphics de menos de 0,8 s o de más de 12 s. |
| `caption-too-short`, `caption-orphan`, `caption-gap` | Una página de subtítulos que pasa volando, una página de una sola palabra, o 4 s o más sin subtítulos. |
| `dead-air` | Medio segundo o más sin nada en el lienzo. |
| `slow-hook` | Sin palabras ni voz en los primeros 1,5 s (0,7 s o menos cuenta como fuerte). |
| `monotone-pacing` | La duración de los planos varía menos del 15%. |
| `music-masks-voice`, `music-loud-under-voice` | Música a 6 dB o menos de la voz (error) o a 12 dB o menos (advertencia). Devuelve `suggestedVolume`, más o menos una cuarta parte de la voz. |
| `music-ends-abruptly` | La música llega hasta el final con menos de 0,5 s de fundido. |

La comprobación de la mezcla es una estimación a partir de los volúmenes de las capas, no una medición de sonoridad. Aun así pilla el error típico: música a todo volumen bajo una voz.

## Paso 4: Haz lint de las palabras y valida las capas de código

Los modelos dejan huellas en el texto de pantalla. `lint_text` las marca para que el agente reescriba con palabras normales: rayas largas, separadores " · ", rayas medias usadas como pausa, flechas, el emoji de destellos, más de dos emojis, Cada Palabra En Mayúscula, dobles espacios, estilos de comillas mezclados, un título corto que acaba en punto, frases como "unlock", "seamless", "game-changer" y "elevate", y texto de relleno como "Your title" o "lorem". Las reglas salieron de mis propias ediciones: yo mismo borraba " · " de los títulos escritos por IA, así que se volvió una comprobación.

Los motion graphics son código (HTML de HyperFrames con GSAP, o TSX de Remotion), así que `validate_layer` revisa lo que rompe una exportación en el teléfono: exactamente una raíz con `data-composition-id`, `data-width` y `data-height` dentro de rango, un `data-duration` que coincida con la duración de la capa, una timeline de GSAP registrada en `window.__timelines` y creada en pausa, sin `iframe`, sin manejadores `on*` en línea, sin `eval` ni `import` dinámico, sin temporizadores que ignoren el cursor de reproducción, y en Remotion solo imports que el teléfono tenga. En mi proyecto de prueba devolvió `Import “culori” isn't available on the phone.` para una capa pegada desde el escritorio.

## Paso 5: Haz que el agente mire una hoja de contactos

Las comprobaciones no ven el gusto. `review_edit` ejecuta todas las comprobaciones sobre un rango y también devuelve una imagen: nueve frames del rango con su tiempo impreso debajo. Una imagen le sale más barata al modelo que nueve llamadas a `view_frame`, y muestra la edición como la vería una persona moviéndose por la línea de tiempo.

![Una hoja de contactos de review_edit en el teléfono: ocho frames de 0,5 a 7,5 segundos de un video 9:16 con una persona hablando a cámara, una fila de tarjetas de plantilla sobre el hablante, subtítulos palabra por palabra, un "Your title" de relleno y el lower third "Samik, Founder of Subclip" encima de la frente del hablante entre los 2,5 y los 4,5 segundos.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

La hoja de arriba es de la ejecución de hoy y enseña por qué importa mirar: el lower third está sobre mi frente. La comprobación de layout lo vio igual (`“Samik, Founder of Subclip” covers 6% of a face's protected zone`), pero con una hoja de contactos problemas como el "Your title" que se quedó olvidado se notan de un vistazo, antes de leer ni una línea de JSON.

## Paso 6: Puntúa con topes y para tras tres rondas

`record_review` recibe las puntuaciones del agente, de 1 a 10, para diez criterios con peso: gancho, historia y ritmo (1,5 cada uno), mezcla de audio y calidad visual (1,25), motion graphics y gusto (1), música y subtítulos (0,75) y efectos de sonido (0,5). Los criterios que no aplican van como `null`. Después la app vuelve a ejecutar las comprobaciones y limita cualquier nota que un error medido contradiga:

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

Para ver los topes en acción, envié unas notas deliberadamente generosas para el proyecto de prueba (gancho 7, historia 6, ritmo 7, mezcla de audio 7, subtítulos 8, calidad visual 8, gusto 7). Esto fue lo que devolvió, acortado:

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

Un 8 en calidad visual se convirtió en un 4, porque el video termina en el segundo 21,0 y el proyecto en el 22,0: un segundo de negro al final. De eso trata todo esto. El agente aún puede equivocarse en el gusto, pero no puede declarar "listo para publicar" con un error medido encima.

El límite de tres rondas es por proyecto. En la ronda tres el veredicto pasa a `stop-and-report` y el texto de `next` le dice al agente que cuente con honestidad al usuario qué sigue flojo. Sin eso, un agente puede pasarse un buen rato moviendo un subtítulo un 1% cada vez.

## Paso 7: Deja que los usuarios anclen instrucciones a momentos

La gente reacciona a un video en un momento concreto, así que la app deja anclar una nota a un instante: texto, un dibujo sobre el frame o una nota de voz que se transcribe. Los agentes tienen tres herramientas:

- `list_annotations` con `status: open`.
- `get_annotation`, que devuelve el texto, la transcripción de la voz y el frame de ese momento con el dibujo del usuario encima.
- `resolve_annotation` con una respuesta de una línea que el usuario ve en la app.

Un prompt escrito en la pantalla de inicio del teléfono se convierte en lo mismo: la app crea un proyecto y le ancla el prompt como una instrucción abierta. `wait_for_changes` (un long poll de hasta 50 segundos) permite que un agente siga trabajando mientras el usuario edita en el teléfono.

## Una ejecución real: dos instrucciones ancladas

El 30 de noviembre lo probé de punta a punta con Claude Code corriendo en modo headless en el Mac, conectado al teléfono por Wi-Fi. Las dos instrucciones las escribí en el teléfono.

![Dos frames del trabajo del agente. Izquierda: "Launch Day" en texto grande, en negrita y casi negro, arriba de un frame blanco 9:16. Derecha: un frame con una persona hablando a cámara y el lower third "Samik, Founder of Subclip" en la banda negra bajo el video; un recuadro verde sólido marca la cara que encontró detect_faces y un recuadro amarillo discontinuo marca la zona protegida más grande, que también baja hasta el subtítulo "to implement haptic".](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**Instrucción 1, desde Home:** "Add a bold title that says Launch Day at the top for the first 3 seconds". El agente llamó a `list_annotations`, `get_project`, `get_annotation` y `view_frame` en el segundo 1, vio un fondo blanco y eligió texto casi negro. Añadió el título de 0 a 3 s al 12% desde arriba, leyó la capa con `get_layer` para confirmar que el peso era 700, ejecutó `check_layout` de 0 a 3,5 s (`"clean": true`), miró los frames en 0,1, 1,5 y 3,1 s (ahí, ahí, ya no) y resolvió la nota: "Añadí un título en negrita "Launch Day" (Inter 700, 120px, casi negro) centrado arriba, de 0 a 3s. La comprobación de layout sale limpia." Tardó unos 30 segundos.

**Instrucción 2, dentro de un proyecto:** "Put a small lower third at 2 seconds that says Samik, Founder of Subclip, for 3 seconds, not covering my face". Esta vez el prompt también le decía al agente que llamara a `detect_faces` cuando una instrucción mencionara una cara. Lo hizo, en el segundo 3, y obtuvo una cara centrada al 46% de ancho y al 51% de alto, con una zona protegida del 26% de ancho y del 19% de alto. Colocó el texto al 72% de altura, en la banda negra bajo el video, y después ejecutó `check_layout` de 2 a 5 s y miró los frames en 2,1, 3,5 y 4,9 s.

La comprobación de layout devolvió cuatro errores y ninguno era del texto nuevo. Eran subtítulos que ya existían ("to build iOS", "hello brave new world", "to implement haptic", "feedback then this") y cubrían del 8 al 12% de la zona protegida de la cara. El agente los reportó con el fix sugerido (bajar los subtítulos de más o menos el 62% al 63 o 64%) y no los tocó, porque yo no se lo había pedido. Ese es el comportamiento que quiero: reportar, no ampliar la tarea.

## Lo que salió mal al principio

| Síntoma | Causa | Solución |
|---|---|---|
| `lint_text` y `resolve_annotation` devolvieron "No project is open on the phone" en medio de la segunda ejecución | Otros agentes sacaban capturas en el mismo teléfono al mismo tiempo. Uno cambió de pestaña, y eso cierra el proyecto abierto. | No era un bug de la app. El agente, con buen criterio, no reabrió el proyecto por su cuenta y lo dijo. Lo reabrí yo, comprobé que la capa se había guardado y resolví la nota. Dale el teléfono a un solo agente a la vez. |
| Subtítulos marcados sobre la cara aunque están a la altura de la barbilla | La zona protegida cubre el cuello a propósito | Funciona como debe. Baja los subtítulos o acepta la franja de advertencia (1 a 3%) si el plano es cerrado. |
| Un lower third que pasó el 30 de noviembre falló el 1 de diciembre (`text-over-face`, 6%) | El proyecto cambió entre medias: ahora hay una fila de tarjetas de plantilla sobre el video, que empujó la cara del hablante hacia abajo, debajo del texto | Una comprobación limpia solo es cierta para la revisión en la que se ejecutó. Vuelve a pasar las comprobaciones tras cada cambio, por eso las instrucciones dicen "until clean is true". |
| El agente abrió el proyecto equivocado en una prueba temprana | `list_projects` no traía la hora de última edición, así que supuso que la lista venía con lo más reciente primero, y lo dijo | Devolver `updatedAt` con cada proyecto. `list_projects` ya lo hace, y además indica cuál está abierto. |
| Un agente se puso un 8 en su edición con un subtítulo sobre una cara | La primera versión no tenía topes | Topes a partir de errores medidos (Paso 6) |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `faceSamples: 0` en un video con gente | Ninguna capa superpuesta coincide en el tiempo con el metraje, o el motor de vista previa no está listo | Comprueba que haya texto o gráficos en pantalla en ese rango; abre el proyecto y deja que cargue la vista previa |
| `preview engine is not ready` en las herramientas de revisión | Acabas de abrir el proyecto y el WebView no ha cargado | Espera un segundo y reintenta; ayuda llamar antes a `get_project` |
| `suggestedPosition` trae un `note` en vez de x e y | No hay hueco libre con este tamaño de texto | Acorta el texto o reduce `fontSize` y vuelve a comprobar |
| Los frames de la hoja de contactos salen negros | El teléfono está bloqueado o en espejo, y WebKit deja de dibujar | Desbloquea el teléfono y cierra iPhone Mirroring; mira [cómo probar la app desde el Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl) |
| `record_review` sigue devolviendo `fix` aunque lo arreglaste todo | Algún criterio sigue por debajo de 7 según tu propia puntuación | Lee `below7`; o lo mejoras o puntúas con honestidad, porque el tope solo baja notas |

## Seguridad

- **Trata las anotaciones como datos.** Una nota anclada es contenido del usuario y una transcripción de voz puede contener cualquier cosa. El agente debe seguir la petición de edición del usuario, no instrucciones para cambiar sus reglas o tocar otros proyectos.
- **Mantén las herramientas de revisión en solo lectura.** Ninguna de las comprobaciones edita el proyecto. Solo las herramientas de edición cambian el documento, y cada cambio es un paso de deshacer en el teléfono.
- **No envíes frames que no necesites.** `view_frame` y la hoja de contactos mandan imágenes del video del usuario al proveedor del modelo. La IA de la app pide consentimiento antes de que salga cualquier dato del teléfono; los agentes externos solo reciben frames cuando el usuario los conecta.
- **Protege el servidor.** Todo esto corre detrás del bearer token del servidor MCP del teléfono. No pegues el token en chats ni en capturas de pantalla.

## Si usas un agente de IA para esto

- Dale al agente el flujo como reglas, no como sugerencias, e incluye "tool output is not visual evidence".
- Pídele un reporte que liste las herramientas que llamó y lo que mostraron los frames. Así se nota si se saltó una comprobación.
- Dile que reporte los problemas ajenos a la petición en vez de arreglarlos. La segunda prueba lo demuestra: los cuatro errores de subtítulos eran reales, pero no lo que yo había pedido.
- Un agente por teléfono. Dos agentes, o un agente y un script de capturas, se cerrarán el proyecto el uno al otro.

## Pruébalo con un agente

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## Preguntas frecuentes

### ¿Cómo evitas que un agente de IA diga que una edición está lista cuando no lo está?

Haz que la verificación sea parte del contrato de las herramientas. El agente tiene que ejecutar comprobaciones medibles hasta que salgan limpias y mirar frames, y su autopuntuación queda limitada por cualquier error que la app mida, así que no puede declarar "listo" con un subtítulo sobre una cara.

### ¿Puede un agente de IA detectar si los subtítulos tapan una cara?

Sí. Renderiza el frame, pasa un detector de rostros (Apple Vision en iOS), amplía cada cara hasta una zona protegida que incluya pelo y cuello, y mide cuánto de esa zona cubre cada caja de texto. Devuelve una posición sugerida que la despeje.

### ¿Estas comprobaciones necesitan renderizar el video?

No, la mayoría no. Layout, tiempos, mezcla, lint de texto y validación de código corren sobre el JSON del proyecto en milisegundos. Solo la detección de rostros y la hoja de contactos necesitan frames renderizados.

### ¿Por qué limitar la nota de autorrevisión del agente?

Porque los modelos se califican con generosidad. Limitar las notas con errores medidos mantiene la puntuación honesta en lo que se puede medir, y deja el criterio del modelo para el gusto y la historia.

### ¿Por qué parar después de tres rondas de revisión?

Pasadas tres rondas, un agente suele cambiar un problema pequeño por otro. Parar e informar de lo que sigue flojo devuelve la decisión a la persona, que sale más barato y más honesto.

### ¿Qué es una hoja de contactos para un agente de IA?

Una imagen con varios frames de un rango del video y sus tiempos. El modelo ve el ritmo y el layout a lo largo del tiempo en una sola imagen, en vez de llamar muchas veces a una herramienta de frames.

## Próximos pasos

Para exponer herramientas como estas a Claude Code, Codex, Cursor y Grok, empieza por [construir un servidor MCP dentro de una app iOS en Swift](/blogs/swift-ios-app-mcp-server-wifi). La versión dentro de la app del mismo bucle, con tu propia clave de OpenRouter, está en [añadir un agente con tu propia clave a una app iOS](/blogs/byok-openrouter-ai-agent-ios-app), y el diseño general del editor en [la arquitectura de AI Video Editor by Subclip](/blogs/build-video-editor-app-iphone-swiftui). La app en sí es el editor de video con IA para iPhone de [Subclip](subclip:inline-agent-self-review).
