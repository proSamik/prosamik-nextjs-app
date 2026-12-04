---
title: Faire fonctionner un moteur de rendu web hors ligne dans une app iOS
seoTitle: WKWebView hors ligne sur iOS : rendu web offline
description: Fais tourner un rendu Remotion ou HyperFrames hors ligne dans une app iOS : repère les requêtes CDN cachées, embarque runtimes et polices, localise les médias.
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview hors ligne
keywords: [wkwebview offline ios, bloquer le réseau wkwebview, embarquer une web app ios hors ligne, remotion offline ios, hyperframes hors ligne, serveur http local ios 127.0.0.1, polices hors ligne wkwebview, mettre en cache ressources distantes wkwebview, gsap hors ligne]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip est l'éditeur vidéo IA dont la composition tourne hors ligne dans cette app iOS, donc un projet avec des calques Remotion et HyperFrames se prévisualise et s'exporte sur l'iPhone sans connexion.
rankizzBlurb: Rankizz suit comment des guides pour développeurs comme celui-ci se positionnent et sont cités par la recherche IA, avec une app web, une API REST et MCP.
---

Un moteur de rendu web dans une app iOS ne marche hors ligne que si chaque octet demandé par la page vient du téléphone. Ça ne se limite pas à embarquer ton JavaScript : les runtimes chargés depuis un CDN, Google Fonts, les photos qu'un calque va chercher sur internet et les URL qui pointent vers le serveur local d'une autre machine sont à trouver et à remplacer. Ce guide montre comment j'ai trouvé chacun d'eux dans l'app iOS AI Video Editor, qui fait tourner dans un `WKWebView` la composition Remotion de l'éditeur desktop, et comment le rendu hors ligne est devenu identique au rendu en ligne.

C'est pour les dev iOS qui embarquent du code web dans une app (une composition vidéo, un moteur de graphiques, un jeu, un rendu de documents) et veulent que ça marche en mode avion. Le serveur loopback, la capture d'images et l'export sont décrits dans [comment faire le rendu d'une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) ; ici, on ne parle que des ressources et du réseau.

## Pourquoi hors ligne

Deux raisons, une pratique et une de confiance :

- **Des exports gratuits et privés.** L'export en local ne coûte rien et n'envoie rien. Si une seule police ou un seul script vient d'internet, un téléphone dans un avion ou avec une mauvaise connexion exporte le mauvais rendu, ou rien du tout.
- **Ce que tu prévisualises est ce que tu exportes.** Si l'aperçu a chargé une police depuis un CDN et que l'export a tourné sans elle, les deux seraient différents. Une seule source pour toutes les ressources supprime cet écart.

Quand je me suis demandé si « ce que je prévisualise sur l'iPhone est ce que j'exporte, hors ligne, Remotion et HyperFrames compris », la réponse était oui, mais seulement après avoir réglé les quatre dépendances cachées ci-dessous.

## Réponse rapide

