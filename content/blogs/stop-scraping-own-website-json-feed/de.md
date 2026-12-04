---
title: Schluss damit, die eigene Website aus der App zu scrapen: Daten in einen JSON-Feed mit Fallback verlagern
seoTitle: Eigene Website nicht mehr scrapen: JSON-Feed für iOS
description: Ersetze HTML-Scraping in deiner iOS-App durch einen JSON-Feed aus deiner Next.js-API, liefere erst die App mit Fallback aus und cache die Liste für offline.
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: api statt web scraping app
keywords: [api statt web scraping app, eigene website nicht scrapen, json feed für ios app, cache then network swift, nextjs route handler json feed, ios app html parsing fragil, abwärtskompatible api ios, swift urlsession json cache, app von website markup entkoppeln]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: Der AI Video Editor von Subclip für das iPhone lädt seine 281 Motion-Graphics-Vorlagen aus dem hier beschriebenen Feed von subclip.app, samt Postern und Vorschauen in einer einzigen JSON-Antwort.
rankizzBlurb: Rankizz zeigt dir, ob deine Entwickler-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Wenn deine App Daten aus dem HTML deiner eigenen Website liest, geht sie kaputt, sobald jemand diese Seite umbaut. Die Lösung ist klein: Pack die Felder, die die App braucht, in einen JSON-Endpunkt, lass die App zuerst dort lesen und behalte das alte HTML-Parsing nur als Fallback, bis die Server-Änderung live ist. Nach diesem Guide weißt du, wie du den Wechsel ohne abgestimmtes Release hinbekommst und wie du die Liste cachst, damit sie auch offline angezeigt wird.

Mir ist das in meiner iPhone-App passiert. AI Video Editor von Subclip zeigt die 281 Motion-Graphics-Vorlagen von subclip.app. Namen und Kategorien kamen aus einer ordentlichen API, aber das Posterbild und das Vorschauvideo jeder Vorlage habe ich per regulärem Ausdruck aus der öffentlichen Galerieseite gefischt. Der Code unten ist aus den echten Swift- und Next.js-Dateien vereinfacht.

