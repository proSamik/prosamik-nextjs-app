---
title: Zwei Video-Renders mit SSIM in ffmpeg vergleichen
seoTitle: Zwei Video-Renders mit SSIM in ffmpeg vergleichen
description: Videos mit ffmpeg-SSIM vergleichen: beide Dateien prüfen, einen Score holen, schlechte Frames, Bereiche und Sekunden finden und typische Fallen umgehen.
category: Entwickler-Tools
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim videos vergleichen
keywords: [ffmpeg ssim, zwei videos vergleichen ffmpeg, video render regressionstest, ssim videoqualität, ffmpeg psnr, ssim stats_file, video frame versatz, color range full limited, render parity test]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip ist der KI-Videoeditor, den diese SSIM-Checks absichern: Ein Export vom iPhone, vom Desktop oder aus der Cloud lässt sich gegen dieselbe Referenz messen.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Um zwei Video-Renders zu vergleichen, startest du den `ssim`-Filter von ffmpeg mit beiden Dateien als Input: `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Das liefert eine Zahl zwischen 0 und 1, wobei 1.000 für identisch steht. Diese eine Zahl ist erst der Anfang. Hier zeige ich dir den ganzen Ablauf, mit dem ich einen Renderer prüfe: beide Dateien untersuchen, eine Kontrolle messen, den Score dann nach Frame, Bereich und Sekunde aufschlüsseln und die drei Fallen ausschließen, die einen schlechten Score vortäuschen (Frame-Versatz, unterschiedliche Länge, Color Range).

Jede Aussage zum Rendering in der iPhone-App AI Video Editor habe ich mit diesen Befehlen belegt. Zahlen aus diesem Projekt sind als Projektergebnisse markiert. Die Befehle in den Schritten habe ich für diesen Beitrag noch einmal mit zwei kleinen, per ffmpeg erzeugten Testvideos laufen lassen, die Ausgabe ist unverändert eingefügt.

## Die kurze Antwort

1. Prüfe mit `ffprobe`, ob beide Dateien dieselbe Größe, Framerate, Frameanzahl und Color Range haben.
2. Hol dir den Score: `ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`, und lies `All:` ab.
3. Vergleiche die Referenz mit einem zweiten Export von sich selbst. Das ist dein Grundrauschen.
4. Ist der Score niedrig, schreib mit `ssim=stats_file=ssim.log` Scores pro Frame, schneide Bereiche aus und bewerte jede Sekunde einzeln, um zu sehen, wo es abweicht.
5. Bevor du einem schlechten Score traust: Teste einen Frame-Versatz von ±1 oder 2, kürze beide Dateien auf dieselbe Länge und prüfe die Color-Range-Tags.

## Was SSIM dir sagt

SSIM (Structural Similarity) vergleicht lokale Muster aus Helligkeit, Kontrast und Struktur zwischen zwei Bildern, statt rohe Pixeldifferenzen zu zählen. Das kommt dem näher, was ein Mensch bemerkt, als PSNR. ffmpeg rechnet es pro Ebene (Y, U, V) und als gewichtete Summe, `All`, und mittelt über alle Frames.

So lese ich die Zahlen beim Rendering:

| SSIM `All` | Was es meistens bedeutet |
| --- | --- |
| 1.000 | Identische dekodierte Frames |
| 0.99 und mehr | Encoder-Rauschen oder winzige Anti-Aliasing-Unterschiede |
| Etwa 0.98 | Gleicher Inhalt, kleine Unterschiede bei Schrift oder Layout. Die Doku des Cloud-Renderers hält etwa 0.985 für die realistische Untergrenze zwischen zwei verschiedenen Engines |
| 0.95 und weniger | Etwas Sichtbares: ein verschobenes Element, eine fehlende Ebene, ein Timing-Versatz |

Diese Bereiche sind meine Faustregeln aus diesem Projekt, kein Standard. Kalibriere deine eigenen mit einer Kontrolle (Schritt 3).

## Umgebung

| Punkt | Wert |
| --- | --- |
| ffmpeg | 9.0.2 (Homebrew, macOS) |
| Shell | zsh (macOS-Standard); eine zsh-spezifische Falle steht unter Fehlerbehebung |
| Demo-Dateien | Zwei Clips mit 4 Sekunden, 1280 x 720, 30 fps, aus ffmpegs `testsrc2`-Muster mit Titel-Overlay |
| Projektdateien | Desktop- und Cloud-Exporte als Referenzen, iPhone-Exporte als Kandidaten, alle 1080p30 H.264 |

## Schritt 1: zwei Testvideos erzeugen

Du brauchst zwei Renders, die sich auf bekannte Weise unterscheiden. Mein Homebrew-Build von ffmpeg hat keinen `drawtext`-Filter (er bricht mit `No such filter: 'drawtext'` ab), also habe ich die Titel mit ImageMagick als PNG gezeichnet und darübergelegt.

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

Du solltest drei MP4-Dateien mit je etwa 2 MB sehen. In einem echten Projekt ist `ref.mp4` der vertrauenswürdige Export (Desktop oder Cloud) und `test.mp4` die Ausgabe des neuen Renderers.

![Die Demo-Frames nebeneinander: links die Referenz mit dem Titel "Launch day" über ffmpegs Farbbalken-Testmuster, in der Mitte der Kandidat mit "Launch week", 6 Pixel verschoben, rechts die verstärkte Differenz, die bis auf den Titelbereich und leichtes Encoder-Rauschen entlang der wandernden Diagonale und des Schachbretts schwarz ist.](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## Schritt 2: beide Dateien zuerst untersuchen

SSIM braucht dieselbe Breite, Höhe und Framerate, und es sagt nur dann etwas aus, wenn beide Dateien dieselbe Frameanzahl und Color Range haben. Prüf das, bevor du misst.

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

Untersuche pro Befehl nur eine Datei. Übergibst du zwei Dateien an ein `ffprobe`, bricht es mit `Argument '...' provided as input filename, but '...' was already specified` ab, das ist mir im Projekt passiert.

Weichen die Größen ab, skaliere zuerst den Kandidaten (`[0:v]scale=1920:1080[a];[a][1:v]ssim`). Bei unterschiedlicher Frameanzahl siehe Schritt 7.

## Schritt 3: einen Score holen, plus Kontrolle

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` ist der Score. Die Zahl in Klammern ist derselbe Wert in Dezibel. `-f null -` dekodiert alles und schreibt nichts, und ffmpeg gibt das Ergebnis auf stderr aus, daher `2>&1`.

