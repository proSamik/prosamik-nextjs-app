---
title: PgBouncer mit selbst gehostetem Postgres und Next.js einsetzen
seoTitle: PgBouncer mit selbst gehostetem Postgres und Next.js
description: PgBouncer vor selbst gehostetem Postgres für Next.js: Transaction Pooling, minimale Config, Migrationen über die direkte URL und die Grenzen.
category: Datenbanken
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer postgres selbst hosten, postgres connection pooling nextjs, pgbouncer transaction pooling, pgbouncer docker]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du eine geänderte Pool-Größe samt Verbindungszahlen als sauberen Clip für dein Runbook fest.
rankizzBlurb: Rankizz zeigt, wie ein veröffentlichter Guide wie dieser in der Suche rankt und von KI-Suchen zitiert wird. So siehst du, ob deine Datenbank-Inhalte Leser erreichen.
---

PgBouncer ist ein Connection Pooler, der zwischen deiner App und Postgres sitzt. Viele App-Verbindungen teilen sich eine kleine Menge echter Postgres-Verbindungen. Eine Next.js-App mit mehreren Instanzen oder ein plötzlicher Request-Schwall legt den Server dadurch nicht lahm. Dieser Guide zeigt dir, wann du PgBouncer brauchst, eine minimale Konfiguration, wie du eine Next.js-App darauf zeigen lässt und was im Transaction Pooling nicht mehr funktioniert.

Mein eigenes Setup ist eine Next.js-Seite auf Coolify, Postgres läuft als eigene Coolify-Ressource, und ich rede direkt mit Postgres. Alles zu PgBouncer unten stammt aus der offiziellen Dokumentation von PgBouncer, Prisma, node-postgres und Coolify, nicht aus einem eigenen PgBouncer-Betrieb in Produktion. Wo ich etwas nicht prüfen konnte, sage ich das dazu.

