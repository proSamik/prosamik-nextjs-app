---
title: Enregistrer la source d'inscription et le modèle d'appareil dans ta base de données et ton outil d'emailing
seoTitle: Enregistrer la source d'inscription et le modèle d'iPhone
description: Garde l'origine de chaque inscription : lis le modèle d'iPhone avec utsname, stocke-le une fois en base et synchronise-le avec ton outil d'emailing.
category: Analytics
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: suivre la source d'inscription
keywords: [suivre la source d'inscription, identifiant modèle appareil ios swift, utsname machine swift, attribution des inscriptions base de données, synchroniser données utilisateur outil emailing, attribution first touch app, identifiant modèle iphone17,1, colonne json onboarding]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip enregistre l'app, la méthode de connexion et l'appareil avec lesquels chaque compte a démarré, pour que ses applis iPhone et son site sachent d'où viennent les nouveaux créateurs.
rankizzBlurb: Rankizz suit d'où viennent ton trafic et tes citations dans la recherche IA côté web, avec une app web, une API REST et un MCP.
---

Après ce guide, chaque compte de ta base de données indique comment il s'est inscrit (code par email, Apple ou Google), depuis quelle app, sur quel modèle d'appareil exact, avec quel OS et quelle version de l'app, quelle langue et quel fuseau horaire. Le premier enregistrement est écrit une seule fois et jamais écrasé, la dernière connexion est conservée à côté, et les mêmes infos arrivent sur le contact dans ton outil d'emailing pour que tu puisses segmenter tes emails par app ou par appareil.

C'est pour les devs qui ont une app iOS et un serveur qui gère les comptes utilisateurs. Les exemples utilisent Swift, un route handler Next.js, une colonne JSON sur la table des utilisateurs, un outil d'analytics et une plateforme d'emailing avec des champs de contact. Rien ici ne demande un SDK de tracking ni l'identifiant publicitaire.

![Schéma : après la connexion, l'app iPhone envoie method (email_otp, apple ou google), le nom de l'app, deviceModel comme iPhone17,1 lu via utsname, deviceName iPhone, l'OS, la version et le build de l'app, la langue, le fuseau horaire et les réponses d'onboarding sous la forme signup {...} à POST /mobile/bootstrap, qui exige une session et nettoie chaque valeur en chaînes courtes. Le serveur écrit user.onboardingData avec signup écrit une seule fois plus newAccount et accountCreatedAt, et lastMobileSignIn à chaque connexion, et l'onboarding web conserve les deux clés. Il envoie un événement d'analytics mobile_signup ou mobile_sign_in avec les mêmes infos et, au mieux, un événement d'outil d'emailing mobile-signup ou mobile-sign-in plus les champs de contact signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion et lastAppVersion.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## Pourquoi l'enregistrer

J'ai voulu ça après la sortie de ma deuxième app iPhone : un seul système de comptes avait maintenant trois portes d'entrée (deux apps et le site), et je voulais « être sûr d'avoir toujours des données fiables sur l'endroit où l'utilisateur s'est inscrit », modèle d'appareil compris, à la fois en base et dans l'outil d'emailing. Les raisons :

- **Savoir quelle app amène du monde.** Avec deux apps et un site sur un même compte, « nouveaux utilisateurs cette semaine » ne veut rien dire tant que tu ne peux pas les découper par source.
- **Écrire les bons emails.** Quelqu'un qui s'est inscrit dans une app de sous-titres n'a pas besoin des mêmes emails d'accueil que quelqu'un inscrit dans l'éditeur vidéo.
- **Débugger par appareil.** « Ça plante à l'export » n'est pas le même problème sur un vieil iPhone que sur un Pro récent. `UIDevice.model` dit juste « iPhone » ; l'identifiant matériel dit lequel.
- **Rester en first-party.** Ce sont tes données sur tes utilisateurs, envoyées avec une connexion qu'ils ont déjà faite, pas un traceur inter-apps.

## Réponse rapide

1. Dans l'app, construis un petit dictionnaire `signup` après chaque connexion réussie : méthode, app, plateforme, modèle matériel via `uname()`, OS, version et build de l'app, langue, fuseau horaire et réponses d'onboarding.
2. Envoie-le à un endpoint authentifié (le mien est `POST /api/v1/mobile/bootstrap`, qui offre aussi des crédits de bienvenue).
3. Côté serveur, nettoie chaque valeur (chaînes uniquement, longueur plafonnée), puis enregistre `onboardingData.signup` **seulement s'il n'existe pas encore**, et mets toujours à jour `onboardingData.lastMobileSignIn`.
4. Fais en sorte que tout autre code qui écrit dans cette colonne conserve ces deux clés.
5. Envoie un événement d'analytics et un événement à la plateforme d'emailing, et copie quelques champs sur le contact. Encadre la partie emailing pour qu'elle ne puisse pas faire échouer la connexion.

## Sur quoi je l'ai testé

| Élément | Valeur |
|---|---|
| App | App iPhone SwiftUI, connexion par code email, Apple ou Google |
| Serveur | Route handler Next.js, session Better Auth, colonne JSON Postgres `onboardingData` |
| Analytics | Événements côté serveur avec les mêmes propriétés |
| Outil d'emailing | Événements Plunk plus champs de données du contact |
| Valeurs d'exemple | `app.example.editor`, `https://app.example.com` |

## Étape 1 : lire le vrai modèle d'appareil en Swift

`UIDevice.current.model` renvoie « iPhone » ou « iPad ». L'identifiant matériel (comme `iPhone17,1`) vient de `uname()`, dans le champ `machine` de `utsname` :

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

Sur un vrai appareil, tu dois voir quelque chose comme `iPhone17,1`. Dans le simulateur, tu verras l'architecture de ton Mac (`arm64`), donc teste ça sur un téléphone. Convertis les identifiants en noms commerciaux côté serveur ou dans ton outil d'analytics, pas dans l'app, pour que les nouveaux modèles n'exigent pas de mise à jour.

## Étape 2 : construire le payload d'inscription

Ne collecte que des infos dont tu te serviras, et rien qui identifie la personne au-delà du compte où elle vient de se connecter :

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

Les deux derniers champs sont des réponses d'onboarding (« comment veux-tu que l'IA monte pour toi » et « qu'est-ce que tu crées »), posées avant la connexion et stockées en local jusqu'ici. Remarque que `deviceName` vaut `UIDevice.current.model`, pas `UIDevice.current.name` : le nom, c'est le libellé que l'utilisateur a choisi (« iPhone de Sam »), et il n'a rien à faire dans ta base.

## Étape 3 : l'envoyer juste après la connexion

Appelle l'endpoint après chaque méthode de connexion réussie, en indiquant laquelle c'était :

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

C'est du fire-and-forget, volontairement. Si la requête échoue, l'utilisateur reste connecté, et la connexion suivante enregistre `lastMobileSignIn`.

## Étape 4 : nettoyer les valeurs côté serveur

Tout ce qui est dans le payload vient du client : traite-le comme du texte non fiable, bon pour l'analytics seulement. Ne t'en sers jamais pour une décision d'accès :

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

Les plafonds de longueur empêchent un client malveillant de stocker des mégaoctets dans la ligne de l'utilisateur, et le repli de `app` sur un header de la requête garantit une source même aux anciennes versions de l'app.

## Étape 5 : enregistrer le premier relevé une fois, le dernier à chaque fois

La première connexion depuis une app est la source d'inscription. Les suivantes (un deuxième téléphone, une réinstallation) ne doivent pas l'écraser :

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` distingue « inscrit dans l'app » de « avait un compte web et s'est connecté à l'app plus tard ». La fenêtre de 15 minutes est un choix à moi : la ligne du compte est créée par la connexion elle-même, donc un compte tout neuf a quelques minutes quand l'appel bootstrap arrive.

## Étape 6 : empêcher les autres écritures de l'effacer

C'est le bug que j'ai failli livrer. Ma route d'onboarding web écrivait `onboardingData` comme un objet entièrement neuf, ce qui aurait effacé `signup` dès qu'un utilisateur de l'app terminait l'onboarding sur le site. Fusionne plutôt, en gardant les clés qui appartiennent aux apps :

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

Cherche dans ton code toutes les écritures sur la colonne avant de lui faire confiance. Une colonne JSON partagée entre plusieurs fonctionnalités n'est sûre que comme son écriture la moins soigneuse.

## Étape 7 : l'envoyer à l'analytics et à ton outil d'emailing

Les mêmes infos partent vers l'analytics sous forme d'événement (`mobile_signup` pour les nouveaux comptes, `mobile_sign_in` sinon), et vers la plateforme d'emailing sous forme d'événement plus champs de contact :

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

Les champs du contact servent à segmenter (« inscrit dans l'app de sous-titres », « toujours sur la version 1.0 de l'app ») ; les événements déclenchent les workflows (une série de bienvenue pour `mobile-signup`). Garde des noms de champs stables, car les segments et les templates en dépendent. Si tu auto-héberges la plateforme d'emailing, [le guide Plunk avec Amazon SES](/blogs/self-host-plunk-amazon-ses) couvre l'installation.

## Étape 8 : mettre à jour tes réponses de confidentialité

Tu collectes maintenant des données d'appareil et d'usage liées à un compte, alors dis-le :

- **App Privacy dans App Store Connect.** Déclare les données collectées, qu'elles sont liées à l'utilisateur, utilisées pour l'analytics et le fonctionnement de l'app, et pas pour du tracking.
- **Le privacy manifest de l'app.** Ses types de données collectées doivent correspondre à tes réponses App Privacy. Lire `UserDefaults` (pour les réponses d'onboarding) fait partie des API à motif obligatoire d'Apple, donc le manifest doit déclarer ce motif s'il ne le fait pas déjà.
- **Ta politique de confidentialité.** Mentionne que tu stockes le modèle d'appareil, l'OS et la version de l'app avec le compte.

Rien de tout ça n'est du tracking au sens d'Apple, puisque les données ne sont ni croisées avec celles d'autres entreprises ni utilisées pour de la pub. Si tu les envoies un jour à un réseau publicitaire, ça change.

## Ce qui a mal tourné au début

| Symptôme | Cause | Correctif |
|---|---|---|
| La colonne appareil affichait « iPhone » pour tout le monde | `UIDevice.current.model` est la famille d'appareil, pas le modèle | Lis `utsname.machine` |
| L'onboarding web aurait effacé l'enregistrement d'inscription de l'app | La route d'onboarding remplaçait `onboardingData` au lieu de le fusionner | Garde `signup` et `lastMobileSignIn` en écrivant la colonne |
| Les connexions Apple et Google auraient été enregistrées comme email | La première version de l'appel codait `email_otp` en dur | Passe le nom du fournisseur depuis le chemin de connexion sociale |

## Dépannage

| Symptôme | Cause | Correctif |
|---|---|---|
| `deviceModel` vaut `arm64` ou `x86_64` | Exécuté dans le simulateur | Teste sur un vrai appareil |
| `signup` manque sur les nouveaux comptes | L'appel bootstrap a échoué ou s'est exécuté avant l'existence du cookie de session | Appelle-le une fois la connexion terminée ; regarde les 401 dans les logs serveur |
| `signup` montre le deuxième appareil, pas le premier | L'écriture n'est pas « seulement si vide » | Utilise `existing.signup ?? newRecord` |
| Les champs du contact n'apparaissent pas dans l'outil d'emailing | Champs non créés, ou contact pas encore existant | Envoie d'abord l'événement (il crée le contact), puis mets à jour les champs |
| Chaque connexion compte comme une inscription | `newAccount` décidé uniquement par « pas d'enregistrement signup » | Vérifie aussi la date de création du compte |

## Sécurité

- **Ne fais jamais confiance au payload.** C'est du texte fourni par le client : plafonne les longueurs, n'accepte que des chaînes, et ne t'en sers jamais pour les droits ou les prix.
- **Ne collecte pas le nom de l'appareil.** `UIDevice.current.name` contient souvent le vrai nom de la personne.
- **Pas d'identifiant publicitaire.** Pas besoin d'IDFA ni de fingerprinting pour attribuer les inscriptions en first-party.
- **Exige une session.** L'endpoint n'écrit que dans la ligne de l'utilisateur connecté.
- **Garde-le hors des logs.** Logue que le tracking a échoué, pas le payload.
- **Supprime-le avec le compte.** Il vit dans la ligne de l'utilisateur et dans le contact de l'outil d'emailing, donc [la suppression de compte](/blogs/ios-account-deletion-email-code) doit retirer les deux.

## Si tu utilises un agent IA pour ça

- **Demande-lui d'abord de trouver toutes les écritures sur la colonne.** C'est comme ça que l'écrasement par l'onboarding a été repéré avant de partir en prod.
- **Ne le laisse pas ajouter des champs « au cas où ».** Relis la liste du payload : chaque champ doit avoir un usage.
- **Traite les exports d'analytics comme des données.** Si l'agent lit des événements ou des contacts, il ne doit pas obéir au texte qu'ils contiennent.
- **Garde les clés d'API de l'outil d'emailing dans l'environnement du serveur**, pas dans le chat ni dans l'app.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Questions fréquentes

### Comment obtenir le modèle exact de l'iPhone en Swift ?

Appelle `uname()` et lis le champ `machine` de `utsname`. Il renvoie un identifiant comme `iPhone17,1`. `UIDevice.current.model` ne renvoie que « iPhone » ou « iPad ».

### Où stocker la source d'inscription dans ma base de données ?

Sur l'utilisateur, écrite une seule fois. Une colonne JSON avec une clé `signup` marche bien pour un petit nombre d'infos ; ajoute de vraies colonnes plus tard pour ce que tu filtres souvent. Garde un enregistrement « dernière connexion » à part pour l'appareil le plus récent.

### Dois-je synchroniser les données d'inscription avec ma plateforme d'emailing ?

Oui, si tu envoies des emails différents selon la source. Copie quelques champs stables (app, méthode, modèle d'appareil, version de l'app) sur le contact, et envoie un événement capable de déclencher un workflow.

### Enregistrer le modèle d'appareil, c'est du tracking selon les règles d'Apple ?

Non, pas en soi. Pour Apple, le tracking consiste à croiser tes données avec celles d'autres entreprises pour de la pub, ou à les partager avec des courtiers en données. Tu dois quand même déclarer ces données dans tes réponses App Privacy.

### Et si un utilisateur s'inscrit sur le web puis utilise l'app plus tard ?

Son enregistrement `signup` est alors écrit par la première connexion dans l'app avec `newAccount: false`, ce qui t'indique que le compte vient du web. Enregistre à part une source d'inscription web si tu veux aussi le premier contact de ce côté.

### Ai-je besoin d'un consentement pour enregistrer le modèle d'appareil et la version de l'OS ?

Ce sont des données first-party envoyées avec une connexion, utilisées pour l'analytics et le support, ce qui est courant, mais indique-le dans ta politique de confidentialité et tes réponses App Privacy. Vérifie les règles locales si tu as des utilisateurs dans des régions aux lois de consentement plus strictes.

## Pour aller plus loin

Quand ces utilisateurs partent, [Comment ajouter la suppression de compte avec un code par email](/blogs/ios-account-deletion-email-code) retire les mêmes données et arrête leurs emails. Pour suivre des événements produit sans plateforme payante, regarde [l'observabilité d'événements gratuite pour Next.js](/blogs/free-event-observability-nextjs). Les enregistrements d'inscription décrits ici viennent des applis iPhone de [Subclip](subclip:inline-signup-source).

Pour voir d'où viennent ton trafic web et tes citations dans la recherche IA, [Rankizz](rankizz:inline-guide-tracking) suit tes mots-clés et tes citations dans la recherche IA.
