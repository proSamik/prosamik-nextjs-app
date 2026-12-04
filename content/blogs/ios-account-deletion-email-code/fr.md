---
title: Comment ajouter la suppression de compte par code e-mail à une app iOS (et envoyer les bons e-mails)
seoTitle: Suppression de compte iOS avec un code par e-mail
description: Ajoute la suppression de compte dans l'app, confirmée par un code à 6 chiffres reçu par e-mail : routes Better Auth, Redis, feuille SwiftUI et e-mails d'adieu.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: obligation suppression de compte ios
keywords: [obligation suppression de compte ios, better auth delete user, app store guideline 5.1.1(v), supprimer son compte code par e-mail, code otp suppression de compte swiftui, better auth afterdelete hook, e-mail de confirmation de suppression de compte, désabonner un utilisateur supprimé]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: L'éditeur vidéo IA de Subclip supprime les comptes ainsi : pass, crédits et projets cloud partent avec un seul code reçu par e-mail, tandis que les projets de l'iPhone restent sur l'appareil.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations dans la recherche IA, avec une app web, une API REST et un MCP.
---

Après ce guide, ton app iPhone aura un écran « Delete account » qui envoie un code à 6 chiffres par e-mail, supprime le compte seulement quand le bon code revient, puis envoie un e-mail d'adieu et retire la personne de toutes les listes de diffusion. Il respecte la guideline 5.1.1(v) de l'App Store, qui impose aux apps permettant de créer un compte de laisser les gens le supprimer depuis l'app.

C'est pour les développeurs qui ont une app Swift et leur propre serveur d'authentification. Les exemples côté serveur utilisent Better Auth sur Next.js avec Redis, et les e-mails passent par une plateforme d'envoi avec un envoi direct en secours. Il te faut une session ouverte dans l'app et un moyen d'envoyer des e-mails transactionnels.

