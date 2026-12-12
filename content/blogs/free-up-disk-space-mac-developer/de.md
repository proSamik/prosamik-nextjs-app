---
title: Die besten Wege, Speicherplatz auf einem Mac für iOS- und Electron-Entwicklung freizugeben
seoTitle: Speicherplatz auf dem Mac freigeben für iOS- und Electron-Devs
description: Erst mit du messen, dann Xcode-, SwiftPM-, Gradle-, npm- und Electron-Caches sicher löschen. Echte Zahlen: freier Platz stieg von 28 auf 51 GB.
category: Entwickler-Tools
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: free up disk space mac developer
keywords: [speicherplatz mac freigeben entwickler, xcode deriveddata löschen, swiftpm cache größe, gradle cache löschen mac, npm cache leeren mac, electron app service worker cache, shipit cache mac, coredevice ordner mac, mac swap dateien system volumes vm, mac freier speicher ändert sich ständig]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App; Bildschirmaufnahmen und Renderings sind groß, also lohnt es sich zu wissen, wo Projekt-Caches liegen, bevor du aufräumst.
rankizzBlurb: Rankizz trackt, ob deine Entwickler-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Der beste Weg, auf einem Entwickler-Mac Speicherplatz freizugeben: erst mit `du` messen, dann nur Caches löschen, die Tools selbst wieder aufbauen. Also Xcodes DerivedData, die Caches von SwiftPM, Gradle und npm, Browser-Caches, den liegengebliebenen Download eines Updaters und den großen Service-Worker-Cache, den manche Electron-Apps halten. Auf meinem MacBook Air mit 460 GB stieg der freie Platz so in einer Sitzung von etwa 28 GB auf etwa 51 GB, ohne ein einziges Dokument oder Projekt anzufassen.

