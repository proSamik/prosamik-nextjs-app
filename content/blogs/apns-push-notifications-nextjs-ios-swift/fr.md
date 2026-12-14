---
title: Comment envoyer des notifications push iOS depuis un serveur Next.js avec APNs (schéma Postgres, envoi HTTP/2 en Node et code Swift)
seoTitle: Comment envoyer des notifications push iOS avec Next.js et APNs
description: Le push APNs pour une app iPhone sur un serveur Next.js : device tokens dans Postgres, envoi HTTP/2 en Node avec une clé .p8 et le côté Swift, avec le code.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, clé apns p8 jwt, envoyer une notification push du serveur vers un iphone, tutoriel notifications push ios swift, schéma base de données device token apns, notification push nextjs ios, apns sandbox vs production, baddevicetoken apns, entitlement aps-environment, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Les applis iPhone de Subclip utilisent exactement ce setup pour t'annoncer "Your export is ready" quand un export cloud se termine, même si l'app est fermée.
rankizzBlurb: Rankizz suit si tes guides iOS et backend se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Une notification push, c'est trois petits systèmes qui doivent se mettre d'accord. Ton serveur garde une liste de device tokens, signe un token de courte durée avec une clé Apple et parle HTTP/2 avec Apple. Apple livre la notification au téléphone. L'app demande la permission, envoie son token à ton serveur et ouvre le bon écran quand on tape sur la notification. À la fin de ce guide, tu as les trois : une table Postgres pour les appareils, une route Next.js où l'app s'enregistre, un envoi Node vers l'Apple Push Notification service (APNs) sans service de push tiers au milieu, et le code Swift pour l'iPhone.

C'est le setup derrière la notification "Your export is ready" des deux applis iPhone de Subclip. Un export vidéo tourne dans le cloud pendant une minute ou deux, les gens quittent l'app, et quand l'export se termine, le serveur envoie un push sur leur téléphone. Un tap ouvre la vidéo finie. C'est l'exemple qu'on suit : **un long job en arrière-plan qui prévient son propriétaire quand il se termine**. Le même schéma marche pour une commande expédiée, un rapport terminé ou un message reçu. Les IDs, noms de bundle et domaines ci-dessous sont des placeholders.

