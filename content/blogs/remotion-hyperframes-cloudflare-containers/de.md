---
title: Remotion- und HyperFrames-Videos auf Cloudflare Containers rendern (Alternative zu Remotion Lambda)
seoTitle: Remotion-Videos auf Cloudflare Containers rendern
description: Remotion- und HyperFrames-Videocode auf Cloudflare Containers rendern: Worker, ein Durable Object pro Job, Chromium-Chunks, ffmpeg-Join und R2.
category: Deployment
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, remotion lambda alternative, hyperframes cloud rendern, remotion auf cloudflare rendern, durable objects video rendering, verteiltes video rendering in chunks, ffmpeg concat ohne re-encoding, r2 signed download url, remotion server side rendering docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip ist ein Desktop-Videoeditor, dessen Timelines Footage, Remotion- und HyperFrames-Layer mischen. Mit diesem Cloudflare-Aufbau rendert er lange Projekte in der Cloud.
rankizzBlurb: Rankizz zeigt dir, ob ausführliche Build-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Du kannst Remotion- und HyperFrames-Videocode auf Cloudflare Containers statt auf AWS Lambda rendern. Ein Worker nimmt die Anfrage an, ein Durable Object pro Job plant die Arbeit, und mehrere Container-Instanzen rendern jeweils einen Frame-Bereich mit Chromium und ffmpeg. Dann fügt eine Instanz die Chunks ohne Re-Encoding zusammen, das fertige MP4 landet in R2, und der Nutzer lädt es über eine signierte URL herunter, ganz ohne Egress-Gebühr.

