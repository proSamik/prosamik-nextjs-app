---
title: Installer un serveur Windows MCP sur Mac (VM Windows 11 dans UTM)
seoTitle: Serveur Windows MCP sur Mac avec une VM UTM
description: Transforme une VM Windows 11 ARM dans UTM en serveur Windows MCP piloté depuis ton Mac en HTTP. Commandes exactes, erreurs de build rencontrées et solutions.
category: Serveurs MCP
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp
keywords: [windows mcp, serveur windows mcp, serveur mcp pour windows, vm windows utm, windows-mcp mac, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip est un éditeur vidéo IA qui se connecte à des serveurs MCP : tu peux transformer l'enregistrement d'un test d'agent sur ta VM Windows en un court clip de l'étape qui plante.
rankizzBlurb: Rankizz suit si les guides que tu publies se positionnent et sont cités par la recherche IA, via son appli web, son API REST et son serveur MCP.
---

À la fin de ce guide, un agent sur ton Mac (j'utilise Claude Code) pourra faire des captures d'écran d'une VM Windows 11 qui tourne dans UTM, cliquer, taper et lancer des applis dedans, et le serveur démarrera tout seul à chaque ouverture de session Windows. Il te faut un Mac, UTM avec Windows 11 déjà installé et une vingtaine de minutes. Voici le chemin que j'ai suivi, avec les deux erreurs de build qui m'ont pris presque tout mon temps.

Un serveur Windows MCP est un programme qui tourne dans Windows et expose des actions du bureau sous forme d'outils MCP. L'agent ne touche jamais Windows directement. Il appelle des outils comme `Screenshot`, `Click` et `Type` via le réseau, et le serveur les exécute. Le serveur que j'ai utilisé est [Windows-MCP](https://github.com/CursorTouch/Windows-MCP), un projet open source.

![Schéma : sur le Mac, l'entrée windows-vm de Claude Code envoie du HTTP au port 8000 /mcp. Dans la VM Windows 11 ARM sous UTM, la requête passe la règle du pare-feu Windows pour TCP 8000 et arrive à windows-mcp serve, qui pilote le bureau Windows. La tâche planifiée windows-mcp-server le lance à l'ouverture de session. Un curl qui renvoie 400 Missing session ID prouve que le Mac le joint.](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## La réponse courte

Sur la VM Windows, dans cet ordre :

1. Passe le réseau d'UTM en mode Shared Network et démarre Windows.
2. Installe uv : `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`, puis ouvre un nouveau PowerShell.
3. Lance le serveur : `uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. Autorise le port 8000 dans le pare-feu (PowerShell en administrateur).
5. Trouve l'IP de la VM avec `ipconfig`, puis lance `curl -v http://<ip>:8000/mcp` sur le Mac. Une réponse `400 Bad Request: Missing session ID` veut dire que ça marche.
6. Ajoute `http://<ip>:8000/mcp` à ton agent Mac comme serveur MCP HTTP.
7. Lance `windows-mcp install` pour le démarrer à l'ouverture de session.

Lis la section Sécurité avant l'étape 3. Ce serveur n'a aucune authentification.

## Mon environnement

| Élément | Valeur |
|---|---|
| Hôte | MacBook, macOS |
| Hyperviseur | UTM, réseau en Shared Network |
| Invité | Windows 11 ARM64 |
| IP de l'invité | Une adresse dans la plage `192.168.x.x` (trouve la tienne avec `ipconfig`) |
| uv | 0.13.9, installé avec l'installeur PowerShell officiel |
| windows-mcp | 0.8.9 (dépend de fastmcp) |
| Agent sur le Mac | Claude Code, serveur nommé `windows-vm` |

Le projet indique que Windows-MCP demande Python 3.14 ou plus récent. Je l'ai fait tourner sous Python 3.12 via uv et ça a marché : considère cette exigence comme une valeur par défaut, pas comme un plancher strict sur ARM64. Sur un Windows x86, ça peut se passer autrement.

## Étape 1 : passer UTM en Shared Network

Shared Network est le mode à utiliser. D'après la doc d'UTM, l'hôte route le trafic et l'invité partage un réseau avec le Mac : chacun voit l'autre sans configuration en plus. Ouvre les réglages de la VM dans UTM, va dans Network, choisis Shared Network, puis démarre Windows. La mienne y était déjà, je n'ai rien changé. Les autres modes et quand les choisir sont dans [l'article sur l'automatisation de tests avec UTM](/blogs/utm-mcp-server-windows-test-automation).

## Étape 2 : installer uv sur Windows

`pip` n'était pas installé sur ma VM, donc `pip install uv` a échoué avec `The term 'pip' is not recognized`. Tu n'en as pas besoin. Lance l'installeur officiel dans PowerShell :

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Voici la sortie que j'ai eue :

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

Ouvre ensuite une nouvelle fenêtre PowerShell. Si tu ne peux pas, ajoute uv au PATH de la fenêtre en cours :

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## Étape 3 : démarrer le serveur (et contourner les erreurs de build ARM64)

La commande du README, `uvx windows-mcp serve`, n'a pas marché sur ma VM. uv a choisi Python 3.15, n'a trouvé aucun paquet Windows ARM64 précompilé pour `pyyaml` et a essayé de le compiler :

```text
Microsoft Visual C++ 14.0 or greater is required
```

En fixant Python 3.12, `pyyaml` passait, mais c'est `cryptography` 50.0.2 qui a planté. Il lui faut Rust et l'éditeur de liens MSVC, qu'une installation Windows toute neuve n'a pas (`link.exe` manquant). J'ai essayé d'installer les Visual Studio Build Tools avec winget. Ça n'a installé que le lanceur, pas la charge de travail C++, donc l'éditeur de liens manquait toujours. Je m'en suis tenu là. Ce qui a marché, c'est de dire à uv de ne pas compiler `cryptography` du tout et d'utiliser un paquet précompilé :

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

Laisse cette fenêtre ouverte. `--host 0.0.0.0` fait écouter le serveur sur toutes les interfaces, ce dont le Mac a besoin. `--allow-insecure-remote` est l'option que ma version exigeait pour écouter sur une adresse non locale sans authentification. Elle n'est pas dans le README officiel, qui documente `--auth-key` à la place. Vois la section Sécurité.

## Étape 4 : ouvrir le port 8000 dans le pare-feu Windows

Si le Mac n'arrive pas à se connecter, autorise le port. Dans un PowerShell administrateur :

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## Étape 5 : vérifier depuis le Mac

Récupère l'IP de l'invité avec `ipconfig` dans Windows (la ligne IPv4). Avec le Shared Network d'UTM, la mienne était dans la plage `192.168.x.x`. Ensuite, sur le Mac :

```bash
curl -v http://<vm-ip>:8000/mcp
```

Sortie attendue (raccourcie) :

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

Cette erreur est une bonne nouvelle. Un simple GET n'est pas une requête MCP valide, donc le serveur la rejette, ce qui prouve que le Mac l'a bien atteint. Si `curl` reste bloqué, c'est que le serveur ne tourne pas ou que le pare-feu le bloque. Vois la section Dépannage.

## Étape 6 : connecter ton agent Mac

Ajoute la VM comme serveur MCP HTTP. Dans Claude Code, d'après sa doc :

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

Ou dans `.mcp.json` :

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

Les autres clients utilisent une autre clé pour le transport, mais c'est l'URL qui compte. Lance `/mcp` dans Claude Code pour voir si le serveur est connecté.

### Les outils que l'agent obtient

Le README du projet liste 21 outils, dont `Click`, `Type`, `Scroll`, `Shortcut`, `Screenshot`, `Snapshot`, `App`, `PowerShell`, `FileSystem`, `Clipboard`, `Process` et `Registry`. `Snapshot` renvoie une description de l'interface sur laquelle l'agent peut agir. `PowerShell` et `Registry` sont les plus dangereux. Le README dit qu'on peut restreindre la liste avec `--exclude-tools`. Je n'ai pas testé cette option moi-même.

## Étape 7 : le démarrer à l'ouverture de session

Je ne voulais pas d'une fenêtre PowerShell ouverte en permanence. Windows-MCP a une commande `install` qui crée une tâche planifiée par utilisateur nommée `windows-mcp-server`. J'ai lancé :

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

Ma première tentative incluait `--allow-insecure-remote`, et `install` a refusé cette option : ne la mets pas. Ça a marché sans, et le test curl a renvoyé le même 400. Ça a créé :

- la tâche planifiée `windows-mcp-server`
- un script d'enrobage dans `C:\Users\<user>\.windows-mcp\start-server.cmd`
- les logs `server.log` et `server.error.log` dans le même dossier

Pour la vérifier et la gérer :

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

Pour la supprimer, lance le même `uvx ... windows-mcp uninstall`. Une tâche qui démarre à l'ouverture de session ne tourne qu'une fois quelqu'un connecté : pour une VM de test sans surveillance, il faut aussi que Windows ouvre la session automatiquement. Je ne l'ai pas configuré.

## Dépannage

| Ce que tu vois | Cause | Solution |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Python et pip ne sont pas installés | Oublie pip. Utilise l'installeur PowerShell d'uv. |
| `uv` introuvable juste après l'installation | L'installeur a modifié le PATH mais le shell ouvert ne l'a pas rechargé | Ouvre un nouveau PowerShell, ou définis `$env:Path` comme ci-dessus. |
| `Microsoft Visual C++ 14.0 or greater is required` pendant la compilation de `pyyaml` | uv a choisi Python 3.15, sans paquet ARM64 précompilé | Ajoute `--python 3.12`. |
| Le build de `cryptography` 50.0.2 échoue, maturin, `link.exe` manquant | Pas de chaîne d'outils Rust ni MSVC sur Windows | Ajoute `--no-build-package cryptography`. |
| `curl` depuis le Mac reste bloqué | Serveur arrêté, ou port 8000 bloqué | Regarde la fenêtre du serveur, puis ajoute la règle de pare-feu. |
| `400 Bad Request: Missing session ID` | Ce n'est pas une erreur. Un simple GET n'est pas un appel MCP valide | Connecte-toi avec un client MCP. |
| `install` refuse `--allow-insecure-remote` | Dans ma version, l'option ne s'applique qu'à `serve` | Retire-la de la commande `install`. |

## Sécurité

`--allow-insecure-remote` veut dire que quiconque peut joindre le port 8000 contrôle la VM sans mot de passe. Ça comprend cliquer, taper, lire l'écran et, si l'outil est activé, exécuter du PowerShell. Traite ça comme un bureau à distance laissé ouvert.

Ce que je fais, et ce que je te recommande :

- Garde la VM sur le Shared Network d'UTM. Ne redirige pas le port 8000 via un routeur ou un tunnel.
- Utilise un utilisateur Windows jetable, sans compte perso, sans session de navigateur, sans secrets.
- Fais un snapshot UTM avant chaque session d'agent pour pouvoir revenir en arrière.
- Le projet documente `--auth-key` (un jeton bearer), `--ip-allowlist`, `--tools` et `--exclude-tools`. Je le tiens du README et je ne les ai pas testés : vérifie avant de t'y fier. Le README ne documente aucune option d'authentification pour `install`.
- Pour l'arrêter : `Stop-ScheduledTask -TaskName "windows-mcp-server"`, ou lance `windows-mcp uninstall`, et supprime la règle de pare-feu avec `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"`.

## Teste avec un agent

Colle ça dans ton agent Mac une fois le serveur connecté. Utilise le vrai nom de l'appli et un snapshot auquel tu peux revenir.

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

Si un test échoue, un enregistrement d'écran de l'étape qui plante t'évite beaucoup d'explications. [Subclip](subclip:inline-test-recording) est un éditeur vidéo IA qui se connecte à des serveurs MCP : tu peux raccourcir ce clip sans quitter ton workflow d'agent.

## Questions fréquentes

### C'est quoi un serveur Windows MCP ?

C'est un programme qui tourne sur Windows et expose des actions du bureau (captures d'écran, clics, saisie, lancement d'applis) sous forme d'outils MCP. Un agent sur une autre machine les appelle en stdio ou en HTTP.

### Je peux le lancer sur un Mac sans VM ?

Non. Il pilote le bureau Windows sur lequel il tourne, donc il lui faut Windows. Sur Apple Silicon, ça veut dire une VM comme UTM, ou une machine Windows à part.

### Faut-il installer Python ?

Pas moi. uv a téléchargé Python 3.12 à la demande quand je lui ai passé `--python 3.12`. Je n'ai jamais installé Python ni pip moi-même.

### Pourquoi le build du serveur a-t-il échoué sur ma VM ARM64 ?

Certaines dépendances, `pyyaml` et `cryptography` dans mon cas, n'avaient pas de paquet Windows ARM64 précompilé pour la version de Python choisie par uv, donc uv a tenté de les compiler sans chaîne d'outils C++. Fixe Python 3.12 et utilise `--no-build-package cryptography`.

### `--allow-insecure-remote`, c'est sûr ?

Seulement sur un réseau isolé, avec une VM jetable. L'option supprime l'authentification. Si tu veux mieux, utilise `--auth-key` et vérifie d'abord que ça marche.

## Pour aller plus loin

UTM te donne des modes réseau, des snapshots et un contrôle en ligne de commande qui comptent dès que tu lances des tests de façon planifiée. Tout est dans [Comment utiliser un serveur UTM MCP pour automatiser des tests Windows](/blogs/utm-mcp-server-windows-test-automation). Pour redémarrer le serveur ou lire ses logs sans ouvrir la fenêtre de la VM, mets en place [le SSH vers la VM Windows](/blogs/ssh-into-windows-vm-from-mac). Même chose pour les autres invités : [macOS](/blogs/macos-mcp-server-computer-use) et [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