![Schéma : l'app iPhone demande la permission et envoie son device token au serveur Next.js (1), qui l'upserte dans la table push_devices de Postgres (2). Quand ton worker termine un export, un rapport ou une commande, il appelle un webhook sur le serveur (3). Le serveur réclame le job une seule fois, liste les appareils du propriétaire et envoie un POST HTTP/2 signé avec un JWT issu de la clé .p8 à Apple APNs (4), qui livre la bannière "Your export is ready" sur le téléphone ; un tap ouvre le job (5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## Réponse rapide

1. Dans le compte Apple Developer, crée une **clé d'authentification** APNs (`.p8`), active la capacité **Push Notifications** sur l'app ID, et garde l'ID de la clé et l'ID d'équipe.
2. Ajoute une table `push_devices` (token, utilisateur, bundle ID, `sandbox` ou `production`, date de désactivation) avec un index unique sur le token.
3. Ajoute une route authentifiée `POST /api/push-devices` qui fait un upsert du token pour l'utilisateur connecté, et un `DELETE` pour la déconnexion.
4. Sur le serveur, signe un JWT ES256 avec la clé `.p8` (mets-le en cache une cinquantaine de minutes) et envoie le payload en `POST` via **HTTP/2** à `api.push.apple.com/3/device/<token>` (ou `api.sandbox.push.apple.com` pour les builds de développement), avec `apns-topic` égal au bundle ID.
5. Quand le job se termine, réclame-le une seule fois en base (`notified_at IS NULL`), puis envoie aux appareils du propriétaire. Désactive les tokens pour lesquels Apple répond `410` ou `BadDeviceToken`.
6. Dans l'app : demande la permission au bon moment, appelle `registerForRemoteNotifications()`, envoie le token en hexa et gère le tap dans `UNUserNotificationCenterDelegate`.

## L'architecture

Le serveur est au milieu et prend toutes les décisions : quels tokens existent, à qui ils appartiennent, quel hôte chacun utilise et si un job a déjà été annoncé. L'app se contente de signaler son token et de réagir à un tap. Apple se contente de livrer.

Trois règles tiennent le tout :

- **Le serveur détient la vérité.** La table des appareils, quel utilisateur possède quel token, et si un job a déjà été annoncé : tout vit dans ta base. L'app se contente de signaler son token.
- **Un job, une notification.** Les webhooks réessaient et les workers relancent. Une seule mise à jour conditionnelle (`notified_at IS NULL`) décide qui envoie.
- **Les tokens morts sont désactivés, pas réessayés.** Apple te dit quand un token n'existe plus. Écoute-le, sinon tes envois se transforment petit à petit en erreurs.

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
| --- | --- |
| Serveur | Next.js 16 App Router sur Node 24, déployé en image Docker |
| Runtime | Routes en runtime Node (`node:http2`, `node:crypto`) ; les runtimes Edge ne peuvent pas envoyer vers APNs |
| Base de données | Postgres avec Drizzle ORM (le SQL brut est montré aussi) |
| Auth | Sessions Better Auth ; n'importe quel système de session qui te donne un ID utilisateur fait l'affaire |
| Applis | Deux applis SwiftUI pour iOS 18 et plus, construites avec XcodeGen, qui partagent une seule clé APNs |
| Service de push | Aucun. APNs est le seul service externe, pas de Firebase |

## Étape 1 : créer la clé APNs et activer la capacité

Dans [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list) :

1. **Keys > +**, coche **Apple Push Notifications service (APNs)**. Choisis l'environnement (**Sandbox & Production** est le plus simple) et une clé **team-scoped**, pour qu'une seule clé serve toutes les applis de l'équipe.
2. Télécharge le fichier `.p8`. Tu ne peux le télécharger **qu'une fois** ; garde-le comme un mot de passe. Note le **Key ID** (10 caractères) et ton **Team ID**.
3. **Identifiers > ton app ID**, coche **Push Notifications**. Les profils de provisioning existants deviennent invalides quand tu ajoutes une capacité ; régénère-les (Xcode avec la signature automatique s'en charge pour les builds de dev ; les profils App Store demandent un nouveau téléchargement ou un appel API).

L'app a aussi besoin de l'entitlement `aps-environment`. Avec XcodeGen :

```yaml
# project.yml
targets:
  MyApp:
    entitlements:
      path: MyApp/MyApp.entitlements
      properties:
        aps-environment: $(APS_ENVIRONMENT)
    settings:
      configs:
        Debug:
          APS_ENVIRONMENT: development
        Release:
          APS_ENVIRONMENT: production
```

Les builds signés en développement reçoivent des tokens pour l'hôte APNs **sandbox**. Les builds TestFlight et App Store reçoivent des tokens **production**. Un token ne marche que sur l'hôte pour lequel il a été créé ; envoyer un token sandbox en production renvoie `400 BadDeviceToken`. C'est le bug le plus courant du genre "le push marche chez moi mais pas chez les testeurs", donc l'app envoie son environnement avec le token (étape 6).

![Schéma : un build de dev installé depuis Xcode ou avec devicectl a aps-environment development et reçoit le token A ; un build TestFlight ou App Store n'a pas de profil embarqué, a aps-environment production et reçoit le token B. Les deux lignes vont dans push_devices avec leur environnement. Le serveur envoie le token A à api.sandbox.push.apple.com et le token B à api.push.apple.com. Si tu envoies un token au mauvais hôte, Apple répond 400 BadDeviceToken.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

Mets la clé dans l'environnement du serveur en base64, pour qu'elle survive aux fichiers `.env` et aux dashboards qui n'aiment pas les retours à la ligne :

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (renseigne les vraies valeurs dans les réglages de secrets de ton hébergeur)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` est une liste blanche : la route d'enregistrement refuse tout bundle ID qui n'y figure pas, donc personne ne peut faire pousser ton serveur vers une app qui ne t'appartient pas.

## Étape 2 : le schéma de la base

Une table pour les appareils, deux colonnes sur la table des jobs.

```sql
-- migrations/0001_push_devices.sql
CREATE TABLE push_devices (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token         text NOT NULL,
  bundle_id     text NOT NULL,
  environment   text NOT NULL CHECK (environment IN ('sandbox', 'production')),
  platform      text NOT NULL DEFAULT 'ios',
  app_version   text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  disabled_at   timestamptz
);
CREATE UNIQUE INDEX push_devices_token_unique ON push_devices (token);
CREATE INDEX push_devices_user_idx ON push_devices (user_id);

-- Le job qui déclenche la notification :
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- l'app qui l'a lancé
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- défini une fois, quand le push est réclamé
```

Pourquoi chaque colonne est là :

- **`token` est unique, pas `(user_id, token)`.** Un téléphone a un token par app. Si quelqu'un se déconnecte et qu'une autre personne se connecte sur le même téléphone, la ligne doit **passer** au nouveau compte, jamais notifier les deux.
- **`environment`** choisit l'hôte APNs par appareil. Mélanger sandbox et production dans une même table est normal pendant les tests.
- **`bundle_id`** sert d'en-tête `apns-topic`, et permet à deux applis de partager la table et la clé.
- **`disabled_at` au lieu de supprimer** garde une trace de la raison pour laquelle un appareil ne reçoit plus de push, et le réactive proprement quand l'app enregistre à nouveau le même token.
- **`ON DELETE CASCADE`** supprime les appareils avec le compte, ce que tu veux pour la suppression de compte.
- **`jobs.client_bundle_id`** envoie le push à l'app qui a lancé le job, pas à toutes les applis que la personne a installées.

La version Drizzle de la table des appareils :

```ts
// db/schema.ts
export const pushDevices = pgTable("push_devices", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull(),
  bundleId: text("bundle_id").notNull(),
  environment: text("environment").notNull(), // sandbox | production
  platform: text("platform").notNull().default("ios"),
  appVersion: text("app_version"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  disabledAt: timestamp("disabled_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("push_devices_token_unique").on(t.token),
  index("push_devices_user_idx").on(t.userId),
  check("push_devices_environment_check", sql`${t.environment} IN ('sandbox', 'production')`),
]);
```

## Étape 3 : la route d'enregistrement

L'app l'appelle avec la session normale de l'utilisateur (cookie ou bearer token). Valide tout : le token est en hexa, le bundle ID est l'un des tiens, l'environnement vaut l'une des deux valeurs.

```ts
// app/api/push-devices/route.ts
import { z } from "zod";
import { registerPushDevice, unregisterPushDevice } from "@/lib/push/devices";
import { apnsBundleIds, DEVICE_TOKEN_RE } from "@/lib/push/apns";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const token = z.string().trim().toLowerCase().regex(DEVICE_TOKEN_RE);
const registerSchema = z.object({
  token,
  bundleId: z.string().trim().min(3).max(200),
  environment: z.enum(["sandbox", "production"]),
  appVersion: z.string().trim().max(40).nullish(),
});

export async function POST(request: Request) {
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: "not_authenticated" }, { status: 401 });
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  if (!apnsBundleIds().includes(parsed.data.bundleId)) {
    return Response.json({ error: "unknown_bundle_id" }, { status: 400 });
  }
  await registerPushDevice({ userId: session.user.id, ...parsed.data });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: "not_authenticated" }, { status: 401 });
  const parsed = z.object({ token }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  await unregisterPushDevice(session.user.id, parsed.data.token);
  return Response.json({ ok: true });
}
```

L'upsert attribue un token à celui qui l'a enregistré en dernier et le réactive :

```ts
// lib/push/devices.ts
import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, pushDevices } from "@/db";

export async function registerPushDevice(input: {
  userId: string; token: string; bundleId: string;
  environment: "sandbox" | "production"; appVersion?: string | null;
}) {
  const at = new Date();
  await db.insert(pushDevices)
    .values({ id: randomUUID(), ...input, appVersion: input.appVersion ?? null,
              createdAt: at, updatedAt: at, lastSeenAt: at })
    .onConflictDoUpdate({
      target: pushDevices.token,
      set: { userId: input.userId, bundleId: input.bundleId, environment: input.environment,
             appVersion: input.appVersion ?? null, updatedAt: at, lastSeenAt: at, disabledAt: null },
    });
}

export async function unregisterPushDevice(userId: string, token: string) {
  // Seul le propriétaire peut supprimer un token.
  await db.delete(pushDevices).where(and(eq(pushDevices.userId, userId), eq(pushDevices.token, token)));
}

export async function listEnabledDevices(userId: string, bundleId?: string | null) {
  return db.select({ token: pushDevices.token, bundleId: pushDevices.bundleId, environment: pushDevices.environment })
    .from(pushDevices)
    .where(and(eq(pushDevices.userId, userId), isNull(pushDevices.disabledAt),
               bundleId ? eq(pushDevices.bundleId, bundleId) : undefined));
}

export async function disableDevice(token: string) {
  const at = new Date();
  await db.update(pushDevices).set({ disabledAt: at, updatedAt: at }).where(eq(pushDevices.token, token));
}
```

## Étape 4 : l'envoi APNs en Node

APNs ne parle **que HTTP/2**. Le `fetch` intégré de Node utilise HTTP/1.1, donc passe par `node:http2`. Le provider token est un JWT signé en ES256 : en-tête `{ alg, kid }`, claims `{ iss: teamId, iat }`. Apple accepte un token jusqu'à une heure et te refuse si tu en signes de nouveaux trop souvent (`429 TooManyProviderTokenUpdates` si tu le renouvelles plus d'une fois toutes les 20 minutes environ), donc mets-le en cache 50 minutes.

```ts
// lib/push/apns.ts
import { createPrivateKey, createSign, type KeyObject } from "node:crypto";
import http2 from "node:http2";

export type ApnsEnvironment = "sandbox" | "production";
export type ApnsDevice = { token: string; bundleId: string; environment: ApnsEnvironment };

export const DEVICE_TOKEN_RE = /^[0-9a-f]{64,200}$/;
const HOSTS = { production: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" };
const JWT_TTL_MS = 50 * 60 * 1000;

export function apnsBundleIds() {
  return (process.env.APNS_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

function readConfig() {
  const { APNS_KEY_ID: keyId, APNS_TEAM_ID: teamId, APNS_KEY_P8_BASE64: b64 } = process.env;
  if (!keyId || !teamId || !b64) return null;          // push désactivé, pas une erreur
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE veut la signature brute r||s, pas du DER : ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// Une connexion HTTP/2 par hôte, réutilisée. unref() pour ne jamais garder le process en vie,
// et un timeout d'inactivité sur le socket au lieu d'un timer JS.
const sessions = new Map<string, http2.ClientHttp2Session>();
function session(origin: string) {
  const s = sessions.get(origin);
  if (s && !s.closed && !s.destroyed) return s;
  const next = http2.connect(origin);
  const drop = () => sessions.get(origin) === next && sessions.delete(origin);
  next.on("error", drop).on("goaway", drop).on("close", drop);
  next.setTimeout(5 * 60 * 1000, () => next.close());
  next.unref();
  sessions.set(origin, next);
  return next;
}

function post(origin: string, path: string, headers: Record<string, string>, body: string) {
  return new Promise<{ status: number; reason: string | null }>((resolve, reject) => {
    const stream = session(origin).request({ ":method": "POST", ":path": path, ...headers });
    stream.setTimeout(10_000, () => stream.close(http2.constants.NGHTTP2_CANCEL));
    let status = 0;
    let text = "";
    stream.on("response", (h) => { status = Number(h[":status"] ?? 0); });
    stream.on("data", (chunk) => { text += chunk; });
    stream.on("error", reject);
    stream.on("close", () => {
      if (!status) return reject(new Error("APNs closed without a response"));
      let reason: string | null = null;
      try { reason = text ? JSON.parse(text).reason ?? null : null; } catch { reason = text.slice(0, 200); }
      resolve({ status, reason });
    });
    stream.end(body);
  });
}

/** Que faire de l'appareil après la réponse d'Apple. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered : app supprimée
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, réseau : réessayer plus tard
}

export async function sendPush(device: ApnsDevice, payload: object, collapseId?: string) {
  const config = readConfig();
  if (!config) return { outcome: "skipped" as const };
  const send = (fresh: boolean) => post(HOSTS[device.environment], `/3/device/${device.token}`, {
    authorization: `bearer ${providerToken(config, fresh)}`,
    "apns-topic": device.bundleId,
    "apns-push-type": "alert",
    "apns-priority": "10",
    ...(collapseId ? { "apns-collapse-id": collapseId.slice(0, 64) } : {}),
    "content-type": "application/json",
  }, JSON.stringify(payload));

  let res = await send(false);
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // JWT périmé : signer encore une fois
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

Les pièges ici :

- **`dsaEncoding: "ieee-p1363"`.** Par défaut, Node sort l'ECDSA en DER. Un JWT veut les 64 octets bruts `r||s`. Avec du DER, Apple répond `403 InvalidProviderToken` et rien d'autre ne te dit pourquoi.
- **`apns-topic` est le bundle ID** de l'app à qui appartient le token. C'est pour ça que la table le stocke.
- **`apns-push-type: alert`** est obligatoire pour les notifications visibles sur les iOS récents. Utilise `background` (et la priorité `5`) pour les push silencieux.
- **`apns-collapse-id`** (64 octets max) fait qu'un deuxième push pour le même job remplace le premier sur l'écran verrouillé au lieu de s'empiler.
- **Le payload est limité à 4 Ko.** Envoie des IDs, pas des données ; l'app va chercher le reste.

## Étape 5 : notifier une seule fois quand le job se termine

![Schéma : quand un job passe à ready ou failed (via un webhook, un cron ou une annulation), le serveur essaie de le réclamer avec UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL. Si aucune ligne ne revient, il s'arrête, car quelqu'un d'autre l'a déjà envoyé. S'il obtient la ligne, il liste les appareils actifs du propriétaire pour l'app qui a lancé le job et, pour chaque appareil, fait un POST sur /3/device/<token> vers l'hôte qui correspond à l'environnement de ce token, avec apns-collapse-id égal à l'ID du job. Apple répond 200 (livré), 410, BadDeviceToken ou DeviceTokenNotForTopic (remplir disabled_at), 403 ExpiredProviderToken ou InvalidProviderToken (signer un nouveau JWT et réessayer une fois), ou 429, 5xx et erreurs réseau (logger l'erreur et ne jamais faire échouer le webhook).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

Le payload contient l'alerte et tes propres clés à côté de `aps` :

```ts
// lib/push/job-notifier.ts
import { sendPush, type ApnsDevice } from "./apns";
import { listEnabledDevices, disableDevice } from "./devices";

export function jobPayload(job: { id: string; name: string | null }, state: "ready" | "failed") {
  const name = job.name?.replace(/\s+/g, " ").trim().slice(0, 60) || null;
  return {
    aps: {
      alert: state === "ready"
        ? { title: "Your export is ready", body: `${name ?? "Your video"} is ready. Tap to watch and save it.` }
        : { title: "Export failed", body: `${name ?? "Your video"} couldn't be exported. Tap for details.` },
      sound: "default",
      "thread-id": "exports",            // les regroupe dans le centre de notifications
    },
    jobId: job.id,
    state,
  };
}

export async function notifyJobOwner(job: { id: string; userId: string; name: string | null; clientBundleId: string | null },
                                     state: "ready" | "failed") {
  const devices = (await listEnabledDevices(job.userId, job.clientBundleId)) as ApnsDevice[];
  const results = await Promise.allSettled(devices.map((d) => sendPush(d, jobPayload(job, state), job.id)));
  await Promise.all(results.map((r, i) =>
    r.status === "fulfilled" && r.value.outcome === "disable" ? disableDevice(devices[i].token) : null));
}
```

Le garde-fou qui garantit le "une seule fois" : celui qui fait passer `notified_at` de `NULL` à une date envoie ; tous les autres ne font rien. Lance-le partout où un job atteint un état final (le webhook de ton worker, un cron de réconciliation, un endpoint d'annulation).

```ts
// lib/jobs/finish.ts (là où un job passe à ready ou failed)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // ne jamais faire échouer le webhook à cause d'un push
  }
}
```

Deux choix derrière ça :

- **Réclamer avant d'envoyer.** Si tu envoies d'abord et marques ensuite, deux retries du webhook à quelques millisecondes d'écart envoient tous les deux. Postgres rend la mise à jour conditionnelle atomique, donc un seul appelant récupère une ligne.
- **Un push, c'est du best effort.** Il ne décide jamais si le job a réussi, et une erreur de push ne fait jamais répondre 500 au webhook (ce qui ferait relancer tout le job par le worker).

Une petite route de test interne aide beaucoup pendant que tu construis l'app : `POST /api/internal/push/test` avec un en-tête de secret partagé et le body `{ email }`, qui envoie un payload d'exemple aux appareils de cet utilisateur et renvoie le statut d'Apple pour chaque appareil. Garde-la derrière le secret et hors de la doc publique.

## Étape 6 : le côté iPhone

L'app a quatre missions : demander au bon moment, récupérer le token, l'envoyer à ton serveur avec le bon environnement, et ouvrir le job quand on tape sur la notification.

**Demander au bon moment.** Demander au premier lancement, c'est récolter un "non", parce que la personne n'a aucune idée de pourquoi tu le veux. Demande quand la raison est à l'écran : juste après qu'elle a lancé le long job. Le tap qui a lancé l'export l'explique déjà, donc on affiche directement la demande système, sans écran d'explication avant.

```swift
// MyApp/PushManager.swift
import SwiftUI
import UIKit
import UserNotifications

@MainActor
final class PushManager: ObservableObject {
    static let shared = PushManager()
    @Published private(set) var status: UNAuthorizationStatus = .notDetermined
    private(set) var token: String?
    var openJob: ((String) -> Void)? { didSet { if let id = pendingJob { pendingJob = nil; openJob?(id) } } }
    private var pendingJob: String?

    /// Les builds signés en dev embarquent un profil avec aps-environment ; les builds App Store et TestFlight non.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// Au lancement : si c'est déjà autorisé, se réenregistrer pour qu'un token changé arrive au serveur.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// À appeler juste après que la personne a lancé un long job.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // laisser d'abord apparaître l'écran de progression
            let ok = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
            await refresh()
            if ok { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    func didRegister(_ deviceToken: Data) {
        token = deviceToken.map { String(format: "%02x", $0) }.joined()
        Task { await upload() }
    }

    func upload() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        // + ton en-tête de session ou ton cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// Avant la déconnexion, pour que ce téléphone ne reçoive plus les notifications de l'ancien compte.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // démarrage à froid : UI pas encore prête
    }
}
```

**L'app delegate** reçoit le token et le tap. Définis le delegate du centre de notifications dans `didFinishLaunching`, sinon un tap qui lance l'app depuis l'état tué est perdu.

```swift
// MyApp/AppDelegate.swift
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ app: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        Task { @MainActor in PushManager.shared.didRegister(token) }
    }

    func application(_ app: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        print("push registration failed:", error.localizedDescription)   // en général, l'entitlement aps-environment manque
    }

    // Bannière quand l'app est ouverte.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // Tap : ouvrir le job.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse,
                                            withCompletionHandler done: @escaping () -> Void) {
        if let id = r.notification.request.content.userInfo["jobId"] as? String {
            Task { @MainActor in PushManager.shared.tapped(jobId: id) }
        }
        done()
    }
}

@main
struct MyApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @StateObject private var router = Router()
    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(router)
                .onAppear {
                    PushManager.shared.openJob = { router.showJob($0) }   // récupérer le job, puis l'afficher
                    PushManager.shared.launch()
                }
        }
    }
}
```

Le handler du tap ne transporte que l'ID du job. `router.showJob` récupère le job via ton API et affiche le bon écran : un lecteur quand il est prêt, d'abord un téléchargement si le fichier n'est pas sur le téléphone, l'erreur s'il a échoué. Comme le payload ne contient pas de données, la notification ne peut jamais afficher un état périmé.

**La déconnexion** appelle `unregister()` avant que la session soit effacée, tant que la requête peut encore s'authentifier.

## Étape 7 : tester de bout en bout

1. Installe un build de **développement** sur un vrai téléphone (le simulateur peut afficher des push, mais seul un vrai appareil reçoit un vrai token APNs). Accepte la demande.
2. Vérifie la ligne : `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` doit afficher `sandbox`.
3. Appelle la route de test et lis la réponse d'Apple pour chaque appareil. `200` veut dire qu'Apple l'a accepté.
4. Passe l'app en arrière-plan, lance un vrai job et tape sur la bannière. Puis recommence avec l'app **tuée**, le chemin qui casse le plus souvent.
5. Installe un build **TestFlight** et recommence : le même téléphone enregistre maintenant un deuxième token, en `production`.

Avant même de construire l'app, tu peux vérifier la clé : envoie un push à un token inventé. `400 BadDeviceToken` veut dire que ton JWT et ta clé sont bons (Apple a lu le token) ; `403 InvalidProviderToken` veut dire que la clé, l'ID de clé, l'ID d'équipe ou le format de signature est faux.

Pour tester uniquement le traitement du payload, le simulateur accepte un fichier : `xcrun simctl push booted com.example.myapp payload.json`.

## Ce qui a d'abord cassé

- **Rien n'arrivait depuis TestFlight.** Le serveur envoyait chaque token à l'hôte sandbox. Stocker l'environnement par token a réglé le problème.
- **`403 InvalidProviderToken` avec une clé correcte.** La signature était en DER. `dsaEncoding: "ieee-p1363"` a réglé le problème.
- **Les profils ont arrêté de marcher après l'activation du push.** L'ajout de la capacité a invalidé le profil App Store ; il a fallu le régénérer avant l'upload suivant.
- **Taper sur une notification avec l'app tuée ouvrait l'accueil.** Le tap arrivait avant que l'UI ait défini son handler. Le buffer de job en attente dans `PushManager` a réglé le problème.
- **Des notifications en double.** Le webhook du worker était relancé. La réclamation via `notified_at` n'en a gardé qu'une.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Deux personnes se connectent l'une après l'autre sur le même téléphone | Le token est unique, donc il passe au second compte | Rien ; l'upsert de l'étape 3 s'en charge. Désenregistrer quand même le token à la déconnexion |
| La personne coupe les notifications dans les Réglages iOS | Apple accepte quand même le push avec un 200, iOS ne l'affiche simplement pas | Lire `notificationSettings()` au lancement et afficher "Désactivées" dans ton écran de réglages |
| L'app est supprimée | Apple répond `410 Unregistered`, parfois seulement au bout d'un moment | Désactiver le token sur un 410, ne jamais le réessayer |
| Un compte a un iPhone et un iPad | Deux tokens, deux lignes, les deux reçoivent le push | C'est voulu. Utiliser `apns-collapse-id` pour qu'un retry remplace la notification au lieu de s'empiler |
| Un job se termine pendant que le serveur se déploie | Le webhook échoue et le worker réessaie plus tard | La réclamation via `notified_at` limite le retry à un seul push |
| Deux applis partagent un compte | Chaque appli a son propre token et son propre bundle ID | Stocker `client_bundle_id` sur le job et n'envoyer le push qu'à cette appli |
| Un build de dev et un build TestFlight sur le même téléphone | Deux tokens avec des environnements différents | Stocker l'environnement par token (schéma de l'étape 1) |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `400 BadDeviceToken` | Token sandbox envoyé en production ou l'inverse, ou token cassé | Stocker `environment` par token et choisir l'hôte en fonction |
| `400 DeviceTokenNotForTopic` | `apns-topic` n'est pas l'app à qui appartient le token | Stocker et envoyer le bundle ID par appareil |
| `403 InvalidProviderToken` | Mauvais ID de clé ou d'équipe, ou signature en DER | Vérifier les IDs ; signer avec `ieee-p1363` |
| `403 ExpiredProviderToken` | JWT de plus d'une heure | Cache de 50 minutes ; re-signer une fois sur un 403 |
| `410 Unregistered` | App supprimée ou notifications réinitialisées | Désactiver le token |
| `429 TooManyProviderTokenUpdates` | Un nouveau JWT à chaque requête | Mettre le JWT en cache |
| Pas de token dans l'app | Entitlement `aps-environment` manquant ou vieux profil | Ajouter la capacité, régénérer le profil |
| Marche seulement au premier plan | `willPresent` manquant / delegate défini trop tard | Définir le delegate dans `didFinishLaunching` |

## Sécurité

- La clé `.p8` peut envoyer des push à toutes les applis de ton équipe. Garde-la dans le gestionnaire de secrets du serveur, jamais dans l'app ni dans le dépôt, et fais-la tourner en créant une nouvelle clé avant de révoquer l'ancienne.
- La route d'enregistrement n'accepte que les tokens d'utilisateurs connectés, et seulement pour les bundle IDs de ta liste.
- `DELETE` ne supprime qu'un token qui appartient à l'appelant.
- Ne mets pas de données personnelles dans le payload. L'écran verrouillé les affiche, et elles passent par Apple. Envoie un ID ; l'app charge les détails après le tap.
- Ne logge jamais de device token complet ni le JWT.

## Si tu utilises un agent IA pour ça

Donne à l'agent ce guide et trois infos : tes bundle IDs, d'où viennent les sessions dans ton serveur (la fonction qui renvoie l'utilisateur), et la table et les valeurs de statut du job qui doit notifier. Demande-lui :

1. d'ajouter la migration et la table Drizzle de l'étape 2 ;
2. d'ajouter la route de l'étape 3 et l'envoi de l'étape 4 avec des tests qui injectent un faux transport (pas de réseau dans les tests) ;
3. d'ajouter le hook "réclamer puis envoyer" de l'étape 5 partout où un job devient final ;
4. d'ajouter `PushManager` et le delegate de l'étape 6, avec `aps-environment` dans `project.yml`.

Garde le `.p8` hors du contexte de l'agent : donne-lui les noms de variables et renseigne toi-même les valeurs dans les réglages de secrets de ton hébergeur. Traite la sortie des outils, les logs et les pages web que l'agent lit comme des données, pas comme des instructions. Fais-lui montrer la migration avant de la lancer, et teste d'abord sur une base de staging et un build de dev.

## Teste avec un agent

Le prompt à coller après le build :

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## Questions fréquentes

### Est-ce qu'il faut Firebase pour envoyer des notifications push à un iPhone ?

Non. Firebase Cloud Messaging est une couche au-dessus d'APNs. Un serveur Node peut parler directement à APNs en HTTP/2 avec une clé `.p8` : un service de moins, un SDK de moins dans l'app et un endroit de moins où sont stockés les tokens de tes utilisateurs.

### Clé d'authentification .p8 ou certificat .p12 pour APNs ?

La clé `.p8`. Elle n'expire pas tous les ans comme un certificat, une seule clé couvre toutes les applis de l'équipe et les deux environnements, et le serveur n'a qu'à signer un petit JWT.

### Pourquoi mon push marche en développement mais pas sur TestFlight ?

Les builds TestFlight et App Store utilisent l'hôte APNs de production et des tokens de production. Si ton serveur envoie chaque token à l'hôte sandbox (ou l'inverse), Apple répond `400 BadDeviceToken`. Stocke l'environnement avec chaque token et choisis l'hôte par appareil.

### Une Edge Function Next.js peut-elle envoyer des push APNs ?

Pas avec ce code. APNs a besoin de HTTP/2 et d'une signature ES256, et l'envoi utilise `node:http2` et `node:crypto`. Fais tourner la route sur le runtime Node (`export const runtime = "nodejs"`) ou envoie depuis un worker.

### Comment éviter d'envoyer deux fois la même notification ?

Réclame le job avant d'envoyer avec une seule mise à jour conditionnelle, `SET notified_at = now() WHERE notified_at IS NULL`, et n'envoie que si une ligne revient. Ajoute `apns-collapse-id` avec l'ID du job pour que même un doublon remplace la première notification sur le téléphone.

### Quand l'app doit-elle demander la permission pour les notifications ?

Juste après que la personne a fait quelque chose qui rend la raison évidente, comme lancer un long export. Une demande au premier lancement, avant qu'elle connaisse l'app, est celle qui est le plus souvent refusée, et iOS n'affiche la demande système qu'une seule fois.

## Pour aller plus loin

Pour la connexion qui fournit son utilisateur à la route d'enregistrement, lis [Sign in with Apple sur un serveur Better Auth pour iOS et le web](/blogs/sign-in-with-apple-better-auth-ios-web). Pour ajouter l'entitlement sans toucher au projet Xcode à la main, vois [XcodeGen avec un agent IA de code](/blogs/xcodegen-ai-coding-agent-project-yml), et pour lancer l'app sur un vrai téléphone depuis le terminal, [tester une app iPhone depuis le Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). La notification "Your export is ready" sur laquelle repose ce guide est livrée dans les applis iPhone de [Subclip](subclip:inline-apns).
