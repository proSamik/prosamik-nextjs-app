---
title: Comment utiliser RDP depuis un Mac pour piloter Linux
seoTitle: RDP depuis un Mac vers Linux : bureau Ubuntu à distance
description: Installe xrdp avec XFCE sur Ubuntu, connecte-toi depuis macOS avec Windows App, règle l'écran noir et vois quand GNOME Remote Desktop ou VNC sont plus adaptés.
category: Accès à distance
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: bureau à distance mac vers linux
keywords: [rdp mac vers linux, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp écran noir, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip est un éditeur vidéo IA qui sait se connecter à des serveurs MCP : tu peux donc transformer l'enregistrement d'une session Linux à distance en courte démo ou en clip de bug.
rankizzBlurb: Rankizz suit tes positions dans les moteurs de recherche et tes citations dans les recherches IA via une appli web, une API REST et MCP, de quoi voir si un guide d'accès à distance se fait trouver.
---

Ce guide te montre comment voir et utiliser un bureau Ubuntu depuis ton Mac en RDP : tu installes `xrdp` et XFCE sur Ubuntu, tu te connectes avec Windows App de Microsoft et tu règles l'écran noir habituel. C'est aussi le moyen le plus simple de donner un bureau à une machine Ubuntu sans écran, pour qu'un agent le pilote via un serveur MCP.

Les commandes viennent de la doc d'Ubuntu et de xrdp et de retours de la communauté, vérifiés le 2026-11-17. Je n'ai pas testé moi-même cette configuration exacte sous Linux. Ce que je n'ai pas pu vérifier est signalé.

![Schéma : Windows App sur le Mac ajoute le PC via son <vm-ip> et se connecte en RDP sur TCP 3389 au service xrdp d’Ubuntu. xrdp lit ~/.xsession avec xfce4-session et lance une nouvelle session X11 XFCE à chaque connexion, où peut tourner un serveur MCP de contrôle du bureau. À noter : entre réseaux, passe par un tunnel ssh -N -L 3390:127.0.0.1:3389, et en cas d’écran noir, prends XFCE plutôt que GNOME et ferme la session locale.](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## Réponse rapide

1. Sur Ubuntu : `sudo apt install -y xfce4 xfce4-goodies xrdp`
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. Ouvre le port 3389 seulement si `ufw` est actif : `sudo ufw allow 3389/tcp`
5. Sur le Mac, ouvre Windows App, choisis Add PC, saisis l'IP d'Ubuntu et connecte-toi avec l'utilisateur et le mot de passe Ubuntu.
6. Vérifie que cet utilisateur n'est pas aussi connecté sur l'écran physique ou la console.

## Ce qu'il te faut

Il te faut une machine Ubuntu avec un utilisateur qui a un mot de passe, son adresse IP (`ip -br addr`) et un Mac sur le même réseau. Un invité UTM en Shared Network se trouve en général en `192.168.x.x`. Un accès SSH ([SSH vers une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac)) rend l'installation plus simple, parce que tu peux coller les commandes depuis le terminal de ton Mac.

RDP convient quand tu veux une fenêtre qui se comporte comme une appli native, avec presse-papiers et résolution dynamique. Si tu veux plutôt voir la session locale déjà ouverte, lis la section VNC plus bas.

## Étape 1 : installer xrdp et un bureau léger

xrdp est un serveur RDP open source pour Linux. Il lance une nouvelle session X11 à chaque connexion, et c'est pour ça qu'un bureau léger comme XFCE est le choix fiable. XFCE avec xrdp, c'est d'ailleurs le schéma qu'utilise le guide Microsoft pour le bureau à distance sous Ubuntu.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

Choisis `lightdm` ou `gdm3` si l'installeur te le demande. Peu importe pour xrdp, qui n'utilise pas le gestionnaire de connexion pour les sessions à distance.

## Étape 2 : dire à xrdp de lancer XFCE

```bash
echo "xfce4-session" > ~/.xsession
```

Lance ça avec l'utilisateur qui se connectera à distance, pas en root. Le `startwm.sh` par défaut de xrdp cherche d'abord `~/.xsession`. Si tu préfères GNOME, utilise une session basée sur Xorg. GNOME sur xrdp est la source la plus fréquente d'écrans noirs et de boîtes de dialogue en trop, donc je ne l'essaierais qu'une fois XFCE en place.

## Étape 3 : corriger la permission du certificat et démarrer le service

xrdp lit une clé TLS dans `/etc/ssl/private`. Ajouter l'utilisateur `xrdp` au groupe `ssl-cert` est la correction standard, comme dans la plupart des guides xrdp pour Ubuntu.

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

Tu dois voir `active (running)`. Le serveur écoute sur le port TCP 3389.

## Étape 4 : ouvrir le pare-feu s'il est actif

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

Si `ufw` répond `inactive`, saute la deuxième commande. Si tu peux, limite la règle à l'adresse de ton Mac avec `sudo ufw allow from <mac-ip> to any port 3389 proto tcp`. Sur le Shared Network d'UTM, le Mac est le côté hôte du réseau virtuel, mais je n'ai pas vérifié son adresse. Cherche la vraie (par exemple avec `ipconfig getifaddr` sur le Mac) avant de t'en servir.

## Étape 5 : se connecter avec Windows App sur le Mac

Windows App de Microsoft est l'appli macOS qui a remplacé Microsoft Remote Desktop. La page de présentation de Microsoft indique que Windows App pour macOS peut se connecter à un PC distant, et qu'on peut s'en servir pour des PC distants sans se connecter à un compte. Microsoft la documente pour des appareils Windows. Se connecter à xrdp sur Linux est un usage standard de RDP que Microsoft ne documente pas, donc considère-le comme confirmé par la communauté plutôt que pris en charge officiellement.

1. Installe Windows App depuis le Mac App Store.
2. Clique sur `+`, puis sur Add PC.
3. Saisis l'IP d'Ubuntu dans PC name (la `<vm-ip>` trouvée avec `ip -br addr`).
4. Enregistre, puis double-clique sur l'entrée.
5. Accepte l'avertissement de certificat à la première connexion.
6. Sur l'écran de connexion xrdp, choisis `Xorg`, puis saisis l'utilisateur et le mot de passe Ubuntu.

Tu dois voir le bureau XFCE. La première connexion peut prendre quelques secondes.

## Étape 6 : régler le presse-papiers et la résolution

Le presse-papiers et la résolution dynamique passent par les canaux RDP. Dans Windows App, vérifie les réglages de l'appareil pour la redirection du presse-papiers et une option de résolution, comme la résolution dynamique. La présentation de Microsoft range les résolutions d'écran personnalisées et la résolution dynamique parmi les fonctions de Windows App. Si le presse-papiers cesse de marcher, déconnecte-toi puis reconnecte-toi, car l'assistant du presse-papiers tourne par session.

## Utiliser GNOME Remote Desktop à la place (Ubuntu 24.04 et suivants)

Les versions récentes d'Ubuntu incluent `gnome-remote-desktop`, qui peut partager ton bureau existant ou proposer une connexion à distance. Le chemin des réglages upstream pour GNOME 46 est Settings, System, Remote Desktop. L'option Remote Login tourne comme service système et ne fonctionne qu'en RDP.

La connexion à distance sans écran reste fragile. Un bug Launchpad sur gnome-remote-desktop signale un échec de RDP sans écran avec `mstsc` de Windows qui finit sur un écran noir (LP #2141992), et un autre signale un écran vide sur 24.04 (LP #2089611). Une mise à jour du paquet, `gnome-remote-desktop 46.3-0ubuntu1.2` en janvier 2026, aurait rétroporté les sessions persistantes sans écran. Je n'ai rien testé de tout ça. Pour un serveur, xrdp avec XFCE reste aujourd'hui la voie la plus prévisible.

## Quand préférer VNC

Choisis VNC quand tu dois voir exactement ce qu'il y a sur l'écran physique, ou quand la cible tourne sous Wayland et que tu ne peux pas la changer. Avec xrdp, RDP donne par défaut une session séparée à chaque utilisateur, alors que VNC reflète en général l'unique bureau. Je les ai comparés dans [VNC vs RDP](/blogs/vnc-vs-rdp).

## Teste avec un agent

Une fois connecté, cette même session peut héberger un serveur MCP de contrôle du bureau. Lance-le depuis un terminal à l'intérieur de la session xrdp, parce que c'est là que vit l'affichage ([installer le serveur MCP Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)). Demande ensuite à l'agent :

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

Si tu veux enregistrer le test pour un rapport de bug, [Subclip](subclip:inline-remote-session-clip) est un éditeur vidéo IA qui sait se connecter à des serveurs MCP et transformer un enregistrement d'écran en court clip.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Écran noir après la connexion, puis déconnexion | La session ne démarre pas ou le bureau est GNOME | Utilise XFCE avec `~/.xsession`; regarde `~/.xsession-errors` et `/var/log/xrdp-sesman.log` |
| Écran noir seulement si tu es aussi connecté en local | Le même utilisateur est déjà connecté sur la console | Ferme la session locale, ou prends un autre utilisateur |
| La connexion échoue ou expire | xrdp ne tourne pas, mauvaise IP, ou `ufw` bloque le 3389 | `systemctl status xrdp`; `sudo ufw allow 3389/tcp` |
| L'écran de connexion s'affiche mais les identifiants bouclent | Mauvais mot de passe, ou `~/.xsession` appartient à un autre utilisateur | Refais l'étape `.xsession` avec le bon utilisateur |
| `Oh no! Something has gone wrong` (GNOME) | La session GNOME ne peut pas démarrer dans l'environnement xrdp | Utilise XFCE; ce texte exact est souvent signalé, je ne l'ai pas reproduit |
| Demandes répétées "Authentication required to create a color managed device" | Règle polkit de colord | Souvent signalé avec xrdp sur Ubuntu; une règle polkit corrige le problème, ce que je n'ai pas vérifié |
| Erreur de permission sur le certificat ou la clé dans le journal xrdp | `xrdp` ne peut pas lire la clé TLS | `sudo adduser xrdp ssl-cert`, puis redémarre xrdp |
| Le presse-papiers ne se synchronise pas | L'assistant de session s'est arrêté | Déconnecte-toi puis reconnecte-toi; vérifie le réglage du presse-papiers dans Windows App |

## Sécurité

RDP expose une connexion interactive complète, et un serveur MCP de contrôle du bureau à l'intérieur peut cliquer, taper et lire des fichiers. Garde les deux en privé.

- Utilise un utilisateur Ubuntu jetable sur une VM dont tu peux restaurer un snapshot.
- Ne redirige jamais le port 3389 sur ta box ou ton routeur et ne l'ouvre jamais sur internet. RDP est une cible d'attaque courante.
- Si tu en as besoin entre plusieurs réseaux, passe par un tunnel : `ssh -N -L 3390:127.0.0.1:3389 user@IP`, puis connecte Windows App à `127.0.0.1:3390`.
- Utilise un mot de passe solide, et ne laisse dans la VM ni clés SSH, ni sessions de navigateur, ni tokens.
- Lie à `127.0.0.1` tout serveur MCP qui tourne dans la session.

## Questions fréquentes

### Comment faire du bureau à distance d'un Mac vers Linux ?
Installe `xrdp` sur Ubuntu, prépare une session XFCE, puis connecte-toi avec Windows App sur le Mac en utilisant l'IP d'Ubuntu. Connecte-toi avec l'utilisateur et le mot de passe Ubuntu.

### Windows App fonctionne-t-il avec xrdp ?
Windows App se connecte à des PC distants en RDP, et xrdp parle RDP. Microsoft le documente pour des cibles Windows, donc l'usage avec Linux est confirmé par la communauté, pas documenté officiellement.

### Pourquoi j'ai un écran noir avec xrdp ?
Les causes habituelles sont un bureau qui ne démarre pas dans xrdp (souvent GNOME), ou le même utilisateur déjà connecté en local. Utilise XFCE via `~/.xsession` et ferme la session de la console.

### Faut-il choisir XFCE ou GNOME pour xrdp ?
Commence par XFCE. Il est plus léger et plus prévisible avec xrdp. GNOME marche dans certaines configurations, mais il est à l'origine de beaucoup de cas d'écran noir signalés.

### Quel port xrdp utilise-t-il ?
TCP 3389. Ouvre-le dans `ufw` seulement pour des adresses de confiance, ou passe par un tunnel SSH.

## Pour aller plus loin

Associe ce guide à [SSH vers une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac) pour un accès sûr, et au [guide du serveur MCP Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) pour laisser un agent piloter le bureau. Pour une cible de test sans écran, regarde le [guide des machines virtuelles](/blogs/virtual-machine-mcp-server-linux-test-automation), et pour choisir le protocole, [VNC vs RDP](/blogs/vnc-vs-rdp).

Si tu publies des guides d'accès à distance, [Rankizz](rankizz:inline-guide-tracking) peut suivre leurs positions et leurs citations dans les recherches IA.
