---
title: Next.js-Bilder und Assets mit Wrangler aus Cloudflare R2 auf deiner eigenen Domain ausliefern
seoTitle: Next.js-Bilder aus Cloudflare R2 ausliefern (Wrangler)
description: Hänge einen R2-Bucket an deine Domain, lade versionierte Dateien mit wrangler hoch, nutze sie per next/image und liefere _next/static optional übers CDN aus.
category: Deployment
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 custom domain nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, r2 eigene domain, r2 cors]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip nimmt Produkt-Walkthroughs auf und schneidet sie. Praktisch, wenn du einen kurzen Clip von einem Deploy oder CDN-Check mit deinem Team teilen willst.
rankizzBlurb: Rankizz trackt, wie deine Guides in der KI-Suche ranken und zitiert werden. So siehst du, ob ein technischer Post wie dieser gefunden wird.
---

Du kannst Next.js-Bilder und statische Assets aus einem Cloudflare-R2-Bucket auf deiner eigenen Domain ausliefern, zum Beispiel `cdn.example.com`. Dafür brauchst du einen öffentlichen Bucket, eine Custom Domain, `images.remotePatterns` in der `next.config` und `wrangler` für die Uploads. Ich nutze das bei zwei Next.js-Apps auf Coolify. Die erste ist eine kleine Seite, die nur Bilder übers CDN braucht. Die zweite liefert zusätzlich ihre `_next/static`-Dateien aus R2 aus.

Der Post deckt beide Stufen ab. Stufe eins ist das einfache Setup, das die meisten Apps brauchen. Stufe zwei ist das `assetPrefix`-Muster: mehr Arbeit und schärfere Kanten. Du brauchst einen Cloudflare-Account, bei dem das DNS deiner Domain auf Cloudflare liegt, dazu Node.js und eine bestehende Next.js-App.

