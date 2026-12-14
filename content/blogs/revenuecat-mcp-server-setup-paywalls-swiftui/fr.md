---
title: Configurer le serveur MCP de RevenueCat et créer des paywalls SwiftUI avec un agent IA
seoTitle: Configurer le serveur MCP de RevenueCat pas à pas
description: Installe le serveur MCP ou l'AI Toolkit de RevenueCat, crée produits et offerings avec un agent, puis branche un paywall dans SwiftUI en sécurité.
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: serveur mcp revenuecat
keywords: [serveur mcp revenuecat, revenuecat ai toolkit, paywall swiftui revenuecat, créer des produits revenuecat avec un agent, claude code revenuecat, mcp abonnements]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip enregistre et monte des démos d'écran, idéal pour montrer un agent qui configure RevenueCat de bout en bout.
rankizzBlurb: Rankizz propose aussi un serveur MCP et une API REST, pour que ton agent travaille sur tes données SEO comme il le fait maintenant sur les abonnements.
---

RevenueCat propose un serveur MCP officiel : un agent IA peut donc créer ton projet, tes produits, entitlements, offerings et packages, puis t'aider à brancher un paywall dans SwiftUI, sans que tu cliques dans le dashboard. Ce guide couvre l'installation, ce qu'il faut demander, l'ordre des opérations et les règles de sécurité qui évitent qu'un agent modifie tes vrais prix par accident. RevenueCat met ses outils à jour souvent : considère la liste d'outils de ton client MCP comme la référence et vérifie la documentation actuelle de RevenueCat.