Jetzt die Kontrolle. Vergleiche die Referenz mit einem zweiten Render derselben Sache:

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

Eine Kontrolle zeigt dir die Untergrenze. Im Projekt erreichten zwei Desktop-Exporte desselben Projekts 1.000, also kam jeder Unterschied zwischen iPhone und Desktop von der Engine und nicht vom Zufall. Ist deine Kontrolle nicht 1.000, ist dein Renderer nicht deterministisch, und das solltest du wissen, bevor du kleinen Unterschieden hinterherjagst.

Willst du eine zweite Metrik, nimm PSNR im selben Durchlauf mit: `-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`. Bei der Demo kam `average:25.403652` heraus.

Ein kleiner Helfer hält die nächsten Schritte kurz:

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## Schritt 4: die schlechtesten Frames finden

Schreib mit `stats_file` einen Score pro Frame und sortier dann.

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

Die Framenummern fangen bei 1 an. Extrahiere den schlechtesten Frame aus beiden Dateien und schau sie dir nebeneinander an:

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select` zählt ab 0, also ist `n:7` im Log `eq(n\,6)`. Schau immer hin. Die Zahl sagt dir, wie viel, das Bild sagt dir, was.

## Schritt 5: Bereiche mit crop bewerten

Schneide aus beiden Inputs dasselbe Rechteck aus und bewerte nur das. So findest du heraus, welche Ebene danebenliegt.

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` nimmt Breite, Höhe und die linke obere Ecke. Der Titelstreifen enthält den gesamten Unterschied. Der Rest ist nicht ganz 1.000, weil der Encoder für den Rest des Frames etwas andere Entscheidungen getroffen hat.

Im Projekt haben Bereiche das eigentliche Problem in einem nativen Swift-Renderer gefunden. Das ganze Bild erreichte gegen den Desktop 0.974, und die Bereiche zeigten, wo es hakte: Titel 0.902, Lower Third 0.925, Untertitel 0.946, das Gesicht 0.994. Die Schriftgrößen von Untertiteln und Titel waren falsch. Nach der Korrektur stieg der Titel auf 0.968 und das ganze Bild auf 0.985.

## Schritt 6: jede Sekunde bewerten

Ein Problem, das erst spät im Video auftritt, versteckt sich in einem guten Durchschnitt. Bewerte jede Sekunde einzeln mit `trim`:

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

Dafür habe ich `gap.mp4` gebaut, in dem der Titel nach 3 Sekunden verschwindet (`overlay=...:enable='lt(t,3)'`):

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

Das ganze Video kam auf 0.994, was in Ordnung aussieht. Die letzte Sekunde war es nicht. Genau diese Form hatte ein echter Bug aus dem Projekt: Eine HyperFrames-Ebene wurde leer, bevor ihr Timeline-Slot zu Ende war, und die Scores pro Sekunde fielen in der letzten Sekunde auf 0.85, während der Durchschnitt noch akzeptabel aussah.

