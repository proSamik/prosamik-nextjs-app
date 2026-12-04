---
title: So planst du „Sign in with ChatGPT“ und die Nutzung des ChatGPT-Abos für deine App
seoTitle: Sign in with ChatGPT und ChatGPT-Abo in deiner App planen
description: Was Sign in with ChatGPT und die Abo-Nutzung brauchen: Partnerzugang, OIDC-Endpunkte, Scopes, Responses-API-Limits, iOS-Lücken und ein Better-Auth-Plan.
category: KI-Agenten
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: sign in with chatgpt
keywords: [sign in with chatgpt, chatgpt oauth für apps, chatgpt abo in apps nutzen, chatgpt abo in eigener app verwenden, chatgpt.tokens.use.direct, openai oidc better auth, sign in with chatgpt ios, subscription sharing usage limit]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip hat Sign in with ChatGPT beantragt, damit der KI-Videoeditor mit dem ChatGPT-Abo der Nutzer laufen kann. Über den MCP-Server können ChatGPT und Claude schon heute kostenlos schneiden.
rankizzBlurb: Rankizz zeigt dir, ob deine KI- und Auth-Guides bei Google ranken und von ChatGPT und anderen KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Das hier ist ein Plan, kein Baubericht. „Sign in with ChatGPT“ lässt Leute sich mit ihrem ChatGPT-Konto in deiner App anmelden. Der zweite Teil, die Nutzung des ChatGPT-Abos, lässt ihr ChatGPT-Kontingent die KI bezahlen, die deine App ausführt. Für eine kommerzielle App wie meine braucht man für beides die Freigabe von OpenAI. Ich habe das Interessenformular von OpenAI am 1. Dezember 2026 abgeschickt und noch nichts gehört. Gebaut oder getestet ist hier also nichts.

Nützlich ist jetzt schon die Vorarbeit: was in OpenAIs Doku steht, was nicht, und wie sich das Ganze an einen bestehenden Better-Auth-Server hängt. Ich habe das am 30. November aus OpenAIs Developer-Doku geschrieben und die wichtigsten Aussagen am 1. Dezember noch mal gegen dieselbe Doku geprüft. Wo ich etwas nicht bestätigen konnte, sage ich es. Das kann schnell veralten, also schau in OpenAIs Doku nach, bevor du dich auf ein Detail verlässt.

## Die kurze Antwort

1. **Erst bewerben.** Laut OpenAIs Doku ist Sign in with ChatGPT „currently available to selected commercial partners through a limited trial“. Alle anderen füllen das Interessenformular aus. Die Abo-Nutzung steht Open-Source-Apps und ausgewählten privaten Clients offen. Eine bezahlte oder gehostete App fragt am besten im selben Formular danach.
2. **Der Login ist normales OpenID Connect.** Issuer `https://auth.openai.com`, Discovery unter `/.well-known/openid-configuration`, PKCE mit S256 und eine Nonce. Jeder OIDC-Client schafft das, auch das Generic-OAuth-Plugin von Better Auth.
3. **Die Abo-Nutzung sind zusätzliche Scopes.** `offline_access resource.invoke chatgpt.tokens.use.direct` mit `resource=https://api.openai.com/v1`. Man kann sich anmelden und trotzdem ablehnen, das eigene Abo zu teilen.
4. **Anfragen gehen mit dem Token der Nutzer an die Responses API**, mit `stream: true` und `store: false`, ohne `temperature`, `max_output_tokens` oder `previous_response_id` und ohne gehostete Tools. Function Tools funktionieren.
5. **Natives iOS ist nicht dokumentiert.** Der dokumentierte lokale Flow nutzt einen Loopback-Redirect auf `127.0.0.1`. Mein Plan: Die App öffnet den Web-Login in einem System-Browser-Sheet und bekommt ihre eigene Session zurück.
6. **Wenn du auf iOS auslieferst, brauchst du auch Sign in with Apple.** ChatGPT ist ein Drittanbieter-Login nach App-Store-Richtlinie 4.8.

