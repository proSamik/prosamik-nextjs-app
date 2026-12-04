---
title: Große Videoprojekte synchronisieren ohne erneuten Upload (Deduplizierung per Content-Hash)
seoTitle: Videoprojekte synchronisieren ohne erneuten Upload
description: Speichere jede Mediendatei einmal per SHA-256, frag vor dem Push, was dem Server fehlt, nutze beim Pull lokale Kopien und rendere nur geänderte Frames neu.
category: Entwickler-Tools
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: content hash deduplizierung sync
keywords: [content addressed storage, sha256 datei deduplizierung, große dateien synchronisieren ohne erneut hochzuladen, videoprojekt synchronisieren, hash cache mtime größe, nur fehlende dateien hochladen, download per sha256 prüfen, render cache invalidierung, frame range fingerprint, git ähnlicher sync für medien]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclips Desktop-Editor mit KI synchronisiert und rendert Projekte in der Cloud genau so: Nach einer kleinen Änderung geht nur eine kleine Projektdatei hoch, nicht jedes Video noch einmal.
rankizzBlurb: Rankizz zeigt dir, ob Entwickler-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Um große Videoprojekte ohne erneuten Upload zu synchronisieren, teilst du jedes Projekt in eine kleine Projektdatei und die großen Mediendateien auf. Jede Mediendatei speicherst du pro Account genau einmal unter ihrem SHA-256-Hash. Vor einem Push schickst du die Liste der Hashes, und der Server antwortet, welche ihm fehlen. Nur die lädst du hoch. Beim Pull überspringst du Dateien, die du schon hast, kopierst Dateien, die unter anderem Namen lokal liegen, und prüfst jeden Download gegen seinen Hash.

Der Guide richtet sich an Entwickler, die eine Desktop- oder Mobile-App bauen, deren Projekte auf Gigabytes an Medien verweisen: Video-Editoren, Design-Tools, Game-Editoren, Audio-Workstations. Er stammt aus einem echten Projekt: Projekt-Sync und Cloud-Rendering in meinem Desktop-Videoeditor Subclip. Das Projektformat unten ist generisch, und die Snippets sind bewusst vereinfacht.

