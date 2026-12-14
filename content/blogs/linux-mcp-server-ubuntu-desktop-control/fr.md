---
title: Comment installer un serveur MCP Linux pour piloter un bureau Ubuntu
seoTitle: Serveur MCP Linux : piloter un bureau Ubuntu
description: Installe un serveur MCP de contrôle du bureau sur Ubuntu, compare les options, choisis X11 plutôt que Wayland et accède-y depuis un Mac par tunnel SSH.
category: Serveurs MCP
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: serveur mcp linux
keywords: [linux mcp, serveur mcp ubuntu, serveur mcp pour bureau linux, computer use linux, mcp computer use linux, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip est un éditeur vidéo IA qui se connecte aux serveurs MCP, tu peux donc sortir un clip net d'un agent qui pilote ton bureau Linux pour un rapport de bug ou une démo.
rankizzBlurb: Rankizz suit tes positions et tes citations dans la recherche IA via une appli web, une API REST et MCP, ce qui permet de vérifier si un guide comme celui-ci est trouvé.
---

À la fin de ce guide, tu auras un serveur MCP qui tourne sur un bureau Ubuntu et qui permet à un agent IA de faire des captures d'écran, de lire l'arbre d'accessibilité, de cliquer, de taper et de mettre le focus sur des fenêtres. Tu sauras aussi comment l'atteindre en sécurité depuis un Mac. C'est pour toi si tu pilotes déjà Windows ou macOS avec un agent et que tu veux la version Linux.

Une précision honnête. C'est un guide d'installation issu de recherches. Les commandes viennent des README et de la doc officielle, vérifiés le 2026-11-17. Je n'ai pas encore lancé exactement cette installation Linux. J'ai testé la version Windows (un invité Windows 11 ARM64 dans UTM, avec `windows-mcp` en HTTP sur le port 8000), et la structure Linux est la même : l'agent sur le Mac, le serveur MCP dans la machine que tu veux piloter. Quand je n'ai pas pu vérifier un point côté officiel, je le dis.

![Schéma : sur le Mac, Claude Code a une entrée linux-vm pour http://127.0.0.1:5200/mcp avec un bearer token. Un tunnel ssh -N -L 5200 atteint computer-use-linux mcp --listen 127.0.0.1:5200, lancé dans la session de bureau d’Ubuntu on Xorg. Le serveur lit l’arbre d’accessibilité AT-SPI et utilise xdotool, wmctrl et xprop pour la saisie et les fenêtres, afin de faire des captures, cliquer et taper dans les applis du bureau. Une requête sans token reçoit 401, preuve que le tunnel marche. Wayland demande plus de réglages, commence donc par X11.](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## Réponse courte

Le chemin documenté le plus court, c'est `computer-use-linux` sur une session X11 d'Ubuntu, en écoute sur localhost et atteint via un tunnel SSH.

1. Connecte-toi à Ubuntu 24.04 avec « Ubuntu on Xorg » (ou utilise XFCE).
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. Crée un fichier de token et lance `computer-use-linux mcp --listen 127.0.0.1:5200` dans la session de bureau.
5. Depuis le Mac : `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`
6. Ajoute `http://127.0.0.1:5200/mcp` à ton client MCP avec un bearer token.

## Ce qu'est un serveur MCP de contrôle du bureau Linux

Un serveur MCP de contrôle du bureau donne à l'agent les mêmes entrées qu'une personne : écran, souris, clavier et fenêtres. Ce n'est pas un serveur MCP shell ou SSH, qui exécute des commandes mais ne peut ni voir ni cliquer dans une appli graphique. Pour tester une application graphique Linux, il te faut le premier type. Pour installer des paquets et lire des logs, le second suffit, et tu peux utiliser les deux.

La plupart des serveurs Linux reposent sur trois couches. AT-SPI fournit un arbre structuré des boutons et des champs. Les outils X11 comme `xdotool` et `wmctrl` injectent les entrées et gèrent les fenêtres. Un chemin de capture récupère les pixels.

## Les vraies options

J'ai vérifié chacune sur sa page officielle. La colonne du transport compte, parce que ton agent est sur une autre machine.

| Serveur | Support Linux | Transport | Notes |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME, KDE, Hyprland, niri, COSMIC, i3, Sway, X11 générique | stdio par défaut ; HTTP avec `--listen` | Rust, MIT, sur npm et crates.io. X11 marche mais n'est pas la cible principale |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | Linux X11 via AT-SPI2, X11, XTest ; aussi macOS et Windows | stdio seulement (documenté) | MIT. Tu compiles le binaire Linux à partir du code Go. Son README conseille d'utiliser une VM jetable |
| gui-user (Yaskawa-Global) | X11 via AT-SPI2 et xdotool | pas vérifié | Listé sur Glama ; non vérifié de mon côté |
| desktop-mcp | Le paquet PyPI de ce nom semble réservé à Windows | n/a | Je n'ai pas pu confirmer de build Linux, donc je l'ai écarté |

Si tu as vu `desktop-mcp` ou `linux-computer-use` dans d'autres comparatifs, considère-les comme non vérifiés. Je n'ai pas trouvé de pages officielles que je puisse confirmer pour un bureau Linux.

## Commence par X11, pas par Wayland

X11 est le chemin facile pour démarrer parce que `xdotool`, `wmctrl` et XTest peuvent cliquer et taper sans demander la permission. Sous Wayland, une appli n'a pas le droit d'injecter des entrées dans les autres fenêtres par défaut. `computer-use-linux` contourne ça avec `/dev/uinput`, le portail RemoteDesktop ou une extension GNOME Shell, ce qui demande plus de réglages et une déconnexion.

Il y a un hic. Ubuntu 25.10 et les versions suivantes ont retiré la session GNOME Xorg, donc il n'y a plus d'entrée « Ubuntu on Xorg » à la connexion. Ubuntu 22.04 et 24.04 ne sont pas concernés. Si tu es sur une version plus récente, installe Xubuntu ou ajoute XFCE (`sudo apt install xfce4`) et choisis cette session.

## Étape 1 : obtenir une session de bureau X11

Il te faut une session graphique ouverte, pas juste un shell. Sur Ubuntu 24.04, déconnecte-toi, clique sur ton nom, clique sur l'engrenage et choisis « Ubuntu on Xorg ». Vérifie :

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

Tu dois voir `x11` et quelque chose comme `:0`. Si tu vois `wayland`, tu es sur la mauvaise session.

Sur une machine sans écran, il n'y a pas encore de session. Regarde [le guide du serveur MCP pour machine virtuelle](/blogs/virtual-machine-mcp-server-linux-test-automation) pour XFCE avec xrdp ou un écran virtuel.

## Étape 2 : installer le serveur et les outils X11

Installe les outils que le README officiel liste pour X11 (`xdotool` pour les entrées, `wmctrl` et `xprop` pour les fenêtres). `xprop` est fourni dans `x11-utils`.

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

Tu dois voir une liste de sous-commandes dont `mcp`, `doctor` et `setup`. Les binaires précompilés demandent glibc 2.28 ou plus récent, ce qu'ont Ubuntu 22.04 et 24.04. Je n'ai pas vérifié s'il existe un binaire ARM64 précompilé pour chaque version. Si npm n'en trouve pas, `cargo install computer-use-linux` compile depuis les sources.

Une réponse de chat précédente suggérait aussi `scrot`, `imagemagick` et `zenity`. Le README que j'ai lu ne les liste pas comme obligatoires, donc je les ai laissés hors de l'installation de base.

## Étape 3 : lancer le contrôle de disponibilité

Lance ça dans la session de bureau, avec le même utilisateur que celui qui est connecté :

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

D'après la doc, `can_register_mcp_tools`, `can_build_accessibility_tree`, `can_send_development_input` et `can_query_windows` doivent valoir `true` et `blockers` doit être vide. La commande `doctor` ne fait pas de capture d'écran, donc la voie de capture peut apparaître comme `unverified` jusqu'à ce que l'agent en fasse une.

## Étape 4 : démarrer le serveur pour qu'un Mac puisse l'atteindre

`computer-use-linux` est en stdio par défaut. Pour un agent distant, démarre son mode HTTP en loopback avec un token :

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

D'après le README, l'endpoint est `/mcp`, les clients envoient `Authorization: Bearer <token>`, et un token absent ou faux renvoie 401. Un bind hors loopback comme `0.0.0.0` demande aussi `--allowed-host NAME` pour chaque nom d'hôte client. Le mode HTTP refuse de démarrer si `COMPUTER_USE_LINUX_ENABLE_SHELL=1` est défini. Le port est en HTTP simple, donc garde-le en loopback et passe par un tunnel.

Lance-le depuis un terminal dans la session de bureau. Le serveur a besoin du D-Bus et d'AT-SPI de la session, qu'une simple connexion SSH n'a pas.

## Étape 5 : l'atteindre depuis le Mac

Il y a trois routes. Je les classe dans l'ordre où je les essaierais.

1. **Tunnel SSH vers le serveur HTTP (parties documentées uniquement).** Garde le bind sur `127.0.0.1` et redirige le port. Voir [se connecter en SSH à une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac).
2. **HTTP direct sur un réseau privé.** Fais le bind sur l'adresse de la VM avec `--allowed-host` et un token. C'est ce que j'ai fait avec mon installation Windows, où le Mac joignait `http://<vm-ip>:8000/mcp`.
3. **stdio via SSH ou un pont.** Pour les serveurs stdio seulement, comme Hybrid Computer Use, un lancement du genre `ssh user@host computer-use-linux mcp` ou un pont comme `supergateway` ou `mcp-proxy` est possible. `supergateway` documente `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` avec l'endpoint sur `/mcp`. `mcp-proxy` documente `mcp-proxy --port=8080 -- <cmd>` et fait son bind sur `127.0.0.1` par défaut. Je n'ai pas pu vérifier que l'un ou l'autre marche avec un serveur de contrôle du bureau. Le lancement stdio via SSH n'est pas vérifié non plus, et il doit en plus transmettre `DISPLAY`, `DBUS_SESSION_BUS_ADDRESS` et `XDG_RUNTIME_DIR`.

Pour la route 1, ouvre le tunnel sur le Mac :

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

Puis teste. Une requête brute sans token doit être rejetée :

```bash
curl -i http://127.0.0.1:5200/mcp
```

D'après le README, tu dois voir `401`. Sous Windows, le même test a renvoyé `400 Bad Request: Missing session ID`. Dans les deux cas, une erreur HTTP rapide veut dire que le Mac a bien atteint le serveur.

## Étape 6 : connecter ton agent sur le Mac

Avec Claude Code, ajoute le serveur en HTTP avec l'en-tête du token :

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

Les autres clients demandent les mêmes deux valeurs, une URL et un en-tête bearer. J'ai appelé l'entrée `linux-vm`, comme mon entrée `windows-vm`.

## Teste avec un agent

Colle ça dans l'agent. Lance-le seulement sur un snapshot d'une machine jetable.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

Le serveur expose aussi `list_windows`, `click`, `type_text`, `press_key` et `perform_action`. Attention, `get_app_state` doit passer en premier à chaque tour, comme le disent les instructions du serveur lui-même.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `401` avec curl | Pas de bearer token | Normal. Envoie `Authorization: Bearer <token>` depuis le client |
| `403` du serveur | Hôte non autorisé, ou un en-tête `Origin` est présent | Ajoute `--allowed-host NAME` ; les clients navigateur ne sont pas supportés |
| `404 Session not found` | La session inactive a expiré après une heure | Réinitialise la session MCP |
| `doctor` affiche des blockers | AT-SPI ou D-Bus absent, ou mauvaise session | Lance `computer-use-linux setup`, démarre depuis la session de bureau |
| Le serveur refuse de démarrer en mode HTTP | `COMPUTER_USE_LINUX_ENABLE_SHELL=1` est défini | Retire-le, ou utilise stdio |
| `can_query_windows` à false sous GNOME Wayland | Extension Shell manquante | Lance `computer-use-linux setup-window-targeting`, déconnecte-toi puis reconnecte-toi, ou passe sur Xorg |
| Le clic sur un élément est refusé | `snapshot_id` périmé | Rappelle `get_app_state` et utilise le nouvel ID |

## Sécurité

Un serveur de contrôle du bureau peut cliquer, taper, lire les fichiers visibles à l'écran et, si tu l'actives, exécuter des commandes shell. Traite la machine comme jetable.

- Utilise un utilisateur Ubuntu jetable et un snapshot ou un clone sur lequel tu peux revenir.
- N'y laisse ni clés SSH, ni sessions de navigateur, ni tokens d'API.
- Laisse `run_shell` désactivé. Il tourne avec tous les droits de l'utilisateur du serveur.
- Fais le bind sur `127.0.0.1`, utilise le bearer token et passe par un tunnel. N'expose jamais le port sur internet ni sur une box.
- Le README de Hybrid Computer Use de Microsoft dit que les tâches non fiables doivent tourner sur un bureau dédié ou une VM jetable.

Pour enregistrer une exécution pour un rapport de bug, [Subclip](subclip:inline-agent-run-clip) est un éditeur vidéo IA qui se connecte aux serveurs MCP, pratique pour transformer un enregistrement d'écran de l'agent en clip court.

## Questions fréquentes

### Existe-t-il un serveur MCP pour Linux ?
Oui. `computer-use-linux` et Hybrid Computer Use de Microsoft contrôlent tous les deux un bureau Linux. Il existe aussi des serveurs MCP shell et SSH, mais ils ne peuvent ni voir ni cliquer dans une interface graphique.

### Un serveur MCP Linux marche-t-il sous Wayland ?
`computer-use-linux` supporte plusieurs bureaux Wayland, mais les entrées passent par `/dev/uinput`, un portail ou une extension GNOME Shell. X11 demande moins de réglages, donc commence par là.

### Un agent sur Mac peut-il utiliser un serveur MCP qui ne supporte que stdio ?
Oui, en principe, en le lançant via SSH ou en l'enveloppant dans un pont stdio vers HTTP. Je n'ai pas vérifié ce chemin pour un serveur de contrôle du bureau. `computer-use-linux` évite le problème avec son propre mode HTTP `--listen`.

### Lequel choisir, computer-use-linux ou Hybrid Computer Use ?
Prends `computer-use-linux` si tu veux installer un paquet et avoir un mode HTTP distant. Prends Hybrid Computer Use si tu veux un seul serveur MCP pour Linux, macOS et Windows et que compiler depuis les sources pour du stdio en local ne te gêne pas.

### Ai-je besoin d'une VM ?
Non. Une machine Ubuntu dédiée fait l'affaire, tant qu'elle a une session graphique. Une VM rend juste les snapshots plus faciles.

## Et ensuite

Si ta machine Linux est un invité UTM, suis [le guide UTM](/blogs/utm-mcp-server-linux-test-automation). Pour une installation de test indépendante de l'hyperviseur, lis [le guide des machines virtuelles](/blogs/virtual-machine-mcp-server-linux-test-automation). L'équivalent Windows, c'est [serveur MCP Windows pour Mac](/blogs/windows-mcp-server-for-mac-utm-vm), et celui de macOS, c'est [serveur MCP macOS computer use](/blogs/macos-mcp-server-computer-use).

Si tu publies un guide comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'il se positionne et s'il est cité par la recherche IA.
