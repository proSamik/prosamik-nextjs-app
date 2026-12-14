---
title: Coolify-Projekte und Environments für Next.js sinnvoll aufbauen
seoTitle: Coolify: Projekte und Environments sinnvoll aufbauen
description: Was Projekte, Environments und Ressourcen in Coolify sind, wie du sie für eine Next.js-App mit Datenbank aufteilst und wo Shared Variables ins Spiel kommen.
category: Deployment
publishedAt: 2026-11-18T21:35:15+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 27
readTime: 8 min
primaryKeyword: coolify projekte environments
keywords: [coolify projekte, coolify environments, coolify shared variables, coolify staging production, coolify ressourcen]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So zeigst du einem Teammitglied, wie dein Aufbau aus Projekten und Environments funktioniert.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Guides ranken und von KI-Suchen zitiert werden. So siehst du, ob man deine Deployment-Docs findet.
---

In Coolify hostet ein Server Projekte, ein Projekt enthält Environments, und ein Environment enthält Ressourcen wie deine Next.js-App und ihre Datenbank. Wenn du diesen Aufbau früh sauber hinbekommst, bleiben Staging und Production getrennt, und Variablen sind leichter zu verwalten. Hier erkläre ich dir jede Ebene und einen Aufbau, der für eine Next.js-App funktioniert.

Vorab eine Einschränkung: Die Coolify-Doku-Seiten, die ich abrufen konnte, behandeln die Konzepte und Shared Variables, aber nicht jeden Button zum Klonen oder Verschieben von Ressourcen. Wo ich ein UI-Detail nicht prüfen konnte, sage ich das dazu.

