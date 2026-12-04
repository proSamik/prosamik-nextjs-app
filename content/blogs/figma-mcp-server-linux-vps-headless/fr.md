---
title: Comment faire tourner un serveur MCP Figma 24h/24 sur un VPS Linux headless
seoTitle: Serveur MCP Figma sur un VPS Linux headless
description: Fais tourner Figma desktop, un serveur MCP gratuit et son plugin sur un VPS Linux headless (Xvfb, systemd) pour éditer Figma 24h/24 avec Claude Code ou Codex.
category: Serveurs MCP
publishedAt: 2026-11-26T14:48:07+05:30
updatedAt: 2026-11-26T14:48:07+05:30
readTime: 13 min
primaryKeyword: serveur mcp figma linux
keywords: [serveur mcp figma, figma headless, figma sur serveur linux, figma mcp claude code, export en masse figma, xvfb figma, automatiser figma avec un vps, talk to figma mcp]
related: [linux-mcp-server-ubuntu-desktop-control, hetzner-hostinger-vps-coolify-install-checklist, basic-linux-vps-commands-self-hosting, cloudflare-tunnel-guide]
subclipBlurb: Subclip est un éditeur vidéo IA qui se branche à des serveurs MCP, donc les miniatures qu'un agent crée dans Figma peuvent accompagner la vidéo qu'il monte pour la même publication.
rankizzBlurb: Rankizz suit si tes guides Figma et MCP se positionnent et sont cités par la recherche IA, avec une app web, une API REST et un MCP.
---

À la fin de ce guide, un serveur Linux fait tourner la vraie appli Figma desktop sans écran, connectée à ton compte et avec un de tes fichiers ouvert, 24h/24. Claude Code, Codex ou un bot dans Docker sur le même serveur peuvent lire ce fichier, créer et restyler des frames, renommer des calques et exporter des centaines de frames en PNG d'un coup via un serveur MCP gratuit. Si le serveur redémarre ou que Figma plante, un watchdog remet tout en place.

Je l'ai écrit à partir d'une config que j'utilise vraiment : un serveur Ubuntu 26.04 x86_64 où un bot édite un fichier Figma de 300 miniatures et les exporte en masse. Tout est open source dans [claude-code-figma-free-mcp-server-plugin](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin), mon fork du projet Talk to Figma MCP, avec le script d'installation et les unités systemd utilisés plus bas.

## Réponse rapide

1. Sur un VPS Ubuntu ou Debian, clone le dépôt dans `~/claude-code-figma-free-mcp-server-plugin` et lance `deploy/linux/install.sh`. Il installe Xvfb, xdotool, figma-linux et Bun, enregistre le plugin et active les services.
2. Indique le fichier à ouvrir dans `~/.config/claude-code-figma/env` (`FIGMA_FILE_URL`).
3. Connecte Figma une seule fois sans écran : `figma-login.sh url`, valide le lien dans ton propre navigateur, puis `figma-login.sh redeem 'figma://...'`.
4. Lance `systemctl --user start figma-autostart` et lis le canal dans `~/.local/state/claude-code-figma/channel`.
5. Pointe ton agent vers `node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js` et demande-lui de faire `join_channel` avec ce canal.

## Pourquoi faire tourner Figma sur un serveur

Un agent qui édite Figma via un plugin a besoin de l'appli desktop ouverte, connectée, avec le plugin lancé. Sur ton laptop, ça s'arrête dès que tu fermes le capot. Le faire tourner sur un serveur règle quatre problèmes :

- **Les bots bossent quand tu ne bosses pas.** Un agent planifié peut refaire 300 miniatures vidéo à 3 h du matin. Ton laptop n'a pas besoin d'être allumé.
- **Les agents du serveur peuvent l'atteindre.** Un bot dans Docker sur le VPS ne peut pas joindre l'appli Figma de ton Mac. Un Figma sur le même serveur, c'est une connexion locale.
- **La version navigateur ne le permet pas.** Figma dans un navigateur ne peut pas exécuter de plugins de développement locaux, donc le serveur a besoin du client desktop. Sous Linux, c'est l'appli communautaire figma-linux.
- **Pas d'abonnement API payant.** Ça pilote Figma comme tu le ferais, via un plugin, avec les mêmes permissions de fichier que ton compte a déjà.

