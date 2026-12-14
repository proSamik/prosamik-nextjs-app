---
title: So nutzt du einen UTM MCP Server für Windows-App-Tests
seoTitle: UTM MCP Server: Windows-Tests automatisieren
description: UTM als Testumgebung für einen Windows-MCP-Server mit Agent: Netzwerkmodus wählen, IP finden, per Snapshot zurücksetzen und UTM vom Mac aus steuern.
category: VM-Testautomatisierung
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: utm mcp server
keywords: [utm mcp server, windows testautomatisierung utm, utmctl, utm snapshots, utm shared network, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. Praktisch, wenn du von einem UTM-Testlauf lieber einen kurzen Clip hast als einen Haufen Screenshots.
rankizzBlurb: Rankizz zeigt dir, ob deine veröffentlichten Anleitungen ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP-Server.
---

In dieser Anleitung machst du aus einer UTM-Windows-VM eine reproduzierbare Testumgebung für einen Agenten: Du wählst den passenden Netzwerkmodus, findest die Gast-IP zuverlässig, setzt die VM vor jedem Lauf auf einen sauberen Stand zurück und steuerst UTM selbst von der Kommandozeile am Mac. Ich gehe davon aus, dass der Windows-MCP-Server in der VM schon läuft. Falls nicht, mach zuerst [die Installationsanleitung](/blogs/windows-mcp-server-for-mac-utm-vm). Hier geht es nur um UTM, nicht um den Server.

Den Windows-11-ARM-Gast, Shared Network und die MCP-Server-Teile habe ich selbst ausprobiert. Die Teile zu `utmctl` und AppleScript stammen aus der UTM-Doku, genau diese Befehle habe ich nicht ausgeführt. Wo es darauf ankommt, sage ich das dazu.

![Diagramm: Vor jedem Windows-Test läuft eine Schleife aus sechs Schritten. utmctl stoppt die VM, stellt den Snapshot clean-with-mcp wieder her und startet sie neu. Dann findest du die Gast-IP mit utmctl ip-address oder arp -a, fragst per curl Port 8000 ab, bis 400 kommt, und lässt den Agenten den Test-Prompt ausführen. Der Snapshot entsteht einmal: Windows angemeldet, MCP-Server läuft, App unberührt.](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## Die kurze Antwort

1. Nimm Shared Network, außer du hast einen Grund dagegen. Der Mac erreicht den Gast dann unter einer Adresse wie `192.168.x.x`.
2. Mach einen Snapshot der sauberen, eingeloggten VM, in der der Windows-MCP-Server schon läuft.
3. Stell vor jedem Testlauf den Snapshot wieder her, starte die VM, finde ihre IP und prüfe, dass `curl http://<ip>:8000/mcp` mit `400 Bad Request: Missing session ID` antwortet.
4. Richte den Agenten auf `http://<ip>:8000/mcp` und starte den Test-Prompt.
5. Nimm Windows 11 ARM auf Apple Silicon. Emuliertes x86-Windows ist deutlich langsamer.
6. Lass UTM mit deinem Mac-Login starten und Windows automatisch anmelden, dann ist die VM startklar, ohne dass du etwas tun musst.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Host | MacBook (macOS), Apple Silicon |
| Hypervisor | UTM, Shared Network |
| Gast | Windows 11 ARM64, Shared Network (eine `192.168.x.x`-Adresse) |
| MCP-Server | windows-mcp 0.8.9, Streamable HTTP auf Port 8000 |

## Den UTM-Netzwerkmodus wählen

Shared Network ist die richtige Standardwahl, weil Mac und Gast so einen direkten Weg zueinander haben. Die UTM-Doku beschreibt vier Modi:

| Modus | Was er macht | Wann du ihn nimmst |
|---|---|---|
| Shared Network | Der Host routet den Verkehr, Gast und Host erreichen sich ohne Einrichtung. UTM empfiehlt das für neue VMs. | Agent auf dem Mac, Server in der VM. Das habe ich benutzt. |
| Host Only | Wie Shared, aber der Gast kommt nicht ins Internet. | Du willst maximale Isolation und die App braucht kein Internet. |
| Bridged | Layer-2-Bridge auf ein gewähltes Interface, der Gast bekommt eine Adresse in deinem LAN. | Andere Rechner sollen die VM erreichen. Laut Doku braucht WLAN dafür Extraarbeit. |
| Emulated VLAN | Privates User-Space-Netz pro VM, der Verkehr scheint vom UTM-Prozess zu kommen. | Du brauchst keinen eingehenden Zugriff vom Mac. Hier passt das nicht. |

Bei einem MCP-Server ohne Authentifizierung halten Shared oder Host Only den Port aus deinem LAN heraus. Bridged stellt ihn ins LAN. Host Only hat einen Haken: Windows kann weder die App noch Updates laden, und laut Doku gibt es bei Host Only kein DHCP in einem separaten Host-Netz, du musst die IP also unter Umständen selbst setzen. Host Only habe ich nicht ausprobiert.

## Die Gast-IP finden, ohne das VM-Fenster zu öffnen

Die IP kann sich zwischen zwei Starts ändern, also such sie bei jedem Lauf neu. In Windows zeigt sie `ipconfig`. Vom Mac aus listet `utmctl ip-address` laut UTM-Doku die Adressen einer VM:

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

Ich habe diese Befehle nicht ausgeführt. Laut Doku braucht `exec` den Guest Agent, und laut Windows-Anleitung bringen die SPICE Guest Tools die Netzwerktreiber mit. Installier die Guest Tools also zuerst. Liefert `ip-address` bei dir nichts, nimm als Ausweg `arp -a` auf dem Mac und such nach einem Eintrag `192.168.x.x`, oder gib der VM eine feste Adresse.

Prüf dann, ob der Server läuft, bevor der Agent startet. Das ist ein Gate und keine Kür, denn ein Test, der den Server nicht erreicht, sagt dir nichts über die App:

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

Bei mir lieferte ein einfaches GET `400`. Ein `400` heißt hier: erreichbar. Alles andere oder ein Timeout heißt: stopp und erst die Testumgebung reparieren.

## Den Teststand mit Snapshots zurücksetzen

Mit einem Snapshot startet jeder Lauf vom selben Windows. Mach ihn einmal, wenn Windows eingeloggt ist, der MCP-Server läuft und deine App installiert, aber unberührt ist. UTM kann Snapshots über das Menü der VM anlegen. Laut Doku gibt es in `utmctl` außerdem den Befehl `snapshot` mit `create`, `list`, `restore`, `overwrite`, `rename`, `delete` und `scan`. Als Beispiele nennt die Doku diese, für eine VM namens "Ubuntu":

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

Setz deinen VM-Namen ein. Ich habe das unter Windows nicht ausgeführt, und die Snapshot-Unterbefehle hängen von deiner UTM-Version ab, also lauf zuerst `utmctl help snapshot`. Die Doku warnt, dass `delete` nicht nachfragt.

Eine Schleife pro Lauf sieht dann so aus:

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

Stellst du einen Snapshot wieder her, der bei laufender VM entstanden ist, kann auch der laufende Zustand zurückkommen, und der Server ist dann schon oben. Ob deine VM fortsetzt oder kalt bootet, hängt davon ab, wie du den Snapshot gemacht hast. Teste das einmal. Weil die geplante Aufgabe aus der Installationsanleitung beim Login startet, klappt ein Kaltstart nur, wenn Windows sich selbst anmeldet.

## UTM vom Host aus steuern

`utmctl` ist laut Doku ein Kommandozeilen-Wrapper um die AppleScript-Schnittstelle von UTM. In der Doku habe ich diese Befehle gelesen: `list`, `status`, `start` (mit `--disposable`, um Änderungen zu verwerfen), `suspend`, `stop`, `ip-address`, `exec` und `snapshot`. VMs identifizierst du über Name oder UUID. Die Doku sagt auch, dass sich nicht jede Funktion per Automatisierung ansprechen lässt.

`start --disposable` solltest du kennen. Es startet die VM, ohne Änderungen zu speichern, und ist damit ein weiterer Weg zu einem sauberen Stand. Mit Windows habe ich es nicht getestet.

## ARM64 oder x86 auf Apple Silicon

Nimm das ARM64-Image von Windows 11. Laut UTM-Windows-Anleitung ist arm64 für Apple Silicon und amd64 für Intel. x86-Emulation auf Apple Silicon geht, aber die Anleitung weist darauf hin, dass standardmäßig ein Kern gesetzt ist, weil mehrere emulierte Kerne auf einem echten Kern laufen und mehr davon seltsame Abstürze auslösen können. Alles in diesem Beitrag und die Server-Installation habe ich auf ARM64 gemacht.

Die Grenze ist deine App. Ein natives ARM64-Build läuft am besten. Windows 11 ARM kann viele x86-Apps über die eigene Emulation starten, aber welche genau, habe ich nicht getestet. Probier deine App also früh aus. Braucht sie einen reinen x86-Treiber, ist eine ARM-VM die falsche Umgebung.

## Die VM beim Login testbereit machen

Zwei Dinge müssen von allein starten: die VM und der Server darin.

- In Windows startet die geplante Aufgabe `windows-mcp-server` aus der Installationsanleitung den Server beim Login. Dafür muss Windows sich selbst anmelden. Die automatische Anmeldung habe ich nicht eingerichtet. Das ist eine Windows-Einstellung und speichert Zugangsdaten, nimm also ein Wegwerf-Konto.
- Am Mac nimmst du UTM in die Anmeldeobjekte auf und startest die VM mit `utmctl start "Windows 11"` aus einem Launch Agent oder einem Login-Skript. Das habe ich nicht gebaut. Mit den Befehlen oben ist es unkompliziert, aber teste es.

Nutz das nicht auf einem Laptop, den du viel herumträgst, denn die VM frisst den ganzen Tag Speicher.

## Fehlerbehebung

| Was du siehst | Ursache | Lösung |
|---|---|---|
| `curl` an die Gast-IP hängt nach dem Wiederherstellen | Gast bootet noch oder die Server-Aufgabe ist nicht gestartet | Mit der `until`-Schleife und einem Timeout pollen. |
| `curl` hängt und die VM läuft | Port 8000 blockiert | Die eingehende Firewall-Regel aus der Installationsanleitung anlegen. |
| Die Gast-IP ist heute eine andere | DHCP-Lease hat sich geändert | Bei jedem Lauf neu abfragen (`ipconfig`, `utmctl ip-address`). |
| `utmctl ip-address` oder `exec` liefert nichts | Guest Agent oder SPICE Tools fehlen | Die SPICE Guest Tools in Windows installieren. |
| `Microsoft Visual C++ 14.0 or greater is required` beim ersten Serverstart | Kein vorgebautes ARM64-Paket | `--python 3.12 --no-build-package cryptography` nutzen, siehe Installationsanleitung. |
| Andere Geräte im LAN erreichen Port 8000 | Bridged-Modus | Auf Shared oder Host Only wechseln. |

## Sicherheit

Shared Network sorgt dafür, dass der MCP-Port ohne Authentifizierung nur von deinem Mac und vom Gast erreichbar ist. Das ist der Hauptgrund dafür. Im Bridged-Modus ist der Port für dein ganzes LAN offen, und der mit `--allow-insecure-remote` gestartete Server hat keine Authentifizierung. Stell nach jedem Lauf, der etwas installiert oder geändert hat, immer einen Snapshot wieder her. Nimm einen Wegwerf-Windows-Benutzer und lass keine Secrets in der VM. Leite Port 8000 nie weiter. Stoppen kannst du ihn mit `Stop-ScheduledTask -TaskName "windows-mcp-server"` in Windows oder mit `utmctl stop` vom Mac.

## Mit einem Agenten testen

Führ das nach der Reset-Schleife aus, mit dem als `windows-vm` verbundenen Server:

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

Für einen Fehler, den du jemandem zeigen willst, schlägt ein kurzer Bildschirmmitschnitt zehn Screenshots. [Subclip](subclip:inline-test-recording) kann in seinem KI-Videoeditor MCP-Server anbinden, wodurch du den Mitschnitt schnell auf den fehlgeschlagenen Schritt zuschneidest.

## Häufige Fragen

### Hat UTM einen MCP-Server?

Nicht dass ich wüsste. In diesem Setup läuft der MCP-Server in Windows, und UTM ist der VM-Host, den du mit `utmctl` oder AppleScript steuerst. "UTM MCP Server" meint hier einen Windows-MCP-Server in einer UTM-VM.

### Welchen UTM-Netzwerkmodus nehme ich für MCP?

Shared Network. Mac und Gast erreichen sich ohne Einrichtung, und der Port bleibt aus deinem LAN draußen. Nimm Bridged nur, wenn andere Rechner die VM erreichen müssen.

### Kann ich die VM zwischen Testläufen zurücksetzen?

Ja, mit einem Snapshot. Mach einen, wenn die VM sauber ist und der Server läuft, und stell ihn vor jedem Lauf wieder her. Die UTM-Doku nennt `utmctl snapshot restore`, ich habe es unter Windows aber nicht ausgeführt.

### Ist Windows 11 ARM oder x86 auf Apple Silicon besser?

ARM64. Die Anleitung von UTM sagt selbst, dass arm64 für Apple Silicon gedacht ist, und x86-Emulation läuft standardmäßig mit einem einzigen Kern. Meine Installation und die Tests liefen auf ARM64.

### Kann UTM die VM automatisch starten?

Das habe ich nicht eingerichtet. Die Doku zeigt `utmctl start`, ein Login-Skript oder Launch Agent mit diesem Befehl ist also der naheliegende Weg. Außerdem braucht Windows die automatische Anmeldung, damit die Login-Aufgabe des Servers läuft.

## Über diese Reihe

Ich entwickle auf einem Mac, aber die Apps, die ich veröffentliche, müssen auch unter Windows und Linux laufen. Von Hand testen hieß: VM hochfahren, denselben Ablauf noch einmal durchklicken und hoffen, dass ich an jeden Schritt denke. Ein MCP-Server in einer UTM-VM gibt einem KI-Agenten auf dem Mac einen Bildschirm, eine Maus und eine Tastatur. Der Agent kann dann die App starten, einem Testskript folgen und berichten, was er gesehen hat. Diese Reihe zeigt, wie ich das aufgebaut habe, mit den genauen Befehlen und den Fehlern, auf die ich gestoßen bin.

Ich habe mit Windows angefangen, weil dort die Lücke in meinen eigenen Tests war, und es läuft von Anfang bis Ende: Eine Windows-11-VM auf meinem Mac startet den MCP-Server beim Login, und der Mac erreicht ihn über das lokale Netzwerk. Ein einziger Befehl war es nicht. Das Standard-Python wollte unter Windows ARM Pakete aus dem Quellcode bauen, danach scheiterte ein zweites Paket am fehlenden C++-Linker. Python 3.12 festzulegen hat es gelöst, nach etwa einer Stunde fehlgeschlagener Builds. Als sich OpenSSH Server nicht fertig installieren ließ, habe ich dem Befehl die Schuld gegeben; ich hätte zuerst prüfen sollen, ob Windows überhaupt Windows Update erreicht.

Zwei Lektionen haben diese Anleitungen geprägt. Erst wenn der Server als geplante Aufgabe beim Login startet, wird aus einer Demo etwas, auf das du dich verlassen kannst. Und ein Agent, der einen Desktop steuert, ist so mächtig, wie es klingt: Der Server hat keine Authentifizierung, also lass die VM im Shared Network, mach vor jedem Lauf einen Snapshot, nimm ein Wegwerf-Konto und leite den Port nie weiter. Die Anleitungen für Linux und macOS beruhen auf der offiziellen Dokumentation, und diese Setups habe ich noch nicht selbst betrieben.

Lies die Reihe in dieser Reihenfolge:

1. Windows: diese Anleitung, nach [der Installation des Windows-MCP-Servers](/blogs/windows-mcp-server-for-mac-utm-vm).
2. Linux: [Linux in UTM](/blogs/utm-mcp-server-linux-test-automation), zusammen mit [der Einrichtung des Linux-MCP-Servers](/blogs/linux-mcp-server-ubuntu-desktop-control).
3. macOS: [macOS in UTM](/blogs/utm-mcp-server-macos-test-automation), zusammen mit [der Einrichtung des macOS-MCP-Servers](/blogs/macos-mcp-server-computer-use).

## Nächste Schritte

Wenn du mehr als einen Hypervisor nutzt oder das in CI haben willst, lies [Virtual Machine MCP Server für Windows-Testautomatisierung einrichten](/blogs/virtual-machine-mcp-server-windows-test-automation). Die Linux- und macOS-Varianten dieser Testumgebung sind [Linux in UTM](/blogs/utm-mcp-server-linux-test-automation) und [macOS in UTM](/blogs/utm-mcp-server-macos-test-automation). Die Windows-Installation steht im [Hauptartikel](/blogs/windows-mcp-server-for-mac-utm-vm).
