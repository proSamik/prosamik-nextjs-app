---
title: Comment utiliser un serveur MCP avec UTM pour automatiser les tests d'apps Windows
seoTitle: Serveur MCP avec UTM : automatiser les tests Windows
description: UTM comme banc d'essai pour un serveur MCP Windows piloté par un agent : réseau, IP de l'invité, remise à zéro par snapshots et pilotage d'UTM depuis le Mac.
category: Automatisation de tests en VM
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: serveur mcp utm
keywords: [serveur mcp utm, automatisation de tests windows utm, utmctl, snapshots utm, réseau partagé utm, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip est un éditeur vidéo IA qui sait se connecter à des serveurs MCP, pratique pour garder un court clip d'un test UTM plutôt qu'un mur de captures d'écran.
rankizzBlurb: Rankizz suit si tes guides publiés se positionnent et sont cités par la recherche IA, via son appli web, son API REST et son serveur MCP.
---

Ce guide montre comment transformer une VM Windows sous UTM en banc d'essai reproductible pour un agent : choisir le bon mode réseau, trouver l'IP de l'invité sans se tromper, remettre la VM dans un état propre avant chaque exécution et piloter UTM lui-même depuis la ligne de commande du Mac. Je pars du principe que le serveur MCP Windows tourne déjà dans la VM. Si ce n'est pas le cas, commence par [le guide d'installation](/blogs/windows-mcp-server-for-mac-utm-vm). Tout ce qui suit parle d'UTM, pas du serveur.

J'ai testé moi-même l'invité Windows 11 ARM, le réseau partagé et la partie serveur MCP. Les parties `utmctl` et AppleScript viennent de la doc d'UTM et je n'ai pas lancé ces commandes telles quelles. Je le précise quand ça compte.

![Schéma : avant chaque test Windows, une boucle de six étapes tourne. utmctl arrête la VM, restaure le snapshot clean-with-mcp et la relance. Ensuite tu trouves l'IP de l'invité avec utmctl ip-address ou arp -a, tu interroges le port 8000 avec curl jusqu'à obtenir 400, puis l'agent exécute le prompt de test. Le snapshot se prend une seule fois, session Windows ouverte, serveur MCP lancé et appli intacte.](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## La réponse courte

1. Utilise Shared Network sauf si tu as une raison de ne pas le faire. Le Mac joint l'invité à une adresse du type `192.168.x.x`.
2. Fais un snapshot de la VM propre, session ouverte, avec le serveur MCP Windows déjà lancé.
3. Avant chaque test, restaure ce snapshot, démarre la VM, trouve son IP et vérifie que `curl http://<ip>:8000/mcp` renvoie `400 Bad Request: Missing session ID`.
4. Pointe l'agent vers `http://<ip>:8000/mcp` et lance le prompt de test.
5. Prends Windows 11 ARM sur Apple Silicon. Un Windows x86 émulé est bien plus lent.
6. Fais démarrer UTM à l'ouverture de session du Mac et laisse Windows s'ouvrir tout seul, comme ça la VM est prête sans que tu touches à rien.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Hôte | MacBook (macOS), Apple Silicon |
| Hyperviseur | UTM, Shared Network |
| Invité | Windows 11 ARM64, Shared Network (une adresse `192.168.x.x`) |
| Serveur MCP | windows-mcp 0.8.9, streamable HTTP sur le port 8000 |

## Choisir un mode réseau UTM

Shared Network est le bon choix par défaut, parce qu'il donne au Mac et à l'invité une route directe l'un vers l'autre. La doc d'UTM décrit quatre modes :

| Mode | Ce qu'il fait | À utiliser quand |
|---|---|---|
| Shared Network | L'hôte route le trafic ; invité et hôte se joignent sans configuration. UTM le recommande pour les nouvelles VM. | Agent sur le Mac, serveur dans la VM. C'est ce que j'ai utilisé. |
| Host Only | Comme Shared, mais l'invité n'a pas accès à internet. | Tu veux l'isolation la plus stricte et l'app n'a pas besoin d'internet. |
| Bridged | Pont de couche 2 vers une interface au choix, l'invité reçoit donc une adresse de ton réseau local. | Tu veux que d'autres machines joignent la VM. La doc signale que le Wi-Fi demande du travail en plus. |
| Emulated VLAN | Réseau privé en espace utilisateur par VM ; le trafic semble venir du processus UTM. | Tu n'as pas besoin d'accès entrant depuis le Mac. Ça ne convient pas ici. |

Pour un serveur MCP sans authentification, Shared ou Host Only gardent le port hors de ton réseau local. Bridged l'y expose. Host Only a un défaut : Windows ne peut pas télécharger l'app ni les mises à jour, et la doc indique qu'il n'y a pas de DHCP sur un réseau hôte séparé, donc tu devras peut-être fixer l'IP toi-même. Je n'ai pas essayé Host Only.

## Trouver l'IP de l'invité sans ouvrir la fenêtre de la VM

L'IP peut changer d'un démarrage à l'autre, alors cherche-la à chaque exécution. Dans Windows, `ipconfig` l'affiche. Depuis le Mac, `utmctl ip-address` liste les adresses d'une VM d'après la doc d'UTM :

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

Je ne les ai pas lancées. La doc dit que `exec` demande le guest agent, et le guide Windows dit que les SPICE guest tools embarquent les pilotes réseau, donc installe d'abord les guest tools. Si `ip-address` ne renvoie rien chez toi, rabats-toi sur `arp -a` côté Mac et cherche une entrée `192.168.x.x`, ou donne une adresse fixe à la VM.

Vérifie ensuite que le serveur répond avant que l'agent démarre. C'est un garde-fou, pas un luxe, parce qu'un test qui ne joint pas le serveur ne dit rien sur l'app :

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

Sur mon setup, un simple GET a renvoyé `400`. Ici, un `400` veut dire que le serveur est joignable. Toute autre réponse, ou un timeout, veut dire qu'il faut s'arrêter et réparer le banc d'essai.

## Remettre l'état de test à zéro avec les snapshots

Un snapshot, c'est ce qui fait partir chaque exécution du même Windows. Fais-le une fois, quand Windows est connecté, que le serveur MCP tourne et que ton app est installée mais intacte. UTM sait faire un snapshot depuis le menu de la VM. La doc liste aussi une commande `snapshot` dans `utmctl` avec `create`, `list`, `restore`, `overwrite`, `rename`, `delete` et `scan`, et donne ces exemples pour une VM nommée "Ubuntu" :

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

Remplace par le nom de ta VM. Je ne les ai pas lancées sur Windows, et les sous-commandes snapshot dépendent de ta version d'UTM, donc lance d'abord `utmctl help snapshot`. La doc prévient que `delete` ne demande aucune confirmation.

Une boucle par exécution ressemble alors à ça :

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

Restaurer un snapshot pris pendant que la VM tournait peut ramener l'état en marche, et le serveur est alors déjà lancé. Que la tienne reprenne ou démarre à froid dépend de la façon dont tu l'as pris, donc teste une fois. Comme la tâche planifiée du guide d'installation se lance à l'ouverture de session, un démarrage à froid ne marche que si Windows s'ouvre tout seul.

## Piloter UTM depuis l'hôte

`utmctl` est une surcouche en ligne de commande de l'interface AppleScript d'UTM, d'après la doc. Les commandes que j'y ai lues sont `list`, `status`, `start` (avec `--disposable` pour jeter les changements), `suspend`, `stop`, `ip-address`, `exec` et `snapshot`. Les VM s'identifient par leur nom ou leur UUID. La doc précise aussi que toutes les fonctions ne sont pas accessibles par l'automatisation.

`start --disposable` mérite d'être connu. Il lance la VM sans enregistrer les changements, ce qui est une autre façon d'obtenir un état propre. Je ne l'ai pas testé avec Windows.

## ARM64 ou x86 sur Apple Silicon

Prends l'image Windows 11 ARM64. Le guide Windows d'UTM dit que arm64 est pour Apple Silicon et amd64 pour Intel. Émuler du x86 sur Apple Silicon fonctionne, mais le guide note que le réglage par défaut est un seul cœur, parce que plusieurs cœurs émulés tournent sur un seul cœur réel, et en forcer plus peut provoquer des plantages bizarres. Tout ce billet, installation du serveur comprise, a été fait en ARM64.

La limite, c'est ton app. Un build ARM64 natif tourne le mieux. Windows 11 ARM peut lancer beaucoup d'apps x86 grâce à sa propre émulation, mais je n'ai pas testé lesquelles, donc teste ton app tôt. Si elle a besoin d'un pilote x86 uniquement, une VM ARM n'est pas le bon banc d'essai.

## Rendre la VM prête à tester dès l'ouverture de session

Deux choses doivent démarrer toutes seules : la VM, et le serveur à l'intérieur.

- Dans Windows, la tâche planifiée `windows-mcp-server` du guide d'installation lance le serveur à l'ouverture de session. Il faut donc que Windows s'ouvre tout seul. Je n'ai pas configuré l'ouverture de session automatique. C'est un réglage Windows qui stocke des identifiants, alors utilise un compte jetable.
- Sur le Mac, ajoute UTM aux Éléments de connexion et démarre la VM avec `utmctl start "Windows 11"` depuis un launch agent ou un script de connexion. Je ne l'ai pas monté. C'est simple avec les commandes ci-dessus, mais teste.

Ne l'utilise pas sur un portable que tu trimbales, parce que la VM mange de la mémoire toute la journée.

## Dépannage

| Ce que tu vois | Cause | Solution |
|---|---|---|
| `curl` vers l'IP de l'invité bloque après la restauration | L'invité démarre encore, ou la tâche du serveur n'a pas commencé | Fais du polling avec la boucle `until` et un timeout. |
| `curl` bloque alors que la VM tourne | Port 8000 bloqué | Ajoute la règle de pare-feu entrante du guide d'installation. |
| L'IP de l'invité est différente aujourd'hui | Le bail DHCP a changé | Cherche-la à chaque exécution (`ipconfig`, `utmctl ip-address`). |
| `utmctl ip-address` ou `exec` ne renvoie rien | Guest agent ou outils SPICE absents | Installe les SPICE guest tools dans Windows. |
| `Microsoft Visual C++ 14.0 or greater is required` au premier lancement du serveur | Pas de paquet ARM64 précompilé | Utilise `--python 3.12 --no-build-package cryptography`, voir le guide d'installation. |
| D'autres appareils du réseau local joignent le port 8000 | Mode Bridged | Passe en Shared ou Host Only. |

## Sécurité

Shared Network ne rend le port MCP sans authentification joignable que depuis ton Mac et l'invité. C'est la principale raison de l'utiliser. Le mode Bridged expose le port à tout ton réseau local, et le serveur lancé avec `--allow-insecure-remote` n'a aucune authentification. Restaure toujours un snapshot après une exécution qui a installé ou modifié quelque chose. Utilise un utilisateur Windows jetable et garde les secrets hors de la VM. Ne redirige jamais le port 8000 depuis ta box. Arrête-le avec `Stop-ScheduledTask -TaskName "windows-mcp-server"` dans Windows, ou avec `utmctl stop` depuis le Mac.

## Teste avec un agent

Lance ceci après la boucle de remise à zéro, avec le serveur connecté sous le nom `windows-vm` :

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

Pour un échec que tu veux montrer à quelqu'un, un court enregistrement d'écran vaut mieux que dix captures. [Subclip](subclip:inline-test-recording) peut connecter des serveurs MCP dans son éditeur vidéo IA, ce qui permet de couper vite l'enregistrement sur l'étape qui échoue.

## Questions fréquentes

### UTM a-t-il un serveur MCP ?

Pas à ma connaissance. Dans ce setup, le serveur MCP tourne dans Windows, et UTM est l'hôte de la VM que tu pilotes avec `utmctl` ou AppleScript. Ici, « serveur MCP UTM » veut dire un serveur MCP Windows qui tourne dans une VM UTM.

### Quel mode réseau UTM choisir pour MCP ?

Shared Network. Le Mac et l'invité se joignent sans configuration et le port reste hors de ton réseau local. Ne prends Bridged que si d'autres machines doivent joindre la VM.

### Puis-je remettre la VM à zéro entre deux tests ?

Oui, avec un snapshot. Fais-en un quand la VM est propre et que le serveur tourne, puis restaure-le avant chaque exécution. La doc d'UTM liste `utmctl snapshot restore`, même si je ne l'ai pas lancé sur Windows.

### Windows 11 ARM ou x86, lequel est le mieux sur Apple Silicon ?

ARM64. Le guide d'UTM lui-même dit que arm64 est pour Apple Silicon, et l'émulation x86 utilise un seul cœur par défaut. Mon installation et mes tests étaient en ARM64.

### UTM peut-il démarrer la VM automatiquement ?

Je ne l'ai pas configuré. La doc montre `utmctl start`, donc un script de connexion ou un launch agent qui le lance est la piste probable. Il faut aussi que Windows s'ouvre automatiquement pour que la tâche d'ouverture de session du serveur s'exécute.

## À propos de cette série

Je développe sur un Mac, mais les apps que je publie doivent aussi tourner sous Windows et Linux. Tester à la main, c'était démarrer une VM, recliquer le même parcours et espérer n'oublier aucune étape. Un serveur MCP dans une machine virtuelle UTM donne à un agent IA sur le Mac un écran, une souris et un clavier : l'agent peut lancer l'app, suivre un scénario de test et raconter ce qu'il a vu. Cette série montre comment je l'ai monté, avec les commandes exactes et les erreurs rencontrées.

J'ai commencé par Windows, parce que c'était le trou dans mes propres tests, et ça marche de bout en bout : une VM Windows 11 sur mon Mac lance le serveur MCP à l'ouverture de session, et le Mac le joint par le réseau local. Ce n'était pas une seule commande. Le Python par défaut a essayé de compiler des paquets depuis les sources sous Windows ARM, puis un deuxième paquet a échoué faute d'éditeur de liens C++. Fixer Python 3.12 a réglé le problème, après environ une heure de compilations ratées. Quand OpenSSH Server refusait de finir de s'installer, j'ai accusé la commande ; j'aurais dû d'abord vérifier que Windows joignait bien Windows Update.

Deux leçons ont façonné ces guides. Lancer le serveur comme tâche planifiée à l'ouverture de session, c'est ce qui transforme une démo en quelque chose de fiable. Et un agent qui contrôle un bureau est aussi puissant qu'il en a l'air : le serveur n'a aucune authentification, donc garde la VM en Shared Network, prends un snapshot avant chaque exécution, utilise un compte jetable et ne redirige jamais le port. Les guides Linux et macOS reposent sur la documentation officielle, et je n'ai pas encore fait tourner ces configurations.

Lis la série dans l'ordre :

1. Windows : ce guide, après [l'installation du serveur MCP Windows](/blogs/windows-mcp-server-for-mac-utm-vm).
2. Linux : [Linux sous UTM](/blogs/utm-mcp-server-linux-test-automation), avec [la mise en place du serveur MCP Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
3. macOS : [macOS sous UTM](/blogs/utm-mcp-server-macos-test-automation), avec [la mise en place du serveur MCP macOS](/blogs/macos-mcp-server-computer-use).

## Et ensuite

Si tu utilises plusieurs hyperviseurs, ou si tu veux ça en CI, lis [Comment monter un serveur MCP en machine virtuelle pour automatiser les tests Windows](/blogs/virtual-machine-mcp-server-windows-test-automation). Les versions Linux et macOS de ce banc d'essai sont [Linux sous UTM](/blogs/utm-mcp-server-linux-test-automation) et [macOS sous UTM](/blogs/utm-mcp-server-macos-test-automation). L'installation Windows est dans [le guide principal](/blogs/windows-mcp-server-for-mac-utm-vm).