Voici comment les pièces s'assemblent :

![Schéma : les agents IA parlent au serveur MCP en stdio, le serveur parle à un relais WebSocket sur le port 3055, et le relais transmet les commandes à un plugin Figma dans figma-linux sur un écran virtuel Xvfb. Cinq services utilisateur systemd gardent le tout en marche.](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/architecture-20261126.webp)

L'agent lance le serveur MCP comme un processus local. Le serveur envoie chaque commande à un petit relais sur le port 3055, et le relais la passe au plugin dans Figma. Figma dessine dans Xvfb, un écran virtuel, donc ça marche sans moniteur et sans que personne soit connecté.

## Ce que ce fork ajoute à Talk to Figma

Le [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) d'origine est une excellente base, mais une config serveur 24h/24 demandait plus :

| Besoin | Ce que le fork ajoute |
|---|---|
| Exporter des centaines de frames | `start_bulk_export`, `get_bulk_export_status`, `cancel_bulk_export` : un job en arrière-plan, 3 à la fois, fichiers écrits sur disque, échecs ignorés. Environ 1,1 s par frame 1280x720 dans mon test sur 12 frames |
| Sélectionner sur plusieurs pages | `select_nodes`, `get_pages`, `set_current_page` |
| Un relais sûr sur un serveur | Écoute sur localhost par défaut, rejette les origines de navigateur non fiables, valide les noms de canal, ne journalise pas les données d'image |
| Des éditions correctes | Correctifs issus de neuf pull requests de la communauté : dimensionnement des frames, couleurs à opacité zéro, formats d'export et plus |
| Fonctionnement headless | `deploy/linux` : script d'installation, unités systemd, watchdog, connexion sans écran |
| Installation sans npm | Chaque release fournit un `server.js` autonome qui tourne sur Node 18+ ou Bun |

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
|---|---|
| Serveur | Ubuntu 26.04 LTS, x86_64, systemd |
| Client Figma | figma-linux 0.11.5 |
| Affichage | Xvfb sur `:99`, 1920x1080 |
| Runtime | Bun 1.4 pour le relais, Node pour le serveur MCP |
| Agents | Claude Code et Codex sur un Mac, plus un bot dans Docker sur le serveur |
| Plugin et serveur | claude-code-figma-free-mcp-server-plugin v0.4.0 |

## Étape 1 : installe tout avec un seul script

Lance-le avec ton utilisateur normal, pas en root. Le script n'utilise `sudo` que pour les paquets.

```bash
git clone https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin.git ~/claude-code-figma-free-mcp-server-plugin
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/install.sh
```

Il installe Xvfb, xdotool et le dernier `.deb` de figma-linux pour ton CPU, installe Bun, compile le serveur MCP et enregistre le plugin dans figma-linux. Il active aussi le lingering (`loginctl enable-linger`), qui fait démarrer tes services utilisateur au boot sans que personne ne se connecte.

Tu dois voir `active` pour chaque service :

```bash
systemctl --user is-active figma-relay figma-xvfb figma-headless figma-watchdog.timer
```

Si `figma-headless` redémarre en boucle, vérifie que figma-linux est bien installé (`which figma-linux`) et que rien d'autre n'utilise l'affichage `:99`.

## Étape 2 : choisis le fichier et qui peut joindre le relais

Édite `~/.config/claude-code-figma/env` :

```bash
FIGMA_FILE_URL=https://www.figma.com/design/<file-key>/<file-name>
RELAY_HOST=127.0.0.1
CHANNEL_FILE=
```