![Diagramm: Vorher ruft die iPhone-App die Such-API für Namen und Kategorien auf, lädt dann das HTML der öffentlichen Galerie und zieht per Regex Poster- und Vorschau-Links heraus, was bei jeder Layout-Änderung bricht. Nachher zeigt die App ihre gecachte Liste und holt name, category, posterUrl, previewUrl und portrait in einer Antwort von der Such-API. Die Galerieseite lädt sie nur, wenn ein Eintrag keine posterUrl hat, speichert die Liste als web-templates.json im Caches-Ordner und lädt den Code einer Vorlage erst, wenn jemand sie benutzt.](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## Warum es ein Problem ist, die eigene Seite zu scrapen

Es fühlt sich harmlos an, schließlich gehören dir beide Seiten. Ist es aber nicht:

- **Die Seite ist für Menschen gebaut.** Wer die Galerie umgestaltet, denkt an Besucher und nicht an eine App, die das Markup durchgrept. Ein neues Layout, ein umbenanntes Feld oder eine andere Framework-Version ändert still und leise, was der Regex sieht.
- **Die App lässt sich nicht schnell fixen.** Eine Webseite ändert sich mit einem Deploy. Eine kaputte App wartet auf einen neuen Build, den App Review und darauf, dass Nutzer updaten.
- **Der Fehler ist leise.** Bei mir wäre nichts abgestürzt. Die Vorlagen wären mit Namen erschienen, aber als graue Karten ohne Thumbnails und Vorschauen. Niemand bekommt einen Fehler, den er melden könnte.
- **Es ist schwergewichtig.** Die App hat bei jedem Refresh die komplette Galerieseite geladen, nur um ein paar hundert Links auszulesen.

Meine erste Reaktion, als Claude auf das Risiko hinwies, war: „Sorry, das habe ich nicht verstanden." Die einfache Version: Die App holt sich die Details aus einer Liste für Apps, die Bilder aber von einer Seite für Menschen, und Seiten für Menschen ändern sich.

## Die kurze Antwort

1. Finde heraus, was die App scrapt (hier: `posterUrl`, `previewUrl` und die Ausrichtung), und prüfe, ob der Server diese Werte schon hat.
2. Füge sie dem JSON-Endpunkt hinzu, den die App ohnehin aufruft. Neue Felder brechen bestehende Clients nicht.
3. Lass die App die JSON-Felder nutzen, wenn sie da sind, und das HTML nur laden und parsen, wenn sie fehlen.
4. Liefere die App aus, wann sie fertig ist, und deploye den Server, wann er fertig ist. Beide Reihenfolgen funktionieren.
5. Cache die letzte gute Liste auf dem Gerät, zeig sie zuerst an und ersetze sie nach dem Netzwerkaufruf.
6. Lösche den HTML-Fallback, sobald jeder Server die neuen Felder liefert.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Web | Next.js App Router Route Handler unter `/api/motion-templates/search` |
| App | SwiftUI-iPhone-App, `URLSession`, `JSONSerialization` |
| Daten | 281 Vorlagen (HyperFrames, Remotion und HTML/CSS), jeweils mit Posterbild und Vorschauvideo |
| Cache | Eine JSON-Datei im Caches-Verzeichnis der App |
| Platzhalter hier | `app.example.com`, `/api/templates/search`, `/templates` |

## Schritt 1: Herausfinden, was die App scrapt

Such in der App nach HTML-Parsing. Bei mir ließ eine Funktion einen regulären Ausdruck über die eingebetteten Seitendaten der Galerie laufen:

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

Das Muster hängt an der exakten Feldreihenfolge und dem Escaping von Daten, die ein Web-Framework in die Seite serialisiert. Jede Änderung an der Galerie-Komponente würde es brechen. Schreib dir jeden Wert auf, den der Scraper herausholt. Das sind die Felder, die dein Feed braucht.

## Schritt 2: Die Felder zum JSON-Feed hinzufügen

Schau nach, woher die Seite die Werte nimmt. Bei mir hatte jeder Vorlagen-Datensatz auf dem Server schon `posterUrl`, `previewUrl`, `width` und `height`, nur der Such-Feed hat sie nicht mitgeliefert. Die Änderung waren drei Zeilen im Route Handler:

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

Felder hinzuzufügen ist abwärtskompatibel. Die Suchbox der Website, die denselben Feed nutzt, ignoriert Felder, die sie nicht liest. Schreib einen Kommentar dazu, dass eine App von der Struktur abhängt, damit der Nächste sie nicht wegkürzt.

Nach einem Deploy solltest du die neuen Felder mit curl sehen:

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## Schritt 3: Erst den Feed lesen, dann auf die Seite zurückfallen

Die App soll nicht auf das Server-Deploy warten, und alte Server (oder eine gecachte CDN-Antwort) liefern noch eine Weile die alte Form. Deshalb nimmt die App die neuen Felder, wenn sie da sind, und holt die Seite nur, wenn bei irgendeinem Eintrag welche fehlen:

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

Drei Details sind wichtig:

- **Der Fallback läuft mit `try?`.** Schlägt der Seitenabruf oder der Regex fehl, erscheinen die Vorlagen trotzdem, nur ohne Bilder. Der Feed entscheidet, ob die Liste überhaupt lädt.
- **Fallback pro Feld.** Jedes Feld bevorzugt den Feed und nimmt den gescrapten Wert nur, wenn der Feed ihn nicht geschickt hat.
- **Ein Kommentar mit Ablaufbedingung.** Bei mir steht darin, dass der Fallback verschwinden kann, sobald jeder Server die Felder liefert. Ohne diese Notiz bleibt toter Code ewig stehen.

Ich habe es vor dem Server-Deploy auf dem Handy geprüft: Alle 281 Vorlagen zeigten Thumbnails, über den Fallback. Nach dem Deploy nutzt derselbe Build den Feed und lädt die Seite nie.

## Schritt 4: Die Liste cachen und im Hintergrund aktualisieren

Die Vorlagen stecken im Home-Screen, im Tab „Vorlagen" und im Motion-Sheet des Editors, also soll die Liste sofort da sein und offline funktionieren. Die App zeigt zuerst die zuletzt gespeicherte Liste und ersetzt sie, sobald das Netzwerk antwortet:

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **Ersetze nie eine gute Liste durch eine leere.** Eine leere Antwort gilt als Fehler, ein kaputtes Deploy kann den Cache also nicht leeren.
- **Zeig nur dann einen Fehler, wenn es nichts anzuzeigen gibt.** Mit gecachter Liste bleibt ein fehlgeschlagener Refresh unsichtbar.
- **Caches statt Documents.** iOS darf das Caches-Verzeichnis bei knappem Speicher leeren, das ist okay für Daten, die du neu laden kannst.
- **Schwere Daten erst bei Gebrauch laden.** Die Liste ist klein. Der Quellcode einer Vorlage kommt von einem eigenen Endpunkt, erst wenn jemand auf „Use template" tippt, und der braucht ein angemeldetes Konto.

Neue Vorlagen, die du auf der Website veröffentlichst, erscheinen beim nächsten Öffnen dieser Screens, ganz ohne App-Update. Pull-to-Refresh im Vorlagen-Tab ruft `load(force: true)` auf.

## Schritt 5: In beliebiger Reihenfolge ausliefern, dann den Fallback löschen

Weil die App beide Formen versteht, brauchst du keine Release-Abstimmung:

| Situation | Was die App tut |
|---|---|
| Alter Server, neue App | Der Feed hat keine `posterUrl`, die App holt die Seite und parst sie (wie vorher) |
| Neuer Server, alte App | Die alte App ignoriert die neuen Felder und parst weiter die Seite |
| Neuer Server, neue App | Die App nutzt nur den Feed, die Seite wird nie geladen |
| Offline | Die App zeigt die gecachte Liste; Bilder und Vorschauen laden von ihren URLs, sobald du wieder online bist |

Sobald der Server deployt ist und alte App-Versionen verschwunden sind, lösche den Fallback und den Regex. Bis dahin kosten sie nichts, solange der Feed vollständig ist, denn die Seite wird nie abgerufen.

## Troubleshooting

| Symptom | Ursache | Lösung |
|---|---|---|
| Vorlagen zeigen Namen, aber graue Karten | Der Scraper passt nach einer Seitenänderung nicht mehr | Füge die Media-Felder zum Feed hinzu; genau diesen Fehler verhindert der Wechsel |
| Neue Felder erscheinen nach dem Deploy nicht | Das CDN liefert noch die gecachte alte Antwort (`s-maxage=3600`) | Warte die Cache-Zeit ab oder purge den Cache; die App fällt derweil zurück |
| Die App lädt nach dem Deploy weiter die Seite | Mindestens ein Eintrag hat keine `posterUrl` | Such auf dem Server nach Vorlagen ohne Media; die Prüfung gilt absichtlich für „irgendeinen Eintrag" |
| Die Liste ist beim ersten Start offline leer | Noch kein Cache | Normal; der erste Start braucht einmal Netz |
| Der Feed liefert ein leeres `entries`-Array | Ein kaputtes Deploy oder ein Filterfehler auf dem Server | Die App behält die gecachte Liste, weil leere Antworten als Fehler zählen; repariere den Server |

## Sicherheit

- **Gib in öffentlichen Feeds nur öffentliche Daten zurück.** Die Poster- und Vorschau-URLs waren auf der Seite schon öffentlich. Der Quellcode der Vorlagen bleibt hinter einem Endpunkt mit Login.
- **Vertrau URLs nicht blind.** Die App lädt Bilder und Videos von dem, was der Feed angibt. Liefere sie von deiner eigenen CDN-Domain aus und halte den Feed auf HTTPS.
- **Kennzeichne deinen Client.** Meine App schickt einen `X-Subclip-Client`-Header. Das ist keine Sicherheit, aber du siehst den App-Traffic in den Logs und kannst ihn separat drosseln.
- **Cache-Header bei einem öffentlichen Feed sind in Ordnung, bei personalisierten Daten nicht.** `public, s-maxage` passt hier, weil jeder Nutzer dieselbe Liste bekommt.

## Wenn du dafür einen KI-Agenten nutzt

- Bitte den Agenten, jede Stelle aufzulisten, an der die App HTML von deinen eigenen Domains parst. Das ist ein schneller Audit mit viel Nutzen.
- Lass ihn der API Felder hinzufügen, ohne eines zu entfernen oder umzubenennen, und den Web-Typecheck laufen, bevor du deployst.
- Lass ihn die App vor dem Deploy gegen den aktuellen Produktionsserver testen, damit der Fallback-Pfad bewiesen ist.
- Frag auch nach der Erklärung des Risikos in einfacher Sprache. Ich brauchte sie, und sie hat die Änderung zu einem leichten Ja gemacht.

## Mit einem Agenten testen

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## Häufige Fragen

### Ist es schlecht, wenn eine App ihre eigene Website scrapt?

Ja, bei allem, worauf sich die App verlässt. Die Seite ist für Menschen gemacht und ändert sich mit Redesigns, und die App lässt sich ohne neues Release nicht fixen. Ein JSON-Endpunkt ist ein stabiler Vertrag.

### Muss ich App und Server gleichzeitig ausliefern?

Nein. Wenn die App die neuen JSON-Felder bevorzugt und auf die alte Quelle zurückfällt, sobald sie fehlen, kannst du beliebig mit einem von beiden anfangen.

### Brechen neue Felder in meiner API bestehende Clients?

Normalerweise nicht. JSON-Clients ignorieren Felder, die sie nicht lesen. Felder zu entfernen oder umzubenennen bricht Clients.

### Wie lade ich eine Liste in einer SwiftUI-App sofort?

Speichere die letzte gute Antwort in einer Datei im Caches-Verzeichnis, zeig sie zuerst an, aktualisiere dann übers Netzwerk und ersetze sie nur, wenn die neue Liste nicht leer ist.

### Brauche ich ein App-Update, um neue Einträge von meiner Website anzuzeigen?

Nicht, wenn die App die Liste zur Laufzeit aus einer API liest. Neue Einträge erscheinen, sobald die App die Liste das nächste Mal aktualisiert.

### Wann kann ich den HTML-Fallback entfernen?

Wenn jeder Server die neuen Felder liefert und die alten App-Versionen, die die Seite brauchen, nicht mehr im Einsatz sind. Hinterlass im Code einen Kommentar mit dieser Bedingung.

## Wie es weitergeht

Wie der Rest der App aufgebaut ist, liest du in [der Architektur von AI Video Editor von Subclip](/blogs/build-video-editor-app-iphone-swiftui). Zur Server-Seite passt [Next.js auf dem eigenen VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify). Dieselbe Idee, eine saubere maschinenlesbare Kopie statt Seiten zu scrapen, steckt hinter [llms.txt und Markdown-Zwillingen für KI-Agenten](/blogs/llms-txt-and-markdown-twins-for-ai-agents). Die Vorlagen aus diesem Beitrag sind die in der iPhone-App von [Subclip](subclip:inline-templates-feed).
