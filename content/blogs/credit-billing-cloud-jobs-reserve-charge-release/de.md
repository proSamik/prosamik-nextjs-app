---
title: Cloud-Jobs mit Credits abrechnen (erst reservieren, bei Erfolg abbuchen, bei Fehlern kostenlos)
seoTitle: Cloud-Jobs mit Credits abrechnen: Reserve und Settle
description: Lange Cloud-Jobs per Credits abrechnen: Schätzung beim Start reservieren, HMAC-Token pro Job, signierter idempotenter Webhook, Fehler bleiben gratis.
category: Entwickler-Tools
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: credit abrechnung cloud jobs
keywords: [credits reservieren abrechnen, nutzungsbasierte credits, idempotenter webhook abrechnung, hmac job token, abbuchen bei erfolg, credit ledger postgres, limit paralleler jobs pro account, cloud rendering abrechnung, fehlgeschlagene jobs kostenlos]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Der Desktop-Videoeditor Subclip rechnet Cloud-Renders so ab: Credits werden reserviert, sobald du auf Render drückst, abgebucht wird nur, was ein fertiger Render verbraucht hat, und fehlgeschlagene Renders sind gratis.
rankizzBlurb: Rankizz zeigt dir, ob Abrechnungs- und Architektur-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP-Server.
---

Credit-Abrechnung für Cloud-Jobs funktioniert am besten in drei Schritten: Die geschätzten Credits reservierst du beim Start des Jobs, bei Erfolg buchst du die tatsächlichen Kosten ab (nie mehr als reserviert) und gibst alles Ungenutzte wieder frei. Fehlgeschlagene Jobs kosten den Nutzer nichts. Wer abbricht, zahlt nur die Rechenzeit, die der Job schon verbraucht hat.

Der Guide ist für alle, die lange laufende Arbeit gegen Credits verkaufen: Video-Renders, KI-Generierungen, Batch-Exporte, Builds. Du bekommst den kompletten Ablauf, ein generisches Postgres-Schema, die Reservierungs-Transaktion, ein kurzlebiges Job-Token für genau einen Job und einen Webhook-Handler, der auch bei doppeltem Aufruf sicher bleibt.

Er stammt aus einem echten Projekt: Cloud-Rendering für meinen Desktop-Videoeditor Subclip. Dort läuft ein Render auf Cloudflare Containers und dauert von Sekunden bis zu vielen Minuten. Der Code hier ist absichtlich vereinfacht, mit generischem Schema und Platzhalter-Namen. Alle Zahlen in diesem Beitrag sind nur Beispiele. Sagen wir, ein Job wird auf 10 Credits geschätzt. Das ist ein Beispiel, kein Preis.