![Diagramm: Ein Server enthält das Projekt my-app mit zwei Environments. Production hat eine web-Ressource für die Next.js-App auf app.example.com und eine postgres-Ressource, die sie zur Laufzeit über MY_DB_URL erreicht. Staging hat eine eigene web-Ressource auf dem Staging-Branch unter staging.example.com und eine separate postgres-Datenbank. Beide web-Ressourcen referenzieren eine geteilte Projektvariable.](https://cdn.prosamik.com/blogs/coolify-projects-environments-nextjs/coolify-project-environment-resource-diagram-20261214.webp)

## Die kurze Antwort

Nimm ein Projekt pro Produkt und darin Environments wie production und staging. Die Next.js-App und ihre Postgres-Datenbank kommen als getrennte Ressourcen in dasselbe Environment. Für Werte, die mehrere Ressourcen brauchen, nutzt du Shared Variables mit der Schreibweise `{{project.NAME}}`. Secrets setzt du nur zur Laufzeit.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Coolify | Self-hosted, aktuelle Doku |
| App | Next.js 16 mit Railpack oder Dockerfile |
| Datenbank | Postgres als eigene Coolify-Ressource |
| Platzhalter | `app.example.com`, `MY_DB_URL`, `my-app` |

## Die vier Konzepte

So definiert die Concepts-Seite von Coolify sie.

| Begriff | Bedeutung |
| --- | --- |
| Server | Ein Rechner, auf dem Anwendungen oder Services laufen, eigene Hardware oder gemietet |
| Project | Eine Gruppe aus Environments und Ressourcen, die du auf deinem Server deployt hast; auf einem Server können mehrere Projekte laufen |
| Environment | Ein Setup, das bestimmt, wie deine Ressourcen arbeiten, zum Beispiel development zum Testen und production für die Live-App |
| Resource | Eine Anwendung oder ein Service, den du einrichtest, etwa eine Website, eine Datenbank oder eine API, jeweils mit eigenen Domains, Backups und Healthchecks |

Das Verhältnis laut Doku: Ein Server hostet ein oder mehrere Projekte, jedes Projekt enthält eigene Environments und Ressourcen, und jede Ressource läuft als Docker-Container.

## Ein Aufbau, der für eine Next.js-App funktioniert

Für meine eigene kleine Seite hat sich diese Aufteilung bewährt: ein Projekt, ein production-Environment und zwei Ressourcen, nämlich die Next.js-Anwendung und eine Postgres-Datenbank. Die App wird mit Railpack gebaut, und die Datenbank ist eine eigene Ressource und steckt nicht im App-Container.

```text
Project: my-app
  Environment: production
    Resource: Next.js app (Git, Railpack)   -> app.example.com
    Resource: Postgres database
  Environment: staging
    Resource: Next.js app (Git, staging branch)
    Resource: Postgres database (separate)
```

Staging bekommt eine eigene Datenbank. Staging auf die Production-Datenbank zu zeigen ist der häufigste Weg, bei einem Test echte Daten kaputtzumachen.

## Schritt 1: Projekt anlegen

Klick im Dashboard auf **New Project**, gib einen Namen ein und klick auf **Continue**. Öffne dann das Projekt und klick auf **Create New Resource**. So läuft es in Coolifys Guide zur ersten App.

## Schritt 2: Ressourcen zu einem Environment hinzufügen

Füg zuerst die Git-Anwendung hinzu und wähl Build Pack und freigegebenen Port. Danach kommt die Datenbank als zweite Ressource ins selbe Environment. Wie du die App-Seite konfigurierst, steht in [Next.js auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).

Wie man zusätzliche Environments anlegt, eines klont oder eine Ressource zwischen Environments verschiebt, konnte ich auf den abgerufenen Seiten nicht prüfen. Schau in die aktuelle Coolify-Oberfläche und Doku, bevor du dich darauf verlässt.

## Schritt 3: App mit der Datenbank verbinden

Ressourcen im selben Environment können einander erreichen. Gib der App ihren Connection String als Runtime-Variable, nicht als Build-Variable.

```text
MY_DB_URL=<copy the internal URL from the database resource, set in the secret UI>
```

In Coolifys Variableneinstellungen gibt es unabhängige Schalter für **Build time** und **Runtime**. Neue Variablen sind standardmäßig für beides aktiv. Bei einer Datenbank-URL, die die App erst nach dem Start liest, setzt du Build time auf "Not available during build". Laut Doku können Build-Argumente außerdem in den Image-Metadaten sichtbar bleiben, und für sensible Build-Werte gibt es Docker-BuildKit-Secrets, sofern der Build-Server BuildKit unterstützt.

## Schritt 4: Shared Variables

Mit Shared Variables verweist du aus vielen Ressourcen auf einen Wert, statt ihn zu kopieren. Coolify dokumentiert vier Scopes: Team, Project, Environment und Server. Variablen auf Projektebene nutzen die Syntax `{{project.VARIABLE_NAME}}`, und die Environment-Seite zeigt `{{environment.DATABASE_URL}}` als Beispiel.

Fakten aus der Doku, die du kennen solltest:

- Eine Shared Variable anzulegen fügt sie keiner Ressource hinzu. Du trägst den Verweis dort ein, wo die Ressource ihn braucht, und deployst oder startest dann neu.
- Verweise auf Server-Variablen werden über den Server aufgelöst, auf dem die Ressource läuft.
- Löschst du eine Shared Variable, verschwinden ihre Verweise nicht aus der Konfiguration der Ressourcen.
- Verweise auf gesperrte (locked) Shared Variables bleiben Verweise und legen das Secret nicht offen, wenn du den Copy-Button benutzt.

Beispiel für einen Verweis in den Variablen einer Ressource:

```text
MY_ANALYTICS_HOST={{project.MY_ANALYTICS_HOST}}
```

## Namen, die lesbar bleiben

Benenn Projekte nach Produkten, Environments nach Stufen und Ressourcen nach dem, was sie tun. Etwa `my-app` fürs Projekt, `production` und `staging` für die Environments und `web` und `postgres` für die Ressourcen. So behältst du Dashboard und Deployment-Logs im Blick, auch wenn du mehrere Server hast. Lass Daten und Personennamen weg, die veralten schnell. Laut Coolify-Doku hat jede Ressource eigene Domains, Backups und Healthchecks. Ein klarer Ressourcenname sagt dir also auch, welche Einstellungen du gerade bearbeitest.

## Schritt 5: Staging und Production trennen

Gib jedem Environment eigene Domain, eigenen Branch und eigene Datenbank. Läuft die Staging-App auf `staging.example.com` und deployt aus einem Staging-Branch, kommt eine kaputte Änderung nie an Production heran. Richte in jedem Environment einen Healthcheck ein, damit ein fehlerhaftes Deploy auffällt, wie im [Healthcheck-Guide](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Zwei Apps in einem Projekt | Beide liegen in derselben Gruppe, in getrennten Containern | Passt für ein Produkt; für unabhängige Produkte nimm getrennte Projekte |
| Secret als Build time markiert | Kann in den Image-Metadaten sichtbar sein | Nur Runtime oder BuildKit-Secrets nutzen |
| Shared Variable gelöscht | Verweise bleiben in der Ressourcen-Konfiguration | Verweise von Hand entfernen |
| Variable geändert | Laufende Container übernehmen sie nicht | Neu deployen oder neu starten |
| Ressource auf einem reinen Build-Server | Nicht erlaubt | Build-Server können keine Ressourcen hosten |
| Preview Deployments | Nicht dasselbe wie ein Staging-Environment | Getrennt behandeln |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| App erreicht die Datenbank nicht | Falscher Connection String, oder anderes Environment oder Netzwerk | Die interne URL der Datenbank-Ressource verwenden |
| `NEXT_PUBLIC_`-Wert im Browser leer | Variable beim Build nicht verfügbar | Build time aktivieren und neu bauen |
| Shared Variable erscheint als Klartext | Falscher Scope oder falsche Syntax | `{{project.NAME}}` prüfen und ob die Variable in diesem Scope existiert |
| Staging hat Production-Daten verändert | Gemeinsame Datenbank | Staging eine eigene Datenbank geben |
| Änderung wirkt nicht | Container nicht neu gestartet | Neu deployen |

## Sicherheit

- Markier Secrets nicht als Build time, außer der Build braucht sie wirklich.
- Nutz gesperrte Shared Variables für Secrets, damit der Copy-Button sie nicht verrät.
- Halt Zugangsdaten für Production und Staging getrennt.
- Commit keine `.env`-Dateien und entfern sie aus den Images.
- Gib dem Datenbank-User nur die Rechte, die die App braucht.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten keine Variablenwerte ausgeben.
- Er soll destruktive Aktionen (Ressource, Environment oder Volume löschen, Force Deploys) vorher zeigen und auf deine Freigabe warten.
- Gib ihm einen API-Token mit begrenztem Scope und arbeite zuerst in einem Staging-Environment.

## Häufige Fragen

### Was ist der Unterschied zwischen einem Projekt und einem Environment in Coolify?
Ein Projekt ist die oberste Gruppe. Ein Environment, etwa production oder development, liegt darin und bestimmt, wie seine Ressourcen arbeiten.

### Kann ich mehrere Projekte auf einem Server betreiben?
Ja. Laut Coolify-Doku können auf einem Server mehrere Projekte laufen, zum Beispiel getrennt für Hobby und Arbeit.

### Was ist eine Ressource?
Eine Anwendung oder ein Service, den du einrichtest, etwa eine Website, eine Datenbank oder eine API. Jede läuft als Docker-Container.

### Wie funktionieren Shared Variables?
Du definierst einen Wert auf Team-, Projekt-, Environment- oder Server-Ebene und verweist dann in jeder Ressource, die ihn braucht, darauf, zum Beispiel mit `{{project.NAME}}`.

### Soll die Datenbank im selben Environment liegen wie die App?
Bei mir ist sie eine eigene Ressource neben der App. Nimm pro Environment eine eigene Datenbank.

## Nächste Schritte

- Erst installieren und deployen: [Next.js auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Auf mehrere Maschinen verteilen: [Mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify).
- Du kommst von Vercel: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).