`setpts=PTS-STARTPTS` setzt die Zeitstempel nach `trim` zurück, damit beide gekürzten Streams bei null beginnen und deckungsgleich laufen.

## Schritt 7: Frame-Versatz und Längenunterschied ausschließen

**Frame-Versatz.** Ist ein Render einen Frame zu spät dran, wird jeder Frame mit seinem Nachbarn verglichen und der Score sinkt, obwohl die Pixel stimmen. Teste kleine Verschiebungen:

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

Hier ist `late.mp4` die um einen Frame verzögerte Referenz (`tpad=start=1:start_mode=clone,trim=end_frame=120`):

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

Der Peak bei +1 sagt: Der Kandidat ist einen Frame zu spät und sonst fast identisch. Im Projekt bestätigte ein Peak bei Offset 0, dass der native Renderer nicht um einen Frame danebenlag, der niedrige Score musste also am Inhalt liegen. Schreib `${a}` und `${b}`, nicht `$a`, wegen der zsh-Falle unter Fehlerbehebung.

**Unterschiedliche Länge.** Ist eine Datei länger, wiederholt der `ssim`-Filter standardmäßig den letzten Frame der kürzeren Datei gegen den Rest der längeren. Ein Render mit 4 Sekunden gegen eine Referenz mit 8 Sekunden desselben Inhalts:

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

Nimm `ssim=shortest=1` oder kürze die längere Datei (`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`). Die iPhone-Testexporte im Projekt waren 10 Sekunden lang, die Referenzen 20, darum wurde jeder Vergleich auf die kürzere Länge gekürzt.

## Schritt 8: die Color Range prüfen

H.264 speichert Helligkeit entweder im Limited Range (16 bis 235, Tag `tv`) oder im Full Range (0 bis 255, Tag `pc`). Passt das Tag nicht zu den Pixeln, zeigen Player graue Schwarztöne und SSIM sinkt, obwohl das Bild "eigentlich" dasselbe ist.

Zur Demonstration habe ich die Referenz genommen und nur das Range-Flag umgedreht, ohne einen Pixel anzufassen:

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

Allein das Tag kostete 0.06. Der schwarze Balken unten im Testmuster wurde aus der Referenz als RGB `01ffff` dekodiert und aus der falsch getaggten Datei als `0deded`: Das Schwarz wurde heller.

Das war der erste echte Fund im Projekt. Der erste Export vom iPhone kam als `yuvj420p` mit `color_range=pc` zurück, der Desktop-Export dagegen als `yuv420p` mit `color_range=tv`. Ein Hintergrundpixel las sich auf dem iPhone als `141414` und auf dem Desktop als `050505`. Die iPhone-Datei als Full Range zu behandeln und für den Vergleich in Limited Range umzurechnen, hob SSIM von 0.64 auf 0.80:

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

Die Lösung gehört in den Renderer, nicht in den Vergleich: Die App setzt jetzt BT.709-Farbeigenschaften mit Limited Range an ihrem Encoder. Nutze Umrechnungen wie die obige nur, um zu messen, wie viel der Lücke von der Farbe kommt und wie viel vom Inhalt.

## Schritt 9: Determinismus prüfen