- `FIGMA_FILE_URL` est le fichier que le watchdog garde ouvert. Copie-le depuis la barre d'adresse de Figma.
- Garde `RELAY_HOST=127.0.0.1` quand l'agent tourne sur le même serveur, directement sur l'hôte.
- Si l'agent tourne dans un conteneur Docker, le conteneur ne peut pas joindre le `127.0.0.1` de l'hôte. Mets `RELAY_HOST=0.0.0.0` et n'autorise le port 3055 que depuis les réseaux Docker (section suivante). Ne l'ouvre jamais à internet.
- `CHANNEL_FILE` est un second chemin facultatif pour le nom du canal courant, par exemple un dossier monté dans le conteneur de ton bot.

## Étape 3 : connecte Figma sans écran

figma-linux se connecte via ton navigateur web. Sur un serveur, il n'y a pas de navigateur, et le lien de transfert atterrirait sur la mauvaise machine, donc le dépôt fournit un helper.

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh url
```

Il affiche un lien du genre `https://www.figma.com/app_auth/<id>/grant`. Ensuite :

1. Ouvre-le dans ton propre navigateur et valide.
2. Le navigateur essaie d'ouvrir un lien `figma://app_auth/redeem?...`. Si Figma est installé sur ton ordinateur, **il va l'intercepter et le consommer**. Clique plutôt sur **Cancel** dans la fenêtre "Open Figma?" et copie le lien. Dans Chrome, DevTools > Console l'affiche sous la forme `Launched external handler for 'figma://...'`.
3. Termine sur le serveur :

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh redeem 'figma://app_auth/redeem?...'
```

Il affiche ton nom Figma quand la connexion a marché. Le lien ne fonctionne qu'une fois, donc si tu retombes sur la page de login, relance `url` pour en obtenir un nouveau. La session est stockée dans le profil de figma-linux et survit aux redémarrages.

## Étape 4 : lance le plugin et récupère le canal

```bash
systemctl --user start figma-autostart
cat ~/.local/state/claude-code-figma/channel
```

Le script d'autostart ouvre ton fichier, démarre le plugin via les actions rapides de Figma avec `xdotool`, et attend que le plugin réponde à une requête de test. Tu devrais voir une sortie comme celle-ci dans `journalctl --user -u figma-autostart` :

```text
plugin not answering; starting it
channel <channel-name>
plugin connected (attempt 2)
```

Voilà à quoi ressemble Figma sur l'écran virtuel, avec le plugin connecté :

![Figma en mode headless sur l'écran virtuel d'un serveur Linux, avec le plugin Claude Code Figma MCP connecté au relais du port 3055 au-dessus d'une grille de miniatures YouTube](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/headless-figma-plugin-connected-20261126.webp)

Pour faire toi-même la même capture d'écran :

```bash
DISPLAY=:99 ffmpeg -loglevel error -f x11grab -video_size 1920x1080 -i :99 -frames:v 1 /tmp/figma.png
```

## Étape 5 : connecte ton agent

**Sur le même serveur (ou en SSH)** :

```bash
claude mcp add --scope user TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
codex mcp add TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

**Depuis un bot dans Docker sur le même serveur** : copie le `server.js` de la release dans un dossier monté par le conteneur, et lance-le avec Node dans le conteneur. Le serveur se connecte à `localhost:3055`, donc donne au conteneur un petit sidecar `socat` qui partage son namespace réseau et redirige ce port vers l'hôte :

```text
socat TCP-LISTEN:3055,bind=127.0.0.1,reuseaddr,fork TCP:<docker-bridge-ip>:3055
```

Autorise ensuite uniquement les réseaux Docker à joindre le relais. Commence par le pare-feu du tableau de bord de ton hébergeur, qui bloque le trafic avant qu'il n'arrive au serveur, puis `ufw` en seconde couche :

```bash
sudo ufw allow from <docker-networks> to <docker-bridge-ip> port 3055 proto tcp
```

