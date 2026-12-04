---
title: Comment automatiser les formulaires du navigateur sur Mac avec AppleScript et JavaScript (Chrome, Comet, Brave)
seoTitle: Automatiser des formulaires web sur Mac avec AppleScript
description: Pilote des formulaires web en plusieurs étapes dans ton onglet Chrome ou Comet déjà connecté, depuis le terminal : AppleScript, JavaScript et une boucle Python.
category: Outils pour développeurs
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: automatiser formulaires navigateur mac applescript
keywords: [applescript exécuter javascript chrome, automatiser formulaires web mac, automatisation navigateur comet, applescript onglet chrome, autoriser javascript des événements apple, remplir formulaire multi-étapes par script, agent ia automatisation navigateur mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: Subclip enregistre ton écran avec un zoom automatique, tu peux donc filmer une automatisation comme celle-ci pendant qu'elle tourne et en tirer une courte démo.
rankizzBlurb: Rankizz suit si des guides pour développeurs comme celui-ci se classent sur Google et sont cités par les moteurs de recherche IA, avec une app web, une API REST et un serveur MCP.
---

Tu peux piloter un formulaire web en plusieurs étapes dans ton propre navigateur, dans l'onglet où tu es déjà connecté, depuis un terminal sous macOS. Les navigateurs Chromium sur Mac (Chrome, Comet, Brave, Edge, Arc) acceptent des commandes AppleScript qui ouvrent une URL dans un onglet, lisent son titre et exécutent du JavaScript dedans. Ajoute une courte boucle Python et tu obtiens un script qui clique sur Continue et Submit à chaque étape, vérifie la page de confirmation et s'arrête dès que quelque chose cloche.

Ce guide s'adresse aux développeurs qui remplissent le même formulaire des dizaines de fois : par exemple postuler à plusieurs offres sur un même site carrières, déposer la même demande de support pour une liste d'éléments, ou envoyer un formulaire interne pour chaque enregistrement. Il vient d'un vrai run : j'ai demandé à un agent de code IA d'envoyer un lot de candidatures sur un site carrières depuis mon propre navigateur Comet. Le code ci-dessous est une version nettoyée et générique de ce script. Il utilise des URL et des libellés factices, jamais de vraies données de compte.

![Schéma : en haut, un terminal qui lance form_driver.py envoie des commandes via osascript avec execute javascript vers ton onglet connecté dans Chrome, Comet ou Brave. En bas, la boucle pour chaque élément : 1, ouvrir l'URL du formulaire. 2, lire le titre de l'onglet pour savoir à quelle étape tu es. 3, cliquer sur Continue ou Submit. 4, vérifier le texte de la page. Si le texte de confirmation est là, l'élément est marqué SUBMITTED. Si une erreur s'affiche ou si 12 étapes passent, il est marqué STUCK. Sinon la boucle relit le titre pour l'étape suivante.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## La réponse rapide

1. Active **View > Developer > Allow JavaScript from Apple Events** dans ton navigateur Chromium.
2. Trouve l'onglet par son URL avec AppleScript, pour ne jamais écrire dans le mauvais.
3. Exécute du JavaScript dans cet onglet avec `execute ... javascript` et lis `document.title` pour savoir à quelle étape tu es.
4. Clique sur le bouton visible et actif avec le libellé exact (Continue, Submit) et attends.
5. Lis le texte de la page après chaque clic. Arrête-toi sur un message d'erreur et ne note un succès que quand tu vois le texte de confirmation.

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
| --- | --- |
| Machine | MacBook, macOS 27 |
| Navigateur | Comet (basé sur Chromium). Les mêmes commandes marchent dans Google Chrome, Brave et Microsoft Edge |
| Langage | Python 3 (bibliothèque standard uniquement) plus `osascript` |
| Formulaire | Un site carrières avec 4 à 5 étapes : ajouter le CV, profil, déclaration facultative, questions, relecture et envoi |
| Pilote | Un agent de code IA dans le terminal qui a écrit et lancé le script |

## Comment fonctionne la boucle

Tout tient dans une boucle autour de cinq petites fonctions :

| Fonction | Ce qu'elle fait |
| --- | --- |
| `osa(script)` | Exécute un AppleScript et renvoie sa sortie |
| `find_tab()` | Trouve l'onglet dont l'URL appartient au domaine de ton formulaire |
| `js(code)` | Exécute du JavaScript dans cet onglet et renvoie le résultat sous forme de texte |
| `click(label)` | Clique sur le dernier bouton visible et actif portant ce texte exact |
| `run(item)` | Ouvre le formulaire d'un élément, le parcourt et annonce SUBMITTED ou STUCK |

Pas besoin de Selenium, de Playwright ni d'extension de navigateur. Pas besoin non plus de te connecter depuis le script : il utilise la session que tu as déjà dans le navigateur.

## Étape 1 : Active JavaScript depuis Apple Events

Les navigateurs Chromium empêchent AppleScript d'exécuter du JavaScript tant que tu ne l'autorises pas. Dans Chrome, Comet, Brave et Edge, l'interrupteur est dans la barre de menus :

**View > Developer > Allow JavaScript from Apple Events**

Teste ensuite depuis un terminal. Remplace le nom de l'app par le tien (`Comet`, `Brave Browser`, `Microsoft Edge`) :

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

Tu devrais voir le titre de l'onglet actuel. Si tu obtiens `Executing JavaScript through AppleScript is turned off`, l'interrupteur du menu est encore désactivé. La première fois, macOS te demande aussi si ton terminal a le droit de contrôler le navigateur. Clique sur Autoriser, ou active-le plus tard dans **System Settings > Privacy & Security > Automation**.

## Étape 2 : Trouve le bon onglet par son URL

N'utilise jamais « l'onglet actif ». Tu vas changer d'onglet pendant que le script tourne, et le clic suivant tombera sur la mauvaise page. Cherche plutôt l'onglet par son URL :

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

`TAB` est maintenant une référence du genre `tab 8 of window 1`. Toutes les commandes suivantes visent cet onglet, même s'il est en arrière-plan.

## Étape 3 : Exécute du JavaScript et lis l'étape

Dans les chaînes AppleScript, les antislashs et les guillemets doubles doivent être échappés. Écris ton JavaScript avec des guillemets simples et laisse une fonction utilitaire s'occuper de l'échappement :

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

La plupart des formulaires en plusieurs étapes mettent le nom de l'étape dans le titre de la page, par exemple `Questions - Step 3 of 4`. C'est le moyen le moins coûteux de savoir où tu en es. Si le tien ne le fait pas, lis un titre de section avec `document.querySelector('h1').innerText`.

## Étape 4 : Clique sur les boutons par leur libellé visible

Cherche le texte exact du bouton, ignore les boutons cachés ou désactivés et prends le dernier résultat. Le dernier est en général l'action principale en bas du formulaire, pas une copie dans un en-tête fixe :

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

`element.click()` déclenche un événement de clic normal, donc les formulaires React et Vue réagissent exactement comme à ta souris. Vérifie que le libellé est exact : « Submit » et « Submit CV » sont deux boutons différents.

## Étape 5 : Parcours le formulaire et confirme

Voici la boucle. Pour chaque élément : ouvre l'URL de son formulaire, regarde le titre, clique sur le bouton de l'étape et vérifie la page après chaque clic.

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

Lance-le sur une liste d'éléments et garde les résultats :

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

Tu devrais voir une ligne par élément :

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

Tout ce qui est marqué `STUCK` demande un coup d'œil humain. Le script n'invente jamais une réponse qu'il n'a pas.

## Étape 6 : Remplis le premier à la main, puis automatise le reste

![Schéma : quatre cases de gauche à droite. Formulaire 1 à la main, où tu envoies le fichier et réponds à toutes les questions. Ensuite le site enregistre ton profil, ton fichier et tes réponses. Ensuite le script lance les formulaires 2 à N, qui arrivent préremplis, donc il n'a qu'à cliquer. Enfin results.jsonl reçoit une ligne par élément.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

C'est ce qui rend toute l'approche simple. Beaucoup de sites enregistrent ton profil, tes fichiers envoyés et tes réponses habituelles après le premier envoi, et les préremplissent la fois suivante. Donc :

1. Fais le premier formulaire toi-même (ou avec un agent qui regarde), y compris les envois de fichiers et toutes les questions.
2. Vérifie la page de confirmation.
3. Lance le script pour tout le reste. Chaque formulaire arrive prérempli et le script n'a plus qu'à cliquer.

Si un formulaire suivant a une nouvelle question obligatoire, la vérification d'erreurs de l'étape 5 l'attrape et marque cet élément `STUCK` au lieu d'envoyer un truc à moitié fait.

## Étape 7 : Laisse un agent remplir le premier formulaire, puis garde ses extraits comme scripts

L'étape 6 dit de remplir le premier formulaire à la main. Tu peux aussi le confier à un agent IA dans ton terminal (Claude Code, Codex) et rester à côté de lui. L'agent passe par le même chemin `osascript` : il lit le formulaire, remplit chaque champ avec un petit extrait de JavaScript et s'arrête avant Submit. Chaque extrait qui marche devient un fichier de script, si bien que le formulaire 2 et les suivants tournent en boucle au lieu de passer par une conversation.

![Schéma : de gauche à droite. L'agent lit les champs du formulaire 1 avec un extrait de JavaScript. Il remplit les champs texte, les listes déroulantes, les tags et les sections répétables. Un humain joint le fichier et confirme Submit. Les extraits qui ont marché sont enregistrés sous js.sh, fill.js et pick.sh. Ensuite les scripts lancent les formulaires 2 à N en boucle.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 Un lanceur qui cible l'onglet par URL

Les agents travaillent mieux avec une petite commande qu'ils peuvent appeler en boucle. Ce lanceur lit un fichier JavaScript et l'exécute dans l'onglet dont l'URL contient le domaine de ton formulaire, donc il ne tombe jamais dans le mauvais onglet :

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

Avec le JavaScript dans un fichier, plus aucun guillemet à échapper. Rends-le exécutable avec `chmod +x js.sh`.

### 7.2 Lis d'abord les champs du formulaire

Avant de remplir quoi que ce soit, liste tous les champs avec leur id, leur type et s'ils sont obligatoires. Beaucoup de constructeurs de formulaires mettent la clé du champ dans un `id` ou un attribut `formelement` :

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

Tu devrais voir une ligne par champ, par exemple `INPUT | text | /candidate/firstName | REQ`. Cette liste est ton plan pour le reste du formulaire. Les listes déroulantes personnalisées apparaissent comme des éléments sans `input`, note donc leurs ids à part.

### 7.3 Remplis les champs texte pour que le framework s'en rende compte

Écrire `input.value = 'x'` change ce que tu vois, mais les formulaires Angular, React et Vue gardent souvent leur propre copie de la valeur et n'en savent rien. Utilise le setter natif de value et déclenche les événements `input` et `change`, comme le ferait une frappe au clavier :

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

Pour un `textarea`, utilise plutôt `HTMLTextAreaElement.prototype`. Si un champ se dit toujours vide après ça, c'est sans doute une zone d'autocomplétion qui veut de vraies frappes. Vois [Ce qui a mal tourné au début](#what-went-wrong-first).

### 7.4 Choisis une option dans une liste déroulante personnalisée

Les listes déroulantes modernes ne sont pas des éléments `select`. C'est un bouton qui ouvre une surcouche avec un champ de recherche et une liste. Le schéma est toujours le même en trois gestes : cliquer sur le déclencheur, taper dans le champ de recherche de la surcouche, cliquer sur l'option au texte exact. Découpe-le en trois appels avec une courte pause, car la surcouche a besoin d'un instant pour s'afficher :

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

Tu devrais voir `picked`. Si tu vois `NO MATCH`, la sortie liste les vraies options, tu peux donc réessayer avec le texte exact. Le sélecteur `.cdk-overlay-pane` convient aux surcouches de type Angular Material. Pour d'autres bibliothèques, ouvre la liste une fois et inspecte la page pour trouver la classe de la surcouche.

### 7.5 Ajoute des tags avec Entrée

Les champs de compétences ou de mots-clés sont souvent des champs à pastilles : tu tapes un mot et tu appuies sur Entrée pour en faire un tag. Un keydown Entrée synthétique suffit pour la plupart :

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

Lis le texte renvoyé pour confirmer que tous les tags apparaissent.

### 7.6 Remplis les sections répétables : Add, remplir, Save, vérifier

Formation, expériences et langues sont en général des listes. Chaque entrée suit la même petite boucle :

1. Clique sur le bouton **Add** de la section.
2. Liste les nouveaux champs avec `list-fields.js`. Ils n'apparaissent qu'après Add.
3. Remplis-les avec `fill.js` et `pick.sh`.
4. Clique sur **Save** pour cette entrée.
5. Lis le texte de la section pour vérifier que l'entrée est bien là.

Les dates sont le piège habituel. Lis d'abord le `placeholder` du champ (par exemple `mm/dd/yyyy`) et tape la date exactement dans ce format. Si la vue en liste cache une valeur, par exemple la date de début d'un poste actuel, ouvre l'entrée avec Edit et relis les champs avant de lui faire confiance.

### 7.7 Vérifie tous les champs obligatoires avant Submit

La plupart des bibliothèques de formulaires marquent les champs avec `ng-invalid`, `aria-invalid="true"` ou une classe d'erreur. Liste les champs invalides :

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

Ce que tu veux voir, c'est `all valid`. Des éléments conteneurs remontent parfois alors que leur input interne est correct, vérifie-les donc à la main une fois.

### 7.8 Ce que l'agent ne peut pas faire à ta place

- **Joindre le fichier.** Les navigateurs n'ouvrent le sélecteur de fichiers que sur un vrai geste de l'utilisateur. Un `click()` JavaScript sur un champ fichier ne fait rien, et c'est voulu. Soit tu joins le fichier toi-même une fois, soit tu laisses l'agent envoyer un vrai clic de souris, ce qui demande l'autorisation Accessibilité pour ton terminal.
- **Compter sur l'Accessibilité toujours activée.** macOS peut retirer l'autorisation Accessibilité au terminal, par exemple après une mise à jour. Les vrais clics ne font alors plus rien, sans prévenir, et System Settings peut s'ouvrir. Le chemin JavaScript continue de marcher, car il utilise Automation, pas Accessibilité.
- **Appuyer sur le Submit final sans toi.** Un envoi est souvent définitif. Demande à l'agent de s'arrêter quand le formulaire est complet, regarde-le toi-même et dis « submit » seulement à ce moment-là. Un bon agent refusera d'envoyer tout seul de toute façon.

### 7.9 D'une conversation à une boucle

Quand le premier formulaire est fait, tu as `js.sh`, `fill.js`, `pick.sh`, `tags.js` et `check.js`, tous testés sur le vrai formulaire. Pour chaque formulaire suivant, le travail se résume à un court script : lance `list-fields.js`, lance `fill.js` avec les valeurs de ce formulaire, lance `pick.sh` pour chaque liste déroulante, lance `check.js`, puis arrête-toi pour ta relecture. Si le site a enregistré ton profil, la plupart de ces champs sont déjà remplis et la boucle de l'étape 5 n'a plus qu'à cliquer.

## Ce qui a mal tourné au début

Je n'ai pas commencé avec ce script. Ma première tentative utilisait l'automatisation par accessibilité : lire l'arbre d'accessibilité de la fenêtre et appuyer sur les éléments un par un. Ça marchait pour les liens et les boutons simples, et c'était pénible pour le reste.

- **Le sélecteur de fichiers ne s'ouvrait pas.** Les navigateurs n'ouvrent le sélecteur de fichiers que sur un vrai geste de l'utilisateur. Les appuis synthétiques via l'accessibilité et le `click()` JavaScript sur un `input type=file` sont ignorés volontairement. La solution pour le premier envoi a été un vrai clic de souris, suivi de `Cmd+Shift+G` dans le panneau d'ouverture de macOS pour taper le chemin du fichier.
- **Les zones d'autocomplétion refusaient les valeurs collées.** Écrire directement la valeur d'un champ texte affichait le texte, mais le formulaire répondait « Please enter an employer » au clic sur Continue. Ces champs n'acceptent que de vraies frappes, parce que le framework écoute les événements de saisie. Taper la valeur avec de vrais événements clavier a réglé le problème.
- **Un élément de menu a matché la mauvaise chose.** J'ai cherché une option de liste intitulée « 2024 » dans toute l'application. Elle a matché une entrée du menu History du navigateur, ce qui a chargé un vieil article dans l'onglet du formulaire et fait disparaître le formulaire à moitié rempli. Leçon : limite toujours les recherches à la page, ou passe par le DOM, jamais dans toute l'application.
- **L'utilisateur a changé d'onglet en plein run.** La première version ciblait « l'onglet actif de la fenêtre au premier plan ». Ça marchait jusqu'à ce que je passe sur un autre onglet. Trouver l'onglet par son URL (étape 2) a réglé ça pour de bon.

Une fois le premier formulaire fait à la main et le profil enregistré par le site, le chemin JavaScript amenait chaque formulaire restant du début à la page de confirmation en moins d'une minute.

## Cas particuliers

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Le formulaire exige un fichier à chaque fois | `click()` ne peut pas ouvrir le sélecteur de fichiers | Envoie-le une fois à la main. La plupart des sites gardent le fichier sur ton profil pour les formulaires suivants |
| La session expire en plein lot | Le titre passe à une page de connexion, aucun bouton ne correspond | Reconnecte-toi dans le navigateur, puis relance seulement les éléments `STUCK` |
| Le texte du bouton change selon la page | `click()` renvoie `none` et la boucle cale | Passe une liste de libellés, ou compare avec `startsWith` |
| Le formulaire s'ouvre dans un nouvel onglet | `TAB` pointe toujours vers l'ancien | Ouvre l'URL du formulaire directement avec `set URL`, comme le fait le script |
| Plusieurs onglets sur le même domaine | `find_tab()` prend le dernier qu'il voit | Ferme les onglets en trop, ou compare avec un préfixe d'URL plus complet |
| Tu changes d'avis en plein lot | Les éléments continuent dans l'ordre | Tue le script, modifie la liste, relance. Les éléments terminés sont déjà dans `results.jsonl` |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | L'interrupteur Developer est désactivé | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | Le terminal n'a pas l'autorisation Automation | System Settings > Privacy & Security > Automation, autorise ton terminal |
| Le JavaScript ne renvoie rien | Le code a renvoyé `undefined`, ou la page chargeait encore | Renvoie explicitement une chaîne, et attends plus longtemps après l'ouverture d'une URL |
| `Expected end of line` de la part d'osascript | Un guillemet double ou un antislash n'a pas été échappé | Utilise des guillemets simples dans le JS et la fonction `js()` |
| Les clics marchent mais le formulaire dit qu'un champ est vide | Le champ ignore les valeurs écrites par programme | Tape ce champ une fois avec de vraies frappes, ou remplis-le à la main dans le premier formulaire |
| Le script a cliqué dans le mauvais onglet | Il visait l'onglet actif | Utilise `find_tab()` par URL |
| Les vrais clics ne font rien et System Settings s'ouvre | Le terminal a perdu l'autorisation Accessibilité | Réactive-la dans Privacy & Security > Accessibility, ou joins le fichier toi-même |
| `NO MATCH` de `pick.sh` | Le texte de l'option diffère de ce que tu as tapé | Copie le texte exact depuis les options listées |

## Sécurité

- **Désactive l'interrupteur quand tu as fini.** « Allow JavaScript from Apple Events » permet à n'importe quelle app de ton Mac capable d'envoyer des Apple events d'exécuter du code dans tes onglets connectés. Ne le laisse activé que le temps du besoin.
- **Garde les données personnelles hors du script.** Laisse le profil enregistré sur le site porter ton téléphone, ton adresse et tes réponses. Le script ne doit que cliquer sur des boutons, pas trimballer tes données.
- **Confirme avant le premier envoi.** Envoyer un formulaire est généralement définitif. Relis le premier toi-même, puis lance le lot.
- **Plafonne chaque boucle.** Le script s'arrête après 12 étapes par élément et à la moindre erreur visible. Une boucle folle sur un bouton d'envoi, c'est comme ça qu'on envoie dix fois la même chose.
- **Respecte les conditions du site.** Automatiser tes propres envois répétitifs à vitesse humaine n'a rien à voir avec du scraping ou de l'envoi en masse. Garde un rythme lent et une liste courte.

## Si tu utilises un agent IA pour ça

Un agent dans ton terminal (Claude Code, Codex, Cursor) peut écrire et lancer ce script à ta place. Donne-lui les limites dès le départ :

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

Deux choses comptent surtout quand un agent le lance. Un, dis-lui de ne jamais chercher dans les menus de toute l'application, seulement dans la page. Deux, lance le lot en arrière-plan et demande-lui de lire `results.jsonl` quand tu veux un point d'avancement, au lieu de surveiller l'écran.

## Questions fréquentes

### AppleScript peut-il exécuter du JavaScript dans Google Chrome ?

Oui. `tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` fonctionne dès que tu actives View > Developer > Allow JavaScript from Apple Events. La même commande marche dans Comet, Brave et Microsoft Edge.

### Est-ce que ça marche dans Safari ?

Safari a sa propre commande, `do JavaScript "..." in document 1`, et demande Develop > Allow JavaScript from Apple Events. La recherche d'onglet et la boucle de ce guide s'adaptent avec de petits changements.

### Pourquoi ne pas utiliser Playwright ou Selenium ?

Ils démarrent un profil de navigateur séparé : tu dois te reconnecter et tu peux tomber sur des contrôles anti-bots. AppleScript pilote le navigateur que tu utilises déjà, avec ta session existante, ce qui est plus simple pour un petit lot personnel.

### Un agent IA peut-il remplir un formulaire la première fois ?

Oui, champ par champ. Il liste les champs avec un extrait de JavaScript, remplit les champs texte avec le setter natif et des événements input, choisit les options des listes déroulantes via la surcouche et s'arrête avant Submit. Tu joins les fichiers et tu confirmes l'envoi toi-même.

### Le script peut-il envoyer des fichiers ?

Pas tout seul. Les navigateurs n'ouvrent le sélecteur de fichiers que sur un vrai geste de l'utilisateur. Envoie le fichier une fois à la main, ou utilise un vrai clic de souris et tape le chemin dans le panneau d'ouverture.

### Est-ce sûr de laisser « Allow JavaScript from Apple Events » activé ?

C'est plus sûr désactivé. Tant qu'il est activé, n'importe quelle app capable d'envoyer des Apple events peut exécuter du JavaScript dans tes onglets connectés. Active-le pour le lot et désactive-le après.

### Comment savoir qu'un envoi est vraiment passé ?

Cherche le texte de confirmation du site après le dernier clic, puis consulte la page « mes envois » du site. Le script ne note SUBMITTED que lorsque le texte de confirmation apparaît.

## Pour aller plus loin

- Si tu veux qu'un agent appelle un service sans navigateur du tout, lis [comment donner à un agent IA un script d'enveloppe d'API plutôt que du MCP](/blogs/ai-agent-api-wrapper-script-no-mcp).
- Pour un cas réel où l'API manquait d'une fonction et où un plan B par navigateur a comblé le trou, lis [le plan B navigateur pour App Store Connect](/blogs/app-store-connect-api-iap-territories-browser-fallback).
- Pour lancer une tâche répétitive selon un horaire plutôt qu'à la main, vois [l'automatisation d'e-mails quotidiens avec Codex](/blogs/codex-daily-email-automation).

Si tu veux montrer ce genre d'automatisation à quelqu'un, [Subclip](subclip:inline-record-automation) peut enregistrer le run avec un zoom automatique sur chaque clic.
