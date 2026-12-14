---
title: Utiliser un serveur MCP UTM pour automatiser les tests d'apps macOS
seoTitle: Serveur MCP UTM : automatiser les tests macOS
description: Lance macOS dans UTM, active SSH, installe-y un serveur MCP, accorde les permissions une fois à la main et pilote tes tests d'app depuis l'agent de ton Mac.
category: Automatisation de tests en VM
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: serveur mcp utm
keywords: [utm macos vm, machine virtuelle macos sur mac, utm invité macos, macos mcp dans une vm, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: Subclip est un éditeur vidéo IA qui peut se connecter à des serveurs MCP et propose une appli macOS, pratique pour transformer l'enregistrement d'un test d'agent en court clip de l'étape qui échoue.
rankizzBlurb: Rankizz t'aide à suivre si un guide technique se positionne sur des requêtes comme « utm macos vm » et comment la recherche IA le cite, via appli web, API REST et MCP.
---

Dans ce guide, je te montre comment faire tourner macOS dans UTM sur un Mac Apple Silicon, y installer un serveur MCP macOS et laisser un agent de ton Mac hôte tester une app là-dedans. L'agent clique dans un macOS jetable, pas sur ton vrai bureau.

Je n'ai pas encore testé exactement cette config. Les détails sur UTM, Apple et le serveur MCP viennent de la doc officielle, vérifiée le 2026-11-17. J'ai en revanche testé la version Windows (hôte macOS, UTM, invité Windows 11 ARM64), et le branchement entre l'hôte et l'invité repose sur la même idée. L'histoire est dans [serveur MCP UTM pour automatiser les tests Windows](/blogs/utm-mcp-server-windows-test-automation).

![Schéma : six étapes transforment un invité macOS sous UTM en VM prête pour l'agent. Crée une VM Virtualization pour macOS 12+, ajoute un utilisateur jetable avec Remote Login, puis lance macos-mcp en SSH sur localhost. Accorde Accessibility et Screen Recording une fois dans l'interface graphique de l'invité, car SSH ne peut pas le faire. Prends un snapshot ou un clone comme copie de référence, puis ouvre un tunnel vers le port 8000 depuis l'hôte et ajoute macos-vm à Claude Code.](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## Réponse rapide

1. Crée une VM macOS dans UTM (Virtualization, macOS 12+) et laisse-le télécharger l'IPSW le plus récent.
2. Termine l'installation, crée un utilisateur jetable et active **Session à distance** (Remote Login) dans Réglages Système > Général > Partage.
3. Trouve l'IP de l'invité (réseau partagé, en général `192.168.x.x`) et connecte-toi en SSH depuis l'hôte.
4. Installe `uv` dans l'invité et lance `uvx macos-mcp serve`.
5. Dans l'interface graphique de l'invité lui-même, accorde **Accessibilité** et **Enregistrement de l'écran** à l'app qui lance le serveur. Cette étape est incontournable et impossible en SSH.
6. Fais un snapshot de la VM, enregistre le serveur dans l'agent de ton hôte et lance un prompt de test.

## Ce qu'il te faut

| Élément | Prérequis |
|---|---|
| Hôte | Mac Apple Silicon. D'après la doc UTM, les invités macOS demandent un hôte Apple Silicon sous macOS 12 ou plus |
| Hyperviseur | UTM, avec le backend Apple Virtualization (les invités macOS ne sont pas émulés) |
| Invité | macOS, téléchargé par UTM sous forme d'IPSW |
| Disque | Prévois des dizaines de Go. Une image de base macOS Tart pèse environ 25 Go, une comparaison utile |
| Serveur MCP dans l'invité | `macos-mcp` (CursorTouch). Demande Python 3.11+ et uv |
| Client sur l'hôte | Claude Code ou Cursor |

Vérifie les limites avant de t'engager :

- **Deux VM en même temps.** La licence d'Apple autorise jusqu'à deux copies supplémentaires de macOS par Mac pour le développement et les tests. Un ingénieur DTS d'Apple explique sur les forums développeurs que le framework Virtualization impose un plafond strict de deux VM macOS, et qu'une troisième ne démarre pas. Je n'ai pas vérifié moi-même le texte actuel de la licence.
- **Fonctions UTM selon la version.** D'après la doc UTM sur les invités macOS : le partage du presse-papiers demande macOS 15+, la résolution d'affichage dynamique 14+, les états sauvegardés 14+, et les snapshots et le mode jetable macOS 27+. Sur un hôte plus ancien, prévois plutôt des clones.
- **Non vérifié :** le GPU passthrough (pars du principe qu'il n'y en a pas ; l'invité utilise le graphisme paravirtualisé d'Apple) et le comportement de la connexion iCloud dans les invités. Teste avec un compte local et passe l'identifiant Apple.

## Créer la VM macOS dans UTM

Crée-la avec l'option Virtualization, pas Emulate. Dans UTM, choisis Create a New Virtual Machine, puis Virtualization, puis macOS 12+. Si aucune des deux options n'apparaît, UTM te dit que ton système ne prend pas en charge les invités macOS.

Si tu ne choisis pas d'IPSW, UTM télécharge automatiquement le dernier macOS compatible, et la doc le recommande. Tu peux fournir un IPSW venant d'un site tiers, mais UTM ne se porte pas garant de ces fichiers.

Règle la mémoire et le CPU, démarre la VM et déroule l'assistant de configuration de macOS. Tu dois arriver sur un bureau. Crée un utilisateur jetable (par exemple `testuser`) et passe l'identifiant Apple.

## Activer la session à distance et trouver l'IP

Session à distance (Remote Login), c'est le serveur SSH de macOS. Active-la dans l'invité, puis connecte-toi en SSH depuis l'hôte pour lancer des commandes sans cliquer.

Dans l'invité : Réglages Système > Général > Partage > Session à distance, active-la et autorise ton utilisateur de test.

Trouve l'adresse dans le terminal de l'invité :

```bash
ipconfig getifaddr en0
```

Sur le réseau partagé qu'utilise UTM, les invités se retrouvent en général en `192.168.x.x`. Ensuite, depuis l'hôte :

```bash
ssh testuser@<vm-ip>
```

Tu dois obtenir un prompt de shell après avoir accepté la clé de l'hôte. Copie ta clé pour que l'agent n'ait pas besoin de mot de passe :

```bash
ssh-copy-id testuser@<vm-ip>
```

À titre de comparaison, les équivalents Windows et Linux sont dans [se connecter en SSH à une VM Windows depuis un Mac](/blogs/ssh-into-windows-vm-from-mac) et [se connecter en SSH à une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac).

## Installer un serveur MCP macOS dans l'invité

Installe uv et lance d'abord le serveur en stdio pour vérifier qu'il démarre. Ces commandes viennent du README de `macos-mcp`.

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

Tu dois voir le processus démarrer et attendre. Pour le rendre joignable depuis l'hôte, sers-le en streamable HTTP sur le loopback de l'invité :

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Garde-le sur `localhost` et passe par un tunnel SSH depuis l'hôte, plutôt que d'exposer le port 8000 au réseau :

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

Ensuite, sur l'hôte, vérifie le endpoint. Avec Windows-MCP, `curl -v http://<ip>:8000/mcp` a renvoyé `400 Bad Request: Missing session ID`, ce qui prouvait que le endpoint était joignable. Je m'attends à un 4xx similaire sur un endpoint MCP en streamable HTTP, mais je n'ai pas vu la réponse exacte de `macos-mcp`.

```bash
curl -v http://localhost:8000/mcp
```

## Accorder Accessibilité et Enregistrement de l'écran une fois, dans l'interface graphique

C'est là que ça coince vraiment. macOS ne laisse pas un script accorder ces deux permissions, donc tu les accordes une fois via le bureau graphique de l'invité.

Ouvre la fenêtre de la VM dans UTM (ou fais un partage d'écran vers elle), puis va dans Réglages Système > Confidentialité et sécurité et active :

- **Accessibilité** pour l'app qui lance le serveur (Terminal si tu le démarres de là, plus Python et uv d'après le README officiel).
- **Enregistrement de l'écran** pour cette même app.

Redémarre le terminal après avoir accordé les permissions. D'après le dépôt officiel, démarrer `macos-mcp` v0.3.10 ou plus récent déclenche une demande de consentement pour l'Accessibilité, donc la demande s'affiche dans l'interface de l'invité, pas dans ta session SSH.

Pourquoi c'est pénible en headless : les autorisations TCC vivent dans une base de données protégée. Les outils d'entreprise peuvent pré-approuver certaines permissions via un profil de gestion, mais d'après les sources que j'ai trouvées, l'Enregistrement de l'écran ne peut généralement pas être accordé en silence de cette façon et demande l'accord de l'utilisateur. Une VM sans gestion d'appareils n'a pas ce chemin. Je n'ai trouvé aucun moyen pris en charge d'accorder l'une ou l'autre permission en ligne de commande, donc prévois un passage manuel par image de VM. `tccutil reset` ne fait qu'effacer les autorisations, il n'en ajoute pas.

Une fois les permissions accordées, fais un snapshot ou un clone de la VM pour ne jamais le refaire. L'article suivant parle des [images de référence (golden images) sur plusieurs hyperviseurs](/blogs/virtual-machine-mcp-server-macos-test-automation).

## Faire un snapshot ou un clone de la VM

Fais un snapshot une fois les permissions accordées et l'invité au repos. D'après la doc UTM sur les invités macOS, les snapshots et le mode jetable ne sont pris en charge que depuis macOS 27 ; sur un hôte plus ancien, clone plutôt la VM depuis le menu VM d'UTM. Utilise le clone pour tes runs et garde l'original comme copie de référence.

## Piloter un test d'app macOS depuis l'agent de l'hôte

Enregistre le endpoint du tunnel dans ton client sur l'hôte, avec un nom qui dit ce qu'il contrôle. Le mien pour Windows s'appelle `windows-vm` ; ici, utilise `macos-vm`.

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

L'option `--transport http` est la méthode standard de Claude Code pour ajouter un serveur MCP en HTTP ; l'URL est celle du tunnel plus haut. Donne ensuite à l'agent un test bien délimité :

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

Tu dois voir l'app s'ouvrir dans la fenêtre de la VM pendant que ton hôte reste intact. Si tu veux le run en vidéo, [Subclip](subclip:inline-test-recording) est un éditeur vidéo IA qui peut se connecter à des serveurs MCP et propose une appli macOS : un enregistrement de la fenêtre UTM peut ainsi devenir un court clip de l'étape qui échoue.

## Dépannage

| Erreur ou symptôme | Cause | Solution |
|---|---|---|
| Pas d'option « Virtualization » ni « macOS 12+ » dans UTM | L'hôte n'est pas Apple Silicon ou est trop ancien | D'après la doc UTM : utilise un Mac Apple Silicon sous macOS 12+ |
| La troisième VM macOS ne démarre pas | Plafond de deux VM dans le framework Virtualization | Arrête d'abord une autre VM macOS |
| `ssh: connect to host ... port 22: Connection refused` | Session à distance désactivée | Active-la dans Partage, côté invité |
| `Permission denied (publickey,...)` | Utilisateur non autorisé ou clé non copiée | Autorise l'utilisateur dans Session à distance, lance `ssh-copy-id` |
| Capture d'écran vide | Enregistrement de l'écran non accordé dans l'invité | Accorde-le dans l'interface de l'invité, redémarre le terminal |
| Les clics ne font rien | Accessibilité non accordée | Accorde-la à Terminal, Python et uv |
| La vérification des permissions échoue à tort | Le processus parent a déjà l'accès | `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (README) |
| `curl: (7) Failed to connect to localhost port 8000` | Tunnel ou serveur non démarré | Démarre le serveur, puis le tunnel `ssh -L` |
| Snapshots absents | UTM ne les gère que depuis macOS 27 | Clone la VM à la place |

## Sécurité

La VM est la frontière de sécurité, alors garde-la comme telle. Un agent avec Accessibilité et Enregistrement de l'écran contrôle tout ce qui se trouve dans cet invité.

- Fais un snapshot ou un clone avant chaque run, et jette-le après.
- Utilise un utilisateur local jetable. Ne te connecte pas avec ton identifiant Apple et n'ajoute pas de vrais comptes.
- N'expose jamais le port MCP. Lie-le à `localhost` dans l'invité et passe par un tunnel SSH.
- Ne monte pas de dossiers de l'hôte et ne partage pas le presse-papiers si le test n'en a pas besoin.
- Limite Session à distance à l'utilisateur de test, avec authentification par clé.
- Dis à l'agent de s'arrêter devant les boîtes de dialogue de mot de passe ou d'authentification. Ces serveurs ne savent de toute façon pas les piloter.

## Questions fréquentes

### Peut-on faire tourner une VM macOS dans UTM sur Apple Silicon ?
Oui. Choisis Virtualization et macOS 12+ dans l'assistant de nouvelle VM. UTM peut télécharger le dernier IPSW pour toi. L'hôte doit être un Mac Apple Silicon.

### Combien de VM macOS peut-on faire tourner en même temps ?
Deux. La licence d'Apple autorise deux copies supplémentaires par Mac pour le développement et les tests, et le framework Virtualization impose un plafond strict de deux, d'après un ingénieur DTS d'Apple sur les forums développeurs.

### Peut-on accorder Accessibilité et Enregistrement de l'écran en SSH ?
Je n'ai trouvé aucun moyen pris en charge. Accorde-les une fois dans l'interface graphique de l'invité, sous Confidentialité et sécurité, puis fais un snapshot ou un clone de la VM pour les conserver.

### UTM gère-t-il les snapshots pour les invités macOS ?
D'après la doc d'UTM, les snapshots et le mode jetable pour les invités macOS demandent macOS 27 ou plus récent. Avec une version plus ancienne, tu peux cloner la VM.

### Faut-il exposer le port MCP sur le réseau de la VM ?
Non. Sers-le sur `localhost` dans l'invité et fais un tunnel avec `ssh -L`. Quiconque atteint le port peut contrôler la VM.

## Pour aller plus loin

Essaie le même flux avec d'autres invités : [Windows](/blogs/utm-mcp-server-windows-test-automation) et [Linux](/blogs/utm-mcp-server-linux-test-automation). Côté hôte, regarde [comment configurer un serveur MCP macOS](/blogs/macos-mcp-server-computer-use). Quand tu publies ton propre article, [Rankizz](rankizz:inline-guide-tracking) te dit s'il se positionne sur « utm macos vm » et s'il est cité par la recherche IA.