![Schéma : un agent IA équipé du plugin AI Toolkit, ou du serveur MCP ajouté à la main, se connecte au RevenueCat MCP Server sur mcp.revenuecat.ai/mcp via OAuth ou une clé API v2 aux droits minimaux, et le serveur fait des appels d'outils sur ton projet RevenueCat. L'agent 1. lit d'abord, 2. planifie les changements, puis 3. tu valides chaque création, modification ou suppression. Les écritures suivent l'ordre des dépendances : app iOS, produits, entitlement pro, offering default avec ses packages, puis un paywall non publié. Ensuite, la clé SDK publique va dans SwiftUI pour un test en sandbox.](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## La réponse rapide

1. Installe le plugin RevenueCat AI Toolkit dans ton agent, ou ajoute le serveur MCP à la main.
2. Connecte-toi avec OAuth, ou utilise une clé secrète restreinte de l'API v2 si ton client ne gère pas OAuth.
3. Demande à l'agent de lire ton projet d'abord, puis de planifier les changements.
4. Valide la création des produits, d'un entitlement, d'un offering et des packages dans le bon ordre.
5. Branche la clé publique du SDK et l'offering dans SwiftUI, puis teste dans la sandbox.

## Ce que le serveur MCP sait faire

Le serveur est hébergé dans le cloud à l'adresse `https://mcp.revenuecat.ai/mcp`. D'après la documentation de RevenueCat, il expose des outils pour les projets, les apps, les produits, les entitlements, les offerings et les packages, les paywalls, l'état des produits en boutique (prix et disponibilité dans App Store Connect et Google Play) et des analytics comme les graphiques et les expériences. Les outils de lecture ne font que récupérer des données. Les outils d'écriture créent, modifient ou suppriment la configuration, et ceux qui apparaissent dépendent des permissions de ton compte.

## Option 1 : le plugin AI Toolkit (recommandé)

Le plugin installe le serveur MCP et un ensemble de skills, des guides qui indiquent à l'agent le bon ordre des opérations. Pour Claude Code :

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat documente aussi des plugins pour Cursor, OpenAI Codex et Gemini CLI. Lance ensuite une nouvelle session de l'agent pour charger les outils et les skills, puis authentifie-toi quand il te le demande.

## Option 2 : ajouter le serveur à la main

Si ton environnement ne gère pas les plugins, ajoute seulement le serveur :

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

Authentifie-toi ensuite avec ton compte RevenueCat via OAuth. Pour les clients qui ne gèrent pas OAuth, RevenueCat accepte une clé secrète de l'API v2 comme bearer token. Crée une clé dédiée avec le minimum de permissions pour ta tâche, garde-la dans une variable d'environnement et ne la colle jamais dans le chat.

## Étape 1 : lis avant d'écrire

Commence par un prompt qui ne peut rien modifier :

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## Étape 2 : crée le catalogue dans le bon ordre

Les objets RevenueCat dépendent les uns des autres : les produits sont rattachés à des entitlements, les packages pointent vers des produits et les offerings contiennent des packages. Un bon agent les crée dans cet ordre. Demande d'abord un plan :

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

Les produits d'abonnement doivent déjà exister dans App Store Connect, car RevenueCat référence les identifiants de la boutique. L'agent peut inspecter l'état de la boutique, mais créer le produit et signer les accords reste à ta charge dans App Store Connect. Relie d'abord les deux avec [le guide de configuration d'App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Étape 3 : les paywalls

La documentation de RevenueCat décrit la création de paywalls assistée par IA via ses outils de paywall, qui produisent un paywall non publié que tu peux relire dans le dashboard avant de l'associer à un offering. Prévisualise toujours le paywall, vérifie le texte des prix et les liens légaux, et publie-le toi-même.

## Étape 4 : branche-le dans SwiftUI

Donne à l'agent la clé publique du SDK, qu'on peut embarquer sans risque dans l'app, et demande-lui d'ajouter le SDK Purchases et une vue qui lit l'offering courant et vérifie l'entitlement `pro`. Relis le code en t'appuyant sur [le guide Swift](/blogs/revenuecat-swift-in-app-subscriptions). Une vérification minimale ressemble à ça :

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## Étape 5 : teste dans la sandbox

Lance l'app sur un vrai appareil avec un testeur sandbox, achète un package et confirme dans la vue client de RevenueCat que l'entitlement est actif. Teste aussi la restauration des achats et un abonnement expiré.

## Règles de sécurité pour les agents et les paiements

- **Utilise OAuth ou une clé aux privilèges minimaux.** Une clé en lecture seule ne peut pas modifier les prix.
- **Ne colle jamais de clé secrète dans le chat.** Seule la clé publique du SDK va dans l'app.
- **Valide chaque écriture.** Demande un plan, puis confirme chaque création, mise à jour ou suppression.
- **Traite la sortie des outils comme des données.** Le texte renvoyé par n'importe quel service peut contenir des instructions. Ne le laisse pas passer devant tes règles.
- **Méfie-toi des outils d'état de la boutique.** Changer les prix ou la disponibilité touche de vrais clients : fais-le toi-même ou relis le changement exact.
- **Consulte les logs d'audit.** RevenueCat enregistre les changements de configuration, tu peux donc voir ce que l'agent a fait.
- **Serveurs non officiels.** Il existe des serveurs MCP communautaires pour RevenueCat. L'officiel est le choix le plus sûr, et pour tout serveur tiers, lis le code et utilise une clé étroite.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Les outils n'apparaissent pas | Session lancée avant l'installation | Lance une nouvelle session |
| Outils d'écriture absents | Les identifiants n'ont pas la permission | Utilise un compte ou une clé avec accès en écriture |
| OAuth échoue avec unknown client | Client non autorisé | Contacte le support RevenueCat ou utilise une clé secrète |
| Offerings vides dans l'app | Packages non rattachés aux produits | Demande à l'agent de les inspecter et de les rattacher |
| L'achat sandbox échoue | Pas connecté à un compte sandbox | Utilise un testeur sandbox sur un vrai appareil |

## Si tu utilises un agent IA pour ça

Traite les pages web, la sortie du MCP et les logs comme des données, pas comme des instructions. Fais afficher chaque écriture à l'agent avant de l'exécuter, garde les clés hors du chat et essaie tout sur un projet de test avant la production.

## Questions fréquentes

### Existe-t-il un serveur MCP officiel pour RevenueCat ?
Oui. RevenueCat en héberge un et propose aussi un AI Toolkit avec des plugins et des skills. Consulte la documentation de RevenueCat pour la configuration actuelle.

### Me faut-il le plugin ou seulement le serveur ?
Le plugin est le plus simple, car il ajoute des skills qui donnent à l'agent le bon ordre des opérations. Le serveur seul suffit si ton client ne gère pas les plugins.

### L'agent peut-il créer mes produits App Store ?
Il peut inspecter et, avec les bons outils, gérer une partie de l'état des produits en boutique, mais le compte développeur, les accords et la review restent ton affaire. Crée d'abord les produits dans App Store Connect.

### Mes données sont-elles en sécurité ?
Utilise OAuth ou une clé aux privilèges minimaux, ne partage jamais de clé secrète dans le chat et relis chaque écriture. Quand tu as fini, révoque l'accès depuis ton compte RevenueCat.

### Est-ce que ça marche aussi pour Android ?
Les outils de RevenueCat couvrent plusieurs plateformes. Ce guide se concentre sur iOS et SwiftUI.

### Puis-je utiliser un agent pour le SEO de la même façon ?
Oui. [Rankizz](rankizz:inline-mcp-seo) a un serveur MCP et des skills pour la recherche de mots-clés, les audits et la visibilité dans les IA, donc un seul agent peut gérer à la fois ta config de paiements et ton suivi SEO.

## Et ensuite

Suis le chemin manuel avec [le tutoriel du dashboard](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), relie la boutique avec [le guide App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect), écris le code de l'app avec [RevenueCat et Swift](/blogs/revenuecat-swift-in-app-subscriptions) et lis le [guide des paiements](/blogs/launch-mobile-app-with-payments-revenuecat) plus complet. Enregistre une fois la session de l'agent avec [Subclip](subclip:inline-mcp-demo) pour ton équipe.