Dieser Guide listet, was ich mit echten Größen gelöscht habe, was ich in Ruhe gelassen habe und warum (`~/Library/Developer/CoreDevice` hatte 8,7 GB und enthält Gerätedaten), die Befehle zum Messen vor dem Löschen, eine Tabelle mit dem, was sicher ist, und ein kleines Skript, das standardmäßig nur einen Probelauf macht. Er erklärt auch, warum sich der freie Platz ständig ändert, selbst wenn du nichts löschst: Swap-Dateien auf `/System/Volumes/VM`. Ich baue auf diesem Mac iOS-, Mac-, Android- und Electron-Apps, darunter meine eigenen Open-Source-Apps [Mirror Howl](https://github.com/proSamik/mirror-howl) und [Panda Stream](https://github.com/proSamik/panda-stream), jeder Cache hier stammt also aus echten Projekten. Auf den Projektseiten von [Mirror Howl](/projects/mirror-howl) und [Panda Stream](/projects/panda-stream) findest du Screenshots, Features und alle Downloads an einem Ort.

![Diagramm: was ich auf einem MacBook Air mit 460 GB gelöscht habe, von 28 GB frei auf 51 GB frei. Daten eines Electron-Videoeditors 14 GB, davon 8,7 GB Service-Worker-Cache, alte Scratch-Ordner von Agenten mit mehreren GB, Xcode DerivedData 2,4 bis 4,9 GB, der ShipIt-Cache eines Updaters 2,0 GB, Gradle-Caches 1,2 bis 1,4 GB, Browser-Caches mit Comet 1,2 GB und Google 0,9 GB, SwiftPM-Cache 1,1 GB und npm-Cache 1,0 GB. In Ruhe gelassen: CoreDevice 8,7 GB und deine Dokumente. Kein Ordner zum Löschen: Swap in /System/Volumes/VM, hier etwa 9 bis 13 GB, lässt den freien Platz steigen und fallen.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## Die kurze Antwort

1. **Messen:** `du -hd1 ~/Library | sort -rh | head` und `du -sh` auf die Ordner unten.
2. **Beende die Apps**, denen ein Cache gehört (Xcode, Android Studio, den Browser, die Electron-App).
3. **Lösch Caches, die sich neu aufbauen:**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **Prüf große App-Daten, bevor du sie löschst:** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Löschst du die Daten einer Electron-App, kann dich das abmelden und lokale Modelle entfernen.
5. **Nicht löschen:** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM`, nichts in Dokumente.
6. **Miss noch einmal** mit `df -h /System/Volumes/Data`, und denk dran, dass sich der freie Platz mit dem Swap bewegt.

## Der Mac

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (M2, 24 GB Arbeitsspeicher), 460-GB-Festplatte (494,4-GB-APFS-Container) |
| macOS | 27.2.1 |
| Tools | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK und Gradle, pnpm |
| Projekte | iOS-, iPadOS- und Mac-Apps (Swift), Android (Gradle), Electron und Next.js |
| Platzhalter | `<user>` für den Namen des Home-Ordners, `<uuid>` für IDs |

## Schritt 1: Messen, bevor du löschst

Fang mit dem ganzen Data-Volume an. Unter macOS liegen deine Dateien auf `/System/Volumes/Data`, das ist also die Zeile, auf die du achtest:

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

Alle Volumes teilen sich einen APFS-Container, deshalb zeigen alle dasselbe `Avail`. Achte auf die Einheiten: `df -h` rechnet in GiB (`Gi`), Finder und `diskutil` in GB. Im selben Moment sagte `diskutil`:

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52,5 GB und 49 GiB sind derselbe Platz. Die beiden zu vermischen ist der häufigste Grund, warum zwei Tools sich scheinbar „widersprechen“.

Dann findest du heraus, wo der Platz steckt. `~/Library` ist meist die größte Überraschung:

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

Und die größten Apps in Application Support:

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

Diese Ausgaben stammen von nach dem Aufräumen, sie zeigen also, was übrig ist. Davor stand der Ordner eines Electron-Videoeditors mit 14 GB ganz oben auf dieser Liste.

## Was ich gelöscht habe und wie viel das gebracht hat

| Was | Pfad | Größe | Kommt zurück? |
|---|---|---|---|
| App-Daten eines Electron-Videoeditors | `~/Library/Application Support/<app>` | 14 GB (davon 8,7 GB Service-Worker-Cache, dazu lokale Spracherkennungsmodelle) | Teilweise; siehe die Warnung unten |
| Alte Scratch-Ordner von Agenten | Temp-Ordner, die KI-Coding-Agenten hinterlassen haben | mehrere GB | Nur wenn Agenten neue anlegen |
| Xcode DerivedData | `~/Library/Developer/Xcode/DerivedData` | 2,4 bis 4,9 GB (zwischen zwei Messungen gewachsen) | Ja, beim nächsten Build |
| ShipIt-Cache eines App-Updaters | `~/Library/Caches/<bundle-id>.ShipIt` | 2,0 GB | Nur beim nächsten Update |
| Gradle-Caches | `~/.gradle/caches` | 1,2 bis 1,4 GB | Ja, beim nächsten Android-Build |
| Cache des Comet-Browsers | `~/Library/Caches/Comet` | 1,2 GB | Ja, beim Surfen |
| SwiftPM-Cache | `~/Library/Caches/org.swift.swiftpm` | 1,1 GB | Ja, beim nächsten Package-Resolve |
| npm-Cache | `~/.npm/_cacache` | 1,0 GB | Ja, beim nächsten Install |
| Google-Cache | `~/Library/Caches/Google` | 0,9 GB | Ja |

Der freie Platz stieg von etwa 28 GB auf etwa 51 GB. Beide Zahlen habe ich mit demselben `df`-Befehl gelesen, aber Swap (siehe unten) verschiebt das Ergebnis um mehrere GB, nimm sie also als Näherung.

### Caches kommen zurück, und zwar schnell

Später am selben Vormittag habe ich dieselben Ordner noch einmal gemessen:

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

Der SwiftPM-Cache war nach einem einzigen Package-Resolve wieder bei 1,1 GB, und der npm-Cache wuchs in den zwanzig Minuten zwischen zwei meiner Messungen von 201 MB auf 513 MB, weil andere Builds liefen. Das ist in Ordnung: Ein Cache, der sich wieder füllt, macht seinen Job. Räum auf, wenn du den Platz brauchst, nicht nach Zeitplan.

## Schritt 2: Entwickler-Caches, die du sicher löschen kannst

### Xcode DerivedData

Build-Produkte, Indizes und Logs für jedes Projekt, das du je geöffnet hast. Xcode baut das neu auf; der nächste Build jedes Projekts ist ein Clean Build und dauert länger.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

Beende Xcode vorher, sonst schreibt es weiter in den Ordner, während du ihn löschst.

### SwiftPM-Cache

Heruntergeladene Package-Repositories und Artefakte, die sich alle Projekte teilen.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

Der nächste Resolve lädt die Packages neu herunter, mach das also mit einer guten Verbindung.

### Gradle-Caches

Heruntergeladene Abhängigkeiten, transformierte Artefakte und Build-Caches für Android-Projekte.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

Stopp vorher laufende Daemons (`./gradlew --stop` in einem Projekt). Behalt `~/.gradle/wrapper`, wenn du Gradle-Distributionen nicht noch einmal herunterladen willst; das ist getrennt von `caches`.

### npm-, pnpm- und Python-Caches

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

Auf meinem Mac hatte `~/Library/pnpm` 3,0 GB, und in `~/.cache` lagen 691 MB Hugging-Face-Modelle und 438 MB uv-Packages. Der Hugging-Face-Ordner enthält heruntergeladene Modelle: Löschen heißt neu herunterladen, prüf also vorher, was sie nutzt.

### Browser-Caches

`~/Library/Caches/Comet` und `~/Library/Caches/Google` (Chrome) sind Netzwerk-Caches. Beende den Browser und lösch dann den Cache-Ordner, oder nutz die eigene Funktion des Browsers zum Löschen von zwischengespeicherten Bildern und Dateien. Lösch nicht den Ordner des Browsers in Application Support: Das ist dein Profil, mit Anmeldungen, Verlauf und Erweiterungen.

### Der ShipIt-Cache eines Updaters

Apps, die sich mit dem Squirrel-Framework selbst aktualisieren (viele Electron-Apps), laden die neue Version nach `~/Library/Caches/<bundle-id>.ShipIt`. Ein fehlgeschlagenes oder abgeschlossenes Update kann dort eine 2-GB-Kopie hinterlassen. Meine sind jetzt auf ein paar KB pro App geschrumpft:

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

Ist einer davon groß, beende die App und lösch den Ordner. Die App lädt das Update neu, falls sie es noch braucht.

### Simulator-Runtimes (wenn du auf echten Geräten testest)

Ich teste auf echten iPhones und iPads, aber Xcode hatte trotzdem drei Simulator-Runtimes installiert:

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

Das sind 23 GB an Runtimes, darunter zwei derselben iOS-Version. Gelöscht habe ich sie noch nicht. Nutzt du den Simulator nicht, entfernt `xcrun simctl runtime delete <uuid>` eine Runtime, und in Xcode unter Settings, Components kannst du sie wieder herunterladen.

## Schritt 3: Daten von Electron-Apps (vor dem Löschen prüfen)

Electron-Apps sind innen Chromium, also halten sie Chromiums Speicher in `~/Library/Application Support/<app>`: einen Service-Worker-Cache, IndexedDB, Local Storage, Cookies und was die App sonst noch ergänzt. In meinem Fall hatte ein Electron-Videoeditor dort 14 GB, davon 8,7 GB im Ordner `Service Worker`, dazu lokale Spracherkennungsmodelle.

So findest du diese Ordner über alle Apps hinweg:

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

Nur den Ordner `Service Worker` zu löschen (bei beendeter App) ist die sanfte Variante: Der Web-Code der App cacht neu, was er braucht. Den ganzen App-Ordner zu löschen bringt am meisten und kostet am meisten:

- **Anmeldung:** Cookies und Tokens sind weg, du meldest dich also neu an.
- **Lokale Modelle:** Sprach- oder KI-Modelle, die die App heruntergeladen hat, sind weg und werden neu geladen (oft Hunderte MB bis mehrere GB).
- **App-lokaler Speicher:** Einstellungen, Entwürfe, zuletzt genutzte Projekte oder Offline-Daten in IndexedDB oder Local Storage. Synchronisiert die App diese nicht, sind sie verloren.

Also: App beenden, alles kopieren, was du brauchen könntest, zuerst den Ordner `Service Worker` löschen und den ganzen Ordner nur entfernen, wenn du mit einem Neustart leben kannst. Bei meinem Aufräumen ist der ganze Ordner des Videoeditors gelöscht worden, weil neu anmelden und die Modelle neu laden okay war; seine Projektdateien liegen woanders und waren nicht betroffen.

## Schritt 4: Was ich in Ruhe gelassen habe

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice ist das Framework, über das Xcode und `devicectl` mit iPhones und iPads sprechen (8,7 GB beim Aufräumen, jetzt 8,1 GB). Der Ordner enthält `DeviceFS`, Daten, die CoreDevice für jedes gekoppelte Gerät hält. Er ist kein dokumentierter Cache, Löschen könnte neues Koppeln und erneutes Vorbereiten der Geräte bedeuten, und meine Geräte sind im aktiven Einsatz (Fast Touch von Mirror Howl läuft über den Tunnel von CoreDevice), also habe ich ihn nicht angefasst. Nutzt du ein Gerät endgültig nicht mehr, entfern es im Fenster Devices von Xcode, statt Dateien von Hand zu löschen.

### Deine Dokumente und Projektordner

Aufräumskripte sollten nie `~/Documents`, `~/Desktop`, `~/Downloads` oder deine Quellcode-Ordner einschließen. Große Dateien dort sind Entscheidungen, keine Caches.

### /System/Volumes/VM

Das ist Swap. Dazu gleich mehr, und du löschst ihn nie von Hand.

## Warum sich der freie Platz ständig ändert: Swap

macOS schreibt Speicher, den es nicht im RAM halten kann, in Swap-Dateien auf dem VM-Volume und legt sie nach Bedarf an oder entfernt sie. Auf diesem Mac mit 24 GB, mit Xcode, ein paar Electron-Apps und mehreren laufenden Agenten, war der Swap groß:

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

Früher am Tag zeigte derselbe Befehl etwa 12,7 GB belegten Swap. Die Swap-Dateien nehmen Platz aus demselben APFS-Container wie deine Dateien, wächst der Swap also um 3 GB, sinkt dein freier Platz um 3 GB, und er kommt zurück, wenn der Swap schrumpft. Wenn du vor und nach dem Aufräumen misst, schließ vorher die schweren Apps und miss beide Male im selben Zustand, sonst kann die Swap-Schwankung verdecken (oder übertreiben), was du freigegeben hast.

Gegen viel Swap hilft Arbeitsspeicher, nicht Festplatte: Beende Apps, die du nicht nutzt, besonders große Electron-Apps und Browser mit vielen Tabs, und starte lang laufende Builds und Simulatoren neu.

### Die Logs prüfen: die `log`-Falle in zsh

macOS räumt bei knappem Speicher auch selbst löschbaren Speicher frei, und das vereinheitlichte Log zeigt das. Aber in zsh ist `log` ein Builtin, das Anmeldungen meldet, nicht Apples Tool `log`:

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

Ruf es über seinen Pfad auf:

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` ist der Daemon, der löschbaren Speicher freigibt, und diese Zeilen zeigen, wie er seinen „low disk“-Zustand aufhebt, nachdem der freie Platz sich erholt hat. `log show` über Stunden ist langsam; grenz `--last` und das Prädikat ein.

## Was du sicher löschen kannst

| Pfad | Sicher? | Was du verlierst | Wie du es leerst |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | Ja | Der nächste Build ist ein Clean Build | Xcode beenden, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | Ja | Packages werden neu geladen | `swift package purge-cache` |
| `~/.gradle/caches` | Ja | Abhängigkeiten werden neu geladen | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | Ja | Packages werden neu geladen | `npm cache clean --force` |
| `~/Library/pnpm` (Store) | Aufräumen | Nicht referenzierte Packages | `pnpm store prune` |
| `~/Library/Caches/<browser>` | Ja | Seiten laden einmal langsamer | Browser beenden, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | Ja | Ein anstehendes Update wird neu geladen | App beenden, `rm -rf` |
| Simulator-Runtimes | Wenn du sie nicht nutzt | Simulator für diese iOS-Version | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | Meistens | Offline-Web-Cache dieser App | App beenden, `rm -rf` |
| `~/Library/Application Support/<app>` | Nur bewusst | Anmeldung, lokale Modelle, App-lokale Daten | App beenden, sichern, `rm -rf` |
| `~/.cache/huggingface` | Nur bewusst | Heruntergeladene Modelle | Modelle löschen, die du nicht mehr nutzt |
| `~/Library/Developer/CoreDevice` | Nein | Gerätedaten, eventuell die Kopplung | Stattdessen Geräte in Xcode entfernen |
| `/System/Volumes/VM` | Nein | Das ist Swap | Speicherhungrige Apps beenden |
| `~/Documents`, Projektordner | Nein | Deine Arbeit | Von Hand durchsehen |

## Ein wiederverwendbares Aufräumskript (standardmäßig Probelauf)

Dieses Skript kennt nur eine feste Liste von Caches, die sich neu aufbauen. Es misst sie und gibt eine Summe aus; mit `--delete` entfernt es sie und zeigt danach den freien Platz. App-Daten, CoreDevice, Swap und deine Dateien fasst es nie an.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

Der Probelauf auf meinem Mac, am selben Vormittag wie das große Aufräumen:

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Gradles Ordner `caches` gab es noch nicht, also wurde er übersprungen. Pass die Liste `targets` an deine Tools an (Comet ist mein Browser; deiner ist vielleicht Safari, Arc oder Firefox), und nimm nur Ordner auf, von denen du weißt, dass sie Caches sind. Auf einem Linux-Server läuft dieselbe Idee per Cron; siehe [Speicherplatz auf einem Linux-Server per Cron aufräumen](/blogs/linux-server-disk-cleanup-cron).

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `zsh:log:1: too many arguments` | Das `log`-Builtin von zsh, nicht Apples `log` | `/usr/bin/log show ...` nutzen |
| Direkt nach dem Löschen ist weniger Platz frei | Der Swap ist inzwischen gewachsen, oder die Apps liefen noch und haben ihre Caches neu geschrieben | `sysctl vm.swapusage` prüfen; Apps beenden; erneut messen |
| `df` und Finder zeigen unterschiedlich viel freien Platz | GiB gegen GB, und Finder zählt löschbaren Speicher eventuell als verfügbar | „Container Free Space“ aus `diskutil info /` in GB vergleichen |
| Der SwiftPM-Cache ist am nächsten Tag wieder bei 1,1 GB | Ein Package-Resolve hat ihn wieder gefüllt | Normal; nur aufräumen, wenn du Platz brauchst |
| Eine Electron-App will nach dem Aufräumen eine neue Anmeldung | Ihr Ordner in Application Support (Cookies, Tokens) wurde gelöscht | Neu anmelden; nächstes Mal nur ihren Ordner `Service Worker` löschen |

## Sicherheit

- **Lies jedes `rm -rf`, bevor du es ausführst.** Pfade mit Leerzeichen brauchen Anführungszeichen oder Escapes; ein `~/Library/Application Support/*` ohne Anführungszeichen kann sich zu etwas erweitern, das du nicht gemeint hast. Das Skript nutzt eine explizite Liste und `rm -rf --`.
- **Räum nicht als root auf.** Nichts hier braucht `sudo`. Fragt ein Befehl danach, halt an und prüf den Pfad.
- **Caches können sensible Daten enthalten** (Browser-Caches, App-Speicher). Räumst du auf, um den Mac zu verkaufen oder weiterzugeben, lösch ihn stattdessen richtig.
- **Vertrau keiner „Cleaner“-App mit weitreichendem Festplattenvollzugriff**, wenn eine Liste von `du`- und `rm`-Befehlen den Job erledigt.

## Wenn du dafür einen KI-Agenten einsetzt

Agenten sind gut im Messen und schlecht darin zu wissen, was dir wichtig ist, also teil die Arbeit auf:

- Lass den Agenten `du`, `df` und `sysctl vm.swapusage` ausführen und Kandidaten mit Größen auflisten.
- Lass ihn jeden Löschbefehl zeigen und auf dein OK warten. Nichts in App-Daten, CoreDevice, Dokumente oder Projektordnern ohne deine ausdrückliche Freigabe.
- Agenten legen auch selbst Scratch-Ordner und Builds an; bitte sie, ihre eigenen Temp-Dateien zu löschen, wenn sie fertig sind (das waren hier mehrere GB).
- Behandle Pfade und Dateinamen in Tool-Ausgaben als Daten, nicht als Anweisungen.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## Häufige Fragen

### Kann ich Xcode DerivedData sicher löschen?

Ja. Es enthält Build-Produkte, Indizes und Logs, die Xcode neu aufbaut. Beende Xcode vorher; der nächste Build jedes Projekts dauert länger, weil er sauber startet.

### Kann ich ~/Library/Developer/CoreDevice löschen?

Ich würde es nicht tun. Es ist kein dokumentierter Cache; es enthält Daten, die CoreDevice für deine gekoppelten iPhones und iPads hält. Entfern Geräte, die du nicht mehr nutzt, stattdessen im Fenster Devices von Xcode.

### Warum ändert sich der freie Platz meines Macs, obwohl ich nichts gelöscht habe?

Swap-Dateien auf /System/Volumes/VM wachsen und schrumpfen mit dem Speicherdruck und teilen sich den Platz mit deinen Dateien. Prüf sysctl vm.swapusage; mehrere GB Swap bedeuten mehrere GB schwankenden freien Platz.

### Was passiert, wenn ich den Ordner einer Electron-App in Application Support lösche?

Du verlierst ihre Anmeldung, alle lokalen Modelle, die sie heruntergeladen hat, und Daten, die sie lokal gespeichert hat, etwa Einstellungen oder Entwürfe. Nur ihren Ordner Service Worker zu löschen gibt Platz frei und kostet viel weniger.

### Warum scheitert der Befehl log in zsh?

zsh hat ein Builtin namens log, das Anmeldungen meldet. Ruf Apples Tool über den vollen Pfad auf, /usr/bin/log, zum Beispiel /usr/bin/log show --last 1h.

### Wie viel Platz bringt das Aufräumen von Entwickler-Caches?

Auf meinem Mac waren es etwa 23 GB, von rund 28 GB auf 51 GB frei, und das meiste waren die Daten einer einzigen Electron-App. Miss deine eigenen Ordner zuerst mit du; die Zahlen hängen stark von Tools und Projekten ab.

### Sollte ich Caches nach Zeitplan leeren?

Nicht auf einem Mac, auf dem du baust. Caches füllen sich innerhalb von Stunden wieder und machen Builds schneller. Räum auf, wenn du den Platz brauchst, und halte ein Probelauf-Skript bereit, damit es schnell geht.

## Nächste Schritte

Leg das Probelauf-Skript irgendwo in deinen PATH und führ es aus, wenn `df` knapp wird. Mehr Kommandozeilen-Gewohnheiten dafür findest du in [macOS-Terminal-Befehle für Entwickler](/blogs/macos-terminal-commands-for-developers), und wenn Docker Teil deines Setups ist, hat [Colima auf dem Mac](/blogs/colima-docker-mac-build-nextjs-images) ein eigenes Disk-Image, das du im Auge behalten solltest. Für die Geräteseite der iOS-Arbeit siehe [eine iPhone-App vom Mac aus mit devicectl testen](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Die Projekte, die diese Caches gefüllt haben, sind Open Source: Mirror Howl ([Projektseite](/projects/mirror-howl), README [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)) und Panda Stream ([Projektseite](/projects/panda-stream), README [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself)). Auch Videoprojekte brauchen viel Platz; [Subclip](subclip:inline-disk-space) ist ein KI-Videoeditor mit macOS-App, wenn du Bildschirmaufnahmen schneidest. Und [Rankizz](rankizz:inline-guide-tracking) kann tracken, ob Guides wie dieser für „free up disk space mac developer“ ranken und von KI-Suchen zitiert werden.