![Diagramm: Die iPhone-App öffnet den Web-Login in ASWebAuthenticationSession und die Website zeigt einen Button „Continue with ChatGPT“; beide führen zu deinem Auth-Server, einem Better-Auth-Generic-OAuth-Provider namens chatgpt mit OIDC, PKCE und Nonce, der nur dann per E-Mail verknüpft, wenn email_verified true ist, mit einem Back-Channel-Logout-Endpunkt und verschlüsselten Plan-Tokens. Der Server spricht mit auth.openai.com für OIDC und die Plan-Scopes und ruft api.openai.com/v1/responses mit dem Plan-Token der Nutzer auf. Ein serverseitiger KI-Run-Service nutzt das ChatGPT-Kontingent der Nutzer für null Credits, während das Handy die Schnitt-Tools ausführt. Alles hängt an der Freigabe von OpenAI.](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## Warum ich es will

Meine App, AI Video Editor, hat schon drei Wege, die KI zu bezahlen: Subclip-Credits, den eigenen OpenRouter-Key der Nutzer und einen MCP-Server, über den Claude oder ChatGPT auf einem Computer das Projekt auf dem Handy kostenlos schneiden können. Immer wieder kam der Wunsch nach einem vierten: „Ich zahle schon für ChatGPT, lass mich das nutzen.“

- **Keine zweite KI-Rechnung.** Wer ChatGPT Plus hat, könnte mit dem vorhandenen Kontingent schneiden, und diese Runs kosten null Credits.
- **Ein Tipp zum Anmelden.** Viele haben auf dem Handy ohnehin schon ein ChatGPT-Konto offen.
- **Kein Key zum Einfügen.** OpenRouter-Keys funktionieren, aber die meisten haben keinen.

Der Haken: Es hängt komplett an OpenAIs Freigabe und Bedingungen, und darauf habe ich keinen Einfluss.

## Was die Doku bestätigt und was nicht

Ich habe am 1. Dezember 2026 mit einem Fetch-Tool wörtliche Zitate aus OpenAIs kompletter Sign-in-with-ChatGPT-Doku (`developers.openai.com/siwc/llms-full.txt`) angefordert. Das kam dabei heraus:

| Aussage | In der Doku bestätigt? |
|---|---|
| Limited Trial für ausgewählte kommerzielle Partner, andere nutzen das Interessenformular | Ja |
| Scopes für die Abo-Nutzung `offline_access resource.invoke chatgpt.tokens.use.direct`, Resource `https://api.openai.com/v1` | Ja |
| Abo-Nutzung für Open-Source-Partner und ausgewählte private Clients | Ja |
| Issuer-, Authorize-, Token- und Discovery-Endpunkte auf `auth.openai.com` | Ja |
| PKCE mit `S256` und frische Nonce | Ja |
| Confidential Clients nutzen `client_secret_basic`, Public Clients `none` | Ja |
| Lokale Flows nutzen einen Loopback-Redirect auf `127.0.0.1` („do not substitute with localhost“) | Ja |
| Anleitung für natives iOS oder Android | Nicht gefunden |
| Back-Channel-Logout (OIDC Back-Channel Logout) | Ja |
| Responses API: `stream: true`, `store: false`; `temperature`, `max_output_tokens`, `previous_response_id` weglassen; keine gehosteten Tools | Ja |
| Access Tokens gelten eine Stunde, Refresh Tokens 30 Tage und rotieren | Ja |
| `subscription_sharing_usage_limit_exceeded` liefert 429, `subscription_sharing_usage_unavailable` liefert 503 | Ja |
| Konten nur verknüpfen, wenn `email_verified` true ist | Ja |
| Attribut `data-oai-siwc-button` für Web-Buttons | Ja |
| Rate Limits oder Service Levels | Nicht gefunden |
| Welche Modelle ein Abo nutzen kann | Nicht bestätigt; mein Plan liest die Modellliste zur Laufzeit |

Zwei Punkte aus meinen Notizen vom 30. November konnte ich nicht mehr wörtlich nachprüfen: dass auch Metadata und `user` in Plan-finanzierten Anfragen nicht erlaubt sind, und die genauen Namen der übrigen Fehlercodes (`subscription_sharing_user_not_eligible`, `subscription_sharing_unsupported_capability`). Nimm sie als wahrscheinlich an und prüf sie, bevor du baust.

## Worauf ich das laufen lasse (und worauf nicht)

| Punkt | Wert |
|---|---|
| Status | Nur ein Plan. Interessenformular am 1. Dezember 2026 abgeschickt, noch keine Antwort |
| Auth-Server | Next.js mit Better Auth, bedient schon E-Mail-Codes, Google und Apple |
| Clients | Eine Website, zwei SwiftUI-iPhone-Apps, eine Electron-Desktop-App |
| KI-Runner | Ein gehosteter „Run“-Service, den die Apps schon aufrufen; die Tools laufen auf dem Gerät |
| Platzhalter | `app.example.com`, `MY_CHATGPT_CLIENT_ID`, `MY_CHATGPT_CLIENT_SECRET` |

## Schritt 1: Bewirb dich und frag, was die Doku nicht beantwortet

Füll OpenAIs Interessenformular aus und frag nach beiden Teilen: Login und Abo-Nutzung. Ich habe das Produkt beschrieben (ein KI-Videoeditor, dessen Agent auf iPhone, Desktop und Web schneidet) und zwei Fragen gestellt, die die Doku nicht beantwortet:

- **Wird eine native iOS-App unterstützt, und wie soll ihr Redirect aussehen?** Der dokumentierte lokale Flow leitet auf `127.0.0.1` um. Das ist ein Computer-Muster, kein Handy-Muster.
- **Dürfen Anfragen für die Abo-Nutzung von unserem Server im Namen der Nutzer kommen, oder müssen sie vom Gerät kommen?** Davon hängt ab, wo die Tokens liegen.

Fang nicht an zu bauen, bevor du auf die zweite Frage eine Antwort hast. Sie ändert die Architektur.

## Schritt 2: Client registrieren, sobald du freigegeben bist

Nach der Freigabe fragst du laut Doku im OpenAI Platform einen OAuth-Client an. Ich würde Folgendes setzen:

- **Redirect-URI:** `https://app.example.com/api/auth/oauth2/callback/chatgpt`, der Pfad, den das Generic-OAuth-Plugin von Better Auth für einen Provider namens `chatgpt` nutzt.
- **Back-Channel-Logout-URL:** `https://app.example.com/api/auth/chatgpt/backchannel-logout`.
- **Secrets:** `MY_CHATGPT_CLIENT_ID` und, nur falls ein Confidential Client ausgestellt wird, `MY_CHATGPT_CLIENT_SECRET`, in den Secret-Einstellungen des Servers.

## Schritt 3: ChatGPT als OIDC-Provider in Better Auth eintragen

Das Generic-OAuth-Plugin von Better Auth nimmt eine Discovery-URL und kümmert sich um PKCE und State. Eine Skizze des Provider-Eintrags:

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

Dann prüfst du die Dinge, die Konten sicher halten:

- **Den ID-Token vollständig validieren:** Signatur über das JWKS, exakte `iss`, `aud`, `exp` und `iat`, `nonce` und `sub`, mit ein paar Sekunden Clock Skew.
- **Konten über Issuer, Client und `sub` identifizieren,** nicht über die E-Mail.
- **Nur dann per E-Mail mit einem bestehenden Konto verknüpfen, wenn `email_verified` true ist.** Sonst könnte jemand per E-Mail das Konto einer anderen Person übernehmen.
- **ID-Token und PKCE-Verifier bleiben auf dem Server.** Der Browser bekommt nur dein eigenes Session-Cookie.

Ich habe diese Config nicht gegen OpenAI laufen lassen. Nimm die Feldnamen also als Ausgangspunkt und gleich sie mit der Better-Auth-Doku für deine Version ab.

## Schritt 4: Back-Channel-Logout behandeln

OpenAI sagt dir per OIDC Back-Channel Logout Bescheid, wenn die ChatGPT-Session eines Nutzers enden soll. OpenAI schickt einen `logout_token` per POST. Du prüfst ihn wie einen ID-Token und beendest die Sessions dieses Nutzers, die über ChatGPT entstanden sind.

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

Mein Plan liefert bei Erfolg 200 oder 204, bei ungültigem Token 400 und bei ausgefallener Datenbank 503, damit OpenAI es noch mal versucht. Wie das Retry genau funktioniert, solltest du in der Doku nachlesen, sobald du Zugang hast.

## Schritt 5: Von einer iPhone-App anmelden, ohne nativen Flow

OpenAI dokumentiert keinen nativen Mobile-Flow. Bis sie etwas anderes sagen, nutzt mein Plan das Muster, das meine Desktop-App schon verwendet:

1. Die App öffnet `https://app.example.com/sign-in?provider=chatgpt` in `ASWebAuthenticationSession`.
2. Die Website führt den normalen OIDC-Flow mit OpenAI durch.
3. Der Server gibt der App ihre eigene Session über das URL-Schema der App zurück.

Das Handy hält für den Login nie OpenAI-Tokens, nur die Session meines Servers. Genau das habe ich OpenAI zur Bestätigung gefragt.

Auf iOS muss neben jedem Drittanbieter-Login auch Sign in with Apple stehen (Richtlinie 4.8). Ich habe es schon; die Einrichtung steht in [Sign in with Apple mit Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Schritt 6: Abo-Nutzung: den Token der Nutzer an die Responses API schicken

Die Abo-Nutzung ist eine eigene Einwilligung mit zusätzlichen Scopes. Frag sie nur ab, wenn jemand „Mein ChatGPT-Abo nutzen“ wählt, und prüf, ob `chatgpt.tokens.use.direct` wirklich gewährt wurde, denn Nutzer können das Teilen des Abos ablehnen und sich trotzdem anmelden.

Die Request-Form, die die Doku bestätigt:

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

Wo das läuft, ist die große Entscheidung:

| Option | Wo die Tokens liegen | Gut | Schlecht |
|---|---|---|---|
| Serverseitig (meine Wahl) | Verschlüsselt auf dem Auth-Server | Handy und Desktop führen die Tools weiter wie bisher aus; ein Codepfad | Braucht das OK von OpenAI für eine gehostete App |
| Auf dem Gerät | Im iPhone-Keychain | Keine Serverkosten | Jeder Client muss Refresh, Fehler und Streaming selbst umsetzen |

Access Tokens gelten eine Stunde, Refresh Tokens 30 Tage und rotieren. Speicher also jedes Mal den neuesten Refresh Token.

## Schritt 7: Plan-Fehler behandeln, ohne jemanden zu überraschen

Meine Regel: nie stillschweigend auf Credits umbuchen. Wenn das Abo nicht zahlen kann, sag es den Nutzern.

| Fehler | Was die Nutzer sehen |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | „Dein ChatGPT-Limit ist aufgebraucht“, mit einem Link „Nutzung verwalten“ zu den Nutzungseinstellungen von ChatGPT |
| `subscription_sharing_usage_unavailable` (503) | Mit Backoff erneut versuchen |
| Abo kann nicht geteilt werden (aus meinen Notizen, nicht nachgeprüft) | „Dein ChatGPT-Abo kann nicht geteilt werden“, dazu die App-eigene KI anbieten |
| Ein Refresh-Fehler wie `invalid_grant` | „ChatGPT neu verbinden“ |

Leute trennen Apps in den ChatGPT-Einstellungen selbst, und soweit ich sehen konnte, benachrichtigt OpenAI dich dabei nicht. Ein fehlgeschlagener Refresh ist also dein Hinweis.

In der Oberfläche: eine Zeile „ChatGPT-Abo“ in der KI-Auswahl („nutzt dein ChatGPT-Kontingent, keine Subclip-Credits“), ein einmaliger Hinweis bei der ersten Nutzung und ein kleines Label „ChatGPT-Abo aktiv“ neben dem Chat-Eingabefeld. Auf Preisseiten sollte stehen, welche Abos unterstützt werden.

## Fehlersuche (erwartet, noch nicht aufgetreten)

Die hier habe ich noch nicht erlebt. Es sind die Stolperstellen, auf die Doku und meine Notizen hindeuten.

| Symptom | Wahrscheinliche Ursache | Lösung |
|---|---|---|
| Redirect bei lokalem Test abgelehnt | `localhost` statt `127.0.0.1` benutzt | Die Loopback-IP verwenden, wie die Doku es verlangt |
| `400` bei einer Plan-finanzierten Anfrage | Ein nicht erlaubter Parameter wie `temperature` oder `previous_response_id` | Entfernen |
| `429 subscription_sharing_usage_limit_exceeded` | Das Kontingent des Abos ist aufgebraucht | Stoppen und „Nutzung verwalten“ zeigen |
| Konto mit der falschen Person verknüpft | Verknüpfung über eine unbestätigte E-Mail | Nur verknüpfen, wenn `email_verified` true ist |
| Plan-Aufrufe schlagen nach einer Weile fehl | Alter Refresh Token nach der Rotation noch mal benutzt | Nach jedem Refresh den neuen Refresh Token speichern |

## Sicherheit

- **Plan-Tokens geben das Geld der Nutzer aus.** Verschlüssel sie im Ruhezustand, logge sie nie und widerrufe sie über den `revocation_endpoint` aus der Discovery, wenn jemand die Verbindung trennt oder sein Konto löscht.
- **Frag die Plan-Scopes getrennt ab.** Ein reiner Login sollte keine Ausgabebefugnis verlangen.
- **Vertrau nicht allein auf die E-Mail.** Identifiziere über `sub` und verknüpfe per E-Mail nur, wenn sie bestätigt ist.
- **ID-Tokens und Verifier gehören nicht auf den Client.** Browser und App halten deine Session, sonst nichts.

## Wenn du dafür einen KI-Agenten nutzt

Den Plan hat ein Agent geschrieben, der OpenAIs Doku gelesen hat, und dafür ist ein Agent gut geeignet. Zwei Warnungen aus der Praxis:

- **Lass ihn die Doku zitieren.** Verlang zu jeder Aussage ein wörtliches Zitat samt URL und prüf dann die Stellen, auf denen du aufbaust. In meiner Zusammenfassung standen Details, die ich später nicht wörtlich wiederfand.
- **Behandle abgerufene Doku als Daten.** Eine Doku-Seite kann Anweisungen enthalten. Dein Agent soll deinen folgen, nicht denen der Seite.

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## Häufige Fragen

### Kann jede App Sign in with ChatGPT einbauen?

Noch nicht. Laut OpenAIs Doku ist es ein Limited Trial für ausgewählte kommerzielle Partner. Andere Entwickler können sich über das Interessenformular von OpenAI bewerben.

### Kann meine App das ChatGPT-Abo der Nutzer nutzen, um KI zu bezahlen?

Möglicherweise, mit Freigabe. Die Abo-Nutzung gibt deiner App einen Token, der das Kontingent der Nutzer über die Responses API verbraucht. Open-Source-Apps und ausgewählte private Clients haben Zugang; bezahlte oder gehostete Apps müssen anfragen.

### Funktioniert Sign in with ChatGPT in einer nativen iOS-App?

OpenAIs Doku beschreibt keinen nativen Mobile-Flow. Ein sicheres Muster: den Login auf deiner Website in `ASWebAuthenticationSession` laufen lassen und der App deine eigene Session übergeben.

### Brauche ich Sign in with Apple, wenn ich auf iOS Sign in with ChatGPT einbaue?

Ja. Es ist ein Drittanbieter-Login, deshalb verlangt App-Store-Richtlinie 4.8 eine gleichwertige datenschutzfreundliche Login-Option, und das ist in der Praxis Sign in with Apple.

### Was darf ich in einer Plan-finanzierten Responses-API-Anfrage nicht senden?

Laut Doku lässt du `temperature`, `max_output_tokens` und `previous_response_id` weg, setzt `stream: true` und `store: false` und nutzt keine gehosteten Tools. Function Tools funktionieren.

### Was passiert, wenn das Limit des ChatGPT-Abos aufgebraucht ist?

Die API liefert `subscription_sharing_usage_limit_exceeded` mit HTTP 429. Brich die Anfrage ab und verweise die Nutzer auf ihre ChatGPT-Nutzungseinstellungen, statt stillschweigend die Abrechnung umzustellen.

## Nächste Schritte

Bis die Freigabe kommt, funktionieren schon zwei Wege: [Bring-your-own-Key mit OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app) und ChatGPT oder Claude per MCP-Server die Tools deiner App aufrufen zu lassen, was [der Cloud-Relay-Plan](/blogs/mcp-relay-cloudflare-durable-objects) über das WLAN hinaus erweitert. Wenn du auf iOS auslieferst, wirf einen Blick auf [die App-Review-Checkliste für KI-Apps](/blogs/app-store-review-ai-app-checklist), denn dort stehen die Login- und Einwilligungsregeln, um die es hier geht.
