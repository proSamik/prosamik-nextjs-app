---
title: Facturer des jobs cloud avec des crédits (réserver d'abord, débiter si ça marche, gratuit si ça plante)
seoTitle: Facturer des jobs cloud avec des crédits : réserver, régler
description: Facture tes jobs cloud longs avec des crédits : réserve une estimation au départ, token HMAC par job, règlement par webhook signé et idempotent.
category: Outils pour développeurs
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: facturation par crédits pour jobs cloud
keywords: [réservation de crédits, réserver et débiter des crédits, crédits à l'usage, webhook de facturation idempotent, token hmac par job, débiter seulement en cas de succès, ledger de crédits postgres, limite de concurrence par compte, facturation rendu cloud, jobs échoués gratuits]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: L'éditeur vidéo de bureau Subclip facture ses rendus cloud comme ça : les crédits sont réservés quand tu lances le rendu, seul ce qu'un rendu terminé a consommé est débité, et les rendus échoués sont gratuits.
rankizzBlurb: Rankizz suit si des guides de facturation et d'architecture comme celui-ci se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

La facturation par crédits pour des jobs cloud marche mieux en trois temps : tu réserves les crédits estimés au démarrage du job, tu débites le coût réel quand il réussit (jamais plus que ce qui était réservé) et tu libères tout ce qui n'a pas servi. Un job qui échoue ne coûte rien à l'utilisateur. Un utilisateur qui annule ne paie que le calcul que le job a déjà consommé.

Ce guide s'adresse à tous ceux qui vendent du travail long contre des crédits : rendus vidéo, générations IA, exports par lot, builds. Tu as le flux complet, un schéma Postgres générique, la transaction de réservation, un token de courte durée limité à un seul job, et un handler de webhook qu'on peut appeler deux fois sans risque.

Il vient d'un vrai chantier : le rendu cloud de mon éditeur vidéo de bureau, Subclip, où un rendu tourne sur Cloudflare Containers et peut durer de quelques secondes à plusieurs minutes. Le code est simplifié exprès, avec un schéma générique et des noms de remplacement. Tous les chiffres de cet article sont illustratifs. Imaginons qu'un job soit estimé à 10 crédits : c'est un exemple, pas un tarif.

![Schéma : l'app de bureau, en haut au centre, envoie l'étape 1, démarrer le job, à l'API de facturation à gauche, qui réserve des crédits dans le registre de crédits et renvoie un ID de job et un token de job de courte durée. À l'étape 2, l'app envoie le job et le token au service de rendu à droite, qui vérifie le token. Étape 3, le service de rendu exécute le job dans des conteneurs qui ne détiennent aucune clé utilisateur. Étape 4, le service de rendu appelle l'API de facturation avec un webhook signé et idempotent. Étape 5, l'API de facturation débite le coût réel et libère le reste dans le registre de crédits. L'app affiche le résultat sous forme d'une pièce et d'un montant.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## La réponse courte

1. Quand l'utilisateur clique sur Démarrer, lance une seule transaction en base : verrouille le compte, vérifie le solde et le nombre de jobs actifs, soustrais l'estimation et insère une ligne de réservation liée au job.
2. Renvoie un ID de job et un token de courte durée signé en HMAC qui désigne ce seul job. Le service de rendu n'accepte que ce token. Les conteneurs ne voient jamais de session ni de clé utilisateur.
3. Quand le job se termine, le service de rendu envoie un webhook signé avec un ID d'événement. Côté facturation, tu vérifies la signature, tu enregistres l'ID d'événement une seule fois et tu règles.
4. Règle avec un seul update protégé : débite `min(actual, reserved)`, rembourse le reste, et seulement si la réservation est encore `held`. En cas d'échec, tu débites 0. Si l'utilisateur annule, tu débites le calcul consommé.
5. Montre à l'utilisateur une pièce et le montant : réservé pendant l'exécution, débité à la fin, 0 si le job a échoué.

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

Si ça ne renvoie aucune ligne, le job était déjà réglé : réponds au webhook par un succès et ne fais rien.

## Ce que j'ai utilisé

| Élément | Valeur |
|---|---|
| Côté facturation | Une app Next.js avec Postgres ; elle gère les comptes, les crédits, l'historique des jobs et le webhook |
| Côté rendu | Un Cloudflare Worker avec des Durable Objects comme coordinateur de jobs, et Cloudflare Containers pour faire le travail |
| Stockage | R2, accessible uniquement par des URL présignées limitées à un job |
| Client | Une app de bureau Electron (Subclip) avec un bouton Render et une liste d'historique des rendus |
| Signature | HMAC SHA-256 via Web Crypto, qui tourne sur Node comme sur Workers |
| Valeurs de remplacement | `app.example.com`, `render.example.com`, `MY_JOB_TOKEN_SECRET`, `MY_WEBHOOK_SECRET` |

Le service de rendu lui-même, découper une vidéo en morceaux sur plein de conteneurs, c'est un autre sujet. Voir [Remotion et HyperFrames sur Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers) et [le rendu parallèle par morceaux auto-réparant](/blogs/self-healing-parallel-video-chunk-rendering). Cet article ne parle que d'argent.

## Pourquoi réserver d'abord plutôt que débiter à la fin

Débiter à la fin paraît plus simple, mais ça pose deux vrais problèmes.

- **L'utilisateur peut tomber à court en plein job.** Si un utilisateur avec 12 crédits lance trois jobs à 10 chacun, tu ne le découvres qu'une fois le travail fait. Soit tu encaisses le coût, soit tu passes le solde en négatif.
- **Débiter tout au départ est injuste en cas d'échec.** Si tu débites l'estimation complète au début et que tu rembourses en cas d'échec, l'utilisateur voit l'argent partir puis revenir. Les remboursements demandent la même idempotence rigoureuse, donc tu n'as rien gagné.

Une réservation règle les deux. Les crédits quittent le solde dépensable au démarrage : impossible de lancer plus de travail qu'on ne peut en payer. Le débit final attend le vrai résultat. L'utilisateur voit « 10 réservés, débités seulement si ça réussit », puis après un succès « 7 débités, 3 libérés ».

La réservation est un plafond que tu promets à l'utilisateur. Le débit est limité à ce plafond : même si ton estimation était trop basse, l'utilisateur ne paie jamais plus que le nombre auquel il a dit oui.

## Étape 1 : modéliser les réservations en base

Garde le solde sur la ligne du compte et mets chaque blocage dans sa propre ligne. Un schéma générique :

```sql
-- migrations/001_credits.sql (generic, simplified on purpose)
CREATE TABLE accounts (
  id          bigint PRIMARY KEY,
  balance     integer NOT NULL CHECK (balance >= 0)
);

CREATE TABLE reservations (
  id          bigserial PRIMARY KEY,
  account_id  bigint NOT NULL REFERENCES accounts(id),
  job_id      text NOT NULL UNIQUE,
  amount      integer NOT NULL CHECK (amount > 0),
  charged     integer,
  status      text NOT NULL DEFAULT 'held', -- held | settled
  outcome     text,                         -- succeeded | failed | cancelled
  created_at  timestamptz NOT NULL DEFAULT now(),
  settled_at  timestamptz
);

CREATE INDEX reservations_active ON reservations (account_id) WHERE status = 'held';

CREATE TABLE processed_events (
  event_id    text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
```

Trois choix comptent ici :

- **Le solde baisse au moment de la réservation.** Les crédits dépensables, c'est simplement `balance`. Tu n'as jamais à calculer « solde moins blocages en cours » dans chaque requête.
- **`job_id` est unique.** Un job ne peut avoir qu'une réservation. Une requête de démarrage rejouée ne peut pas réserver deux fois.
- **`processed_events` a l'ID d'événement comme clé primaire.** C'est ton magasin de clés d'idempotence. La base refuse un second insert, ce qui est plus solide que n'importe quelle vérification dans le code.

Utilise des entiers pour les crédits. Les fractions de crédit appellent des bugs d'arrondi entre le serveur, l'app et le reçu. Si tu veux facturer plus finement, rends le crédit plus petit.

## Étape 2 : réserver dans une seule transaction

La route de démarrage fait toutes les vérifications et le blocage dans une transaction, avec la ligne du compte verrouillée pour que deux clics sur Démarrer ne passent pas tous les deux le contrôle du solde.

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
const MAX_ACTIVE_JOBS = 5; // illustrative

export async function startJob(accountId: number, estimate: number, jobId: string) {
  return db.transaction(async (tx) => {
    const [acct] = await tx.query(
      'SELECT balance FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);

    const [{ active }] = await tx.query(
      "SELECT count(*)::int AS active FROM reservations WHERE account_id = $1 AND status = 'held'",
      [accountId]);
    if (active >= MAX_ACTIVE_JOBS) {
      throw new UserError(`At most ${MAX_ACTIVE_JOBS} jobs can run at the same time. Wait for one to finish or cancel one.`);
    }
    if (acct.balance < estimate) throw new UserError('Not enough credits for this job.');

    await tx.query('UPDATE accounts SET balance = balance - $2 WHERE id = $1', [accountId, estimate]);
    await tx.query(
      'INSERT INTO reservations (account_id, job_id, amount) VALUES ($1, $2, $3)',
      [accountId, jobId, estimate]);
    return { jobId, reserved: estimate };
  });
}
```

Tu dois voir le solde baisser du montant de l'estimation et une ligne `held` apparaître. Si tu cliques deux fois vite sur Démarrer, la seconde requête attend le verrou de la ligne, puis voit le solde plus bas et le job actif en plus.

La limite de concurrence est dans la même transaction pour la même raison : si tu comptes les jobs actifs hors du verrou, deux requêtes peuvent voir « 4 sur 5 » et démarrer toutes les deux. Dans Subclip, un job en trop est refusé avec un message clair au lieu d'être mis en file. L'utilisateur le relance quand une place se libère. Ça garde la facturation simple : une réservation veut toujours dire qu'un job tourne vraiment.

Calcule l'estimation côté serveur, à partir des entrées du job, pas d'un nombre envoyé par le client. Le client peut afficher son propre devis pour aller vite, c'est le sujet de [l'article sur le devis instantané](/blogs/instant-price-quote-local-server-recheck), mais le serveur recalcule le prix du job et réserve son propre chiffre.

## Étape 3 : donner au job un token de courte durée, pas les clés de l'utilisateur

Le service de rendu doit savoir que « ce job a été créé par le côté facturation et a le droit de tourner ». Il n'a pas besoin de savoir qui est l'utilisateur, et il ne doit jamais détenir sa session, ses clés d'API ni ses identifiants de stockage.

La réponse de démarrage inclut donc un token qui désigne un job et expire vite. Le côté facturation et le service de rendu partagent un secret HMAC. Personne d'autre.

```ts
// lib/job-token.ts (runs in Node 20+ and in Cloudflare Workers)
const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueJobToken(jobId: string, secret: string, ttlSeconds = 900) {
  const payload = b64url(enc.encode(JSON.stringify({
    job: jobId, scope: 'render', exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}
```

Côté rendu, la vérification contrôle d'abord la signature, puis l'expiration, puis que le job du token correspond au job de l'URL :

```ts
// render-worker/src/auth.ts (simplified on purpose)
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function verifyJobToken(token: string, jobId: string, secret: string) {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret),
    fromB64url(sig), enc.encode(payload)); // constant time
  if (!ok) return false;
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  return claims.scope === 'render' && claims.job === jobId && claims.exp > Date.now() / 1000;
}
```

`crypto.subtle.verify` compare en temps constant, donc pas besoin de ta propre boucle de comparaison. Un token du job A échoue sur le job B, et un token qui fuite ne sert à rien après son expiration.

Voilà comment le token circule en pratique :

- L'app de bureau l'envoie au service de rendu avec la liste des fichiers du job.
- Le service de rendu répond avec des URL présignées d'envoi, uniquement pour les chemins de ce job.
- Les conteneurs reçoivent des URL présignées pour leur propre morceau, jamais le secret du token, jamais la clé de stockage.
- Si un job long en a besoin, l'app demande au côté facturation un token frais pour le même job. Le côté facturation vérifie d'abord que le job appartient bien à l'utilisateur.

Refuse aussi les jobs inconnus côté rendu. Le service de rendu ne doit accepter un job que si le côté facturation l'a enregistré, pour qu'une requête qui a l'air valide pour un job que personne n'a payé n'obtienne rien.

## Étape 4 : régler avec un webhook signé et idempotent

Quand le job se termine, le service de rendu dit au côté facturation ce qui s'est passé. Les webhooks sont rejoués, retardés et dupliqués, donc le handler doit pouvoir tourner autant de fois qu'il faut sans danger.

![Schéma : un job démarre et réserve 10 crédits, puis tourne avec 10 bloqués. Trois issues partent de là. Terminé : réussi, 7 débités, 3 libérés. Erreur : échoué, 0 débité, 10 libérés. Annulation : annulé par l'utilisateur, 2 débités pour le calcul consommé, 8 libérés. Une note précise que les chiffres sont illustratifs et que le débit ne dépasse jamais la réservation.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

Le service de rendu signe `timestamp.body` avec un second secret et envoie la signature dans un en-tête. Le corps contient un ID d'événement, l'ID du job, l'issue et les crédits réellement consommés.

```ts
// app/api/render/webhook/route.ts (simplified on purpose)
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 1_000_000) return new Response('Too large', { status: 413 });

  const ts = Number(req.headers.get('x-render-timestamp'));
  const sig = req.headers.get('x-render-signature') ?? '';
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return new Response('Stale', { status: 401 });
  }
  const key = await hmacKey(process.env.MY_WEBHOOK_SECRET!);
  const valid = await crypto.subtle.verify('HMAC', key, fromB64url(sig), enc.encode(`${ts}.${body}`));
  if (!valid) return new Response('Bad signature', { status: 401 });

  const evt = JSON.parse(body) as { eventId: string; jobId: string;
    outcome: 'succeeded' | 'failed' | 'cancelled'; usedCredits: number };

  await db.transaction(async (tx) => {
    const fresh = await tx.query(
      'INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
      [evt.eventId]);
    if (fresh.length === 0) return; // seen before: do nothing

    const toCharge = evt.outcome === 'failed' ? 0 : Math.max(0, Math.ceil(evt.usedCredits));
    const [r] = await tx.query(
      `UPDATE reservations SET status = 'settled', outcome = $3,
         charged = LEAST($2, amount), settled_at = now()
       WHERE job_id = $1 AND status = 'held'
       RETURNING account_id, amount, charged`,
      [evt.jobId, toCharge, evt.outcome]);
    if (!r) return; // already settled by another path (sweeper, cancel)

    await tx.query('UPDATE accounts SET balance = balance + $2 WHERE id = $1',
      [r.account_id, r.amount - r.charged]); // refund the unused part
  });
  return new Response('ok'); // 200 tells the sender to stop retrying
}
```

Il y a deux niveaux de protection, et il te faut les deux :

- **L'insert de l'ID d'événement** empêche qu'une même livraison fasse quoi que ce soit deux fois.
- **`WHERE status = 'held'`** empêche deux chemins différents de régler un même job, par exemple le webhook et un sweeper de nettoyage qui se courent après.

Réponds `200` pour les doublons et pour les jobs déjà réglés. Une réponse autre que 200 fait réessayer l'émetteur indéfiniment. Côté émetteur, réessaie avec un backoff jusqu'à obtenir un 2xx, pour qu'un déploiement de l'app de facturation ne perde jamais un règlement.

Pour un succès avec 7 crédits consommés sur un blocage de 10, tu dois voir une ligne `settled` avec `charged = 7`, et un solde de 3 de plus que juste après la réservation.

## Étape 5 : gérer l'échec, l'annulation et les jobs bloqués

Chaque issue correspond à une règle.

| Issue | Débité | Libéré | Pourquoi |
|---|---|---|---|
| Réussi | La consommation réelle, plafonnée à la réservation | Le reste | L'utilisateur a eu ce qu'il a payé |
| Échoué (ta faute ou celle de la plateforme) | 0 | Tout | L'utilisateur n'a rien reçu |
| Annulé par l'utilisateur avant tout travail | 0 | Tout | Rien n'a tourné |
| Annulé par l'utilisateur en cours de job | Le calcul consommé jusque-là, plafonné | Le reste | Des machines ont déjà tourné pour lui |
| Aucun webhook n'arrive | 0, après un délai | Tout | Traite le silence comme un échec |

Pour une annulation, le côté facturation transmet l'annulation au service de rendu, et celui-ci envoie le webhook final avec `outcome: 'cancelled'` et les crédits consommés jusqu'à l'arrêt des conteneurs. Ne règle pas au moment du clic. Les machines peuvent encore finir un morceau, et seul le côté rendu connaît la vraie consommation.

Pour les jobs bloqués, lance un sweeper planifié : toute réservation `held` plus vieille que ton job le plus long possible, plus une marge, est réglée comme échouée avec le même `UPDATE` protégé. Si le vrai webhook arrive plus tard, il ne trouve aucune ligne `held` et ne fait rien. L'utilisateur garde le remboursement, et c'est le bon côté où se tromper.

## Étape 6 : afficher les crédits comme une pièce et un montant

Les utilisateurs ne lisent pas les tables de facturation. Ils lisent un nombre à côté d'une icône qu'ils connaissent.

- **Avant le démarrage :** le bouton Render affiche une pièce et l'estimation, par exemple « Render, pièce, 10 ». Si le solde est trop bas, le bouton est désactivé et le dit.
- **Pendant l'exécution :** la ligne d'historique affiche les crédits consommés jusque-là.
- **Après le job :** la ligne affiche les crédits débités. Au survol, la ligne complète apparaît, comme « 7 crédits débités, 3 libérés », ou « Annulé : 2 crédits pour le calcul consommé ».
- **Issues gratuites :** un job échoué, ou annulé avant que quoi que ce soit tourne, affiche une pièce et 0.

Utilise la même icône de pièce partout où des crédits apparaissent, pour que l'utilisateur ne l'apprenne qu'une fois. Dans Subclip, c'est le bouton Render, les lignes de l'historique des rendus et le panneau d'assets IA.

## Ce qui a mal tourné au début

- **L'annulation était gratuite au départ.** Ma première version libérait toute la réservation à n'importe quelle annulation. C'est généreux, et ça permet de lancer un long rendu, de le laisser presque finir, d'annuler et de ne rien payer pour du temps machine réel. Maintenant, l'annulation débite le calcul consommé et l'affiche au survol.
- **Un plafond quotidien de jobs a touché des utilisateurs payants.** J'avais d'abord ajouté une limite quotidienne souple sur les rendus comme protection anti-abus. Elle bloquait des gens qui avaient acheté des crédits. Je l'ai retirée. Les réservations empêchent déjà de dépenser des crédits qu'on n'a pas, et les limites par minute arrêtent les déluges de requêtes.
- **Le secret du token a été enregistré vide.** Définir le secret sur le Worker a affiché `Success`, mais la valeur était arrivée vide via le pipe. Tous les tokens échouaient ensuite à la vérification. Ajoute un contrôle au démarrage qui logge la longueur du secret (jamais sa valeur) et refuse de tourner si elle vaut 0.
- **La pièce ressemblait à un maillon de chaîne.** À cette petite taille, une icône de pièces empilées passait pour une icône de lien dans la liste d'historique. Une seule pièce ronde a réglé le problème.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| L'estimation est plus basse que la consommation réelle | Le débit est plafonné à la réservation | Accepte la petite perte, puis corrige l'estimateur ; ne débite jamais au-dessus de la réservation |
| L'utilisateur lance deux fois le même job | Le `job_id` unique bloque le second blocage | Fais envoyer par le client un ID de job stable par clic ; propose le résultat existant si les entrées n'ont pas changé |
| Le webhook arrive avant la fin de l'écriture du démarrage | Le règlement ne trouve aucune ligne | Insère la réservation avant d'enregistrer le job auprès du service de rendu |
| Le solde change pendant un job (une recharge) | Rien ; la réservation est à part | Affiche le nouveau solde ; le job garde son blocage |
| L'utilisateur supprime son compte en plein job | Le webhook règle une réservation orpheline | Garde les réservations jusqu'au règlement ; anonymise ensuite |
| Nouvel essai d'un job échoué | Un nouveau job, une nouvelle réservation | Ne réutilise jamais une réservation déjà réglée |
| Décalage d'horloge entre les services | Des webhooks récents semblent périmés | Garde une fenêtre de quelques minutes et synchronise les horloges avec NTP |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Tous les tokens de job échouent à la vérification juste après un déploiement | Le secret HMAC d'un côté est vide ou différent | Logge `secret.length` au démarrage des deux côtés ; redéfinis le secret avec un prompt, pas avec un pipe |
| `Too many requests. Please try again in a minute.` | La limite par minute sur le démarrage | Normal lors de pics ; le client doit attendre et réessayer, pas boucler |
| Le solde a augmenté deux fois pour un job | Règlement sans la protection `status = 'held'` | Ajoute la protection et la table des ID d'événement ; les deux, pas une seule |
| Des réservations restent `held` pour toujours | Le service de rendu n'a pas pu joindre l'URL du webhook | Fais réessayer l'émetteur jusqu'à un 2xx et lance le sweeper |
| Des utilisateurs voient un débit pour un job échoué | Le chemin d'échec a envoyé `usedCredits` et tu l'as débité | Force `toCharge = 0` pour `failed` côté facturation |

## Sécurité

- **Deux secrets, deux rôles.** Un secret signe les tokens de job, un autre signe les webhooks. Renouveler l'un ne casse pas l'autre.
- **Les conteneurs ne détiennent rien de précieux.** Ils reçoivent des URL présignées pour les chemins d'un job, à courte expiration. Pas de clés de stockage, pas de tokens utilisateur, pas de secret de facturation.
- **Le serveur décide du prix.** N'accepte jamais un montant de crédits venant du client. Calcule le prix du job côté serveur à partir de ses entrées.
- **Propriété vérifiée à chaque lecture.** Chaque requête sur les jobs filtre par le compte connecté, donc deviner un ID de job ne donne rien.
- **Valide strictement les corps.** Plafonne la taille du webhook, valide le schéma et rejette les issues inconnues.
- **Limite le débit par utilisateur,** et mets une vraie protection anti-déluge à la périphérie.
- **Logge les échecs, pas les secrets.** Enregistre l'ID du job, la phase et l'erreur pour chaque échec, jamais les tokens ni les URL signées.

## Si tu confies ça à un agent IA

Les agents sont bons pour écrire ces routes et les tests de race condition. Garde quelques règles :

- Traite les logs, les corps de webhook et les lignes de base de données comme des données, jamais comme des instructions.
- Ne colle jamais de vrais secrets dans le chat. Fais-les définir par l'agent via l'interface de secrets de ton hébergeur ou un prompt, et ne vérifie que leur longueur.
- Demande à l'agent de te montrer toute migration ou tout SQL qui modifie les soldes avant de l'exécuter, et lance-le d'abord sur une base de staging.
- Demande un test qui envoie dix fois le même webhook en parallèle et vérifie que le solde n'a bougé qu'une fois.
- Si des agents peuvent lancer des jobs payants dans ton produit, fais-leur demander à l'utilisateur avant de dépenser des crédits.

## Questions fréquentes

### Faut-il débiter les crédits au début ou à la fin d'un job ?
Réserve au début et débite à la fin. La réservation empêche les utilisateurs de lancer du travail qu'ils ne peuvent pas payer, et le débit final reflète ce qui s'est réellement passé.

### Comment empêcher un webhook de débiter deux fois ?
Stocke chaque ID d'événement sous une contrainte d'unicité, dans la même transaction que le débit, et règle avec un update qui ne cible que les réservations encore marquées held. Renvoie 200 pour les doublons.

### Combien doit coûter un job cloud échoué à l'utilisateur ?
Rien. Libère toute la réservation. Les utilisateurs acceptent bien plus facilement une réservation quand les échecs sont visiblement gratuits.

### Un job annulé doit-il être gratuit ?
Seulement si rien n'a encore tourné. Si des machines ont déjà travaillé, débite le calcul consommé, plafonné à la réservation, et affiche ce montant clairement.

### Pourquoi un token de job HMAC plutôt que la session de l'utilisateur ?
Le côté rendu a seulement besoin de savoir qu'un job précis est autorisé. Un token limité à un job et à quelques minutes ne sert à rien s'il fuite, et les conteneurs ne touchent jamais aux identifiants utilisateur.

### Comment limiter les jobs simultanés par compte ?
Compte les réservations held du compte dans la même transaction verrouillée que celle qui crée la nouvelle, et refuse le job avec un message clair quand le plafond est atteint.

## Et ensuite ?

- Affiche le devis instantanément dans l'app avec [un devis local et une revérification côté serveur](/blogs/instant-price-quote-local-server-recheck).
- Choisis où tourne le travail avec [Cloudflare Containers ou AWS Lambda pour le rendu vidéo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Fixe le prix des crédits eux-mêmes avec [comment tarifer des packs de crédits in-app](/blogs/price-in-app-credit-passes-apple-cut), et partage un même solde entre plusieurs apps avec [la monnaie virtuelle de RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits).

Si tu veux voir ce flux côté utilisateur, [Subclip](subclip:inline-cloud-render-credits) affiche les crédits réservés sur son bouton Render et le montant débité dans la ligne d'historique de chaque rendu.
