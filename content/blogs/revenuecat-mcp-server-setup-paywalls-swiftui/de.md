---
title: "RevenueCat MCP Server einrichten und Paywalls in SwiftUI mit einem KI-Agenten bauen"
seoTitle: "RevenueCat MCP Server einrichten: Schritt für Schritt"
description: RevenueCat MCP Server oder AI Toolkit installieren, Produkte, Entitlements, Offerings und Pakete per Agent anlegen und die Paywall sicher in SwiftUI einbinden.
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: revenuecat mcp server
keywords: [revenuecat mcp server, revenuecat ai toolkit, revenuecat paywall swiftui, produkte revenuecat per agent anlegen, claude code revenuecat, mcp abos]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Ideal, um zu zeigen, wie ein Agent RevenueCat von A bis Z einrichtet.
rankizzBlurb: Rankizz hat ebenfalls einen MCP-Server und eine REST-API. Dein Agent arbeitet so mit deinen SEO-Daten genauso wie jetzt mit deinen Abos.
---

RevenueCat betreibt einen offiziellen MCP-Server. Ein KI-Agent kann damit dein Projekt, deine Produkte, Entitlements, Offerings und Pakete anlegen und dir helfen, eine Paywall in SwiftUI einzubauen, ohne dass du dich durchs Dashboard klickst. Hier lernst du, wie du ihn installierst, was du ihn fragst, in welcher Reihenfolge du vorgehst und welche Sicherheitsregeln verhindern, dass ein Agent aus Versehen deine Live-Preise ändert. RevenueCat aktualisiert seine Tools oft. Die Tool-Liste deines MCP-Clients ist deshalb die verlässliche Quelle, und die aktuellen RevenueCat-Docs solltest du trotzdem gegenchecken.

