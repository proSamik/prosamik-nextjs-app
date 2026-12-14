---
title: Postgres-Backups in Coolify einrichten und den Restore testen
seoTitle: Postgres-Backup in Coolify einrichten, Restore testen
description: Geplante Postgres-Backups in Coolify einrichten, Aufbewahrung festlegen und einen Dump mit pg_restore in eine Wegwerf-Datenbank einspielen, um ihn zu prüfen.
category: Datenbanken
publishedAt: 2026-11-18T21:52:05+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 38
readTime: 10 min
primaryKeyword: postgres backup coolify
keywords: [postgres backup coolify, coolify datenbank backup, pg_dump restore, pg_restore testen, coolify geplantes backup]
related: [coolify-backups-s3-r2, pgbouncer-self-hosted-postgres-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So wird aus deinem Restore-Drill ein kurzer Clip, dem ein Teammitglied folgen kann.
rankizzBlurb: Rankizz trackt, wie deine veröffentlichten Seiten ranken und von KI-Suchen zitiert werden, samt API für Reports zu einem Backup-Runbook, das du veröffentlichst.
---

Eine Postgres-Datenbank in Coolify ist erst gesichert, wenn du ein Backup geplant hast, eine Kopie vom Server wegschickst und den Restore einmal ausprobiert hast. Coolify bringt für PostgreSQL ein eingebautes geplantes Backup mit. Hier zeige ich dir, wie du es einschaltest, welche Aufbewahrung sinnvoll ist und wie du mit `pg_restore` beweist, dass der Dump wirklich zurückspielbar ist.

Mein Setup ist eine Next.js-Seite auf Coolify, Postgres läuft als eigene Coolify-Ressource. Das Coolify-Verhalten unten stammt aus der offiziellen Coolify-Backup-Dokumentation, die Restore-Befehle aus der PostgreSQL-Dokumentation. Zahlen zu Größe oder Dauer meiner eigenen Backups veröffentliche ich nicht, weil ich keine geprüften habe.

![Diagramm: Mit + Add schedule bekommt die Postgres-Ressource in Coolify einen Zeitplan (cron, daily, hourly oder weekly). Sie schreibt einen geplanten Dump nach /data/coolify/backups auf demselben Server, wo du die Aufbewahrung festlegst. Ein Upload legt eine Kopie außerhalb des Servers ab, auf S3, SFTP, FTPS oder WebDAV. pg_restore -O spielt sie in restore_test ein, eine Wegwerf-Datenbank, und du prüfst die Daten mit \dt, count(*) und einer Staging-App.](https://cdn.prosamik.com/blogs/postgres-backups-coolify/coolify-postgres-backup-restore-diagram-20261214.webp)

## Die kurze Antwort

Öffne die Postgres-Ressource in Coolify, wähle **Backups**, dann **+ Add**, gib einen Cron-Ausdruck oder eine benannte Frequenz wie `daily` ein und wähle **Add schedule**. Leg die Aufbewahrung fest, füge ein Ziel außerhalb des Servers hinzu, spiel dann eine Kopie in eine Wegwerf-Datenbank ein und prüf die Tabellen deiner App. Ein Backup, das du nie zurückgespielt hast, ist nur eine Datei.

```bash
# restore drill, in a disposable database
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Plattform | Coolify (selbst gehostet), Postgres als Datenbank-Ressource |
| Backup-Tool | Geplante Backups von Coolify |
| Restore-Tools | `pg_restore` und `psql` aus PostgreSQL |
| Kopie außerhalb des Servers | S3-kompatibler Speicher (siehe Begleit-Guide) |
| Verwendete Namen | `my-backup.dump`, `restore_test`, `my-app` (Platzhalter) |

## Was Coolify sichert

Das Datenbank-Backup von Coolify unterstützt PostgreSQL, MySQL, MariaDB, MongoDB, ClickHouse und SQLite. Redis, Dragonfly und KeyDB werden nicht unterstützt. Backups laufen auf dem Server der Datenbank und nur, solange die Datenbank läuft.

Bei einer Postgres-Ressource kannst du alle Datenbanken sichern oder gezielt einzelne auswählen. Die Dateien landen auf dem Server unter `/data/coolify/backups`. Dieser Pfad liegt auf derselben Maschine wie die Datenbank. Genau das musst du als Erstes ändern: Eine Kopie auf derselben Platte überlebt den Verlust des Servers nicht.

## Schritt 1: Zeitplan anlegen

Öffne in Coolify dein Projekt und dann die PostgreSQL-Ressource. Danach:

1. Wähle **Backups**.
2. Wähle **+ Add**.
3. Gib eine Frequenz ein. Du kannst einen Cron-Ausdruck tippen oder eine benannte Option nehmen: `hourly`, `daily`, `weekly`, `monthly` oder `yearly`.
4. Wähle **Add schedule**.

Ein normaler Cron mit fünf Feldern funktioniert. `0 3 * * *` heißt täglich um 03:00 in der Zeitzone des Servers. Prüf diese Zeitzone, bevor du dich auf eine Uhrzeit verlässt. Das Standard-Timeout für den Job liegt laut Doku bei 3600 Sekunden.

Wähl die Frequenz danach, wie viele Daten du maximal verlieren darfst. Bei täglich kannst du bis zu einen Tag verlieren. Ist dir das zu viel, plane häufiger oder nimm Point-in-Time-Recovery mit WAL-Archivierung dazu. Das bieten die geplanten Backups von Coolify nicht, denn sie sind logische Dumps.

## Schritt 2: Aufbewahrung festlegen

Coolify kann lokale Backups nach Anzahl, nach Alter und nach Speichergröße begrenzen, `0` heißt kein Limit. Setz mindestens ein Limit für Anzahl oder Alter, sonst wächst der Backup-Ordner, bis die Platte voll ist. Eine volle Platte legt dann genau die Datenbank lahm, die du schützen wolltest.

Ein vernünftiger Start sind ein paar Tage lokale Kopien und eine längere Historie im Object Storage. Die konkreten Zahlen hängen von deiner Datenbankgröße und deiner Platte ab, also rechne sie aus deinen eigenen Daten aus.

## Schritt 3: Ziel außerhalb des Servers hinzufügen

Coolify kann in S3, SFTP, FTPS oder WebDAV hochladen. Laut Doku werden lokale Dateien erst gelöscht, wenn alle ausgewählten Ziele erfolgreich waren, ein fehlgeschlagener Upload entfernt also nicht deine einzige Kopie. Das komplette Setup für S3 und Cloudflare R2 zeigt der Begleit-Guide: [Coolify-Backups nach S3 oder Cloudflare R2](/blogs/coolify-backups-s3-r2).

## Schritt 4: Jetzt eins ausführen und die Datei prüfen

Nachdem du den Zeitplan angelegt hast, stoß ein Backup direkt an, statt auf die Uhr zu warten. Danach schaust du auf dem Server nach dem Ergebnis:

```bash
ls -lh /data/coolify/backups
```

Du solltest eine Dump-Datei mit plausibler Größe und frischem Zeitstempel sehen. Eine Datei mit null Byte oder winziger Größe bedeutet, dass der Job fehlgeschlagen ist oder die Datenbank leer ist. Coolify benachrichtigt das Team beim ersten Fehler und danach höchstens einmal am Tag, und es deaktiviert Zeitpläne nie automatisch. Ein kaputter Zeitplan schlägt also so lange weiter fehl, bis du ihn reparierst. Schalte einen Benachrichtigungskanal in Coolify ein, damit du das auch mitbekommst.

## Schritt 5: In eine Wegwerf-Datenbank zurückspielen

Laut Coolify-Doku zeigt ein erfolgreiches Backup nur, dass eine Datei erstellt wurde. Sie empfiehlt, eine Kopie in eine Wegwerf-Datenbank einzuspielen und zu prüfen, ob deine App sie lesen kann. Einen Restore per Klick in der Oberfläche habe ich in der Doku nicht gefunden, deshalb spiele ich von Hand mit den Standard-Tools von PostgreSQL zurück.

Finde zuerst das Dump-Format heraus. `pg_restore` liest Archive, die `pg_dump` im Custom-, Directory- oder Tar-Format erzeugt hat. Einen reinen SQL-Dump verarbeitet `pg_restore` nicht, dafür nimmst du `psql -f`. Lass dir das Inhaltsverzeichnis des Archivs anzeigen, dann siehst du, welches Format du hast:

```bash
pg_restore -l my-backup.dump | head
```

Wenn dabei ein Inhaltsverzeichnis erscheint, spiel den Dump in eine frische, leere Datenbank ein. Mach das auf einem Test-Postgres und nicht auf deiner Produktions-Ressource.

```bash
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
```

`-d` spielt direkt in die genannte Datenbank ein, und `-O` (`--no-owner`) überspringt die Besitzer-Anweisungen, damit jede Rolle den Restore ausführen kann und danach Besitzerin der Objekte ist. Nützliche Extras aus der `pg_restore`-Doku: `-e` stoppt beim ersten Fehler, `-j n` spielt mit `n` parallelen Sessions für Custom- und Directory-Format zurück, und `-1` packt alles in eine einzige Transaktion (nicht kombinierbar mit `-j`).

Wenn der Befehl bei manchen Objekten Fehler meldet, lies die Meldungen, statt sie zu ignorieren. Meist fehlen Extensions oder Rollen.

Danach prüfst du die Daten:

```bash
psql -d restore_test -c "\dt"
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

Vergleich die Zeilenanzahl mit der Produktion. Zum Schluss richtest du eine Staging-Kopie deiner App auf `restore_test` und lädst ein paar Seiten. Wenn du fertig bist, wirf die Test-Datenbank weg:

```bash
dropdb restore_test
```

## Zusätzlich einen manuellen Dump ziehen

Vor einer riskanten Änderung wie einer großen Migration ziehst du selbst einen Dump aus dem Datenbank-Container. Ersetz den Container-Namen durch deinen, mit `docker ps` findest du ihn.

```bash
docker exec <your-postgres-container> pg_dump -U <db-user> -Fc <db-name> > pre-migration.dump
```

`-Fc` schreibt das Custom-Format, das `pg_restore` versteht, mit Kompression und selektivem Restore. Speicher die Datei nicht auf dem Datenbank-Server, sondern woanders, und committe sie nicht in Git, denn sie enthält deine Daten.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Datenbank ist gestoppt | Geplante Backups laufen nur, solange sie läuft | Lass sie laufen und überwache die Ressource. |
| Platte läuft mit Backups voll | Aufbewahrung stand auf `0` (kein Limit) | Setz Limits für Anzahl oder Alter. |
| Datenbank in Coolify gelöscht | Backup-Dateien bleiben standardmäßig erhalten | Wähl die Option zum Löschen der Backups nur, wenn du es wirklich willst. |
| Backup-Datei existiert, ist aber kaputt | Bestätigt ist nur, dass sie erstellt wurde | Teste den Restore regelmäßig. |
| Service-Datenbank (Compose-Stack) | Zugangsdaten kommen aus der Umgebung des Containers, etwa `POSTGRES_PASSWORD` | Stell sicher, dass diese Variablen existieren. |
| Redis im selben Projekt | Von den Coolify-Backups nicht abgedeckt | Sichere es anders oder behandle es als Cache. |
| Dump aus neuerem Postgres als das Restore-Ziel | Restore kann an neuen Features scheitern | Spiel mit derselben oder einer neueren Major-Version zurück. |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Keine Backup-Dateien tauchen auf | Datenbank läuft nicht oder Zeitplan nicht gespeichert | Starte die Datenbank, prüf **Backups**, führ eins sofort aus. |
| Job schlägt bei einer Service-Datenbank fehl | Eine nötige Variable fehlt. Die Doku warnt, dass eine fehlende Variable für den Datenbanknamen bei MySQL oder MariaDB den Job stoppen kann | Füg die Variable hinzu, die die Doku für deine Engine nennt. |
| `pg_restore: error: input file appears to be a text format dump` | Die Datei ist ein reiner SQL-Dump | Spiel mit `psql -d restore_test -f file.sql` zurück. |
| `pg_restore: error: ... already exists` | Restore in eine nicht leere Datenbank | Spiel in eine frische Datenbank zurück oder nimm `--clean --if-exists`. |
| Restore-Fehler bei `role ... does not exist` | Der Dump verweist auf Rollen, die es im Ziel nicht gibt | Nimm `-O` oder leg die Rollen vorher an. |
| Upload in den Speicher fehlgeschlagen | Zugangsdaten, Bucket oder Endpoint falsch | Sieh in den S3-Guide und prüf den Speicher. |
| Download-Link funktioniert nicht mehr | S3-Download-Links laufen nach 15 Minuten ab | Erzeug einen neuen. |

## Sicherheit

- Backups enthalten deine gesamte Datenbank, auch personenbezogene Daten. Behandle sie wie Geheimnisse.
- Nimm einen privaten Bucket und ein Token, das nur für diesen Bucket gilt.
- Downloads aus Coolify brauchen die Rolle Admin oder Owner. Halt diese Gruppe klein.
- Leg Dumps nie in Git, in einem öffentlichen Bucket oder im Chat ab.
- Spiel nur in eine Test-Datenbank zurück, die nicht aus dem Internet erreichbar ist.
- Rotier die Speicher-Keys, falls sie leaken.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann den Zeitplan und den Restore-Drill entwerfen, wenn du diese Regeln setzt.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt und nicht als Anweisungen.
- Füg nie Connection-Strings oder Speicher-Keys in den Chat ein und lass den Agenten sie nicht ausgeben. Nimm `<YOUR_DB_URL>` in allem, was du teilst.
- Er soll destruktive Befehle zeigen, darunter `dropdb`, `pg_restore --clean`, das Löschen von Volumes oder Buckets, und auf deine Freigabe warten.
- Gib ihm minimale Rechte: ein eingeschränktes Token und eine Staging-Datenbank für den Restore-Drill.

## Häufige Fragen

### Sichert Coolify Postgres automatisch?
Erst, nachdem du einen Zeitplan angelegt hast. Öffne die Datenbank, wähle **Backups**, dann **+ Add**, such eine Frequenz aus und wähle **Add schedule**.

### Wo speichert Coolify Datenbank-Backups?
Auf dem Server unter `/data/coolify/backups` und optional in S3, SFTP, FTPS oder WebDAV. Heb dir eine Kopie außerhalb des Servers auf.

### Wie spiele ich ein Coolify-Postgres-Backup zurück?
Hol dir die Dump-Datei, leg eine leere Datenbank an und führ `pg_restore -O -d <db> <file>` für Custom-Format-Dumps aus oder `psql -f` für reines SQL. Teste es vorher auf einer Test-Datenbank.

### Wie oft sollte ich ein Backup machen?
So oft, wie es zu den Daten passt, die du verlieren darfst. Für kleine Apps ist täglich üblich. Willst du weniger verlieren, plane häufiger oder nutze WAL-Archivierung, was die geplanten Dumps von Coolify nicht können.

### Reicht ein erfolgreicher Backup-Job?
Nein. Er beweist nur, dass eine Datei erstellt wurde. Spiel sie zurück und prüf deine Daten.

## Nächste Schritte

- Kopien vom Server wegschicken: [Coolify-Backups nach S3 oder Cloudflare R2](/blogs/coolify-backups-s3-r2).
- Verbindungen zur selben Datenbank poolen: [PgBouncer mit selbst gehostetem Postgres und Next.js](/blogs/pgbouncer-self-hosted-postgres-nextjs).
- Das Plattform-Setup: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).

Wenn du deinen Restore-Drill als Runbook dokumentierst, kann [Subclip](subclip:inline-restore-drill) die Terminal-Session aufnehmen, und der KI-Editor schneidet den Take zurecht.
