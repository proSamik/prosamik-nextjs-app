---
title: Browser-Formulare auf dem Mac automatisieren mit AppleScript und JavaScript (Chrome, Comet, Brave)
seoTitle: Browser-Formulare auf dem Mac mit AppleScript automatisieren
description: Steuere mehrstufige Webformulare in deinem eingeloggten Chrome- oder Comet-Tab per Terminal: mit AppleScript, etwas JavaScript und einer Python-Schleife.
category: Developer-Tools
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: browser formulare automatisieren mac applescript
keywords: [applescript javascript chrome ausführen, webformulare automatisieren mac, comet browser automatisierung, chrome applescript tab, javascript von apple events erlauben, mehrstufiges formular skript, ki agent browser automatisierung mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip nimmt deinen Bildschirm mit automatischem Zoom auf. So kannst du eine Automatisierung wie diese mitschneiden und daraus eine kurze Demo machen.
rankizzBlurb: Rankizz zeigt dir, ob Entwickler-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Du kannst ein mehrstufiges Webformular in deinem eigenen Browser steuern, in dem Tab, in dem du schon eingeloggt bist, und zwar aus dem Terminal unter macOS. Chromium-Browser auf dem Mac (Chrome, Comet, Brave, Edge, Arc) nehmen AppleScript-Befehle entgegen, die eine URL in einem Tab öffnen, seinen Titel lesen und JavaScript darin ausführen. Dazu eine kurze Python-Schleife, und du hast ein Skript, das sich durch jeden Schritt klickt (Weiter, Absenden), die Bestätigungsseite prüft und sofort stoppt, sobald etwas komisch aussieht.

Dieser Guide ist für Entwickler, die dasselbe Formular immer wieder ausfüllen müssen: zum Beispiel Bewerbungen auf mehrere Stellen derselben Karriereseite, die gleiche Support-Anfrage für eine Liste von Artikeln oder ein internes Formular pro Datensatz. Er basiert auf einem echten Lauf: Ich habe einen KI-Coding-Agenten in meinem eigenen Comet-Browser eine Reihe von Bewerbungen auf einer Karriereseite abschicken lassen. Der Code unten ist die bereinigte, allgemeine Version dieses Skripts. Er nutzt Platzhalter-URLs und -Labels, nie echte Kontodaten.

![Diagramm: In der oberen Reihe schickt ein Terminal mit form_driver.py Befehle über osascript mit execute javascript an deinen eingeloggten Tab in Chrome, Comet oder Brave. In der unteren Reihe die Schleife für jeden Eintrag: 1, Formular-URL öffnen. 2, Tab-Titel lesen, um den aktuellen Schritt zu erkennen. 3, auf Weiter oder Absenden klicken. 4, Seitentext prüfen. Steht der Bestätigungstext da, wird der Eintrag als SUBMITTED markiert. Erscheint ein Fehler oder sind 12 Schritte vorbei, heißt er STUCK. Sonst geht die Schleife zurück zum Titel für den nächsten Schritt.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## Kurze Antwort

1. Aktiviere in deinem Chromium-Browser **Ansicht > Entwickler > Allow JavaScript from Apple Events** (je nach Spracheinstellung des Browsers heißt der Menüpunkt anders).
2. Finde den Tab per AppleScript über die URL, damit du nie im falschen Tab landest.
3. Führe JavaScript in diesem Tab mit `execute ... javascript` aus und lies `document.title`, um zu wissen, in welchem Schritt du bist.
4. Klicke den sichtbaren, aktiven Button mit genau diesem Label (Weiter, Absenden) und warte kurz.
5. Lies nach jedem Klick den Seitentext. Brich bei einer Fehlermeldung ab und werte nur dann etwas als Erfolg, wenn der Bestätigungstext da ist.

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Rechner | MacBook, macOS 27 |
| Browser | Comet (Chromium-basiert). Dieselben Befehle laufen in Google Chrome, Brave und Microsoft Edge |
| Sprache | Python 3 (nur Standardbibliothek) plus `osascript` |
| Formular | Eine Karriereseite mit 4 bis 5 Schritten: Lebenslauf hinzufügen, Profil, optionale Angaben, Fragen, Prüfen und Absenden |
| Wer es steuert | Ein KI-Coding-Agent im Terminal, der das Skript geschrieben und ausgeführt hat |

## So funktioniert die Schleife

Das Ganze ist eine Schleife um fünf kleine Funktionen:

| Funktion | Was sie macht |
| --- | --- |
| `osa(script)` | Führt ein AppleScript aus und gibt dessen Ausgabe zurück |
| `find_tab()` | Findet den Tab, dessen URL zur Domain deines Formulars gehört |
| `js(code)` | Führt JavaScript in diesem Tab aus und gibt das Ergebnis als Text zurück |
| `click(label)` | Klickt den letzten sichtbaren, aktiven Button mit genau diesem Text |
| `run(item)` | Öffnet das Formular für einen Eintrag, geht es Schritt für Schritt durch und meldet SUBMITTED oder STUCK |

Du brauchst weder Selenium noch Playwright noch eine Browser-Erweiterung. Und du musst dich nicht im Skript einloggen: Es nutzt die Browser-Sitzung, die du schon hast.

## Schritt 1: JavaScript von Apple Events erlauben

Chromium-Browser blockieren standardmäßig, dass AppleScript JavaScript ausführt. In Chrome, Comet, Brave und Edge findest du den Schalter in der Menüleiste:

**Ansicht > Entwickler > Allow JavaScript from Apple Events**

Teste es dann im Terminal. Ersetze den App-Namen durch deinen (`Comet`, `Brave Browser`, `Microsoft Edge`):

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

Du solltest den Titel des aktuellen Tabs sehen. Bekommst du `Executing JavaScript through AppleScript is turned off`, ist der Menüschalter noch aus. Beim ersten Mal fragt macOS außerdem, ob dein Terminal den Browser steuern darf. Klick auf Erlauben, oder aktiviere es später unter **Systemeinstellungen > Datenschutz & Sicherheit > Automation**.

## Schritt 2: Den richtigen Tab über die URL finden

Nimm nie "den aktiven Tab". Du wechselst während des Laufs garantiert mal den Tab, und der nächste Klick landet auf der falschen Seite. Such den Tab stattdessen über seine URL:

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

`TAB` ist jetzt eine Referenz wie `tab 8 of window 1`. Jeder spätere Befehl zielt auf diesen Tab, auch wenn er im Hintergrund liegt.

## Schritt 3: JavaScript ausführen und den Schritt lesen

In AppleScript-Strings müssen Backslashes und doppelte Anführungszeichen escaped werden. Schreib dein JavaScript in einfache Anführungszeichen und lass das einen Helfer erledigen:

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

Die meisten mehrstufigen Formulare schreiben den Schrittnamen in den Seitentitel, zum Beispiel `Questions - Step 3 of 4`. Das ist der billigste Weg, um zu wissen, wo du gerade bist. Falls deins das nicht tut, lies eine Überschrift mit `document.querySelector('h1').innerText`.

## Schritt 4: Buttons über ihr sichtbares Label klicken

Such nach dem exakten Button-Text, überspring versteckte oder deaktivierte Buttons und nimm den letzten Treffer. Der letzte ist meist die Hauptaktion unten im Formular und nicht eine Kopie in einer fixierten Kopfzeile:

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

`element.click()` löst ein normales Klick-Event aus, deshalb reagieren React- und Vue-Formulare genauso darauf wie auf deine Maus. Achte darauf, dass das Label exakt stimmt. "Submit" und "Submit CV" sind verschiedene Buttons.

## Schritt 5: Das Formular durchlaufen und bestätigen

Jetzt die Schleife. Für jeden Eintrag: Formular-URL öffnen, Titel anschauen, den Button für diesen Schritt klicken und nach jedem Klick die Seite prüfen.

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

Lass es für eine Liste von Einträgen laufen und speichere die Ergebnisse:

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

Du siehst pro Eintrag eine Zeile:

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

Alles, was `STUCK` ist, muss sich ein Mensch ansehen. Das Skript rät nie eine Antwort, die es nicht hat.

## Schritt 6: Das erste Formular von Hand ausfüllen, den Rest automatisieren

![Diagramm: vier Kästen von links nach rechts. Formular 1 von Hand, bei dem du die Datei hochlädst und jede Frage beantwortest. Dann speichert die Seite dein Profil, die Datei und die Antworten. Dann läuft das Skript für Formular 2 bis N, die schon vorausgefüllt ankommen, sodass es nur noch klickt. Am Ende bekommt results.jsonl eine Zeile pro Eintrag.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

Das ist der Teil, der den ganzen Ansatz so einfach macht. Viele Seiten speichern nach der ersten Einreichung dein Profil, hochgeladene Dateien und Standardantworten und füllen sie beim nächsten Mal vor. Also:

1. Füll das erste Formular selbst aus (oder mit einem Agenten, der dir zuschaut), inklusive Datei-Uploads und aller Fragen.
2. Prüf die Bestätigungsseite.
3. Lass das Skript für den Rest laufen. Jedes Formular kommt jetzt vorausgefüllt an, und das Skript muss nur noch durchklicken.

Hat ein späteres Formular eine neue Pflichtfrage, fängt die Fehlerprüfung aus Schritt 5 das ab und markiert den Eintrag als `STUCK`, statt etwas halb Ausgefülltes abzuschicken.

## Schritt 7: Einen Agenten das erste Formular ausfüllen lassen und seine Snippets als Skripte speichern

Schritt 6 sagt, du sollst das erste Formular von Hand ausfüllen. Du kannst es aber auch einem KI-Agenten im Terminal (Claude Code, Codex) geben und daneben sitzen. Der Agent nimmt denselben `osascript`-Weg: Er liest das Formular, füllt jedes Feld mit einem kleinen JavaScript-Snippet und hält vor dem Absenden an. Jedes Snippet, das funktioniert, wird zur Skriptdatei, sodass Formular 2 und alle weiteren als Schleife laufen statt als Gespräch.

![Diagramm: von links nach rechts. Der Agent liest die Felder von Formular 1 mit einem JavaScript-Snippet. Er füllt Textfelder, Dropdowns, Tags und wiederholbare Abschnitte. Ein Mensch hängt die Datei an und bestätigt das Absenden. Die Snippets, die funktioniert haben, werden als js.sh, fill.js und pick.sh gespeichert. Dann laufen die Skripte für Formular 2 bis N als Schleife.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 Ein Runner, der den Tab über die URL findet

Agenten arbeiten am besten mit einem kleinen Befehl, den sie immer wieder aufrufen können. Dieser Runner liest eine JavaScript-Datei und führt sie in dem Tab aus, dessen URL die Domain deines Formulars enthält, also nie im falschen Tab:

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

Wenn das JavaScript in einer Datei liegt, musst du gar nichts escapen. Mach das Skript mit `chmod +x js.sh` ausführbar.

### 7.2 Erst die Felder des Formulars auslesen

Liste vor dem Ausfüllen jedes Feld mit id, Typ und Pflichtstatus auf. Viele Formular-Builder legen den Feldschlüssel in einem `id`- oder `formelement`-Attribut ab:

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

Du solltest eine Zeile pro Feld sehen, zum Beispiel `INPUT | text | /candidate/firstName | REQ`. Diese Liste ist dein Plan für den Rest des Formulars. Eigene Dropdowns tauchen als Elemente ohne `input` auf, notier ihre ids also separat.

### 7.3 Textfelder so füllen, dass das Framework es merkt

`input.value = 'x'` zu setzen ändert, was du siehst, aber Angular-, React- und Vue-Formulare führen oft eine eigene Kopie des Werts und bekommen davon nichts mit. Nimm den nativen Value-Setter und feuere `input`- und `change`-Events, so wie es ein Tastendruck tun würde:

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

Bei einer `textarea` nimmst du stattdessen `HTMLTextAreaElement.prototype`. Wenn ein Feld danach immer noch als leer gilt, ist es wahrscheinlich ein Autocomplete-Feld, das echte Tastenanschläge will. Siehe [Was zuerst schiefging](#what-went-wrong-first).

### 7.4 Eine Option in einem Custom-Dropdown wählen

Moderne Dropdowns sind keine `select`-Elemente. Sie sind ein Button, der ein Overlay mit Suchfeld und Liste öffnet. Das Muster ist immer dasselbe, drei Schritte: den Trigger klicken, ins Suchfeld des Overlays tippen, die Option mit dem exakten Text klicken. Teil es in drei Aufrufe mit kurzer Pause, weil das Overlay einen Moment zum Rendern braucht:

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

Du solltest `picked` sehen. Bei `NO MATCH` listet die Ausgabe die echten Optionen, dann kannst du es mit dem exakten Text nochmal versuchen. Der Selektor `.cdk-overlay-pane` passt zu Overlays im Angular-Material-Stil. Bei anderen Bibliotheken öffnest du das Dropdown einmal und schaust dir die Seite an, um die Klasse des Overlays zu finden.

### 7.5 Tags mit Enter hinzufügen

Felder für Skills oder Keywords sind oft Chip-Inputs: Du tippst ein Wort und drückst Enter, damit daraus ein Tag wird. Ein synthetisches Enter-Keydown reicht für die meisten:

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

Lies den zurückgegebenen Text, um zu prüfen, dass jedes Tag auftaucht.

### 7.6 Wiederholbare Abschnitte füllen: Hinzufügen, ausfüllen, Speichern, prüfen

Ausbildung, Berufserfahrung und Sprachen sind meist Listen. Jeder Eintrag ist dieselbe kleine Schleife:

1. Klick auf den **Hinzufügen**-Button dieses Abschnitts.
2. Liste die neuen Felder mit `list-fields.js` auf. Sie erscheinen erst nach dem Hinzufügen.
3. Füll sie mit `fill.js` und `pick.sh`.
4. Klick für diesen Eintrag auf **Speichern**.
5. Lies den Text des Abschnitts, um zu prüfen, dass der Eintrag da ist.

Datumsfelder sind die übliche Falle. Lies zuerst den `placeholder` des Felds (zum Beispiel `mm/dd/yyyy`) und tippe das Datum exakt in diesem Format. Zeigt die Listenansicht einen Wert nicht an, etwa das Startdatum einer aktuellen Stelle, öffne den Eintrag mit Bearbeiten und lies die Felder zurück, bevor du dich darauf verlässt.

### 7.7 Vor dem Absenden jedes Pflichtfeld prüfen

Die meisten Formular-Bibliotheken markieren Felder mit `ng-invalid`, `aria-invalid="true"` oder einer Fehlerklasse. Liste die ungültigen auf:

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

Du willst `all valid` sehen. Manchmal tauchen Wrapper-Elemente auf, obwohl das innere Input in Ordnung ist. Die prüfst du einmal von Hand.

### 7.8 Was der Agent nicht für dich erledigen kann

- **Die Datei anhängen.** Browser öffnen einen Dateidialog nur bei einer echten Nutzergeste. Ein JavaScript-`click()` auf ein File-Input tut absichtlich nichts. Hänge die Datei entweder einmal selbst an, oder lass den Agenten einen echten Mausklick senden, wofür dein Terminal die Bedienungshilfen-Berechtigung braucht.
- **Sich darauf verlassen, dass Bedienungshilfen an bleiben.** macOS kann die Bedienungshilfen-Berechtigung des Terminals ausschalten, zum Beispiel nach einem Update. Dann tun echte Klicks stillschweigend nichts, und eventuell poppen die Systemeinstellungen auf. Der JavaScript-Weg läuft weiter, weil er Automation nutzt, nicht Bedienungshilfen.
- **Das finale Absenden ohne dich auslösen.** Absenden ist meist endgültig. Lass den Agenten mit fertig ausgefülltem Formular anhalten, schau es dir selbst an und sag erst dann "submit". Ein guter Agent-Setup weigert sich ohnehin, von allein abzusenden.

### 7.9 Vom Gespräch zur Schleife

Wenn das erste Formular fertig ist, hast du `js.sh`, `fill.js`, `pick.sh`, `tags.js` und `check.js`, alle am echten Formular getestet. Für jedes weitere Formular wird die Arbeit zu einem kurzen Skript: `list-fields.js` ausführen, `fill.js` mit den Werten dieses Formulars ausführen, `pick.sh` für jedes Dropdown ausführen, `check.js` ausführen und für deine Prüfung anhalten. Hat die Seite dein Profil gespeichert, sind die meisten Felder schon gefüllt, und die Schleife aus Schritt 5 klickt nur noch durch.

## Was zuerst schiefging

Ich bin nicht gleich mit diesem Skript gestartet. Der erste Versuch nutzte Bedienungshilfen-Automatisierung: den Accessibility-Baum des Fensters lesen und Elemente einzeln drücken. Bei Links und einfachen Buttons klappte das, beim Rest war es mühsam.

- **Der Dateidialog ging nicht auf.** Browser öffnen einen Dateiauswahldialog nur bei einer echten Nutzergeste. Synthetische Accessibility-Klicks und ein JavaScript-`click()` auf ein `input type=file` werden absichtlich ignoriert. Beim ersten Upload half ein echter Mausklick, danach `Cmd+Shift+G` im macOS-Öffnen-Dialog, um den Dateipfad einzutippen.
- **Autocomplete-Felder lehnten eingefügte Werte ab.** Den Wert eines Textfelds direkt zu setzen zeigte zwar den Text, aber das Formular meldete bei Weiter "Please enter an employer". Solche Felder akzeptieren nur echte Tastenanschläge, weil das Framework auf Input-Events hört. Den Wert mit echten Key-Events zu tippen löste das.
- **Ein Menüeintrag passte auf das Falsche.** Ich suchte in der ganzen App nach einer Dropdown-Option namens "2024". Das traf einen Eintrag im Verlauf-Menü des Browsers, der einen alten Artikel in den Formular-Tab lud und das halb ausgefüllte Formular wegwarf. Lehre: Such immer nur innerhalb der Seite oder arbeite über das DOM, nie über die ganze App.
- **Der Nutzer wechselte mitten im Lauf den Tab.** Die frühe Version zielte auf "den aktiven Tab des vordersten Fensters". Das ging gut, bis ich zu einem anderen Tab wechselte. Den Tab über die URL zu finden (Schritt 2) hat das endgültig gelöst.

Sobald das erste Formular von Hand erledigt war und die Seite das Profil gespeichert hatte, brachte der JavaScript-Weg jedes weitere Formular in unter einer Minute von Anfang bis zur Bestätigungsseite.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Formular braucht jedes Mal einen Datei-Upload | `click()` kann den Dateidialog nicht öffnen | Einmal von Hand hochladen. Die meisten Seiten behalten die Datei in deinem Profil für spätere Formulare |
| Sitzung läuft mitten im Batch ab | Der Titel wechselt zu einer Login-Seite, kein Button passt | Im Browser neu einloggen, dann nur die `STUCK`-Einträge nochmal laufen lassen |
| Button-Text unterscheidet sich je Seite | `click()` gibt `none` zurück und die Schleife hängt | Eine Liste von Labels übergeben oder mit `startsWith` matchen |
| Formular öffnet sich in einem neuen Tab | `TAB` zeigt weiter auf den alten | Die Formular-URL direkt mit `set URL` öffnen, wie es das Skript tut |
| Mehrere Tabs auf derselben Domain | `find_tab()` nimmt den letzten, den es sieht | Die überzähligen schließen oder ein längeres URL-Präfix matchen |
| Du überlegst es dir mitten im Batch anders | Die Einträge laufen der Reihe nach weiter | Skript abbrechen, Liste anpassen, neu starten. Fertige Einträge stehen schon in `results.jsonl` |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | Der Entwickler-Schalter ist aus | Ansicht > Entwickler > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | Dem Terminal fehlt die Automation-Berechtigung | Systemeinstellungen > Datenschutz & Sicherheit > Automation, dein Terminal erlauben |
| JavaScript liefert nichts zurück | Der Code hat `undefined` zurückgegeben, oder die Seite lud noch | Explizit einen String zurückgeben und nach dem Öffnen einer URL länger warten |
| `Expected end of line` von osascript | Ein Anführungszeichen oder Backslash wurde nicht escaped | Einfache Anführungszeichen im JS und den `js()`-Helfer nutzen |
| Klicks funktionieren, aber das Formular meldet ein leeres Feld | Das Feld ignoriert programmatisch gesetzte Werte | Das Feld einmal mit echten Tastenanschlägen tippen oder im ersten Formular von Hand füllen |
| Skript hat im falschen Tab geklickt | Zielte auf den aktiven Tab | `find_tab()` über die URL nutzen |
| Echte Klicks tun nichts und die Systemeinstellungen öffnen sich | Dem Terminal fehlt die Bedienungshilfen-Berechtigung | In Datenschutz & Sicherheit > Bedienungshilfen wieder aktivieren oder die Datei selbst anhängen |
| `NO MATCH` von `pick.sh` | Der Optionstext weicht von deinem Tipp ab | Den exakten Text aus den aufgelisteten Optionen kopieren |

## Sicherheit

- **Schalte den Schalter wieder aus, wenn du fertig bist.** "Allow JavaScript from Apple Events" erlaubt jeder App auf deinem Mac, die Apple Events senden kann, Code in deinen eingeloggten Tabs auszuführen. Lass ihn nur an, solange du ihn brauchst.
- **Halte persönliche Daten aus dem Skript raus.** Lass das gespeicherte Profil der Seite deine Telefonnummer, Adresse und Antworten halten. Das Skript soll nur Buttons klicken und nicht deine Daten herumtragen.
- **Bestätige vor dem ersten Absenden.** Ein Formular abzusenden ist meist endgültig. Prüf das erste selbst, dann lass den Batch laufen.
- **Begrenze jede Schleife.** Das Skript hält pro Eintrag nach 12 Schritten an und bei jedem sichtbaren Fehler. Eine außer Kontrolle geratene Schleife auf einem Absenden-Button schickt dieselbe Sache zehnmal ab.
- **Respektiere die Nutzungsbedingungen der Seite.** Deine eigenen, sich wiederholenden Einreichungen im menschlichen Tempo zu automatisieren ist etwas ganz anderes als Scraping oder Massenversand. Bleib langsam und halte die Liste klein.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent in deinem Terminal (Claude Code, Codex, Cursor) kann dieses Skript für dich schreiben und ausführen. Gib ihm die Grenzen gleich zu Anfang mit:

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

Zwei Dinge sind am wichtigsten, wenn ein Agent das ausführt. Erstens: Sag ihm, dass er nie Menüs in der ganzen App durchsuchen soll, nur die Seite. Zweitens: Lass den Batch im Hintergrund laufen und bitte den Agenten, `results.jsonl` zu lesen, wenn du den Fortschritt wissen willst, statt auf den Bildschirm zu starren.

## Häufige Fragen

### Kann AppleScript JavaScript in Google Chrome ausführen?

Ja. `tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` funktioniert, sobald du Ansicht > Entwickler > Allow JavaScript from Apple Events aktivierst. Derselbe Befehl läuft in Comet, Brave und Microsoft Edge.

### Funktioniert das auch in Safari?

Safari hat einen eigenen Befehl, `do JavaScript "..." in document 1`, und braucht Entwickler > Allow JavaScript from Apple Events. Die Tab-Suche und die Schleife aus diesem Guide lassen sich mit kleinen Änderungen übernehmen.

### Warum nicht Playwright oder Selenium?

Die starten ein separates Browserprofil, du musst dich also neu einloggen und läufst eventuell in Bot-Checks. AppleScript steuert den Browser, den du ohnehin nutzt, mit deiner bestehenden Sitzung. Das ist für einen kurzen, persönlichen Batch einfacher.

### Kann ein KI-Agent ein Formular beim ersten Mal ausfüllen?

Ja, Feld für Feld. Er listet die Felder mit einem JavaScript-Snippet auf, füllt Textfelder mit dem nativen Value-Setter und Input-Events, wählt Dropdown-Optionen über das Overlay und hält vor dem Absenden an. Dateien hängst du an und das Absenden bestätigst du selbst.

### Kann das Skript Dateien hochladen?

Nicht von allein. Browser öffnen den Dateidialog nur bei einer echten Nutzergeste. Lad die Datei einmal von Hand hoch oder nimm einen echten Mausklick und tippe den Pfad in den Öffnen-Dialog.

### Ist es sicher, "Allow JavaScript from Apple Events" angeschaltet zu lassen?

Ausgeschaltet ist es sicherer. Solange der Schalter an ist, kann jede App, die Apple Events senden kann, JavaScript in deinen eingeloggten Tabs ausführen. Schalte ihn für den Batch ein und danach wieder aus.

### Woher weiß ich, dass eine Einreichung wirklich durchgegangen ist?

Such nach dem finalen Klick nach dem Bestätigungstext der Seite und prüf danach die Seite "Meine Einreichungen" der Seite selbst. Das Skript markiert nur dann SUBMITTED, wenn der Bestätigungstext erscheint.

## Nächste Schritte

- Wenn ein Agent einen Dienst ganz ohne Browser aufrufen soll, lies [wie du einem KI-Agenten ein API-Wrapper-Skript statt MCP gibst](/blogs/ai-agent-api-wrapper-script-no-mcp).
- Einen echten Fall, in dem der API ein Feature fehlte und ein Browser-Fallback die Lücke schloss, findest du im Artikel zum [Browser-Fallback bei App Store Connect](/blogs/app-store-connect-api-iap-territories-browser-fallback).
- Wie du eine sich wiederholende Aufgabe nach Zeitplan statt von Hand laufen lässt, siehst du bei der [täglichen E-Mail-Automatisierung mit Codex](/blogs/codex-daily-email-automation).

Wenn du jemandem so eine Automatisierung zeigen willst, kann [Subclip](subclip:inline-record-automation) den Lauf mit automatischem Zoom auf jeden Klick aufnehmen.
