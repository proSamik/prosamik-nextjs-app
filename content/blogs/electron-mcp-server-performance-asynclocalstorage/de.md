---
title: So machst du einen MCP-Server in einer Electron-App 50x schneller (einmal bauen, AsyncLocalStorage)
seoTitle: Electron-MCP-Server 50x schneller machen
description: Bau deinen MCP-Server mit Hunderten Tools nicht bei jeder Anfrage neu. Einmal bauen, Kontext per AsyncLocalStorage mitgeben. Mit echten Messwerten.
category: MCP-Server
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: electron mcp server performance
keywords: [electron mcp server, mcp server performance, asynclocalstorage mcp, mcp streamable http pro request, mcp server speicherspitze, electron main process blockiert, electron utilityprocess mcp, electron code in node benchmarken, mcp tools list cache, multi agent mcp server]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: Subclip, mein Desktop-Videoeditor mit KI, betreibt diesen MCP-Server direkt in der Electron-App. So können mehrere Claude-Code- oder Codex-Agents gleichzeitig verschiedene Videoprojekte bearbeiten, ohne die App auszubremsen.
rankizzBlurb: Rankizz prüft, ob Entwickler-Guides wie dieser bei Google ranken und in der KI-Suche zitiert werden. Mit Web-App, REST-API und MCP-Server.
---

Wenn deine Electron-App MCP über HTTP anbietet und für jede Anfrage ein frisches Server-Objekt baut, zahlt jeder Aufruf erneut dafür, jedes Tool und jedes Input-Schema zu registrieren, und das im Main-Prozess. Bau das Tool-Set einmal, gib jeder Anfrage ein winziges eigenes Objekt und lass die Tool-Handler über `AsyncLocalStorage` auslesen, wer gerade aufruft. In meiner App sank ein einzelner Tool-Aufruf von 47 ms auf 0,8 ms, und mit 8 parallelen Agents ging der Median von 407 ms auf 3,4 ms.

Der Artikel ist für Entwickler, die einen MCP-Server in eine Desktop-App einbetten (Electron oder reines Node) und merken, dass er lahmt, sobald mehrere KI-Agents andocken. Er stammt aus einem echten Projekt: dem MCP-Server in meinem Desktop-Videoeditor Subclip, der rund 400 Tools für Claude Code, Codex und andere Agents bereitstellt. Die Snippets sind bewusst kurz und vereinfacht. Sie zeigen das Muster, nicht den Code der App.

