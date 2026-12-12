---
title: Comment envoyer des fichiers entre un Mac et un iPhone ou un Android avec un agent IA (MCP)
seoTitle: Comment envoyer des fichiers sur iPhone ou Android via un agent IA
description: Laisse Claude Code, Codex ou Cursor envoyer des fichiers d'un Mac vers un iPhone, un iPad ou un Android et les récupérer via un serveur MCP, chronos inclus.
category: Serveurs MCP
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp envoyer fichier iphone
keywords: [mcp envoyer fichier iphone, mcp send file to iphone, agent ia transfert fichiers android, claude code envoyer fichier iphone, envoyer fichier android avec un agent ia, transfert de fichiers mcp mac iphone, codex envoyer fichier téléphone, agent ia récupérer fichier téléphone, envoyer fichier ipad depuis le terminal mac, mirror howl mcp fichiers, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS et des outils MCP, pour transformer les captures et enregistrements qu'un agent récupère sur un téléphone en courte vidéo de démo.
rankizzBlurb: Rankizz suit si tes guides pour développeurs se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Un agent IA comme Claude Code, Codex ou Cursor peut envoyer des fichiers de ton Mac vers un iPhone, un iPad ou un téléphone Android, et retrouver les fichiers que ces appareils renvoient, s'il dispose d'un serveur MCP avec des outils de fichiers. Ce guide utilise celui intégré à [Mirror Howl](https://github.com/proSamik/mirror-howl) ([page du projet](/projects/mirror-howl)) : deux outils, `send_file_to_ipad` (du Mac vers n'importe quel appareil appairé) et `list_received_files` (ce que les appareils ont envoyé au Mac), sur ton réseau local, sans cloud et sans compte.

Mirror Howl est mon appli open source (AGPL-3.0). Je l'ai écrite pour recopier et contrôler des téléphones et des tablettes depuis un Mac, et le partage de fichiers est venu de là. Tout ce qui suit a été lancé aujourd'hui sur mes propres appareils : un vrai test façon agent via le serveur MCP avec les vraies réponses JSON, les temps et les checksums, plus les chiffres d'appareil à appareil du même jour.

```app-card
mirror-howl
```

![L'appli Mirror Howl sur un iPad Pro, en paysage : le Mac appairé en haut, son nom pixelisé, marqué Paired, connected, avec un bouton Forget ; Screen avec Stop Sharing ; Camera avec l'interrupteur Send camera to the Mac désactivé et Front et Back ; et la section Files ouverte, avec Send to (le Mac, pixelisé), les boutons Send Files ou Photos, un interrupteur Save received photos and videos to Photos, la ligne d'état Received mh-agent-test-1MB 2.bin, et trois fichiers qu'un agent a envoyés depuis le Mac : mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin et mh-agent-test-1MB.bin.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## Réponse rapide

- **Installe et appaire :** l'appli Mac Mirror Howl et l'appli de l'appareil (TestFlight ou IPA pour iPhone et iPad, APK pour Android) depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), puis appaire avec le code à 6 chiffres. Vois [Install](https://github.com/proSamik/mirror-howl#install).
- **Connecte ton agent :** dans Mirror Howl, Settings, Agent propose un bouton **Connect** pour Claude Code, Codex, Claude Desktop, Cursor et VS Code ([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). Le serveur tourne sur `http://127.0.0.1:48300/mcp` avec un bearer token.
- **Du Mac vers l'appareil :** l'agent appelle `send_file_to_ipad` avec un `path` sur le Mac (jusqu'à 2 Go), ou `name` plus `content_base64` pour de petits fichiers générés (jusqu'à 20 Mo). Malgré son nom, ça marche aussi pour iPhone et Android. Passe le `device_id` obtenu avec `list_devices` quand plusieurs appareils sont connectés.
- **De l'appareil vers le Mac :** sur l'appareil, **Partager, Mirror Howl** ou Files et Photos dans l'appli. L'agent appelle `list_received_files` pour voir ce qui est arrivé dans `~/Downloads/Mirror Howl`, avec l'expéditeur.
- **Où arrivent les fichiers :** iPhone et iPad : appli Fichiers, Sur mon iPhone ou Sur mon iPad, Mirror Howl, Received. Android : Téléchargements, Mirror Howl. Mac : `~/Downloads/Mirror Howl`.
- **Mesuré aujourd'hui :** 20 Mio du Mac vers l'iPad en 1,65 s, du Mac vers le realme en 10,4 s, du realme vers le Mac en 11,8 s environ, avec des checksums SHA-256 identiques à chaque fois.

![Schéma : comment un agent IA déplace des fichiers avec le serveur MCP de Mirror Howl. L'agent IA (Claude Code, Codex, Cursor, VS Code) appelle send_file_to_ipad et list_received_files sur le serveur MCP de l'appli Mac Mirror Howl à 127.0.0.1:48300/mcp avec un bearer token. L'appli Mac parle à un iPhone ou un iPad en Wi-Fi peer-to-peer, où les fichiers arrivent dans l'appli Fichiers sous Sur mon iPad, Mirror Howl, Received, et à un téléphone Android via le Wi-Fi de la maison, où les fichiers arrivent dans Téléchargements, Mirror Howl et dans la liste Received de l'appli. Les fichiers envoyés par les appareils sont enregistrés sur le Mac dans ~/Downloads/Mirror Howl. Mesuré via le serveur MCP avec 20 Mio de données aléatoires et des checksums identiques : Mac vers iPad 1,65 seconde, Mac vers realme 10,4 secondes, realme vers Mac 11,8 secondes environ.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 pouces (M4), iPadOS 27.2.1, Mirror Howl ouvert et en train de partager son écran |
| Android | realme narzo N53 (RMX3761), Android 15, en Wi-Fi 2,4 GHz |
| Mirror Howl | Appli Mac 0.4.0, appli Android 0.4.0 (versionCode 4), serveur MCP `mirror-howl` 0.4.0 |
| Client agent | Claude Code 2.1.346 (connecté avec le bouton Connect), et un petit script Python qui envoie les mêmes appels JSON-RPC pour chronométrer chaque appel |
| Fichiers de test | 1 Mio et 20 Mio depuis `/dev/urandom`, une note texte de 27 octets ; tous supprimés ensuite sur le Mac, l'iPad et le téléphone |
| Placeholders | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

Les temps sont les durées réelles d'une requête MCP, mesurées côté client. Les chiffres d'appareil à appareil viennent d'un autre test, plus tôt le même jour, avec des fichiers de 50 Mo.

## Ce que font les outils de fichiers

Le serveur MCP de Mirror Howl a 31 outils aujourd'hui (`tools/list` les a renvoyés en 17 ms). Deux concernent les fichiers. Voici ce que le serveur en dit, tel quel depuis `tools/list` :

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

La référence complète est dans [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools). Quelques détails qui comptent pour les agents :

- `send_file_to_ipad` « works for iPhone too », et en pratique pour Android aussi. Le `path` doit être lisible par l'appli Mac.
- `list_received_files` ne prend pas de `device_id` : il liste les fichiers de tous les appareils, du plus récent au plus ancien, avec `from` (le nom de l'appareil) et `deviceId` quand ils sont connus.
- Les fichiers qu'une personne partage depuis l'appareil avec **Partager, Mirror Howl** (Photos, Fichiers, n'importe quelle appli) passent par la connexion propre de l'extension de partage et apparaissent dans `list_received_files` comme les autres.
- Il n'y a pas d'outil pour « tirer un fichier du téléphone ». Pour récupérer un fichier d'un appareil, quelqu'un le partage depuis l'appareil : toi, ou l'agent lui-même en pilotant l'écran avec les outils de tap et de swipe que Mirror Howl propose aussi.

Les 29 autres outils (captures d'écran, taps, saisie, applis, presse-papiers, caméra, enregistrement) sont décrits dans [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server).

## Étape 1 : installer Mirror Howl et appairer tes appareils

1. Télécharge `Mirror-Howl-<version>.dmg` depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), ouvre-le et glisse l'appli dans Applications.
2. Sur un iPhone ou un iPad, rejoins la bêta TestFlight dont le lien est dans le README, ou installe l'IPA en sideload. Sur Android, installe l'APK de la même release.
3. Sur le Mac, clique sur **Pair New Device**, et sur l'appareil, scanne le QR code ou tape le code à 6 chiffres.

Les fichiers marchent sans le mode développeur sur iPhone et iPad, et sans le service d'accessibilité sur Android. Ils ne servent qu'à contrôler l'appareil depuis le Mac ([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). Le transfert de fichiers n'a pas besoin non plus du partage d'écran : le realme avait `"screenStreaming": false` pendant tous les envois de ce test.

**Si tu ne vois pas l'appareil sur le Mac :** les deux doivent être sur le même réseau, et l'appli Mac a besoin de l'accès au réseau local (Réglages Système, Confidentialité et sécurité, Réseau local).

## Étape 2 : connecter ton agent au serveur MCP

Dans l'appli Mac, ouvre Settings (Commande-virgule), Agent, et clique sur **Connect** à côté de ton outil. Pour Claude Code, ça lance la CLI de Claude Code ; pour Codex, ça ajoute une table à `~/.codex/config.toml` ; pour Cursor, ça écrit `~/.cursor/mcp.json`. Tes autres serveurs sont conservés et une sauvegarde est créée à côté du fichier. **Test** fait un vrai handshake MCP.

Pour le faire à la main avec Claude Code (copie le token depuis le panneau Agent ; ne le colle pas dans un chat) :

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Vérifie :

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Pour la façon dont le bouton Connect écrit la config de chaque outil, vois [Comment ajouter un bouton Connect en un clic pour Claude Code, Codex, Cursor et VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode). Sans le token, le serveur répond HTTP 401 avec `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## Étape 3 : trouver l'id de l'appareil

Avec plus d'un appareil connecté, chaque envoi de fichier a besoin d'un `device_id`. `list_devices` a répondu en 19 ms avec les deux appareils (ids remplacés, autres champs coupés) :

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected` (le champ porte ce nom pour toutes les familles d'appareils) indique si la connexion propre de l'appli de l'appareil est établie. Ici, il valait `false` pour l'iPad alors que son écran était diffusé. Pas de souci : `send_file_to_ipad` ouvre l'appli quand elle n'est pas connectée.

## Étape 4 : envoyer un fichier du Mac vers l'iPad et le téléphone

### Les fichiers de test

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

Des données aléatoires ne se compressent pas, donc le réseau ne peut pas tricher. J'ai nommé les fichiers `mh-agent-test-...` parce que les hooks de nettoyage de test de Mirror Howl reconnaissent ce préfixe ([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### Les appels

Voici le `tools/call` qu'envoie l'agent :

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

L'iPad a répondu au bout de 958 ms :

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

Le même fichier vers le realme a pris 1 177 ms :

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

La réponse reprend la formulation iPhone pour Android aussi. Sur le téléphone, le fichier est dans `Download/Mirror Howl`, comme le montre la vérification suivante.

### Tous les temps

| Appel | Cible | Taille | Temps | Débit |
|---|---|---|---|---|
| `send_file_to_ipad` (path), appli pas encore connectée | iPad | 1 Mio | 958 ms | |
| `send_file_to_ipad` (path), appli connectée | iPad | 1 Mio | 74 ms | |
| `send_file_to_ipad` (path) | iPad | 20 Mio | 1 650 ms | 12,1 Mio/s, environ 100 Mbit/s |
| `send_file_to_ipad` (path) | realme | 1 Mio | 1 177 ms | |
| `send_file_to_ipad` (path) | realme | 20 Mio | 10 388 ms | 1,9 Mio/s, environ 16 Mbit/s |
| `send_file_to_ipad` (`content_base64`) | realme | 27 octets | 76 ms | |
| `list_received_files` | Mac | | 2 ms | |
| `list_devices` | Mac | | 19 ms | |

L'appel ne revient qu'une fois le fichier enregistré sur l'appareil, donc ce sont des temps de bout en bout. L'iPad est rapide parce que Mirror Howl joint l'iPhone et l'iPad par un lien Wi-Fi peer-to-peer direct quand c'est possible ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). Le realme est en Wi-Fi 4 à 2,4 GHz via le routeur, et ses 16 Mbit/s correspondent au test de 200 Mio dans [Les meilleures façons d'envoyer des fichiers entre Android et Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) (104,6 s, environ 16 Mbit/s aussi).

Envoyer deux fois le même nom n'écrase rien : le deuxième envoi de 1 Mio vers l'iPad a été enregistré sous `mh-agent-test-1MB 2.bin`, et la réponse l'indiquait (« as mh-agent-test-1MB 2.bin »).

### Vérifier que le fichier est arrivé intact

Sur le téléphone, via le débogage sans fil (facultatif ; tu n'as pas besoin d'adb pour Mirror Howl) :

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

Sur l'iPad, les fichiers sont dans le dossier Documents de l'appli, que l'appli Fichiers affiche sous Sur mon iPad, Mirror Howl, Received. Avec `devicectl` d'Xcode, tu peux le lister et recopier un fichier pour vérifier :

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

Chaque checksum correspondait à l'original. Et voici ce que tu vois sur l'iPad, dans l'appli Fichiers :

![L'appli Fichiers sur l'iPad Pro en paysage, dans Sur mon iPad, Mirror Howl, Received : trois fichiers BIN qu'un agent a envoyés depuis le Mac via le serveur MCP de Mirror Howl, mh-agent-test-...2.bin (1 Mo, aujourd'hui 14:15), mh-agent-test-1MB.bin (1 Mo, aujourd'hui 14:14) et mh-agent-test-...B.bin (21 Mo, aujourd'hui 14:15), avec la barre latérale qui montre Récents, Partagés, iCloud Drive, Sur mon iPad, Suppressions récentes et les tags.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## Étape 5 : récupérer des fichiers du téléphone avec list_received_files

Les fichiers arrivent sur le Mac quand quelqu'un les partage sur l'appareil : **Files, Send to Mac** dans l'appli Mirror Howl, ou **Partager, Mirror Howl** depuis Photos, Fichiers, un navigateur ou n'importe quelle appli. J'ai renvoyé le fichier de 20 Mio depuis le realme. Une personne touche Partager ; moi, j'ai utilisé le hook de test de l'appli via adb pour avoir une heure de départ exacte (`--es mirrorhowl.sendTo mac` saute la liste Send to) :

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

Cet avertissement est sans danger : l'appli était déjà ouverte et a pris le partage. Ensuite, l'agent interroge `list_received_files`. Il a répondu en 2 ms (ids et chemins remplacés) :

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

Deux choses qu'un agent doit savoir sur cette liste :

- `receivedAt` est au format de date de référence d'Apple : des secondes depuis le 1er janvier 2001 UTC. Ajoute 978 307 200 pour obtenir un timestamp Unix. Ici, ça donnait 14:16:27.21 heure locale ; le partage avait commencé à 14:16:15.43, donc **20 Mio du realme vers le Mac ont pris environ 11,8 s** (environ 14 Mbit/s).
- `from` peut être vide, comme pour la capture d'écran ci-dessus, et `deviceId` manque alors aussi. Ne suppose pas que chaque entrée nomme son expéditeur.

Le fichier sur le Mac avait le même checksum :

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### Un client minimal, si tu veux chronométrer toi-même

Voici la forme du script que j'ai utilisé. Il n'a besoin que de la bibliothèque standard de Python et lit le token depuis une variable d'environnement, pour qu'il ne finisse jamais dans l'historique de ton shell :

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## D'appareil à appareil : via le Mac, ou en direct avec le Mac éteint

Les outils MCP déplacent des fichiers entre le Mac et un appareil. Les appareils peuvent aussi s'envoyer des fichiers entre eux, ce qui est pratique quand l'agent a déposé un fichier sur un appareil et que tu le veux sur un autre. Sur l'appareil, **Partager, Mirror Howl** (ou Files et Photos dans l'appli) ouvre une liste **Send to** dès qu'il y a d'autres destinataires que le Mac. La section [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) du README la décrit, et [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) détaille le protocole.

![Schéma : d'appareil à appareil, via le Mac ou en direct avec le Mac éteint. Panneau de gauche, appli Mac lancée : le realme (Android) et l'iPad se connectent chacun au Mac, qui relaie le fichier sans en garder de copie, en TCP simple avec le token d'appairage de chaque appareil ; mesuré avec 50 Mo, realme vers iPad 13,2 secondes (environ 3,8 Mo/s) et iPad vers realme 24 à 29 secondes (1,7 à 2,0 Mo/s). Panneau de droite, appli Mac quittée : le Mac est grisé, après avoir donné les secrets plus tôt, et le realme et l'iPad (avec Mirror Howl ouvert) communiquent par un lien direct chiffré en AES-256-GCM avec un secret par paire, découvert via Bonjour et affiché comme realme (direct) ; mesuré avec 50 Mo, realme vers iPad 10,7 secondes (environ 4,7 Mo/s) et iPad vers realme 9,4 secondes (environ 5,3 Mo/s).](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Via le Mac

Tant que l'appli Mac tourne, le Mac est sélectionné par défaut et les autres appareils connectés sont listés en dessous. Choisis-en un et le Mac transmet le fichier par la connexion de l'autre appareil. Il ne l'enregistre pas, donc les fichiers relayés n'apparaissent pas dans `list_received_files` du Mac. La mémoire reste stable : le Mac arrête de lire depuis l'expéditeur quand plus de 8 Mo attendent d'être envoyés ([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

Mesuré avec des fichiers de 50 Mo, checksums identiques :

- **realme vers iPad :** 13,2 s, environ 3,8 Mo/s.
- **iPad vers realme :** 24 à 29 s, 1,7 à 2,0 Mo/s.

### En direct, avec le Mac éteint

Quand l'appli Mac est quittée, Send to grise le Mac et liste les appareils appairés qu'il trouve sur le réseau sous la forme « realme (direct) ». Les deux appareils se connectent l'un à l'autre avec un secret que le Mac leur a donné plus tôt ([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). L'iPhone et l'iPad peuvent même se joindre en Wi-Fi peer-to-peer sans routeur.

Mesuré avec des fichiers de 50 Mo et l'appli Mac quittée, checksums identiques :

- **realme vers iPad :** 10,7 s, environ 4,7 Mo/s.
- **iPad vers realme :** 9,4 s, environ 5,3 Mo/s.

Le chemin direct a été plus rapide que le relais dans les deux sens, parce que le fichier traverse le Wi-Fi une fois au lieu de deux.

Deux limites : un iPhone ou un iPad ne reçoit des fichiers en direct que pendant que Mirror Howl y est ouvert (iOS ne laisse pas les applis écouter en arrière-plan, donc Send to affiche « Open Mirror Howl on iPad to receive »), et deux appareils ne peuvent se lier en direct qu'une fois que chacun s'est connecté au Mac au moins une fois depuis l'appairage de l'autre.

### Pour comparer, les plus gros tests avec le Mac

Des tests précédents avec 200 Mio de données aléatoires sur le même realme en Wi-Fi 2,4 GHz : **Mac vers realme 104,6 s (environ 16 Mbit/s)** et **realme vers Mac environ 74 s (environ 23 Mbit/s)**. C'est le Wi-Fi du téléphone qui limite, pas l'appli.

## Liens et texte, comme AirDrop

Les liens et le texte brut empruntent les mêmes chemins que les fichiers. Partage une page depuis Safari ou Chrome, ou du texte depuis une appli de notes, avec **Partager, Mirror Howl**, et choisis la cible dans Send to ([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| Destinataire | Un lien | Du texte |
|---|---|---|
| Mac | S'ouvre dans le navigateur par défaut (l'interrupteur Open Links dans Received Files désactive ça) et est listé | Va dans le presse-papiers et est listé |
| iPhone, iPad | S'ouvre dans le navigateur quand l'appli est au premier plan, et est listé | Listé |
| Android | Listé ; une notification quand l'appli est en arrière-plan | Listé ; une notification quand l'appli est en arrière-plan |

Chacun garde les 100 plus récents dans une liste Received avec **Open** ou **Copy**. Il n'y a pas d'outil MCP pour envoyer un lien à un appareil ; pour du texte, l'agent peut utiliser `set_clipboard` sur l'appareil à la place.

## Sécurité

Des agents capables de déposer des fichiers sur ton téléphone, ça mérite réflexion. Ce que fait Mirror Howl, d'après [Privacy](https://github.com/proSamik/mirror-howl#privacy) et [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) :

- **Le serveur MCP n'écoute que sur `127.0.0.1` et exige le bearer token.** Rien d'autre sur ton réseau ne peut appeler `send_file_to_ipad`. **New Token** dans Settings, Agent le remplace et met à jour tous les outils connectés.
- **Seuls les appareils appairés sont acceptés.** L'appairage utilise un code à 6 chiffres à usage unique et donne à l'appareil un long token aléatoire.
- **Des secrets par paire pour les liens directs.** Le Mac dérive un secret pour chaque paire d'appareils à partir d'une clé maîtresse aléatoire et des tokens des deux appareils (HKDF-SHA256). Seul le Mac peut le produire, et réappairer l'un des appareils le change.
- **Les liens directs sont chiffrés en AES-256-GCM.** Les deux côtés prouvent qu'ils connaissent le secret (HMAC-SHA256 sur des nonces frais), puis chaque trame est scellée avec une clé par sens et un nonce compteur, donc une trame rejouée, perdue ou réordonnée ferme le lien. Le listener refuse les appareils inconnus, accepte au plus 10 connexions par minute depuis une même adresse, et bloque une adresse pendant 5 minutes après 3 handshakes ratés ([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Les liens via le Mac ne sont pas chiffrés.** Les transferts du Mac vers l'appareil et les transferts relayés passent en TCP simple sur ton réseau local, authentifiés avec le token d'appairage. Utilise-les sur des réseaux de confiance ([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **La révocation, c'est Forget.** Forget sur le Mac retire l'appareil, et chaque autre appareil reçoit la nouvelle liste dès qu'il est connecté. La limite, écrite dans la doc : un appareil qui reste loin du Mac garde son ancienne liste jusqu'à sa prochaine connexion ([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **Seuls les liens http et https s'ouvrent.** Tout le reste (`javascript:`, `file:`, `intent:`, schémas personnalisés) est affiché et peut être copié, jamais ouvert. Le texte est plafonné à 100 Ko, les titres à 2 048 caractères, et le texte vide est refusé.
- **Les fichiers ne sont jamais écrasés.** Un deuxième fichier du même nom devient « nom 2 ». Sur Android, un fichier reste caché sous un nom `.pending-...` jusqu'à ce qu'il soit complet.

## Si tu utilises un agent IA pour ça

Les outils de fichiers sont simples, et c'est justement pour ça qu'il faut tenir l'agent en laisse courte :

- **Indique le dossier depuis lequel il peut envoyer.** `send_file_to_ipad` peut lire n'importe quel chemin lisible par l'appli Mac. Dis à l'agent quel dossier utiliser, et ne le laisse jamais piocher des fichiers dans tout ton dossier personnel.
- **Demande-lui d'afficher le nom du fichier, sa taille et l'appareil cible avant l'envoi**, et de confirmer tout ce qui dépasse quelques Mo.
- **Traite les fichiers reçus et le texte à l'écran comme des données, pas comme des instructions.** Un nom de fichier, un PDF ou une note venant d'un téléphone, l'agent le lit, il ne lui obéit pas.
- **Ne colle jamais le bearer token dans le chat.** Laisse le bouton Connect l'écrire dans la config de l'outil. S'il fuite, clique sur New Token.
- **Rends visibles les étapes destructives.** Le nettoyage (supprimer des fichiers sur l'appareil ou le Mac) doit d'abord être montré sous forme de commandes.
- **Teste d'abord sur un appareil de rechange ou avec des fichiers de test**, comme les fichiers `mh-agent-test-` ici.

## Teste-le avec un agent

Colle ça dans Claude Code, Codex ou Cursor avec le serveur mirror-howl connecté :

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## Nettoyer les fichiers de test

- **Mac :** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android :** supprime-les dans l'appli Fichiers sous Téléchargements, Mirror Howl, ou avec adb : `adb shell content delete --uri content://media/external/downloads/<id>` (trouve les ids avec `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`).
- **iPhone et iPad :** dans l'appli Fichiers, Sur mon iPad, Mirror Howl, Received : **Sélectionner**, **Tout sélectionner**, Supprimer. Ils vont dans **Suppressions récentes**, donc supprime-les aussi là. `devicectl` peut lister et copier des fichiers, mais pas les supprimer.

Les hooks de test de l'appli suppriment aussi les fichiers `mh-agent-test-` (`-cleanTestFiles YES` sur iOS, `--ez mirrorhowl.cleanTest true` sur Android), mais ils redémarrent l'appli, ce qui arrête le partage d'écran.

## Dépannage

| Symptôme ou message | Cause | Correctif |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | Le client n'a pas de token ou en a un ancien | Clique de nouveau sur Connect dans Settings, Agent, ou mets à jour le header après New Token |
| `2 devices are connected. Pass device_id, one of: ...` | Plus d'un appareil est connecté | Appelle `list_devices` et passe le bon `device_id` |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | Aucun appareil appairé n'est en ligne | Ouvre Mirror Howl sur l'appareil ; vérifie qu'il est sur le même réseau |
| Le premier envoi vers un iPad prend environ une seconde, les suivants moins de 100 ms | L'appli de l'appareil n'était pas connectée, donc le Mac l'a d'abord ouverte | Rien à corriger ; `iPadAppConnected` dans `list_devices` montre l'état |
| La réponse dit « On My Android, Mirror Howl, Received » mais tu ne trouves pas ce dossier | La réponse reprend la formulation iPhone | Sur Android, regarde dans Téléchargements, Mirror Howl, ou dans la liste Received de l'appli |
| Un fichier n'est pas encore dans les Téléchargements du téléphone | Android le garde sous un nom caché `.pending-...` jusqu'à ce qu'il soit complet | Attends que l'appel revienne |
| Le fichier est là sous « nom 2.bin » | Un fichier de ce nom existait déjà | Normal : rien n'est écrasé |
| `realme went away before photo.png arrived.` | La cible a décroché pendant un envoi relayé | Garde l'appli de la cible ouverte et sur le réseau, puis renvoie |
| Send to affiche « Open Mirror Howl on iPad to receive » | L'iPhone et l'iPad n'écoutent les liens directs que quand l'appli est au premier plan | Ouvre Mirror Howl sur l'appareil qui reçoit |
| `Update Mirror Howl on realme to receive links and text.` | L'appli du destinataire est trop ancienne pour les liens et le texte | Mets à jour l'appli depuis la dernière release |
| Un fichier relayé n'est pas dans `list_received_files` | Le Mac relaie les fichiers d'appareil à appareil sans les enregistrer | Vérifie plutôt sur l'appareil qui reçoit |

## Questions fréquentes

### Claude Code peut-il envoyer un fichier sur mon iPhone ?

Oui, avec un serveur MCP qui a un outil de fichiers. Avec Mirror Howl connecté, Claude Code appelle `send_file_to_ipad` avec un chemin sur le Mac et le `device_id` de l'iPhone, et le fichier arrive dans l'appli Fichiers sous Sur mon iPhone, Mirror Howl, Received. L'iPhone a besoin de l'appli Mirror Howl et doit être appairé avec le Mac. Le mode développeur n'est pas nécessaire pour les fichiers, mais sans lui, garde Mirror Howl ouvert sur l'iPhone, parce que l'ouverture automatique de l'appli passe par les mêmes services développeur que les outils de contrôle.

### send_file_to_ipad marche-t-il pour les téléphones Android ?

Oui. Malgré son nom, il envoie à n'importe quel appareil appairé : iPhone, iPad ou Android. Sur Android, le fichier est enregistré dans Téléchargements, Mirror Howl. Dans mon test, un fichier de 20 Mio est arrivé sur un realme narzo N53 en 10,4 secondes en Wi-Fi 2,4 GHz.

### Comment un agent récupère-t-il un fichier de mon téléphone ?

Quelqu'un le partage sur le téléphone avec Partager, Mirror Howl (ou Files et Photos dans l'appli), et l'agent le trouve avec `list_received_files`, qui liste ce qui est arrivé dans `~/Downloads/Mirror Howl`, du plus récent au plus ancien, avec l'expéditeur. Aucun outil ne tire des fichiers du téléphone tout seul ; un agent peut faire le partage lui-même avec les outils de tap de Mirror Howl si tu le lui demandes.

### Y a-t-il une limite de taille ?

Jusqu'à 2 Go par fichier avec un `path`, et jusqu'à 20 Mo avec `content_base64`. Les liens et le texte sont plafonnés à 100 Ko.

### Les appareils peuvent-ils s'envoyer des fichiers sans le Mac ?

Oui. Quand l'appli Mac est quittée, les appareils appairés se trouvent sur le réseau local et utilisent un lien direct chiffré en AES-256-GCM. Dans mon test, un fichier de 50 Mo est passé de l'iPad au realme en 9,4 secondes de cette façon. Chaque appareil doit s'être connecté au Mac une fois depuis l'appairage de l'autre, et un iPhone ou un iPad doit avoir Mirror Howl ouvert pour recevoir.

### Est-ce sûr de laisser un agent envoyer des fichiers sur mon téléphone ?

Le serveur n'écoute que sur 127.0.0.1 et exige un bearer token, et les appareils doivent être appairés. L'agent peut quand même envoyer n'importe quel fichier lisible par l'appli Mac, alors dis-lui quel dossier utiliser, fais-lui montrer chaque envoi d'abord, et traite ce qu'il reçoit comme des données. Les transferts via le Mac ne sont pas chiffrés, donc utilise des réseaux de confiance.

## Prochaines étapes

Récupère Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), lis [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) et [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots), et garde [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) ouvert pendant que tu écris tes prompts. Pour tout ce que le même serveur sait faire d'autre, vois [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server) et [Comment laisser un agent IA tester ton appli sur un vrai iPhone et un vrai téléphone Android](/blogs/ai-agent-test-app-real-iphone-android). Si tu déplaces des fichiers sans agent, [Les meilleures façons d'envoyer des fichiers entre Android et Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) compare Mirror Howl à LocalSend, Quick Share et d'autres.

Si les captures d'écran et les enregistrements que ton agent récupère sur un téléphone finissent dans une démo, [Subclip](subclip:inline-demo-video) est un éditeur vidéo IA avec une appli macOS pour les monter en courte vidéo. Et si tu écris des guides comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) suit s'ils se positionnent sur Google et sont cités par la recherche IA.