![Diagramm: Stufe eins, Bilder: wrangler r2 object put --remote lädt einen versionierten Namen mit Immutable-Cache-Header in den R2-Bucket my-bucket, ausgeliefert über die eigene Domain cdn.example.com, die next/image in remotePatterns erlaubt. Ohne --remote landet die Datei im lokalen Simulator und die öffentliche URL liefert 404. Stufe zwei, _next/static mit assetPrefix: Der Docker-Build schreibt ein Manifest mit Pfad, SHA-256 und MIME, lädt nach releases/<release>/_next/static hoch, prüft Bytes, MIME, CORS und einen Cache-HIT und liefert dann das Image mit assetPrefix auf dem Release-Präfix aus. Schlägt die Prüfung fehl, scheitert der Deploy und die alte Version läuft weiter. Alte Releases werden nie gelöscht, Rollback heißt also neu deployen.](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## Die kurze Antwort

1. Bucket anlegen und eine Custom Domain daran hängen.
2. Dateien mit `wrangler r2 object put ... --remote` hochladen, mit versioniertem Dateinamen und unveränderlichem Cache-Header.
3. Den CDN-Host in `images.remotePatterns` erlauben.
4. Die öffentliche URL mit `curl` prüfen.

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

Der häufigste Fehler: `--remote` vergessen. Dazu mehr in Schritt 3.

## Umgebung

| Posten | Wert |
| --- | --- |
| Next.js | 16 (App Router) |
| Node.js | 22 oder neuer |
| Wrangler | v4, mit `npx` gestartet |
| Storage | Cloudflare R2, öffentlicher Bucket auf einer Custom Domain |
| Hosting | Coolify (Railpack oder Dockerfile) |
| Platzhalter | `my-bucket`, `cdn.example.com`, `app.example.com`, `<ZONE_ID>` |

## Stufe eins: öffentlicher Bucket und Custom Domain

### 1. Einloggen und Bucket anlegen

Wrangler loggt sich per OAuth im Browser ein. Dafür muss also kein API-Token auf deinem Laptop liegen.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami` sollte deinen Account anzeigen, `bucket list` den `my-bucket`. Siehst du nichts, bist du im falschen Account eingeloggt.

### 2. Custom Domain anhängen

Die Domain muss eine Zone im selben Cloudflare-Account sein wie der Bucket. In der Cloudflare-Doku steht der Weg über das Dashboard (Bucket, Settings, Custom Domains, Add), und die CLI macht dasselbe:

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` und `--zone-id` sind Pflicht. Laut Wrangler-Referenz steht `--min-tls` ohne Angabe auf 1.0, deshalb setze ich 1.2 ausdrücklich. Warte, bis der Domain-Status im Dashboard auf Active steht. Hängt er bei Initializing, gibt es im Dashboard die Aktion Retry connection.

Nimm eine Custom Domain, nicht die `r2.dev`-URL. Laut Cloudflare ist `r2.dev` rate-limitiert und für Entwicklung gedacht. WAF-Regeln, Caching und Zugriffskontrollen funktionieren nur auf einer Custom Domain.

### 3. Mit `--remote` hochladen

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote` ist wichtig. Nach meiner Erfahrung mit Wrangler v4 landet der Upload ohne das Flag im lokalen Simulator. Der Befehl sieht erfolgreich aus, und dann liefert die öffentliche URL 404, weil nichts im echten Bucket angekommen ist. Die Wrangler-Referenz dokumentiert `--local` und `--remote`, nennt aber keinen Default. Gib also immer `--remote` mit und erkenne das 404 als typisches Symptom.

Zwei Gewohnheiten halten die Caches ehrlich:

- Pack eine Version in den Dateinamen, zum Beispiel `-20261118a`.
- Schick einen unveränderlichen `Cache-Control`-Header mit einem Jahr Laufzeit.

Willst du ein Bild ändern, lade es unter neuem Namen hoch und erhöhe die Version im Code. Überschreibe nie eine Datei, die Browser und Cloudflare vielleicht schon ein Jahr lang cachen.

### 4. Mit curl prüfen

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

So sieht die Ausgabe aus, wenn alles passt:

```text
200 image/webp <size>B
```

Bei `404` ging der Upload in den Simulator, oder der Key stimmt nicht. Ist der Typ `application/octet-stream`, fehlt dir `--content-type`.

Custom Domains können den Cache von Cloudflare nutzen, aber laut Cloudflare werden standardmäßig nur bestimmte Dateitypen gecacht. Willst du wissen, was mit deinen Dateien passiert, führ `curl -sI` zweimal aus und lies den Header `cf-cache-status`.

### 5. CORS für Browser-Abrufe

Normale `<img>`-Tags brauchen kein CORS. Schriften, `fetch()` und alles, was mit `crossorigin` geladen wird, schon. Für öffentliche statische Dateien ohne Credentials reicht eine anonyme Nur-Lese-Regel.

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

Halte das getrennt vom CORS der eigenen API deiner App. Die Bucket-Regel steuert nur, wer öffentliche Dateien lesen darf. Für direkte Uploads aus dem Browser nimmst du Presigned URLs und eine Regel, die auch `PUT` erlaubt. Kombiniere das aber nicht gedankenlos mit der Regel für öffentliches Lesen.

### 6. Next.js den Host mitteilen

`next/image` lehnt Remote-Hosts ab, die du nicht eingetragen hast.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

Bau die URLs dann über einen kleinen Helper, damit die Version an einer einzigen Stelle liegt.

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

Liest du den Host aus einer Env-Variable (`MY_CDN_URL`), denk daran: Alles, was der Browser braucht, muss zur Build-Zeit vorhanden sein. In meinen [Notizen zur Migration von Vercel zu Coolify](/blogs/move-nextjs-from-vercel-to-coolify) steht, wie Coolify Build-Zeit- und Laufzeit-Variablen trennt.

Das ist das ganze einfache Setup. Die meisten Apps können hier aufhören.

## Stufe zwei: `_next/static` übers CDN ausliefern

Mach das nur mit gutem Grund, etwa um statischen Traffic von deinem App-Server zu nehmen. Next.js unterstützt es über `assetPrefix`. Laut Doku nutzt Next.js das Präfix dann für das JS und CSS, das es aus `/_next/` lädt, und du hostest den Inhalt von `.next/static/` als `_next/static/` auf dem CDN. Außerdem steht dort, dass du den Rest von `.next` nicht hochladen sollst.

Ich fahre das bei der größeren meiner beiden Apps. Das sind die Regeln, bei denen ich gelandet bin.

### Pfade mit Release-Präfix

Statt Dateien unter `_next/static/...` abzulegen, lade ich jeden Build unter einem eigenen Präfix hoch:

```text
releases/<release>/_next/static/chunks/<hash>.js
```

und setze `assetPrefix` auf `https://cdn.example.com/releases/<release>`. Jede Datei geht mit ihrem MIME-Typ und dem unveränderlichen Cache-Header raus. Der Upload löscht nie alte Releases.

Damit bekommst du Rollbacks fast geschenkt. Für einen Rollback deployst du einfach das vorherige Image. Sein HTML zeigt auf das eigene Release-Präfix, und diese Dateien sind noch da.

### Ein Manifest mit SHA-256

Schreib beim Build ein Manifest, das jede Datei auflistet: Pfad, SHA-256, MIME-Typ. Uploader und Verifier lesen beide daraus.

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Publish und Verify im Docker-Build

Der Schritt zum Veröffentlichen und Prüfen läuft im Build. Schlägt ein Upload fehl, schlägt das Deployment fehl, und die alte Version läuft weiter. In meinem Dockerfile läuft er im Build-Schritt. Der Upload braucht zur Build-Zeit Zugangsdaten. Gib sie als reine Build-Werte mit und halte sie aus dem finalen Image heraus.

Mein Verifier holt die echten öffentlichen Dateien, vergleicht die Bytes mit dem Manifest, prüft MIME-Typen und anonymes CORS und verlangt einen warmen Cloudflare-Cache-HIT. Hier eine gekürzte Version der Prüfung von Bytes und MIME-Typ:

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

Erwartete Ausgabe bei Erfolg:

```text
OK: <n> file(s)
```

Für den Cache-HIT-Check schickst du eine zweite Anfrage und liest `cf-cache-status`. Ob die erste Anfrage ein MISS ist, hängt von deinen Cache-Regeln ab. Deshalb verlange ich nur nach einer Warm-up-Anfrage ein HIT.

### Die Regeln, die wehtun

- **Stell das Präfix nie um, bevor die passenden Assets hochgeladen sind.** Zeigt das Produktions-HTML auf ein Präfix, das es noch nicht gibt, lädt jede Seite ohne JS und CSS. Bau das Präfix aus dem Release, lade hoch, prüfe, und erst dann rolle das Image aus.
- **Lass keine Runtime-Env-Änderung eine gebaute App umbiegen.** Ich backe das CDN-Präfix in eine kleine JSON-Datei im Image, und mein Start-Skript liest sie. So kann eine geänderte Env-Variable einen alten Build nicht auf ein anderes Release zeigen lassen.
- **Die Content-Security-Policy muss den exakten CDN-Origin erlauben**, für Skripte, Styles, Schriften und Verbindungen. Nimm den vollen Origin `https://cdn.example.com`, keinen Wildcard.
- **Web Worker laden nicht cross-origin.** Worker-Einstiegsskripte müssen auf dem Origin deiner App bleiben. In Webpack ist das `output.workerPublicPath = '/_next/'`.
- **`assetPrefix` deckt `public/` nicht ab.** Das sagt die Next.js-Doku. Bei Dateien in `public/` musst du das Präfix selbst ergänzen, zum Beispiel über einen Helper wie `cdnAsset`.

## Sonderfälle

| Situation | Was passiert | Was du tun solltest |
| --- | --- | --- |
| Bild unter gleichem Namen überschrieben | Browser und Edge behalten die alte Kopie bis zu einem Jahr | Unter neuem, versioniertem Namen hochladen |
| Ohne `--remote` hochgeladen | Nur im lokalen Simulator, öffentliche URL liefert 404 | Mit `--remote` wiederholen |
| Neues Release deployt, bevor der Upload fertig war | HTML verweist auf fehlende Dateien | Im Build veröffentlichen und prüfen, vor dem Rollout |
| Auf das vorherige Image zurückgerollt | Klappt, wenn die alten Release-Präfixe noch existieren | Im Uploader nie alte Releases löschen |
| Worker-Skript auf dem CDN-Origin | Browser blockt den Cross-Origin-Worker | Worker auf dem App-Origin lassen |
| CDN-Origin fehlt in der CSP | Skripte und Schriften werden blockiert | Exakten Origin zu den passenden Direktiven hinzufügen |
| Assets in `public/` | Kommen weiter vom App-Origin | Diese URLs selbst mit Präfix versehen |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `curl` liefert 404 nach erfolgreichem `put` | Upload ging in den lokalen Simulator | `--remote` ergänzen und erneut hochladen |
| `next/image`-Fehler wegen nicht konfiguriertem Host | Host oder Pfad nicht in `remotePatterns` | `protocol`, `hostname` und `pathname` ergänzen |
| Custom Domain hängt bei Initializing | DNS oder Zonen-Status noch nicht bereit | Prüfen, ob die Zone im selben Account liegt, dann Retry connection nutzen |
| Download statt Anzeige, Typ ist `application/octet-stream` | Beim Upload kein `--content-type` | Mit dem richtigen Typ neu hochladen |
| Schriften scheitern mit CORS-Fehler | Keine CORS-Regel am Bucket | `wrangler r2 bucket cors set` mit dem Origin deiner App |
| Seite rendert nach dem Deploy ohne Styles | `assetPrefix` zeigt auf nicht hochgeladene Dateien | Image zurückrollen, hochladen und prüfen, dann neu deployen |
| `Refused to load the script` in der Konsole | CSP enthält den CDN-Origin nicht | Exakten Origin zu `script-src`, `style-src`, `font-src` hinzufügen |
| Worker startet nicht | Worker-URL zeigt aufs CDN | `workerPublicPath` auf den Pfad des App-Origins setzen |

## Sicherheit

Behalte Upload-Zugangsdaten auf deinem Rechner oder in den Secret-Einstellungen des Hosts. R2-Access-Keys gehören nie in Client-Code, nie in eine `NEXT_PUBLIC_`-Variable und nie ins Image. Markiere den Key für einen Build, der Assets veröffentlicht, in Coolify als Build-only und nimm lieber ein Token, das auf einen Bucket beschränkt ist und nur Schreibrechte hat. Öffentliche Buckets sind öffentlich: Lade nichts hoch, was ein Fremder nicht öffnen dürfen soll. Halte `.env*`-Dateien aus dem Docker-Kontext und aus `.next/standalone` heraus. Landet ein Key doch mal in einem Log oder Chat, rotiere ihn.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben.
- Lass ihn destruktive Befehle (Objekte oder Buckets löschen, DNS-Änderungen, erzwungene Deploys) vorher zeigen und auf deine Freigabe warten.
- Gib ihm minimale Rechte: ein eingeschränktes API-Token und zuerst einen Staging-Bucket.

## Häufige Fragen

### Brauche ich `assetPrefix`, um R2 für Bilder zu nutzen?

Nein. Bilder über `next/image` brauchen nur `images.remotePatterns` und einen öffentlichen Bucket auf einer Custom Domain. `assetPrefix` ist nur für die Build-Dateien in `_next/static`.

### Warum liefert meine öffentliche URL nach `wrangler r2 object put` ein 404?

Nach meiner Erfahrung mit Wrangler v4 hat der Befehl in den lokalen Simulator geschrieben, weil `--remote` fehlte. Ergänz `--remote` und lade erneut hoch.

### Soll ich die `r2.dev`-URL nutzen?

Nur für die Entwicklung. Laut Cloudflare ist sie rate-limitiert und hat weder WAF noch Caching oder Zugriffskontrollen. Nimm in Produktion also eine Custom Domain.

### Verschiebt `assetPrefix` auch Dateien aus `public/`?

Nein. Laut Next.js-Doku beeinflusst `assetPrefix` `public/` nicht, du ergänzt das CDN-Präfix also selbst.

### Wie rolle ich ein Release zurück, das ein CDN-Präfix nutzt?

Deploye das vorherige Image. Solange du alte Release-Präfixe nie löschst, liegen seine Assets noch auf dem CDN.

## Nächste Schritte

Ziehst du eine Seite von Vercel um, starte mit [meinem Umzug von Next.js von Vercel zu Coolify](/blogs/move-nextjs-from-vercel-to-coolify) und richte dann einen [Healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) ein, damit ein schlechtes Release nie Traffic bekommt. Willst du außerdem eine kurze Demo des Ergebnisses veröffentlichen, kann [Subclip](subclip:inline-cdn-walkthrough) einen Walkthrough aufnehmen und mit dem KI-Editor kürzen. Für einen Endpunkt für Agenten in derselben App lies [wie du deinen eigenen MCP-Server in Next.js auf Coolify deployst](/blogs/deploy-mcp-server-nextjs-coolify).