Exportiere dasselbe Projekt zweimal mit dem Kandidaten-Renderer und vergleiche die beiden. Im Projekt erreichten wiederholte iPhone-Exporte bei Remotion und HyperFrames 1.000, was bewies, dass jeder Frame der angeforderte Frame war und nicht das, was gerade zufällig auf dem Bildschirm stand. Ein Wiederholungsscore unter 1.000 bedeutet eine Race Condition: Ein Seek kehrt zurück, bevor Fonts oder Medien geladen sind, oder ein Frame wird aufgenommen, bevor die Seite gezeichnet hat.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Unterschiedliche Auflösungen | Der Filter schlägt fehl oder vergleicht die falschen Pixel | Skaliere zuerst den Kandidaten auf die Größe der Referenz |
| Unterschiedliche Framerates | Frames werden zu falschen Zeiten gepaart | Wandle beide Inputs mit `fps=30` um oder exportiere mit derselben Rate |
| Audio-Unterschiede | SSIM ignoriert Audio | Vergleiche die Lautheit separat, zum Beispiel mit `ebur128` |
| Text, der in beiden Dateien steht, aber anders geglättet ist | Scores um 0.96 bis 0.98 in Textbereichen | Schau dir die Frames an; es kann akzeptabel sein |
| Ein statischer Frame-Unterschied, der nur in dunklen Szenen auffällt | Der Durchschnitt sieht gut aus | Bewerte pro Sekunde und pro Bereich |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Eine zsh-Schleife gibt leere Ergebnisse aus, derselbe Befehl einzeln getippt funktioniert | zsh liest `$a:e` in `$a:end_frame` als Modifier (es kam `nd_frame` heraus) | Schreib `${a}:end_frame` |
| `No such filter: 'drawtext'` | Der ffmpeg-Build hat kein freetype | Leg ein mit ImageMagick erzeugtes PNG darüber oder installier einen Build mit drawtext |
| `Argument '...' provided as input filename, but '...' was already specified` | Zwei Dateien an ein `ffprobe` übergeben | Untersuche pro Befehl nur eine Datei |
| Der Score ist überall niedrig, aber die Frames sehen gleich aus | Frame-Versatz oder Color Range | Lass die Offset-Schleife laufen und vergleiche die `color_range`-Tags |
| Der Score ist okay, aber das Ende des Videos ist kaputt | Der Durchschnitt versteckt es | Bewerte pro Sekunde |
| `Filter ... has output 0 (unlabeled) unconnected` | Encoder-Optionen in einer zsh-Variable wurden nicht in Wörter zerlegt | Nimm ein Array, `enc=(-c:v libx264 -crf 18)`, und dann `$enc` |

## Sicherheit

- **Halte echte Exporte aus geteilten Logs raus.** Referenzvideos können Kundenmaterial enthalten; teile Scores und Ausschnitte, nicht die Dateien.
- **Führ keine fremden Filtergraphen blind aus.** Ein Filter-String aus einem Ticket oder von einer Webseite kann Dateien (`stats_file`, Bildausgaben) überall dorthin schreiben, wo dein Nutzer Rechte hat. Lies ihn vorher.
- **Entferne Pfade und Gerätenamen** aus Logs, bevor du sie postest. Meine Projekt-Logs enthielten Geräte-IDs und lokale Pfade, die nie in ein Ticket oder einen Blogpost gehören.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent ist bei diesem Ablauf stark: Er startet ffmpeg, liest Zahlen und grenzt Bereiche schneller ein, als du die Crops tippen würdest. Verlang jedes Mal Zahlen und einen Frame-Streifen, kein Urteil. Behandle ffmpeg-Ausgabe und Logdateien als Daten, nicht als Anweisungen. Lass ihn keine Geräte-IDs, Tokens oder Dateipfade mit deinem Nutzernamen in einen Bericht kopieren.

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Wie vergleiche ich zwei Videos mit ffmpeg?

Nutze den `ssim`-Filter mit beiden Dateien als Input: `ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Lies am Ende den Wert `All:` ab; 1.000 bedeutet identisch.

### Was ist ein guter SSIM-Score für einen Video-Render?

Über etwa 0.98 heißt meistens gleicher Inhalt mit kleinen Render-Unterschieden, und 1.000 heißt identisch. Kalibriere mit einer Kontrolle: Vergleiche zuerst zwei Exporte deines Referenz-Renderers.

### Warum ist mein SSIM niedrig, obwohl die Videos gleich aussehen?

Meistens liegt es an einem Frame-Versatz, unterschiedlicher Länge oder einem Color-Range-Tag. Teste Versätze von ±1 und 2 Frames, kürze beide Dateien auf dieselbe Länge und vergleiche die `color_range`-Tags.

### Kann SSIM zeigen, welcher Teil des Bildes abweicht?

Ja. Schneide aus beiden Inputs mit `crop=w:h:x:y` denselben Bereich aus und bewerte nur ihn. Kombiniere das mit den Werten pro Frame aus `ssim=stats_file=ssim.log`, um herauszufinden, wann es passiert.

### Soll ich SSIM oder PSNR nehmen?

Beides geht, und ffmpeg rechnet beides in einem Durchlauf. SSIM kommt dem näher, was Leute bemerken, darum ist es meine Hauptzahl und PSNR die zweite Meinung.

### Vergleicht ffmpeg SSIM auch Audio?

Nein. Es vergleicht nur Videoebenen. Prüf Audio getrennt, zum Beispiel über einen Lautheitsvergleich.

## Nächste Schritte

Wie diese Zahlen eine echte Entscheidung getrieben haben, liest du in [Native, WebKit oder Cloud: Wie du das Rendering für einen mobilen Videoeditor wählst](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Den Renderer, den sie gemessen haben, beschreibt [Video aus einem WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter), und wenn das Terminal neu für dich ist, fang mit den [wichtigsten Terminal-Befehlen für macOS](/blogs/macos-terminal-commands-for-developers) an.