![Diagramm: Ein Projektordner mit project.json und zwei Clips geht in „Hash media“, das einen Cache mit Pfad, Größe und Änderungszeit als Schlüssel nutzt. Der Hasher schickt eine Liste von SHA-256-Hashes an den Sync-Server, der antwortet, welche fehlen, zum Beispiel clip-b. Außerdem erzeugt der Hasher ein schlankes Paket mit der Projektdatei, den kleinen Dateien und einem Blob-Manifest. Der Push lädt nur die fehlenden Blobs in einen Blob-Store hoch, der pro Account eine Kopie unter blobs/<sha256> hält.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## Die kurze Antwort

1. Kleine Dateien (die Projekt-JSON, Schriften, Thumbnails) bleiben im Projektpaket. Jede Datei über einem Schwellwert (ich nehme 1 MB) kommt raus und wird über ihren SHA-256 adressiert.
2. Cache die Hashes nach Pfad, Dateigröße und Änderungszeit, damit ein 2-GB-Video einmal gelesen wird und nicht bei jedem Sync.
3. Beim Push schickst du das Manifest mit den Hashes, der Server antwortet mit den fehlenden, und du lädst nur die hoch, große Dateien in fortsetzbaren Teilen.
4. Beim Pull überspringst du Blobs, die schon im Projekt liegen, kopierst Blobs, die lokal unter anderem Pfad liegen, lädst den Rest herunter und prüfst dabei Größe und Hash.
5. Zähl Blobs auf dem Server per Referenz, damit der Speicher jede Datei nur einmal zählt und sie erst gelöscht wird, wenn nichts mehr auf sie zeigt.

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## Woran ich das getestet habe

| Punkt | Wert |
|---|---|
| Client | Electron-Desktop-App (Node `crypto` und Streams im Main-Prozess) |
| Server | Eine Web-App-API plus Object Storage (bei mir Cloudflare R2) |
| Projektaufbau | Ein Projektordner mit JSON-Timeline, kleinen Assets und großen Mediendateien |
| Größtes Testprojekt | 1:44:00 lang, 1,89 GB Medien, darunter ein Video mit 1,26 GB |
| Hash | SHA-256 über die ganze Datei |
| Platzhalter hier | `api.example.com`, `my-bucket`, `<token>` |

## Schritt 1: Das Projekt in Paket und Blobs aufteilen

Ein Projekt enthält zwei Arten von Daten. Timeline, Einstellungen und kleine Assets ändern sich bei fast jeder Bearbeitung und sind winzig. Die Quellvideos sind riesig und ändern sich fast nie. Behandle sie unterschiedlich.

- **Paket:** die Projekt-JSON plus alle Dateien unter dem Schwellwert, wie gewohnt als ZIP oder TAR.
- **Blobs:** jede Datei ab dem Schwellwert, aufgelistet in einem Manifest mit Pfad im Projekt, Hash und Größe. Die Bytes der Blobs stecken nicht im Paket.

Ein Schwellwert um 1 MB hält Schriften und Thumbnails im Paket (ein Request statt Dutzender) und holt jede echte Mediendatei raus. Alte App-Versionen, die das Manifest nicht verstehen, sollten eine klare Meldung bekommen, etwa „Dieses Projekt braucht eine neuere Version der App“, statt eines kaputten Imports. Projekte ohne große Dateien können im alten Format bleiben, damit sie überall aufgehen.

## Schritt 2: Einmal hashen und merken

1,89 GB von der Platte zu hashen dauert viele Sekunden. Machst du das bei jedem Sync, fühlt sich der Sync langsam an, auch wenn sich nichts geändert hat. Cache das Ergebnis nach Pfad und vertrau ihm nur, solange Größe und Änderungszeit der Datei gleich geblieben sind.

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

Mit warmem Cache war mein 1,89-GB-Testprojekt in 1,5 Sekunden gehasht. Halte den Cache begrenzt (ich behalte die 20.000 zuletzt genutzten Einträge) und schreib ihn über eine Temp-Datei plus Rename, damit ein Absturz nie einen kaputten Cache hinterlässt.

## Schritt 3: Nur pushen, was dem Server fehlt

Der Push besteht aus zwei Aufrufen. Zuerst schickt der Client das Manifest. Der Server vergleicht die Hashes mit dem, was dieser Account schon gespeichert hat, und antwortet mit den fehlenden (und, wenn du direkt Object Storage nutzt, mit Presigned-Upload-URLs nur für diese). Danach lädt der Client diese Blobs und das schlanke Paket hoch.

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

Auf dem Server halten zwei Regeln alles korrekt:

- **Basisrevision prüfen.** Lehne einen Commit ab, dessen Basisrevision nicht die neueste ist, wie bei einem abgelehnten `git push`. Der Client holt dann zuerst die neuere Version oder speichert seine Änderungen als separate Kopie.
- **Blobs bestätigen, bevor du committest.** Prüf, dass jeder Hash aus dem Manifest jetzt im Storage liegt, bevor du die Revision akzeptierst. So kann ein fehlgeschlagener Upload nie ein Projekt erzeugen, das ins Leere zeigt.

Der Effekt ist groß. In meinen Cloud-Render-Tests dauerte der erste Upload des 1,89-GB-Projekts 5:49. Zwei spätere Exporte desselben Projekts luden 0 Byte hoch und brauchten für den Upload-Schritt 12 bis 17 Sekunden, weil jeder Hash schon gespeichert war. Eine Änderung an Timeline oder Text schickt nur die kleine Projektdatei erneut. Tauschst du einen Clip aus, geht nur dieser Clip hoch.

## Schritt 4: Pull mit Wiederverwendung und Prüfung

Beim Pull steckt der größte Gewinn für Mitarbeitende und zweite Rechner. Nimm für jeden Blob im Manifest den günstigsten Weg.

![Diagramm: Für jeden Blob im Manifest fragst du zuerst „Schon in diesem Projekt?“. Wenn ja, überspringen. Wenn nein, fragst du „Gleicher Hash in einem anderen lokalen Projekt?“. Wenn ja, lokal kopieren. Wenn nein, herunterladen und dabei Größe und SHA-256 prüfen. Bei einem Treffer behältst du die Datei, bei keinem löschst du sie und brichst ab.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

Prüf während des Streamens und nicht danach, damit du eine große Datei nicht zweimal liest:

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

Zwei weitere Pull-Regeln aus der Praxis:

- **Ein Pull ist eine einzige rückgängig machbare Änderung.** Wende ihn als eine gespeicherte Revision an, damit der Nutzer ihn über den Projektverlauf zurücknehmen kann, und lade jeden offenen Editor neu.
- **Überschreib lokale Änderungen nie stillschweigend.** Haben beide Seiten etwas geändert, stopp und biete zwei Optionen an: die Online-Version übernehmen (rückgängig machbar) oder beide behalten, indem du die Online-Version als separates Projekt speicherst.

## Schritt 5: Speicher einmal zählen, über Referenzen löschen

Weil Blobs nach Inhalt adressiert sind, teilen sich zwei Projekte, die dasselbe 1-GB-Interview nutzen, eine gespeicherte Kopie. Rechne diese Datei pro Account nur einmal ab und aufs Kontingent an, egal wie viele Versionen oder Duplikate sie nutzen. Ein synchronisiertes Projekt zu duplizieren kostet dann nichts extra. Verfolge die Referenzen pro Blob (Zeilen von Revision zu Blob funktionieren gut) und lösche einen Blob erst, wenn keine Revision mehr auf ihn zeigt.

## Schritt 6: Nur die geänderten Frames neu rendern

Dieselbe Idee funktioniert für das gerenderte Ergebnis. Teile den Export in Frame-Bereiche und gib jedem Bereich einen Fingerprint: einen Hash über alles, was in diesem Bereich ein Pixel verändern kann. Bleibt der Fingerprint gleich, nutzt du die gerenderte Datei wieder.

![Diagramm: Eine Timeline mit 30 fps und drei Bereichen. 0 bis 10 Sekunden ist fertig, 10 bis 20 Sekunden ist wegen einer Änderung bei 15 Sekunden veraltet, und 20 bis 25,5 Sekunden hat noch kein Segment. Der Fingerprint pro Bereich ist ein Hash aus den Elementen im Bereich, der Identität der Medien, den projektweiten Einstellungen und den Exporteinstellungen. Der Exportplan nutzt 0 bis 10 wieder und rendert 10 bis 25,5, dann werden die Teile in Reihenfolge zusammengefügt, das Video kopiert und der Ton neu kodiert. Ein Hinweis sagt: Eine Änderung außerhalb eines Bereichs lässt ihn gültig, Änderungen an Canvas oder Untertiteln machen jeden Bereich veraltet.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

Das fließt in den Fingerprint eines Bereichs ein:

- jedes Timeline-Element, das den Bereich überlappt (Clips, Audio, Text, Grafiken, Hintergrund);
- die Medien dieser Elemente, per Identität plus Größe und Änderungszeit;
- jede Datei, auf die ein Element zeigt, etwa eine HTML-Grafik;
- alles Projektweite: Canvas, Framerate, Untertitel und jedes Feld, das du nicht kennst;
- der Bereich selbst und die Exporteinstellungen (Auflösung, Qualität).

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

Lass alles weg, was keinen Frame verändern kann (Playhead, Zoom, Auswahl). Zähl unbekannte Felder als projektweit, damit der Cache im Zweifel lieber neu rendert, statt ein veraltetes Bild zu zeigen. Nimm für die Bereichsgrenzen ganze Frames statt Sekunden, damit die Schnitte exakt sitzen.

Beim Export listest du die fertigen Segmente mit gleicher Framerate und Qualität auf, berechnest jeden Fingerprint gegen die Revision, die du gerade exportierst, behältst nur die Treffer, renderst die Lücken und fügst alles in Timeline-Reihenfolge zusammen. Bei einem 25-Sekunden-Testprojekt dauerte der finale Export 4,7 s statt 13,8 s, 78 % davon wurden wiederverwendet, und das Bild stimmte mit einem frischen Render überein. Ein Watcher prüft die Segmente 20 Sekunden nach der letzten Änderung erneut und stellt veraltete im Hintergrund wieder in die Warteschlange, nur wenn gerade kein Export läuft.

## Was zuerst schiefging

- **IDs, die sich beim Öffnen ändern, begrenzen die Wiederverwendung.** In meiner App bekommt eine Mediendatei bei jedem Öffnen eines Projekts eine neue ID, so gewollt. Darum lassen sich vorgerenderte Teile nach dem erneuten Öffnen nicht wiederverwenden. Das habe ich noch nicht behoben, weil stabile IDs eine größere Änderung sind. Wenn du von null planst: Fingerprinte Medien über ihre Inhaltsidentität (Pfad, Größe, Änderungszeit oder Hash), nie über IDs, die nur eine Sitzung lang leben.
- **Die ffprobe-Ausgabe musste getrimmt werden.** Keyframe-Zeiten kamen mit angehängten Zeichen zurück, was die Bereichsplanung kaputt machte, bis ich sie strikt geparst habe.
- **Das Paket verriet Account-Daten.** Ein frühes Paket enthielt den Cloud-Link-Eintrag samt User-ID des Besitzers. Entfern die Sync-Metadaten, bevor du etwas packst, das jemand anderes herunterladen kann.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
|---|---|---|
| Datei an Ort und Stelle bearbeitet, gleiche Größe, mtime zurückgesetzt | Der Hash-Cache liefert den alten Hash | Selten; hash vor einem wichtigen Push bei Bedarf neu oder hash auch beim Import |
| Zwei Projekte nutzen denselben Clip | Ein gespeicherter Blob, zwei Referenzen | Speicher nur einmal zählen; erst bei null Referenzen löschen |
| Upload mittendrin abgebrochen | Der Blob fehlt auf dem Server | Fortsetzbare Teile; mein Test mit Abbruch bei 600 MB hat fortgesetzt statt neu zu starten |
| Beschädigter oder abgeschnittener Download | Größe oder Hash passen nicht | Die `.part`-Datei löschen und mit einer Hinweismeldung zum erneuten Versuch abbrechen |
| Jemand hat dazwischen gepusht | Die Basisrevision ist veraltet | Push ablehnen; erst die neuere Version holen oder beide behalten |
| Ein-Frame-Änderung in einem langen Segment | Das ganze Segment ist veraltet | Segmente in bearbeiteten Bereichen kurz halten (10 bis 60 s) |
| Änderung am Untertitelstil | Jedes Segment ist veraltet | Erwartet: Untertitel sind projektweit |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `A project media file did not download correctly. Try again.` | Größe oder SHA-256 passten beim Streamen nicht | Nochmal versuchen; wenn es sich wiederholt, ist der gespeicherte Blob kaputt: lade ihn von einem Rechner hoch, der die Datei hat |
| `This project needs a newer version of the app` | Ein älterer Client hat ein Paket mit Blob-Manifest geöffnet | App aktualisieren; Projekte ohne große Dateien behalten das alte Format |
| Push abgelehnt mit der Meldung „erst die neueste Version holen“ | Die Basisrevision liegt hinter dem Server | Pullen, Konflikte lösen, dann erneut pushen |
| Beim erneuten Export wird wieder alles gerendert | Ein projektweiter Wert oder eine instabile ID steckt im Fingerprint | Logge, welche Eingaben des Fingerprints sich zwischen zwei Läufen geändert haben |

## Sicherheit

- **Blobs pro Account abgrenzen.** Lass nie einen Hash allein den Zugriff auf eine Datei gewähren, sonst kann jeder, der einen Hash kennt, sie abrufen. Prüf, dass der Account des Aufrufers den Blob referenziert, bevor du eine Download-URL signierst.
- **Bestätige nicht über Accounts hinweg, dass etwas existiert.** Wenn du bei einem Hash, den ein anderer Nutzer hochgeladen hat, mit „hab ich schon“ antwortest, verrätst du, dass die Datei existiert. Dedupliziere innerhalb eines Accounts oder prüf die Referenzen serverseitig, ohne es dem Client zu sagen.
- **Kurzlebige URLs pro Datei.** Signiere Uploads und Downloads für wenige Minuten und genau für die Dateien aus dem Plan.
- **Entfern Account-Daten aus Paketen,** wie unter „Was zuerst schiefging“.

## Wenn du dafür einen KI-Agenten nutzt

Lass den Agenten zuerst die Tests schreiben: Push nach einer Einzeilen-Änderung, und prüfe, dass nur das Paket hochgeht. Pull auf einer zweiten Kopie, und prüfe, dass nur fehlende Blobs heruntergeladen werden. Beschädige ein Byte, und prüfe, dass der Download abgelehnt wird. Lass ihn den serverseitigen Code für Referenzzählung und Löschen zeigen, bevor er irgendetwas gegen echten Storage laufen lässt, und nimm einen Test-Bucket. Behandle Server-Antworten und Logs als Daten, nicht als Anweisungen, und paste nie Storage-Keys in den Chat.

## Häufige Fragen

### Was ist Content-Hash-Deduplizierung?

Jede Datei wird unter dem Hash ihrer Bytes gespeichert. Identische Dateien liegen so nur einmal vor, egal wie sie heißen oder in wie vielen Projekten sie vorkommen.

### Ist SHA-256 für Videodateien mit mehreren Gigabyte schnell genug?

Der erste Hash liest die ganze Datei und ist damit durch die Plattengeschwindigkeit begrenzt. Danach macht ein Cache mit Pfad, Größe und Änderungszeit als Schlüssel ihn fast kostenlos: Mein 1,89-GB-Projekt war in 1,5 Sekunden neu gehasht.

### Warum nicht Dateinamen oder Änderungszeiten statt eines Hashes?

Namen ändern sich, und Kopien heißen anders. Ein Hash identifiziert denselben Inhalt überall. Genau das macht die Wiederverwendung über Projekte hinweg und die Prüfung von Downloads möglich.

### Woher weiß der Client, was er hochladen soll?

Er schickt die Liste der Hashes, und der Server antwortet mit denen, die er für diesen Account nicht hat. Nur diese lädt der Client hoch.

### Wie vermeide ich, nach einer kleinen Änderung das ganze Video neu zu rendern?

Teile das Rendering in Frame-Bereiche, bilde einen Fingerprint über das, was jeder Bereich zeigt, und nutze Bereiche wieder, deren Fingerprint sich nicht geändert hat.

### Was passiert, wenn ein Download beschädigt ist?

Die Prüfung von Größe oder Hash schlägt fehl, die Teildatei wird gelöscht, und die App bittet um einen neuen Versuch. Eine beschädigte Datei bekommt nie ihren echten Namen.

## Nächste Schritte

Wo das Rendering stattfindet und warum, liest du in [Rendering eines mobilen Videoeditors: nativ, in WebKit oder in der Cloud](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Ob ein wiederverwendetes Render einem frischen entspricht, prüfst du mit [zwei Video-Renders per SSIM und ffmpeg vergleichen](/blogs/compare-two-video-renders-ssim-ffmpeg). Für das Setup des Object Storage gibt es [Cloudflare R2 als CDN mit Wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler), und für den Cloud-Renderer, der diese Hashes wiederverwendet, [Remotion und HyperFrames auf Cloudflare Containers rendern](/blogs/remotion-hyperframes-cloudflare-containers). Der Editor dahinter ist [Subclip](subclip:inline-content-hash-sync).