![Diagramm: Next.js-Instanz 1 und 2 mit je pool max 5 sowie ein Worker oder Cronjob mit eigenem Pool verbinden sich über MY_DB_URL mit PgBouncer auf Port 6432, mit pool_mode = transaction, default_pool_size 20 und max_client_conn 200. PgBouncer öffnet nur wenige Server-Verbindungen zu Postgres auf 5432. Migrationen wie Prisma Migrate umgehen den Pooler über MY_DIRECT_DB_URL. SET, LISTEN, Advisory Locks und PREPARE gehen im Transaction-Modus kaputt.](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## Die kurze Antwort

Starte PgBouncer als eigenen Container neben Postgres, setz `pool_mode = transaction` und gib deiner App für Runtime-Queries die PgBouncer-URL (Port 6432). Heb dir eine zweite, direkte Postgres-URL für Migrationen auf, denn Migrationstools halten Session-State. Vermeide Session-Features im App-Code: `SET`, `LISTEN`, Session-Advisory-Locks und SQL-`PREPARE`.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

Die Runtime-Variable `MY_DB_URL` zeigt auf PgBouncer. Eine zweite Variable wie `MY_DIRECT_DB_URL` zeigt auf Postgres und wird nur für Migrationen genutzt.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Next.js | 16.x, App Router, Node.js-Route-Handler |
| Postgres | Selbst gehostet, zum Beispiel eine Coolify-PostgreSQL-Ressource |
| PgBouncer | Jede aktuelle Version; ein Container neben Postgres |
| Treiber | `pg` (node-postgres) oder Prisma mit Driver Adapter |
| Variablen | `MY_DB_URL` (gepoolt), `MY_DIRECT_DB_URL` (direkt), beide Runtime-Secrets |

## Brauchst du PgBouncer?

Du brauchst ihn, wenn die Zahl der Postgres-Verbindungen, die deine App öffnet, sich dem Verbindungslimit des Servers nähert. Bei einer einzelnen Next.js-Instanz mit einem `pg`-Pool ist das meistens nicht der Fall.

node-postgres dokumentiert `max` mit 10 als Standard für einen `Pool` und `idleTimeoutMillis` mit 10 Sekunden. Eine Instanz hält also höchstens zehn Verbindungen. Ärger gibt es erst bei der Multiplikation: mehrere App-Instanzen, Preview- oder Staging-Kopien, ein Worker-Prozess, ein Cronjob und ein Migrationslauf. Jeder hat seinen eigenen Pool. Rechne alles zusammen und vergleiche es mit dem `max_connections` von Postgres.

Schau dir die aktuellen Zahlen an, bevor du eine neue Komponente einbaust:

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

Bleibt die Zahl weit unter dem Limit, lass PgBouncer weg. Siehst du viele `idle`-Verbindungen von mehreren Apps, löst ein Pooler das Problem. Die Self-Hosting-Doku von Plunk beschreibt dieselbe Trennung: eine gepoolte `DATABASE_URL`, "typically through PgBouncer", für die Runtime und eine `DIRECT_DATABASE_URL`, die "must bypass any connection pooler", für Prisma-Migrationen.

## Schritt 1: Pool-Modus wählen

PgBouncer kennt drei Pool-Modi, und die Wahl entscheidet, was deine App tun darf. Aus der PgBouncer-Config-Referenz:

| Modus | Wann die Server-Verbindung freigegeben wird | Hinweise |
| --- | --- | --- |
| `session` | Wenn der Client die Verbindung trennt | Der Standard. Am wenigsten überraschend, spart am wenigsten. |
| `transaction` | Wenn die Transaktion endet | Beste Auslastung. Session-Features gehen kaputt. |
| `statement` | Nach jeder Query | Transaktionen über mehrere Statements sind nicht erlaubt. |

Für eine Next.js-App mit kurzen Queries pro Request ist `transaction` die übliche Wahl. Der Standard für `pool_mode` ist `session`, also musst du den Modus selbst setzen.

## Schritt 2: Konfiguration schreiben

Leg eine `pgbouncer.ini` an. Der Abschnitt `[databases]` ordnet den Namen, den Clients anfragen, einem echten Postgres-Ziel zu. Die Keys `host`, `port` und `dbname` sind dokumentiert; `port` ist standardmäßig 5432 und `dbname` standardmäßig der Name auf Client-Seite.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

Was die wichtigsten Einstellungen bedeuten, mit den dokumentierten Standardwerten:

| Einstellung | Standard | Wirkung |
| --- | --- | --- |
| `listen_port` | 6432 | Port, auf dem sich Clients verbinden. |
| `default_pool_size` | 20 | Max. Server-Verbindungen pro Paar aus User und Datenbank. |
| `max_client_conn` | 100 | Max. Client-Verbindungen, die PgBouncer annimmt. Wenn du es erhöhst, brauchst du eventuell höhere OS-Limits für File Descriptors. |
| `auth_type` | md5 | Nimm `scram-sha-256`, wenn deine Postgres-Rollen SCRAM nutzen. |
| `max_prepared_statements` | 200 | Trackt Prepared Statements auf Protokollebene im Transaction-Modus. `0` schaltet die Unterstützung ab. |

`max_client_conn` darf deutlich größer sein als `default_pool_size`. Genau das ist der Sinn: Hunderte Client-Verbindungen teilen sich zwanzig Server-Verbindungen. Halte `default_pool_size` unter dem `max_connections` von Postgres und denk daran, dass das Limit pro Paar aus User und Datenbank gilt.

Die `auth_file` listet User auf, einer pro Zeile, mit Name und Passwort oder Hash in doppelten Anführungszeichen:

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

Je nach `auth_type` geht auch ein Klartextpasswort oder ein MD5-Hash. Besser ist aber das SCRAM-Secret aus Postgres, denn dann liegt kein Klartextpasswort in der Datei. Die PgBouncer-Doku beschreibt außerdem `auth_query`, das User in Postgres nachschlägt, und empfiehlt eine `SECURITY DEFINER`-Funktion statt direktem Zugriff auf `pg_authid`. Was du auch wählst: Mounte die Datei als Secret und halte sie aus dem Repository raus.

## Schritt 3: neben Postgres laufen lassen

Starte PgBouncer im selben Docker-Netzwerk wie die Datenbank. So erreicht die App beide über den Containernamen, und nichts ist öffentlich. Laut PostgreSQL-Doku von Coolify ist Port 5432 standardmäßig intern und ein öffentlicher Port optional. Die Coolify-PostgreSQL-Seite erwähnt weder PgBouncer noch einen anderen Pooler, ich kann dir also nicht sagen, dass Coolify eingebaute Unterstützung hat. Das behaupte ich auch nicht.

Der generische Weg, den ich gehen würde: PgBouncer als separaten Container oder Compose-Ressource im selben Destination-Netzwerk wie Postgres hinzufügen, `pgbouncer.ini` und die Auth-Datei mounten und nur Port 6432 intern freigeben. Die genauen Schritte für ein bestimmtes PgBouncer-Image auf Coolify habe ich nicht geprüft. Schau in die Doku des Images, wo es seine Config liest.

Veröffentliche 6432 nicht im Internet, außer ein externer Client braucht das wirklich.

## Schritt 4: Next.js-App darauf zeigen lassen

Für Runtime-Queries nimmst du Host und Port von PgBouncer. Mit `pg`:

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

Zwei Entscheidungen stecken hier drin. `max: 5` hält jede App-Instanz klein, weil PgBouncer das Teilen übernimmt; der node-postgres-Standard ist 10. Und `connectionTimeoutMillis` ist gesetzt, weil der Standard `0` ist, also kein Timeout. Ein ausgelasteter Pool kann sonst einen Request ewig hängen lassen.

Erzeuge den Pool einmal auf Modulebene, nicht in einem Request-Handler, und gib Clients, die du mit `pool.connect()` holst, immer wieder frei. node-postgres warnt, dass nicht freigegebene Clients den Pool leerlaufen lassen.

Setz `MY_DB_URL` in Coolify als Runtime-Variable. Sie enthält ein Passwort, markier sie also nicht als zur Build-Zeit verfügbar, außer dein Build fragt wirklich die Datenbank ab.

## Schritt 5: Migrationen auf der direkten URL lassen

Migrationstools nutzen Session-State und wollen meist eine stabile Verbindung. Laut Prisma-Doku ist Prisma Migrate "designed to use a single connection" und unterstützt kein PgBouncer-Pooling. Läuft eine Migration über PgBouncer, kann sie mit `prepared statement "s0" already exists` scheitern. Ihr Setup nutzt zwei Variablen: eine gepoolte `DATABASE_URL` für den Client und eine `DIRECT_URL` für CLI-Befehle.

Mach es genauso, nur mit generischen Namen:

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

Führ deinen Migrationsbefehl (zum Beispiel `npm run db:migrate`) mit `MY_DIRECT_DB_URL` aus und die App mit `MY_DB_URL`. Laufen die Migrationen bei einem Dockerfile-Build zur Build-Zeit, braucht der Build die direkte URL als Build-Argument. Behandle sie als Secret und lies den Hinweis zu Build-Zeit-Variablen in [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).

Prisma dokumentiert auch `pgbouncer=true` an der URL für ältere PgBouncer-Versionen und empfiehlt, es ab PgBouncer 1.21.0 nicht zu setzen. Prüf deine Version, bevor du es einträgst.

## Schritt 6: prüfen

Verbinde dich mit der Admin-Konsole über die reservierte Datenbank `pgbouncer`. Das dürfen nur User aus `admin_users` oder `stats_users`; laut Doku sind Stats-User auf `SHOW`-Befehle beschränkt.

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

Du solltest eine Zeile für deine Datenbank mit der Zahl der Client- und Server-Verbindungen sehen. Unter Last steigen die Client-Zahlen, während die Server-Verbindungen nahe `default_pool_size` bleiben. Direkt in Postgres sollte `SELECT count(*) FROM pg_stat_activity;` dann klein bleiben. Die PgBouncer-Config-Seite dokumentiert `SHOW POOLS` nicht namentlich, prüf das Spaltenlayout deshalb in der Konsolen-Doku deiner Version.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| `SET` oder `RESET` im App-Code | Im Transaction Pooling nicht unterstützt | `SET LOCAL` innerhalb einer Transaktion nutzen oder es vermeiden. |
| `LISTEN` / `NOTIFY`-Listener | Funktionieren nicht über einen Transaction Pool | Für den Listener eine direkte Verbindung nutzen. |
| Session-Advisory-Locks | Nicht unterstützt | Advisory Locks auf Transaktionsebene nutzen. |
| SQL-`PREPARE` / `EXECUTE` | Direkt weitergeleitet, nicht getrackt | Prepared Statements auf Protokollebene nutzen (machen die meisten Treiber). |
| Temp-Tabellen mit `PRESERVE ROWS` | Nicht unterstützt | In einer einzigen Transaktion anlegen und nutzen. |
| `search_path` per `SET` gesetzt | Kann vor PostgreSQL 18 zu anderen Clients durchsickern | An der Rolle setzen oder schema-qualifizierte Namen nutzen. |
| `server_reset_query` | Im Transaction-Modus standardmäßig nicht ausgeführt | Dich nicht darauf verlassen, um State aufzuräumen. |

Die Liste nicht unterstützter Features stammt von der PgBouncer-Features-Seite. Bau deinen Code so, dass jede Transaktion in sich abgeschlossen ist.

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `prepared statement "s0" already exists` | Migrationen oder ein Client liefen über PgBouncer | Migrationen auf der direkten URL ausführen. |
| Client wartet, dann Timeout | Pool erschöpft oder `max_client_conn` erreicht | `max_client_conn` erhöhen, `max` pro Instanz senken, Clients freigeben. |
| Auth-Fehler bei gültigem User | `auth_type` passt nicht zum gespeicherten Secret, oder der User fehlt in `auth_file` | `auth_type` ans Secret-Format anpassen; Eintrag neu exportieren. |
| `no more connections allowed (max_client_conn)` | Zahl der Clients hat `max_client_conn` überschritten | Wert erhöhen und bei Bedarf das File-Descriptor-Limit anheben. |
| Einstellungen zwischen Queries verloren | Session-State im Transaction-Modus | `SET` in die Transaktion oder an die Rolle verlegen. |
| Startparameter abgelehnt | Ein Treiber schickt einen Parameter, den PgBouncer nicht akzeptiert | In `ignore_startup_parameters` aufnehmen, wenn man ihn gefahrlos ignorieren kann. |

## Sicherheit

- Lass PgBouncer im privaten Docker-Netzwerk. Gib 6432 nur frei, wenn ein externer Client es braucht, und beschränke den Zugriff dann per Firewall.
- Nutz SCRAM und halte die Auth-Datei aus Git und aus Image-Layern raus. Mounte sie als Secret.
- Nimm eine eigene Admin-Rolle für die Konsole und halte sie aus den Variablen der App heraus.
- Gib der Rolle der App nur die Rechte, die sie braucht.
- Halte die direkte URL für Migrationen nach Möglichkeit aus dem Runtime-Container heraus, damit die laufende App keine Schemaänderungen ausführen kann.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann die Config und den Pool-Code entwerfen, aber mit diesen Regeln.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Connection-Strings oder die Auth-Datei in den Chat ein und lass den Agenten sie nicht ausgeben. Nimm `<YOUR_DB_URL>` in allem, was du teilst.
- Er soll destruktive Befehle zeigen, etwa Datenbanken droppen, Volumes löschen, DNS ändern oder Force-Deploys, und auf deine Freigabe warten.
- Gib ihm minimale Rechte: eine eingeschränkte Datenbankrolle und zuerst eine Staging-Datenbank.

## Häufige Fragen

### Brauche ich PgBouncer für Next.js?
Nur wenn deine Instanzen zusammen mehr Verbindungen öffnen, als Postgres erlaubt. Eine Instanz mit einem Standard-`pg`-Pool hält bis zu zehn Verbindungen, deshalb braucht eine kleine Seite ihn selten.

### Welchen Pool-Modus soll ich nehmen?
Nimm `transaction` für kurze Request-Queries. Der Modus teilt Server-Verbindungen am besten, aber `SET`, `LISTEN`, Session-Advisory-Locks und SQL-`PREPARE` funktionieren darin nicht. Der Standard ist `session`.

### Kann ich Prisma-Migrationen über PgBouncer laufen lassen?
Nein. Prisma dokumentiert, dass Migrate eine einzelne Verbindung nutzt und PgBouncer nicht unterstützt. Nimm für CLI-Befehle eine direkte URL und für den Client die gepoolte URL.

### Hat Coolify PgBouncer eingebaut?
Die PostgreSQL-Doku erwähnt keinen Pooler, eingebaute Unterstützung kann ich also nicht bestätigen. Starte PgBouncer als separaten Container im selben Netzwerk.

### Wie groß sollte `default_pool_size` sein?
Standard ist 20 pro Paar aus User und Datenbank. Halte den Wert unter dem `max_connections` von Postgres und lass Platz für Admin- und Migrationsverbindungen. Passe ihn dann an dem an, was `SHOW POOLS` zeigt.

## Nächste Schritte

- Schütz die Daten, die du poolst: [Postgres-Backups in Coolify](/blogs/postgres-backups-coolify).
- Richte zuerst die Plattform ein: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).
- Halte Deploys sicher: [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Wenn du tracken willst, wie ein Guide wie dieser rankt und von KI-Suchen zitiert wird, ist [Rankizz](rankizz:inline-guide-tracking) ein Workspace dafür.