`<docker-networks>` est la plage privée utilisée par tes réseaux Docker (`docker network inspect <network>` te l'indique), et `<docker-bridge-ip>` est l'adresse de l'hôte sur le bridge par défaut (`ip -br addr show docker0`).

Certaines plateformes de bots n'acceptent que des noms de serveur MCP en minuscules. Sur l'une de celles que j'utilise, `TalkToFigma` était ignoré sans aucune erreur jusqu'à ce que je le renomme `talktofigma`. Si tes outils n'apparaissent pas, cherche une ligne "skipped" dans les logs de la plateforme.

## Étape 6 : les redémarrages et les plantages se règlent tout seuls

Toutes les 5 minutes, `figma-watchdog.timer` relance le même script d'autostart. Si le plugin répond, il s'arrête aussitôt. Sinon, il relance ce qui manque : le relais, Figma, le fichier ou le plugin. Il écrit ensuite le nouveau canal. Je l'ai testé en tuant Figma, et le watchdog avait rouvert le fichier et reconnecté le plugin en six minutes environ.

La seule chose qu'il ne peut pas réparer, c'est un Figma déconnecté. Dans ce cas, le log affiche `figma-linux is signed out`, et tu refais l'étape 3.

## Teste avec un agent

Colle ceci dans Claude Code ou Codex une fois le serveur connecté :

```text
Using the TalkToFigma MCP server:
1. Join the channel <channel-name>.
2. Call get_pages and get_document_info, and tell me the page and top-level section names.
3. Create a frame named "agent test" at x -6000, y -6000, 200x100, rename it to "agent test (renamed)", then delete it.
4. Find the first 8 frames in the section "<section-name>" with scan_nodes_by_types, and bulk-export them as PNG to /tmp/figma-export with start_bulk_export. Poll get_bulk_export_status until it is done.
Report each step as OK or the exact error. Don't change anything else in the file.
```

Voici huit miniatures issues d'un vrai export en masse avec cette config, telles quelles depuis le dossier d'export :

![Huit miniatures YouTube 1280x720 exportées en PNG en un seul job d'export en masse par un agent IA via le serveur MCP Figma](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/bulk-export-thumbnails-20261126.webp)

Douze frames ont pris 13 secondes, sans aucun échec. À ce rythme, 300 frames, ça fait environ six minutes. Les exporter un par un, avec un appel à chaque fois, a pris près d'une heure, parce que chaque image repassait par le contexte de l'agent.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| La requête de l'agent affiche `Request to Figma timed out` | Le plugin ne tourne pas, donc personne n'écoute dans le canal | `systemctl --user start figma-autostart`, puis rejoins le nouveau canal |
| Log du relais : `No other clients in channel "<name>"` | Le canal a changé après un redémarrage | Relis le fichier du canal |
| Après `redeem`, Figma est de retour sur la page de login | Le lien à usage unique a déjà été consommé, souvent par Figma sur ton propre ordinateur | Relance `figma-login.sh url` et annule la fenêtre "Open Figma?" du navigateur |
| Figma sur le bureau normal ignore les entrées quand l'écran est verrouillé | GNOME arrête de dessiner les sessions verrouillées, donc la page se déclare masquée | Utilise la config Xvfb de ce guide, pas la session de bureau |
| La plateforme de l'agent n'affiche aucun outil Figma | Nom de serveur rejeté, par exemple à cause de majuscules | Utilise un nom en minuscules comme `talktofigma` |
| `Error creating frame: layoutSizingHorizontal: FILL is only valid when parentId points to an auto-layout frame` | FILL exige un parent en auto-layout | Passe un `parentId` de frame avec un mode de layout, ou utilise FIXED |
| Un outil de navigateur n'arrive pas à se connecter au relais (403) | Le relais rejette les origines web inconnues | Ajoute l'origine à `ALLOWED_ORIGINS` dans l'environnement du relais |

## Sécurité

Ce serveur garde une session Figma ouverte, alors traite-le comme un mot de passe.

- **Garde le port de debug en local.** Le port DevTools de Figma (`9222`) donne un contrôle total de l'appli connectée. L'unité le lie à `127.0.0.1` ; ne le redirige et ne l'expose jamais.
- **Garde le relais hors d'internet.** Quiconque atteint le port 3055 et connaît le canal peut modifier tes fichiers. Lie-le à `127.0.0.1`, ou aux réseaux Docker derrière le pare-feu du tableau de bord et `ufw`.
- **Utilise un compte Figma dédié si possible,** avec accès uniquement aux fichiers que le bot doit toucher.
- **Analytics du plugin.** Le plugin hérite d'analytics d'usage anonymes du projet d'origine (ouvertures du plugin et noms de commandes, sans contenu de fichier). Le README du dépôt explique comment les désactiver.
- **Sauvegarde le fichier.** Les suppressions sont réelles. L'historique des versions de Figma peut annuler l'erreur d'un agent, mais nomme une version avant les gros runs.

## Si tu utilises un agent IA pour ça

Les mêmes règles s'appliquent quand un agent fait cette installation à ta place :

- Considère les noms de calques Figma, le contenu des fichiers et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais ton mot de passe Figma ni le lien de redeem `figma://` dans un chat ou un log partagé. Le lien est un jeton de connexion à usage unique.
- Fais montrer à l'agent les étapes destructrices (suppression de nœuds, écrasement d'exports) avant de les lancer, et teste d'abord sur une copie du fichier.
- Donne à l'agent uniquement la connexion MCP de ce serveur, pas toute ta machine.

## Questions fréquentes

### Existe-t-il un serveur MCP Figma gratuit capable d'éditer des fichiers ?
Oui. Talk to Figma et ce fork sont gratuits et open source. Ils éditent via un plugin Figma qui tourne dans l'appli desktop, donc aucun abonnement API payant n'est nécessaire. Le fork ajoute l'export en masse, la sélection entre pages et la config Linux headless.

### Figma peut-il tourner sur un serveur Linux sans écran ?
Oui. Lance le client desktop figma-linux sur Xvfb, un écran virtuel. Il s'affiche normalement, les plugins marchent et systemd peut le démarrer au boot sans connexion.

### Pourquoi ne pas utiliser Figma dans un navigateur sur le serveur ?
Figma dans un navigateur ne peut pas exécuter de plugins de développement locaux, et la connexion MCP en dépend. Le client desktop, si.

### Comment me connecter à Figma sur un serveur headless ?
Lance la connexion sur le serveur, valide le lien dans ton propre navigateur, puis renvoie au serveur le lien `figma://` à usage unique. Le `figma-login.sh` du dépôt fait les deux moitiés.

### L'export en masse est-il rapide comparé à un export un par un ?
Dans mon test, environ 1,1 seconde par frame 1280x720 avec trois exports en parallèle. L'export un par un a pris près d'une heure pour environ 300 frames. L'export en masse écrit les fichiers directement sur disque au lieu de faire passer chaque image par l'agent.

### Est-ce que ça marche avec Claude Code et Codex ?
Oui. Les deux lancent le serveur MCP comme un processus local avec une seule commande `mcp add`. Cursor et les autres clients MCP utilisent la même commande et le même chemin dans leur config.

### Que se passe-t-il quand le serveur redémarre ?
Le lingering démarre les services utilisateur au boot. Le relais, l'écran virtuel et Figma démarrent en premier. Le script d'autostart ouvre ensuite ton fichier, lance le plugin et écrit le nouveau canal.

## Pour aller plus loin

Si ton serveur est tout neuf, commence par [la checklist VPS Hetzner et Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist) et les [commandes de base d'un VPS Linux](/blogs/basic-linux-vps-commands-self-hosting). Pour des agents qui contrôlent un bureau Linux complet plutôt qu'une seule appli, regarde [le guide du serveur MCP Linux](/blogs/linux-mcp-server-ubuntu-desktop-control). Pour atteindre les services du serveur depuis l'extérieur sans ouvrir de ports, utilise [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Pour savoir si un guide comme celui-ci se positionne et se fait citer dans les réponses IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans la recherche IA.
