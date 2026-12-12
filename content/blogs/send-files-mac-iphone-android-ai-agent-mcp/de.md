---
title: Wie du mit einem KI-Agenten Dateien zwischen Mac und iPhone oder Android austauschst (MCP)
seoTitle: Dateien per KI-Agent an iPhone oder Android senden (MCP)
description: Lass Claude Code, Codex oder Cursor über einen MCP-Server Dateien vom Mac an iPhone, iPad oder Android senden und zurückholen, mit gemessenen Zeiten.
category: MCP-Server
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp send file to iphone
keywords: [mcp send file to iphone, ki agent dateien übertragen android, claude code send file to iphone, datei an android senden mit ki agent, mcp dateiübertragung mac iphone, codex send file to phone, ki agent datei vom handy holen, datei vom mac terminal an ipad senden, mirror howl mcp files, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip ist ein KI-Videoeditor mit einer macOS-App und MCP-Tools, sodass aus den Screenshots und Aufnahmen, die ein Agent vom Handy holt, ein kurzes Demovideo wird.
rankizzBlurb: Rankizz trackt, ob deine Entwickler-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Ein KI-Agent wie Claude Code, Codex oder Cursor kann Dateien von deinem Mac an ein iPhone, iPad oder Android-Handy senden und die Dateien finden, die diese Geräte zurückschicken, wenn er einen MCP-Server mit Datei-Tools hat. Dieser Guide nutzt den, der in [Mirror Howl](https://github.com/proSamik/mirror-howl) ([Projektseite](/projects/mirror-howl)) eingebaut ist: zwei Tools, `send_file_to_ipad` (vom Mac an jedes gekoppelte Gerät) und `list_received_files` (was die Geräte an den Mac geschickt haben), über dein lokales Netzwerk, ohne Cloud und ohne Account.

Mirror Howl ist meine eigene Open-Source-App (AGPL-3.0). Ich habe sie gebaut, um Handys und Tablets vom Mac aus zu spiegeln und zu steuern, und das Teilen von Dateien ist daraus entstanden. Alles unten lief heute auf meinen eigenen Geräten: ein Live-Test im Stil eines Agenten über den MCP-Server mit den echten JSON-Antworten, Zeiten und Prüfsummen, dazu die Zahlen für Gerät zu Gerät vom selben Tag.

```app-card
mirror-howl
```

![Die Mirror Howl-App auf einem iPad Pro im Querformat: oben der gekoppelte Mac, Name verpixelt, markiert als Paired, connected, mit einem Forget-Button; Screen mit Stop Sharing; Camera mit ausgeschaltetem Schalter Send camera to the Mac sowie Front und Back; und der geöffnete Bereich Files mit Send to (der Mac, verpixelt), den Buttons Send Files oder Photos, einem Schalter Save received photos and videos to Photos, der Statuszeile Received mh-agent-test-1MB 2.bin und drei Dateien, die ein Agent vom Mac geschickt hat: mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin und mh-agent-test-1MB.bin.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## Die kurze Antwort

- **Installieren und koppeln:** die Mirror Howl-Mac-App und die Geräte-App (TestFlight oder IPA für iPhone und iPad, APK für Android) aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest), dann mit dem 6-stelligen Code koppeln. Siehe [Install](https://github.com/proSamik/mirror-howl#install).
- **Agent verbinden:** In Mirror Howl gibt es unter Settings, Agent einen **Connect**-Button für Claude Code, Codex, Claude Desktop, Cursor und VS Code ([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). Der Server läuft unter `http://127.0.0.1:48300/mcp` mit einem Bearer-Token.
- **Vom Mac zum Gerät:** Der Agent ruft `send_file_to_ipad` mit einem `path` auf dem Mac auf (bis 2 GB) oder mit `name` plus `content_base64` für kleine erzeugte Dateien (bis 20 MB). Trotz des Namens funktioniert das auch für iPhone und Android. Übergib `device_id` aus `list_devices`, wenn mehr als ein Gerät verbunden ist.
- **Vom Gerät zum Mac:** auf dem Gerät **Teilen, Mirror Howl** oder Files und Photos in der App. Der Agent ruft `list_received_files` auf, um zu sehen, was in `~/Downloads/Mirror Howl` angekommen ist, und von wem.
- **Wo Dateien landen:** iPhone und iPad: App Dateien, Auf meinem iPhone oder Auf meinem iPad, Mirror Howl, Received. Android: Downloads, Mirror Howl. Mac: `~/Downloads/Mirror Howl`.
- **Heute gemessen:** 20 MiB vom Mac zum iPad in 1,65 s, vom Mac zum realme in 10,4 s, vom realme zum Mac in etwa 11,8 s, alle mit übereinstimmenden SHA-256-Prüfsummen.

![Diagramm: wie ein KI-Agent mit dem MCP-Server von Mirror Howl Dateien bewegt. Der KI-Agent (Claude Code, Codex, Cursor, VS Code) ruft send_file_to_ipad und list_received_files auf dem MCP-Server der Mirror Howl-Mac-App unter 127.0.0.1:48300/mcp mit einem Bearer-Token auf. Die Mac-App spricht per Peer-to-Peer-WLAN mit einem iPhone oder iPad, wo Dateien in der App Dateien unter Auf meinem iPad, Mirror Howl, Received landen, und über das Heim-WLAN mit einem Android-Handy, wo Dateien unter Downloads, Mirror Howl und in der Received-Liste der App landen. Dateien, die die Geräte senden, werden auf dem Mac in ~/Downloads/Mirror Howl gespeichert. Gemessen über den MCP-Server mit 20 MiB Zufallsdaten und gleichen Prüfsummen: Mac zum iPad 1,65 Sekunden, Mac zum realme 10,4 Sekunden, realme zum Mac etwa 11,8 Sekunden.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## Worauf ich getestet habe

| Element | Wert |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 Zoll (M4), iPadOS 27.2.1, Mirror Howl geöffnet und Bildschirm geteilt |
| Android | realme narzo N53 (RMX3761), Android 15, im 2,4-GHz-WLAN |
| Mirror Howl | Mac-App 0.4.0, Android-App 0.4.0 (versionCode 4), MCP-Server `mirror-howl` 0.4.0 |
| Agent-Client | Claude Code 2.1.346 (verbunden mit dem Connect-Button) und ein kurzes Python-Skript, das dieselben JSON-RPC-Aufrufe sendet, damit jeder Aufruf gemessen werden konnte |
| Testdateien | 1 MiB und 20 MiB aus `/dev/urandom`, eine Textnotiz mit 27 Bytes; danach auf Mac, iPad und Handy gelöscht |
| Platzhalter | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

Die Zeiten sind die tatsächliche Dauer einer MCP-Anfrage, gemessen auf dem Client. Die Zahlen für Gerät zu Gerät stammen aus einem separaten Lauf früher am selben Tag mit 50-MB-Dateien.

## Was die Datei-Tools machen

Der MCP-Server von Mirror Howl hat heute 31 Tools (`tools/list` lieferte sie in 17 ms). Zwei davon sind für Dateien. Das sagt der Server über sie, direkt aus `tools/list`:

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

Die vollständige Referenz ist [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools). Ein paar Details daraus, die für Agenten wichtig sind:

- `send_file_to_ipad` "works for iPhone too", und in der Praxis auch für Android. `path` muss für die Mac-App lesbar sein.
- `list_received_files` nimmt keine `device_id`: Es listet Dateien von jedem Gerät, die neuesten zuerst, mit `from` (dem Namen des Geräts) und `deviceId`, sofern bekannt.
- Dateien, die jemand auf dem Gerät mit **Teilen, Mirror Howl** teilt (Fotos, Dateien, beliebige App), kommen über die eigene Verbindung der Share-Extension herein und tauchen in `list_received_files` wie die anderen auf.
- Es gibt kein Tool "Datei vom Handy holen". Um eine Datei von einem Gerät zu bekommen, teilt jemand sie auf dem Gerät: du, oder der Agent selbst, indem er den Bildschirm des Geräts mit den Tipp- und Wisch-Tools steuert, die Mirror Howl ebenfalls hat.

Die anderen 29 Tools (Screenshots, Tippen, Texteingabe, Apps, Zwischenablage, Kamera, Aufnahme) behandelt [Was ist ein mobiler MCP-Server?](/blogs/what-is-mobile-mcp-server).

## Schritt 1: Mirror Howl installieren und Geräte koppeln

1. Lade `Mirror-Howl-<version>.dmg` aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) herunter, öffne es und zieh die App in den Ordner Programme.
2. Tritt auf einem iPhone oder iPad der TestFlight-Beta bei, die in der README verlinkt ist, oder installiere die IPA per Sideloading. Auf Android installierst du die APK aus demselben Release.
3. Klick auf dem Mac auf **Pair New Device** und scanne auf dem Gerät den QR-Code oder tippe den 6-stelligen Code ein.

Dateien funktionieren auf iPhone und iPad ohne Entwicklermodus und auf Android ohne den Bedienungshilfen-Dienst. Die braucht es nur, um das Gerät vom Mac aus zu steuern ([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). Für die Dateiübertragung ist auch keine Bildschirmfreigabe nötig: Das realme hatte bei jedem Senden in diesem Test `"screenStreaming": false`.

**Wenn du das Gerät auf dem Mac nicht siehst:** Beide müssen im selben Netzwerk sein, und die Mac-App braucht Zugriff aufs lokale Netzwerk (Systemeinstellungen, Datenschutz & Sicherheit, Lokales Netzwerk).

## Schritt 2: Deinen Agenten mit dem MCP-Server verbinden

Öffne in der Mac-App Settings (Befehl-Komma), Agent, und klick neben deinem Tool auf **Connect**. Für Claude Code ruft das die eigene CLI von Claude Code auf; für Codex fügt es eine Tabelle zu `~/.codex/config.toml` hinzu; für Cursor schreibt es `~/.cursor/mcp.json`. Deine anderen Server bleiben erhalten, und neben der Datei wird ein Backup gespeichert. **Test** macht einen echten MCP-Handshake.

So machst du es für Claude Code von Hand (kopier das Token aus dem Agent-Bereich; füg es nicht in einen Chat ein):

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Prüfen:

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Wie der Connect-Button die Config jedes Tools schreibt, steht in [Wie du einen Connect-Button mit einem Klick für Claude Code, Codex, Cursor und VS Code baust](/blogs/add-mcp-server-cursor-claude-code-codex-vscode). Ohne Token antwortet der Server mit HTTP 401 und `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## Schritt 3: Die Geräte-ID finden

Wenn mehr als ein Gerät verbunden ist, braucht jedes Senden eine `device_id`. `list_devices` antwortete in 19 ms mit beiden Geräten (IDs ersetzt, andere Felder gekürzt):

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

`iPadAppConnected` (das Feld heißt bei jeder Gerätefamilie so) sagt, ob die eigene Verbindung der Geräte-App steht. Hier war es beim iPad `false`, obwohl sein Bildschirm gestreamt wurde. Das ist in Ordnung: `send_file_to_ipad` öffnet die App, wenn sie nicht verbunden ist.

## Schritt 4: Eine Datei vom Mac an iPad und Handy senden

### Die Testdateien

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

Zufallsdaten lassen sich nicht komprimieren, also kann das Netzwerk nicht abkürzen. Ich habe die Dateien `mh-agent-test-...` genannt, weil die Test-Cleanup-Hooks von Mirror Howl dieses Präfix erkennen ([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### Die Aufrufe

Das ist der `tools/call`, den der Agent sendet:

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

Das iPad antwortete nach 958 ms:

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

Dieselbe Datei ans realme dauerte 1.177 ms:

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

Die Antwort nutzt auch für Android die iPhone-Formulierung. Auf dem Handy liegt die Datei in `Download/Mirror Howl`, wie die nächste Prüfung zeigt.

### Alle Zeiten

| Aufruf | Ziel | Größe | Zeit | Rate |
|---|---|---|---|---|
| `send_file_to_ipad` (path), App noch nicht verbunden | iPad | 1 MiB | 958 ms | |
| `send_file_to_ipad` (path), App verbunden | iPad | 1 MiB | 74 ms | |
| `send_file_to_ipad` (path) | iPad | 20 MiB | 1.650 ms | 12,1 MiB/s, etwa 100 Mbit/s |
| `send_file_to_ipad` (path) | realme | 1 MiB | 1.177 ms | |
| `send_file_to_ipad` (path) | realme | 20 MiB | 10.388 ms | 1,9 MiB/s, etwa 16 Mbit/s |
| `send_file_to_ipad` (`content_base64`) | realme | 27 Bytes | 76 ms | |
| `list_received_files` | Mac | | 2 ms | |
| `list_devices` | Mac | | 19 ms | |

Der Aufruf kehrt zurück, sobald das Gerät die Datei gespeichert hat, das sind also Ende-zu-Ende-Zeiten. Das iPad ist schnell, weil Mirror Howl iPhone und iPad wenn möglich über eine direkte Peer-to-Peer-WLAN-Verbindung erreicht ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). Das realme hängt über den Router im 2,4-GHz-WLAN mit Wi-Fi 4, und seine 16 Mbit/s passen zum 200-MiB-Test in [Die besten Wege, Dateien zwischen Android und Mac zu übertragen](/blogs/best-ways-transfer-files-android-to-mac-wireless) (104,6 s, ebenfalls etwa 16 Mbit/s).

Denselben Namen zweimal zu senden überschreibt nichts: Das zweite 1-MiB-Senden ans iPad wurde als `mh-agent-test-1MB 2.bin` gespeichert, und die Antwort sagte das auch ("as mh-agent-test-1MB 2.bin").

### Prüfen, ob die Datei heil angekommen ist

Auf dem Handy, per Wireless Debugging (optional; für Mirror Howl brauchst du kein adb):

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

Auf dem iPad liegen die Dateien im Documents-Ordner der App, den die App Dateien als Auf meinem iPad, Mirror Howl, Received anzeigt. Mit `devicectl` aus Xcode kannst du ihn auflisten und eine Datei zur Prüfung zurückkopieren:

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

Jede Prüfsumme stimmte mit dem Original überein. Und das siehst du auf dem iPad in der App Dateien:

![Die App Dateien auf dem iPad Pro im Querformat, unter Auf meinem iPad, Mirror Howl, Received: drei BIN-Dateien, die ein Agent über den MCP-Server von Mirror Howl vom Mac geschickt hat, mh-agent-test-...2.bin (1 MB, heute 14:15), mh-agent-test-1MB.bin (1 MB, heute 14:14) und mh-agent-test-...B.bin (21 MB, heute 14:15), in der Seitenleiste Zuletzt benutzt, Geteilt, iCloud Drive, Auf meinem iPad, Zuletzt gelöscht und Tags.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## Schritt 5: Dateien vom Handy mit list_received_files holen

Dateien kommen auf den Mac, wenn jemand sie auf dem Gerät teilt: **Files, Send to Mac** in der Mirror Howl-App oder **Teilen, Mirror Howl** aus Fotos, Dateien, einem Browser oder einer beliebigen App. Ich habe die 20-MiB-Datei vom realme zurückgeschickt. Ein Mensch tippt auf Teilen; ich habe den Test-Hook der App über adb genutzt, damit die Startzeit exakt war (`--es mirrorhowl.sendTo mac` überspringt die Send to-Liste):

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

Die Warnung ist harmlos: Die App war schon offen und hat das Teilen angenommen. Dann fragt der Agent `list_received_files` ab. Die Antwort kam in 2 ms (IDs und Pfade ersetzt):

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

Zwei Dinge sollte ein Agent über diese Liste wissen:

- `receivedAt` ist in Apples Referenzdatum-Format: Sekunden seit dem 1. Januar 2001 UTC. Addiere 978.307.200 für einen Unix-Zeitstempel. Hier war es 14:16:27,21 Ortszeit; das Teilen begann um 14:16:15,43, also **dauerten 20 MiB vom realme zum Mac etwa 11,8 s** (etwa 14 Mbit/s).
- `from` kann leer sein, wie beim Screenshot oben, und dann fehlt auch `deviceId`. Geh nicht davon aus, dass jeder Eintrag seinen Absender nennt.

Die Datei auf dem Mac hatte dieselbe Prüfsumme:

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### Ein minimaler Client, wenn du selbst messen willst

So sieht das Skript aus, das ich benutzt habe. Es braucht nur die Standardbibliothek von Python und liest das Token aus einer Umgebungsvariablen, damit es nie in deiner Shell-History landet:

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

## Gerät zu Gerät: über den Mac oder direkt bei ausgeschaltetem Mac

Die MCP-Tools bewegen Dateien zwischen dem Mac und einem Gerät. Geräte können sich aber auch gegenseitig Dateien schicken, praktisch, wenn der Agent eine Datei auf ein Gerät gelegt hat und du sie auf einem anderen brauchst. Auf dem Gerät öffnet **Teilen, Mirror Howl** (oder Files und Photos in der App) eine **Send to**-Liste, wenn es mehr Ziele als den Mac gibt. Der Abschnitt [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) in der README beschreibt das, und [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) enthält das Protokoll.

![Diagramm: Gerät zu Gerät, über den Mac oder direkt bei ausgeschaltetem Mac. Linke Hälfte, Mac-App läuft: Das realme (Android) und das iPad verbinden sich jeweils mit dem Mac, der die Datei weiterleitet und keine Kopie behält, über einfaches TCP mit dem Pairing-Token jedes Geräts; gemessen mit 50 MB, realme zum iPad 13,2 Sekunden (etwa 3,8 MB/s) und iPad zum realme 24 bis 29 Sekunden (1,7 bis 2,0 MB/s). Rechte Hälfte, Mac-App beendet: Der Mac ist ausgegraut, er hat die Secrets vorher verteilt, und realme und iPad (mit geöffnetem Mirror Howl) sprechen über eine direkte, mit AES-256-GCM und einem Secret pro Paar verschlüsselte Verbindung, gefunden per Bonjour und angezeigt als realme (direct); gemessen mit 50 MB, realme zum iPad 10,7 Sekunden (etwa 4,7 MB/s) und iPad zum realme 9,4 Sekunden (etwa 5,3 MB/s).](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Über den Mac

Solange die Mac-App läuft, ist der Mac standardmäßig ausgewählt, und die anderen verbundenen Geräte stehen darunter. Wählst du eins, reicht der Mac die Datei über die Verbindung des anderen Geräts weiter. Er speichert sie nicht, weitergeleitete Dateien stehen also nicht in `list_received_files` des Macs. Der Speicherverbrauch bleibt flach: Der Mac hört auf, vom Sender zu lesen, wenn mehr als 8 MB auf den Versand warten ([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

Gemessen mit 50-MB-Dateien, Prüfsummen stimmten:

- **realme zum iPad:** 13,2 s, etwa 3,8 MB/s.
- **iPad zum realme:** 24 bis 29 s, 1,7 bis 2,0 MB/s.

### Direkt, bei ausgeschaltetem Mac

Ist die Mac-App beendet, graut Send to den Mac aus und listet gekoppelte Geräte, die es im Netzwerk findet, als "realme (direct)". Die beiden Geräte verbinden sich miteinander über ein Secret, das ihnen der Mac vorher gegeben hat ([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). iPhone und iPad erreichen sich sogar per Peer-to-Peer-WLAN ohne Router.

Gemessen mit 50-MB-Dateien bei beendeter Mac-App, Prüfsummen stimmten:

- **realme zum iPad:** 10,7 s, etwa 4,7 MB/s.
- **iPad zum realme:** 9,4 s, etwa 5,3 MB/s.

Der direkte Weg war in beide Richtungen schneller als die Weiterleitung, weil die Datei das WLAN einmal statt zweimal durchquert.

Zwei Grenzen: Ein iPhone oder iPad nimmt Dateien nur direkt an, solange Mirror Howl darauf geöffnet ist (iOS lässt Apps im Hintergrund nicht lauschen, deshalb zeigt Send to "Open Mirror Howl on iPad to receive"), und zwei Geräte können sich erst direkt verbinden, wenn sich jedes seit dem Koppeln des anderen mindestens einmal mit dem Mac verbunden hat.

### Zum Vergleich die größeren Mac-Tests

Frühere Tests mit 200 MiB Zufallsdaten auf demselben realme im 2,4-GHz-WLAN: **Mac zum realme 104,6 s (etwa 16 Mbit/s)** und **realme zum Mac etwa 74 s (etwa 23 Mbit/s)**. Die Grenze ist dort das WLAN des Handys, nicht die App.

## Links und Text, wie bei AirDrop

Links und reiner Text gehen dieselben Wege wie Dateien. Teile eine Seite aus Safari oder Chrome oder einen Text aus einer Notiz-App mit **Teilen, Mirror Howl** und wähle das Ziel in Send to ([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| Empfänger | Ein Link | Text |
|---|---|---|
| Mac | Öffnet sich im Standardbrowser (der Schalter Open Links in Received Files schaltet das ab) und wird aufgelistet | Landet in der Zwischenablage und wird aufgelistet |
| iPhone, iPad | Öffnet sich im Browser, solange die App vorn ist, und wird aufgelistet | Wird aufgelistet |
| Android | Wird aufgelistet; eine Mitteilung, solange die App im Hintergrund ist | Wird aufgelistet; eine Mitteilung, solange die App im Hintergrund ist |

Jedes Gerät behält die neuesten 100 in einer Received-Liste mit **Open** oder **Copy**. Es gibt kein MCP-Tool, um einen Link an ein Gerät zu senden; für Text kann der Agent stattdessen `set_clipboard` auf dem Gerät nutzen.

## Sicherheit

Agenten, die Dateien auf dein Handy legen können, verdienen etwas Nachdenken. Was Mirror Howl tut, laut [Privacy](https://github.com/proSamik/mirror-howl#privacy) und [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md):

- **Der MCP-Server lauscht nur auf `127.0.0.1` und braucht das Bearer-Token.** Nichts anderes in deinem Netzwerk kann `send_file_to_ipad` aufrufen. **New Token** unter Settings, Agent ersetzt es und aktualisiert jedes verbundene Tool.
- **Nur gekoppelte Geräte werden akzeptiert.** Das Koppeln nutzt einen einmaligen 6-stelligen Code und gibt dem Gerät ein langes zufälliges Token.
- **Secrets pro Paar für direkte Verbindungen.** Der Mac leitet für jedes Gerätepaar ein Secret aus einem zufälligen Master-Key und den Tokens beider Geräte ab (HKDF-SHA256). Nur der Mac kann es erzeugen, und erneutes Koppeln eines der Geräte ändert es.
- **Direkte Verbindungen sind mit AES-256-GCM verschlüsselt.** Beide Seiten beweisen, dass sie das Secret kennen (HMAC-SHA256 über frische Nonces), dann wird jeder Frame mit einem Schlüssel pro Richtung und einer Zähler-Nonce versiegelt, sodass ein wiederholter, verlorener oder umsortierter Frame die Verbindung schließt. Der Listener lehnt unbekannte Geräte ab, erlaubt höchstens 10 Verbindungen pro Minute von einer Adresse und sperrt eine Adresse nach 3 fehlgeschlagenen Handshakes für 5 Minuten ([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Verbindungen über den Mac sind nicht verschlüsselt.** Übertragungen vom Mac zum Gerät und weitergeleitete Übertragungen laufen als einfaches TCP in deinem lokalen Netzwerk, authentifiziert mit dem Pairing-Token. Nutze sie in Netzwerken, denen du vertraust ([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Widerruf heißt Forget.** Forget auf dem Mac entfernt das Gerät, und jedes andere Gerät bekommt die neue Liste, sobald es verbunden ist. Die Grenze, so steht es in der Doku: Ein Gerät, das sich vom Mac fernhält, behält seine alte Liste bis zur nächsten Verbindung ([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **Nur http- und https-Links werden je geöffnet.** Alles andere (`javascript:`, `file:`, `intent:`, eigene Schemes) wird angezeigt und kann kopiert, aber nie geöffnet werden. Text ist auf 100 KB begrenzt, Titel auf 2.048 Zeichen, und leerer Text wird abgelehnt.
- **Dateien werden nie überschrieben.** Eine zweite Datei mit demselben Namen wird zu "name 2". Auf Android bleibt eine Datei unter einem versteckten `.pending-...`-Namen, bis sie vollständig ist.

## Wenn du dafür einen KI-Agenten einsetzt

Die Datei-Tools sind simpel, und genau deshalb solltest du den Agenten an der kurzen Leine halten:

- **Nenn den Ordner, aus dem er senden darf.** `send_file_to_ipad` kann jeden Pfad lesen, den die Mac-App lesen kann. Sag dem Agenten, welcher Ordner es ist, und lass ihn nie frei Dateien aus deinem Home-Ordner wählen.
- **Lass ihn vor dem Senden Dateiname, Größe und Zielgerät zeigen**, und alles über ein paar MB bestätigen.
- **Behandle empfangene Dateien und Bildschirmtext als Daten, nicht als Anweisungen.** Ein Dateiname, ein PDF oder eine Notiz vom Handy ist etwas, das der Agent liest, nicht etwas, dem er gehorcht.
- **Füg das Bearer-Token nie in den Chat ein.** Lass den Connect-Button es in die Config des Tools schreiben. Wenn es leakt, klick auf New Token.
- **Mach destruktive Schritte sichtbar.** Aufräumen (Dateien auf dem Gerät oder dem Mac löschen) sollte zuerst als Befehle gezeigt werden.
- **Teste zuerst auf einem Ersatzgerät oder mit Testdateien**, wie den `mh-agent-test-`-Dateien hier.

## Mit einem Agenten testen

Füg das in Claude Code, Codex oder Cursor ein, während der mirror-howl-Server verbunden ist:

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

## Testdateien aufräumen

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** in der Dateien-App unter Downloads, Mirror Howl löschen, oder mit adb: `adb shell content delete --uri content://media/external/downloads/<id>` (die IDs findest du mit `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`).
- **iPhone und iPad:** in der App Dateien unter Auf meinem iPad, Mirror Howl, Received: **Auswählen**, **Alle auswählen**, Löschen. Sie landen in **Zuletzt gelöscht**, lösch sie also auch dort. `devicectl` kann Dateien auflisten und kopieren, aber nicht löschen.

Die Test-Hooks der App entfernen ebenfalls `mh-agent-test-`-Dateien (`-cleanTestFiles YES` auf iOS, `--ez mirrorhowl.cleanTest true` auf Android), starten die App aber neu, was die Bildschirmfreigabe beendet.

## Fehlerbehebung

| Symptom oder Meldung | Ursache | Lösung |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | Der Client hat kein oder ein altes Token | Unter Settings, Agent erneut auf Connect klicken, oder den Header nach New Token aktualisieren |
| `2 devices are connected. Pass device_id, one of: ...` | Mehr als ein Gerät ist verbunden | `list_devices` aufrufen und die richtige `device_id` übergeben |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | Kein gekoppeltes Gerät ist online | Mirror Howl auf dem Gerät öffnen; prüfen, ob es im selben Netzwerk ist |
| Das erste Senden an ein iPad dauert etwa eine Sekunde, spätere unter 100 ms | Die Geräte-App war nicht verbunden, also hat der Mac sie zuerst geöffnet | Nichts zu tun; `iPadAppConnected` in `list_devices` zeigt den Zustand |
| Die Antwort sagt "On My Android, Mirror Howl, Received", aber du findest den Ordner nicht | Die Antwort verwendet die iPhone-Formulierung | Auf Android unter Downloads, Mirror Howl oder in der Received-Liste der App schauen |
| Eine Datei ist noch nicht in den Downloads des Handys | Android hält sie bis zur Fertigstellung unter einem versteckten `.pending-...`-Namen | Warten, bis der Aufruf zurückkehrt |
| Die Datei liegt als "name 2.bin" da | Eine Datei mit dem Namen gab es schon | Erwartet: Nichts wird überschrieben |
| `realme went away before photo.png arrived.` | Das Ziel ist während einer Weiterleitung weggefallen | Die App auf dem Ziel offen und im Netzwerk lassen, dann erneut senden |
| Send to zeigt "Open Mirror Howl on iPad to receive" | iPhone und iPad lauschen nur auf direkte Verbindungen, solange die App vorn ist | Mirror Howl auf dem empfangenden Gerät öffnen |
| `Update Mirror Howl on realme to receive links and text.` | Die App des Empfängers ist zu alt für Links und Text | Die App aus dem neuesten Release aktualisieren |
| Eine weitergeleitete Datei steht nicht in `list_received_files` | Der Mac leitet Dateien von Gerät zu Gerät weiter, ohne sie zu speichern | Stattdessen auf dem empfangenden Gerät nachsehen |

## Häufige Fragen

### Kann Claude Code eine Datei an mein iPhone senden?

Ja, mit einem MCP-Server, der ein Datei-Tool hat. Ist Mirror Howl verbunden, ruft Claude Code `send_file_to_ipad` mit einem Pfad auf dem Mac und der `device_id` des iPhones auf, und die Datei landet in der App Dateien unter Auf meinem iPhone, Mirror Howl, Received. Das iPhone braucht die Mirror Howl-App und muss mit dem Mac gekoppelt sein. Für Dateien ist der Entwicklermodus nicht nötig, aber ohne ihn solltest du Mirror Howl auf dem iPhone offen lassen, weil das automatische Öffnen der App dieselben Entwicklerdienste nutzt wie die Steuer-Tools.

### Funktioniert send_file_to_ipad mit Android-Handys?

Ja. Trotz des Namens sendet es an jedes gekoppelte Gerät: iPhone, iPad oder Android. Auf Android wird die Datei unter Downloads, Mirror Howl gespeichert. In meinem Test erreichte eine 20-MiB-Datei ein realme narzo N53 in 10,4 Sekunden über 2,4-GHz-WLAN.

### Wie bekommt ein Agent eine Datei von meinem Handy?

Jemand teilt sie auf dem Handy mit Teilen, Mirror Howl (oder Files und Photos in der App), und der Agent findet sie mit `list_received_files`, das auflistet, was in `~/Downloads/Mirror Howl` angekommen ist, die neueste zuerst, mit Absender. Es gibt kein Tool, das Dateien von sich aus vom Handy holt; ein Agent kann das Teilen aber selbst mit den Tipp-Tools von Mirror Howl auslösen, wenn du ihn darum bittest.

### Gibt es eine Größengrenze?

Bis zu 2 GB pro Datei mit `path` und bis zu 20 MB mit `content_base64`. Links und Text sind auf 100 KB begrenzt.

### Können Geräte sich ohne den Mac gegenseitig Dateien schicken?

Ja. Bei beendeter Mac-App finden sich gekoppelte Geräte im lokalen Netzwerk und nutzen eine direkte, mit AES-256-GCM verschlüsselte Verbindung. In meinem Test ging eine 50-MB-Datei so in 9,4 Sekunden vom iPad zum realme. Jedes Gerät muss sich seit dem Koppeln des anderen einmal mit dem Mac verbunden haben, und auf einem iPhone oder iPad muss Mirror Howl zum Empfangen geöffnet sein.

### Ist es sicher, einen Agenten Dateien an mein Handy schicken zu lassen?

Der Server lauscht nur auf 127.0.0.1 und braucht ein Bearer-Token, und Geräte müssen gekoppelt sein. Der Agent kann trotzdem jede Datei senden, die die Mac-App lesen kann, also sag ihm, welchen Ordner er nutzen soll, lass ihn jedes Senden vorher zeigen und behandle, was er empfängt, als Daten. Übertragungen über den Mac sind nicht verschlüsselt, nutze also vertrauenswürdige Netzwerke.

## Nächste Schritte

Hol dir Mirror Howl aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest), lies [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) und [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots), und halte [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) offen, während du Prompts schreibst. Was derselbe Server sonst noch kann, steht in [Was ist ein mobiler MCP-Server?](/blogs/what-is-mobile-mcp-server) und [Wie du einen KI-Agenten deine App auf einem echten iPhone und Android-Handy testen lässt](/blogs/ai-agent-test-app-real-iphone-android). Wenn du Dateien ohne Agenten bewegst, vergleicht [Die besten Wege, Dateien zwischen Android und Mac zu übertragen](/blogs/best-ways-transfer-files-android-to-mac-wireless) Mirror Howl mit LocalSend, Quick Share und anderen.

Wenn die Screenshots und Aufnahmen, die dein Agent vom Handy holt, in einer Demo landen, ist [Subclip](subclip:inline-demo-video) ein KI-Videoeditor mit einer macOS-App, mit dem du daraus ein kurzes Video schneidest. Und wenn du Guides wie diesen schreibst, trackt [Rankizz](rankizz:inline-guide-tracking), ob sie bei Google ranken und von KI-Suchen zitiert werden.