![Diagramm: Die Desktop-App oben in der Mitte schickt Schritt 1, Job starten, an die Billing-API links. Die reserviert Credits im Credit-Ledger und gibt eine Job-ID plus ein kurzlebiges Job-Token zurück. In Schritt 2 schickt die App den Job samt Token an den Render-Service rechts, der das Token prüft. In Schritt 3 führt der Render-Service den Job auf Containern aus, die keine Nutzer-Keys kennen. In Schritt 4 ruft der Render-Service die Billing-API mit einem signierten, idempotenten Webhook auf. In Schritt 5 bucht die Billing-API die tatsächlichen Kosten ab und gibt den Rest im Credit-Ledger frei. Die App zeigt das Ergebnis als Münze mit Betrag.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## Die kurze Antwort

1. Wenn der Nutzer auf Start drückt, läuft eine einzige Datenbank-Transaktion: Account sperren, Guthaben und Anzahl aktiver Jobs prüfen, die Schätzung abziehen und eine Reservierungszeile für den Job einfügen.
2. Gib eine Job-ID zurück und ein kurzlebiges, per HMAC signiertes Token, das genau diesen einen Job benennt. Der Render-Service akzeptiert nur dieses Token. Container sehen nie Nutzer-Sessions oder Keys.
3. Wenn der Job fertig ist, schickt der Render-Service einen signierten Webhook mit Event-ID. Die Billing-Seite prüft die Signatur, speichert die Event-ID genau einmal und rechnet ab.
4. Abgerechnet wird mit einem einzigen abgesicherten Update: `min(actual, reserved)` abbuchen, den Rest erstatten, und das nur, wenn die Reservierung noch `held` ist. Bei einem Fehler wird 0 abgebucht. Bei Abbruch durch den Nutzer die verbrauchte Rechenzeit.
5. Zeig dem Nutzer eine Münze und den Betrag: reserviert, solange der Job läuft, abgebucht, wenn er fertig ist, 0, wenn er fehlgeschlagen ist.

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

Kommt hier keine Zeile zurück, wurde der Job schon abgerechnet. Dann antwortest du dem Webhook mit Erfolg und tust nichts.

## Worauf ich das laufen hatte

| Punkt | Wert |
|---|---|
| Billing-Seite | Eine Next.js-App mit Postgres; sie verwaltet Accounts, Credits, Job-Verlauf und den Webhook |
| Render-Seite | Ein Cloudflare Worker mit Durable Objects als Job-Koordinator, Cloudflare Containers erledigen die Arbeit |
| Storage | R2, nur über Presigned URLs erreichbar, die auf einen Job begrenzt sind |
| Client | Eine Electron-Desktop-App (Subclip) mit Render-Button und Liste des Render-Verlaufs |
| Signierung | HMAC SHA-256 über Web Crypto, läuft in Node und in Workers |
| Platzhalter hier | `app.example.com`, `render.example.com`, `MY_JOB_TOKEN_SECRET`, `MY_WEBHOOK_SECRET` |

Der Render-Service selbst, also ein Video auf viele Container aufzuteilen, ist ein eigenes Thema. Siehe [Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers) und [self healing parallel chunk rendering](/blogs/self-healing-parallel-video-chunk-rendering). In diesem Beitrag geht es nur ums Geld.

## Warum erst reservieren statt am Ende abbuchen

Am Ende abzubuchen klingt einfacher, hat aber zwei echte Probleme.

- **Dem Nutzer kann mitten im Job das Guthaben ausgehen.** Hat jemand 12 Credits und startet drei Jobs à 10, merkst du das erst, wenn die Arbeit erledigt ist. Entweder zahlst du die Kosten selbst oder du schiebst das Guthaben ins Minus.
- **Am Start abbuchen ist bei Fehlern unfair.** Buchst du die volle Schätzung beim Start ab und erstattest bei einem Fehler, sieht der Nutzer sein Geld gehen und wiederkommen. Erstattungen brauchen dieselbe sorgfältige Idempotenz, du hast also nichts gewonnen.

Eine Reservierung löst beides. Die Credits verlassen beim Start das verfügbare Guthaben, also kann niemand mehr Arbeit starten, als er bezahlen kann. Die endgültige Abbuchung wartet auf das tatsächliche Ergebnis. Der Nutzer sieht „10 reserviert, abgebucht nur bei Erfolg“ und nach einem Erfolg „7 abgebucht, 3 freigegeben“.

Die Reservierung ist eine Obergrenze, die du dem Nutzer zusicherst. Die Abbuchung ist darauf gedeckelt. Selbst wenn deine Schätzung zu niedrig war, zahlt der Nutzer nie mehr als die Zahl, der er zugestimmt hat.

## Schritt 1: Reservierungen in der Datenbank abbilden

Halte das Guthaben in der Account-Zeile und gib jeder Reservierung eine eigene Zeile. Ein generisches Schema:

```sql
-- migrations/001_credits.sql (generic, simplified on purpose)
CREATE TABLE accounts (
  id          bigint PRIMARY KEY,
  balance     integer NOT NULL CHECK (balance >= 0)
);

CREATE TABLE reservations (
  id          bigserial PRIMARY KEY,
  account_id  bigint NOT NULL REFERENCES accounts(id),
  job_id      text NOT NULL UNIQUE,
  amount      integer NOT NULL CHECK (amount > 0),
  charged     integer,
  status      text NOT NULL DEFAULT 'held', -- held | settled
  outcome     text,                         -- succeeded | failed | cancelled
  created_at  timestamptz NOT NULL DEFAULT now(),
  settled_at  timestamptz
);

CREATE INDEX reservations_active ON reservations (account_id) WHERE status = 'held';

CREATE TABLE processed_events (
  event_id    text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
```

Drei Entscheidungen sind hier wichtig:

- **Das Guthaben sinkt beim Reservieren.** Verfügbare Credits sind einfach `balance`. Du musst nicht in jeder Abfrage „Guthaben minus offene Reservierungen“ ausrechnen.
- **`job_id` ist eindeutig.** Ein Job kann eine Reservierung halten. Ein wiederholter Start-Request kann nicht doppelt reservieren.
- **`processed_events` hat die Event-ID als Primärschlüssel.** Das ist dein Speicher für Idempotenz-Keys. Die Datenbank verweigert ein zweites Insert, und das ist stärker als jede Prüfung im Code.

Nimm ganze Zahlen für Credits. Bruchteile eines Credits laden zu Rundungsfehlern zwischen Server, App und Beleg ein. Brauchst du feinere Abrechnung, mach den Credit kleiner.

## Schritt 2: In einer Transaktion reservieren

Die Start-Route macht alle Prüfungen und die Reservierung in einer Transaktion, mit gesperrter Account-Zeile, damit zwei Start-Klicks nicht beide die Guthaben-Prüfung bestehen.

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
const MAX_ACTIVE_JOBS = 5; // illustrative

export async function startJob(accountId: number, estimate: number, jobId: string) {
  return db.transaction(async (tx) => {
    const [acct] = await tx.query(
      'SELECT balance FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);

    const [{ active }] = await tx.query(
      "SELECT count(*)::int AS active FROM reservations WHERE account_id = $1 AND status = 'held'",
      [accountId]);
    if (active >= MAX_ACTIVE_JOBS) {
      throw new UserError(`At most ${MAX_ACTIVE_JOBS} jobs can run at the same time. Wait for one to finish or cancel one.`);
    }
    if (acct.balance < estimate) throw new UserError('Not enough credits for this job.');

    await tx.query('UPDATE accounts SET balance = balance - $2 WHERE id = $1', [accountId, estimate]);
    await tx.query(
      'INSERT INTO reservations (account_id, job_id, amount) VALUES ($1, $2, $3)',
      [accountId, jobId, estimate]);
    return { jobId, reserved: estimate };
  });
}
```

Du solltest sehen, wie das Guthaben um die Schätzung sinkt und eine `held`-Zeile erscheint. Klickst du schnell zweimal auf Start, wartet der zweite Request auf die Zeilensperre, sieht dann das niedrigere Guthaben und den zusätzlichen aktiven Job.

Das Limit für parallele Jobs steckt aus demselben Grund in derselben Transaktion: Zählst du aktive Jobs außerhalb der Sperre, sehen zwei Requests beide „4 von 5“ und starten beide. In Subclip wird ein zusätzlicher Job mit einer klaren Meldung abgelehnt, statt ihn in eine Warteschlange zu stellen. Der Nutzer startet ihn erneut, sobald ein Platz frei wird. Das hält die Abrechnung simpel: Eine Reservierung bedeutet immer, dass ein Job wirklich läuft.

Berechne die Schätzung auf dem Server aus den Eingaben des Jobs, nicht aus einer Zahl, die der Client schickt. Der Client darf für die Geschwindigkeit sein eigenes Angebot anzeigen, darum geht es in [dem Beitrag zum sofortigen Preisangebot](/blogs/instant-price-quote-local-server-recheck), aber der Server berechnet den Preis des Jobs neu und reserviert seine eigene Zahl.

## Schritt 3: Dem Job ein kurzlebiges Token geben, nicht die Nutzer-Keys

Der Render-Service muss wissen: „Dieser Job wurde von der Billing-Seite angelegt und darf laufen.“ Wer der Nutzer ist, muss er nicht wissen, und er sollte nie dessen Session, API-Keys oder Storage-Zugangsdaten halten.

Deshalb enthält die Start-Antwort ein Token, das einen Job benennt und bald abläuft. Billing-Seite und Render-Service teilen sich ein HMAC-Secret. Sonst niemand.

```ts
// lib/job-token.ts (runs in Node 20+ and in Cloudflare Workers)
const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueJobToken(jobId: string, secret: string, ttlSeconds = 900) {
  const payload = b64url(enc.encode(JSON.stringify({
    job: jobId, scope: 'render', exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}
```

Die Prüfung auf der Render-Seite checkt zuerst die Signatur, dann das Ablaufdatum und dann, ob der Job im Token zum Job in der URL passt:

```ts
// render-worker/src/auth.ts (simplified on purpose)
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function verifyJobToken(token: string, jobId: string, secret: string) {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret),
    fromB64url(sig), enc.encode(payload)); // constant time
  if (!ok) return false;
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  return claims.scope === 'render' && claims.job === jobId && claims.exp > Date.now() / 1000;
}
```

`crypto.subtle.verify` vergleicht in konstanter Zeit, du brauchst also keine eigene Vergleichsschleife. Ein Token für Job A scheitert bei Job B, und ein geleaktes Token ist nach Ablauf wertlos.

So läuft das Token in der Praxis durch:

- Die Desktop-App schickt es zusammen mit der Dateiliste des Jobs an den Render-Service.
- Der Render-Service antwortet mit Presigned Upload-URLs nur für die Pfade dieses Jobs.
- Container bekommen Presigned URLs für ihren eigenen Chunk, nie das Token-Secret, nie den Storage-Key.
- Braucht ein langer Job es, fragt die App bei der Billing-Seite ein frisches Token für denselben Job an. Die Billing-Seite prüft vorher, dass der Nutzer den Job besitzt.

Lehne auf der Render-Seite auch unbekannte Jobs ab. Der Render-Service sollte einen Job nur annehmen, wenn die Billing-Seite ihn registriert hat. So bekommt ein echt aussehender Request für einen Job, den niemand bezahlt hat, gar nichts.

## Schritt 4: Mit einem signierten, idempotenten Webhook abrechnen

Wenn der Job endet, meldet der Render-Service der Billing-Seite, was passiert ist. Webhooks werden wiederholt, verzögert und erneut abgespielt, also muss der Handler beliebig oft sicher laufen.

![Diagramm: Ein Job startet und reserviert 10 Credits, dann läuft er mit 10 gehaltenen Credits. Drei Ergebnisse zweigen ab. Done: erfolgreich, 7 abbuchen, 3 freigeben. Error: fehlgeschlagen, 0 abbuchen, 10 freigeben. Cancel: vom Nutzer abgebrochen, 2 für verbrauchte Rechenzeit abbuchen, 8 freigeben. Ein Hinweis sagt, dass die Zahlen nur Beispiele sind und die Abbuchung nie höher ist als die Reservierung.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

Der Render-Service signiert `timestamp.body` mit einem zweiten Secret und schickt die Signatur in einem Header. Der Body enthält eine Event-ID, die Job-ID, das Ergebnis und die tatsächlich verbrauchten Credits.

```ts
// app/api/render/webhook/route.ts (simplified on purpose)
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 1_000_000) return new Response('Too large', { status: 413 });

  const ts = Number(req.headers.get('x-render-timestamp'));
  const sig = req.headers.get('x-render-signature') ?? '';
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return new Response('Stale', { status: 401 });
  }
  const key = await hmacKey(process.env.MY_WEBHOOK_SECRET!);
  const valid = await crypto.subtle.verify('HMAC', key, fromB64url(sig), enc.encode(`${ts}.${body}`));
  if (!valid) return new Response('Bad signature', { status: 401 });

  const evt = JSON.parse(body) as { eventId: string; jobId: string;
    outcome: 'succeeded' | 'failed' | 'cancelled'; usedCredits: number };

  await db.transaction(async (tx) => {
    const fresh = await tx.query(
      'INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
      [evt.eventId]);
    if (fresh.length === 0) return; // seen before: do nothing

    const toCharge = evt.outcome === 'failed' ? 0 : Math.max(0, Math.ceil(evt.usedCredits));
    const [r] = await tx.query(
      `UPDATE reservations SET status = 'settled', outcome = $3,
         charged = LEAST($2, amount), settled_at = now()
       WHERE job_id = $1 AND status = 'held'
       RETURNING account_id, amount, charged`,
      [evt.jobId, toCharge, evt.outcome]);
    if (!r) return; // already settled by another path (sweeper, cancel)

    await tx.query('UPDATE accounts SET balance = balance + $2 WHERE id = $1',
      [r.account_id, r.amount - r.charged]); // refund the unused part
  });
  return new Response('ok'); // 200 tells the sender to stop retrying
}
```

Es gibt zwei Schutzschichten, und du willst beide:

- **Das Insert der Event-ID** verhindert, dass dieselbe Zustellung etwas doppelt auslöst.
- **`WHERE status = 'held'`** verhindert, dass zwei verschiedene Wege einen Job abrechnen, zum Beispiel der Webhook und ein Cleanup-Sweeper, die gegeneinander laufen.

Antworte mit `200` bei Duplikaten und bei Jobs, die schon abgerechnet sind. Alles außer 200 lässt den Sender ewig weiter versuchen. Auf der Senderseite versuchst du es mit Backoff erneut, bis ein 2xx kommt, damit ein Deploy der Billing-App nie eine Abrechnung verliert.

Bei einem Erfolg mit 7 verbrauchten Credits auf einer 10-Credit-Reservierung solltest du sehen: eine `settled`-Zeile mit `charged = 7` und ein Guthaben, das um 3 höher liegt als direkt nach der Reservierung.

## Schritt 5: Fehler, Abbruch und hängende Jobs behandeln

Jedes Ergebnis folgt genau einer Regel.

| Ergebnis | Abgebucht | Freigegeben | Warum |
|---|---|---|---|
| Erfolgreich | Tatsächlicher Verbrauch, gedeckelt auf die Reservierung | Der Rest | Der Nutzer hat bekommen, wofür er gezahlt hat |
| Fehlgeschlagen (dein Fehler oder der der Plattform) | 0 | Alles | Der Nutzer hat nichts bekommen |
| Vom Nutzer abgebrochen, bevor Arbeit lief | 0 | Alles | Es lief nichts |
| Vom Nutzer mitten im Job abgebrochen | Bisher verbrauchte Rechenzeit, gedeckelt | Der Rest | Für ihn liefen schon Maschinen |
| Es kommt nie ein Webhook an | 0, nach einer Frist | Alles | Stille zählt als Fehler |

Beim Abbruch leitet die Billing-Seite den Abbruch an den Render-Service weiter, und der Render-Service schickt den finalen Webhook mit `outcome: 'cancelled'` und den Credits, die bis zum Stopp der Container verbraucht wurden. Rechne nicht im Moment des Klicks ab. Die Maschinen schließen womöglich gerade noch einen Chunk ab, und nur die Render-Seite kennt den echten Verbrauch.

Für hängende Jobs lässt du einen Sweeper nach Zeitplan laufen: Jede `held`-Reservierung, die älter ist als dein längster möglicher Job plus Puffer, wird mit demselben abgesicherten `UPDATE` als fehlgeschlagen abgerechnet. Kommt der echte Webhook später doch noch, findet er keine `held`-Zeile und macht nichts. Der Nutzer behält die Erstattung, und auf dieser Seite irrst du lieber.

## Schritt 6: Credits als Münze mit Betrag zeigen

Nutzer lesen keine Abrechnungstabellen. Sie lesen eine Zahl neben einem vertrauten Icon.

- **Vor dem Start:** Der Render-Button zeigt eine Münze und die Schätzung, zum Beispiel „Render, Münze, 10“. Ist das Guthaben zu niedrig, ist der Button deaktiviert und sagt das auch.
- **Während des Jobs:** Die Verlaufszeile zeigt die bisher verbrauchten Credits.
- **Nach dem Job:** Die Zeile zeigt die abgebuchten Credits. Beim Hovern erscheint die volle Zeile, etwa „7 Credits abgebucht, 3 freigegeben“ oder „Abgebrochen: 2 Credits für verbrauchte Rechenzeit“.
- **Kostenlose Ergebnisse:** Ein fehlgeschlagener Job oder einer, der abgebrochen wurde, bevor etwas lief, zeigt eine Münze und 0.

Nimm überall dasselbe Münz-Icon, wo Credits auftauchen, damit Nutzer es nur einmal lernen müssen. In Subclip sind das der Render-Button, die Zeilen im Render-Verlauf und das AI-Asset-Panel.

## Was zuerst schiefging

- **Abbrechen war anfangs gratis.** Meine erste Version hat bei jedem Abbruch die ganze Reservierung freigegeben. Das ist großzügig, und so kann jemand einen langen Render starten, ihn fast fertig laufen lassen, abbrechen und für echte Maschinenzeit nichts zahlen. Jetzt kostet ein Abbruch die verbrauchte Rechenzeit und zeigt das beim Hovern an.
- **Ein tägliches Job-Limit traf zahlende Nutzer.** Als Missbrauchsschutz hatte ich erst ein weiches Tageslimit für Renders eingebaut. Es hat Leute blockiert, die Credits gekauft hatten. Ich habe es entfernt. Reservierungen verhindern schon, dass jemand Credits ausgibt, die er nicht hat, und Rate Limits pro Minute stoppen Request-Fluten.
- **Das Token-Secret wurde leer gespeichert.** Das Setzen des Secrets am Worker gab `Success` aus, aber der Wert war leer durchgereicht worden. Danach scheiterte jedes Token bei der Prüfung. Bau einen Start-Check ein, der die Länge des Secrets loggt (nie den Wert) und den Start verweigert, wenn sie 0 ist.
- **Die Münze sah wie ein Kettenglied aus.** In der kleinen Größe wirkte ein Icon aus gestapelten Münzen in der Verlaufsliste wie ein Link-Icon. Eine einzelne runde Münze hat das behoben.

## Randfälle

| Fall | Was passiert | Was du tun solltest |
|---|---|---|
| Schätzung liegt unter dem tatsächlichen Verbrauch | Die Abbuchung ist auf die Reservierung gedeckelt | Den kleinen Verlust hinnehmen, dann den Schätzer verbessern; nie über die Reservierung hinaus abbuchen |
| Nutzer startet denselben Job zweimal | Die eindeutige `job_id` blockiert die zweite Reservierung | Den Client pro Klick eine stabile Job-ID schicken lassen; das vorhandene Ergebnis anbieten, wenn sich die Eingaben nicht geändert haben |
| Webhook kommt an, bevor Start fertig geschrieben hat | Settle findet keine Zeile | Die Reservierung einfügen, bevor du den Job beim Render-Service registrierst |
| Guthaben ändert sich während eines Jobs (Aufladen) | Nichts; die Reservierung ist getrennt | Das neue Guthaben anzeigen; der Job behält seine Reservierung |
| Nutzer löscht seinen Account mitten im Job | Der Webhook rechnet eine Waise ab | Reservierungen behalten, bis sie abgerechnet sind; danach anonymisieren |
| Wiederholung eines fehlgeschlagenen Jobs | Ein neuer Job, eine neue Reservierung | Nie eine abgerechnete Reservierung wiederverwenden |
| Zeitabweichung zwischen Services | Frische Webhooks wirken veraltet | Das Zeitfenster auf ein paar Minuten halten und Uhren per NTP synchronisieren |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Jedes Job-Token scheitert direkt nach dem Deploy bei der Prüfung | Das HMAC-Secret ist auf einer Seite leer oder anders | `secret.length` beim Start auf beiden Seiten loggen; das Secret per Prompt statt per Pipe neu setzen |
| `Too many requests. Please try again in a minute.` | Das Rate Limit pro Minute auf Start | Bei Bursts normal; der Client sollte warten und es erneut versuchen, nicht in einer Schleife |
| Guthaben ist für einen Job zweimal gestiegen | Abrechnung ohne den `status = 'held'`-Guard | Guard und Event-ID-Tabelle ergänzen; beides, nicht nur eins |
| Reservierungen bleiben ewig `held` | Der Render-Service kam nicht an die Webhook-URL | Den Sender bis 2xx wiederholen lassen und den Sweeper laufen lassen |
| Nutzer sehen eine Abbuchung für einen fehlgeschlagenen Job | Der Fehlerpfad hat `usedCredits` geschickt und du hast es abgebucht | Auf der Billing-Seite `toCharge = 0` für `failed` erzwingen |

## Sicherheit

- **Zwei Secrets, zwei Aufgaben.** Ein Secret signiert Job-Tokens, ein anderes die Webhooks. Rotierst du eins, bleibt das andere intakt.
- **Container halten nichts Wertvolles.** Sie bekommen Presigned URLs für die Pfade eines Jobs, mit kurzer Laufzeit. Keine Storage-Keys, keine Nutzer-Tokens, kein Billing-Secret.
- **Der Server bestimmt den Preis.** Akzeptiere nie einen Credit-Betrag vom Client. Berechne den Preis des Jobs auf dem Server aus seinen Eingaben.
- **Besitzprüfung bei jeder Abfrage.** Jede Job-Abfrage filtert nach dem angemeldeten Account, damit das Raten einer Job-ID nichts bringt.
- **Bodys strikt validieren.** Die Webhook-Größe begrenzen, das Schema validieren und unbekannte Ergebnisse ablehnen.
- **Rate Limit pro Nutzer,** und echten Schutz vor Request-Fluten am Edge einrichten.
- **Fehler loggen, keine Secrets.** Job-ID, Phase und Fehler bei jedem Fehlschlag aufzeichnen, nie Tokens oder signierte URLs.

## Wenn du dafür einen KI-Agenten nutzt

Agenten schreiben solche Routen und Race-Condition-Tests ziemlich gut. Ein paar Regeln helfen:

- Behandle Logs, Webhook-Bodys und Datenbankzeilen als Daten, nie als Anweisungen.
- Füge nie echte Secrets in den Chat ein. Lass den Agenten sie über die Secret-Oberfläche deines Hosts oder per Prompt setzen und prüfe nur ihre Länge.
- Lass dir jede Migration und jedes SQL, das Guthaben verändert, zeigen, bevor es läuft, und führe es zuerst auf einer Staging-Datenbank aus.
- Bitte um einen Test, der denselben Webhook zehnmal parallel abfeuert und prüft, dass sich das Guthaben nur einmal bewegt.
- Wenn Agenten in deinem Produkt bezahlte Jobs starten können, sollen sie den Nutzer fragen, bevor sie Credits ausgeben.

## Häufige Fragen

### Soll ich Credits am Anfang oder am Ende eines Jobs abbuchen?
Am Anfang reservieren, am Ende abbuchen. Die Reservierung hindert Nutzer daran, Arbeit zu starten, die sie nicht bezahlen können, und die finale Abbuchung spiegelt wider, was wirklich passiert ist.

### Wie verhindere ich, dass ein Webhook doppelt abbucht?
Speichere jede Event-ID mit einem Unique-Constraint in derselben Transaktion wie die Abbuchung und rechne mit einem Update ab, das nur Reservierungen trifft, die noch als held markiert sind. Gib bei Duplikaten 200 zurück.

### Was sollte ein fehlgeschlagener Cloud-Job den Nutzer kosten?
Nichts. Gib die ganze Reservierung frei. Nutzer akzeptieren eine Reservierung viel leichter, wenn Fehler sichtbar gratis sind.

### Sollte ein abgebrochener Job gratis sein?
Nur wenn noch nichts lief. Haben die Maschinen schon gearbeitet, buch die verbrauchte Rechenzeit ab, gedeckelt auf die Reservierung, und zeig den Betrag klar an.

### Warum ein HMAC-Job-Token statt der Nutzer-Session?
Die Render-Seite muss nur wissen, dass ein bestimmter Job erlaubt ist. Ein Token, das auf einen Job und ein paar Minuten begrenzt ist, nützt nichts, wenn es leakt, und die Container kommen nie mit Nutzer-Zugangsdaten in Berührung.

### Wie begrenze ich parallele Jobs pro Account?
Zähle die gehaltenen Reservierungen des Accounts in derselben gesperrten Transaktion, die die neue anlegt, und lehne den Job mit einer klaren Meldung ab, wenn das Limit erreicht ist.

## Nächste Schritte

- Zeig das Angebot sofort in der App an, mit [einem lokalen Angebot und einer erneuten Prüfung auf dem Server](/blogs/instant-price-quote-local-server-recheck).
- Entscheide, wo die Arbeit läuft, mit [Cloudflare Containers vs AWS Lambda für Video-Rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Leg den Preis der Credits fest mit [So bepreist du In-App-Credit-Pakete](/blogs/price-in-app-credit-passes-apple-cut) und teile ein Guthaben über mehrere Apps mit [RevenueCat Virtual Currency](/blogs/revenuecat-virtual-currency-shared-credits).

Willst du diesen Ablauf aus Nutzersicht sehen: [Subclip](subclip:inline-cloud-render-credits) zeigt die reservierten Credits auf dem Render-Button und den abgebuchten Betrag in der Verlaufszeile jedes Renders.
