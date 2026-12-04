---
title: Comment protéger les routes API de tes outils gratuits sous Next.js avec Cloudflare Turnstile invisible (sans captcha)
seoTitle: Protéger ses routes API Next.js avec Turnstile
description: Empêche les scripts d'appeler tes routes API payantes sous Next.js avec Cloudflare Turnstile invisible : pas de captcha, les utilisateurs connectés passent.
category: Déploiement
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs route api
keywords: [cloudflare turnstile nextjs, turnstile mode invisible, protéger une api des bots, turnstile siteverify nextjs, variable publique nextjs docker build arg, erreur turnstile 110200, erreur turnstile 600010, abus d'api outil gratuit, rate limit route api redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip propose sur son site des outils gratuits pour télécharger des vidéos YouTube, TikTok et Instagram, et voici comment leurs routes API sont protégées.
rankizzBlurb: Rankizz suit si les pages de tes outils gratuits sont bien classées sur Google et citées par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Si ton site a un outil gratuit, sa route API est publique. N'importe qui peut ouvrir l'onglet réseau, copier la requête et la rejouer depuis un script. Quand cette route coûte de l'argent, comme une API de téléchargement payante, les scripts grillent ton quota et les vrais utilisateurs tombent sur la limite quotidienne.

J'ai réglé ça sur les outils gratuits de téléchargement vidéo du site de Subclip avec Cloudflare Turnstile en **mode invisible**. Le navigateur récupère en arrière-plan un jeton à usage unique auprès de Cloudflare, l'envoie dans un en-tête, et la route API le vérifie auprès de Cloudflare avant de faire quoi que ce soit de payant. Le visiteur ne voit aucun captcha. Les utilisateurs connectés sautent la vérification. Si la vérification échoue pour une vraie personne (bloqueur de pub, outils de confidentialité), on lui demande de se connecter plutôt que de résoudre un puzzle.

Ce guide couvre le code côté client, le garde côté serveur, le bug de déploiement qui a refusé tous les visiteurs non connectés pendant une demi-heure, comment tester, et combien de délai ça ajoute.

![Schéma : le navigateur demande un jeton à Cloudflare en arrière-plan, puis envoie POST /api/youtube-video avec un en-tête x-turnstile-token. La route API Next.js commence par rejeter les requêtes venant d'un autre site, puis vérifie le jeton avec Cloudflare siteverify. Un jeton valide passe aux limites par IP dans Redis, puis au fournisseur payant. Un jeton invalide ou absent n'est accepté que si le visiteur est connecté ; sinon la route répond 403 bot_check_failed et la page ouvre la fenêtre de connexion.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## Réponse rapide

1. Crée un widget Turnstile dans le tableau de bord Cloudflare, mets-le en **Invisible** et ajoute tes noms d'hôte de production.
2. Mets la clé de site dans `NEXT_PUBLIC_TURNSTILE_SITE_KEY` et le secret dans `TURNSTILE_SECRET_KEY`. Si tu build avec Docker, déclare `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` dans le Dockerfile.
3. Dans le navigateur, affiche le widget hors écran avec `render=explicit`, attends le jeton et envoie-le dans un en-tête `x-turnstile-token` à chaque appel API.
4. Dans la route API, avant tout appel payant : rejette les requêtes venant d'un autre site, envoie le jeton en POST à `https://challenges.cloudflare.com/turnstile/v0/siteverify` avec ton secret, et vérifie `success` et `hostname`.
5. Si le jeton est absent ou invalide, laisse passer les utilisateurs connectés et renvoie `403 { code: "bot_check_failed" }` à tous les autres. La page affiche une fenêtre de connexion pour ce code.
6. Ajoute le lien de l'addendum de confidentialité Turnstile à ta politique de confidentialité. Cloudflare l'exige pour le mode invisible.

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| Appli | Le site de Subclip : outils gratuits de téléchargement de vidéos YouTube, TikTok, Instagram, Facebook et X |
| Framework | Next.js 16.3, App Router, route handlers |
| Auth | Better Auth (sessions par cookie, plus des bearer tokens pour l'appli de bureau) |
| Limites de débit | Redis |
| Hébergement | Coolify, build avec Dockerfile |
| Turnstile | Offre gratuite, mode invisible |
| Date | Décembre 2026 |

## Pourquoi pas un captcha, une clé d'API ou un contrôle du referrer

- **Un captcha visible** arrête les scripts, mais ajoute une étape à un outil qui devrait se faire en un clic. Un outil gratuit vit de sa rapidité.
- **Une clé d'API dans la page** est publique dès que la page se charge. Un script la copie.
- **Vérifier `Origin` ou `Referer`** empêche d'autres sites d'appeler ton API depuis leurs pages, parce que les navigateurs renseignent ces en-têtes. Un script y met ce qu'il veut. Ça vaut le coup, mais ça ne suffit pas.
- **Les limites par IP** aident, mais les scrapers tournent sur des proxys résidentiels. Dans [la panne dont j'ai parlé](/blogs/nextjs-dynamic-routes-503-scraper-coolify), 3 651 requêtes venaient de 3 144 IP différentes.

Un jeton Turnstile ne peut sortir que d'un vrai navigateur qui passe les contrôles de Cloudflare. Chacun ne marche qu'une fois et expire au bout de cinq minutes, donc en copier un ne sert à rien à un script.

## Étape 1 : crée le widget et les clés

Dans le tableau de bord Cloudflare, ouvre Turnstile et ajoute un widget :

- **Noms d'hôte :** tes domaines de production, par exemple `example.com` et `www.example.com`. N'ajoute `localhost` que si tu veux que la vraie vérification marche en développement.
- **Mode du widget :** Invisible.

Tu obtiens deux clés :

| Clé | Où elle vit | À quoi elle sert |
| --- | --- | --- |
| Clé de site | Bundle du navigateur, publique | Identifie ton widget quand le navigateur demande un jeton à Cloudflare |
| Clé secrète | Serveur uniquement | Permet à ton serveur de demander à Cloudflare si un jeton est authentique |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

Pour travailler en local sans `localhost` sur le widget, Cloudflare publie des clés de test. La clé de site `1x00000000000000000000BB` avec le secret `1x0000000000000000000000000000000AA` passe toujours en mode invisible. La réponse indique le nom d'hôte `example.com`.

## Étape 2 : récupère un jeton dans le navigateur

Charge le script de Cloudflare une seule fois, affiche un widget invisible hors écran et résous avec le jeton. Utilise `left: -10000px` plutôt que `display: none`, pour que l'iframe du challenge puisse tourner.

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

Ensuite, un wrapper de `fetch` qui ajoute l'en-tête :

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

Prends un nouveau jeton à chaque requête. Un jeton déjà vérifié échoue la deuxième fois.

Si la vérification ne peut pas s'exécuter, la requête part sans jeton et le serveur décide. Le client reste simple et la décision se prend à un seul endroit.

## Étape 3 : vérifie côté serveur, avant tout travail payant

Le garde s'exécute en premier dans chaque route handler protégé. Il renvoie soit une réponse à envoyer telle quelle, soit le niveau d'accès.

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

`getClientIP`, `isSignedIn` et `enforceIpRateLimits` sont tes propres helpers. Les miens lisent `cf-connecting-ip` ou `x-forwarded-for`, appellent `getSession` de Better Auth avec les en-têtes de la requête et comptent les requêtes dans Redis.

Le route handler appelle le garde en premier :

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

Quelques choix qui méritent une explication :

- **La vérification du nom d'hôte.** Ta clé de site est publique. Quelqu'un peut la mettre sur sa propre page et obtenir des jetons valides. Cloudflare indique le nom d'hôte sur lequel chaque jeton a été créé, donc le serveur rejette les jetons venant d'ailleurs.
- **Les utilisateurs connectés sautent la vérification.** On les connaît déjà, et l'appli de bureau appelle les mêmes routes avec un bearer token et sans navigateur. La recherche de session ne se fait que quand le jeton échoue, donc le trafic non connecté ne la paie pas.
- **Pas de secret, pas de vérification.** Les environnements locaux et les previews sans clés continuent de marcher. En production, le secret doit être là.
- **Un budget pour le plan B coûteux.** Mon outil YouTube bascule sur un fournisseur payant quand le principal échoue. Les visiteurs non connectés se partagent un budget quotidien pour ça dans Redis (80 par jour), donc même du trafic vérifié ne peut pas cramer tout l'abonnement.

## Étape 4 : demande de se connecter plutôt qu'un captcha

Certaines vraies personnes échouent à la vérification invisible : bloqueurs de pub stricts, DNS de confidentialité, vieux navigateurs. Un captcha serait la réponse classique. Comme les utilisateurs connectés sautent la vérification, une fenêtre de connexion marche mieux, et elle t'amène un utilisateur inscrit.

Côté client, regarde le corps du 403 et déclenche un événement navigateur :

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

Un petit composant monté une fois dans le layout écoute l'événement et ouvre la fenêtre de connexion existante. Après la connexion, l'utilisateur clique de nouveau sur le bouton et la requête passe grâce à la session.

## Le bug de déploiement : la clé de site absente du bundle

Après le premier déploiement, chaque téléchargement non connecté a reçu un 403. Le serveur avait le secret. Le bundle du navigateur n'avait pas la clé de site, donc le client ne demandait jamais de jeton, et le serveur refusait toutes les requêtes sans jeton.

Les variables `NEXT_PUBLIC_*` sont écrites dans le JavaScript au moment du **build**. Dans un build Docker, une variable de build n'arrive à `next build` que si le Dockerfile la déclare :

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

Dans Coolify, coche aussi « Build Variable » sur cette variable. Le secret reste une variable d'exécution et n'entre jamais dans l'image.

Pour vérifier un déploiement, cherche la clé dans le JavaScript compilé :

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

Si rien n'est trouvé, le build n'a pas reçu la clé.

![Schéma : la clé de site est une variable de build. Coolify la transmet comme argument de build Docker, l'ARG du Dockerfile la passe à next build, et elle est écrite dans le JavaScript du navigateur. Sans la ligne ARG, le build ne la voit jamais, le navigateur n'envoie pas de jeton et toute requête non connectée est refusée. La clé secrète est une variable d'exécution que seule la route API lit quand elle appelle siteverify.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## Le tester

| Test | Résultat attendu |
| --- | --- |
| `curl -X POST https://example.com/api/youtube-video` sans jeton | `403 bot_check_failed` |
| La même requête avec un en-tête `Origin: https://other-site.com` | `403 cross_site` |
| Navigateur normal, non connecté, sur la page de l'outil | Le téléchargement marche, rien de visible |
| Navigateur avec le script Turnstile bloqué | La fenêtre de connexion apparaît |
| Utilisateur connecté | Marche sans jeton |
| Log d'accès de production après le déploiement | Des 200 venant de vrais utilisateurs sur Windows, Android et iPhone |

Deux codes d'erreur que tu vas sûrement croiser :

- **110200, domaine non autorisé.** Le nom d'hôte de la page n'est pas dans le widget. Fréquent sur `localhost`. Ajoute-le au widget ou utilise les clés de test.
- **600010, automatisation détectée.** Playwright, Puppeteer et les autres navigateurs pilotés échouent en général. C'est le but : teste le cas nominal dans un navigateur normal et regarde les logs de production plutôt qu'un test automatisé.

## Est-ce que ça ajoute du délai ?

Un peu, surtout avant l'envoi de la requête. Ce sont des chiffres typiques ; je ne les ai pas mesurés sur tous les appareils.

| Étape | Quand | Coût typique |
| --- | --- | --- |
| Charger le script de Cloudflare | Première requête sur la page | 100 à 300 ms |
| Vérification en arrière-plan qui produit le jeton | Chaque requête | Environ 0,3 à 1,5 s, plus lent sur les téléphones faiblards |
| Le serveur appelle siteverify | Chaque requête non connectée | Environ 50 à 150 ms |

À côté d'un téléchargement qui dure de 5 à 60 secondes, ça se remarque à peine. Le mauvais cas, c'est un visiteur dont la vérification ne se termine jamais : le client attendait un timeout de 15 secondes avant d'envoyer la requête sans jeton. J'en ai vu un dans les logs, une requête de 12,6 secondes qui a fini sur la fenêtre de connexion.

J'ai fait deux changements pour masquer ce délai.

**1. Lance la vérification au collage du lien.** Le visiteur colle un lien, le regarde, puis appuie sur le bouton. Ce temps est en général plus long que la vérification. Un seul écouteur sur le document lance la vérification dès qu'un lien vidéo compatible arrive dans un champ, donc aucune page d'outil n'a besoin de son propre code :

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

Renomme la fonction de l'étape 2 en `createBotCheckToken` et mets un petit cache devant. Le jeton est gardé sous forme de promesse, donc un clic qui arrive pendant que la vérification tourne encore attend cette vérification au lieu d'en lancer une deuxième :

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

Trois détails comptent ici :

- **Les jetons sont à usage unique,** donc le cache est vidé dès qu'une requête prend le jeton.
- **Un prefetch qui a échoué est renvoyé tel quel.** Relancer la même vérification au clic ne ferait que doubler l'attente d'un visiteur bloqué.
- **Le chargement du script de Cloudflare passe aussi au moment du collage,** donc je n'ai pas eu besoin d'une balise `preconnect` à part. Si ton outil n'a aucun champ à surveiller, `<link rel="preconnect" href="https://challenges.cloudflare.com">` sur les pages de l'outil est l'option la plus simple.

**2. Réduis le timeout de 15 à 8 secondes.** Une vérification normale se termine en moins de 2 secondes, même sur des téléphones lents. Si elle n'est pas finie au bout de 8, elle ne finira presque jamais, et mieux vaut que le visiteur voie la fenêtre de connexion.

## Politique de confidentialité

Les conditions de Cloudflare imposent aux sites qui utilisent le mode invisible d'en informer leurs visiteurs. Ajoute Turnstile aux services tiers de ta politique de confidentialité et mets un lien vers l'[addendum de confidentialité de Cloudflare Turnstile](https://www.cloudflare.com/turnstile-privacy-policy/) et la [politique de confidentialité de Cloudflare](https://www.cloudflare.com/privacypolicy/).

## Ce que ça n'arrête pas

- **Une personne qui pilote un vrai navigateur à la main.** Elle passe la vérification. Les limites par IP et le budget du plan B plafonnent ce qu'une personne peut consommer.
- **L'abus par un compte connecté.** Les utilisateurs connectés sautent la vérification, donc garde des limites par utilisateur sur le travail coûteux.
- **Le scraping de pages.** Turnstile protège les routes API. Les pages de contenu ont besoin de cache pour rester peu coûteuses, ce qui est [ce qui a réglé ma panne](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Questions fréquentes

### Cloudflare Turnstile est-il gratuit ?
Oui, il existe une offre gratuite qui inclut le mode invisible. Ton site n'a pas besoin de passer par le proxy ou le DNS de Cloudflare pour l'utiliser.

### Les visiteurs voient-ils quelque chose avec Turnstile invisible ?
Non. Le widget tourne hors écran et renvoie un jeton. Le visiteur ne s'en aperçoit que si la vérification échoue, et là mon site lui affiche une fenêtre de connexion plutôt qu'un puzzle.

### Quelqu'un peut-il réutiliser ma clé de site sur son propre site ?
Il peut afficher le widget, mais siteverify renvoie le nom d'hôte sur lequel chaque jeton a été créé. Si ton serveur n'accepte que tes propres noms d'hôte, ces jetons sont rejetés.

### Pourquoi toutes les requêtes échouent en 403 après avoir déployé Turnstile ?
Le plus probable : la clé de site n'est pas dans le bundle du navigateur. Les variables `NEXT_PUBLIC_*` sont fixées au moment du build, donc un build Docker a besoin d'un `ARG` pour la clé et le panneau de l'hébergeur doit la transmettre comme variable de build.

### Pourquoi Turnstile échoue-t-il sur localhost ?
Le widget n'émet des jetons que pour les noms d'hôte que tu as ajoutés. Ajoute `localhost` au widget ou utilise les clés de test de Cloudflare en développement. L'erreur 110200 veut dire que le domaine n'est pas autorisé.

### Combien de temps un jeton Turnstile reste-t-il valide ?
Cinq minutes, et il ne peut être vérifié qu'une fois. Prends un nouveau jeton pour chaque requête protégée.

## Et ensuite

- Garde tes pages de contenu peu coûteuses sous le trafic des scrapers : [Comment un scraper a fait tomber mon appli Next.js sur Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Pourquoi les outils gratuits valent la peine d'être protégés : [Pourquoi créer des outils gratuits même s'ils ne convertissent pas](/blogs/why-build-free-tools-even-if-they-dont-convert).
- Des déploiements sûrs pour la même appli : [Healthchecks pour Next.js dans Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Une fois tes outils gratuits protégés, [Rankizz](rankizz:inline-guide-tracking) peut suivre si leurs pages sont bien classées sur Google et citées dans la recherche IA.