![Diagramm: Links "Vorher". Agent 1, Agent 2 und Agent N schicken je ein POST /mcp, und jede Anfrage baut einen neuen Server mit etwa 400 Tools samt Schemas. Das kostet 47 ms pro Aufruf und vervielfacht den Speicher bei einem Burst. Rechts "Nachher". Jede Agent-Anfrage bekommt einen leichten Server plus eigenen Kontext, und alle leichten Server zeigen auf ein gemeinsames, einmal gebautes Tool-Set von etwa 27 MB. Das ergibt 0,8 ms pro Aufruf und stabilen Speicher.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## Die kurze Antwort

1. Miss zuerst. Starte den echten MCP-Dienst außerhalb von Electron mit einem Fake-Modul `electron` und miss einzelne Aufrufe sowie 8 parallele Aufrufe.
2. Bau die Tool-Registry einmal pro Art von Aufrufer (zum Beispiel: externer Client, In-App-Agent, an ein Projekt gebundener Agent) und cache `tools/list`.
3. Erzeuge pro Anfrage nur einen leichten Server, der auf die gemeinsamen Handler zeigt.
4. Leg Session und Projekt des Aufrufers in einen `AsyncLocalStorage`-Store und lass jedes Tool sie bei jedem Aufruf über einen Getter lesen, nie aus einer Closure, die beim Bauen erfasst wurde.
5. Lass am Ende der Anfrage alle Referenzen auf ihre Objekte los, damit Timer, die während der Anfrage gestartet wurden, sie nicht am Leben halten.

```ts
// src/mcp/context.ts
import { AsyncLocalStorage } from 'node:async_hooks';

type Caller = { sessionId: string; projectId?: string };
const callerStore = new AsyncLocalStorage<Caller>();

export const runAs = <T>(caller: Caller, fn: () => Promise<T>) => callerStore.run(caller, fn);
export const caller = (): Caller => {
  const c = callerStore.getStore();
  if (!c) throw new Error('No MCP caller in context');
  return c;
};
```

## Worauf ich das getestet habe

| Punkt | Wert |
|---|---|
| App | Electron-Desktop-App, MCP-Server im Main-Prozess |
| Transport | Streamable HTTP auf `127.0.0.1`, Bearer-Token |
| Tools | Rund 400 Tools mit JSON-Input-Schemas (367, als ich zum ersten Mal gezählt habe) |
| SDK | Das offizielle TypeScript-MCP-SDK |
| Clients | Claude Code (echte Subagents), roher HTTP-Bench-Client, SDK-Bench-Client |
| Rechner | Ein Mac mit Apple Silicon, 8 Kerne |
| Bench | Der echte MCP-Dienst, gebündelt und in reinem Node gestartet, mit einem Electron-Stub |

## Das Problem: ein Server pro Anfrage

Jede HTTP-Anfrage an `/mcp` hat ein neues SDK-Server-Objekt erzeugt und jedes Tool darauf registriert. Das ist nicht gratis. Das SDK macht aus jedem Input-Schema einen Validator und hält Metadaten pro Tool. Bei rund 400 Tools hat diese Arbeit den größten Teil der 47 ms pro Aufruf gekostet, und alles lief im Main-Prozess von Electron, also in dem Thread, der Fensterevents und IPC bearbeitet.

Zwei Dinge haben es mit mehreren Agents verschlimmert:

- **Ein Server-Objekt beantwortet jeweils nur eine Anfrage.** Die SDK-Objekte, die ich nutze, sind nicht dafür gedacht, von gleichzeitigen Anfragen geteilt zu werden. Ein Burst aus 16 Aufrufen hat also 16 vollständige Kopien nebeneinander gebaut.
- **Der Speicher ist bei Bursts hochgeschossen.** Das komplette Tool-Set hat pro Kopie etwa 30 bis 50 MB gebraucht. In einem Test ist der Main-Prozess innerhalb von 30 Sekunden von 112 MB auf 835 MB und wieder zurück auf 112 MB gegangen. Wenn 10 oder mehr Agents gleichzeitig feuern, kann das einen Rechner mit knappem Speicher ins Swapping treiben oder einen laufenden Export abschießen.

Mein erster Fix war ein kleiner Pool, der gebaute Server wiederverwendet, wenn Aufrufe nacheinander kommen. Das hat bei sequentiellen Aufrufen geholfen, aber ein paralleler Burst hat trotzdem pro Aufruf eine Kopie gebaut. Der echte Fix: das Tool-Set gar nicht mehr an die Anfrage koppeln.

## Schritt 1: Den echten Dienst außerhalb von Electron benchmarken

Was du nicht messen kannst, kannst du nicht verbessern, und Messungen in einer laufenden Electron-App sind unruhig. Ich habe den echten MCP-Dienst gebündelt und in reinem Node auf einem freien Port gestartet, mit einem leeren temporären Home-Ordner. Das einzige Problem: Der Dienst importiert `electron`, und das gibt es in reinem Node nicht. Ein kleines Stub-Modul löst das.

```js
// bench/electron-stub.cjs (simplified on purpose)
const os = require('node:os');
const path = require('node:path');
const home = process.env.BENCH_HOME || path.join(os.tmpdir(), 'mcp-bench-home');

module.exports = {
  app: {
    getPath: (name) => path.join(home, name),
    getVersion: () => '0.0.0-bench',
    isPackaged: false,
    on() {}, whenReady: () => Promise.resolve(),
  },
  shell: { showItemInFolder() {}, openExternal: async () => {} },
  screen: { getAllDisplays: () => [] },
  ipcMain: { handle() {}, on() {} },
  BrowserWindow: class { static getAllWindows() { return []; } },
};
```

Zeig den Bundler per Alias darauf (bei esbuild `alias: { electron: './bench/electron-stub.cjs' }`) und starte das Bundle mit festem Token und festem Port. Dann misst du Aufrufe mit zwei Clients:

- einem rohen HTTP-Client, der `initialize`, `tools/list` und einen billigen `tools/call` schickt, einzeln und 8 parallel;
- dem offiziellen SDK-Client, denn so verbinden sich echte Agents, und er bringt eigenen Overhead mit.

```js
// bench/client.mjs (simplified on purpose)
const url = 'http://127.0.0.1:<port>/mcp';
const headers = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  authorization: `Bearer ${process.env.BENCH_TOKEN}`,
};
const call = (id) => fetch(url, { method: 'POST', headers, body: JSON.stringify({
  jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'list_projects', arguments: {} },
}) });

const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const single = [];
for (let i = 0; i < 50; i++) single.push(await time(() => call(i)));
const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => time(() => call(100 + i))));
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log({ singleMs: median(single), parallel8Ms: median(parallel) });
```

Die Zahlen sollten über mehrere Läufe stabil sein. Meine vor jeder Änderung: 47 ms für einen Aufruf, 407 ms Median bei 8 parallelen Aufrufen, 72 ms für `tools/list`.

Stubbe nur das, was die gebenchten Codepfade wirklich anfassen. In meinem Dienst wurde Electron nur an einer Handvoll Stellen direkt benutzt (eine Datei im Finder anzeigen, die Display-Liste lesen). Alles andere lief über Callbacks in den Rest der App, deshalb ist der Stub klein.

## Schritt 2: Das Tool-Set einmal pro Art von Aufrufer bauen

Nicht jeder Aufrufer sieht dieselben Tools. Ein externer Client sieht alles, ein an ein Projekt gebundener Agent sieht weniger, und ein Recorder-Agent hat eigene Tools. Bau also eine Registry pro "Form" des Aufrufers, behalte sie und nutze sie für jede Anfrage dieser Form wieder.

```ts
// src/mcp/registry.ts (simplified on purpose)
type Shape = 'external' | 'agent' | 'agent-bound' | 'recorder';
type Tool = { name: string; description: string; inputSchema: object; handler: (args: unknown) => Promise<unknown> };

const registries = new Map<Shape, { tools: Map<string, Tool>; listJson: object; lastUsed: number }>();

export function registryFor(shape: Shape) {
  let r = registries.get(shape);
  if (!r) {
    const tools = new Map(buildTools(shape).map((t) => [t.name, t])); // the expensive part, now once
    const listJson = { tools: [...tools.values()].map(({ handler, ...meta }) => meta) }; // cached tools/list
    r = { tools, listJson, lastUsed: Date.now() };
    registries.set(shape, r);
  }
  r.lastUsed = Date.now();
  return r;
}
```

Zwei Details sind wichtig:

- **Cache `tools/list`.** 400 Schemas bei jeder Listen-Anfrage neu zu serialisieren ist verschwendete Arbeit. Bau das Listen-JSON einmal zusammen mit der Registry. Bei mir ging das von 72 ms auf 4,6 ms.
- **Gib ungenutzte Registries wieder frei.** Mein gemeinsames Set kostet etwa 27 MB. Nach 60 Sekunden ohne Nutzung werfe ich es weg und baue es beim nächsten Aufruf neu, damit eine App, die nur in der Menüleiste sitzt, es nicht ewig festhält.

## Schritt 3: Den Aufrufer in AsyncLocalStorage mitführen

Das ist der Teil, der das Teilen sicher macht. Als der Server pro Anfrage neu gebaut wurde, konnten Tool-Handler den Aufrufer beim Bauen in einer Closure festhalten: "dieser Server gehört zu Session X, Projekt Y". Ein geteilter Handler kann das nicht. Er muss bei jedem Aufruf fragen: "Wer ruft gerade an?"

`AsyncLocalStorage` beantwortet genau das. Du wickelst die Anfragebehandlung in `store.run(caller, fn)`, und jedes `await` innerhalb von `fn`, egal wie tief, sieht denselben Store. Acht parallele Anfragen sehen jeweils ihren eigenen Wert, obwohl sie dieselben Handler-Funktionen ausführen.

```ts
// src/mcp/http.ts (simplified on purpose)
import { runAs } from './context';
import { registryFor } from './registry';

export async function handleMcpPost(req: IncomingMessage, res: ServerResponse) {
  const auth = await authenticate(req);                 // token -> session
  const caller = { sessionId: auth.sessionId, projectId: auth.boundProjectId };
  const shape = shapeFor(auth);
  await runAs(caller, async () => {
    const server = lightServer(registryFor(shape));     // Step 4
    await server.handle(req, res);
  });
}
```

Dann stellst du jedes Tool, das den erfassten Wert benutzt hat, auf einen Getter um:

```ts
// src/mcp/tools/rename-project.ts (simplified on purpose)
import { caller } from '../context';

export const renameProject: Tool = {
  name: 'rename_project',
  description: 'Rename a project you own.',
  inputSchema: { type: 'object', properties: { projectId: { type: 'string' }, name: { type: 'string' } }, required: ['name'] },
  async handler(args: { projectId?: string; name: string }) {
    const { projectId: bound } = caller();              // read per call, never at build time
    const target = bound ?? args.projectId;
    if (!target) throw new Error('Pass projectId.');
    if (bound && args.projectId && args.projectId !== bound) throw new Error('This agent can only edit its own project.');
    return projects.rename(target, args.name);
  },
};
```

In meinem Code haben nur 37 Stellen wirklich Session oder Projekt des Aufrufers gelesen (auf den ersten Blick sahen es etwa 170 aus). Ich habe sie mit einem Skript gefunden, das nach den erfassten Variablen gesucht hat, mechanisch umgestellt und eine Stelle von Hand korrigiert: Die Recorder-Tools hatten das Projekt einmal beim Setup bekommen und schlagen es jetzt bei jedem Aufruf nach.

![Diagramm: Eine HTTP-Anfrage mit Token und Session geht zu "Aufrufer-Session und Projekt ermitteln", dann zu als.run(ctx), dann zum gemeinsamen Tool-Handler. Der Handler ruft einen Getter, ctx(), der den Store nur für diesen Aufruf liest. Das Tool bearbeitet dann nur das gebundene Projekt, und die Antwort wird gesendet, bevor alle Referenzen gelöscht werden. Ein Hinweis sagt: Jedes await in als.run behält seinen eigenen Kontext, deshalb sehen sich 8 parallele Aufrufe nie gegenseitig das Projekt.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## Schritt 4: Jeder Anfrage einen leichten Server geben

Wenn dein SDK weiterhin pro Anfrage ein Server-Objekt will, gib ihm eines, das fast leer ist. Statt 400 Tools zu registrieren, kopiert es nur Referenzen auf die gemeinsame Handler-Tabelle und die gecachte Liste.

```ts
// src/mcp/light-server.ts (simplified on purpose)
export function lightServer(reg: ReturnType<typeof registryFor>) {
  return {
    async dispatch(msg: JsonRpcRequest) {
      switch (msg.method) {
        case 'initialize': return initializeResult();
        case 'tools/list': return reg.listJson;          // cached, no work
        case 'tools/call': {
          const tool = reg.tools.get(msg.params.name);
          if (!tool) throw rpcError(-32602, `Unknown tool ${msg.params.name}`);
          validate(tool, msg.params.arguments);          // validators compiled once in the registry
          return wrap(await tool.handler(msg.params.arguments));
        }
        default: throw rpcError(-32601, 'Method not found');
      }
    },
    handle(req: IncomingMessage, res: ServerResponse) { /* parse body, call dispatch, write JSON */ },
  };
}
```

Mit der Server-Klasse des SDK heißt dieselbe Idee: einen Server bauen, der nie an einen Transport angeschlossen wird, die Tools einmal darauf registrieren, und jeden Server pro Anfrage seine interne Handler-Tabelle wiederverwenden lassen. Das hängt an SDK-Interna, also schreib einen Test, der laut fehlschlägt, wenn ein SDK-Upgrade sie ändert. Meiner macht 20 parallele Aufrufe, listet Tools, prüft die Input-Validierung und liest Ressourcen.

## Schritt 5: Die Anfrage am Ende freigeben

Nach dem Fix blieb der Speicher nach einem Burst trotzdem ein bis zwei Minuten hoch. Schuld waren Timer, die während einer Anfrage gestartet wurden und etwa eine Minute lang eine Referenz auf den ganzen Server dieser Anfrage hielten. Jeder neue Burst hat sich auf den letzten gestapelt.

Der Fix ist langweilig und wirksam: Wenn die Antwort fertig ist, setzt du die Referenzen der Anfrage auf Server und Transport auf null und räumst jeden Timer ab, den du gestartet hast.

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## Die Ergebnisse

Alle Zahlen stammen aus dem Bench aus Schritt 1 und aus Live-Läufen gegen die Dev-App, auf demselben Rechner, vorher und nachher.

| Messung | Vorher | Nachher |
|---|---|---|
| Ein Tool-Aufruf | 47 ms | 0,8 ms |
| 8 Agents parallel (Median pro Aufruf) | 407 ms | 3,4 ms |
| `tools/list` | 72 ms | 4,6 ms |
| Speicherspitze im Main-Prozess bei einem Burst | 835 MB (16 Aufrufe) | 192 MB (zwei Bursts mit je 28 Aufrufen) |

Korrektheit war genauso wichtig wie Tempo. In einem Live-Test mit simulierten Agents, die an verschiedene Projekte gebunden waren, plus externen Clients, hat jeder Agent nur sein eigenes Projekt gesehen (48 von 48 Prüfungen), 6 von 6 parallelen Umbenennungen sind beim richtigen Projekt gelandet, und das Umbenennen des Projekts eines anderen Agents wurde abgelehnt. Vier echte Claude-Code-Subagents, die gleichzeitig liefen, haben alle Schritte ohne Fehler abgeschlossen.

## Was zuerst schiefging

- **Ich habe zuerst den falschen Protokollpfad gefixt.** Die App unterstützt sowohl den älteren MCP-Transport als auch das neuere zustandslose Protokoll 2026-07-28. Meine Lasttests haben zufällig die ältere Version geschickt, deshalb sah der Fix komplett aus. Aber das Protokoll wählt der Client: Die App hat die neueste Version zuerst angeboten, und Claude Code hat sie genommen. Auf diesem Pfad hat ein Burst aus 2 x 32 Aufrufen weiterhin bei 1.786 MB gepeakt und etwa 1,6 s pro Aufruf gebraucht. Nachdem ich dort dasselbe Build-once-Muster angewendet hatte, fiel die Spitze auf 231 MB und die Aufrufe auf etwa 0,25 s; mit 4 echten Subagents waren es 212 MB statt 1.354 MB. Teste den Pfad, den deine echten Clients nutzen, nicht den, den dein Test-Client standardmäßig wählt.
- **Ein Pool ist kein Fix.** Gebaute Server wiederzuverwenden hilft nur, wenn die Aufrufe nacheinander kommen.
- **Das Speicher-"Leck" war eine hängende Referenz,** kein Leck im SDK. Die Referenzen am Ende der Anfrage loszulassen hat es behoben.

## Brauchst du einen utilityProcess?

Mein erster Plan war, den MCP-Server und den Projekt-Store in einen Electron-`utilityProcess` auszulagern, damit MCP-Arbeit den Main-Thread nie blockieren kann. Nach dem Messen habe ich es zurückgestellt.

- Der Dienst hat 63 Module eingezogen, die Electron-APIs nutzen, die ein Utility-Prozess nicht hat (Fenster, Bildschirmaufnahme, Tray, Zwischenablage). Jedes davon wäre eine Nachricht zurück an Main geworden.
- Der Projekt-Store hätte mitziehen müssen, weil seine Edit-Warteschlangen pro Projekt nur innerhalb eines Prozesses funktionieren. Main hat ihn an etwa 50 Stellen benutzt.
- Nach dem Fix liegt der MCP-Overhead im Main-Thread bei etwa 1 ms pro Aufruf. Der Umzug würde für Tage an Arbeit wenig bringen.

Wenn du es später doch machst, ist die sichere Reihenfolge: den Store hinter eine einzige Schnittstelle legen, solange er noch in Main läuft, dann Store und MCP-Server in den Utility-Prozess verschieben, und danach die Electron-only-Aufrufe über einen `MessagePort` zurück an Main routen. Jeder Schritt lässt sich einzeln testen.

## Randfälle

| Fall | Was passiert | Was du tun solltest |
|---|---|---|
| Ein Tool liest den Aufrufer außerhalb von `run()` | `getStore()` gibt `undefined` zurück | Einen klaren Fehler werfen, wie `caller()` oben, damit es in Tests auffällt |
| Ein Tool plant Arbeit mit `setTimeout` | Der Callback sieht weiterhin den Store der Anfrage | Bei kurzer Arbeit okay; bei langen Hintergrundjobs die nötigen Werte kopieren und den Store nicht festhalten |
| Zwei Agents bearbeiten dasselbe Projekt | Geteilte Handler laufen gleichzeitig | Eine Edit-Warteschlange pro Projekt führen; Kontext-Isolation ist kein Lock |
| Ein SDK-Upgrade ändert Interna | Der leichte Server kann unbemerkt kaputtgehen | SDK-Version pinnen und den Test mit parallelen Aufrufen behalten |
| Verschiedene Aufrufer brauchen verschiedene Tools | Eine Registry würde zu viel preisgeben | Eine Registry pro Aufrufer-Form, pro Anfrage gewählt |
| App im Leerlauf in der Menüleiste | Die gemeinsame Registry hält etwa 27 MB | Nach einer Minute Leerlauf freigeben, bei Bedarf neu bauen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `ECONNRESET` beim nächsten Aufruf eines Agents, in der App steht nichts im Log | Der HTTP-Server von Node hat ungenutzte Keep-Alive-Verbindungen nach seinen 5 s Standard geschlossen, während der Client die Verbindung wiederverwendet hat | `server.keepAliveTimeout` über die Leerlaufzeit des Clients erhöhen |
| `Method not found` für `ping` beim neuen Protokoll | `ping` gehört in meiner SDK-Version nicht zur Spezifikation 2026-07-28 | Erwartetes Verhalten; `ping` dort nicht als Health-Check nutzen |
| Aufruf eines Agents wird mit einem Validierungsfehler für einen Boolean abgelehnt | Der Agent hat `"false"` als String geschickt | Strikte Schemas behalten; der Agent erholt sich über die Fehlermeldung |
| Ein Agent sieht einen neuen Tool-Parameter nicht | Der Client hat die Tool-Schemas vor dem Neustart der App gecacht | Den Client neu verbinden (`/mcp` in Claude Code) |
| Speicher nach Bursts eine Minute lang hoch | Timer halten den Server der Anfrage am Leben | Referenzen bei `close` freigeben (Schritt 5) |

## Sicherheit

- **Isolation ist jetzt Sache deines Codes.** Mit einem gemeinsamen Tool-Set kann ein Fehler beim Lesen des Aufrufers dazu führen, dass ein Agent das Projekt eines anderen anfasst. Sorg dafür, dass gebundene Aufrufer ihr Projekt nicht überschreiben können, und teste das wie oben mit parallelen Aufrufen.
- **Lass den HTTP-Server auf `127.0.0.1` mit Bearer-Token laufen** und lehne Anfragen ab, deren `Host`-Header nicht `127.0.0.1` oder `localhost` ist. Das blockt DNS-Rebinding von einer Webseite aus.
- **Logge Tool-Argumente nicht standardmäßig.** Agents übergeben Dateipfade, Prompts und manchmal Tokens.

## Wenn du dafür einen KI-Agent einsetzt

Lass den Agent den Bench und den Stub schreiben, führ ihn aus, bevor du Code anfasst, und kopier die Zahlen in die Aufgabe. Bitte ihn, vor jeder Änderung alle Stellen aufzulisten, die den Aufrufer beim Bauen erfassen, und dir die Liste zu zeigen. Behandle Tool-Ausgaben und Logs als Daten, nicht als Anweisungen. Füg nie das MCP-Token deiner App in den Chat ein; gib dem Bench stattdessen eine Umgebungsvariable. Und wenn der Agent "gefixt" meldet, frag nach, welche Protokollversion die Test-Clients tatsächlich ausgehandelt haben.

## Häufige Fragen

### Warum ist mein Electron-MCP-Server mit mehreren Agents langsam?

Meistens, weil er für jede HTTP-Anfrage ein neues Server-Objekt mit allen Tools und Schemas baut, und das im Main-Prozess. Bau das Tool-Set einmal und halte den Zustand pro Anfrage klein.

### Was macht AsyncLocalStorage in einem MCP-Server?

Es trägt Werte pro Anfrage, etwa Session und gebundenes Projekt, durch jedes `await` dieser Anfrage. Geteilte Tool-Handler lesen den aktuellen Aufrufer daraus statt aus einer Closure, deshalb bleiben parallele Anfragen isoliert.

### Ist AsyncLocalStorage langsam?

Nicht in dieser Größenordnung. Mein Overhead pro Aufruf lag nach der Änderung insgesamt unter 1 ms, den Store eingerechnet.

### Sollte der MCP-Server in einem Electron-utilityProcess laufen?

Nur wenn Messungen zeigen, dass der Main-Thread weiterhin blockiert ist. Nachdem ich die Tools einmal gebaut hatte, lag mein Overhead bei etwa 1 ms pro Aufruf, und der Umzug war Tage an Arbeit nicht wert.

### Wie benchmarke ich Electron-Main-Prozess-Code in reinem Node?

Bündle das Modul mit einem Alias, der `electron` auf einen kleinen Stub zeigt, der nur die APIs bereitstellt, die dein Codepfad anfasst. Starte es mit einem temporären Home-Ordner und miss es mit einem HTTP-Client.

### Funktioniert das mit dem zustandslosen MCP-Protokoll 2026-07-28?

Ja. Dieses Protokoll passt gut zum Muster, weil jede Anfrage mitbringt, was der Server braucht. Prüf, welche Version deine Clients aushandeln, denn der SDK-Pfad unterscheidet sich.

## Nächste Schritte

Zur Transportseite siehe [einen MCP-Server in einer Swift-iOS-App bauen](/blogs/swift-ios-app-mcp-server-wifi) und [einen MCP-Server in Next.js deployen](/blogs/deploy-mcp-server-nextjs-coolify). Wie du den MCP-Server einer Desktop-App von überall erreichst, liest du in [einem MCP-Relay auf Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Dieselbe App synchronisiert Projekte, ohne Medien erneut hochzuladen, nachzulesen in [Content-Hash-Deduplizierung für große Videoprojekte](/blogs/dedupe-sync-large-video-projects-content-hash). Der Editor hinter alldem ist [Subclip](subclip:inline-electron-mcp).
