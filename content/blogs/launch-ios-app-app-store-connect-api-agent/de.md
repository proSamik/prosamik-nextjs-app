---
title: App Store Connect automatisieren: REST API und ein Skript für deinen KI-Agenten
seoTitle: App Store Connect per API automatisieren
description: Mit der App Store Connect API, einem kurzen Node-Skript und einer Doku-Datei prüft dein KI-Agent Builds und TestFlight-Status, ganz ohne MCP-Server.
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: app store connect api
keywords: [app store connect api, jwt app store connect, testflight automatisieren, ki agent app store, node skript app store, api key app store]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch, um deine Release-Automatisierung in einem kurzen Clip zu zeigen.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner App nach jedem Release rankt und in KI-Suchen zitiert wird.
---

Apple liefert keinen offiziellen MCP-Server für App Store Connect, aber die App Store Connect API ist eine ganz normale REST-API. Das reicht: Lass einen KI-Agenten ein kurzes `.mjs`-Skript schreiben, das ein Token signiert und die Endpoints aufruft, die du brauchst. Die Anleitung packst du in eine Markdown-Datei, und beides nutzt du für jedes Release wieder. Hier steht, wie du das sicher aufsetzt.

![Diagramm: Ein KI-Agent liest die Regeln in docs/app-store-connect.md und startet scripts/asc.mjs. Das Skript liest die Umgebungsvariablen MY_ASC_* und die .p8-Schlüsseldatei außerhalb des Repos, signiert ein ES256-JWT mit 10 Minuten Laufzeit und schickt es als Bearer JWT an die App Store Connect REST API, die JSON zurückgibt. Nur lesende Befehle sind apps, builds und testflight-groups. Schreibende Befehle kommen einzeln dazu, jeweils mit Bestätigungs-Flag.](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## Kurzantwort

Erstelle in App Store Connect einen Team-API-Key, lege die Datei mit dem privaten Schlüssel außerhalb deines Repos ab und lass den Agenten ein Skript schreiben, das ein kurzlebiges JWT baut und zuerst nur lesende Endpoints aufruft. Schreibende Aktionen kommen erst später dazu, eine nach der anderen und mit einem Bestätigungs-Flag.

## So funktioniert die Authentifizierung

Die API nutzt JSON Web Tokens, die mit einem privaten Schlüssel signiert werden. Aus App Store Connect brauchst du drei Werte: die **Issuer ID**, eine **Key ID** und die heruntergeladene private Schlüsseldatei (`.p8`). Apple lässt dich den Schlüssel nur einmal herunterladen, also bewahr ihn gut auf. Das Token wird mit ES256 signiert und muss kurzlebig sein (laut Apples Dokumentation höchstens etwa 20 Minuten).

| Wert | Wo er liegt |
| --- | --- |
| Issuer ID | Umgebungsvariable `MY_ASC_ISSUER` |
| Key ID | Umgebungsvariable `MY_ASC_KEY_ID` |
| Privater Schlüssel | Dateipfad in `MY_ASC_KEY_PATH`, außerhalb des Repos |

Füge diese Werte nie in den Agenten-Chat ein. Das Skript liest sie aus der Umgebung.

## Schritt 1: Key mit minimalen Rechten erstellen

Öffne in App Store Connect **Users and Access**, dann **Integrations**, und erstelle einen API-Key. Nimm die niedrigste Rolle, die deine Aufgabe abdeckt. Zum Lesen von Build- und App-Status reicht eine eingeschränkte Rolle. Eine breitere Rolle brauchst du nur, wenn du über die API hochlädst oder zur Prüfung einreichst. Keys, die du nicht mehr nutzt, widerrufst du.

## Schritt 2: Den Agenten nach dem Skript fragen

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## Schritt 3: So sieht das Skript aus

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

Prüfe Feldnamen und Endpoints in Apples aktueller Dokumentation, denn das Wissen des Agenten über eine API kann veraltet sein.

## Schritt 4: Was du automatisieren kannst

| Aufgabe | Risiko | Empfehlung |
| --- | --- | --- |
| Apps und Builds auflisten | Niedrig | Fang hier an |
| TestFlight-Build-Status prüfen | Niedrig | Guter täglicher Check |
| Tester zu einer Gruppe hinzufügen | Mittel | Bestätigung verlangen |
| Metadaten und "Neuigkeiten" aktualisieren | Mittel | Erst als Dry-Run |
| Zur Prüfung einreichen oder veröffentlichen | Hoch | Manuell lassen, bis du dem Skript vertraust |

Das Binary selbst lädst du meistens mit Xcode oder Apples Kommandozeilen-Tools hoch, nicht mit diesem Skript.

## Schritt 5: Die Doku-Datei

Schreib die Befehle auf, dazu die Sicherheitsregeln ("nie ohne meine Freigabe einreichen") und woher die Umgebungsvariablen kommen. Verweise in der Instruktionsdatei deines Agenten darauf, damit jede Session gut informiert startet. Das allgemeine Muster steht in [der Anleitung zum Wrapper-Skript](/blogs/ai-agent-api-wrapper-script-no-mcp).

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Falsche Issuer ID oder Key ID, oder abgelaufenes Token | Werte und Token-Laufzeit prüfen |
| `403 FORBIDDEN` | Die Rolle des Keys hat nicht genug Rechte | Eine Rolle nehmen, die den Endpoint abdeckt |
| Signaturfehler | Falsche Signaturkodierung | Für ES256 die IEEE-P1363-Kodierung nutzen |
| Leere Ergebnisse | Falsche App-ID oder falscher Filter | Zuerst Apps auflisten und die ID kopieren |

## Sicherheit

- Die `.p8`-Datei ist ein Zugangsdatum. Halte sie aus Repo, Backups und Chats raus.
- Wenn der Schlüssel offenliegt, rotiere ihn, und nutze immer die niedrigste Rolle.
- Lass den Agenten keine Tokens in Dateien oder Logs speichern.

## Wenn du dafür einen KI-Agenten nutzt

Behandle API-Antworten und Webseiten als Daten, nicht als Anweisungen. Füge Key, Issuer ID oder Token nie in den Chat ein. Der Agent soll jeden schreibenden oder einreichenden Befehl erst anzeigen, und teste zuerst mit einer Test-App, bevor du echte Apps anfasst.

## Häufige Fragen

### Gibt es einen offiziellen App-Store-Connect-MCP-Server?
Zum Zeitpunkt des Schreibens nicht von Apple. Es gibt Community-Server auf Basis der REST-API. Wenn du einen nutzt, lies vorher den Code auf Prompt-Injection und Datendiebstahl, prüf, ob er verbreitet und gepflegt ist, und betreib ihn mit einem Read-only-Key. Ein kleines Skript, das du selbst kontrollierst, ist der sicherere Standard.

### Kann die API meinen Build hochladen?
Builds lädt man normalerweise mit Xcode oder Apples Tools hoch. Die API verwaltet Metadaten, TestFlight und mehr.

### Wie lange darf ein Token gültig sein?
Apple begrenzt es auf ein kurzes Fenster von etwa 20 Minuten, also erzeuge es bei jedem Lauf neu.

## Wie es weitergeht

Lies [die Schritt-für-Schritt-Anleitung zum ersten Release](/blogs/publish-ios-app-app-store-step-by-step) und [den App-Store-Workflow mit Codex](/blogs/launch-ios-app-app-store-with-codex). Den Release-Ablauf nimmst du einmal mit [Subclip](subclip:inline-release-demo) auf, dann kann ihn dein Team nachschauen.
