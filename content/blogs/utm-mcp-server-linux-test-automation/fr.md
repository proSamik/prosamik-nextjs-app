---
title: Comment utiliser un serveur MCP UTM pour automatiser les tests d'apps Linux
seoTitle: Serveur MCP UTM : automatiser les tests Linux
description: Lance Ubuntu ARM64 dans UTM sur Apple Silicon, ajoute un serveur MCP de contrôle du bureau et laisse un agent du Mac tester ton appli Linux.
category: Automatisation de tests en VM
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: serveur mcp utm
keywords: [utm mcp, machine virtuelle ubuntu utm, utm invité linux, ubuntu sur apple silicon, utmctl snapshot, automatiser les tests dans une machine virtuelle linux sur mac]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip est un éditeur vidéo IA qui se connecte à des serveurs MCP, donc l'enregistrement d'écran d'un test UTM raté se découpe en un clip pour le rapport de bug.
rankizzBlurb: Rankizz suit si tes guides UTM et MCP se positionnent et sont cités par la recherche IA, avec une app web, une API REST et un MCP.
---

À la fin de ce guide, tu sauras démarrer un invité Ubuntu dans UTM sur un Mac Apple Silicon, y faire tourner un serveur MCP de contrôle du bureau et demander à un agent du Mac d'ouvrir ton appli Linux à interface graphique, de parcourir un scénario et de te dire si ça passe ou si ça casse. Tout est propre à UTM. Pour l'installation générale du serveur et la liste des options MCP sous Linux, lis d'abord [le guide du serveur MCP pour Linux](/blogs/linux-mcp-server-ubuntu-desktop-control). Pour les autres hyperviseurs, regarde [le guide des machines virtuelles](/blogs/virtual-machine-mcp-server-linux-test-automation).

C'est un guide documenté, pas un retour de galère. Les commandes viennent de la doc d'UTM et du README de `computer-use-linux`, vérifiés le 2026-11-17. Je n'ai pas encore fait tourner cette config Linux. J'ai en revanche testé la version Windows : un invité Windows 11 ARM64 dans UTM en Shared Network (une adresse `192.168.x.x`), avec `windows-mcp` sur le port 8000. Le déroulé Linux ci-dessous suit le même schéma.

