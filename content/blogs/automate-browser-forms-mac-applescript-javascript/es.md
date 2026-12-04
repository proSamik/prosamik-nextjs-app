---
title: Cómo automatizar formularios del navegador en Mac con AppleScript y JavaScript (Chrome, Comet, Brave)
seoTitle: Automatizar formularios web en Mac con AppleScript
description: Maneja formularios web de varios pasos en tu pestaña de Chrome o Comet ya con sesión, desde la terminal: AppleScript, JavaScript y un bucle en Python.
category: Herramientas para desarrolladores
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: automatizar formularios navegador mac applescript
keywords: [applescript ejecutar javascript chrome, automatizar formularios web mac, automatización navegador comet, applescript pestaña chrome, permitir javascript de eventos de apple, rellenar formulario de varios pasos con script, agente de ia automatizar navegador mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip graba tu pantalla con zoom automático, así que puedes capturar una automatización como esta mientras corre y convertirla en una demo corta.
rankizzBlurb: Rankizz mide si guías para desarrolladores como esta posicionan en Google y se citan en los buscadores con IA, con app web, API REST y servidor MCP.
---

Puedes manejar un formulario web de varios pasos en tu propio navegador, en la pestaña donde ya tienes la sesión iniciada, desde una terminal en macOS. Los navegadores Chromium en Mac (Chrome, Comet, Brave, Edge, Arc) aceptan comandos de AppleScript que abren una URL en una pestaña, leen su título y ejecutan JavaScript dentro. Añade un bucle corto en Python y tendrás un script que pulsa Continue y Submit en cada paso, comprueba la página de confirmación y se detiene en cuanto algo huele mal.

Esta guía es para desarrolladores que repiten el mismo formulario muchas veces: por ejemplo, postularse a varios puestos en una misma web de empleo, enviar la misma solicitud de soporte para una lista de elementos o rellenar un formulario interno por cada registro. Sale de una ejecución real: le pedí a un agente de programación con IA que enviara un lote de candidaturas en una web de empleo desde mi propio navegador Comet. El código de abajo es una versión limpia y genérica de ese script. Usa URLs y etiquetas de ejemplo, nunca datos reales de ninguna cuenta.

![Diagrama: fila superior, una terminal que ejecuta form_driver.py envía comandos a través de osascript con execute javascript a tu pestaña con sesión iniciada en Chrome, Comet o Brave. Fila inferior, el bucle para cada elemento: 1, abrir la URL del formulario. 2, leer el título de la pestaña para saber en qué paso estás. 3, pulsar Continue o Submit. 4, comprobar el texto de la página. Si aparece el texto de confirmación, el elemento se marca como SUBMITTED. Si sale un error o pasan 12 pasos, se marca como STUCK. Si no, el bucle vuelve a leer el título para el siguiente paso.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## La respuesta corta

1. Activa **View > Developer > Allow JavaScript from Apple Events** en tu navegador Chromium.
2. Encuentra la pestaña por su URL con AppleScript, para no escribir nunca en la equivocada.
3. Ejecuta JavaScript en esa pestaña con `execute ... javascript` y lee `document.title` para saber en qué paso estás.
4. Pulsa el botón visible y activo con la etiqueta exacta (Continue, Submit) y espera.
5. Lee el texto de la página después de cada clic. Para si aparece un error y da el envío por bueno solo cuando veas el texto de confirmación.

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## Dónde lo probé

| Elemento | Valor |
| --- | --- |
| Equipo | MacBook, macOS 27 |
| Navegador | Comet (basado en Chromium). Los mismos comandos funcionan en Google Chrome, Brave y Microsoft Edge |
| Lenguaje | Python 3 (solo biblioteca estándar) más `osascript` |
| Formulario | Una web de empleo con 4 o 5 pasos: añadir CV, perfil, declaración opcional, preguntas, revisión y envío |
| Quien lo manejaba | Un agente de programación con IA en la terminal que escribió y ejecutó el script |

## Cómo funciona el bucle

Todo es un bucle alrededor de cinco funciones pequeñas:

| Función | Qué hace |
| --- | --- |
| `osa(script)` | Ejecuta un AppleScript y devuelve su salida |
| `find_tab()` | Encuentra la pestaña cuya URL es del dominio de tu formulario |
| `js(code)` | Ejecuta JavaScript en esa pestaña y devuelve el resultado como texto |
| `click(label)` | Pulsa el último botón visible y activo con ese texto exacto |
| `run(item)` | Abre el formulario de un elemento, lo recorre y devuelve SUBMITTED o STUCK |

No necesitas Selenium, Playwright ni una extensión del navegador. Tampoco hace falta iniciar sesión desde el script: usa la sesión que ya tienes abierta en el navegador.

## Paso 1: Activa JavaScript desde Apple Events

Los navegadores Chromium bloquean que AppleScript ejecute JavaScript salvo que lo permitas. En Chrome, Comet, Brave y Edge el interruptor está en la barra de menús:

**View > Developer > Allow JavaScript from Apple Events**

Después, prueba desde una terminal. Cambia el nombre de la app por la tuya (`Comet`, `Brave Browser`, `Microsoft Edge`):

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

Deberías ver el título de la pestaña actual. Si te sale `Executing JavaScript through AppleScript is turned off`, el interruptor del menú sigue apagado. La primera vez, macOS también pregunta si tu terminal puede controlar el navegador. Pulsa Permitir, o actívalo después en **System Settings > Privacy & Security > Automation**.

## Paso 2: Encuentra la pestaña correcta por URL

No uses nunca "la pestaña activa". Vas a cambiar de pestaña mientras corre el script y el siguiente clic caerá en la página equivocada. Busca la pestaña por su URL:

```python
# form_driver.py (simplified on purpose)
import subprocess

APP = "Comet"                      # or "Google Chrome", "Brave Browser"
DOMAIN = "forms.example.com"       # the site your form lives on

def osa(script: str) -> str:
    r = subprocess.run(["osascript", "-e", script], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

def find_tab() -> str:
    windows = int(osa(f'tell application "{APP}" to count windows'))
    for w in range(1, windows + 1):
        tabs = int(osa(f'tell application "{APP}" to count tabs of window {w}'))
        for t in range(tabs, 0, -1):
            url = osa(f'tell application "{APP}" to get URL of tab {t} of window {w}')
            if DOMAIN in url:
                return f"tab {t} of window {w}"
    raise SystemExit(f"Open a tab on {DOMAIN} first")

TAB = find_tab()
```

`TAB` ahora es una referencia como `tab 8 of window 1`. Todos los comandos siguientes apuntan a esa pestaña, aunque esté en segundo plano.

## Paso 3: Ejecuta JavaScript y lee el paso

Los strings de AppleScript necesitan las barras invertidas y las comillas dobles escapadas. Escribe tu JavaScript con comillas simples y deja que una función auxiliar haga el escapado:

```python
# form_driver.py (continued)
def js(code: str) -> str:
    code = code.replace("\\", "\\\\").replace('"', '\\"')
    return osa(f'tell application "{APP}" to execute {TAB} javascript "{code}"')

def title() -> str:
    return osa(f'tell application "{APP}" to get title of {TAB}')

def page_text(limit: int = 2000) -> str:
    return js(f"document.body.innerText.slice(0, {limit})")

def open_url(url: str) -> None:
    osa(f'tell application "{APP}" to set URL of {TAB} to "{url}"')
```

La mayoría de los formularios de varios pasos ponen el nombre del paso en el título de la página, por ejemplo `Questions - Step 3 of 4`. Es la forma más barata de saber dónde estás. Si el tuyo no lo hace, lee un encabezado con `document.querySelector('h1').innerText`.

## Paso 4: Pulsa botones por su etiqueta visible

Busca el texto exacto del botón, salta los botones ocultos o desactivados y quédate con el último resultado. El último suele ser la acción principal al final del formulario, no una copia en una cabecera fija:

```python
# form_driver.py (continued)
def click(label: str) -> bool:
    result = js(f"""(() => {{
      const buttons = [...document.querySelectorAll('button')]
        .filter(b => b.innerText.trim() === '{label}' && !b.disabled && b.offsetParent);
      if (!buttons.length) return 'none';
      buttons[buttons.length - 1].click();
      return 'clicked';
    }})()""")
    return result == "clicked"
```

`element.click()` lanza un evento de clic normal, así que los formularios de React y Vue reaccionan igual que con tu ratón. Ojo con que la etiqueta sea exacta: "Submit" y "Submit CV" son botones distintos.

## Paso 5: Recorre el formulario y confirma

Ahora el bucle. Para cada elemento: abre la URL de su formulario, mira el título, pulsa el botón de ese paso y revisa la página después de cada clic.

```python
# form_driver.py (continued)
import json, sys, time

FORM_URL = "https://forms.example.com/apply/{item}"
SUBMIT_STEPS = ("Review",)              # titles where the button should be Submit
SUCCESS_TEXT = ("has been submitted", "Thank you")

def errors() -> str:
    return js("""[...document.querySelectorAll('[role=alert], [class*=error]')]
      .map(e => e.innerText.trim()).filter(Boolean).slice(0, 3).join(' | ')""")

def run(item: str) -> dict:
    open_url(FORM_URL.format(item=item))
    log = []
    for _ in range(12):                       # hard cap so it can never loop forever
        time.sleep(4)
        text = page_text()
        if any(s in text for s in SUCCESS_TEXT):
            return {"item": item, "result": "SUBMITTED", "log": log}
        step = title()
        label = "Submit" if any(s in step for s in SUBMIT_STEPS) else "Continue"
        clicked = click(label)
        log.append(f"{step[:40]} -> {label if clicked else 'no button'}")
        time.sleep(2)
        if err := errors():
            return {"item": item, "result": "STUCK", "error": err, "log": log}
    return {"item": item, "result": "STUCK", "log": log}

if __name__ == "__main__":
    for item in sys.argv[1:]:
        print(json.dumps(run(item)), flush=True)
```

Ejecútalo con una lista de elementos y guarda los resultados:

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

Deberías ver una línea por elemento:

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

Todo lo que quede en `STUCK` necesita que le eches un vistazo. El script nunca inventa una respuesta que no tiene.

## Paso 6: Rellena el primero a mano y automatiza el resto

![Diagrama: cuatro cajas de izquierda a derecha. Formulario 1 a mano, donde subes el archivo y respondes todas las preguntas. Luego la web guarda tu perfil, tu archivo y tus respuestas. Luego el script ejecuta los formularios 2 a N, que llegan ya rellenos, así que solo hace clic. Por último, results.jsonl recibe una línea por elemento.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

Esta es la parte que hace que todo el enfoque sea sencillo. Muchas webs guardan tu perfil, los archivos subidos y las respuestas habituales tras el primer envío, y te lo rellenan la siguiente vez. Entonces:

1. Haz tú el primer formulario (o con un agente mirando), con la subida de archivos y todas las preguntas.
2. Comprueba la página de confirmación.
3. Ejecuta el script con el resto. Cada formulario llega ya relleno y el script solo tiene que ir pulsando.

Si un formulario posterior trae una pregunta obligatoria nueva, la comprobación de errores del paso 5 la detecta y marca ese elemento como `STUCK` en vez de enviar algo a medias.

## Paso 7: Deja que un agente rellene el primer formulario y guarda sus fragmentos como scripts

El paso 6 dice que rellenes el primer formulario a mano. También puedes dárselo a un agente de IA en tu terminal (Claude Code, Codex) y sentarte a su lado. El agente usa la misma vía de `osascript`: lee el formulario, rellena cada campo con un fragmento corto de JavaScript y se detiene antes de Submit. Cada fragmento que funciona se convierte en un archivo de script, así que del formulario 2 en adelante todo corre como un bucle y no como una conversación.

![Diagrama: de izquierda a derecha. El agente lee los campos del formulario 1 con un fragmento de JavaScript. Rellena campos de texto, desplegables, etiquetas y secciones repetibles. Una persona adjunta el archivo y confirma el Submit. Los fragmentos que funcionaron se guardan como js.sh, fill.js y pick.sh. Luego los scripts ejecutan los formularios 2 a N en bucle.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 Un ejecutor que apunta a la pestaña por URL

Los agentes trabajan mejor con un comando pequeño que puedan llamar una y otra vez. Este ejecutor lee un archivo de JavaScript y lo corre en la pestaña cuya URL contiene el dominio de tu formulario, así que nunca cae en la pestaña equivocada:

```bash
# js.sh  (usage: ./js.sh snippet.js)
osascript - "$1" <<'AS'
on run argv
  set js to read POSIX file (item 1 of argv) as «class utf8»
  tell application "Comet"
    repeat with w in windows
      repeat with t in tabs of w
        if URL of t contains "forms.example.com" then return (execute t javascript js)
      end repeat
    end repeat
  end tell
end run
AS
```

Con el JavaScript en un archivo no hay que escapar ninguna comilla. Hazlo ejecutable con `chmod +x js.sh`.

### 7.2 Lee primero los campos del formulario

Antes de rellenar nada, lista todos los campos con su id, su tipo y si son obligatorios. Muchos constructores de formularios ponen la clave del campo en un `id` o en un atributo `formelement`:

```javascript
// list-fields.js
(() => [...document.querySelectorAll('input, textarea, [formelement]')]
  .map(e => [
    e.tagName,
    e.type || '',
    e.id || e.getAttribute('formelement') || e.name || '',
    e.required || e.classList.contains('required') ? 'REQ' : '',
  ].join(' | '))
  .join('\n'))()
```

```bash
./js.sh list-fields.js
```

Deberías ver una línea por campo, por ejemplo `INPUT | text | /candidate/firstName | REQ`. Esa lista es el plan para el resto del formulario. Los desplegables personalizados aparecen como elementos sin `input`, así que apunta sus ids aparte.

### 7.3 Rellena los campos de texto para que el framework se entere

Asignar `input.value = 'x'` cambia lo que ves, pero los formularios de Angular, React y Vue suelen guardar su propia copia del valor y no se enteran. Usa el setter nativo de value y lanza los eventos `input` y `change`, como haría una pulsación de tecla:

```javascript
// fill.js
(() => {
  const values = {
    'first-name': 'Alex',
    'last-name': 'Example',
    'city': 'Sample City',
  };
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  return Object.entries(values).map(([id, value]) => {
    const el = document.getElementById(id);
    el.focus();
    setValue.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur();
    return `${id}=${el.value}`;
  }).join('\n');
})()
```

Para un `textarea`, usa `HTMLTextAreaElement.prototype`. Si un campo sigue diciendo que está vacío después de esto, seguramente es un cuadro de autocompletado que quiere pulsaciones de tecla reales. Mira [Lo que salió mal al principio](#what-went-wrong-first).

### 7.4 Elige una opción en un desplegable personalizado

Los desplegables modernos no son elementos `select`. Son un botón que abre una capa con un cuadro de búsqueda y una lista. El patrón siempre son los mismos tres movimientos: pulsar el disparador, escribir en el cuadro de búsqueda de la capa y pulsar la opción con el texto exacto. Sepáralo en tres llamadas con una pausa corta, porque la capa necesita un momento para renderizarse:

```bash
# pick.sh  (usage: ./pick.sh <dropdown id> "<option text>")
ID="$1"; TEXT="$2"
printf '(() => { document.getElementById("%s").click(); return "open"; })()' "$ID" > /tmp/open.js
./js.sh /tmp/open.js; sleep 0.8

printf '(() => {
  const box = document.querySelector(".cdk-overlay-pane input[type=search]");
  if (!box) return "no search";
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  set.call(box, "%s");
  box.dispatchEvent(new Event("input", { bubbles: true }));
  return "typed";
})()' "$TEXT" > /tmp/search.js
./js.sh /tmp/search.js; sleep 0.8

printf '(() => {
  const options = [...document.querySelectorAll("[role=option], [role=treeitem]")];
  const match = options.find(o => o.innerText.trim() === "%s");
  if (!match) return "NO MATCH: " + options.map(o => o.innerText.trim()).join(" | ");
  match.click();
  return "picked";
})()' "$TEXT" > /tmp/pick.js
./js.sh /tmp/pick.js
```

```bash
./pick.sh country "Sample Country"
```

Deberías ver `picked`. Si ves `NO MATCH`, la salida lista las opciones reales, así que puedes reintentar con el texto exacto. El selector `.cdk-overlay-pane` sirve para capas al estilo Angular Material. Para otras bibliotecas, abre el desplegable una vez y mira la página para encontrar la clase de la capa.

### 7.5 Añade etiquetas con Enter

Los campos de habilidades o palabras clave suelen ser chips: escribes una palabra y pulsas Enter para convertirla en etiqueta. Un keydown de Enter sintético basta para la mayoría:

```javascript
// tags.js
(() => {
  const el = document.getElementById('skills');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  for (const tag of ['TypeScript', 'Python', 'SQL']) {
    set.call(el, tag);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
  }
  return el.closest('[formelement], form').innerText;
})()
```

Lee el texto devuelto para confirmar que aparecen todas las etiquetas.

### 7.6 Rellena secciones repetibles: Add, rellenar, Save, verificar

Educación, experiencia laboral e idiomas suelen ser listas. Cada entrada es el mismo bucle pequeño:

1. Pulsa el botón **Add** de esa sección.
2. Lista los campos nuevos con `list-fields.js`. Solo aparecen después de Add.
3. Rellénalos con `fill.js` y `pick.sh`.
4. Pulsa **Save** para esa entrada.
5. Lee el texto de la sección para comprobar que la entrada está.

Las fechas son la trampa habitual. Lee primero el `placeholder` del campo (por ejemplo `mm/dd/yyyy`) y escribe la fecha exactamente en ese formato. Si la vista de lista oculta un valor, por ejemplo la fecha de inicio de un trabajo actual, abre la entrada con Edit y vuelve a leer los campos antes de fiarte.

### 7.7 Revisa todos los campos obligatorios antes de Submit

La mayoría de las bibliotecas de formularios marcan los campos con `ng-invalid`, `aria-invalid="true"` o una clase de error. Lista los inválidos:

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

Lo que quieres ver es `all valid`. A veces salen elementos contenedores aunque su input interno esté bien, así que revísalos a mano una vez.

### 7.8 Lo que el agente no puede hacer por ti

- **Adjuntar el archivo.** Los navegadores solo abren el selector de archivos ante un gesto real del usuario. Un `click()` de JavaScript sobre un input de archivo no hace nada, y es a propósito. O adjuntas tú el archivo una vez, o dejas que el agente envíe un clic de ratón real, lo que requiere permiso de Accesibilidad para tu terminal.
- **Dar por hecho que Accesibilidad seguirá activada.** macOS puede quitarle el permiso de Accesibilidad a la terminal, por ejemplo tras una actualización. Entonces los clics reales no hacen nada, sin avisar, y quizá se abra System Settings. La vía de JavaScript sigue funcionando, porque usa Automatización, no Accesibilidad.
- **Pulsar el Submit final sin ti.** Enviar suele ser definitivo. Pídele al agente que pare con el formulario completo, míralo tú y di "submit" solo entonces. Un buen agente se negará a enviar por su cuenta de todos modos.

### 7.9 De una conversación a un bucle

Cuando el primer formulario está hecho, tienes `js.sh`, `fill.js`, `pick.sh`, `tags.js` y `check.js`, todos probados en el formulario real. Para cada formulario posterior, el trabajo se reduce a un script corto: ejecuta `list-fields.js`, ejecuta `fill.js` con los valores de ese formulario, ejecuta `pick.sh` para cada desplegable, ejecuta `check.js` y para a que tú lo revises. Si la web guardó tu perfil, la mayoría de esos campos ya están rellenos y el bucle del paso 5 solo va pulsando.

## Lo que salió mal al principio

No empecé con este script. El primer intento usó automatización de accesibilidad: leer el árbol de accesibilidad de la ventana y pulsar elementos uno a uno. Funcionó con enlaces y botones simples, y fue un suplicio con el resto.

- **El selector de archivos no se abría.** Los navegadores solo abren el selector de archivos ante un gesto real del usuario. Las pulsaciones sintéticas de accesibilidad y el `click()` de JavaScript sobre un `input type=file` se ignoran a propósito. La solución para la primera subida fue un clic de ratón real, seguido de `Cmd+Shift+G` en el panel de abrir de macOS para escribir la ruta del archivo.
- **Los cuadros de autocompletado rechazaban los valores pegados.** Asignar el valor de un campo de texto directamente mostraba el texto, pero el formulario decía "Please enter an employer" al pulsar Continue. Esos campos solo aceptan pulsaciones de tecla reales, porque el framework escucha eventos de entrada. Escribir el valor con eventos de tecla reales lo arregló.
- **Un elemento de menú coincidió con lo que no era.** Busqué una opción de desplegable titulada "2024" en toda la app. Coincidió con una entrada del menú History del navegador, que cargó un artículo antiguo en la pestaña del formulario y tiró a la basura el formulario a medio rellenar. Lección: limita siempre las búsquedas a la página, o trabaja a través del DOM, nunca en toda la app.
- **El usuario cambió de pestaña a mitad de la ejecución.** La primera versión apuntaba a "la pestaña activa de la ventana frontal". Funcionó hasta que cambié a otra pestaña. Encontrar la pestaña por URL (paso 2) lo arregló para siempre.

Cuando el primer formulario estuvo hecho a mano y la web ya había guardado el perfil, la vía de JavaScript llevaba cada formulario restante desde el principio hasta la confirmación en menos de un minuto.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| El formulario pide subir un archivo cada vez | `click()` no puede abrir el selector de archivos | Súbelo una vez a mano. La mayoría de las webs guardan el archivo en tu perfil para los siguientes formularios |
| La sesión caduca a mitad del lote | El título cambia a una página de inicio de sesión y ningún botón coincide | Inicia sesión de nuevo en el navegador y relanza solo los elementos `STUCK` |
| El texto del botón cambia según la página | `click()` devuelve `none` y el bucle se atasca | Pasa una lista de etiquetas, o compara con `startsWith` |
| El formulario se abre en una pestaña nueva | `TAB` sigue apuntando a la antigua | Abre la URL del formulario directamente con `set URL`, como hace el script |
| Varias pestañas del mismo dominio | `find_tab()` se queda con la última que ve | Cierra las sobrantes, o compara con un prefijo de URL más largo |
| Cambias de idea a mitad del lote | Los elementos siguen en orden | Mata el script, edita la lista y relánzalo. Los terminados ya están en `results.jsonl` |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | El interruptor de Developer está apagado | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | La terminal no tiene permiso de Automatización | System Settings > Privacy & Security > Automation, y permite tu terminal |
| JavaScript no devuelve nada | El código devolvió `undefined`, o la página seguía cargando | Devuelve un string de forma explícita y espera más tras abrir una URL |
| `Expected end of line` de osascript | Una comilla doble o una barra invertida sin escapar | Usa comillas simples en el JS y la función `js()` |
| Los clics funcionan pero el formulario dice que un campo está vacío | El campo ignora los valores asignados por código | Escribe ese campo una vez con pulsaciones reales, o rellénalo a mano en el primer formulario |
| El script hizo clic en la pestaña equivocada | Apuntaba a la pestaña activa | Usa `find_tab()` por URL |
| Los clics reales no hacen nada y se abre System Settings | La terminal perdió el permiso de Accesibilidad | Vuelve a activarlo en Privacy & Security > Accessibility, o adjunta tú el archivo |
| `NO MATCH` en `pick.sh` | El texto de la opción no coincide con lo que escribiste | Copia el texto exacto de las opciones listadas |

## Seguridad

- **Apaga el interruptor cuando termines.** "Allow JavaScript from Apple Events" permite que cualquier app de tu Mac que pueda enviar Apple events ejecute código en tus pestañas con sesión iniciada. Déjalo activado solo mientras lo necesites.
- **Mantén los datos personales fuera del script.** Deja que el perfil guardado en la web tenga tu teléfono, tu dirección y tus respuestas. El script solo debe pulsar botones, no cargar con tus datos.
- **Confirma antes del primer envío.** Enviar un formulario suele ser definitivo. Revisa el primero tú mismo y luego deja correr el lote.
- **Pon tope a cada bucle.** El script se detiene tras 12 pasos por elemento y ante cualquier error visible. Un bucle descontrolado sobre un botón de envío es como acabas mandando lo mismo diez veces.
- **Respeta los términos de la web.** Automatizar tus propios envíos repetitivos a velocidad humana no tiene nada que ver con hacer scraping o envíos masivos. Mantén el ritmo lento y la lista corta.

## Si usas un agente de IA para esto

Un agente en tu terminal (Claude Code, Codex, Cursor) puede escribir y ejecutar este script por ti. Dale los límites desde el principio:

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

Dos cosas importan sobre todo cuando lo ejecuta un agente. Primero, dile que nunca busque en menús de toda la app, solo en la página. Segundo, lanza el lote en segundo plano y pídele que lea `results.jsonl` cuando quieras saber cómo va, en vez de mirar la pantalla.

## Preguntas frecuentes

### ¿Puede AppleScript ejecutar JavaScript en Google Chrome?

Sí. `tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` funciona en cuanto activas View > Developer > Allow JavaScript from Apple Events. El mismo comando sirve en Comet, Brave y Microsoft Edge.

### ¿Funciona en Safari?

Safari tiene su propio comando, `do JavaScript "..." in document 1`, y necesita Develop > Allow JavaScript from Apple Events. La búsqueda de pestaña y el bucle de esta guía se adaptan con cambios pequeños.

### ¿Por qué no usar Playwright o Selenium?

Arrancan un perfil de navegador aparte, así que tienes que volver a iniciar sesión y puedes toparte con comprobaciones anti-bots. AppleScript maneja el navegador que ya usas, con tu sesión de siempre, y eso es más simple para un lote personal corto.

### ¿Puede un agente de IA rellenar un formulario la primera vez?

Sí, campo por campo. Lista los campos con un fragmento de JavaScript, rellena los de texto con el setter nativo y eventos input, elige las opciones de los desplegables a través de la capa y se detiene antes de Submit. Los archivos los adjuntas tú y el envío lo confirmas tú.

### ¿Puede el script subir archivos?

Por sí solo no. Los navegadores solo abren el selector de archivos ante un gesto real del usuario. Sube el archivo una vez a mano, o usa un clic de ratón real y escribe la ruta en el panel de abrir.

### ¿Es seguro dejar activado "Allow JavaScript from Apple Events"?

Es más seguro apagado. Mientras está activado, cualquier app que pueda enviar Apple events puede ejecutar JavaScript en tus pestañas con sesión iniciada. Actívalo para el lote y apágalo después.

### ¿Cómo sé que un envío de verdad salió bien?

Busca el texto de confirmación de la web tras el último clic y revisa después la página de "mis envíos" del propio sitio. El script marca SUBMITTED solo cuando aparece el texto de confirmación.

## Siguientes pasos

- Si quieres que un agente llame a un servicio sin pasar por el navegador, mira [cómo darle a un agente de IA un script envoltorio de API en vez de MCP](/blogs/ai-agent-api-wrapper-script-no-mcp).
- Para un caso real en el que a la API le faltaba una función y un plan B con el navegador cubrió el hueco, lee [el plan B con navegador para App Store Connect](/blogs/app-store-connect-api-iap-territories-browser-fallback).
- Para ejecutar una tarea repetitiva con horario en vez de a mano, mira [la automatización de correos diarios con Codex](/blogs/codex-daily-email-automation).

Si quieres enseñarle este tipo de automatización a alguien, [Subclip](subclip:inline-record-automation) puede grabar la ejecución con zoom automático en cada clic.
