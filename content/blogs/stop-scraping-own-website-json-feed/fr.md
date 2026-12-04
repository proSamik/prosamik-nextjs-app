---
title: Arrête de scraper ton propre site depuis ton app (passe tes données dans un flux JSON, avec un plan B)
seoTitle: Arrête de scraper ton propre site dans ton app iOS
description: Remplace le scraping HTML de ton app iOS par un flux JSON de ton API Next.js, publie l'app avec un plan B et mets la liste en cache pour l'usage hors ligne.
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: api vs scraping web app mobile
keywords: [api vs scraping web app mobile, arrêter de scraper son propre site, flux json pour app ios, cache puis réseau swift, route handler nextjs flux json, parser du html dans une app ios fragile, api rétrocompatible ios, cache json urlsession swift, découpler l'app du html du site]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: AI Video Editor de Subclip sur iPhone charge ses 281 templates de motion design depuis le flux de subclip.app décrit ici, avec affiches et aperçus dans une seule réponse JSON.
rankizzBlurb: Rankizz suit si tes guides pour développeurs se classent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Si ton app lit des données dans le HTML de ton propre site, elle cassera le jour où quelqu'un redesignera cette page. La solution est petite : ajoute les champs dont l'app a besoin à un endpoint JSON, fais-la lire ça en premier, et garde l'ancien parsing HTML uniquement comme plan B tant que le changement côté serveur n'est pas en ligne. Après ce guide, tu sauras faire cette bascule sans coordonner deux releases, et mettre la liste en cache pour qu'elle s'affiche aussi hors ligne.

C'est arrivé dans mon app iPhone. AI Video Editor de Subclip affiche les 281 templates de motion design de subclip.app. Les noms et les catégories venaient d'une vraie API, mais l'image d'affiche et la vidéo d'aperçu de chaque template étaient récupérées sur la page publique de la galerie avec une expression régulière. Le code ci-dessous est simplifié à partir des vrais fichiers Swift et Next.js.

![Schéma : avant, l'app iPhone appelait l'API de recherche pour les noms et les catégories, puis téléchargeait le HTML de la galerie publique et utilisait une regex pour extraire les liens de l'affiche et de l'aperçu, ce qui casse dès que la mise en page change. Après, l'app affiche sa liste en cache, puis reçoit name, category, posterUrl, previewUrl et portrait de l'API de recherche en une seule réponse. Elle ne charge la page de la galerie que si une entrée n'a pas de posterUrl, enregistre la liste dans web-templates.json dans le dossier Caches et ne télécharge le code d'un template que lorsque quelqu'un l'utilise.](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## Pourquoi scraper son propre site pose problème

Ça paraît inoffensif puisque tu maîtrises les deux côtés. Ce n'est pas le cas :

- **La page est faite pour les humains.** Celui qui refait la galerie pense aux visiteurs, pas à une app qui fouille son markup. Une nouvelle mise en page, un champ renommé ou une autre version du framework changent en silence ce que voit la regex.
- **L'app ne se répare pas vite.** Une page web change en un déploiement. Une app cassée attend un nouveau build, l'App Review et la mise à jour des utilisateurs.
- **Ça échoue en silence.** Dans mon cas, rien ne plantait. Les templates s'affichaient toujours, avec leur nom, mais sous forme de cartes grises sans miniature ni aperçu. Personne n'a d'erreur à signaler.
- **C'est lourd.** L'app téléchargeait toute la page de la galerie à chaque rafraîchissement juste pour lire quelques centaines de liens.

Ma première réaction quand Claude m'a signalé le risque, c'était « désolé, je n'ai pas compris ». La version simple : l'app récupère les détails dans une liste faite pour les apps, mais les images sur une page faite pour les humains, et les pages faites pour les humains changent.

## Réponse rapide

1. Repère ce que l'app scrape (ici : `posterUrl`, `previewUrl` et l'orientation) et vérifie que le serveur a déjà ces valeurs.
2. Ajoute-les à l'endpoint JSON que l'app appelle déjà. Ajouter des champs ne casse pas les clients existants.
3. Dans l'app, utilise les champs JSON quand ils sont là, et ne télécharge et ne parse le HTML que lorsqu'ils manquent.
4. Publie l'app quand elle est prête ; déploie le serveur quand il est prêt. Les deux ordres marchent.
5. Garde en cache sur l'appareil la dernière bonne liste, affiche-la en premier et remplace-la après l'appel réseau.
6. Supprime le plan B HTML quand tous les serveurs renvoient les nouveaux champs.

## Avec quoi j'ai testé

| Élément | Valeur |
|---|---|
| Web | Route handler de l'App Router Next.js sur `/api/motion-templates/search` |
| App | App iPhone SwiftUI, `URLSession`, `JSONSerialization` |
| Données | 281 templates (HyperFrames, Remotion et HTML/CSS), chacun avec une image d'affiche et une vidéo d'aperçu |
| Cache | Un fichier JSON dans le dossier Caches de l'app |
| Valeurs factices ici | `app.example.com`, `/api/templates/search`, `/templates` |

## Étape 1 : repérer ce que l'app scrape

Cherche du parsing HTML dans l'app. Dans la mienne, une fonction appliquait une expression régulière aux données de page intégrées à la galerie :

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

Ce motif dépend de l'ordre exact des champs et de l'échappement de données qu'un framework web sérialise dans la page. Le moindre changement du composant de la galerie le casserait. Note chaque valeur que le scraper extrait. Ce sont les champs dont ton flux a besoin.

## Étape 2 : ajouter les champs au flux JSON

Regarde d'où la page tire ces valeurs. Chez moi, chaque fiche de template côté serveur avait déjà `posterUrl`, `previewUrl`, `width` et `height` ; le flux de recherche ne les incluait simplement pas. Le changement tient en trois lignes dans le route handler :

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

Ajouter des champs est rétrocompatible. La barre de recherche du site, qui utilise aussi ce flux, ignore les champs qu'elle ne lit pas. Laisse un commentaire disant qu'une app dépend de cette forme, pour que la prochaine personne ne l'allège pas.

Après un déploiement, tu devrais voir les nouveaux champs avec curl :

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## Étape 3 : lire le flux d'abord, se rabattre sur la page ensuite

L'app ne doit pas attendre le déploiement du serveur, et les anciens serveurs (ou une réponse en cache sur le CDN) peuvent encore renvoyer l'ancienne forme pendant un moment. Donc l'app prend les nouveaux champs quand ils sont là et ne télécharge la page que si une entrée en manque :

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

Trois détails comptent :

- **Le plan B est en `try?`.** Si le téléchargement de la page ou la regex échoue, les templates s'affichent quand même, simplement sans images. C'est le flux qui décide si la liste charge ou non.
- **Un repli champ par champ.** Chaque champ préfère le flux et n'utilise la valeur scrapée que si le flux ne l'a pas envoyée.
- **Un commentaire daté.** Le mien dit que le plan B « peut partir quand tous les serveurs les renvoient ». Sans cette note, le code mort reste pour toujours.

Je l'ai vérifié sur le téléphone avant le déploiement du serveur : les 281 templates affichaient leurs miniatures, via le plan B. Après le déploiement, le même build utilise le flux et ne télécharge plus jamais la page.

## Étape 4 : mettre la liste en cache et rafraîchir en arrière-plan

Les templates sont sur l'écran d'accueil, dans l'onglet Templates et dans la feuille Motion de l'éditeur, donc la liste doit apparaître instantanément et marcher hors ligne. L'app affiche d'abord la dernière liste enregistrée et la remplace quand le réseau répond :

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **Ne remplace jamais une bonne liste par une liste vide.** Une réponse vide est traitée comme une erreur, donc un mauvais déploiement ne peut pas vider le cache.
- **N'affiche une erreur que s'il n'y a rien à montrer.** Avec une liste en cache, un rafraîchissement raté passe sous silence.
- **Caches, pas Documents.** iOS peut vider le dossier Caches quand le stockage manque, ce qui ne pose pas de souci pour des données qu'on peut retélécharger.
- **Récupère les données lourdes à l'usage.** La liste est légère. Le code source d'un template vient d'un autre endpoint, seulement quand quelqu'un touche « Use template », et cet endpoint exige un compte connecté.

Les nouveaux templates publiés sur le site apparaissent à la prochaine ouverture d'un de ces écrans, sans mise à jour de l'app. Le pull to refresh dans l'onglet Templates appelle `load(force: true)`.

## Étape 5 : publier dans l'ordre que tu veux, puis supprimer le plan B

Comme l'app gère les deux formes, il n'y a aucune coordination de release à faire :

| Situation | Ce que fait l'app |
|---|---|
| Ancien serveur, nouvelle app | Le flux n'a pas de `posterUrl`, l'app télécharge la page et la parse (comme avant) |
| Nouveau serveur, ancienne app | L'ancienne app ignore les nouveaux champs et continue de parser la page |
| Nouveau serveur, nouvelle app | L'app utilise uniquement le flux ; la page n'est jamais téléchargée |
| Hors ligne | L'app affiche la liste en cache ; les images et les aperçus se chargent depuis leurs URL au retour du réseau |

Une fois le serveur déployé et les anciennes versions de l'app abandonnées, supprime le plan B et la regex. D'ici là, ils ne coûtent rien quand le flux est complet, puisque la page n'est jamais récupérée.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Les templates affichent leur nom mais des cartes grises | Le scraper ne matche plus après un changement de la page | Ajoute les champs média au flux ; c'est exactement l'échec que cette bascule évite |
| Les nouveaux champs n'apparaissent pas après le déploiement | Le CDN sert encore l'ancienne réponse en cache (`s-maxage=3600`) | Attends l'expiration du cache ou purge-le ; entre-temps l'app se rabat sur le plan B |
| L'app télécharge encore la page après le déploiement | Au moins une entrée n'a pas de `posterUrl` | Trouve côté serveur les templates sans média ; le test porte sur « n'importe quelle entrée », c'est voulu |
| La liste est vide hors ligne au premier lancement | Pas encore de cache | Normal ; le premier lancement a besoin du réseau une fois |
| Le flux renvoie un tableau `entries` vide | Un mauvais déploiement ou un bug de filtre côté serveur | L'app garde la liste en cache car les réponses vides comptent comme des erreurs ; corrige le serveur |

## Sécurité

- **Ne renvoie que des données publiques dans les flux publics.** Les URL des affiches et des aperçus étaient déjà publiques sur la page. Le code source des templates reste derrière un endpoint réservé aux comptes connectés.
- **Ne fais pas confiance aveuglément aux URL.** L'app charge des images et des vidéos depuis ce que dit le flux. Sers-les depuis ton propre domaine de CDN et garde le flux en HTTPS.
- **Identifie ton client.** Mon app envoie un en-tête `X-Subclip-Client`. Ce n'est pas de la sécurité, mais ça permet de voir le trafic de l'app dans les logs et de le limiter à part.
- **Les en-têtes de cache sur un flux public, c'est bon ; sur des données personnalisées, non.** `public, s-maxage` convient ici parce que chaque utilisateur reçoit la même liste.

## Si tu utilises un agent IA pour ça

- Demande à l'agent de lister tous les endroits où l'app parse du HTML de tes propres domaines. C'est un audit rapide et très utile.
- Fais-lui ajouter des champs à l'API sans en retirer ni en renommer aucun, et lancer le type-check du web avant le déploiement.
- Fais-lui tester l'app contre le serveur de production actuel avant le déploiement, pour prouver que le chemin de repli fonctionne.
- Demande aussi l'explication en langage simple du risque. J'en ai eu besoin, et c'est ce qui a rendu la décision facile.

## Teste-le avec un agent

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## Questions fréquentes

### Est-ce mal qu'une app scrape son propre site ?

Oui, pour tout ce dont l'app dépend. La page est conçue pour les humains et change avec les refontes, et l'app ne peut pas être corrigée sans une nouvelle version. Un endpoint JSON, c'est un contrat stable.

### Dois-je sortir l'app et le serveur en même temps ?

Non. Si l'app préfère les nouveaux champs JSON et se rabat sur l'ancienne source quand ils manquent, tu peux livrer l'un ou l'autre en premier.

### Ajouter des champs à mon API casse-t-il les clients existants ?

Normalement non. Les clients JSON ignorent les champs qu'ils ne lisent pas. Ce qui casse les clients, c'est de supprimer ou de renommer des champs.

### Comment afficher une liste instantanément dans une app SwiftUI ?

Enregistre la dernière bonne réponse dans un fichier du dossier Caches, affiche-la en premier, puis rafraîchis depuis le réseau et remplace-la seulement si la nouvelle liste n'est pas vide.

### Faut-il une mise à jour de l'app pour afficher les nouveaux éléments de mon site ?

Pas si l'app lit la liste depuis une API à l'exécution. Les nouveaux éléments apparaissent au prochain rafraîchissement de la liste.

### Quand puis-je retirer le plan B HTML ?

Quand tous les serveurs renvoient les nouveaux champs et que les anciennes versions de l'app qui ont besoin de la page ne sont plus utilisées. Laisse un commentaire dans le code avec cette condition.

## Pour aller plus loin

Pour voir comment le reste de l'app est construit, lis [l'architecture d'AI Video Editor de Subclip](/blogs/build-video-editor-app-iphone-swiftui). Pour la partie serveur, vois [comment héberger une app Next.js sur ton propre VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify). La même idée, une copie propre et lisible par les machines plutôt que du scraping de pages, est derrière [llms.txt et les jumeaux Markdown pour les agents IA](/blogs/llms-txt-and-markdown-twins-for-ai-agents). Les templates de cet article sont ceux de l'app iPhone de [Subclip](subclip:inline-templates-feed).