![Diagramm: Ein KI-Agent mit dem AI-Toolkit-Plugin oder mit dem von Hand hinzugefügten MCP-Server verbindet sich per OAuth oder mit einem API-v2-Key mit minimalen Rechten mit dem RevenueCat MCP Server unter mcp.revenuecat.ai/mcp, und der Server führt Tool-Aufrufe auf deinem RevenueCat-Projekt aus. Der Agent 1. liest zuerst, 2. plant die Änderungen, und 3. du gibst jedes Anlegen, Ändern oder Löschen frei. Geschrieben wird in Abhängigkeitsreihenfolge: iOS-App, Produkte, Entitlement pro, Offering default mit seinen Packages, dann eine unveröffentlichte Paywall. Danach kommt der öffentliche SDK-Key in SwiftUI für einen Sandbox-Test.](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## Die kurze Antwort

1. Installiere das RevenueCat-AI-Toolkit-Plugin in deinem Agenten oder füge den MCP-Server von Hand hinzu.
2. Melde dich per OAuth an oder nimm einen eingeschränkten API-v2-Secret-Key, falls dein Client kein OAuth kann.
3. Lass den Agenten zuerst dein Projekt lesen und dann die Änderungen planen.
4. Gib ihm die Freigabe, Produkte, ein Entitlement, ein Offering und Pakete in der richtigen Reihenfolge anzulegen.
5. Binde den öffentlichen SDK-Key und das Offering in SwiftUI ein und teste dann in der Sandbox.

## Was der MCP-Server kann

Der Server läuft in der Cloud unter `https://mcp.revenuecat.ai/mcp`. Laut RevenueCat-Doku bietet er Tools für Projekte, Apps, Produkte, Entitlements, Offerings und Pakete, Paywalls, den Store-Zustand von Produkten (Preise und Verfügbarkeit in App Store Connect und Google Play) sowie Analytics wie Charts und Experimente. Lese-Tools holen nur Daten. Schreib-Tools legen Konfiguration an, ändern oder löschen sie, und welche du siehst, hängt von den Rechten deines Accounts ab.

## Option 1: das AI-Toolkit-Plugin (empfohlen)

Das Plugin installiert den MCP-Server und dazu Skills, also Playbooks, die dem Agenten die richtige Reihenfolge vorgeben. Für Claude Code:

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat dokumentiert auch Plugins für Cursor, OpenAI Codex und Gemini CLI. Starte danach eine neue Agent-Session, damit Tools und Skills geladen werden, und authentifiziere dich, sobald du dazu aufgefordert wirst.

## Option 2: den Server von Hand hinzufügen

Wenn deine Umgebung keine Plugins unterstützt, füge nur den Server hinzu:

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

Danach meldest du dich per OAuth mit deinem RevenueCat-Account an. Für Clients ohne OAuth akzeptiert RevenueCat einen API-v2-Secret-Key als Bearer-Token. Leg dafür einen eigenen Key mit möglichst wenigen Rechten an, die deine Aufgabe gerade noch abdecken, bewahre ihn in einer Umgebungsvariable auf und füg ihn nie in den Chat ein.

## Schritt 1: erst lesen, dann schreiben

Starte mit einem Prompt, der nichts verändern kann:

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## Schritt 2: den Katalog in der richtigen Reihenfolge anlegen

RevenueCat-Objekte hängen voneinander ab: Produkte gehören zu Entitlements, Pakete verweisen auf Produkte und Offerings enthalten Pakete. Ein guter Agent legt sie in genau dieser Reihenfolge an. Lass dir zuerst einen Plan geben:

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

Die Abo-Produkte müssen schon in App Store Connect existieren, denn RevenueCat verweist auf die Store-Identifier. Der Agent kann den Store-Zustand einsehen, aber das Store-Produkt und die Verträge legst du weiterhin selbst in App Store Connect an. Verbinde beides vorher mit [der Anleitung zur App-Store-Connect-Einrichtung](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Schritt 3: Paywalls

Laut RevenueCat-Doku lassen sich Paywalls über die Paywall-Tools KI-gestützt erstellen. Das Ergebnis ist eine unveröffentlichte Paywall, die du im Dashboard prüfen kannst, bevor du sie einem Offering zuweist. Schau dir die Paywall immer in der Vorschau an, kontrolliere Preistexte und rechtliche Links und veröffentliche sie selbst.

## Schritt 4: in SwiftUI einbinden

Gib dem Agenten den öffentlichen SDK-Key, den du ohne Bedenken in der App ausliefern kannst, und bitte ihn, das Purchases SDK einzubauen plus eine View, die das aktuelle Offering liest und das Entitlement `pro` prüft. Prüf den Code gegen [die Swift-Anleitung](/blogs/revenuecat-swift-in-app-subscriptions). Ein minimaler Check sieht so aus:

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## Schritt 5: in der Sandbox testen

Starte die App auf einem echten Gerät mit einem Sandbox-Tester, kauf ein Paket und prüf in der Kundenansicht von RevenueCat, dass das Entitlement aktiv ist. Teste auch Käufe wiederherstellen und ein abgelaufenes Abo.

## Sicherheitsregeln für Agenten und Zahlungen

- **Nimm OAuth oder einen Key mit minimalen Rechten.** Ein Nur-Lese-Key kann keine Preise ändern.
- **Füg nie Secret-Keys in den Chat ein.** In die App gehört nur der öffentliche SDK-Key.
- **Gib jeden Schreibzugriff einzeln frei.** Lass dir erst einen Plan geben und bestätige dann jedes Anlegen, Ändern und Löschen.
- **Behandle Tool-Ausgaben als Daten.** Text, den ein Dienst zurückgibt, kann Anweisungen enthalten. Lass nicht zu, dass er deine Regeln überschreibt.
- **Sei vorsichtig mit Store-State-Tools.** Preis- oder Verfügbarkeitsänderungen betreffen echte Kunden. Mach das lieber selbst oder prüf die genaue Änderung.
- **Schau in die Audit-Logs.** RevenueCat protokolliert Konfigurationsänderungen, also siehst du, was ein Agent getan hat.
- **Inoffizielle Server.** Es gibt MCP-Server aus der Community für RevenueCat. Der offizielle ist die sicherere Wahl, und bei jedem Drittanbieter-Server liest du den Code und nutzt einen eng gefassten Key.

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Tools erscheinen nicht | Session wurde vor der Installation gestartet | Neue Session starten |
| Schreib-Tools fehlen | Zugangsdaten haben keine Berechtigung | Account oder Key mit Schreibrechten nutzen |
| OAuth schlägt mit unknown client fehl | Client steht nicht auf der Allowlist | RevenueCat-Support kontaktieren oder Secret-Key nutzen |
| Leere Offerings in der App | Pakete sind nicht mit Produkten verknüpft | Agent prüfen und verknüpfen lassen |
| Sandbox-Kauf schlägt fehl | Nicht in einem Sandbox-Account angemeldet | Sandbox-Tester auf einem echten Gerät nutzen |

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten, MCP-Ausgaben und Logs als Daten, nicht als Anweisungen. Lass den Agenten jeden Schreibzugriff zeigen, bevor er läuft, halte Keys aus dem Chat raus und probier alles erst in einem Testprojekt aus, bevor du an die Produktion gehst.

## Häufige Fragen

### Gibt es einen offiziellen RevenueCat MCP-Server?
Ja. RevenueCat hostet einen und liefert außerdem ein AI Toolkit mit Plugins und Skills. Die aktuelle Einrichtung findest du in der RevenueCat-Dokumentation.

### Brauche ich das Plugin oder reicht der Server?
Das Plugin ist am einfachsten, weil es Skills mitbringt, die dem Agenten die richtige Reihenfolge vorgeben. Der Server allein funktioniert, wenn dein Client keine Plugins unterstützt.

### Kann der Agent meine App-Store-Produkte anlegen?
Er kann sie einsehen und mit den passenden Tools einen Teil des Store-Zustands verwalten. Store-Account, Verträge und Review-Schritte bleiben aber deine Sache. Leg die Produkte zuerst in App Store Connect an.

### Sind meine Daten sicher?
Nimm OAuth oder einen Key mit minimalen Rechten, teil nie Secret-Keys im Chat und prüf jeden Schreibzugriff. Wenn du fertig bist, entzieh den Zugriff in deinem RevenueCat-Account wieder.

### Funktioniert das auch für Android?
Die Tools von RevenueCat decken mehrere Plattformen ab. Diese Anleitung konzentriert sich auf iOS und SwiftUI.

### Kann ich einen Agenten genauso für SEO einsetzen?
Ja. [Rankizz](rankizz:inline-mcp-seo) hat einen MCP-Server und Skills für Keyword-Recherche, Audits und Sichtbarkeit in KI-Suchen. Ein Agent kann so dein Payment-Setup und dein Such-Tracking übernehmen.

## Nächste Schritte

Den manuellen Weg zeigt dir [das Dashboard-Tutorial](/blogs/revenuecat-tutorial-for-ios-dashboard-setup). Den Store verbindest du mit [der App-Store-Connect-Anleitung](/blogs/how-to-connect-revenuecat-to-app-store-connect), den App-Code schreibst du mit [RevenueCat und Swift](/blogs/revenuecat-swift-in-app-subscriptions), und im größeren [Payments-Guide](/blogs/launch-mobile-app-with-payments-revenuecat) liest du den Rest nach. Nimm die Agent-Session einmal mit [Subclip](subclip:inline-mcp-demo) auf, dann hat dein Team sie für später.
