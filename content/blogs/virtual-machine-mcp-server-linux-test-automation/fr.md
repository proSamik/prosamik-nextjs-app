---
title: Comment configurer un serveur MCP de machine virtuelle pour automatiser tes tests Linux
seoTitle: Tests Linux avec un serveur MCP de machine virtuelle
description: Choisis un hyperviseur ou un Ubuntu dédié, donne-lui un bureau et conçois des tests GUI Linux pilotés par un agent : preuves, images golden, tests flaky.
category: Automatisation de tests en VM
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: serveur mcp machine virtuelle
keywords: [serveur mcp vm, agent d'automatisation de tests linux, xvfb mcp, bureau ubuntu sans écran, image golden tests vm, machine ubuntu dédiée mcp]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip est un éditeur vidéo IA qui peut se connecter à des serveurs MCP, pratique pour transformer tes enregistrements de tests en courts clips à joindre aux notes d'un échec de CI.
rankizzBlurb: Rankizz fait la recherche de mots-clés et suit les positions et les citations dans la recherche IA via une web app, une API REST et MCP, pour voir si tes guides d'automatisation de tests sont trouvés.
---

Ce guide t'explique comment préparer une machine Linux, virtuelle ou physique, qu'un agent IA peut tester via un serveur MCP de contrôle du bureau, et comment concevoir des tests qui donnent deux fois le même résultat. Il ne dépend d'aucun hyperviseur. Pour les étapes propres à UTM, lis [le guide UTM](/blogs/utm-mcp-server-linux-test-automation). Pour installer le serveur lui-même, lis [le guide du serveur MCP Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).

C'est un guide documenté, vérifié par rapport à la doc officielle le 2026-11-17. Je n'ai pas encore testé cette configuration sous Linux. J'ai en revanche testé son équivalent Windows (un invité Windows 11 ARM64 sous UTM en Shared Network, une adresse `192.168.x.x`, avec `windows-mcp` sur le port 8000), et l'architecture ci-dessous est la même.

![Schéma : quelle que soit la cible, une VM, une machine Ubuntu dédiée ou une instance cloud, vérifie d'abord si $DISPLAY est défini. Si oui, utilise la session X11 existante. Sinon, installe XFCE avec xrdp, ou teste Xvfb avec un gestionnaire de fenêtres et dbus-run-session. computer-use-linux tourne dans cette session sur 127.0.0.1:5200 avec un jeton, et l'agent du Mac le joint par un tunnel SSH.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## Réponse rapide

1. Choisis une cible : une VM sur ton Mac ou une machine Ubuntu dédiée.
2. Vérifie qu'elle a une session de bureau X11. Sur une machine sans écran, ajoute XFCE avec xrdp ou un affichage virtuel.
3. Installe un serveur MCP de contrôle du bureau (`computer-use-linux`) lié à loopback et protégé par un token.
4. Accède-y depuis le Mac avec un tunnel SSH.
5. Fais un snapshot ou une image de l'état propre, lance le test avec l'agent, récupère les captures, puis restaure.

## Comment les pièces s'assemblent

L'agent reste sur le Mac. Le serveur MCP tourne sur la machine Linux, dans la session graphique qu'il pilote. L'agent lui parle en HTTP, en général à travers un tunnel.

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

Rien dans ce schéma ne dépend de la nature de la cible. C'est pour ça que la même configuration marche pour des VM, un PC de rechange ou une instance cloud.

## Choisir la cible

C'est la cible qui décide de ta façon de réinitialiser, pas ton agent. J'ai vérifié dans leur doc ce que chaque option offre en snapshots et en réseau, quand c'était possible. Les détails sur Parallels, VMware Fusion et VirtualBox ci-dessous relèvent de la culture générale, je ne les ai pas testés.

| Cible | Réinitialisation | Réseau vers le Mac | Remarques |
|---|---|---|---|
| UTM (gratuit) | `utmctl snapshot`, clone | Shared Network, `192.168.x.x` | Documenté dans [le guide UTM](/blogs/utm-mcp-server-linux-test-automation) |
| Parallels, VMware Fusion | Snapshots intégrés | NAT ou réseau privé hôte | Payant ; vérifie la prise en charge d'Ubuntu ARM64 pour ta version |
| VirtualBox | Snapshots | NAT, réseau privé hôte | La prise en charge des Mac ARM64 est assez récente ; à vérifier |
| Machine Ubuntu dédiée | Image disque ou réinstallation | Même LAN, SSH classique | Vrai matériel, vrai noyau, pas de snapshots |
| Instance Ubuntu dans le cloud | Image ou snapshot | IP publique, donc tunnel SSH uniquement | N'ouvre jamais le port MCP |

En plus du Mac, j'ai une machine Ubuntu dédiée avec un noyau Linux. C'est idéal pour un test sur du vrai matériel, mais une réinitialisation coûte plus cher, donc privilégie une VM pour les tests destructifs.

## Étape 1 : donner un bureau à la machine

Un serveur de contrôle du bureau a besoin d'une session graphique active. Vérifie-le :

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

Si les deux sont vides, tu es sur un serveur sans interface. Tu as deux options.

**Option A : XFCE plus xrdp.** Tu obtiens un vrai bureau que tu peux aussi regarder en RDP. XFCE est un bureau X11 léger, et les conseils de Microsoft pour le bureau à distance sous Ubuntu suivent ce schéma.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

Connecte-toi une fois depuis le Mac en suivant [RDP d'un Mac vers Linux](/blogs/rdp-from-mac-to-linux), puis lance le serveur MCP depuis un terminal dans cette session. Une session créée par xrdp est son propre affichage X, donc le serveur doit tourner dans cette session, pas dans SSH.

**Option B : un affichage virtuel.** Pour une CI sans personne devant l'écran, `Xvfb` ou `Xvnc` crée un affichage sans moniteur. Par exemple, `Xvfb :99 -screen 0 1280x800x24 &` puis `export DISPLAY=:99`. Un Xvfb tout nu n'a ni gestionnaire de fenêtres, ni session D-Bus, ni AT-SPI. L'arbre d'accessibilité dont `computer-use-linux` dépend en a besoin, donc lance aussi un gestionnaire de fenêtres et un bus de session (`dbus-run-session`). Je n'ai pas testé cette combinaison et je n'ai pas pu vérifier qu'elle est prise en charge en amont, donc considère-la comme une expérience.

## Étape 2 : installer le serveur et le lier en sécurité

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

D'après le README du projet, l'endpoint est `/mcp`, les requêtes doivent porter `Authorization: Bearer <token>` et un bind hors loopback exige `--allowed-host`. Lance d'abord `computer-use-linux doctor | jq .readiness` et corrige les blocages.

Si tu utilises plutôt un serveur stdio uniquement, comme le Hybrid Computer Use de Microsoft, il te faut une étape de lancement ou un pont. `supergateway` documente `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`. Je ne l'ai pas testé avec un serveur de bureau.

## Étape 3 : y accéder depuis le Mac

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

Enregistre-le ensuite sous un nom qui dit ce que c'est, comme `linux-vm`. Les bases de SSH sont dans [SSH vers une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac). Le même schéma pour Windows est dans [SSH vers une VM Windows depuis un Mac](/blogs/ssh-into-windows-vm-from-mac).

## Étape 4 : construire une image golden

Une image golden est une machine propre avec le système, la session de bureau, le serveur MCP et ton app installés, et rien d'autre. Chaque exécution de test part de là.

- Installe l'app et ses dépendances, puis connecte-toi une fois à la session X11.
- Désactive le verrouillage d'écran, l'économiseur d'écran et les notifications. Un écran verrouillé est la raison la plus fréquente pour laquelle un agent perd le bureau.
- Fige la résolution, le thème et la langue. Un changement de mise en page casse les clics par coordonnées.
- Fais un snapshot, ou enregistre une image disque sur une machine dédiée.
- Recrée l'image à chaque mise à jour de l'app ou du système, et note la date.

## Étape 5 : concevoir des tests qu'un agent sait exécuter

Les agents se perdent avec des objectifs vagues et brillent avec des étapes courtes et vérifiables. Écris tes tests dans cet esprit.

- Un comportement par test. « Créer un projet et l'enregistrer » est un test ; « essayer l'app » n'en est pas un.
- Indique la preuve attendue à chaque étape : un titre de fenêtre, un fichier sur le disque, le texte d'une boîte de dialogue.
- Préfère les actions sur l'arbre d'accessibilité (`perform_action`, `set_value`) aux clics au pixel quand l'app les expose. Le serveur propose les deux.
- Appelle toujours `get_app_state` au début d'un tour et utilise son `snapshot_id` pour les actions sur les éléments. Les ID périmés sont refusés.
- Ajoute une ligne réussi ou échoué par étape, et demande à l'agent de s'arrêter au premier échec.

## Étape 6 : récupérer des preuves et maîtriser les tests flaky

Demande une capture d'écran après chaque étape. Le serveur renvoie les captures en ligne via HTTP, parce que `screenshot_file_path` est refusé en mode HTTP, donc c'est au client de l'agent de les enregistrer.

Contre l'instabilité, restaure l'image golden avant chaque exécution, attends une fenêtre ou un fichier au lieu de faire des pauses, et lance chaque test trois fois avant de te fier au résultat. Si un test ne passe que parfois, corrige le test : ajoute une attente, un sélecteur plus précis ou une résolution fixe. Ne dis pas à l'agent de réessayer jusqu'à ce que ça passe.

Pour garder une exécution qui échoue, [Subclip](subclip:inline-failing-run-clip) est un éditeur vidéo IA qui peut se connecter à des serveurs MCP, donc un enregistrement d'écran peut être découpé en clip pour l'issue.

## Teste avec un agent

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `Cannot open display` | `DISPLAY` non défini ou mauvaise session | Lance le serveur depuis un terminal dans la session de bureau |
| La connexion xrdp affiche un écran noir | Le script de démarrage de session échoue | Voir [RDP d'un Mac vers Linux](/blogs/rdp-from-mac-to-linux) |
| `doctor` signale l'absence d'AT-SPI | Xvfb tout nu ou pas de bus de session | Lance un gestionnaire de fenêtres et `dbus-run-session`, ou utilise XFCE |
| `404 Session not found` | Session inactive depuis plus d'une heure | Réinitialise la session MCP |
| `403` du serveur | `--allowed-host` manquant, ou un en-tête `Origin` | Ajoute le nom d'hôte, ou reste en loopback avec un tunnel |
| L'agent perd le bureau en cours d'exécution | Verrouillage d'écran ou économiseur d'écran | Désactive les deux dans l'image golden |
| Résultat différent à chaque exécution | Pas de réinitialisation entre les exécutions | Restaure d'abord l'image golden |

## Sécurité

Le serveur peut cliquer, taper, lire l'écran et, si tu l'actives, exécuter des commandes shell. Pars du principe que tout ce qui se trouve sur la machine est exposé à l'agent.

- Fais tourner les tests avec un utilisateur jetable dans une VM ou sur une machine que tu peux effacer. Fais d'abord un snapshot ou une image.
- Ne laisse sur la cible ni clés SSH, ni sessions de navigateur, ni identifiants cloud, ni tokens.
- Laisse `COMPUTER_USE_LINUX_ENABLE_SHELL` non défini.
- Lie sur `127.0.0.1`, exige le token bearer et passe par un tunnel SSH. N'expose jamais le port 5200 ni aucun port MCP sur internet, et encore moins sur l'adresse publique d'une instance cloud.
- Le README de Hybrid Computer Use de Microsoft recommande d'exécuter les tâches non fiables sur un bureau dédié ou une VM jetable.

## Questions fréquentes

### Ai-je besoin d'une VM pour un serveur MCP Linux ?
Non. Une machine Ubuntu dédiée suffit si elle a une session graphique. La VM t'apporte surtout des snapshots pour réinitialiser.

### Puis-je utiliser un serveur Ubuntu sans interface ?
Seulement après lui avoir ajouté un bureau. Installe XFCE et xrdp, ou un affichage virtuel avec un gestionnaire de fenêtres et un bus de session, pour qu'il y ait quelque chose à piloter.

### Quel hyperviseur est le meilleur pour ça ?
N'importe lequel qui te donne des snapshots et un réseau privé vers le Mac. UTM est gratuit et documenté ici, mais la configuration MCP est la même sur Parallels, VMware Fusion ou VirtualBox.

### Comment rendre les tests d'agent reproductibles ?
Pars toujours d'une image golden, fige la résolution et le thème, attends des conditions plutôt que des minuteurs, et lance chaque test plusieurs fois.

### Est-ce que ça marche en CI ?
En principe oui, avec un affichage virtuel et un runner que tu contrôles. Je ne l'ai pas testé, et la voie Xvfb n'est pas vérifiée.

## Prochaines étapes

Fais d'abord une exécution manuelle avec le guide UTM, puis automatise. Voir [le guide UTM](/blogs/utm-mcp-server-linux-test-automation), [le guide du serveur MCP Linux](/blogs/linux-mcp-server-ubuntu-desktop-control), et les équivalents Windows et macOS : [serveur MCP de machine virtuelle pour Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) et [pour macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Si tu publies tes propres articles sur l'automatisation de tests, [Rankizz](rankizz:inline-guide-tracking) peut suivre leurs positions et leurs citations dans la recherche IA.
