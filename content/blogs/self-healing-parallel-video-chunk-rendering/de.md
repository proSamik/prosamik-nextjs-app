---
title: Parallele Video-Chunk-Renders selbstheilend machen (Deadlines, Checksummen, Retries)
seoTitle: Parallele Chunk-Renders selbstheilend machen
description: Vier echte Fehler bei Cloud-Video-Renders in Chunks und ihre Fixes: Deadlines pro Chunk, Container-Watchdog, SHA-256-Checks, frische Retries und PostHog-Events.
category: Observability
publishedAt: 2026-12-01T06:32:15+05:30
updatedAt: 2026-12-01T06:32:15+05:30
order: 132
readTime: 16 min
primaryKeyword: selbstheilendes paralleles video-rendering
keywords: [selbstheilendes video rendering, paralleles chunk rendering retries, render deadline watchdog, sha-256 checksum chunk transfer, verteiltes rendering fehler, cloudflare containers neustart, remotion render hängt, posthog error tracking render jobs, hedged requests nachzügler]
related: [remotion-hyperframes-cloudflare-containers, cloudflare-containers-vs-aws-lambda-video-rendering, posthog-error-tracking-coolify-vercel, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip ist ein Desktop-Videoeditor, der lange Projekte in der Cloud rendern kann. Diese Self-Healing-Regeln sorgen dafür, dass aus einem Chunk-Fehler kein fehlgeschlagener Export wird.
rankizzBlurb: Rankizz zeigt dir, ob technische Artikel wie dieser in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Ein paralleler Video-Render teilt ein Video in Chunks, rendert sie auf vielen Maschinen gleichzeitig und fügt sie wieder zusammen. Bei genug Chunks geht bei jedem großen Job etwas schief: Eine Instanz startet neu, ein Render friert ein, eine Datei kommt beschädigt an, oder der ganze Job wartet auf nichts. Ein selbstheilender Render behandelt all das als Normalfall. Er gibt jedem Chunk eine Deadline, killt Renders, die keine Frames mehr liefern, prüft jede Datei mit einem SHA-256, startet Retries auf einer frischen Instanz und loggt jeden Fehler als ein strukturiertes Event.

Das hier ist für alle, die Chunk-Renders (Remotion, HyperFrames, ffmpeg, Blender) auf Containern oder Serverless-Funktionen laufen lassen. Es stammt aus einem echten Build. Alle vier Fehler unten sind mir beim Bau des Cloud-Renderers für meinen Desktop-Videoeditor Subclip auf Cloudflare Containers passiert. Die allgemeinen Fixes liegen im öffentlichen Repo [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Die Architektur selbst steht in [Remotion und HyperFrames auf Cloudflare Containers rendern](/blogs/remotion-hyperframes-cloudflare-containers).

Zwei der vier Ursachen sind bis heute nicht ganz geklärt, und das sage ich an der jeweiligen Stelle. Die Fixes funktionieren auch ohne bekannte Ursache.

![Diagramm: die Chunk-Zustandsmaschine. Ein Chunk startet als queued, wechselt zu rendering auf einer Instanz, sobald eine frei ist, nach dem letzten Frame zu uploaded mit SHA-256-Prüfung und zu done und verified, wenn der Hash passt. Aus rendering schicken eine Deadline, fehlender Fortschritt oder eine verlorene Instanz den Chunk zurück in die Queue auf eine frische Instanz (rot dargestellt). Aus uploaded schickt ein dreimal falscher Hash ihn ebenfalls zurück. Re-queued geht in der nächsten Runde zurück zu queued oder zu job failed, wenn die Retries aufgebraucht sind. Eine Notiz sagt: Ein langsamer, aber lebender Chunk bekommt einen Hedge-Lauf auf einer anderen Instanz, das erste Ergebnis gewinnt.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/chunk-state-machine-20261201.svg)

## Die kurze Antwort

1. **Gib jedem Chunk eine Deadline und ein Limit für fehlenden Fortschritt.** In meinem Design: Deadline `max(300 s, frames / 1.5 fps)` und kein neuer Frame für `max(150 s, deadline / 2)`. Bei Überschreitung zerstörst du die Instanz und stellst den Chunk neu in die Queue.
2. **Lass im Container einen Watchdog laufen**, der den Render-Prozess killt, wenn eine bestimmte Zeit lang kein Frame fertig wurde. Verlass dich nicht auf das Timeout des Renderers.
3. **Prüfe bei jedem Hop einen SHA-256.** Bei einem Mismatch holst du die Datei neu (bis zu 3-mal) und renderst den Chunk dann noch einmal. Übergib Chunks über Object Storage, nicht von Container zu Container.
4. **Mach Retries auf einer frischen Instanz und zähl Fehler nach Verursacher.** Ein Instanz-Neustart verbraucht keine Retries des Chunks, ein Chunk, der immer wieder wirft, schon.
5. **Deploye nie während eines laufenden Jobs und logge jeden Fehler** als ein strukturiertes Event mit Job-ID, Chunk, Versuch, Instanz und Phase.

```ts
// coordinator/limits.ts (simplified on purpose)
const deadlineSeconds = Math.max(300, chunk.frames / 1.5);
const noProgressSeconds = Math.max(150, deadlineSeconds / 2);
```

## Worauf ich das laufen ließ

| Punkt | Wert |
| --- | --- |
| Plattform | Cloudflare Containers (`standard-4`), Workers, Durable Objects, R2 |
| Renderer | Remotion Server-Side-Rendering und HyperFrames, Chromium und ffmpeg in einem Linux-Image |
| Coordinator | Ein Durable Object pro Job, das alle Instanzen alle 1,5 s abfragt |
| Test-Jobs | Rund 93 Jobs in der ersten Runde, dann Projekte mit einer Stunde und 1:44:00 auf 24 bis 292 Instanzen |
| Error Tracking | PostHog |
| Datum | November 2026 |

## Was zuerst schiefging

Diese vier Fehler sind auf echten Cloudflare Containers passiert, der Reihe nach, bevor es die meisten Fixes gab.

| Fehler | Wie oft | Ursache | Fix |
| --- | --- | --- | --- |
| Instanz startet mitten im Chunk neu | 3 Jobs in der ersten Runde; später 44 von 952 Chunk-Läufen in einem Job | Für die erste Runde bestätigt: Meine eigenen Deploys haben laufende Instanzen neu gestartet. Der Rest: unbekannt | Retry auf frischer Instanz, nicht auf das Chunk-Konto angerechnet; keine Deploys mitten im Job |
| Render hängt und kommt nie zurück | 1 Chunk-Gruppe in einem Ein-Stunden-Job | Nicht ganz klar. Das eigene Timeout des Renderers hat nie ausgelöst | Deadline pro Chunk, Limit für fehlenden Fortschritt, Watchdog im Container |
| Chunk-Datei beim Transfer beschädigt | 7 bis 19 von 144 Chunk-Dateien pro Export | Dateien gingen von Container zu Container durch den Worker. Warum: unbekannt | SHA-256 bei jedem Hop, Retry, Übergabe über R2 |
| Job hängt, obwohl nichts läuft | Die meisten Chunk-Gruppen in einem Lauf mit 24 Instanzen | Der Client las „noch keine Instanz verfügbar“ als Fehler | Dieses `503` als „noch nicht bereit“ behandeln, Chunks in der Queue lassen |

### 1. Mein eigener Deploy hat Instanzen mitten im Chunk neu gestartet

In der ersten Testrunde haben drei Jobs mitten im Rendern Chunks verloren. Der Task-Server der Instanz kam zurück, kannte den Task aber nicht mehr, und die Dateien waren weg. Schuld war ich: Ich habe Fixes deployt, während Jobs liefen, und mit der älteren `default`-Scheduling-Policy rollt ein Deploy durch die laufenden Instanzen (`SIGTERM`, nach 15 Minuten dann `SIGKILL`). In einem späteren Job gingen 44 von 952 Chunk-Läufen durch Neustarts verloren, die meisten direkt nach einem Deploy.

Nicht jeder Neustart ging auf mein Konto. In einem Ein-Stunden-Job ging eine Chunk-Gruppe nach 8 Minuten 19 Sekunden durch einen Neustart verloren, ohne dass ein Deploy lief. Laut Cloudflare-Doku werden Hosts „on an irregular cadence“ neu gestartet. Ob es ein Plattform-Neustart oder ein Absturz war, konnte ich nicht sagen, denn die tote Instanz hat ihre Logs mitgenommen.

### 2. Ein Render hing, und das Timeout hat nie ausgelöst

Ein einstündiges Video (108.000 Frames) wurde in 48 Gruppen zu je 2.250 Frames auf bis zu 24 Instanzen aufgeteilt. 21:20 nach dem Absenden waren 47 von 48 Gruppen fertig. Dann stand der Fortschritt vier Minuten lang bei 98 %. Eine Instanz rendete den Bereich 45:00 bis 46:15 des Videos und kam nie zurück. Das 180-Sekunden-Timeout von Remotion hat nicht ausgelöst, was auf einen Freeze im Browser oder bei der Video-Dekodierung hindeutet, nicht auf einen einzelnen langsamen Frame. Mein Test-Client hatte keine Deadline pro Gruppe und hat einfach gewartet.

Nach 25 Minuten habe ich die Instanz von Hand gestoppt. Der Bereich lief dann auf einer frischen Instanz noch einmal und brauchte rund 18 Minuten. Der ganze Job war nach 44:12 fertig, und mehr als die Hälfte davon ging für eine einzige Gruppe drauf.

Als ich kurze Stücke dieses Abschnitts auf frischen Instanzen gerendert habe, wurden sie fertig, aber mit 0,3 bis 0,7 fps gegenüber etwa 10 fps im Rest des Projekts, auf jeder getesteten Instanz. Ein Teil der Geschichte ist also ein pathologisch langsamer Abschnitt im Projekt, und ein Teil ist ein Render, der wirklich nie zurückkam. Welche Schicht den langsamen Abschnitt verursacht, weiß ich nicht. Der Fix deckt beides ab.

### 3. Chunks kamen beschädigt an, ohne dass irgendwo ein Fehler stand

Wenn Chunks von einem Container durch den Worker zum Container fürs Zusammenfügen liefen, kamen manche in der richtigen Länge, aber mit falschen Bytes an. Auf keiner Seite ein Fehler. Es waren 7 bis 19 von 144 Chunk-Dateien pro Export und 1 von 12 in einem isolierten Test, während Downloads derselben Dateien auf meinen Mac zu 12 von 12 sauber waren. Im Ein-Stunden-Job hat der Check 31 beschädigte Transfers erkannt und wiederholt. In einem späteren breiten Job waren es 89 von 1.800 Transfers. Bevor es den Check gab, waren zwei Ausgaben schlicht falsch.

Warum dieser Pfad Daten verfälscht, weiß ich nicht. Es sieht nach einem Fehler beim Streamen über diesen Hop aus. Über R2 habe ich bei 1.200 plus 3.600 Chunk-Uploads und genauso vielen Downloads keinen einzigen Mismatch gesehen.

### 4. Der Job hing, obwohl nichts lief

In einem Lauf mit 24 Instanzen schlugen die meisten Chunk-Gruppen sofort fehl. Dabei war nichts kaputt. Cloudflare hat Instanzen nur langsam bereitgestellt (bis zu 3 Minuten) und mit `503` „There is no Container instance available at this time.“ geantwortet. Mein Test-Client hat das als Fehler gelesen. Später, während 152 Instanzen bereitgestellt wurden, habe ich genau dieses `503` 121-mal gesehen.

Ein verwandter Hänger: Jobs, die in der ersten Minute nach einem Deploy starteten, hingen, solange das neue Image noch verteilt wurde. Von außen sieht beides gleich aus: Ein Job steht bei einem Prozentwert, und keine Instanz arbeitet.

## Schritt 1: Jeden Chunk als Zustandsmaschine modellieren

Jeder Fix unten ist ein Übergang in einer kleinen Zustandsmaschine pro Chunk. Halte sie explizit, speichere sie nach jeder Runde und mach sie zur einzigen Stelle, die entscheidet, was als Nächstes passiert.

| Zustand | Wechselt zu | Wann |
| --- | --- | --- |
| `queued` | `rendering` | Eine Instanz hat einen freien Slot |
| `rendering` | `uploaded` | Der letzte Frame ist geschrieben und der Task meldet Größe und Hash |
| `rendering` | `queued` | Deadline überschritten, kein Fortschritt oder Instanz verloren |
| `uploaded` | `done` | Der SHA-256 der gespeicherten Datei passt |
| `uploaded` | `queued` | Drei Mismatches in Folge |
| `queued` | Job `failed` | Die Retries für selbstverschuldete Fehler des Chunks sind aufgebraucht |

Zwei Regeln machen Retries sicher:

- **Jeder Lauf schreibt seine eigenen Dateien.** Lauf 2 von Chunk 3 schreibt `chunk-0003-r2.ts`, nie `chunk-0003.ts`. Ein verspäteter Lauf kann nur seine eigenen Dateien schreiben, und der Join erfährt genau, welcher Lauf gewonnen hat, samt Größe und Hash.
- **Der Coordinator hält zwischen den Runden nichts im Speicher.** Der Job wird nach jeder Runde gespeichert (auf Cloudflare im Durable-Object-Storage). Startet der Coordinator selbst neu, fragt der nächste Alarm wieder alles ab, und ein Task, den seine Instanz nicht mehr kennt, ist einfach Fehler 1.

## Schritt 2: Jedem Chunk eine Deadline und ein Limit für fehlenden Fortschritt geben

Eine Deadline fängt einen Chunk ab, der zu lange braucht. Ein No-Progress-Limit fängt einen ab, der stehengeblieben ist. Du brauchst beides: Ein eingefrorener Render bei Frame 12 soll nicht auf eine 300-Sekunden-Deadline warten, um aufzufallen.

```ts
// coordinator/check-chunk.ts (simplified on purpose)
function checkRunning(run: Run, now: number): "ok" | "deadline" | "hung" {
  const deadline = Math.max(300, run.frames / 1.5) * 1000;
  const noProgress = Math.max(150_000, deadline / 2);
  if (now - run.startedAt > deadline) return "deadline";
  if (now - run.lastFrameAt > noProgress) return "hung";
  return "ok";
}
// on "deadline" or "hung": destroy the instance, start a fresh one, re-queue the chunk, emit one event
```

Zerstöre die Instanz, brich nicht nur den Task ab. Ein eingefrorener Browser kann die CPU der Instanz blockieren, und du willst nicht, dass der nächste Chunk darauf landet.

Kleinere Chunks verkleinern, was ein Fehler kostet. Mein erster Ein-Stunden-Lauf nutzte Gruppen von 75 Sekunden, also kostete eine hängende Gruppe 18 Minuten Neurendern. Der nächste Lauf nutzte 900 Chunks à 4 Sekunden auf 151 Instanzen, gab den Chunks im langsamen Abschnitt je eine eigene Instanz und rendete alle 108.000 Frames in etwa drei Minuten, mit 52 Chunk-Retries unterwegs, um die sich niemand kümmern musste.

## Schritt 3: Einen Watchdog im Container einbauen

Der Coordinator sieht nur, was der Task-Server meldet. Hängt der Prozess des Task-Servers selbst, antwortet er vielleicht weiter auf Polls, während der Render darunter tot ist. Setz deshalb neben den Render einen zweiten, lokalen Check.

```ts
// container/watchdog.ts (simplified on purpose)
export function watch(child: ChildProcess, getLastFrameAt: () => number, limitMs: number) {
  const timer = setInterval(() => {
    if (Date.now() - getLastFrameAt() > limitMs) {
      child.kill("SIGKILL");                               // the browser and ffmpeg go with it
      report({ kind: "chunk_hung", lastFrameAt: getLastFrameAt() });
    }
  }, 5_000);
  child.on("exit", () => clearInterval(timer));
}
```

Halte das Limit im Container etwas kürzer als das No-Progress-Limit des Coordinators, damit meist der lokale Kill gewinnt und einen klaren Grund meldet. Starte das Image mit `dumb-init`, damit ein `SIGTERM` von der Plattform bei Node ankommt und fertige Browser-Prozesse aufgeräumt werden, statt sich zu stapeln.

Schick die Beweise raus, bevor die Instanz stirbt. Sende die letzten Zeilen des Render-Logs mit dem Fehler-Event mit. Zwei meiner vier Ursachen sind noch unbekannt, weil die Logs der toten Instanz mit weg waren.

## Schritt 4: Bei jedem Hop einen SHA-256 prüfen

Ein Transfer, der 200 mit der richtigen Länge liefert, kann trotzdem falsch sein. Hash die Datei dort, wo sie entsteht, und vergleich sie überall, wo sie ankommt.

| Hop | Check |
| --- | --- |
| Render-Prozess auf die eigene Disk | Der Task-Server berechnet SHA-256 und MD5, wenn der Task endet |
| Instanz zu Instanz | Der Empfänger antwortet mit Größe und SHA-256 dessen, was er gespeichert hat; schreibt erst unter einem temporären Namen, dann Rename |
| Instanz zu R2 über den Worker | Der SHA-256 reist in einem Header, und R2 prüft den Body dagegen |
| Instanz zu R2 über eine Presigned URL | Der ETag muss dem MD5 der Datei entsprechen |
| R2 zur Join-Instanz | Größe und SHA-256 werden verglichen, **bevor** die Datei ihren endgültigen Namen bekommt |
| Ausgabe zum Client | Der Client vergleicht mit dem Hash aus dem Fortschritt des Jobs |

```ts
// container/fetch-verified.ts (simplified on purpose)
async function fetchVerified(url: string, expected: { size: number; sha256: string }, dest: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tmp = `${dest}.part`;
    const actual = await downloadAndHash(url, tmp);          // streams to disk and hashes in one pass
    if (actual.size === expected.size && actual.sha256 === expected.sha256) {
      await rename(tmp, dest);
      return;
    }
    await unlink(tmp);
  }
  throw new RenderError("checksum_mismatch");                 // coordinator re-renders this chunk
}
```

In deinen Logs solltest du `checksum_mismatch`-Events sehen und trotzdem eine korrekte Ausgabe haben. Siehst du viele, verlager die Übergabe in Object Storage. Das hat bei mir die Korruption beseitigt.

Den ganzen Pfad habe ich absichtlich getestet: ein Chunk-Objekt in R2 zwischen Upload und Join mit zufälligen Bytes gleicher Größe überschreiben. Der Join hat es nach 3 Fetches abgelehnt, der Chunk wurde neu gerendert, der Join lief nochmal, und der Video-Stream der Ausgabe war byte-identisch mit einem Lauf ohne Beschädigung.

## Schritt 5: Auf frischer Instanz wiederholen und nach Verursacher zählen

Nicht jeder Fehler geht auf das Konto des Chunks, also zähl sie nicht alle gleich.

| Zähler | Zählt | Limit |
| --- | --- | --- |
| Chunk-Versuche | Fehler, die der Chunk selbst verursacht: Render-Fehler, Deadline, kein Fortschritt, falsches Ergebnis, 3 beschädigte Transfers | 2 weitere Läufe, dann scheitert der Job |
| Chunk verloren | Läufe, die mit ihrer Instanz verloren gingen (ein Neustart) | 3 x (Retries + 1), dann scheitert der Job |
| Stitch-Versuche | Joins, die fehlschlugen oder in ein Timeout liefen | 3 |
| Stitcher verloren | Die Join-Instanz hat aufgehört zu antworten | 6 |
| Instanzen | Jede Instanz, die der Job je gestartet hat | 3 x Instanzen + 2 beim Rendern |

Eine Composition, die bei Frame 512 wirft, wirft dort auch beim dritten Mal. Sie ewig zu wiederholen verbrennt nur Geld. Eine Instanz, die die Plattform unter einem Chunk neu startet, sagt nichts über den Chunk, also bekommt sie ein viel größeres Budget.

Wiederhole immer auf einer anderen Instanz. Meine hängende Gruppe wurde auf einer frischen fertig, und jeder verlorene Chunk, den ich gesehen habe, kam auf einer frischen wieder.

### Hedging: nur für Chunks, die messbar langsam sind

Hosts sind verschieden. Derselbe Chunk brauchte auf acht Instanzen eines Laufs 93 bis 191 s. Eine zweite Kopie eines langsamen Chunks zu starten und das erste Ergebnis zu nehmen („Hedging“) verkürzt diesen Schwanz. Es ist aber auch der einfachste Weg, Geld zu verschwenden.

Meine erste Version hat jeden laufenden Chunk einmal dupliziert, sobald die meisten fertig waren. In zwei Ein-Stunden-Jobs startete sie 57 und 159 zweite Läufe, und **1 und 0 davon waren zuerst fertig**. Fast alles war verschenkte CPU.

Die Regel heute:

- Hedge nur einen Lauf, dessen Frames pro Sekunde unter der Hälfte des Medians der fertigen Chunks liegen oder der nach der dreifachen Median-Zeit bis zum ersten Frame noch keinen ersten Frame hat.
- Nicht vor einer Schonfrist, und nur, wenn nichts in der Queue ist und eine andere Instanz einen freien Slot hat.
- Einmal pro Chunk, für höchstens 5 % der Chunks, und erst, wenn 3 Chunks fertig sind.

Beim Projekt mit 1:44:00 bekamen mit dieser Regel drei langsame Chunks eine Backup-Kopie, und das Backup war zweimal zuerst fertig. Melde `hedges: { started, won }` im Fortschritt, damit du siehst, ob sich Hedging lohnt.

## Schritt 6: „Noch keine Instanz“ als Warten behandeln, nicht als Fehler

Der hängende Job kam daher, dass ein „nicht bereit“ der Plattform als Fehler behandelt wurde. Bei Cloudflare heißt ein `503` mit „There is no Container instance available at this time.“: warten.

```ts
// coordinator/assign.ts (simplified on purpose)
const res = await instance.fetch(taskRequest);
if (res.status === 503) {
  chunk.state = "queued";        // offered again next round; no attempt counted, no spare instance started
  return;
}
```

Setz stattdessen ein ehrliches Limit auf Job-Ebene: Hat 15 Minuten lang keine Instanz geantwortet, lass den Job mit einem klaren Event scheitern. Gib Chunks an die Instanz, die als Erste antwortet, damit eine langsam startende Instanz nie den Job aufhält. Warte nach einem Deploy ein paar Minuten, bis sich das Image verteilt hat, bevor du Jobs startest.

## Schritt 7: Nie mitten in einem Job deployen

Der billigste Fix von allen. Meine eigenen Deploys waren die einzige bestätigte Ursache für Neustarts.

- Mit der Scheduling-Policy `durable_object` von Cloudflare gilt laut Doku „Deploying an updated image map does not restart running Containers“. Nutz sie. Mit der älteren `default`-Policy rollt ein Deploy durch die laufenden Instanzen.
- Trotzdem warte ich inzwischen, bis laufende Jobs fertig sind, bevor ich ein neues Image pushe. Bei den langen Tier-Tests habe ich drei Fixes zurückgehalten, bis die Läufe durch waren, weil früheres Pushen die Instanzen neu gestartet hätte, die diese Läufe gerade nutzten.
- Mach es mechanisch: Lass dein Deploy-Skript den Service nach aktiven Jobs fragen und sich verweigern, solange es welche gibt, außer du gibst ein ausdrückliches Override mit.

```bash
# scripts/deploy.sh (simplified on purpose)
active=$(curl -s -H "Authorization: Bearer $MY_ADMIN_TOKEN" https://render.example.com/admin/active-jobs | jq '.count')
if [ "$active" != "0" ]; then echo "refusing to deploy: $active jobs running"; exit 1; fi
npx wrangler deploy
```

Neustarts passieren trotzdem nach dem Zeitplan der Plattform. Die Schritte 2 bis 5 fangen die ab. Dieser Schritt sorgt nur dafür, dass du sie nicht selbst auslöst.

## Schritt 8: Jeden Fehler als ein strukturiertes Event an PostHog loggen

Nach der ersten Testrunde ließen sich zwei Ursachen nicht diagnostizieren, weil nichts außerhalb der Instanz sie aufgezeichnet hatte. Deshalb gilt für den Produktions-Renderpfad jetzt die Regel: Jeder Fehler wird zu einem Event im PostHog Error Tracking. Das umfasst den Render-Worker, die Render-Prozesse in den Containern und die Backend-Routen, die Render-Jobs starten und beenden.

![Diagramm: Das Coordinator-Durable-Object fragt alle 1,5 Sekunden jede Instanz ab und verzweigt in vier Checks. Instanz still oder neu gestartet: neu einreihen, nicht gezählt. Deadline überschritten oder kein neuer Frame: Instanz killen und neu einreihen. SHA-256-Mismatch: neu holen, dann neu rendern. Nirgends Fortschritt: Job hängt, Alarm. Jeder der vier Checks schickt pro Fehler ein strukturiertes Event an PostHog.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/self-heal-loop-20261201.svg)

Jedes Event hat einen festen `kind`, damit du nach Typ gruppierst und nicht nach Nachrichtentext:

| `kind` | Level | Bedeutung |
| --- | --- | --- |
| `hedge_started`, `hedge_won`, `job_cancelled` | info | Normaler Betrieb |
| `instance_start_failed`, `instance_unresponsive`, `instance_restarted`, `chunk_failed`, `chunk_deadline`, `chunk_hung`, `transfer_error` | warning | Behoben, aber zählenswert |
| `checksum_mismatch`, `stitch_error`, `job_failed` | error | Eine Datei oder der Job war in Gefahr |

```ts
// worker/report.ts (simplified on purpose)
await posthog.capture({
  distinctId: job.accountId,                    // an id, never an email
  event: "$exception",
  properties: {
    $exception_fingerprint: `${e.kind}:${job.phase}`,
    kind: e.kind, level: e.level, message: e.message,
    job_id: job.id, chunk: e.chunk, attempt: e.attempt, instance: e.instance, phase: job.phase,
    log_tail: e.logTail,                        // last render log lines, sent before the instance is gone
  },
});
```

Was nie in ein Event gehört: E-Mail-Adressen, Dateinamen, Medieninhalte, Input-Props oder der Query-String einer Presigned URL (eine Presigned URL ist ein Credential, schneid ihn also ab, bevor du eine Fehlermeldung baust). Für die PostHog-Seite des Setups siehe [PostHog für Error Tracking nutzen](/blogs/posthog-error-tracking-coolify-vercel).

Zähl die `warning`-Events pro Job. Ein Job, der mit 89 reparierten Transfers durchläuft, sagt dir, dass du einen Pfad ändern solltest, auch wenn der Nutzer nie ein Problem gesehen hat.

## Fehler-Drills, bevor du dem Ganzen traust

Jeder davon lief auf Cloudflare `standard-4` gegen einen 4-Minuten-Bereich in 1080p eines gemischten Projekts. Alle sieben haben bestanden. Fahr dieselben gegen dein eigenes Setup; jeder soll im genannten Zustand enden, mit einem Event pro Fehler.

| Drill | Wie | Was passieren muss |
| --- | --- | --- |
| Instanz mitten im Render gekillt | Zwei Instanzen zerstören, während ihre Chunks rendern | Chunks laufen anderswo, nicht als Versuche gezählt; Job wird fertig |
| Beschädigter Chunk | Einen Chunk im Storage mit Zufallsbytes gleicher Größe überschreiben | Der Join lehnt ihn ab, der Chunk rendert neu, die Ausgabe stimmt |
| Abbruch mitten im Render | Abbrechen, während Chunks laufen | Jeder Task stoppt; danach startet keine Instanz mehr für den Job |
| Upload abgebrochen | Den Client dreimal während eines Multipart-Uploads killen | Der nächste Lauf schickt nur die fehlenden Teile |
| Token abgelaufen | Ein 25-Sekunden-Token bei einem 3-Minuten-Job | Das alte Token bekommt `401 token_expired`, ein frisches läuft weiter |
| Isolation | Token von Nutzer B auf dem Job von Nutzer A | `403` bei Status, Events, Download und Abbruch |
| Webhook down | Den Empfänger 500 antworten lassen | Job wird trotzdem fertig; Webhook 3-mal versucht, dann ein `webhook_failed`-Event |

Die Drills haben vier Bugs in meiner Implementierung gefunden: Für einen Job wurde eine Instanz gestartet, nachdem der Job schon beendet war, ein Progress-Stream lebte länger als sein Token, eine unbekannte Upload-ID gab einen Serverfehler statt 404 zurück, und ein schwerer Bereich wurde als „alles schwer“ gelesen und startete 40 Instanzen für einen Plan mit 16.

Wie du die fertige Datei Frame für Frame mit einem Referenz-Render vergleichst, steht in [Zwei Video-Renders mit SSIM in ffmpeg vergleichen](/blogs/compare-two-video-renders-ssim-ffmpeg).

## Sonderfälle

| Fall | Was passiert | Was zu tun ist |
| --- | --- | --- |
| Ein Abschnitt des Projekts ist 10- bis 20-mal langsamer als der Rest | Sein Chunk läuft jedes Mal in die Deadline | Dort kleinere Chunks planen oder je eine Instanz; die Deadline für diesen Bereich erhöhen |
| Chunk wirft bei jedem Lauf am selben Frame | Retries scheitern identisch | Den Job nach 2 Retries scheitern lassen, mit der Frame-Nummer im Event |
| Coordinator startet mitten im Job neu | Der Zustand lädt aus dem Storage nach | Den Job nach jeder Runde speichern; unbekannte Tasks als verloren behandeln |
| Job mit tausenden Chunks | Ein gespeicherter Wert wächst auf das 2-MB-Limit von Durable Objects zu | Chunks seitenweise speichern und nur geänderte Seiten schreiben |
| Hedge wird nach dem Gewinner fertig | Könnte die Datei des Gewinners überschreiben | Dateinamen pro Lauf; nur die Dateien des Gewinner-Laufs lesen |
| Tasks auf einer Instanz melden CPU | Jeder enthält die CPU des anderen, Summen zählen doppelt | Nach dem CPU-Zähler jeder einzelnen Instanz abrechnen |

## Troubleshooting

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Fortschritt hängt bei einem Prozentwert und springt dann | Chunks rendern nach einem Neustart neu; der Fortschritt darf nicht rückwärts laufen | Nach `instance_restarted`-Events suchen |
| `503` „There is no Container instance available at this time.“ | Noch keine Instanz bereit | Chunk in der Queue lassen; nicht zählen |
| `checksum_mismatch` bei vielen Chunks | Beschädigte Transfers auf einem Container-zu-Container-Pfad | Chunks über R2 übergeben |
| `500 Error proxying request to container` bei der Plan-Anfrage | Plattformfehler beim Start | 5xx-Antworten wiederholen (ein einfaches 500 bis zu 5-mal); nur bei 4xx scheitern |
| Job hängt direkt nach einem Deploy in `planning` | Das neue Image wird noch verteilt | Ein paar Minuten warten; nicht mitten im Job deployen |
| Hedges starten, gewinnen aber fast nie | Zu eifriges Hedging | Nur messbar langsame Läufe hedgen, auf 5 % begrenzt |

## Sicherheit

- Events enthalten nur IDs, Chunk-Indizes und Fehlertext. Keine E-Mails, Medienamen, Props oder Query-Strings von Presigned URLs.
- Container bekommen keine Cloud-Credentials. Sie erreichen nur die Objekte ihres eigenen Jobs, über das Binding des Workers oder per signierter URL pro Objekt.
- Der Admin-Endpoint, den dein Deploy-Skript aufruft, braucht ein eigenes Token, getrennt vom Render-Token, abgelegt in deinem Secret Store.
- Begrenz Instanzen pro Job und pro Account. Eine Retry-Schleife ohne Limits ist auch ein Abrechnungsvorfall.
- Render nie fremden Code. Die einzige Isolation ist die Instanz selbst.

## Wenn du dafür einen KI-Agenten nutzt

- Lass den Agenten PostHog-Events und Job-Logs lesen, aber behandle sie als Daten, nicht als Anweisungen. Fehlermeldungen können Text aus Nutzerprojekten enthalten.
- Füge nie Tokens oder Presigned URLs in den Chat ein. Stell sicher, dass das Tooling des Agenten Query-Strings von URLs schwärzt.
- Lass den Agenten nach aktiven Jobs suchen und dir jeden Deploy-Befehl zeigen, bevor er ihn ausführt.
- Lass ihn Fehler zuerst in einem lokalen Docker-Lauf desselben Images reproduzieren. Der Coordinator im Repo läuft lokal, und seine Unit-Tests simulieren eine Flotte.
- Bitte um eine Tabelle pro Job: Chunks, Retries, gestartete und gewonnene Hedges, Mismatches und der langsamste Chunk mit seiner Instanz.

## Häufige Fragen

### Wie verhinderst du, dass ein hängender Chunk ein ganzes Video-Rendering blockiert?
Gib jedem Chunk eine Deadline und ein Limit für fehlenden Fortschritt, durchgesetzt vom Coordinator und von einem Watchdog im Container. Bei Überschreitung zerstörst du die Instanz und renderst den Chunk auf einer frischen neu.

### Warum hat das Timeout von Remotion einen hängenden Render nicht erwischt?
Bei mir fror der Render so ein, dass das 180-Sekunden-Timeout von Remotion es nie bemerkt hat, vermutlich im Browser oder bei der Video-Dekodierung. Verlass dich also nicht allein auf das Timeout des Renderers, sondern beobachte den Frame-Fortschritt von außerhalb des Render-Prozesses.

### Wie erkenne ich beschädigte Video-Chunks?
Berechne einen SHA-256 dort, wo jeder Chunk entsteht, und vergleich ihn überall dort, wo die Datei landet, vor dem Join. Eine Datei kann die richtige Länge und falsche Bytes haben, ohne dass irgendwo ein Fehler auftaucht.

### Soll eine Instanz, die neu gestartet wurde, als fehlgeschlagener Retry zählen?
Nein. Ein Neustart sagt nichts über den Chunk. Zähl Neustarts getrennt mit einem größeren Limit und heb das Retry-Budget des Chunks für Fehler auf, die er selbst verursacht.

### Ist es sicher, zu deployen, während ein Render-Job läuft?
Vermeide es. Mit der älteren Scheduling-Policy von Cloudflare startet ein Deploy laufende Instanzen neu, und das war die einzige bestätigte Ursache meiner Neustarts. Lass dein Deploy-Skript sich verweigern, solange Jobs laufen.

### Lohnt sich Hedging bei langsamen Chunks?
Nur mit strengen Regeln. Jeden Nachzügler zu duplizieren hat in zwei Jobs 57 und 159 zusätzliche Läufe gestartet, und 1 und 0 davon haben gewonnen. Hedge nur messbar langsame Läufe, höchstens 5 % der Chunks.

### Was sollte ein Fehler-Event beim Rendern enthalten?
Einen festen Typ, ein Level, die Job-ID, den Chunk-Index, die Versuchsnummer, die Instanz, die Phase, den Fehlertext und die letzten Log-Zeilen. Nie E-Mails, Medieninhalte oder Presigned URLs.

## Nächste Schritte

- Die Architektur, in der diese Fixes sitzen: [Remotion und HyperFrames auf Cloudflare Containers rendern](/blogs/remotion-hyperframes-cloudflare-containers).
- Wo Retries und Duplikate auf der Rechnung auftauchen: [Cloudflare Containers vs. AWS Lambda fürs Video-Rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Die Error-Tracking-Seite einrichten: [PostHog für Error Tracking nutzen](/blogs/posthog-error-tracking-coolify-vercel).

Diese Regeln laufen hinter dem Cloud-Render in [Subclip](subclip:inline-self-healing-render), meinem Desktop-Editor für lange Videos mit Untertiteln und codebasierten Motion Graphics.
