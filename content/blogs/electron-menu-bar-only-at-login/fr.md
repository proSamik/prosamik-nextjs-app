---
title: Comment lancer une app Electron uniquement dans la barre des menus au démarrage de session (comme Tailscale)
seoTitle: Lancer une app Electron dans la barre des menus au login
description: Lance ton app Electron au login avec juste une icône dans la barre des menus, sans Dock, ouvre la fenêtre depuis Spotlight et libère la mémoire au repos.
category: Outils pour développeurs
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: app electron barre des menus au démarrage
keywords: [electron lancer au démarrage en masqué, electron masquer l'icône du dock, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron tray app macos, electron app.dock.hide, electron événement activate dock, electron xdg autostart linux, electron mémoire au repos]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: L'éditeur vidéo de bureau de Subclip se lance au login sous forme de simple icône dans la barre des menus et garde son serveur MCP local prêt pour les agents IA, sans ouvrir de fenêtre.
rankizzBlurb: Rankizz suit si tes guides pour développeurs se classent dans Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Une app qui se lance au démarrage de session doit se faire discrète. Tailscale le fait très bien sur macOS : après le login, tu vois une seule icône dans la barre des menus, pas d'icône dans le Dock et pas de fenêtre. Quand tu l'ouvres depuis Applications ou Spotlight, une fenêtre apparaît au premier plan. Ce guide te montre comment obtenir le même comportement dans une app Electron sur macOS, avec le comportement équivalent de la zone de notification sous Windows et Linux, et comment garder la mémoire basse quand l'app dort.

Il vient d'un vrai projet : mon éditeur vidéo de bureau, Subclip, fait tourner un serveur MCP local pour des agents IA, donc c'est pratique qu'il soit actif dès le login sans fenêtre. Les extraits sont courts et simplifiés exprès. Plus bas, je dis exactement ce que j'ai testé et ce que je n'ai pas testé.

![Schéma : deux façons de lancer l'app. Au login, l'élément d'ouverture lance l'app avec l'argument --menu-bar. L'app est marquée LSUIElement, donc macOS n'affiche pas d'icône dans le Dock, l'app crée seulement son icône dans la barre des menus et démarre ses services en arrière-plan, et aucune fenêtre ne s'ouvre. Depuis Applications ou Spotlight, l'app démarre de la même façon mais ne voit pas l'argument de login, donc elle affiche d'abord l'icône du Dock, prend le focus, puis ouvre la fenêtre de l'éditeur au premier plan. Dans les deux cas, une synchronisation du Dock garde l'icône visible uniquement tant qu'une fenêtre est visible.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## La réponse courte

1. Enregistre l'élément d'ouverture avec un argument : `app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`. Sous Linux, écris un fichier `.desktop` d'autostart XDG avec le même argument.
2. Au lancement, traite `--menu-bar` (ou, sur macOS, `wasOpenedAtLogin`) comme « barre des menus seulement » : crée l'icône de la barre et n'ouvre pas la fenêtre.
3. Mets `LSUIElement: true` dans l'Info.plist de l'app Mac, pour qu'aucun lancement n'affiche l'icône du Dock par défaut. Affiche l'icône du Dock dans le code uniquement tant qu'une fenêtre est visible.
4. Quand l'utilisateur ouvre l'app depuis Applications ou Spotlight, affiche d'abord l'icône du Dock, puis la fenêtre, puis prends le focus. Sinon la fenêtre s'ouvre derrière les autres apps.
5. Ignore l'événement `activate` que provoquent tes propres affichages et masquages du Dock, et libère la mémoire quand l'app est restée inactive un moment.

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## Sur quoi je l'ai testé

| Élément | Valeur |
|---|---|
| Machine | Mac Apple silicon, macOS récent |
| App | App Electron avec une icône dans la barre des menus (tray) et un serveur local qui doit tourner sans fenêtre |
| Packaging | electron-builder, clés de l'Info.plist définies via `extendInfo` |
| Autres OS | Les mêmes chemins de code sont livrés pour Windows (élément d'ouverture) et Linux (autostart XDG) |
| Mesure de la mémoire | `app.getAppMetrics()` et l'empreinte physique de macOS |

## Étape 1 : enregistre l'élément d'ouverture avec un flag

Passe un argument qui veut dire « lancée au login ». C'est le seul moyen fiable de distinguer un lancement au login d'un lancement normal sur les trois OS.

```js
// main/login-item.js (simplified on purpose)
import { app } from 'electron';
import { writeFile, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const MENU_BAR_ARG = '--menu-bar';

const autostartPath = () =>
  join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'autostart', 'my-app.desktop');

export async function setStartAtLogin(enabled) {
  if (process.platform === 'linux') {
    if (!enabled) return rm(autostartPath(), { force: true });
    const exe = process.env.APPIMAGE || process.execPath; // the AppImage file, not its temp mount
    await mkdir(join(autostartPath(), '..'), { recursive: true });
    return writeFile(autostartPath(), [
      '[Desktop Entry]', 'Type=Application', 'Name=My App',
      `Exec="${exe}" ${MENU_BAR_ARG}`, 'Terminal=false', 'X-GNOME-Autostart-enabled=true', '',
    ].join('\n'));
  }
  app.setLoginItemSettings({ openAtLogin: enabled, openAsHidden: true, args: [MENU_BAR_ARG] });
}

export function getStartAtLogin() {
  if (process.platform === 'win32') {
    // Windows only matches a login item registered with the same args.
    return app.getLoginItemSettings({ args: [MENU_BAR_ARG] }).openAtLogin;
  }
  return app.getLoginItemSettings().openAtLogin;
}
```

Trois détails qui font perdre du temps si tu les rates :

- **Windows compare les arguments.** `getLoginItemSettings()` sans les mêmes `args` renvoie `false` même quand ton élément d'ouverture existe, et ton interrupteur dans les Réglages a l'air désactivé.
- **Les chemins AppImage bougent.** `process.execPath` pointe dans un montage temporaire qui change à chaque exécution. Utilise la variable d'environnement `APPIMAGE` pour l'entrée d'autostart.
- **Mets la ligne `Exec` entre guillemets.** Les chemins avec des espaces cassent l'entrée desktop. Échappe `"`, `` ` ``, `$` et `\` à l'intérieur des guillemets.

Expose l'interrupteur dans ton écran de Réglages via l'IPC, et vérifie que la requête vient de la frame principale de ta propre fenêtre avant de modifier un élément d'ouverture.

## Étape 2 : détecte un lancement au login

Sur macOS, l'argument arrive en général, mais pas toujours. Garde un plan B : si `wasOpenedAtLogin` et `openAtLogin` sont tous les deux à true, c'était ton élément d'ouverture.

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

Je traite aussi un cas de plus comme un lancement en barre des menus : l'app qui se relance elle-même pour installer une mise à jour depuis le menu de la barre. La mise à jour écrit un fichier marqueur à usage unique avant de redémarrer, le lancement suivant le lit et le supprime, et l'utilisateur ne reçoit pas une fenêtre qu'il n'a pas demandée.

Ensuite, utilise-le une seule fois, au démarrage :

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance` demande la même règle. Si quelque chose relance l'app avec `--menu-bar` (un deuxième élément d'ouverture, ou un script qui la démarre pour du travail en arrière-plan), ne fais pas apparaître de fenêtre :

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## Étape 3 : masque l'icône du Dock sans flash

Mon premier correctif appelait `app.dock.hide()` dès que l'app démarrait au login. Ça marchait, et macOS listait l'app de dev comme une app de barre des menus. Mais macOS donne à toute app normale une icône dans le Dock au lancement, donc l'icône pouvait quand même apparaître un instant avant que le code la masque.

Le correctif propre est celui qu'utilisent les apps de barre des menus comme Tailscale : marquer l'app comme app agent avec `LSUIElement` dans l'Info.plist. macOS n'affiche alors aucune icône dans le Dock au lancement, jamais. Ton code affiche l'icône du Dock quand une fenêtre s'ouvre et la masque quand la dernière se ferme.

```yaml
# electron-builder.yml
mac:
  extendInfo:
    LSUIElement: true   # menu bar only at launch; the Dock icon is shown in code with windows
```

```js
// main/dock.js
let lastDockChangeAt = 0;
export const isOwnDockActivation = () => Date.now() - lastDockChangeAt < 1500;

const userWindows = () => BrowserWindow.getAllWindows()
  .filter((w) => !w.isDestroyed() && w.isVisible() && !isTransient(w));

export function syncDock() {
  if (process.platform !== 'darwin' || !app.dock) return;
  const want = userWindows().length > 0;
  if (want && !app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.show(); }
  if (!want && app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.hide(); }
}

// Keep it in step with every window.
app.on('browser-window-created', (_e, w) => {
  for (const ev of ['show', 'hide', 'closed']) w.on(ev, () => setImmediate(syncDock));
});
```

Appelle aussi `syncDock()` une fois juste après avoir créé la barre. Un lancement au login n'ouvre aucune fenêtre, donc aucun événement `show` ni `hide` ne se déclenche jamais, et sans ce premier appel le Dock n'est jamais mis à jour. C'était la cause exacte du bug de départ : l'app ne masquait l'icône du Dock que lorsqu'une fenêtre s'ouvrait ou se fermait.

Garde aussi `app.dock.hide()` dans le chemin du login. Les builds de dev tournent dans le bundle d'Electron lui-même, qui n'a pas `LSUIElement`, donc c'est le code qui garde ces lancements hors du Dock.

`LSUIElement` change encore une chose : une app de barre des menus uniquement n'a pas de menu d'application (Fichier, Édition, etc.) tant qu'elle n'est pas activée. C'est le retour de l'icône du Dock avec la fenêtre qui rend ce menu à l'utilisateur.

## Étape 4 : ouvre la fenêtre au premier plan depuis Applications ou Spotlight

Avec `LSUIElement`, une app qui démarre en barre des menus seule n'est pas amenée au premier plan quand sa première fenêtre s'affiche. Lancé depuis Spotlight, l'éditeur s'ouvrirait derrière ton navigateur. Le correctif est une question d'ordre : affiche d'abord l'icône du Dock, attends-la, puis affiche la fenêtre et prends le focus.

```js
// main/dock.js
export function runWithDock(action) {
  if (process.platform === 'darwin' && app.dock && !app.dock.isVisible()) {
    lastDockChangeAt = Date.now();
    app.dock.show().then(action, action);  // dock.show() returns a promise on macOS
  } else {
    action();
  }
}

export function showMainWindow() {
  runWithDock(() => {
    const w = ensureMainWindow();          // recreate it if it was closed or crashed
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
    if (process.platform === 'darwin') app.focus({ steal: true });
  });
}
```

Lors d'un lancement normal, exécute la même étape de focus quand la première fenêtre est prête :

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

Chaque élément de la barre des menus qui ouvre une fenêtre passe aussi par `runWithDock`. Une exception : les actions qui n'ont pas besoin de fenêtre, comme une capture d'écran, l'évitent, parce que chaque affichage ou masquage du Dock redessine tout l'écran et ressemble à un flash.

![Schéma : ce qui se passe sur l'événement activate. L'utilisateur clique sur l'app depuis Applications, Spotlight ou le Dock. macOS envoie activate. Si l'icône du Dock a changé il y a moins de 1,5 seconde, c'était le propre show ou hide du Dock de l'app, donc on l'ignore. Si une fenêtre de l'app est déjà visible, on ne fait rien. Sinon, on affiche l'icône du Dock, on ouvre ou restaure la fenêtre principale et on prend le focus.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## Étape 5 : restaure à l'activation, mais pas sur tes propres changements du Dock

Quand l'app tourne déjà dans la barre des menus et que l'utilisateur la rouvre depuis Applications ou Spotlight, macOS envoie `activate`. C'est ton signal pour afficher la fenêtre.

Il y a un piège : afficher ou masquer l'icône du Dock fait aussi envoyer `activate` par macOS. Sans garde-fou, fermer la dernière fenêtre masque l'icône du Dock, ça envoie `activate`, et le gestionnaire rouvre la fenêtre.

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

La fenêtre de 1,5 seconde est une heuristique. Elle est assez longue pour couvrir l'animation du Dock et assez courte pour qu'un vrai clic un instant plus tard fonctionne encore.

Deux règles liées :

- **Ne quitte pas l'app quand la dernière fenêtre se ferme sur macOS.** Fais un retour anticipé dans `window-all-closed`. L'app reste dans la barre des menus avec ses services actifs.
- **Certaines fenêtres ne doivent pas compter.** Les fenêtres éphémères, comme les calques de capture d'écran ou un compte à rebours d'enregistrement, feraient entrer et sortir l'icône du Dock. Marque-les comme transitoires et exclus-les de `userWindows()`. Tant qu'une session de capture est ouverte, je mets la synchro du Dock en pause et je rattrape à la fin.

## Étape 6 : fais pareil sous Windows et Linux

Il n'y a pas de Dock à masquer, mais l'idée est la même : une icône dans la zone de notification, pas de fenêtre au login, et l'app continue de tourner quand la dernière fenêtre se ferme.

| OS | Lancement au login | Icône « toujours active » | Fermeture de la dernière fenêtre |
|---|---|---|---|
| macOS | Élément d'ouverture avec `--menu-bar` | Icône dans la barre des menus | L'app reste dans la barre des menus |
| Windows | Élément d'ouverture avec `--menu-bar` (mêmes args à la relecture) | Icône dans la zone de notification | Reste dans la zone de notification ; préviens l'utilisateur une fois avec une notification |
| Linux | `~/.config/autostart/<app>.desktop` avec `--menu-bar` | Icône dans la zone de notification, seulement si le bureau sait la dessiner | Reste dans la zone de notification s'il existe un hôte, sinon quitte |

La ligne Linux compte. GNOME de base, sans l'extension AppIndicator, ne dessine aucune icône de zone de notification. Une app masquée sur ce bureau tourne sans qu'on puisse l'atteindre. Vérifie d'abord la présence d'un hôte StatusNotifier sur D-Bus (`org.kde.StatusNotifierWatcher`) et, s'il n'y en a pas, quitte quand la dernière fenêtre se ferme.

Sous Windows, une fenêtre qui disparaît ressemble à un plantage. Affiche une notification unique qui dit que l'app tourne toujours dans la zone de notification, et fais en sorte qu'un clic dessus ouvre la fenêtre.

## Étape 7 : libère la mémoire quand l'app est au repos

Une app qui tourne toute la journée depuis le login se juge à sa mémoire au repos. Quand j'ai mesuré la mienne en barre des menus, sans fenêtre ouverte, l'empreinte physique totale était d'environ 1,3 Go. Presque tout venait de travail resté en plan depuis avant : un pool d'instances du serveur MCP local jamais libéré, une fenêtre masquée préparée à l'avance et jamais affichée, et le processus GPU.

Le correctif est un petit gestionnaire d'inactivité avec deux listes :

- **Les sondes « occupé »** disent si quelque chose travaille (un export, un téléchargement, un enregistrement). Tant qu'une sonde répond occupé, rien n'est libéré.
- **Les libérateurs** libèrent chacun une chose et doivent pouvoir être appelés deux fois sans risque.

```js
// main/idle-memory.js (simplified on purpose)
const probes = new Map(), disposers = [];
let lastActivity = Date.now();

export const registerBusyProbe = (name, fn) => probes.set(name, fn);
export const registerDisposer = (name, run, minIdleMs = 0) => disposers.push({ name, run, minIdleMs });
export const touch = () => { lastActivity = Date.now(); };

async function trim() {
  for (const [name, busy] of probes) if (busy()) return { blockedBy: name };
  const idleFor = Date.now() - lastActivity;
  for (const d of disposers) {
    if (idleFor < d.minIdleMs) continue;
    try { await d.run(); } catch (e) { console.warn(`dispose ${d.name} failed`, e); }
  }
}

setInterval(() => { if (Date.now() - lastActivity > 45_000) void trim(); }, 60_000);

registerBusyProbe('export', () => exports.activeCount() > 0);
registerDisposer('render-window', () => renderWorker.closeIfIdle());
registerDisposer('prewarmed-window', () => closePrewarmedWindow());
registerDisposer('idle-servers', () => serverPool.dropIdle());
registerDisposer('http-cache', () => session.defaultSession.clearCache(), 10 * 60_000);
```

Mes valeurs par défaut : libérer après 45 secondes sans activité, un contrôle de sécurité toutes les 60 secondes, et de nouveau toutes les 10 minutes tant que l'app reste inactive. Les caches coûteux utilisent un `minIdleMs` plus long. Le dernier libérateur demande un garbage collection à V8. Garde le gestionnaire sans imports Electron pour pouvoir le tester en unitaire avec de faux timers.

Mesuré sur mon Mac après les correctifs, barre des menus seule, rien d'ouvert :

| Processus | Avant | Après |
|---|---|---|
| Processus principal | 552 Mo | 238 Mo |
| Processus GPU | 187 Mo | 52 Mo |
| Service réseau | non mesuré | 12 Mo |
| Fenêtre masquée préchauffée | 223 Mo quand elle existe | fermée au repos |
| **Total (empreinte physique)** | **environ 1,3 Go** | **environ 300 Mo** |

Le total façon Moniteur d'activité, qui compte plusieurs fois le code Electron partagé, est passé d'environ 1,2 à 1,4 Go à environ 577 Mo. L'essentiel de la baisse vient d'un seul bug : le pool de serveurs gardait neuf instances complètes du serveur en mémoire après un test de charge. Il en garde maintenant quatre au repos au maximum et supprime chacune après 60 secondes.

Un nettoyage est allé trop loin. Libérer les renderers a fait sauter des contextes WebGL encore utilisés, et les logs se sont remplis de `THREE.WebGLRenderer: Context Lost.` Depuis, la règle est celle-ci : un libérateur ne touche jamais à ce qui est visible ou actif, et les vues 3D se remettent d'un contexte perdu.

## Ce que j'ai testé et ce que je n'ai pas testé

- **Testé :** j'ai lancé l'app de dev comme le fait l'élément d'ouverture. macOS l'a listée comme app UIElement (barre des menus seule, pas d'icône dans le Dock). Les vérifications de types étaient propres et toute la suite de tests unitaires est passée.
- **Testé :** les chiffres de mémoire ci-dessus, mesurés sur l'app en cours d'exécution en barre des menus.
- **Pas testé en vrai à l'époque :** ouvrir et fermer la fenêtre de l'éditeur pour voir l'icône du Dock revenir puis repartir. Cette partie réutilise le code de suivi des fenêtres qui existait déjà.
- **Pas testé par moi :** la fermeture de la fenêtre préchauffée par la libération. Sur mon Mac, le préchauffage ne s'est jamais lancé, parce qu'il ne tourne qu'avec 1,5 Go de mémoire libre et que macOS en annonçait moins.
- **Changé plus tard :** la clé `LSUIElement` et l'ordre « Dock d'abord, fenêtre ensuite » ont été ajoutés après coup pour supprimer le bref flash du Dock au login. J'ai relu ce code mais je n'ai pas fait de test séparé pour ce post.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| macOS supprime les arguments de l'élément d'ouverture | `--menu-bar` est absent | Replie-toi sur `wasOpenedAtLogin && openAtLogin` |
| L'utilisateur ouvre l'app depuis Spotlight alors qu'elle tourne dans la barre des menus | `activate` se déclenche | Affiche l'icône du Dock, puis la fenêtre, puis le focus |
| Une fenêtre s'affiche alors que l'icône du Dock est masquée | Elle s'ouvre derrière les autres apps, sans menu d'application | Passe toujours par `runWithDock` |
| Ton propre `dock.hide()` déclenche `activate` | La fenêtre se rouvrirait | Ignore `activate` pendant environ 1,5 seconde après ton propre changement du Dock |
| Fenêtres de capture d'écran | L'icône du Dock clignoterait | Marque-les comme transitoires et mets la synchro du Dock en pause pendant la session |
| GNOME de base, pas d'hôte de zone de notification | Une app masquée est inatteignable | Quitte à la fermeture de la dernière fenêtre si aucun hôte StatusNotifier n'existe |
| L'app redémarre pour installer une mise à jour | Elle ouvrirait une fenêtre que personne n'a demandée | Écris un marqueur à usage unique et traite ce lancement comme barre des menus seule |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| L'icône du Dock apparaît après le login et y reste | L'app ne synchronisait le Dock que sur les événements de fenêtre, et un lancement au login n'en a aucun | Appelle la synchro du Dock une fois après la création de la barre |
| L'icône du Dock clignote brièvement au login | Les apps normales reçoivent toujours une icône dans le Dock au lancement | Mets `LSUIElement: true` dans l'Info.plist |
| La fenêtre s'ouvre derrière les autres apps | Une app `LSUIElement` n'est pas activée quand sa fenêtre s'affiche | Affiche d'abord l'icône du Dock, puis la fenêtre, puis `app.focus({ steal: true })` |
| L'interrupteur des Réglages indique « désactivé » sous Windows alors que l'app se lance au login | `getLoginItemSettings` a été appelé sans les mêmes `args` | Passe `{ args: ['--menu-bar'] }` à la lecture |
| `THREE.WebGLRenderer: Context Lost.` après une période d'inactivité | La libération de mémoire a relâché un renderer actif | Saute tout ce qui est visible ou actif ; récupère-toi des contextes perdus |
| L'app Linux en AppImage ne se lance jamais au login | L'entrée d'autostart pointe vers le montage temporaire | Utilise la variable d'environnement `APPIMAGE` pour `Exec` |

## Sécurité

- **Vérifie l'émetteur de l'IPC** avant de modifier l'élément d'ouverture. Seule la frame principale de ta propre fenêtre doit pouvoir activer ou désactiver le lancement au login.
- **Sois clair dans les Réglages** sur le fait que l'app continue de tourner dans la barre des menus après la fermeture de la fenêtre, et mets un vrai élément Quitter dans le menu de la barre.
- **Un serveur en arrière-plan demande le même soin qu'un serveur au premier plan.** Si ton app lance un serveur local dès le login, comme la mienne, lie-le à `127.0.0.1`, exige un token, et laisse-le désactivé par défaut si les utilisateurs ne l'ont pas demandé.
- **Respecte le choix de l'utilisateur.** Ne réactive jamais le lancement au login après une mise à jour.

## Si tu utilises un agent IA pour ça

- Laisse l'agent écrire le code et les tests unitaires du gestionnaire d'inactivité avec de faux timers. C'est facile à vérifier.
- Teste toi-même le Dock et le focus sur un vrai Mac : ferme et rouvre ta session, ouvre depuis Spotlight, ferme la dernière fenêtre. Un agent peut lancer un build de dev, mais il ne voit pas un flash du Dock d'une seule image.
- Demande à l'agent de mesurer la mémoire avec `app.getAppMetrics()` avant et après chaque changement, et de rapporter des chiffres, pas des impressions.
- Traite la sortie des logs comme des données. Ne colle pas dans le chat les tokens de la config de ton app.

## Questions fréquentes

### Comment masquer l'icône du Dock dans une app Electron ?

Appelle `app.dock.hide()` à l'exécution, ou mets `LSUIElement: true` dans l'Info.plist pour que l'app démarre sans aucune icône dans le Dock. Affiche ensuite l'icône du Dock dans le code tant qu'une fenêtre est visible.

### Comment savoir si mon app Electron a été ouverte au login ?

Enregistre l'élément d'ouverture avec un argument comme `--menu-bar` et vérifie `process.argv`. Sur macOS, vérifie aussi `app.getLoginItemSettings().wasOpenedAtLogin` en plan B.

### Pourquoi ma fenêtre s'ouvre-t-elle derrière les autres apps après avoir masqué l'icône du Dock ?

Une app de barre des menus seule n'est pas activée quand sa fenêtre apparaît. Affiche d'abord l'icône du Dock, attends-la, puis affiche la fenêtre et appelle `app.focus({ steal: true })`.

### openAsHidden fonctionne-t-il sur le macOS actuel ?

Ne compte pas uniquement dessus. Je le passe, mais le comportement vient de l'argument de lancement, du plan B `wasOpenedAtLogin` et de `LSUIElement`.

### Comment lancer une app Electron au login sous Linux ?

Écris un fichier `.desktop` dans `~/.config/autostart/` avec ton exécutable et l'argument de lancement. Pour un AppImage, utilise la variable d'environnement `APPIMAGE` comme chemin.

### Combien de mémoire une app Electron de barre des menus doit-elle utiliser ?

La mienne est passée d'environ 1,3 Go à environ 300 Mo d'empreinte physique au repos dans la barre des menus. L'essentiel du gain vient de la libération du travail resté en plan après une courte période d'inactivité, pas d'un changement dans Electron lui-même.

## Prochaines étapes

Livre l'app avec [un pipeline de release Electron multi-OS et reprenable](/blogs/electron-release-pipeline-multi-os-resumable) et propose une installation Homebrew avec [ton propre tap](/blogs/homebrew-cask-tap-mac-app). Si ton app de barre des menus fait tourner un serveur MCP local, lis [comment accélérer un serveur MCP dans Electron](/blogs/electron-mcp-server-performance-asynclocalstorage). Pour Tailscale lui-même, l'app dont ce post copie le comportement en barre des menus, vois le [guide Tailscale](/blogs/tailscale-guide). L'app de ce post est [Subclip](subclip:inline-menu-bar), un éditeur vidéo de bureau qui garde son serveur MCP prêt dès le login.
