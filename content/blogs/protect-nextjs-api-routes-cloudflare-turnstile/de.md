---
title: Free-Tool-API-Routes in Next.js mit unsichtbarem Cloudflare Turnstile schützen (ohne Captcha)
seoTitle: Next.js API-Routes mit Turnstile schützen
description: Schütze bezahlte Next.js-API-Routes mit unsichtbarem Cloudflare Turnstile: ohne Captcha, Eingeloggte überspringen es, bei Fehlern kommt das Login-Modal.
category: Deployment
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs api route
keywords: [cloudflare turnstile nextjs, turnstile unsichtbar, api route vor bots schützen, turnstile siteverify nextjs, nextjs public env docker build arg, turnstile fehler 110200, turnstile fehler 600010, api missbrauch kostenloses tool, rate limit api route redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip betreibt auf der eigenen Website kostenlose Download-Tools für YouTube, TikTok und Instagram. So sind deren API-Routes geschützt.
rankizzBlurb: Rankizz zeigt dir, ob deine Free-Tool-Seiten bei Google ranken und in KI-Suchen zitiert werden, per Web-App, REST-API und MCP-Server.
---

Hat deine Website ein kostenloses Tool, ist dessen API-Route öffentlich. Jeder kann den Network-Tab öffnen, den Request kopieren und aus einem Skript aufrufen. Kostet diese Route Geld, zum Beispiel eine bezahlte Download-API, verbrennen Skripte dein Kontingent, und echte Nutzer laufen ins Tageslimit.

Ich habe das bei den kostenlosen Video-Download-Tools auf der Subclip-Website mit Cloudflare Turnstile im **Invisible-Modus** gelöst. Der Browser holt sich im Hintergrund ein Einmal-Token von Cloudflare, schickt es in einem Header mit, und die API-Route lässt es bei Cloudflare prüfen, bevor sie irgendetwas Bezahltes macht. Besucher sehen kein Captcha. Eingeloggte Nutzer überspringen die Prüfung. Scheitert sie bei einem echten Menschen (Adblocker, Privacy-Tools), bitten wir ihn, sich einzuloggen, statt ein Rätsel zu lösen.

Hier findest du den Client-Code, den Server-Guard, den Deploy-Bug, der eine halbe Stunde lang jeden ausgeloggten Besucher abgewiesen hat, wie du alles testest und wie viel Verzögerung es kostet.

![Diagramm: Der Browser holt sich im Hintergrund ein Token von Cloudflare und schickt dann POST /api/youtube-video mit einem x-turnstile-token-Header. Die Next.js-API-Route weist zuerst Cross-Site-Requests ab und prüft dann das Token über Cloudflare siteverify. Ein gültiges Token geht weiter zu den Redis-Limits pro IP und dann zum bezahlten Anbieter. Ein ungültiges oder fehlendes Token ist nur für eingeloggte Besucher erlaubt; sonst antwortet die Route mit 403 bot_check_failed, und die Seite öffnet das Login-Modal.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## Die kurze Antwort

1. Leg im Cloudflare-Dashboard ein Turnstile-Widget an, stell es auf **Invisible** und trag deine Produktions-Hostnamen ein.
2. Der Site Key kommt in `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, das Secret in `TURNSTILE_SECRET_KEY`. Baust du mit Docker, deklarier `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` im Dockerfile.
3. Rendere das Widget im Browser außerhalb des Viewports mit `render=explicit`, warte auf das Token und schick es bei jedem API-Aufruf als Header `x-turnstile-token` mit.
4. Lehne in der API-Route vor jedem bezahlten Aufruf Cross-Site-Requests ab, schick das Token per POST mit deinem Secret an `https://challenges.cloudflare.com/turnstile/v0/siteverify` und prüf `success` und `hostname`.
5. Fehlt das Token oder ist es ungültig, lass eingeloggte Nutzer durch und antworte allen anderen mit `403 { code: "bot_check_failed" }`. Die Seite zeigt bei diesem Code ein Login-Modal.
6. Verlink das Turnstile Privacy Addendum in deiner Datenschutzerklärung. Cloudflare verlangt das für den Invisible-Modus.

## Womit ich das umgesetzt habe

| Punkt | Wert |
| --- | --- |
| App | Subclip-Website: kostenlose Download-Tools für YouTube, TikTok, Instagram, Facebook und X |
| Framework | Next.js 16.3, App Router, Route Handler |
| Auth | Better Auth (Cookie-Sessions, plus Bearer-Tokens für die Desktop-App) |
| Rate Limits | Redis |
| Hosting | Coolify, Build per Dockerfile |
| Turnstile | Free-Plan, Invisible-Modus |
| Datum | Dezember 2026 |

## Warum kein Captcha, kein API-Key und kein Referrer-Check

- **Ein sichtbares Captcha** hält Skripte auf, macht aus einem Ein-Klick-Tool aber mehrere Schritte. Free Tools leben davon, schnell zu sein.
- **Ein API-Key im Frontend** ist öffentlich, sobald die Seite lädt. Ein Skript kopiert ihn einfach.
- **`Origin` oder `Referer` zu prüfen** hält andere Websites davon ab, deine API von ihren Seiten aus aufzurufen, denn Browser setzen diese Header. Ein Skript setzt sie auf beliebige Werte. Sinnvoll, aber nicht genug.
- **Rate Limits pro IP** helfen, aber Scraper wechseln durch Residential-Proxys. Beim [Ausfall, über den ich geschrieben habe](/blogs/nextjs-dynamic-routes-503-scraper-coolify), kamen 3.651 Requests von 3.144 verschiedenen IPs.

Ein Turnstile-Token kommt nur aus einem echten Browser, der Cloudflares Prüfungen besteht. Jedes Token gilt einmal und läuft nach fünf Minuten ab. Ein kopiertes Token bringt einem Skript also nichts.

## Schritt 1: Widget und Keys anlegen

Öffne im Cloudflare-Dashboard Turnstile und füg ein Widget hinzu:

- **Hostnames:** deine Produktionsdomains, zum Beispiel `example.com` und `www.example.com`. `localhost` brauchst du nur, wenn die echte Prüfung auch in der Entwicklung laufen soll.
- **Widget-Modus:** Invisible.

Du bekommst zwei Keys:

| Key | Wo er liegt | Wofür er da ist |
| --- | --- | --- |
| Site Key | Browser-Bundle, öffentlich | Identifiziert dein Widget, wenn der Browser bei Cloudflare ein Token anfragt |
| Secret Key | Nur auf dem Server | Damit fragt dein Server bei Cloudflare nach, ob ein Token echt ist |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

Für lokale Arbeit ohne `localhost` im Widget stellt Cloudflare Test-Keys bereit. Der Site Key `1x00000000000000000000BB` mit dem Secret `1x0000000000000000000000000000000AA` besteht im Invisible-Modus immer. Die Antwort meldet den Hostname `example.com`.

## Schritt 2: Token im Browser holen

Lad Cloudflares Skript einmal, rendere ein unsichtbares Widget außerhalb des Viewports und löse mit dem Token auf. Nimm `left: -10000px` statt `display: none`, damit das Challenge-iframe weiterlaufen kann.

```ts
// lib/turnstile-client.ts
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const TURNSTILE_HEADER = 'x-turnstile-token';

let loader: Promise<any> | null = null;

function loadTurnstile(): Promise<any> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => { loader = null; resolve(null); };
    document.head.appendChild(script);
  });
  return loader;
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  const api = await loadTurnstile();
  if (!api) return null;

  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(host);

    let widgetId: string | undefined;
    const finish = (token: string | null) => {
      clearTimeout(timer);
      if (widgetId) api.remove(widgetId);
      host.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), 8_000);

    widgetId = api.render(host, {
      sitekey: siteKey,
      action,
      callback: (token: string) => finish(token),
      'error-callback': () => { finish(null); return true; },
      'expired-callback': () => finish(null),
      'timeout-callback': () => finish(null),
    });
  });
}
```

Dazu ein `fetch`-Wrapper, der den Header setzt:

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

Hol für jeden Request ein neues Token. Ein Token, das schon geprüft wurde, schlägt beim zweiten Mal fehl.

Kann die Prüfung nicht laufen, geht der Request ohne Token raus, und der Server entscheidet. So bleibt der Client einfach, und die Entscheidung fällt an genau einer Stelle.

## Schritt 3: Auf dem Server prüfen, vor jeder bezahlten Arbeit

Der Guard läuft in jedem geschützten Route Handler als Erstes. Er gibt entweder eine Antwort zurück, die du sofort ausliefern kannst, oder die Zugriffsstufe.

```ts
// lib/free-tool-guard.ts
import 'server-only';
import { NextRequest, NextResponse } from 'next/server';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ALLOWED_HOSTS = new Set(['example.com', 'www.example.com', 'localhost']);

function isCrossSiteBrowserRequest(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try { return !ALLOWED_HOSTS.has(new URL(origin).hostname); } catch { return true; }
}

async function verifyToken(token: string, ip: string, secret: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const result = await res.json();
    if (!result.success) return false;
    // Test keys report example.com; real keys report the page's hostname.
    return ALLOWED_HOSTS.has(result.hostname) || result.hostname === 'example.com';
  } catch {
    return false;
  }
}

export async function guardFreeToolRequest(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request)) {
    return { blocked: NextResponse.json({ error: 'Use this tool on example.com.', code: 'cross_site' }, { status: 403 }) };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { access: { signedIn: false } }; // not configured: skip the check

  const token = request.headers.get('x-turnstile-token');
  const verified = token ? await verifyToken(token, getClientIP(request), secret) : false;

  if (!verified) {
    if (await isSignedIn(request)) return { access: { signedIn: true } };
    return {
      blocked: NextResponse.json(
        { error: 'Please sign in to keep using this free tool.', code: 'bot_check_failed' },
        { status: 403 },
      ),
    };
  }

  const limited = await enforceIpRateLimits(request, 'free-tool', [
    { window: '1h', limit: 40 },
    { window: '1d', limit: 120 },
  ]);
  if (limited) return { blocked: limited };
  return { access: { signedIn: false } };
}
```

`getClientIP`, `isSignedIn` und `enforceIpRateLimits` sind deine eigenen Helfer. Meine lesen `cf-connecting-ip` oder `x-forwarded-for`, rufen `getSession` von Better Auth mit den Request-Headern auf und zählen Requests in Redis.

Der Route Handler ruft zuerst den Guard auf:

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

Ein paar Entscheidungen, die ich erklären will:

- **Der Hostname-Check.** Dein Site Key ist öffentlich. Jemand kann ihn auf der eigenen Seite einbinden und dort gültige Tokens bekommen. Cloudflare meldet den Hostname, auf dem jedes Token entstanden ist, also lehnt der Server Tokens von überall sonst ab.
- **Eingeloggte Nutzer überspringen die Prüfung.** Sie sind bekannt, und die Desktop-App ruft dieselben Routes mit einem Bearer-Token ohne Browser auf. Der Session-Lookup läuft nur, wenn das Token durchfällt, deshalb zahlt ausgeloggter Traffic nicht dafür.
- **Kein Secret, keine Prüfung.** Lokale Setups und Preview-Deploys ohne Keys laufen weiter. In Produktion muss das Secret gesetzt sein.
- **Ein Budget für den teuren Fallback.** Mein YouTube-Tool weicht auf einen bezahlten Anbieter aus, wenn der Hauptweg scheitert. Ausgeloggte Besucher teilen sich dafür ein Tagesbudget in Redis (80 pro Tag), damit selbst verifizierter Traffic nicht den ganzen Plan verbrennt.

## Schritt 4: Login statt Captcha verlangen

Manche echten Menschen fallen durch die unsichtbare Prüfung: strenge Adblocker, Privacy-DNS, alte Browser. Üblich wäre ein Captcha. Weil eingeloggte Nutzer die Prüfung überspringen, funktioniert ein Login-Modal besser, und du bekommst obendrein einen registrierten Nutzer.

Schau im Client in den Body der 403-Antwort und löse ein Browser-Event aus:

```ts
export const SIGN_IN_REQUIRED_EVENT = 'app:sign-in-required';

export function promptSignInIfBotCheckFailed(response: Response): Response {
  if (response.status !== 403) return response;
  response.clone().json()
    .then((body) => {
      if (body?.code === 'bot_check_failed') window.dispatchEvent(new CustomEvent(SIGN_IN_REQUIRED_EVENT));
    })
    .catch(() => {});
  return response;
}
```

Eine kleine Komponente, einmal im Layout eingebunden, hört auf das Event und öffnet das vorhandene Login-Modal. Nach dem Login klickt der Nutzer den Button noch einmal, und der Request geht über die Session durch.

## Der Deploy-Bug: Der Site Key fehlte im Bundle

Nach dem ersten Deploy bekam jeder ausgeloggte Download ein 403. Der Server hatte das Secret. Im Browser-Bundle fehlte aber der Site Key, der Client hat also nie ein Token angefragt, und der Server hat jeden Request ohne Token abgelehnt.

`NEXT_PUBLIC_*`-Variablen werden zur **Build**-Zeit ins JavaScript geschrieben. Bei einem Docker-Build erreicht eine Build-Variable `next build` nur, wenn das Dockerfile sie deklariert:

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

In Coolify setzt du bei dieser Variable außerdem den Haken bei „Build Variable“. Das Secret bleibt eine Runtime-Variable und landet nie im Image.

Ob ein Deploy passt, siehst du, wenn du das gebaute JavaScript nach dem Key durchsuchst:

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

Findet sich nichts, hat der Build den Key nicht bekommen.

![Diagramm: Der Site Key ist eine Build-Variable. Coolify reicht ihn als Docker-Build-Argument weiter, das ARG im Dockerfile übergibt ihn an next build, und er wird ins Browser-JavaScript geschrieben. Ohne die ARG-Zeile sieht der Build ihn nie, der Browser schickt kein Token, und jeder Request eines ausgeloggten Besuchers wird abgelehnt. Der Secret Key ist eine Runtime-Variable, die nur die API-Route liest, wenn sie siteverify aufruft.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## So testest du es

| Test | Erwartet |
| --- | --- |
| `curl -X POST https://example.com/api/youtube-video` ohne Token | `403 bot_check_failed` |
| Derselbe Request mit dem Header `Origin: https://other-site.com` | `403 cross_site` |
| Normaler Browser, ausgeloggt, auf der Tool-Seite | Download klappt, nichts Sichtbares |
| Browser mit blockiertem Turnstile-Skript | Login-Modal erscheint |
| Eingeloggter Nutzer | Funktioniert ohne Token |
| Zugriffslog in Produktion nach dem Deploy | 200er von echten Nutzern unter Windows, Android und iPhone |

Zwei Fehlercodes, die dir sehr wahrscheinlich begegnen:

- **110200, Domain nicht autorisiert.** Der Hostname der Seite steht nicht im Widget. Typisch bei `localhost`. Trag ihn im Widget ein oder nimm die Test-Keys.
- **600010, Automatisierung erkannt.** Playwright, Puppeteer und andere ferngesteuerte Browser fallen meist durch. Das ist ja der Sinn. Teste den Happy Path also in einem normalen Browser und prüf die Produktions-Logs, statt einen automatisierten Test zu nehmen.

## Kostet das Verzögerung?

Ein bisschen, meist bevor der Request rausgeht. Das sind typische Werte, ich habe sie nicht auf jedem Gerät gemessen.

| Schritt | Wann | Typische Kosten |
| --- | --- | --- |
| Cloudflares Skript laden | Erster Request auf der Seite | 100 bis 300 ms |
| Hintergrundprüfung, die das Token erzeugt | Bei jedem Request | Etwa 0,3 bis 1,5 s, auf schwachen Handys langsamer |
| Server ruft siteverify auf | Bei jedem Request ausgeloggter Besucher | Etwa 50 bis 150 ms |

Neben einem Download, der 5 bis 60 Sekunden dauert, fällt das kaum auf. Schlimm ist der Fall, dass die Prüfung eines Besuchers nie fertig wird: Der Client hat früher ein 15-Sekunden-Timeout abgewartet, bevor er den Request ohne Token geschickt hat. Im Log habe ich genau so einen gesehen, einen Request mit 12,6 Sekunden, der dann das Login-Modal bekam.

Ich habe zwei Änderungen gemacht, um die Verzögerung zu verstecken.

**1. Die Prüfung starten, sobald der Link eingefügt wird.** Besucher fügen einen Link ein, schauen ihn an und drücken dann den Button. Diese Lücke ist meist länger als die Prüfung. Ein einziger Listener auf dem Dokument startet die Prüfung, sobald ein unterstützter Video-Link in irgendeinem Eingabefeld landet. So braucht keine Tool-Seite eigenen Code:

```ts
const SUPPORTED_LINK = /(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|x\.com)\//i;

useEffect(() => {
  const onInput = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    const pasted = event instanceof ClipboardEvent ? event.clipboardData?.getData('text') ?? '' : '';
    if (SUPPORTED_LINK.test(pasted) || SUPPORTED_LINK.test(target.value)) prefetchBotCheckToken();
  };
  document.addEventListener('paste', onInput, true);
  document.addEventListener('input', onInput, true);
  return () => {
    document.removeEventListener('paste', onInput, true);
    document.removeEventListener('input', onInput, true);
  };
}, []);
```

Benenn die Funktion aus Schritt 2 in `createBotCheckToken` um und setz einen kleinen Cache davor. Das Token wird als Promise gehalten. Ein Klick, der kommt, während die Prüfung noch läuft, wartet also auf diese Prüfung, statt eine zweite zu starten:

```ts
const PREFETCH_MAX_AGE_MS = 240_000; // tokens are valid for 300 s
let prefetched: { token: Promise<string | null>; at: number } | null = null;

export function prefetchBotCheckToken(): void {
  if (prefetched && Date.now() - prefetched.at < PREFETCH_MAX_AGE_MS) return;
  const entry = { token: createBotCheckToken('prefetch'), at: Date.now() };
  prefetched = entry;
  void entry.token.then((token) => {
    if (!token && prefetched === entry) prefetched = null;
  });
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const ready = prefetched;
  prefetched = null; // tokens are single-use
  if (ready && Date.now() - ready.at < PREFETCH_MAX_AGE_MS) return ready.token;
  return createBotCheckToken(action);
}
```

Drei Details sind hier wichtig:

- **Tokens gelten nur einmal,** deshalb wird der Cache geleert, sobald ein Request das Token nimmt.
- **Ein fehlgeschlagener Prefetch wird so zurückgegeben, wie er ist.** Dieselbe Prüfung beim Klick noch einmal zu starten, würde für einen geblockten Besucher nur die Wartezeit verdoppeln.
- **Das Laden von Cloudflares Skript wandert ebenfalls zum Einfügen,** deshalb brauchte ich kein extra `preconnect`-Tag. Hat dein Tool kein Eingabefeld zum Beobachten, ist `<link rel="preconnect" href="https://challenges.cloudflare.com">` auf den Tool-Seiten die einfachere Lösung.

**2. Das Timeout von 15 auf 8 Sekunden kürzen.** Eine normale Prüfung ist auch auf langsameren Handys in unter 2 Sekunden fertig. Wenn sie nach 8 nicht fertig ist, wird sie es fast nie, und der Besucher ist mit dem Login-Modal besser dran.

## Datenschutzerklärung

Cloudflares Bedingungen verlangen, dass Websites mit Invisible-Modus ihre Besucher informieren. Nimm Turnstile in die Drittanbieter-Dienste deiner Datenschutzerklärung auf und verlink das [Cloudflare Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/) und die [Datenschutzerklärung von Cloudflare](https://www.cloudflare.com/privacypolicy/).

## Was das nicht aufhält

- **Einen Menschen, der einen echten Browser von Hand bedient.** Er besteht die Prüfung. Die Limits pro IP und das Fallback-Budget begrenzen, wie viel eine einzelne Person verbrauchen kann.
- **Missbrauch durch eingeloggte Nutzer.** Eingeloggte Nutzer überspringen die Prüfung, also behalt Limits pro Nutzer für teure Arbeit.
- **Scraping von Seiten.** Turnstile schützt die API-Routes. Content-Seiten brauchen Caching, damit sie günstig bleiben, und [genau das hat meinen Ausfall behoben](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Häufige Fragen

### Ist Cloudflare Turnstile kostenlos?
Ja, es gibt einen Free-Plan, der den Invisible-Modus abdeckt. Deine Website muss dafür nicht über Cloudflares Proxy oder DNS laufen.

### Sehen Besucher bei Invisible Turnstile etwas?
Nein. Das Widget läuft außerhalb des Viewports und liefert ein Token. Besucher merken nur etwas, wenn die Prüfung scheitert, und dann zeigt meine Seite ein Login-Modal statt eines Rätsels.

### Kann jemand meinen Site Key auf seiner eigenen Seite benutzen?
Er kann das Widget rendern, aber siteverify liefert den Hostname, auf dem jedes Token entstanden ist. Akzeptiert dein Server nur deine eigenen Hostnames, werden diese Tokens abgelehnt.

### Warum schlägt nach dem Turnstile-Deploy jeder Request mit 403 fehl?
Höchstwahrscheinlich steckt der Site Key nicht im Browser-Bundle. `NEXT_PUBLIC_*`-Variablen werden zur Build-Zeit gesetzt, ein Docker-Build braucht also ein `ARG` für den Key, und das Hosting-Panel muss ihn als Build-Variable weiterreichen.

### Warum scheitert Turnstile auf localhost?
Das Widget stellt nur Tokens für die Hostnames aus, die du eingetragen hast. Trag `localhost` im Widget ein oder nutz in der Entwicklung Cloudflares Test-Keys. Fehler 110200 heißt, die Domain ist nicht autorisiert.

### Wie lange ist ein Turnstile-Token gültig?
Fünf Minuten, und es lässt sich nur einmal prüfen. Hol für jeden geschützten Request ein neues Token.

## Nächste Schritte

- Content-Seiten unter Scraper-Traffic günstig halten: [Wie ein Scraper meine Next.js-App auf Coolify lahmgelegt hat](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Warum sich der Schutz von Free Tools lohnt: [Warum du Free Tools bauen solltest, auch wenn sie nicht konvertieren](/blogs/why-build-free-tools-even-if-they-dont-convert).
- Sichere Deploys für dieselbe App: [Healthchecks für Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Sind deine Free Tools geschützt, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob ihre Seiten bei Google ranken und in KI-Suchen zitiert werden.