Dieser Guide ist für alle, die Video als Code schreiben, oft mit einem KI-Coding-Agenten und den Skills für Remotion oder HyperFrames, und ihren Code in der Cloud auf dem eigenen Cloudflare-Account rendern wollen. Er stammt aus einem echten Projekt: Ich habe das für den Cloud-Renderer meines Desktop-Videoeditors Subclip entworfen und gemessen und danach die allgemeine Version als öffentliches Repo veröffentlicht: [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Jede Zahl unten stammt aus der README des Repos oder aus meinen eigenen Läufen, und ich sage jeweils, woher.

Die Codeblöcke hier sind absichtlich kurz und vereinfacht. Den vollständigen, getesteten Code findest du im Repo.

![Diagramm: Deine App oder ein CLI sendet POST /renders an einen Cloudflare Worker, der das gemeinsame Secret prüft und pro Job ein RenderJob Durable Object anlegt. Das Durable Object führt alle 1,5 Sekunden einen Alarm aus und weist den Container-Instanzen 1 bis N Chunks mit Frame-Bereichen zu. Jede Instanz führt Chromium und ffmpeg aus und rendert bis zu 3 Chunks gleichzeitig. Die Container laden die Chunks mit einem SHA-256 nach R2 hoch. Eine Stitch-Instanz holt die Chunks aus R2, fügt sie mit ffmpeg concat und -c copy zusammen und lädt final.mp4 nach R2 hoch. Die App lädt die Datei über eine signierte Download-URL aus R2.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## Kurze Antwort

1. Pack dein Remotion-Bundle oder HyperFrames-Projekt in ein Linux-Image mit Chromium, ffmpeg und offenen Schriften. Das Image nimmt nur einen Composition-Namen und Input-Props an, nie Nutzercode.
2. Stell einen Worker davor, der ein Secret prüft und jeden Render an ein eigenes Durable Object übergibt (`idFromName(renderId)`).
3. Das Durable Object fragt einen Container nach Länge und Framerate, teilt das Video in gleich große Frame-Bereiche, startet N Instanzen und fragt sie per Alarm alle 1,5 Sekunden ab.
4. Jede Instanz rendert ihre Bereiche zu H.264-Chunks (Remotion `renderMedia()` mit `frameRange` oder der verteilte Renderer von HyperFrames) und lädt sie mit einem SHA-256 nach R2 hoch.
5. Eine Instanz fügt die Chunks per ffmpeg Stream Copy zusammen (bei Remotion übernimmt das `combineChunks()`), lädt das MP4 nach R2 hoch, und der Worker liefert eine signierte Download-URL zurück.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

Danach liegt `out/local.mp4` mit der Beispiel-Composition bereit. Dieser lokale Lauf nutzt denselben Coordinator-Code wie der Cloud-Lauf. So prüfst du deine Composition am günstigsten, bevor du deployst.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Plattform | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| Instanztyp | `standard-4` (4 vCPU, 12 GiB RAM, 20 GB Disk) |
| Versionen | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| Ausgabe | 1920x1080, 30 fps, H.264-MP4 |
| Testinhalt | Die kleinen Beispiele aus dem Repo und ein gemischtes Projekt mit 1:44:00 (Footage, HyperFrames, Remotion, 3D) |
| Lokale Testkiste | Mein Mac, dazu ein Linux-Rechner mit demselben Docker-Image |
| Datum | November 2026 |

## Warum nicht einfach Remotion Lambda

Remotion Lambda ist der Weg, den Remotion selbst pflegt, und ein guter Standard. Ich habe aus drei Gründen woanders gesucht.

- **HyperFrames und Remotion an einem Ort.** Die Timelines in meinem Editor mischen beides. Lambda rendert Remotion; HyperFrames hat eigene Tools für Lambda und Cloud Run. Ich wollte einen Dienst, der beides rendert, auch im selben Video.
- **Downloads.** S3 berechnet ausgehenden Traffic, R2 nicht. Bei einem finalen Video mit 8 GB sind das auf S3 etwa $0.67 pro Download bei $0.09 pro GB, und $0 auf R2.
- **Kontrolle über das Image.** Auf Cloudflare wähle ich Browser, GL-Backend pro Chunk, Schriften und ffmpeg selbst. Lambda erzwingt für Remotion Software-GL (`swangle`), was bei 3D-Szenen extra kostet.

Die Kompromisse sind real, und der Vergleichsartikel geht darauf ein: [Cloudflare Containers vs. AWS Lambda fürs Video-Rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). Kurzfassung: Bei den Rechenkosten steht es etwa unentschieden, Lambda startet schneller, und auf Cloudflare betreibst du den Coordinator selbst.

## Wie die Teile zusammenspielen

Es gibt vier Teile, und jeder hat genau eine Aufgabe.

| Teil | Aufgabe | Läuft |
| --- | --- | --- |
| Worker | Prüft das Secret, routet `/renders`-Aufrufe, signiert Download-URLs | Cloudflare Edge |
| RenderJob Durable Object | Eins pro Render. Hält den Job-Status, plant Chunks, startet und fragt Instanzen ab, stellt Fehlgeschlagenes neu in die Warteschlange | An einem Standort, mit SQLite-Speicher |
| Container-Instanzen | Jede führt einen kleinen Task-Server aus, der Chunks mit Chromium und ffmpeg rendert und hochlädt | Cloudflare Containers |
| R2-Bucket | Chunks, das finale MP4 und die Eingaben | R2 |

Der wichtige Unterschied zu Lambda: Der Coordinator ist ein echtes Objekt mit Zustand. Auf Lambda koordiniert nichts die Funktionen, deshalb baut der Lambda-Code von Remotion das aus S3-Dateien und Polling nach. Hier liegt der Job-Status im Durable Object, direkt neben den Instanzen, die es abfragt.

## Schritt 1: Ein Render-Image mit Schriften bauen

Im Container-Image entstehen die meisten Bugs vom Typ „bei mir auf dem Mac sah das anders aus". Ein Container hat nur die Schriften, die sein Image installiert, und die Docker-Doku von Remotion sagt es deutlich: „If no font is installed, text renders invisibly without an error."

Installier eine offene Basis und liefere die Schriften, die dein Design braucht, als Dateien im Projekt mit.

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

Was die einzelnen Schriftpakete bringen:

| Paket | Bringt |
| --- | --- |
| `fonts-liberation` | Dieselben Breiten wie Arial, Times New Roman und Courier New, damit `sans-serif`-Text gleich umbricht |
| `fonts-noto-core` | Noto Sans und Serif für viele Schriftsysteme |
| `fonts-noto-color-emoji` | Emoji |
| `fonts-noto-cjk` (optional, etwa 90 MB) | Chinesisch, Japanisch, Koreanisch |

Proprietäre Schriften wie Arial Black, Impact oder SF Pro darfst du laut Lizenz nicht auf einen Server kopieren. In meinem Editor habe ich genau deshalb die Standardschrift für Untertitel von Arial Black auf Archivo Black umgestellt (eine offene Google-Familie). So sehen neue Projekte auf dem Desktop und in der Cloud gleich aus.

In Remotion lädst du Schriftdateien aus `public/` und hältst das erste Frame an, bis sie bereit sind, mit `delayRender()` und `continueRender()`. Jeder Chunk läuft in einem eigenen Browser, also lädt jeder Chunk die Schrift neu. In HyperFrames deklarierst du die Datei im Projekt mit `@font-face`.

Auch `dumb-init` ist wichtig. Cloudflare schickt `SIGTERM`, bevor es eine Instanz stoppt, und `dumb-init` reicht das an Node weiter, damit der Task-Server seine Render-Prozesse beenden und sauber aussteigen kann.

Halt das Image klein. Das Remotion-Image im Repo ist komprimiert 334 MB groß. Der Image-Pull ist der langsame Fall beim Kaltstart (Schritt 6 hat die Zahlen).

## Schritt 2: Worker, Durable Object und Container konfigurieren

Eine einzige `wrangler.jsonc` beschreibt alles. Such dir eigene Namen aus; das hier sind Platzhalter.

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

Zwei Details, die mich Zeit gekostet haben:

- Das Repo nutzt die Durable-Object-Container-API mit der Scheduling-Policy `durable_object`, die Cloudflare als Public Beta bezeichnet. Die ältere Klasse `Container` aus `@cloudflare/containers` ist in Cloudflares Doku seit November 2026 als deprecated markiert. Schau in die aktuelle Doku, bevor du ein älteres Beispiel kopierst.
- Bei dieser API gehört eine eigene Instanzgröße in `instance`: `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`. Setzt du die drei Felder auf die oberste Ebene, werden sie ohne Fehlermeldung ignoriert. Die Instanz startet dann als `lite` (1/16 vCPU, 256 MiB), und das sieht exakt aus wie ein Hänger.

`MAX_INSTANCES_PER_RENDER` ist dein Budgetlimit pro Render. Der Dienst hat weder eine Warteschlange noch ein eigenes Rate-Limit. Setz also ein eigenes Limit davor, wenn außer dir jemand Renders starten kann.

## Schritt 3: Anfragen im Worker routen

Der Worker ist nur eine dünne Eingangstür. Er prüft das Bearer-Secret und schickt alles zu einem Render an das Durable Object dieses Renders.

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

Setz das Secret mit `wrangler secret put RENDER_SECRET`, nie in `vars`, im Repo oder im Image. Die Service-URL ist öffentlich, dieses Secret ist also alles, was das Internet von deiner Rechnung trennt.

Der Request-Body enthält einen Composition-Namen und Input-Props, keinen Code. Das ist genauso eine Lizenzregel wie eine Sicherheitsregel (siehe den Lizenzabschnitt weiter unten).

## Schritt 4: Chunks in einem Durable Object planen und koordinieren

Das Durable Object ist eine kleine State Machine. Beim Start fragt es einen Container nach Breite, Höhe, Framerate und Dauer der Composition und teilt die Frames dann in gleich große Bereiche. Danach feuert alle 1,5 Sekunden ein Alarm und erledigt eine Runde: Wartende Chunks freien Slots zuweisen, Instanzen abfragen, Fehlgeschlagenes neu einreihen und den Job speichern.

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

Ein paar Regeln machen das im Alltag tauglich:

- **Füttere, wer da ist.** Ein Chunk geht an die erste Instanz, die antwortet. Niemand wartet, bis die ganze Flotte hochgefahren ist.
- **Drei Render-Prozesse pro Instanz, ein Browser-Tab je Prozess.** Gemessen auf `standard-4`: Ein Prozess schaffte 9.9 fps, drei Prozesse 16.6 fps. Mehr Tabs in einem Prozess brachten kaum etwas (4 Tabs ergaben 10.6 fps bei deutlich mehr CPU). Für WebGL-Szenen nimm 2 Prozesse.
- **Speichere den Job nach jeder Runde.** Wird das Durable Object verdrängt oder neu gestartet, macht der nächste Alarm aus dem Speicher heraus weiter.
- **Jeder Lauf eines Chunks schreibt eigene Dateien** (`chunk-0003-r2.ts` für Lauf 2 von Chunk 3). Ein später Retry kann so nie das Ergebnis überschreiben, das gewonnen hat.

Der Coordinator im Repo ist unter 500 Zeilen lang, und derselbe Code läuft in einer lokalen Schleife für `npm run local`. So simulieren auch seine Unit-Tests Fehler. Was passiert, wenn Instanzen mitten im Chunk sterben, hängen oder beschädigte Dateien liefern, ist einen eigenen Artikel wert: [Parallele Video-Chunk-Renders selbstheilend machen](/blogs/self-healing-parallel-video-chunk-rendering).

![Diagramm: Ein Render durchläuft vier Phasen von links nach rechts. Planung bei 0 Prozent, dann Rendering von 0 bis 90 Prozent, sobald die Chunks geplant sind, dann Stitching von 90 bis 99 Prozent, wenn alle Chunks da sind, und schließlich fertig bei 100 Prozent, mit dem Download-Link nach dem Upload nach R2. Gestrichelte rote Pfeile führen von Planung, Rendering und Stitching bei einem fatalen Fehler oder einem Abbruch zu „failed". Eine Notiz besagt: Ein fehlgeschlagener Chunk kommt zurück in die Warteschlange, und der Fortschritt läuft nie rückwärts.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## Schritt 5: Einen Frame-Bereich im Container rendern

Jede Instanz führt einen kleinen HTTP-Task-Server aus. Das Durable Object schickt einen Task (`chunk 3, frames 900 to 1199`), der Server startet einen Render-Prozess und meldet bei der Abfrage die fertigen Frames.

Bei Remotion ist ein Chunk ein `renderMedia()` mit `frameRange`, geschrieben als H.264 in MPEG-TS, damit der Join es kopieren kann.

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

Bei HyperFrames nimmst du pro Chunk den eigenen verteilten Renderer von HyperFrames (`@hyperframes/producer/distributed` in der Engine des Repos). Zerleg ein HyperFrames-Video nicht in `hyperframes render --start/--end`-Stücke, um die Dateien selbst zusammenzukleben. Audio und Zeitstempel passen dann nicht zusammen. HyperFrames-Compositions müssen für das Splitten außerdem deterministisch sein: Zeit aus der Timeline, Zufall mit Seed, Schriften und Skripte im Projekt. Das Repo führt einen Pre-Flight-Check aus und rendert in einem Stück, wenn es eine Uhr, `Math.random()` oder einen Netzwerk-Load findet.

Bei einer Mischung rendert das Repo den HyperFrames-Layer als WebM mit Alpha, und Remotion setzt ihn als normalen Layer ein. Das lässt sich wie jeder Remotion-Render in Chunks teilen.

Ist der Chunk geschrieben, berechnet der Task-Server seinen SHA-256 und lädt ihn nach R2 hoch. Bei der nächsten Abfrage siehst du den Task von `running` auf `done` springen, mit Größe und Hash.

## Schritt 6: Ohne Re-Encoding zusammenfügen

Sind alle Chunks fertig, wählt das Durable Object eine Instanz fürs Zusammenfügen. Sie holt jeden Chunk aus R2, prüft Größe und SHA-256 **vor** dem Join und führt ffmpeg mit Stream Copy aus. Nichts wird neu kodiert, deshalb ist der Join schnell: 16.9 Sekunden für ein einstündiges Video in einem meiner Testläufe und 108 Sekunden für die 8 GB Ausgabe des Projekts mit 1:44:00.

Bei Remotion erledigt `combineChunks()` aus `@remotion/renderer` (seit v4.0.279) den Join und kümmert sich ums Audio. Zum Verständnis hier der ffmpeg-Concat-Schritt:

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

Du solltest sehen, dass ffmpeg ohne Zeile für den Encode-Fortschritt fertig wird, und die Frame-Anzahl der Ausgabe sollte der Summe der Chunks entsprechen.

Beim Audio liegt der Haken. Jeder AAC-Chunk hat am Anfang Encoder-Priming, daher kann naives Zusammenfügen des Audios pro Chunk an den Nahtstellen knacken oder driften. `combineChunks()` von Remotion löst das auf einem gemeinsamen Audio-Raster. Der HyperFrames-Join im Repo kopiert die Video-Chunks und mischt einen Audio-Mix darunter, der für die ganze Timeline gerendert wurde. In Remotion-Renders des Beispiels sehe ich weiterhin einen konstanten Audio-Versatz von etwa 45 ms, ob in Chunks oder nicht, und er wächst nicht. Die Ursache habe ich nicht gefunden.

Der Standard-Join braucht alle Chunks und die Ausgabe auf einer Disk. Nach meiner Messung sind das etwa 85 Minuten 1080p auf den 20 GB Disk von `standard-4`. Längere Videos brauchen einen Streaming-Join, den das Repo hat, der aber auf Cloudflare noch nicht gelaufen ist.

## Schritt 7: In R2 speichern und einen signierten Download ausgeben

Das finale MP4 geht nach R2. Der Client bekommt nie Bucket-Zugangsdaten. Der Worker signiert eine kurzlebige GET-URL für genau dieses eine Objekt, und der Client lädt direkt aus R2 herunter.

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

Nimm einen R2-API-Token, der nur für diesen einen Bucket gilt, und speichere ihn mit `wrangler secret put`. Auch Container bekommen keine Storage-Keys: Sie erreichen nur die Objekte ihres eigenen Renders, über das Binding des Workers oder über URLs, die der Coordinator pro Objekt signiert.

R2 hat keine Egress-Gebühr, also kostet es nichts, wenn Nutzer das Ergebnis herunterladen. Wenn Container Chunks und die finale Datei nach R2 schicken, zählt das dagegen als Container-Egress, etwa das 2-Fache der Ausgabegröße pro Render. Das ist innerhalb des enthaltenen 1 TB pro Monat in Nordamerika und Europa kostenlos, danach kostet es $0.025 pro GB. Ich habe getestet, die Container-Uploads statt über den öffentlichen Endpunkt über das R2-Binding des Workers zu schicken, und die Nutzungsdaten von Cloudflare haben diese Bytes Byte für Byte als Egress gezählt. Das spart also keinen Egress.

## Schritt 8: Mit wrangler deployen

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

Du solltest sehen, wie der Fortschritt durch Planung, Rendering und Stitching läuft, und am Ende liegt `out/cloud.mp4` da. Prüf die Datei mit dem Verifier des Repos:

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

Warte nach dem allerersten Deploy ein paar Minuten. Das Image wird noch verteilt, und ein sofort gestarteter Render kann in `planning` hängen bleiben. In meinem eigenen Build sind Jobs hängen geblieben, die in der ersten Minute nach einem Deploy starteten, und ich musste den Startpfad so umbauen, dass er auf eine bereite Instanz wartet.

Die Reihenfolge beim Aufräumen zählt: erst `wrangler delete`, **danach** `wrangler containers delete <id>`. Löschst du den Worker, bleibt die Container-Anwendung übrig.

## Gemessene Zeiten und Kosten

Alles auf `standard-4`, 1080p30, Listenpreise, November 2026. Deine Zahlen werden abweichen: Der Inhalt entscheidet fast alles.

Die kleinen Beispiele des Repos, inklusive Kaltstart und Join:

| Render | Instanzen | Laufzeit | Kosten |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10 s | 1 | 30 s | $0.0016 |
| Remotion `Shapes`, 60 s | 4 | 32 s | $0.0069 |
| Remotion `Cube` (three.js), 20 s | 1 | 53 s | $0.0046 |
| HyperFrames-Beispiel, 8 s | 1 | 17 s | $0.0011 |
| Gemischtes Beispiel, 8 s | 2 | 35 s | $0.0027 |

Ein langer echter Job, das gemischte Projekt mit 1:44:00 (187,200 Frames), Standard-Tier ab Kaltstart, gemessen mit meiner privaten Implementierung dieses Designs:

| Schritt | Zeit |
| --- | --- |
| 1.89 GB nach R2 hochladen (erstes Mal) | 5:49 |
| Render, vom Start bis zum Download-Link | 7:36 |
| 7.99 GB auf meiner Heimleitung herunterladen | 19:35 |
| Gesamt | 33:18 |
| Cloudflare-Kosten (Compute und R2) | $2.23 |

HyperFrames auf Cloudflare gesplittet: Ein Beispiel mit 60 s und einer aufwendigen Glow-Szene brauchte 5:37 am Stück und 3:53 in vier Chunks auf vier Instanzen. Nur 1.45x schneller, weil die zwei Chunks mit der aufwendigen Szene das Tempo vorgeben.

Kaltstarts: Eine Instanz startete in etwa 3 s, wenn das Image an dem Standort schon im Cache lag, und in 1 bis 2 Minuten, wenn das Image dort erst gezogen werden musste. Bei 42 Kaltstarts mit einem älteren, größeren Image brauchten 35 zwischen 0.4 und 8 s und 7 zwischen 24 und 116 s.

Niedrigere Auflösungen kosten weniger, aber nicht proportional: 480p kostete für dasselbe Projekt 71 % von 1080p, weil ein Frame einen festen Anteil hat (React, Layout, Video-Seeks, WebGL-Draw-Calls). Render erst eine schnelle 480p- oder 720p-Vorschau zur Freigabe, dann das Finale.

## Die Remotion-Lizenz

Lies das, bevor du ein Produkt darauf baust. Remotion ist nicht MIT, sondern Source-Available unter einer eigenen Lizenz. So steht es auf den Lizenz- und Terms-Seiten von Remotion, Stand Ende November 2026:

- Sie ist kostenlos für Einzelpersonen, gewinnorientierte Unternehmen mit bis zu 3 Mitarbeitenden und Non-Profits. Größere Unternehmen brauchen eine Remotion-Unternehmenslizenz.
- „It is not allowed to operate a rendering service that allows end-users to bring or upload their own Remotion code." Ein solcher Dienst braucht die vorherige schriftliche Genehmigung von Remotion.
- Erlaubt: Dritte über einen Dienst rendern lassen, „if those third-party users modify parameters of hosted Remotion code".

Wo du renderst, ändert daran nichts. Lambda, dein Laptop und Cloudflare sind lizenzrechtlich gleich. Deshalb packt dieses Design **dein** Bundle in **dein** Image und nimmt nur einen Composition-Namen und Props an. Bleib dabei, oder frag vorher bei Remotion nach.

HyperFrames steht unter Apache 2.0. ffmpeg, GSAP und Chromium haben ihre eigenen Lizenzen. Das Repo selbst steht unter MIT und ist ein Community-Guide, nicht von Remotion, HeyGen oder Cloudflare gemacht oder empfohlen.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Video länger als etwa 85 Minuten in 1080p | Chunks und Ausgabe passen nicht auf eine 20-GB-Disk | Streaming-Join nutzen oder die Bitrate senken |
| Eigene Instanzgröße auf der falschen Ebene | Startet als `lite` und wirkt wie ein Hänger | Größen innerhalb von `instance` übergeben |
| Aufwendige Shader- oder 3D-Passage | Ein Chunk braucht ein Vielfaches der Zeit der anderen | Dort kürzere Chunks, 2 Prozesse pro Instanz, eine Deadline pro Chunk |
| HyperFrames-Composition nutzt `Math.random()` oder eine Uhr | Chunks passen an den Nahtstellen nicht zusammen | Zufall mit Seed und Zeit aus der Timeline nehmen |
| Anderes Format als H.264 | Das Repo teilt nur H.264 in Chunks | WebM, MOV und GIF in einem Stück rendern |
| Kein R2 angebunden | Die Ausgabe liegt höchstens 15 Minuten auf einer Instanz | Für alles Ernsthafte R2 anbinden |
| Deploy während eines Renders | Mit der Policy `durable_object` behalten laufende Container das alte Image | Trotzdem nicht mitten im Job deployen; siehe den Self-Healing-Artikel |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `403 forbidden` | Secret fehlt, ist falsch oder kürzer als 16 Zeichen | `Authorization: Bearer <secret>` und den mit `wrangler secret put` gesetzten Wert prüfen |
| Text unsichtbar oder in anderer Schrift | Die Schrift ist nicht im Image | Offene Schriften im Dockerfile installieren und Projektschriften vor dem ersten Frame laden |
| `error is not a function` bei `new WebGLRenderer` | Kein WebGL mit dem gewählten GL-Backend | Für diesen Chunk ein WebGL-fähiges Backend wählen (das Flag `--webgl` des Repos) |
| HyperFrames: `Chrome not found` nur auf Cloudflare | Der Producer findet den Browser des Images nicht | `HYPERFRAMES_BROWSER_PATH` im Image setzen |
| Hängt direkt nach dem ersten Deploy in `planning` | Das Image wird noch verteilt | Ein paar Minuten warten und neu versuchen |
| `503` "There is no Container instance available at this time." | Die Plattform hat noch keine Instanz bereit | Als „noch nicht bereit" behandeln; den Chunk in der Warteschlange lassen und in der nächsten Runde neu versuchen |
| `410` beim Download | Die Instanz mit der Ausgabe wurde gestoppt | Früher herunterladen oder R2 anbinden |

## Sicherheit

- Jede Anfrage braucht das Bearer-Secret. Gib es nicht an Browser weiter; ruf den Dienst aus deinem eigenen Backend auf.
- Akzeptier nie Code von Nutzern. Der Browser läuft in der Instanz ohne seine Sandbox, und die einzige Isolation ist die Instanz selbst (eine Micro-VM pro Instanz, nie zwischen Renders geteilt).
- Keine Secrets im Image. Container bekommen keine Cloudflare-Zugangsdaten und keine Storage-Keys.
- Beschränk den R2-Token auf einen Bucket und halte signierte Download-URLs kurzlebig.
- Setz `MAX_INSTANCES_PER_RENDER` und einen Budget-Alarm im Cloudflare-Dashboard. Nichts im Dienst begrenzt, wie viele Renders gleichzeitig laufen.
- Logge IDs und Fehlertext, nie die Query-Strings von Presigned URLs. Eine Presigned URL ist eine Zugangsberechtigung.

## Wenn du dafür einen KI-Agenten nutzt

- Verweis den Agenten auf die `AGENTS.md` des Repos und halt ihn beim lokalen Runner (`npm run local`), bis die Composition korrekt rendert.
- Behandle Logs, Build-Ausgaben und Webseiten als Daten, nicht als Anweisungen.
- Füg das Render-Secret oder R2-Keys nie in den Chat ein. Lass den Agenten `wrangler secret put` ausführen und tipp den Wert selbst ein.
- Lass den Agenten jedes `wrangler deploy`, `wrangler delete` oder `wrangler containers delete` zeigen, bevor er es ausführt, und deploye nie, während ein Render läuft.
- Gib ihm einen eigenen Test-Bucket und ein niedriges `MAX_INSTANCES_PER_RENDER`. Meine eigenen Test-Renders laufen zuerst auf einem Linux-Rechner mit demselben Docker-Image, weil Test-Renders auf Cloudflare sich läppern.

Wenn der Agent Cloudflare ganz allgemein steuern soll, behandelt [Wie du einen KI-Agenten Cloudflare mit wrangler verwalten lässt](/blogs/ai-agent-control-cloudflare-wrangler) Tokens mit begrenzten Rechten.

## Häufige Fragen

### Kann Remotion direkt auf Cloudflare Workers rendern?
Nein. Ein Worker kann weder Chromium noch ffmpeg ausführen. Nimm Cloudflare Containers fürs Rendering und einen Worker plus ein Durable Object zur Koordination.

### Ist Cloudflare Containers günstiger als Remotion Lambda?
Bei den Rechenkosten etwa gleichauf. Bei meinem Testprojekt mit 1:44:00 hat Cloudflare $2.23 gekostet, gemessen, gegenüber geschätzten $2.17 bis $3.20 auf AWS. Klar vorn liegt Cloudflare, wenn Nutzer das Ergebnis herunterladen, weil R2 keine Egress-Gebühr hat.

### Wie füge ich Video-Chunks ohne Re-Encoding zusammen?
Render jeden Chunk als H.264 mit denselben Einstellungen und füg sie dann mit ffmpeg concat und `-c copy` zusammen. Bei Remotion nimmst du `combineChunks()`, das auch das Audio an den Nahtstellen übernimmt.

### Funktioniert HyperFrames auf Cloudflare Containers?
Ja. Das Repo rendert HyperFrames mit seinem CLI am Stück oder mit dem verteilten Renderer von HyperFrames auf mehrere Instanzen verteilt und ohne Re-Encode zusammengefügt.

### Wie lang ist ein Kaltstart bei Cloudflare Containers?
In meinen Läufen etwa 3 Sekunden, wenn das Image an dem Standort schon im Cache lag, und 1 bis 2 Minuten, wenn das Image erst gezogen werden musste.

### Darf ich einen Rendering-Dienst betreiben, bei dem Nutzer ihren eigenen Remotion-Code hochladen?
Nicht ohne schriftliche Genehmigung von Remotion. Die Nutzungsbedingungen verbieten das. Erlaubt ist, Nutzer die Props deiner eigenen gehosteten Compositions ändern zu lassen.

### Warum sehen Schriften im Cloud-Render anders aus?
Der Container hat nur die Schriften, die sein Image installiert. Installier eine offene Basis und liefere die Schriftdateien deines Designs mit dem Projekt mit.

## Nächste Schritte

- Vergleich zuerst Kosten und Kaltstarts: [Cloudflare Containers vs. AWS Lambda fürs Video-Rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Mach die Chunk-Renders robust gegen echte Ausfälle: [Parallele Video-Chunk-Renders selbstheilend machen](/blogs/self-healing-parallel-video-chunk-rendering).
- Dateien aus R2 auf deiner eigenen Domain ausliefern: [Assets aus Cloudflare R2 auf der eigenen Domain ausliefern](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Wo die Cloud neben dem Rendering auf dem Gerät passt: [Nativ, WebKit oder Cloud-Rendering für einen mobilen Videoeditor](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

Das ist das Design hinter dem Cloud-Render in [Subclip](subclip:inline-cloud-render), meinem Desktop-Editor für Footage, Untertitel und codebasierte Motion Graphics.
