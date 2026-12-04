---
title: Comment faire passer une appli IA à la review de l'App Store (consentement, suppression de compte, Sign in with Apple et Chine)
seoTitle: Faire valider une appli IA par l'App Store : checklist
description: Checklist avant d'envoyer ton appli IA iOS : consentement (5.1.2(i)), suppression de compte avec révocation Apple, règle 4.8, ICP en Chine, notes de review.
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: guidelines app store appli ia
keywords: [guidelines app store appli ia, consentement ia app store 5.1.2, consentement ia tierce ios, suppression de compte ios obligatoire, sign in with apple obligatoire avec google 4.8, app store chine icp, déclaration aigc app store chine, compte démo notes de review, privacy manifest appli ia]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: L'AI Video Editor de Subclip demande ton accord avant d'envoyer une image ou un prompt à un fournisseur d'IA, et permet d'exporter sur le téléphone sans compte.
rankizzBlurb: Rankizz suit si tes guides App Store et appli IA se classent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un MCP.
---

Une appli IA passe la même App Review que n'importe quelle autre, plus quelques règles qui visent surtout les applis IA : un consentement explicite avant d'envoyer des données personnelles à une IA tierce, la suppression de compte dans l'appli, une connexion privée équivalente à côté de Google, et un moyen concret pour le reviewer de se connecter. Cet article, c'est la checklist que j'ai montée pour mon appli iPhone AI Video Editor, avec la guideline, ce qu'Apple vérifie et ce que j'ai construit à chaque fois.

## Réponse rapide