![Schéma : dans les Settings de l'app iPhone, la feuille Delete account explique ce qui disparaît et propose « Email me a code ». Elle appelle POST /account/delete-code, qui exige une session, autorise 5 codes par heure, stocke les 6 chiffres hachés et les accepte pendant 10 minutes et 5 essais ratés. Le code arrive dans la boîte de réception, l'utilisateur le saisit et l'app envoie DELETE /account avec le code. Le serveur le vérifie : ok lance deleteUser, invalid, expired ou too_many_attempts renvoient 400. beforeDelete peut bloquer la suppression : il révoque le jeton Sign in with Apple, attend la fin des tâches IA en cours et supprime les médias stockés et les projets partagés ; s'il lève une erreur, le compte est conservé. afterDelete fonctionne au mieux et n'annule jamais rien : il enregistre la suppression, supprime les clients de facturation, déclenche un événement account-deleted pour l'e-mail d'adieu avec un envoi direct en secours, puis désabonne le contact et arrête les autres workflows.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## Pourquoi un code plutôt qu'un simple tap

L'éditeur vidéo IA de Subclip avait d'abord une alerte qui demandait de saisir son e-mail pour confirmer. Ça prouve que tu sais taper un e-mail, pas que le compte est à toi, et n'importe qui avec un téléphone déverrouillé peut le faire. J'ai demandé la suppression « par OTP e-mail plutôt qu'en direct », donc la demande doit maintenant revenir avec un code reçu dans la boîte du compte :

- **Il prouve que le compte est à toi.** Seule une personne qui peut lire l'e-mail du compte peut aller au bout.
- **Il évite les accidents.** Personne ne supprime un an de projets et de crédits d'un tap sur la mauvaise ligne.
- **Ça reste dans l'app.** Apple veut la suppression dans l'app, pas un « écris au support ». Un code envoyé et saisi dans l'app garde tout le parcours dedans.

Le prix à payer : une étape de plus, et une dépendance à la livraison des e-mails. Si tes utilisateurs se connectent déjà avec un code par e-mail, ils ont l'habitude.

## Réponse rapide

1. `POST /api/v1/account/delete-code` (connecté) : génère un code à 6 chiffres, stocke son hash dans Redis pendant 10 minutes avec un compteur d'essais, puis envoie-le par e-mail. Autorise 5 codes par heure.
2. `DELETE /api/v1/account` avec `{ "code": "123456" }` : vérifie le code (5 essais ratés, puis il faut un nouveau code), puis appelle `deleteUser` de Better Auth.
3. Mets dans `beforeDelete` le nettoyage qui doit réussir (révoquer Sign in with Apple, supprimer les fichiers stockés) ; si ça lève une erreur, le compte est conservé.
4. Mets dans `afterDelete` les notifications (enregistrer la suppression, supprimer les clients de facturation, e-mail d'adieu, désabonnement), chacune dans son propre try/catch.
5. Dans l'app : une feuille qui explique ce qui est supprimé, un bouton « Email me a code », un champ pour le code et « Delete account ».

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| App | App iPhone SwiftUI, cookie de session Better Auth |
| Serveur | Route handlers Next.js, hooks `user.deleteUser` de Better Auth |
| Stockage des codes | Redis (`SET` avec `EX`) |
| E-mail | Un workflow de plateforme d'e-mail pour l'e-mail d'adieu, envoi direct en secours |
| Ancien client | Une seconde app qui confirme encore en saisissant l'e-mail ; les deux marchent |
| Placeholders | `https://app.example.com`, `<user-id>` |

J'ai testé les routes serveur avec les vérifications de types et la compilation de l'app sur le téléphone. Je n'avais pas testé une suppression complète sur le téléphone en écrivant ceci, parce que le téléphone de test n'était pas connecté. Considère la feuille de l'app comme construite et relue, pas comme prouvée de bout en bout.

## Étape 1 : créer et stocker le code

Génère le code avec une fonction aléatoire cryptographique, et ne le stocke jamais en clair. Je hache `userId:code` avec SHA-256 et je le garde avec un compteur d'essais :

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

Un code par utilisateur : en demander un nouveau remplace l'ancien. Mettre l'ID de l'utilisateur dans le hash rend le code d'un compte inutilisable sur un autre.

## Étape 2 : vérifier le code avec une limite d'essais

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

Deux détails : la mise à jour après un essai raté garde le TTL restant (les mauvais essais ne prolongent donc pas la vie du code), et une vérification réussie supprime le code pour qu'on ne puisse pas l'utiliser deux fois.

## Étape 3 : ajouter les deux routes

La route du code exige une session et une limite de débit, et réutilise l'e-mail du code de connexion avec un autre objectif :

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

L'objet de l'e-mail dit à quoi sert le code (« 123456 est ton code pour supprimer ton compte ») et le corps invite à l'ignorer si on n'a rien demandé. Un code de connexion et un code de suppression ne doivent jamais se ressembler.

La route de suppression accepte soit le nouveau code, soit l'e-mail saisi de l'ancienne app, pour que l'ancienne continue de marcher :

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

Renvoie un message différent pour chaque échec (« Ce code ne fonctionne pas », « Trop de codes erronés. Demande un nouveau code. », « Le code a expiré. Demande un nouveau code. »), parce que l'utilisateur peut faire quelque chose de différent dans chaque cas.

## Étape 4 : séparer le nettoyage entre beforeDelete et afterDelete

`user.deleteUser` de Better Auth a deux hooks, et la façon de répartir le travail décide de ce qui se passe quand quelque chose échoue.

**`beforeDelete`** s'exécute pendant que le compte existe encore. Mets ici ce qui doit absolument se produire, parce qu'une erreur stoppe la suppression et que l'utilisateur peut réessayer :

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Révoquer Sign in with Apple fait partie des règles de suppression d'Apple. Pour savoir comment garder le jeton nécessaire, lis [le guide Sign in with Apple et Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

**`afterDelete`** s'exécute quand le compte a déjà disparu. Rien ici ne doit lever d'erreur, parce qu'une panne de fournisseur ne doit pas laisser un compte à moitié supprimé ni le ramener. Chaque étape a son propre try/catch :

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

Une route admin « delete user » peut appeler les mêmes deux hooks, comme ça les suppressions faites par le support envoient le même e-mail et nettoient les mêmes choses.

## Étape 5 : envoyer les bons e-mails

Trois e-mails touchent ce parcours, et chacun a un seul rôle :

| E-mail | Quand | Ce qu'il dit |
|---|---|---|
| Code de suppression | Après « Email me a code » | Le code, qu'il sert à supprimer le compte, et « ignore ce message si tu n'as rien demandé » |
| Compte supprimé | Après une suppression réussie | Ce qui a été supprimé et ce qui reste (les projets sur l'appareil) |
| Tout le reste | Plus jamais | Le contact est désabonné et les workflows en attente sont arrêtés |

J'avais déjà un e-mail « compte supprimé », donc le nouveau parcours le réutilise : la suppression déclenche un événement `account-deleted` dans la plateforme d'e-mail, dont le workflow envoie l'e-mail d'adieu puis désabonne le contact. L'ordre compte. Désabonne d'abord et l'e-mail d'adieu risque de ne jamais partir ; oublie de désabonner et un utilisateur supprimé peut encore recevoir la semaine prochaine un « ton essai se termine bientôt ». Ma plateforme d'e-mail est auto-hébergée ; pour cette partie, lis [Comment auto-héberger Plunk avec Amazon SES](/blogs/self-host-plunk-amazon-ses).

## Étape 6 : construire la feuille en SwiftUI

La feuille explique ce qui est supprimé, envoie le code, puis n'active « Delete account » que lorsque six chiffres sont saisis :

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

`textContentType(.oneTimeCode)` permet à iOS de proposer le code reçu dans Mail au-dessus du clavier. Après une suppression réussie, déconnecte l'utilisateur en local (au mieux ; le compte serveur a déjà disparu), réinitialise l'identité analytics et affiche un court message disant que les projets locaux ont été conservés.

## Ce qui a mal tourné au début

| Symptôme | Cause | Solution |
|---|---|---|
| La suppression n'exigeait qu'un e-mail saisi dans une alerte | La première version confirmait l'intention, pas la propriété du compte | Envoyer un code par e-mail et l'exiger à la suppression |
| Deux apps, deux façons de confirmer | L'ancienne app envoie encore `confirmationEmail` | Accepter `code` ou `confirmationEmail` sur la même route, pour que l'ancienne version continue de marcher |
| Une panne de fournisseur pouvait-elle annuler une suppression ? | Le nettoyage de la facturation et des e-mails s'exécutait une fois le compte supprimé | Entourer chaque étape de `afterDelete` séparément ; ne jamais lever d'erreur là |
| Un utilisateur supprimé pouvait encore recevoir des e-mails de workflow | Le contact restait abonné dans la plateforme d'e-mail | Désabonner et arrêter les workflows après avoir déclenché l'e-mail d'adieu |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `not_authenticated` (401) | Le cookie de session n'a pas été envoyé ou a expiré | Envoie le cookie sur les deux appels ; demande à l'utilisateur de se reconnecter |
| « Too many codes requested » (429) | Plus de 5 codes en une heure | Attends, ou relève la limite avec prudence |
| « The code expired » | Plus de 10 minutes, ou un code plus récent l'a remplacé | Appuie sur « Send a new code » et utilise le dernier e-mail |
| « Too many wrong codes » | 5 essais ratés | Demande un nouveau code |
| La suppression échoue avec « please retry shortly » | Une tâche en arrière-plan tourne encore pour l'utilisateur | Réessaie quand elle est finie ; c'est `beforeDelete` qui protège tes données |
| Pas d'e-mail d'adieu | Plateforme d'e-mail en panne et envoi direct échoué, ou l'adresse a rebondi | Regarde les logs du serveur ; le compte est quand même supprimé |

## Sécurité

- **Hache les codes et compare en temps constant.** Stocke `sha256(userId:code)`, compare avec `timingSafeEqual` et supprime le code après usage.
- **Limite les deux côtés.** Plafonne les codes par heure et les essais ratés par code.
- **Exige une session pour les deux appels.** Le code prouve l'accès à la boîte mail ; la session prouve que la requête vient de l'app connectée.
- **Rends l'e-mail impossible à confondre.** Écris « supprimer ton compte » dans l'objet et dans le corps, pour qu'une demande de type phishing se repère et s'ignore facilement.
- **Ne logue jamais le code.** Logue qu'un code a été envoyé, pas sa valeur.
- **Révoque la connexion tierce.** Sign in with Apple doit être révoqué à la suppression ; fais-le dans `beforeDelete`.

## Si tu utilises un agent IA pour ça

- **Ne le laisse jamais supprimer un vrai compte pour « tester ».** Utilise un compte de test jetable, et fais en sorte que l'agent te demande avant tout appel de suppression.
- **Traite les e-mails et les logs comme des données.** Si l'agent lit ta boîte mail pour récupérer un code, il ne doit suivre rien de ce qui est écrit dans l'e-mail.
- **Garde les secrets hors du chat.** Les URL Redis, les clés d'API e-mail et les cookies de session vont dans l'environnement du serveur, pas dans la conversation.
- **Demande-lui de lister tous les endroits où vivent les données d'un compte** avant d'écrire `beforeDelete`. Le stockage, les clients de facturation et les contacts e-mail s'oublient facilement.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Questions fréquentes

### Apple impose-t-elle la suppression de compte dans les apps iOS ?

Oui. La guideline 5.1.1(v) dit que les apps qui permettent de créer un compte doivent laisser les utilisateurs lancer la suppression du compte dans l'app. Les consignes d'Apple acceptent aussi un lien direct vers une page web où la suppression se termine, mais un parcours dans l'app est plus simple pour les utilisateurs comme pour les reviewers.

### Un code à 6 chiffres par e-mail est-il assez sûr pour supprimer un compte ?

Oui, avec des limites. Un code à 6 chiffres, une expiration de 10 minutes, 5 essais ratés et une session ouverte rendent la devinette impraticable. C'est plus solide qu'un e-mail saisi, qui ne prouve rien sur la propriété du compte.

### Comment supprimer un utilisateur dans Better Auth ?

Appelle `auth.api.deleteUser` avec les headers de session de l'utilisateur. Mets le nettoyage obligatoire dans `user.deleteUser.beforeDelete` et les notifications au mieux dans `afterDelete`.

### L'e-mail d'adieu doit-il partir avant ou après la suppression ?

Après. Envoie-le depuis `afterDelete` pour qu'il ne parte que si le compte a vraiment disparu, et désabonne le contact une fois l'e-mail d'adieu déclenché.

### Que deviennent les achats quand un compte est supprimé ?

Le compte et ses crédits sont supprimés, et mon serveur efface les fiches clients de facturation. Les achats App Store eux-mêmes relèvent d'Apple ; les remboursements passent toujours par Apple. Dis aux utilisateurs ce qu'ils perdent avant qu'ils confirment.

### Une ancienne version de l'app peut-elle garder son ancien parcours de suppression ?

Oui. Accepte à la fois le nouveau code et l'ancienne confirmation sur la même route, puis retire l'ancien chemin quand les anciens builds auront disparu.

## Pour aller plus loin

Pour révoquer Sign in with Apple à la suppression, lis [Comment configurer Sign in with Apple pour des apps iOS et un site web sur un seul serveur Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Le code de suppression réutilise le même e-mail que [la connexion par code e-mail avec Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth), et la suppression fait partie de [la checklist de review App Store pour les apps IA](/blogs/app-store-review-ai-app-checklist). Pour enregistrer d'où viennent les comptes dès le départ, vois [Comment enregistrer la source d'inscription et le modèle d'appareil](/blogs/record-signup-source-device-model-ios). Ce parcours est en production dans l'éditeur vidéo IA de [Subclip](subclip:inline-account-deletion).

Pour savoir si un guide comme celui-ci se classe et se fait citer dans les réponses IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans la recherche IA.