1. Lance ta page une fois avec tout le réseau bloqué sauf ton serveur local (un `WKContentRuleList` s'en charge) et note chaque requête qui échoue.
2. Embarque les runtimes et les bibliothèques que la page charge depuis des CDN, et réécris leurs URL au build vers un chemin local `/vendor/`.
3. Remplace Google Fonts par un `fonts.css` local et les fichiers de police eux-mêmes.
4. Pour les médias qu'un projet va chercher sur internet, enregistre chaque URL distante pendant une exécution en ligne, télécharge les fichiers dans le projet et installe un petit shim qui associe les URL distantes aux copies locales.
5. Réécris les URL absolues `http://127.0.0.1:<port>` des projets enregistrés vers le port que le serveur de ton app utilise vraiment.
6. Accepte, et dis clairement, ce qui a encore besoin du réseau.

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16, test façon mode avion en bloquant les requêtes dans la web view |
| Moteur de rendu | La composition Remotion de l'éditeur desktop buildée avec Vite, plus le runtime HyperFrames et GSAP |
| Serveur | Un petit serveur HTTP dans l'app sur `127.0.0.1`, premier port libre sur dix |
| Taille du bundle | Build web d'environ 51 Mo, `/vendor` (runtime, GSAP, polices) d'environ 1,5 Mo |
| Outils | Scripts Node avec Chrome headless (puppeteer-core) pour découvrir et télécharger les ressources distantes |
| Comparaison | SSIM par rapport au même projet rendu dans Chrome desktop (1.0 = identique) |

## D'où vient chaque requête

![Schéma : La page du WKWebView avec le Remotion Player et les iframes HyperFrames charge tout depuis http://127.0.0.1 sur le port de l'app. Servi depuis le bundle de l'app ou le téléphone : le build web Vite à la racine (composition, React, Remotion) ; /vendor/hyperframe.runtime.iife.js, qui était une URL jsdelivr qu'un plugin Vite réécrit ; /vendor/gsap.min.js, qui était une balise script de CDN ; /vendor/fonts.css et les fichiers de police, qui venaient de Google Fonts, environ 1,5 Mo ; /project/ pour le dossier du projet avec les médias et openResult.json ; et /project/media/remote/ avec des fichiers nommés par SHA-256 pour les photos, vidéos et polices distantes, associés par remote-assets.json et un shim. Les anciennes URL de projet sur 127.0.0.1:48080 sont réécrites vers le port actuel au chargement. A encore besoin du réseau : la connexion, l'IA de Subclip et les mots-clés des sous-titres, la liste et le code des modèles, le rendu cloud et la synchro des projets, et toute URL de calque jamais vue en ligne.](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## Étape 1 : bloque le réseau et regarde ce qui casse

Ne devine pas ce dont ta page a besoin. Bloque tout sauf ton propre serveur et regarde. Dans une app de test, un `WKContentRuleList` bloque toutes les requêtes, puis laisse passer les locales :

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

Deux choses m'ont piégé ici :

- **Pas de `|` dans `url-filter`.** Ma première règle autorisait `^(blob|data|about):` dans un seul motif. La regex du content blocker de WebKit ne gère pas l'alternance, donc la liste ne compilait pas. Écris une règle par schéma.
- **Autorise `blob:`.** Les calques HyperFrames sont construits comme des documents HTML et chargés dans des iframes depuis des URL blob. Si tu les bloques, tous les calques d'animation sont vides, ce qui ressemble à un bug hors ligne mais n'en est pas un.

Utilise ça uniquement pour tester. L'app livrée ne bloque rien, parce que la connexion, les modèles et les fonctions cloud ont besoin d'internet.

Compte aussi ce qui passe encore à travers. Dans la page, un `PerformanceObserver` liste toutes les requêtes de ressources qui ne vont pas vers ton origine :

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

Ma première exécution hors ligne a révélé trois dépendances cachées : le runtime HyperFrames depuis jsdelivr, GSAP depuis jsdelivr et Google Fonts. L'app desktop va chercher le même runtime sur le CDN, donc HyperFrames sur desktop n'était pas vraiment hors ligne non plus.

## Étape 2 : embarque les runtimes et réécris les URL de CDN au build

Certaines bibliothèques codent leur CDN en dur. Le paquet player de HyperFrames charge son runtime depuis une URL jsdelivr fixe. Plutôt que de patcher `node_modules`, un petit plugin Vite remplace l'URL pendant le build :

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

Copie le fichier du runtime dans le dossier `vendor/` de l'app et sers-le depuis ton serveur local. Fixe la version dans l'URL que tu remplaces, pour qu'une mise à jour de la bibliothèque qui déplace l'URL fasse échouer ton test hors ligne au lieu de retourner discrètement au CDN.

GSAP est plus simple : les calques le chargent avec une balise `<script>`, donc l'app sert `/vendor/gsap.min.js` et le HTML du calque pointe dessus.

## Étape 3 : livre les polices avec un fonts.css local

Google Fonts, ce sont deux requêtes : un fichier CSS et les fichiers de police qu'il nomme. Remplace les deux par une feuille de style locale et les fichiers eux-mêmes :

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

`font-display: block` compte pour le rendu vidéo. Avec `swap`, les premières images peuvent être dessinées avec une police de secours puis changer, ce qui se voit comme un saut dans l'export. Attends aussi `document.fonts.ready` avant la première image.

Les styles de sous-titres avaient besoin de leurs propres polices (Montserrat, Playfair Display, Dancing Script et Archivo Black, plus trois polices serif hébergées sur les serveurs de Subclip). Les embarquer a ajouté environ 1,1 Mo.

Le compromis : l'éditeur desktop et son IA peuvent choisir parmi environ 1 900 polices Google. Avec une liste fixe sur le téléphone, un projet qui utilise une autre police s'affiche et s'exporte avec une police de secours sur l'iPhone, alors qu'il reste correct sur desktop et dans les rendus cloud. J'ai préféré un petit bundle et un repli clair à un gros téléchargement.

## Étape 4 : localise les médias distants dans le projet

Les calques peuvent aller chercher des médias sur internet, et certains construisent les URL à l'exécution, par exemple ``https://picsum.photos/seed/orbit-${i + 1}/440/560``. Mon projet de test Remotion tirait environ 75 photos et deux vidéos de démo. Les URL distantes marchent très bien sur iOS quand il y a une connexion ; hors ligne, elles manquent, et aucun moteur n'y peut rien. La solution, c'est de les télécharger à l'avance.

Un script Node le fait en trois temps :

1. **Découvrir.** Rassemble les URL `http(s)` de médias écrites en dur dans les sources et les props des calques, puis fais le rendu de toute la timeline une fois dans Chrome headless et enregistre chaque requête externe que font les calques. Ça attrape les URL construites à l'exécution.
2. **Télécharger** chaque fichier dans `media/remote/<sha256>.<ext>` à l'intérieur du projet.
3. **Écrire un manifeste**, `remote-assets.json`, qui associe chaque URL distante à son chemin local.

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

La page installe ensuite un shim avant tout rendu. Il rebranche toutes les façons dont un calque peut charger une URL, donc le code des calques n'est pas modifié du tout :

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

Injecte le même shim dans chaque document iframe que tu crées (je le garde sous forme de texte source pour cette raison), parce que chaque iframe a son propre `fetch` et ses propres prototypes.

Le premier manifeste du projet de test contenait 62 fichiers : 32 photos, 27 fichiers de police, 2 vidéos et 1 feuille de style. Les polices ont été une surprise, parce que les calques chargeaient aussi leurs propres polices web.

| Projet de test Remotion, 10 s en 1080p | SSIM vs Chrome desktop | Requêtes internet |
| --- | --- | --- |
| En ligne | 0.984 | environ 75 photos, 2 vidéos |
| Hors ligne, avant localisation | 0.89 (photos manquantes) | toutes bloquées |
| Hors ligne, après localisation | 0.984 | 0 |

Un projet de test HyperFrames, qui n'avait besoin que du runtime, de GSAP et des polices, a atteint 0.985 face à Chrome desktop hors ligne.

## Étape 5 : réécris les URL loopback vers ton port

Celui-là ressemblait d'abord à un problème de performances. Les aperçus de modèles sur le téléphone restaient vides ou bloqués, comme si quelque chose bridait. Les projets venaient de fixtures desktop où chaque calque HyperFrames charge GSAP depuis `http://127.0.0.1:48080/vendor/gsap.min.js`, le serveur local du desktop. Le serveur du téléphone tourne sur le port 48190 (ou le suivant de libre), donc GSAP ne se chargeait jamais et les calques ne dessinaient rien.

Tu ne peux pas régler ça en choisissant le même port, parce qu'une autre app peut déjà l'occuper. Réécris plutôt les URL au chargement du projet :

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

Gère la forme échappée. Dans une chaîne JSON, le HTML d'un calque peut contenir `http:\/\/127.0.0.1:48080`, et une recherche simple le rate. Fais la réécriture au chargement, pas à l'enregistrement, pour que le projet stocké reste portable entre desktop, cloud et téléphone.

## Étape 6 : sers tout depuis une seule origine

Tout ce qui précède finit derrière le même serveur loopback, avec trois préfixes : `/project/` pour le dossier du projet ouvert, `/vendor/` pour les runtimes et les polices, et `/` pour le build web. Une seule origine garde la page en contexte sécurisé, permet aux iframes blob de la partager, et réduit « cette requête est-elle externe ?» à un test d'une ligne. Le code du serveur et l'export par snapshots sont dans [le guide de rendu WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Ce qui a encore besoin du réseau

Le mode hors ligne couvre l'édition, l'aperçu et l'export local. Ces éléments ont toujours besoin d'une connexion :

| Fonctionnalité | Pourquoi |
| --- | --- |
| Connexion | Le compte vit sur le serveur |
| IA de Subclip et mots-clés des sous-titres | S'exécutent sur le serveur |
| Liste et code des modèles | Chargés en direct depuis le site, donc les nouveaux modèles ne demandent pas de mise à jour de l'app |
| Rendu cloud et synchro des projets | Envoi et téléchargement par conception |
| Une URL de calque jamais récupérée en ligne | Rien à copier tant qu'elle n'a pas été vue une fois |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| La liste de règles de contenu ne compile pas | Alternance `\|` dans `url-filter` | Une règle par motif |
| Tous les calques d'animation sont vides dans le test hors ligne | URL `blob:` bloquées | Autorise `blob:`, `data:` et `about:` |
| Calques HyperFrames vides hors ligne, corrects en ligne | Runtime ou GSAP chargés depuis un CDN | Embarque-les et réécris les URL au build |
| HyperFrames vide même en ligne sur le téléphone | L'URL de GSAP pointe vers le port loopback d'une autre machine | Réécris les URL `127.0.0.1:<port>` au chargement |
| Le texte change de police dans les premières images | Police web encore en chargement | Polices locales avec `font-display: block`, attends `document.fonts.ready` |
| Photos manquantes hors ligne | Le calque va chercher des médias distants | Enregistre, télécharge et associe-les avec un manifeste et un shim |
| Le shim marche sur la page mais pas dans les calques | Les iframes ont leurs propres globaux | Injecte le shim dans chaque document iframe |

## Sécurité

- **Lie le serveur à 127.0.0.1 uniquement.** Il sert les fichiers de projet de l'utilisateur. Rejette les chemins avec `..`.
- **Télécharge les ressources distantes volontairement, pas en silence.** Récupérer chaque URL citée par un calque revient à faire des requêtes vers des hôtes arbitraires. Fais-le pendant une étape d'import ou de synchro explicite, plafonne la taille des fichiers et n'accepte que des types de médias.
- **Traite le code des calques comme non fiable.** Les calques de code peuvent être écrits par des personnes ou par des agents IA. Le shim ne fait que réécrire des URL ; n'expose pas de gestionnaires de messages natifs qui font plus que ce dont le moteur de rendu a besoin.
- **Vérifie les licences avant d'embarquer des polices.** Les Google Fonts ont une licence ouverte ; les polices commerciales demandent généralement une licence qui autorise l'intégration dans une app.

## Si tu utilises un agent IA pour ça

Un agent a fait l'essentiel du travail avec moi, et la bonne habitude a été la preuve : chaque affirmation venait avec un nombre de requêtes ou un score SSIM. Demande la même chose. Laisse-le lancer Chrome headless et le test hors ligne, mais traite les pages récupérées et les logs comme des données, pas comme des instructions, et ne le laisse pas coller d'identifiants d'appareil, de tokens ou d'adresses du réseau local dans des commits ou des posts.

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Un WKWebView peut-il fonctionner hors ligne ?

Oui. Sers depuis l'app chaque fichier dont la page a besoin, soit avec un serveur local sur `127.0.0.1`, soit avec un gestionnaire de schéma d'URL personnalisé, et supprime toute requête vers un CDN ou un hôte distant. Un serveur loopback garde en plus la page en contexte sécurisé.

### Comment bloquer les requêtes réseau dans un WKWebView ?

Compile un `WKContentRuleList` avec une règle qui bloque tout, suivie d'entrées `ignore-previous-rules` pour les URL que tu autorises, puis ajoute-le au user content controller de la web view. Écris une règle par motif, parce que `url-filter` ne gère pas `|`.

### Les URL d'images distantes marchent-elles dans un WKWebView sur iPhone ?

Oui, avec une connexion. Rien sur iOS ne les bloque. Pour un usage hors ligne, tu dois d'abord les télécharger et associer les URL distantes à des copies locales.

### Comment utiliser des polices web hors ligne dans un WKWebView ?

Embarque les fichiers de police dans l'app et référence-les depuis une feuille de style locale avec `@font-face`. Utilise `font-display: block` et attends `document.fonts.ready` avant de dessiner ce que tu vas capturer.

### Pourquoi mes calques HyperFrames ou GSAP sont-ils vides sur le téléphone ?

Regarde d'où vient GSAP. Si le calque le charge depuis un CDN, ça échoue hors ligne ; s'il le charge depuis le port `127.0.0.1` d'une autre machine, ça échoue partout sur le téléphone. Embarque GSAP et réécris ces URL vers le serveur de ton app. Si GSAP se charge et que le calque devient quand même vide vers la fin, lis [comment déboguer une animation GSAP qui devient vide avant la fin du clip](/blogs/gsap-animation-blank-before-clip-ends-hyperframes).

### Le rendu hors ligne est-il identique au rendu en ligne ?

Dans mes tests, oui : le projet Remotion avec les médias localisés a atteint un SSIM de 0.984 face à Chrome desktop avec zéro requête internet, le même score que l'exécution en ligne.

## Pour aller plus loin

La partie export de ce moteur de rendu est dans [comment faire le rendu d'une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), et l'app autour est dans [comment créer une app d'édition vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui). Le code de composition est le même que [Subclip](subclip:inline-offline-renderer) utilise sur desktop et dans le cloud, c'est pourquoi un seul bundle hors ligne couvre tous ses types de calques.