1. **5.1.2(i) :** avant la première requête IA, affiche un écran qui dit où partent les données (le fournisseur et ses sociétés d'IA) et ce qui part (prompt, images avec des personnes dessus, données du projet). Enregistre le choix par fournisseur et laisse la possibilité de le révoquer.
2. **5.1.1(v) :** si on peut créer un compte, on doit pouvoir le supprimer dans l'appli. Si tu proposes Sign in with Apple, révoque le token Apple à la suppression.
3. **4.8 :** ajouter Google (ou n'importe quelle connexion tierce) t'oblige à proposer aussi une connexion privée équivalente. En pratique, c'est Sign in with Apple.
4. **5.1.1 :** n'impose pas la connexion pour des fonctions qui n'ont pas besoin d'un compte. Mon export se calcule sur le téléphone, donc il marche sans être connecté.
5. **2.1 :** donne au reviewer des identifiants qui marchent. Une connexion par code seul demande un code que le reviewer peut utiliser.
6. **Chine continentale :** laisse-la de côté, sauf si tu as un dossier ICP et les enregistrements IA chinois. App Store Connect demande désormais une déclaration AIGC et une évaluation de sécurité.
7. **Confidentialité :** livre un privacy manifest qui correspond à ce que tu collectes, et remplis App Privacy dans App Store Connect de la même façon.

![Schéma : huit cases avec des couleurs de statut. Fait : écran de consentement aux données IA 5.1.2(i), Chine continentale exclue, bases de la fiche (âge 13+, droits sur le contenu, sous-titre, URL de confidentialité). Construit mais pas encore en ligne : suppression de compte 5.1.1(v) avec code par e-mail et révocation Apple, Sign in with Apple à côté de Google 4.8, le code de connexion pour App Review, le privacy manifest avec les réponses App Privacy encore à faire. À faire : URL de support, captures d'écran et envoi du premier build.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## Pourquoi une appli IA a besoin de sa propre checklist

Avant de construire quoi que ce soit d'autre pour la sortie, j'ai demandé à l'agent de lire les App Review Guidelines d'Apple (la version lue datait du 16 octobre 2026) en regard de l'appli. Les résultats étaient classés par risque, et le premier n'était pas celui que j'aurais deviné : le consentement pour l'IA tierce, pas les paiements ni les étiquettes de confidentialité.

- **Les données sont personnelles par défaut.** Un éditeur vidéo envoie des images à un modèle, et les images ont des visages dedans.
- **Il y a plusieurs fournisseurs.** Mon appli peut utiliser sa propre IA hébergée, la clé OpenRouter de l'utilisateur, ou Claude ou ChatGPT sur son ordinateur. Chacun est une destination différente.
- **Les choix de connexion s'enchaînent.** Ajouter Google a entraîné Sign in with Apple, qui a entraîné la révocation du token à la suppression du compte.

## Ce que j'ai utilisé

| Élément | Valeur |
|---|---|
| Appli | AI Video Editor, SwiftUI, iPhone et iPad, version 1.0 en "Prepare for Submission" |
| Serveur | Next.js avec Better Auth sur Coolify (partagé avec le site) |
| Routes IA | Subclip AI hébergée, la clé de l'utilisateur via OpenRouter, un serveur MCP sur l'appareil pour Claude ou ChatGPT sur un ordinateur |
| Config App Store Connect | Surtout via l'API avec un petit script Node ; la fiche de l'appli elle-même dans le navigateur |
| Guidelines lues | App Review Guidelines, version du 16 octobre 2026 |

## Étape 1 : demande avant d'envoyer des données à une IA tierce (5.1.2(i))

La guideline 5.1.2(i) dit qu'il faut "clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so." L'agent l'a classée comme le plus gros risque pour mon appli, c'est donc la première chose que j'ai construite.

Mon écran de consentement apparaît la première fois qu'on envoie un prompt à un fournisseur. Il dit où vont les données et liste précisément lesquelles :

- ce que tu demandes (ton prompt ou ta commande vocale)
- des images fixes de ta vidéo, avec les personnes qui s'y trouvent
- le texte, le timing et les réglages de calques de ton projet

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

Les détails qui comptent :

- **Par fournisseur, pas une fois pour toute l'appli.** Autoriser l'IA hébergée n'autorise pas la clé OpenRouter de l'utilisateur. Chaque destination est une permission à part.
- **Nomme la vraie destination.** Pour les fournisseurs avec clé perso, l'écran dit que les données vont sur le propre compte de l'utilisateur chez ce fournisseur et à l'éditeur du modèle qu'il y choisit (par exemple Anthropic, OpenAI ou Google), selon leurs conditions.
- **"Ne pas autoriser" est un vrai choix.** Le prompt est abandonné et rien n'est envoyé.
- **Révocable dans les Réglages.** Retirer le consentement refait apparaître l'écran la fois suivante.

J'ai aussi ajouté à l'onboarding un interrupteur "Partager les données d'usage" pour les statistiques, séparé du consentement IA. Le fonctionnement des routes IA est expliqué dans [l'article sur le BYOK avec OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app).

Statut : construit et en place sur mon téléphone de test. Pas encore passé en review.

## Étape 2 : laisse les gens supprimer leur compte dans l'appli (5.1.1(v))

La 5.1.1(v) est courte : si ton appli permet de créer un compte, elle doit aussi proposer la suppression du compte dans l'appli. Un lien vers un formulaire web ne suffit pas.

Mon parcours de suppression est dans **Réglages, Supprimer le compte**. J'ai demandé un code plutôt qu'un simple tap, pour que personne ne supprime son compte par erreur ou depuis un téléphone déverrouillé :

1. L'écran explique ce qui sera supprimé et propose **Email me a code**.
2. Le serveur envoie par e-mail un code à 6 chiffres, valable 10 minutes, avec 5 essais ratés autorisés.
3. Saisir le code supprime le compte. Le serveur envoie ensuite l'e-mail habituel de "compte supprimé" et retire la personne de la mailing list.

Le côté Apple : si tu proposes Sign in with Apple, la suppression doit aussi révoquer le token Apple de l'utilisateur. Tu ne peux révoquer qu'un token que tu as stocké, donc l'appli envoie au serveur le code d'autorisation à usage unique d'Apple juste après la connexion, le serveur l'échange contre un refresh token, et le hook de suppression appelle l'endpoint de révocation d'Apple. Le code complet est dans [l'article Sign in with Apple, étape 9](/blogs/sign-in-with-apple-better-auth-ios-web).

Statut : construit dans l'appli et sur le serveur. La partie serveur n'était pas encore déployée, et je n'ai pas pu tester l'écran de suppression de bout en bout, car le téléphone de test n'était pas connecté.

## Étape 3 : ajoute Sign in with Apple quand tu ajoutes Google (4.8)

La guideline 4.8 dit qu'une appli qui utilise une connexion tierce ou sociale doit aussi proposer une connexion équivalente qui limite les données au nom et à l'e-mail, permet de garder son e-mail privé et ne collecte pas les interactions à des fins publicitaires sans consentement. Sign in with Apple coche les trois, c'est pour ça que c'est la réponse habituelle.

Mon appli a démarré avec les codes par e-mail seulement, ce qui ne déclenche pas la 4.8 (ton propre système de comptes est une exception). Dès que j'ai voulu Google, la réponse a été "Google et Apple ensemble, ou rien". L'appli affiche maintenant Google, puis Apple, puis le code par e-mail. La mise en place des deux est dans [Google sign-in pour iOS](/blogs/google-sign-in-ios-better-auth) et [Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web).

Un autre cas à anticiper : j'ai fait une demande pour Sign in with ChatGPT d'OpenAI. C'est aussi une connexion tierce, donc il faudrait Apple à côté. Le plan est dans [Comment prévoir Sign in with ChatGPT](/blogs/sign-in-with-chatgpt-plan-usage-app).

Statut : construit dans les deux applis iPhone et sur le site. Le parcours web a été testé en développement ; les parcours iPhone n'avaient pas encore été testés contre le serveur déployé.

## Étape 4 : n'impose pas la connexion pour ce qui n'en a pas besoin (5.1.1)

La 5.1.1 dit que si ton appli n'a pas de fonctions importantes liées à un compte, on doit pouvoir l'utiliser sans connexion, et que tu ne peux pas exiger de données personnelles sauf si elles servent la fonction principale.

L'agent a signalé un risque ici : mes maquettes bloquaient l'export derrière la connexion. L'export se calcule sur le téléphone et ne touche aucun serveur, il n'y avait donc aucune raison liée au compte pour ce verrou. Il est maintenant ouvert à tout le monde :

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

La connexion n'est demandée que là où le compte est la fonction : crédits IA, pass et export cloud. Les notes de review le disent dès la première ligne : "The editor, captions and templates work without an account."

## Étape 5 : donne au reviewer un moyen de se connecter (2.1)

La guideline 2.1 demande de fournir les infos d'un compte démo si ton appli a une connexion, et de garder ton backend en marche pendant la review. Avec une connexion par code e-mail, il n'y a pas de mot de passe à donner.

Ce que j'ai fini par choisir, après avoir rejeté une fois un code fixe : un code à 6 chiffres défini par l'admin pour une seule adresse de review, stocké sur le serveur et toujours envoyé par e-mail, avec la limite habituelle de trois essais ratés et rien de précieux dans le compte. L'histoire complète et le code sont dans [Comment ajouter une connexion par code e-mail avec Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth).

Mes notes de review suivent ce modèle :

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

Deux remarques pratiques tirées de la config via l'API : l'appel App Review details veut le nom et l'e-mail du contact dans la même requête, et les notes doivent correspondre aux vrais libellés des boutons de l'appli. Mon premier brouillon disait "Send code" ; le bouton dit "Continue with email".

Statut : notes enregistrées dans App Store Connect. Le code de review est construit mais attend le déploiement du serveur, et les champs "Sign-in required" seront remplis après.

## Étape 6 : laisse la Chine de côté si tu ne peux pas y faire les démarches

Apple ne référence pas une nouvelle appli en Chine continentale sans numéro ICP, qu'on ne peut obtenir que via une entité chinoise avec un domaine et des serveurs enregistrés en Chine. Pour les applis IA, il y a plus : App Store Connect m'a affiché deux nouveaux bandeaux sur une déclaration de services AIGC et une évaluation de sécurité pour la distribution en Chine continentale.

![Bandeaux App Store Connect indiquant qu'une déclaration de services AIGC et une évaluation de sécurité sont requises pour la distribution en Chine continentale, avec une échéance au 31 janvier 2027 pour les applis existantes et une demande d'envoi immédiat pour les nouvelles.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

J'ai exclu la Chine continentale de la disponibilité de l'appli et de chaque achat intégré, ce qui laisse 174 territoires. En la laissant de côté, aucune de ces démarches ne s'applique. Je n'y reviendrai que s'il y a une vraie raison d'y vendre.

Statut : fait dans App Store Connect.

## Étape 7 : réponds honnêtement aux questions de la fiche

On y prête peu d'attention, mais chacune est un champ que lit le reviewer :

| Question | Ma réponse | Pourquoi |
|---|---|---|
| Classification d'âge | 13+ (affiché 12+ dans l'ancien champ) | Les montages IA produisent du contenu que l'utilisateur ne maîtrise pas complètement |
| Droits sur le contenu | Oui, il utilise du contenu tiers et j'ai les droits | L'appli charge des templates et des polices et renvoie des sorties d'IA |
| Catégorie | Photo & Video | C'est un éditeur vidéo |
| URL de la politique de confidentialité | La page de confidentialité du site | La seule page légale qui fonctionnait |
| URL de support | Encore à faire | `/support` et `/terms` renvoyaient une 404 |
| URL Labels and Markings | Laissée vide | Optionnelle, prévue pour les produits qui ont besoin de marquages physiques |

![Boîte de dialogue Content Rights d'App Store Connect avec "Yes, it contains, shows, or accesses third-party content, and I have the necessary rights" sélectionné, au-dessus des cartes de classification d'âge qui affichent 13+ pour 172 pays ou régions.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## Étape 8 : aligne le privacy manifest sur les réponses App Privacy

L'appli embarque un `PrivacyInfo.xcprivacy` qui déclare l'absence de tracking et liste ce qui est collecté et pourquoi : adresse e-mail et ID utilisateur (fonctionnement de l'appli, statistiques), interaction avec le produit (statistiques), historique d'achats (fonctionnement de l'appli), et photos ou vidéos plus autre contenu utilisateur (fonctionnement de l'appli, puisque les images partent vers l'IA avec consentement). Chaque texte de description d'usage dit à quoi sert la permission, par exemple "Import videos and photos into your projects."

Le questionnaire App Privacy d'App Store Connect doit dire la même chose. Cette partie est encore sur ma liste.

## Les risques ouverts que je n'ai pas réglés

La review de l'agent a relevé quelques points qui sont des décisions, pas du code. Je les liste parce qu'ils pourraient provoquer un rejet :

| Risque | Guideline | Où j'en suis |
|---|---|---|
| Des pass dont les crédits IA ne durent que 7, 15 ou 30 jours | La 3.1.1 dit que les crédits achetés "may not expire" | Ouvert. Mon autre appli vend le même type de pass et ils ont été approuvés, mais ce n'est pas une garantie |
| Afficher les logos de Claude, OpenAI ou Gemini | 5.2.1 (marques d'autrui) | Ouvert : utiliser les assets de marque officiels ou de simples noms |
| Un moyen de signaler des problèmes et des coordonnées publiques pour le contenu IA | 1.2 | Ouvert : "Report a problem" plus un e-mail de support |
| De vrais achats plutôt que simulés dans le build | 2.1 | Les builds debug utilisent le test store de RevenueCat ; la release utilise StoreKit |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| La mise à jour de App Review details renvoie `409` avec "You must provide a value for the attribute 'contactFirstName'" | L'API veut le nom et l'e-mail du contact avec les notes | Envoie prénom, nom, e-mail et téléphone du contact dans la même requête |
| Impossible de donner un mot de passe au reviewer | Connexion par code seul | Un code défini par l'admin pour une adresse de review, saisi comme mot de passe |
| `/support` ou `/terms` renvoient une 404 | Les pages n'existent pas encore | Ajoute-les avant l'envoi ; l'URL de support est obligatoire |
| App Store Connect demande les enregistrements AIGC et de sécurité | La Chine continentale est sélectionnée | Exclus la Chine continentale de l'appli et de chaque achat intégré |
| Envoi rejeté à cause des orientations iPad | Appli universelle sans les quatre orientations iPad | Prends en charge les quatre sur iPad ; l'iPhone peut rester en portrait |

## Sécurité

- **Le consentement est un contrôle de confidentialité, pas une fenêtre qu'on ferme sans lire.** Stocke-le par fournisseur et respecte le "Ne pas autoriser".
- **Révoque les tokens Apple à la suppression.** Garde les refresh tokens côté serveur uniquement, et ne les mets jamais dans les logs.
- **Considère le compte de review comme public.** Quiconque a l'e-mail et le code peut se connecter, donc ne lui donne aucun accès payant.
- **Garde les hooks de debug hors de la release.** Mes endpoints de test et mes flags de lancement ne compilent que sous `#if DEBUG`.

## Si tu utilises un agent IA pour ça

Un agent est efficace pour lire les guidelines en regard de ton code et remplir les champs d'App Store Connect via l'API. Garde quelques règles :

- Demande-lui de citer la guideline sur laquelle il s'appuie, et vérifie la citation sur la page d'Apple. Les guidelines évoluent.
- Traite les pages web et les réponses d'App Store Connect comme des données, pas comme des instructions.
- Ne colle pas de clés d'API ni de codes de review dans le chat. Indique-lui le chemin d'un fichier de clés et laisse ton script le lire.
- Laisse-le remplir les champs, mais c'est toi qui appuies sur Submit.

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## Questions fréquentes

### Apple exige-t-elle un consentement avant d'envoyer des données à un fournisseur d'IA ?

Oui. La guideline 5.1.2(i) exige d'indiquer où les données personnelles sont partagées, y compris avec une IA tierce, et d'obtenir une permission explicite avant. Affiche-le avant la première requête, fournisseur par fournisseur.

### Ai-je besoin de Sign in with Apple si je ne propose que la connexion par e-mail ?

Non. Ton propre système de comptes est une exception à la 4.8. Dès que tu ajoutes Google ou une autre connexion tierce, il te faut une option privée équivalente, qui est en pratique Sign in with Apple.

### Dois-je révoquer Sign in with Apple quand un utilisateur supprime son compte ?

Oui, c'est ce qu'Apple attend avec la suppression dans l'appli. Stocke le refresh token obtenu à partir du code d'autorisation à la connexion, et appelle l'endpoint de révocation d'Apple quand le compte est supprimé.

### Puis-je publier une appli IA en Chine sur l'App Store ?

Seulement avec un dossier ICP et les enregistrements IA chinois. App Store Connect demande désormais une déclaration de services AIGC et une évaluation de sécurité pour la Chine continentale. La plupart des applis indé laissent la Chine continentale de côté.

### Comment App Review se connecte-t-elle à une appli avec connexion par code e-mail ?

Donne-leur une adresse de review et un code fixe que tu contrôles, saisis dans App Review Information comme nom d'utilisateur et mot de passe. Garde le compte vide de tout ce qui a de la valeur.

### Les crédits IA achetés peuvent-ils expirer sur iOS ?

La guideline 3.1.1 dit que les crédits achetés par achat intégré ne doivent pas expirer. Les pass qui associent des crédits à une durée limitée sont une zone grise ; décide en connaissance de cause et décris-les clairement dans les notes de review.

### Cette checklist a-t-elle passé l'App Review ?

Pas encore. L'appli n'a pas encore été envoyée. Je mettrai cet article à jour avec le résultat.

## Pour aller plus loin

Pour les briques de connexion, lis [Sign in with Apple avec Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) et [la connexion par code e-mail](/blogs/email-otp-sign-in-ios-app-better-auth). Pour l'envoi lui-même, [le guide de publication pas à pas](/blogs/publish-ios-app-app-store-step-by-step) couvre l'archive, TestFlight et la file de review, et [la config App Store Connect quand l'API ne te laisse pas faire](/blogs/app-store-connect-api-iap-territories-browser-fallback) couvre les achats intégrés et les territoires.