![Schéma : sur le Mac, l'entrée linux-vm de Claude Code, avec un jeton bearer, passe par un tunnel ssh -N -L sur le port 5200. Dans UTM, avec le backend QEMU et Shared Network, elle atteint computer-use-linux, qui écoute sur 127.0.0.1:5200. Ce serveur pilote MyApp dans la session Ubuntu on Xorg, au-dessus des outils invités et d'Ubuntu 24.04 ARM64. utmctl restaure le snapshot clean-mcp-ready après chaque passage.](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## Réponse rapide

1. Crée une VM Ubuntu 24.04 ARM64 dans UTM avec Shared Network.
2. Installe `spice-vdagent`, `openssh-server`, `xdotool`, `wmctrl` et `x11-utils`.
3. Ouvre la session avec "Ubuntu on Xorg".
4. Installe `@agent-sh/computer-use-linux` et lance `computer-use-linux mcp --listen 127.0.0.1:5200` avec un token.
5. Fais un snapshot de la VM avec `utmctl`.
6. Ouvre un tunnel depuis le Mac avec `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` et pointe ton client vers `http://127.0.0.1:5200/mcp`.

## Ce qu'il faut décider avant de créer la VM

Sur Apple Silicon, prends une image Ubuntu ARM64 et virtualise-la au lieu d'émuler du x86. L'émulation marche dans UTM, mais elle est bien plus lente, et un test d'interface graphique l'est déjà assez. Si ton appli n'existe qu'en x86, teste d'abord le build ARM64.

UTM propose deux backends. Voici le compromis, d'après la doc d'UTM et des retours de la communauté :

| Backend | Pratique pour | Réserves |
|---|---|---|
| QEMU | Options d'affichage, outils SPICE, USB, le jeu de fonctionnalités le plus large | Un peu plus de réglages |
| Apple Virtualization | Mise en place simple, vitesse proche du natif | Marqué expérimental par UTM ; les réglages d'appareils propres à QEMU ne s'appliquent pas |

Je commencerais par QEMU. La page d'UTM sur les invités Linux indique que l'agent SPICE active la résolution dynamique sur QEMU, et le partage du presse-papiers sur les deux backends. Un benchmark que j'ai trouvé montrait des performances proches au démarrage et sur le CPU d'Ubuntu avec les deux, mais il venait d'un seul labo, donc prends ça comme un simple indice.

Les ISO d'Ubuntu Desktop ARM64 varient selon la version. Si tu n'en trouves pas pour la tienne, une voie courante est l'ISO d'Ubuntu Server ARM64 plus `sudo apt install xfce4`. Je n'ai pas vérifié quelle ISO Desktop ARM64 existe pour chaque version.

## Étape 1 : Crée la VM Ubuntu

Crée la VM dans UTM, monte l'ISO ARM64, donne-lui au moins 4 Go de RAM et 40 Go de disque, puis termine l'installation. Prends un nom d'utilisateur jetable, comme `testuser`. Dans Network, laisse le mode sur Shared Network.

La page réseau d'UTM explique que Shared Network laisse l'hôte router le trafic directement, si bien que les services de l'invité et de l'hôte se joignent, et elle le recommande pour les nouvelles VM. Elle ne donne aucune plage d'adresses. En pratique, l'invité atterrit en `192.168.x.x`, la même plage que ma VM Windows.

## Étape 2 : Installe les outils de l'invité

Dans l'invité, installe l'agent SPICE et le serveur SSH :

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent` est ce qu'UTM documente pour le partage du presse-papiers. `qemu-guest-agent` ajoute la synchro de l'heure et la prise en charge des scripts, et `utmctl exec` a besoin d'un agent invité. Redémarre une fois ensuite. Teste le presse-papiers en copiant du texte sur le Mac et en le collant dans l'invité.

## Étape 3 : Choisis Ubuntu on Xorg à la connexion

Déconnecte-toi, clique sur ton nom d'utilisateur, clique sur la roue dentée et choisis "Ubuntu on Xorg". Vérifie ensuite :

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

Ubuntu 25.10 et les versions suivantes ont retiré la session GNOME Xorg, donc le menu de la roue dentée ne la proposera pas. Utilise Ubuntu 24.04 LTS, ou installe XFCE et choisis cette session.

## Étape 4 : Trouve l'IP de la VM

Depuis l'invité, ou depuis le Mac avec `utmctl` :

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

Tu dois voir une adresse du genre `192.168.x.x/24`. La doc d'UTM liste `ip-address` sans montrer d'exemple de sortie, donc recoupe avec `ip -br addr`. L'adresse peut changer après un redémarrage : réserve-la ou revérifie-la.

## Étape 5 : Installe et lance le serveur MCP

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Lance-le dans un terminal à l'intérieur de la session de bureau, avec un fichier de token :

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

D'après le README, l'endpoint est `/mcp` et un client sans le bearer token reçoit un 401. Je me lie à loopback et je passe par un tunnel plutôt que de me lier à `0.0.0.0`, parce que le port est en HTTP simple. Si tu te lies à l'adresse de la VM, le README impose `--allowed-host` pour chaque nom de client.

## Étape 6 : Fais un snapshot avant de tester

La doc de scripting d'UTM documente ces commandes `utmctl` :

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

Fais le snapshot une fois que le serveur marche et avant que l'agent touche à quoi que ce soit. Restaure après chaque exécution. Si ta version d'UTM n'a pas `utmctl snapshot`, utilise la fonction Snapshots de la fenêtre UTM ou clone la VM. La prise en charge des snapshots varie selon les backends, ce que je n'ai pas vérifié, donc teste une restauration avant de t'y fier.

## Étape 7 : Connecte-toi depuis le Mac

Ouvre le tunnel depuis le Mac. La config SSH est dans [se connecter en SSH à une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac).

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

Tu dois voir `401`. Sur ma config Windows, la preuve équivalente était `400 Bad Request: Missing session ID`. Ajoute ensuite l'entrée du client, nommée `linux-vm` :

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## Étape 8 : Pilote un test d'appli Linux à interface graphique

Installe d'abord ton appli dans l'invité. Colle ensuite ce prompt :

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

Lance-le trois fois en restaurant le snapshot entre chaque passage. Si les résultats diffèrent, c'est le test qui est instable, pas l'agent.

Pour garder une preuve, [Subclip](subclip:inline-test-run-clip) peut connecter des serveurs MCP dans son éditeur IA, et un éditeur vidéo IA est une façon raisonnable de réduire une exécution ratée à un clip court.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | Le service `ssh` n'est pas installé ou ne tourne pas | `sudo apt install openssh-server`, puis `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | Mauvaise IP ou VM suspendue | Relance `ip -br addr` dans l'invité |
| Le presse-papiers ne se synchronise pas | `spice-vdagent` absent ou arrêté | Installe-le et redémarre |
| La résolution reste petite | La résolution dynamique demande l'agent SPICE sur QEMU | Installe `spice-vdagent` ; essaie une carte d'affichage accélérée par GPU |
| Pas de "Ubuntu on Xorg" dans le menu de la roue dentée | Ubuntu 25.10+ a retiré la session GNOME Xorg | Utilise la 24.04 LTS ou XFCE |
| `utmctl exec` échoue | Pas d'agent invité | Installe `qemu-guest-agent` |
| `401` avec curl | Pas de bearer token | Normal ; le client doit l'envoyer |
| Le bureau s'affiche mal | Vulkan n'est pas pris en charge pour le bureau Linux dans UTM | Utilise le pilote VirGL, d'après la doc d'UTM |

## Sécurité

L'agent peut cliquer, taper et lire tout ce qui se trouve sur le bureau de l'invité. La VM est le bac à sable, alors garde-la ainsi.

- Fais d'abord un snapshot et restaure après chaque exécution.
- Utilise un utilisateur jetable. Ne laisse ni clés SSH, ni sessions de navigateur, ni tokens dans l'invité.
- N'active pas `COMPUTER_USE_LINUX_ENABLE_SHELL`. Il s'exécute avec tous les droits de l'utilisateur du serveur, et le mode HTTP refuse de démarrer quand il est activé.
- Garde le serveur sur loopback dans l'invité et entre par tunnel. Ne redirige jamais le port vers ton routeur ou ton réseau local.
- Les dossiers partagés et la synchro du presse-papiers brouillent la frontière. Désactive les dossiers partagés dont tu n'as pas besoin.

## Questions fréquentes

### UTM a-t-il un serveur MCP ?
UTM n'en fournit pas. Tu fais tourner un serveur MCP de contrôle du bureau comme `computer-use-linux` dans l'invité Linux et tu t'y connectes depuis le Mac. `utmctl` gère le démarrage, l'arrêt et les snapshots depuis l'hôte.

### Faut-il utiliser QEMU ou Apple Virtualization pour Ubuntu ?
Commence par QEMU pour les outils SPICE et les options d'affichage. Apple Virtualization est plus simple et rapide, mais UTM le marque expérimental et les réglages propres à QEMU ne s'appliquent pas.

### Quelle IP aura la VM Ubuntu ?
En Shared Network, c'est en général `192.168.x.x`. Confirme-la avec `ip -br addr` dans l'invité ou avec `utmctl ip-address`.

### Puis-je faire tourner des applis Linux x86 sur un Mac Apple Silicon ?
UTM sait émuler du x86, mais c'est plus lent. Préfère un invité ARM64 et un build ARM64 de ton appli.

### Comment réinitialiser la VM entre deux tests ?
Crée un snapshot ou un clone, puis restaure-le avec `utmctl snapshot restore`. Teste une restauration avant de compter dessus.

## Pour aller plus loin

Lis [le guide du serveur MCP pour Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) pour les options de serveur, et [le guide des machines virtuelles](/blogs/virtual-machine-mcp-server-linux-test-automation) pour concevoir les tests. Le même déroulé pour Windows, c'est [serveur MCP UTM pour automatiser les tests Windows](/blogs/utm-mcp-server-windows-test-automation), et pour macOS, [serveur MCP UTM pour automatiser les tests macOS](/blogs/utm-mcp-server-macos-test-automation).

Pour voir si un guide comme celui-ci se positionne et se fait citer dans les réponses IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans la recherche IA.
