---
title: Comment installer un serveur MCP macOS pour que l'IA pilote ton Mac
seoTitle: Serveur MCP macOS : l'installer pour l'IA (computer use)
description: Installe un serveur MCP macOS, active Accessibilité et Enregistrement d'écran, branche-le à Claude Code ou Cursor et vois si tu peux l'embarquer dans Electron.
category: Serveurs MCP
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: serveur mcp macos
keywords: [serveur mcp mac, computer use macos mcp, mcp server pour mac, api d'accessibilité macos mcp, peekaboo mcp, serveur mcp electron]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip est un éditeur vidéo IA qui se connecte aux serveurs MCP et a une app macOS : parfait pour transformer l'enregistrement d'écran d'un agent en démo ou en clip de bug propre.
rankizzBlurb: Rankizz suit tes mots-clés et te dit si un guide comme celui-ci se positionne et se fait citer par la recherche IA, via une app web, une API REST et MCP.
---

À la fin de ce guide, tu auras un serveur MCP macOS qui tourne sur ton Mac, avec les bonnes permissions de confidentialité, branché à Claude Code ou à Cursor, pour qu'un agent puisse lire l'écran, cliquer, taper et inspecter l'interface des apps. Tu sauras aussi où ces serveurs atteignent leurs limites, et si tu peux en embarquer un dans une app Electron.

Un mot sur les sources. Je n'ai pas encore testé exactement cette configuration. Les commandes ci-dessous viennent du README de chaque projet, vérifié le 2026-11-17. Quand la doc officielle ne disait rien, je le précise.

![Schéma : Claude Code ou Cursor parle MCP en stdio au serveur macos-mcp lancé avec uvx macos-mcp serve. Dans un cadre TCC, avec les droits accordés à l’appli qui le lance, comme Terminal ou Cursor, le serveur utilise Accessibility pour cliquer, taper et lire l’arbre d’UI, et Screen Recording pour les captures, afin de piloter des applis Mac comme TextEdit et Finder. Une flèche "blocked" pointe vers les champs de mot de passe et les dialogues d’authentification qu’il ne peut pas piloter. Teste sur un utilisateur jetable ou une VM.](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## Réponse rapide

Un serveur MCP macOS est un processus local qui donne à un agent IA des outils de bureau (capture d'écran, clic, saisie, lecture de l'arbre d'accessibilité) via le Model Context Protocol. Le chemin le plus court :

1. Installe `uv` et Python 3.11 ou plus récent.
2. Enregistre le serveur : `claude mcp add macos-mcp -- uvx macos-mcp serve`.
3. Ouvre Réglages Système > Confidentialité et sécurité et active **Accessibilité** et **Enregistrement d'écran** pour l'app qui lance le serveur (ton terminal, Cursor ou VS Code).
4. Redémarre cette app, puis demande à l'agent de faire une capture d'écran et de lister les fenêtres ouvertes.
5. Dès que tu dépasses un premier test, utilise un utilisateur macOS jetable ou une VM.

L'étape 2 est construite à partir de la commande stdio du dépôt (`uvx macos-mcp serve`). Le README donne une entrée JSON pour Claude Desktop, pas pour Claude Code.

## Ce que fait un serveur MCP macOS

Il expose à l'agent un petit jeu d'outils de bureau. La plupart font trois choses : regarder (captures et arbre d'accessibilité), agir (souris, clavier, contrôle des apps et des fenêtres) et scripter (shell ou AppleScript).

Deux API sont dessous. L'**API d'accessibilité** permet à un processus de lire les éléments d'interface et d'envoyer des entrées, et macOS la protège par la permission Accessibilité. La **capture d'écran** est protégée par Enregistrement d'écran. Les deux sont gérées par TCC, le système Transparency, Consent and Control d'Apple, d'où la demande d'autorisation de macOS la première fois qu'un outil s'exécute.

Les serveurs basés sur l'accessibilité sont plus fiables que ceux qui ne reposent que sur des captures. Un agent peut cliquer sur le bouton nommé « Enregistrer » au lieu de deviner des coordonnées en pixels.

## Choisir un serveur MCP macOS

Il n'existe pas de standard unique. Voici les options réelles que j'ai pu confirmer sur les dépôts, chacune avec un périmètre différent.

| Serveur | Approche | Installation (d'après le dépôt) | Notes |
|---|---|---|---|
| Microsoft Hybrid Computer Use (`microsoft/Hybrid-Computer-Use`) | Multiplateforme ; AXUIElement et ScreenCaptureKit sur macOS | Serveur `computer-use`, lancé avec `computer-use mcp` | MIT. Expose deux outils, `AX` et `GUI`. Le guide d'installation est `docs/MCP.md` ; je n'y ai pas trouvé les étapes de permissions macOS |
| CursorTouch `MacOS-MCP` | API d'accessibilité | `uvx macos-mcp serve` | Python 3.11+ et uv. Outils : Snapshot, Click, Type, Scroll, Shortcut, App, Shell. Supporte stdio, SSE et HTTP streamable |
| `macos-computer-use-mcp` (PyPI) | Captures, saisie, arbre d'accessibilité, OCR, outils par app | `pip install macos-computer-use-mcp` | Python 3.12+. 146 outils dans la v0.2.0. Des permissions manquantes n'empêchent pas le démarrage ; les outils renvoient des erreurs |
| Peekaboo (`steipete/Peekaboo`) | Capture d'écran plus Accessibilité ; aussi une CLI et une app Mac | `brew install openclaw/tap/peekaboo` ou le paquet npm `@steipete/peekaboo` (Node 22+) | MIT. Le MCP expose les mêmes outils que la CLI. L'installation est dans `docs/MCP.md` |
| Serveurs AppleScript / osascript | Scripting via l'Automatisation des apps | variable | Bien pour les apps scriptables comme Notes ou Finder. Faible pour les apps sans dictionnaire de scripts |

La contribution d'Apple, c'est la plomberie, pas un serveur : l'API d'accessibilité, ScreenCaptureKit, AppleScript et le système de permissions. Je n'ai trouvé aucun serveur MCP officiel d'Apple à recommander.

Pour tester une app, commence par un serveur axé accessibilité (`macos-mcp` ou Hybrid Computer Use). N'utilise un serveur centré sur les captures que si l'app expose de mauvaises données d'accessibilité.

## Installer le serveur

Installe d'abord uv si tu ne l'as pas, puis lance le serveur une fois pour vérifier qu'il démarre.

```bash
brew install uv
uvx macos-mcp serve
```

Tu devrais voir le processus démarrer et attendre sur stdin. Depuis la v0.3.10, le README indique que le lancement du serveur déclenche la demande de consentement Accessibilité de macOS. Appuie sur Ctrl+C pour l'arrêter.

Pour le faire tourner comme service en arrière-plan, lancé à l'ouverture de session, le dépôt documente :

```bash
macos-mcp install
macos-mcp uninstall
```

Pour servir en HTTP sur localhost au lieu de stdio :

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Garde `--host localhost`. Ne l'expose pas sur ton réseau local.

## Accorder Accessibilité et Enregistrement d'écran

Ouvre Réglages Système > Confidentialité et sécurité, puis active deux entrées pour l'app qui lance le serveur.

- **Accessibilité** : souris, clavier et inspection de l'interface.
- **Enregistrement d'écran** : captures d'écran.

macOS rattache la permission à l'app qui a démarré le processus, pas au script Python. Si Claude Code tourne dans Terminal, accorde-la à Terminal. S'il tourne dans Cursor, accorde-la à Cursor. Le README liste aussi Python et uv pour Accessibilité. Quitte et rouvre l'app après avoir accordé les droits ; macOS demande souvent de relancer le processus avant que la nouvelle permission s'applique.

Si tu ne sais plus où tu en es, la commande de réinitialisation est `tccutil reset ScreenCapture` (et `tccutil reset Accessibility`). Elle efface seulement les demandes pour que macOS les repose. Elle ne peut accorder aucune permission.

## Le connecter à Claude Code ou à Cursor

Claude Code se règle en une ligne. Utilise `--scope user` pour l'avoir dans tous tes projets.

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

Cursor et Claude Desktop passent par du JSON. Le README donne cette entrée pour Claude Desktop (`~/Library/Application Support/Claude/claude_desktop_config.json`) ; Cursor lit la même structure `mcpServers` dans son fichier de réglages MCP.

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

Redémarre le client après modification. Tu devrais voir `macos-mcp` listé comme connecté.

Si tu pilotes aussi une VM Windows, nomme chaque entrée d'après sa cible, par exemple `macos-local` et `windows-vm`, pour que l'agent choisisse la bonne. Le côté Windows est expliqué dans [comment faire tourner Windows-MCP dans une VM UTM](/blogs/windows-mcp-server-for-mac-utm-vm), et le côté Linux dans [le contrôle de bureau Linux avec MCP](/blogs/linux-mcp-server-ubuntu-desktop-control).

## Le tester avec un agent

Commence par des demandes en lecture seule, puis une action sans danger. Colle ceci :

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

Tu devrais obtenir la description de la capture, une liste de fenêtres et TextEdit affichant ton texte. Si la capture revient vide ou que l'outil renvoie une erreur, va à la section Dépannage.

Si tu veux relire ou partager la session, [Subclip](subclip:inline-test-recording) est un éditeur vidéo IA qui se connecte aux serveurs MCP et a une app macOS, pratique pour couper un enregistrement d'écran en un clip court.

## Ce que les agents peuvent et ne peuvent pas faire

Un agent pilote la plupart des interfaces d'apps classiques : menus, boutons, champs de texte, gestion des fenêtres, presse-papiers et apps scriptables. Il bute à des endroits précis.

- **Champs de saisie sécurisés.** Les champs de mot de passe activent la saisie sécurisée, et macOS y bloque les frappes synthétiques. Le README de `macos-mcp` est franc : "Some specialized input fields may not properly receive keystrokes."
- **Boîtes de dialogue d'authentification système.** Le même README dit qu'il "Cannot interact with system authentication dialogs." Elles s'exécutent dans un contexte protégé. Un humain doit cliquer.
- **Apps peu accessibles.** Les apps à interface dessinée sur mesure exposent peu de choses à l'API d'accessibilité, donc l'agent retombe sur les captures et les coordonnées.
- **Autres permissions.** `macos-computer-use-mcp` liste aussi Automatisation (contrôle AppleScript de Calendrier, Notes, Mail et consorts) et Accès complet au disque pour les outils de fichiers. N'accorde que le nécessaire.

## Embarquer un serveur MCP macOS dans une app Electron

Oui, tu peux livrer un serveur MCP dans une app Electron pour qu'il s'installe sur le bureau de l'utilisateur, mais construis-en un étroit, pour ta propre app, plutôt que d'embarquer un serveur qui contrôle tout. Voici le principe.

1. Le processus principal d'Electron lance un serveur MCP embarqué comme processus enfant. Le serveur parle stdio, ou HTTP sur `127.0.0.1` uniquement.
2. Le client MCP de l'utilisateur (Claude, Cursor, VS Code) s'y connecte. En stdio, le client lance le binaire ; en HTTP, l'utilisateur ajoute l'URL locale.
3. Les outils que tu exposes sont propres à ton app, comme `myapp.get_ui_tree`, `myapp.click_element` et `myapp.get_logs`, pas « clique n'importe où à l'écran ».

Les permissions, c'est le point délicat. TCC lie une autorisation à la signature de code, à l'identifiant de bundle et au chemin de l'app. Si l'app n'est pas signée ou si son identité change, macOS la traite comme une nouvelle app et redemande. Les sources que j'ai trouvées disent que les processus enfants héritent en général du processus responsable, mais la chaîne peut se rompre, et l'ID de bundle par défaut du helper d'Electron est générique. Ce sont des retours de forums et de bug trackers, donc teste par toi-même.

Pour que ça marche en vrai :

- Signe avec une identité Developer ID stable et **notarise** l'app. Garde le même ID de bundle d'une mise à jour à l'autre.
- Ajoute un écran de premier lancement qui explique pourquoi tu as besoin d'Accessibilité et d'Enregistrement d'écran avant que macOS affiche sa demande.
- Si tes outils n'inspectent que l'interface de ta propre app, tu n'as peut-être besoin d'aucune des deux permissions. Préfère des hooks dans l'app (ton propre renderer, le protocole DevTools ou un pont IPC) au contrôle au niveau de l'OS.
- N'embarque jamais en douce un serveur de computer use généraliste. Ça donne à chaque agent connecté tout le Mac de l'utilisateur.

## Dépannage

| Erreur ou symptôme | Cause | Solution |
|---|---|---|
| La capture est vide ou l'outil renvoie une erreur | Enregistrement d'écran non accordé à l'app qui lance le serveur | Active-le dans Confidentialité et sécurité, quitte et rouvre l'app |
| Les clics et la saisie ne font rien | Accessibilité non accordée | Active Accessibilité pour le terminal ou l'éditeur, et pour Python/uv selon le README, puis relance-le |
| `permission_denied` (Hybrid Computer Use) | Permission système manquante | Le dépôt indique : "Restore the operating-system permission and restart the provider." |
| La vérification des permissions échoue alors que le parent a déjà l'accès | Vérification parasite dans `macos-mcp` | Définis `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (ça la rétrograde en avertissement) |
| La saisie passe mais rien n'apparaît dans un champ | Champ de saisie sécurisé ou spécialisé | Tape-le toi-même, ou utilise un champ non sécurisé pour le test |
| Impossible de cliquer sur une invite d'authentification | "Cannot interact with system authentication dialogs" | Valide-la à la main |
| Le serveur ne démarre pas | Python ou uv trop ancien | `macos-mcp` demande Python 3.11+, `macos-computer-use-mcp` demande 3.12+ |
| Les demandes de permissions reviennent après une mise à jour | L'autorisation était liée à un chemin ou une signature de binaire qui a changé | Utilise une app signée et stable, ou ré-accorde la permission |

## Sécurité

Un serveur MCP macOS, c'est le contrôle total du bureau. Tout ce que l'agent voit, il peut le cliquer, alors traite ça comme si tu prêtais ton clavier à quelqu'un.

- Utilise un autre utilisateur macOS, ou mieux une VM, pour les sessions d'agent. Voir [UTM pour l'automatisation de tests macOS](/blogs/utm-mcp-server-macos-test-automation).
- Ferme les gestionnaires de mots de passe, les onglets bancaires et les apps de messagerie avant de commencer.
- Accorde le minimum de permissions. Évite Accès complet au disque et Automatisation sauf si un outil en a besoin.
- Désactive les outils de shell ou d'AppleScript arbitraire quand tu n'as besoin que d'actions d'interface.
- Lie les transports HTTP à `localhost`, et n'expose jamais le port.
- Arrête le serveur quand tu as fini, et désinstalle le service launchd si tu en as installé un.
- Relis ce que l'agent compte faire avant d'approuver des étapes destructrices.

## Questions fréquentes

### Qu'est-ce qu'un serveur MCP macOS ?
C'est un programme local qui expose des actions du bureau Mac (captures, clics, saisie, arbre d'accessibilité, AppleScript) à un agent IA via le Model Context Protocol. L'agent appelle ces outils à ta place.

### De quelles permissions un serveur MCP macOS a-t-il besoin ?
Accessibilité pour la saisie et l'inspection de l'interface, et Enregistrement d'écran pour les captures. Certains serveurs utilisent aussi Automatisation pour AppleScript et Accès complet au disque pour les outils de fichiers. Accorde-les à l'app qui lance le serveur.

### Un agent peut-il taper dans un champ de mot de passe ?
En général non. Les champs de saisie sécurisés bloquent les frappes synthétiques, et ces serveurs ne peuvent pas piloter les boîtes de dialogue d'authentification système. Un humain doit les valider.

### Puis-je embarquer un serveur MCP macOS dans une app Electron ?
Oui. Lance-le comme processus enfant en stdio ou en HTTP sur localhost, signe et notarise l'app, et n'expose que des outils pour ta propre app. Les demandes de permissions s'attachent à l'identité signée de ton app, donc garde-la stable.

### Est-ce sûr de lancer un serveur MCP macOS sur mon Mac principal ?
C'est risqué. L'agent peut agir à ta place dans n'importe quelle app ouverte. Utilise un utilisateur jetable ou une VM pour tester.

## Prochaines étapes

Fais tourner le même agent sur un invité jetable, c'est le schéma le plus sûr : [UTM pour l'automatisation de tests macOS](/blogs/utm-mcp-server-macos-test-automation), et la version pensée pour la CI dans [serveurs MCP de machines virtuelles pour macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Si tu publies un guide comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'il se positionne sur des termes comme "macos mcp" et s'il est cité par la recherche IA.
