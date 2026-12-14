---
title: Comment j'ai fait mes captures App Store, l'en-tête et la vidéo de recherche avec Claude Code
seoTitle: Captures App Store, en-tête et vidéo avec Claude Code
description: Comment Claude Code a fait captures App Store, vidéos d'en-tête et vidéos de recherche pour quatre applis avec Figma et HyperFrames, envoyées par l'API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, générateur de captures app store, captures d'écran app store claude code, image d'en-tête app store, vidéo résultats de recherche app store, captures app store ia, tailles captures app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip est un éditeur vidéo IA avec une app macOS et des outils MCP : un agent peut générer les mains, les portraits et les avatars parlants dont tes captures et previews App Store ont besoin.
rankizzBlurb: Rankizz suit tes positions de mots-clés App Store, et le classement et les citations IA des guides de ton app : un bon contrôle après la mise en ligne d'une nouvelle fiche.
---

J'ai confié une seule mission à Claude Code : faire toute la fiche App Store de la version 2.0 de mon app iOS, Viral Captions de [Subclip](subclip:inline-viral-captions). Ça voulait dire 6 captures iPhone, 6 captures iPad, la nouvelle image d'en-tête de page produit et une vidéo de résultats de recherche de 5 secondes, le tout envoyé dans le brouillon 2.0. Il a tout fait depuis une seule session de terminal, en pilotant Figma via un serveur MCP, avec de vrais écrans de l'app, des images IA et un avatar parlant, ImageMagick, HyperFrames et l'API App Store Connect. Ensuite, j'ai relancé le même pipeline pour trois autres applis, AI Video Editor, Mirror Howl et Panda Stream, cette fois avec une vidéo d'en-tête et une vidéo de résultats de recherche pour chacune.

Cet article raconte tout le run, dans l'ordre, avec ce qui a cassé. Il s'adresse aux devs indés qui veulent un "générateur de captures App Store" basé sur leur vraie app plutôt que sur un template, et qui veulent bien laisser un agent cliquer à leur place. Il te faut un Mac, Figma, Claude Code (ou un autre agent compatible MCP) et un compte App Store Connect.

![Les six captures App Store iPhone finales de Viral Captions 2.0 côte à côte sur un dégradé du blanc au pervenche. 1 : logo Subclip, "Add viral captions in one tap" avec "in one tap" en écriture manuscrite bleu marine, et une main qui tient un iPhone montrant un homme avec le sous-titre "Dynamic Captions". 2 : "12 caption styles that keep them watching" avec la grille Styles et la carte Spotlight qui sort de l'écran. 3 : "Every word perfectly timed" avec l'éditeur, une femme en pull moutarde et la timeline des sous-titres qui sort de l'écran. 4 : "Captions in 99 languages" avec les pastilles de langues qui sortent de l'écran. 5 : "Export in 1080p ready for every feed" avec la carte des réglages d'export (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) qui sort de l'écran. 6 : "Make it yours fonts and colors" avec les lignes de couleurs qui sortent de l'écran.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Schéma : le pipeline en huit étapes. 1 Référence, des planches de concurrents, donne le style à 2 Design dans Figma via Talk to Figma MCP, qui donne les calques à 3 Vrais écrans de l'app, qui remplissent le calque Screen pour 4 Nettoyage, 9:41 et aucun prix. Les recadrages pop-out mènent à 5 Avatar IA et mains, dont les slides de couverture mènent à 6 Image d'en-tête 3840x1646, la même marque à 7 Vidéo de recherche 1920x1280, 5 s, et les fichiers PNG et MP4 à 8 Envoi, par l'UI ou l'API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Réponse rapide

1. Rassemble 5 à 10 jeux de captures de concurrents dans un fichier Figma et choisis un style à suivre.
2. Connecte Claude Code à Figma avec le serveur MCP Talk to Figma et fais-lui construire chaque slide en calques séparés : fond, écran, cadre de l'appareil, carte pop-out, titre.
3. Récupère de vrais écrans de l'app sur un vrai appareil. Pour ça, je recommande le serveur MCP de [Mirror Howl](/projects/mirror-howl) ([dernière release](https://github.com/proSamik/mirror-howl/releases/latest), [bêta TestFlight](https://testflight.apple.com/join/3zDd4t7f)) : l'agent ouvre l'app, navigue et prend les captures lui-même. Des launch arguments réservés au debug, qui ouvrent directement un écran, rendent ça rapide.
4. Nettoie chaque capture : une barre d'état à 9:41, et aucun prix, aucune offre, aucun crédit.
5. Génère les personnes et les mains avec l'IA sur un écran vert pur, puis détoure le vert pour glisser ton vrai écran dedans.
6. Construis l'en-tête (3840x1646, environ 6 s) et la vidéo de résultats de recherche (1920x1280, 5 s) dans HyperFrames : montre ce que l'app produit, pas son interface, garde le texte clé dans la zone sûre, et fais boucler chaque mouvement sans raccord visible.
7. Envoie le tout dans App Store Connect en glissant les fichiers, ou avec l'API App Store Connect : les jeux de captures pour les captures, l'App Asset Library pour l'en-tête et la vidéo de recherche.

## Le setup

| Outil | Son rôle dans ce run |
|---|---|
| Claude Code | L'agent. Il a piloté tout ce qui suit depuis une seule session de terminal |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | Un plugin Figma open source avec un serveur MCP en WebSocket. Il a construit et modifié chaque slide dans Figma |
| Mirror Howl MCP | Mon app Mac et serveur MCP pour les écrans de vrais iPhone, iPad et Android : lancer, taper, swiper, capturer. La méthode recommandée pour capturer de vrais écrans |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` pour les images de mains et de tablette, un portrait de créatrice et la vidéo d'avatar parlant |
| HyperFrames | Du HTML plus GSAP rendu image par image en MP4, pour les vidéos d'en-tête et de résultats de recherche |
| ImageMagick | Nettoyage de la barre d'état, recadrages, détourage sur fond vert, aplatissement en PNG sans alpha |
| Clé d'API App Store Connect | Une clé `.p8`, rangée dans `~/.appstoreconnect/` hors du repo, transformée en JWT courts par un petit script Node |

![Schéma : un agent, trois serveurs MCP et quelques CLI. Claude Code dans une seule session de terminal au centre. Il s'appuie sur Talk to Figma MCP (frames, texte, remplissages d'image, clonage, export) pour le design ; Mirror Howl MCP (launch_app, tap_element, swipe, screenshot) pour les vrais écrans ; Subclip MCP (generate_ai_media pour les images et l'avatar parlant) pour les médias IA ; et des outils shell (ImageMagick, HyperFrames, API App Store Connect) pour modifier, rendre et envoyer.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## Étape 1 : choisis un style de référence

Commence par copier un style qui marche déjà, pas par en inventer un. J'ai rassemblé des planches de captures App Store de concurrents sur une page Figma appelée Overview, avec une section claire et une section sombre, et j'ai choisi le style de Captions AI : un dégradé du blanc au pervenche, un titre court en haut, le téléphone au centre et une carte qui sort de l'écran.

Ensuite, j'ai écrit les règles pour que l'agent les suive sur chaque slide :

- Le dégradé est derrière le téléphone, jamais devant.
- Titre en Inter Regular, sur deux lignes : la ligne 1 à environ 135 à 139 px, la ligne 2 à environ 110 px sur une slide de 1290 px de large.
- Un slogan manuscrit uniquement sur la couverture.
- Un vrai écran de l'app sur chaque slide.
- Une seule main sur la couverture iPhone, deux mains uniquement sur la couverture iPad.

Écrire des règles comme ça, c'est le contrôle qualité le moins cher qui existe. Chaque correction ("le texte est trop gros", "pourquoi le dégradé passe devant le téléphone") devient une ligne dans les règles au lieu d'une longue discussion.

## Étape 2 : fais le design dans Figma avec le MCP Talk to Figma

Le MCP Talk to Figma permet à Claude Code de créer et modifier de vrais calques Figma : frames, rectangles, texte, remplissages d'image depuis un fichier local, clones, parentés, déplacements, redimensionnements, remplissages, contours, arrondis, renommages, suppressions et exports. Claude a rejoint le canal du plugin, lu le document et construit 6 slides iPhone en 1290x2796 et 6 slides iPad en 2732x2048 (paysage) sur une page appelée My Apps, puis les mêmes rangées pour les trois autres applis. J'ai détaillé la configuration dans [concevoir des maquettes d'app dans Figma avec un agent IA](/blogs/design-app-mockups-figma-ai-agent-mcp), et comment le faire tourner sans bureau dans [faire tourner le serveur MCP Figma sur un VPS Linux headless](/blogs/figma-mcp-server-linux-vps-headless).

![La page Figma My Apps avec les quatre applis, un bloc par appli. Viral Captions en haut : six slides iPhone, l'en-tête et un ancien design de résultats de recherche, et six slides iPad. Puis AI Video Editor ("Edit videos with AI, just say what you want", Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), Mirror Howl ("Your iPhone on your Mac's screen", Share your screen, Your camera, Control it, Send files, Stays on your local network) et Panda Stream (iPad uniquement : "Your iPad is the streaming studio", Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac). À droite de chaque bloc, les affiches des vidéos d'en-tête et de résultats de recherche, avec un lien vers le projet modifiable.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

### Garde chaque élément en calque modifiable

La règle la plus utile : rien n'est aplati dans Figma. Chaque slide est une frame avec des calques séparés et nommés :

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

Comme ça, "remonte le texte de 40 px" ou "remplace l'écran par la nouvelle capture", c'est un seul appel d'outil, et je peux toujours corriger à la main plus tard.

Voici les slides :

| Slide | Titre | Ce qui sort de l'écran |
|---|---|---|
| 01 Couverture | Add viral captions / in one tap | Le logo, le logotype en couleur, une main qui tient le téléphone avec "Dynamic Captions" |
| 02 | 12 caption styles / that keep them watching | La carte du style sélectionné, avec la pastille de son nom |
| 03 | Every word / perfectly timed | La piste des sous-titres de l'éditeur |
| 04 | Captions in / 99 languages | Les pastilles de langues |
| 05 | Export in 1080p / ready for every feed | La carte des réglages d'export |
| 06 | Make it yours / fonts and colors | Les lignes de couleurs |

### Le principe de la carte pop-out

Une carte pop-out, c'est un recadrage de la vraie capture, agrandi et posé au même endroit, pour que l'œil aille sur une seule fonctionnalité par slide. La recette qui a marché :

- Recadre la zone dans la capture nettoyée (ImageMagick `-crop`).
- Agrandis-la de 1,15 à 1,6 fois et centre-la sur le même endroit de l'écran.
- Contour blanc de 5 px à 90 % d'opacité, arrondi de 26 à 34.
- Un calque PNG d'ombre floutée séparé en dessous, pas un effet Figma.

### Les limites qu'on a rencontrées

Le MCP avait quelques angles morts pendant que je construisais tout ça. Ils sont tous corrigés maintenant dans mon fork du MCP Talk to Figma, et les nouveaux outils sont livrés dans sa [dernière release GitHub](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) : `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, les coordonnées absolues, le clonage dans un parent, `pageId` et la réduction des images. Voici chaque limite, et ce qu'il faut utiliser à la place :

- **Pas d'outil de rotation.** Maintenant, `set_rotation` avec `nodeId` et `degrees` fait tourner un nœud autour de son propre centre, donc une carte inclinée reste là où tu l'as posée.
- **`create_text`, c'était Inter uniquement.** Maintenant, `create_text` prend `fontFamily` et `fontStyle` (par exemple "Montserrat" et "Bold"), et `fontWeight` marche toujours. `set_text_style` change la police, la taille, `lineHeight`, `letterSpacing` et `textAlign` d'un texte qui existe déjà. Si une police n'est pas disponible, il se rabat sur le style le plus proche ou sur Inter, et le dit dans le résultat.
- **Les remplissages d'image plafonnent à 4096 px.** Figma a toujours cette limite, mais `set_image_fill` réduit maintenant d'abord côté serveur les PNG et JPEG plus grands, garde le ratio et indique la taille d'origine et la taille envoyée. Les GIF et WEBP de plus de 4096 px doivent toujours être réduits avant.
- **Les coordonnées de `move_node` et `set_parent` étaient relatives au parent.** Ajoute `absolute: true` et x et y deviennent des coordonnées de page, même dans des frames imbriquées.
- **`clone_node` gardait le clone dans le parent de l'original**, ce qui, dans un groupe de template, voulait dire qu'il disparaissait dans le groupe. Maintenant, `clone_node` prend `parentId` (une frame ou un ID de page) plus x et y, donc le clone atterrit directement là où tu le veux.
- **`create_text` sans `parentId` atterrissait sur la page ouverte, quelle qu'elle soit.** `create_text`, `create_rectangle` et `create_frame` prennent maintenant un `pageId`, et le résultat indique toujours la page où le nœud a atterri.
- **Pas de couleur de texte par plage.** Le logotype bicolore ("Sub" en bleu marine #153591, "clip" en turquoise #26C9D5), c'était deux calques de texte dans un groupe. Maintenant, c'est un seul calque de texte et un seul appel `set_text_range_fill` avec une liste `ranges`.
- **Pas de liens sur le texte.** `set_hyperlink` met maintenant une URL sur un calque de texte (ou sur une partie). C'est comme ça que le bloc de chaque appli sur la planche renvoie vers son projet vidéo modifiable.

Ces changements demandent le serveur MCP et le plugin Figma à jour, depuis la [dernière release](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest), donc redémarre le serveur et relance le plugin après la mise à jour.

## Étape 3 : récupère de vrais écrans de l'app

Les vrais écrans, c'est ce qui rend des captures crédibles, et c'est ce que la plupart des générateurs zappent. Chaque slide ici montre la vraie app avec un vrai projet dedans. Le moyen le plus rapide d'obtenir ces écrans : faire en sorte que l'app ouvre exactement l'écran voulu, puis laisser l'agent le capturer sur un vrai appareil.

![Schéma : vrais écrans, ouvrir, capturer, nettoyer, placer. Un build de debug avec des launch arguments ouvre un écran avec de vraies données d'un projet de démo dans l'app (sous-titres transcrits sur l'appareil). Mirror Howl MCP lance l'app, navigue et capture exactement le bon panneau. ImageMagick transforme le PNG brut en PNG propre, avec une barre d'état à 9:41 et aucun prix. Le PNG propre va dans le calque Screen de chaque slide, et la zone recadrée devient la carte pop-out, agrandie de 1,15 à 1,6 fois avec un contour et un calque d'ombre.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### Ajoute des launch arguments de debug qui ouvrent un écran

Les launch arguments transforment "taper sur cinq écrans en croisant les doigts" en un seul lancement. Mon build de debug lit ceux-ci :

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

Sur iOS, les launch arguments `-key value` atterrissent dans `UserDefaults`, donc l'app n'a besoin que de quelques lignes qui les lisent dans les builds de debug. Voici une esquisse de l'idée, pas mon code exact :

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` a compté : l'iPad était en mode sombre, et les slides sont claires.

### Utilise un projet de démo, pas tes vraies données

Les écrans ont besoin d'un contenu qui a l'air réel et qui ne contient rien de privé. J'ai généré une courte vidéo d'avatar parlant (étape 5), je l'ai emballée au format de projet de l'app avec un petit script, copiée dans le conteneur de l'app et ouverte avec le hook de debug. L'app l'a ensuite transcrite sur l'appareil, donc les sous-titres, la timeline et les pastilles de mots sont tous de vrais résultats de l'app. Le projet s'appelle "My caption secret", ce qu'on voit dans les captures de l'éditeur.

Sur un build iPad tout neuf, l'app m'a demandé de me connecter avant de transcrire. Se connecter, c'est un travail d'humain, donc au lieu de taper des identifiants, l'agent a copié depuis l'iPhone le projet déjà transcrit.

### Capture avec le serveur MCP de Mirror Howl

Pour prendre les captures elles-mêmes, je recommande [Mirror Howl](https://github.com/proSamik/mirror-howl), mon app Mac open source qui partage et contrôle un vrai iPhone, iPad ou téléphone Android et l'expose aux agents via MCP. Récupère l'app Mac dans la [dernière release GitHub](https://github.com/proSamik/mirror-howl/releases/latest), et l'app iPhone et iPad dans la [bêta publique TestFlight](https://testflight.apple.com/join/3zDd4t7f). Une fois connecté, l'agent peut faire toute la boucle de capture tout seul :

1. `list_devices` pour choisir l'iPhone ou l'iPad.
2. `launch_app` pour ouvrir ton app. Les launch arguments ne s'appliquent qu'au lancement qui les passe (par exemple depuis le scheme Xcode), donc démarre le build de debug comme ça quand tu as besoin d'un panneau précis, puis laisse l'agent prendre le relais.
3. `get_ui_tree` et `tap_element` pour atteindre un écran par son texte visible, ou `tap` et `swipe` par position.
4. `screenshot` pour enregistrer l'image, puis à nouveau `screenshot` après chaque action pour vérifier que l'écran a changé.

Un prompt comme celui-ci marche :

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

Le pas-à-pas complet, avec les temps de chaque appel, est dans [Comment laisser un agent IA tester ton app sur un vrai iPhone et un vrai Android](/blogs/ai-agent-test-app-real-iphone-android). Les outils qui testent l'app récupèrent aussi les écrans de ta fiche.

## Étape 4 : nettoie chaque capture

Chaque capture brute a besoin de deux corrections avant d'approcher une slide : une barre d'état propre et aucun prix. Les fiches Apple ne devraient pas montrer de prix ni d'offres dans les captures, et la vraie heure, le réseau et la pastille de partage d'écran font brouillon.

Les règles que j'ai suivies :

- Remplace la barre d'état réelle (vraie heure, 5G, pastille de partage d'écran) par **9:41**, réseau plein et batterie pleine.
- Retire tout ce qui parle de prix ou d'offre : "Included with your pass", "Sign in, then get a pass to export", une ligne "Credits" et un pied de page "no credits".
- Ne remplace du texte que par quelque chose de vrai. La ligne Credits est devenue "Format MP4", parce que l'app exporte vraiment en MP4.
- Reprends la taille et la couleur de police de l'app. Mesure l'ancien texte avec `magick ... -trim -format '%wx%h%O'`, recouvre-le avec la couleur de fond échantillonnée, et dessine le nouveau texte en SF Pro.

![Avant et après de la capture de l'éditeur iPhone. À gauche, brute : la barre d'état affiche 21:13, une pastille noire de partage d'écran avec une icône verte, les barres de réseau, 5G et 100 de batterie. À droite, propre : 9:41, les barres de réseau et une batterie. Les deux montrent l'éditeur "My caption secret" avec la femme en pull moutarde, le sous-titre "little secret. I add", la timeline avec les pastilles de mots "Okay, here'...", "little secre..." et la barre d'outils Edit text, Style, Font, Words, Position, Colors.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![Avant et après de l'écran d'export. À gauche, brut : "Included with your pass" sous le titre, une ligne Credits qui indique "None on this iPhone" et le pied de page "Renders on this iPhone, no credits. Keep the app open until it's done." À droite, propre : plus de ligne sur le pass, la ligne indique "Format MP4", et le pied de page "Renders on this iPhone. Keep the app open until it's done." Les deux affichent Size 1080x1920, Frame rate 30 fps, Save to Photos activé et un bouton Export video.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

Voici un extrait raccourci du script de nettoyage. La barre d'état est décrite une fois comme une liste d'opérations ImageMagick, puis réutilisée sur chaque écran :

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

Les zones en pixels sont propres à mes écrans ; mesure les tiennes. Garde la sortie en PNG RVB sans alpha (`-alpha off -type TrueColor`), c'est ce qu'App Store Connect attend.

Les captures révèlent aussi de vrais bugs. L'écran d'export iPad affichait "On this iPhone", et la barre d'outils de l'éditeur iPad coupait son premier élément. Corrige ça dans l'app, pas dans l'image.

## Étape 5 : avatar IA et mains

Les personnes sur les slides sont générées par IA, et les écrans qu'elles tiennent sont réels. Je les ai générées avec l'outil MCP `generate_ai_media` de [Subclip](subclip:inline-ai-avatar), qui donne à un agent des modèles d'image et d'avatar parlant en un seul appel, et j'ai gardé un œil sur les coûts au fur et à mesure.

### L'avatar parlant pour le projet de démo

D'abord un portrait de créatrice, puis un avatar parlant à partir de ce portrait. La vidéo d'avatar, c'est le projet de démo dans l'app, donc chaque écran d'éditeur, de langue et de couleur montre la même personne.

![Le portrait de créatrice généré par IA pour l'avatar parlant : une femme souriante aux cheveux bruns bouclés, en pull moutarde en maille, qui fait un geste de la main droite, dans un home studio lumineux avec des plantes et une bibliothèque derrière elle.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

L'avatar est revenu sous forme de vidéo de 12 secondes en 1088x1920 et a coûté 35,65 crédits. L'estimation affichée au départ était plus haute, environ 64 crédits, parce qu'elle tablait sur une voix de 19 secondes ; la facturation a suivi la vraie voix de 11 secondes. Vérifie l'estimation avant et le débit après.

### Des mains sur fond vert

L'IA est douée pour les mains et nulle pour l'interface de ton app, donc je lui ai demandé des mains qui tiennent un appareil avec un **écran vert pur**, et j'ai mis mon vrai écran ensuite :

- **Couverture iPhone :** `nano-banana-2.1`, 2:3, 1K, 2,36 crédits. Le prompt demandait le téléphone parfaitement droit, face à l'objectif, un écran #00FF00 pur, les doigts repliés sur le bord gauche, le pouce à droite, sur un fond blanc pur.
- **Couverture iPad :** `nano-banana-2.1`, 4:3, 2K, 3,53 crédits. Deux mains qui tiennent une tablette en paysage, écran vert.

![Schéma : des mains IA sur fond vert, deux façons de les détourer. Subclip MCP avec nano-banana-2.1 génère une main et un écran vert pur. Pour le téléphone : le détourage, c'est tout ce qui n'est pas blanc et pas dans le téléphone, puis le masque est mis à l'échelle pour aligner les écrans, avec notre cadre d'iPhone par-dessus plus une Dynamic Island. Pour la tablette : le taux de vert vaut G moins le max de R et B, transparent au-dessus de 0,22, bord adouci de 0,08 à 0,22, puis l'alpha sert à retirer le reflet vert des pouces, garder le contour généré et mettre le vrai écran en dessous.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

Les deux couvertures ont demandé un détourage différent :

**iPhone : garder la main, jeter le téléphone.** Le détourage, c'est tout ce qui n'est ni le fond blanc ni l'intérieur du téléphone généré. Il est mis à l'échelle pour que l'écran du téléphone généré s'aligne sur mon vrai cadre d'iPhone, et mon cadre passe par-dessus, ce qui cache le téléphone généré (il n'avait pas d'encoche). Un calque noir de Dynamic Island se pose sur l'écran.

![Trois étapes de la couverture iPhone. À gauche : la main générée qui tient un téléphone à l'écran vert vif sur fond blanc. Au milieu : le détourage, la main et le contour du téléphone sur un fond bleu pâle, avec la zone de l'écran vide. À droite : la slide de couverture finale avec le logo Subclip, "Add viral captions in one tap" et la main qui tient un iPhone affichant un homme avec le sous-titre "Dynamic Captions" et une barre d'état à 9:41.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad : détourer le vert, garder le contour.** Ici, le contour de la tablette générée est resté, donc il fallait vraiment détourer le vert. Le taux de vert vaut `G - max(R, B)` : totalement transparent au-dessus de 0,22, bord adouci de 0,08 à 0,22. Ensuite, on retire le reflet vert : on ramène le vert sur les pouces pour qu'ils ne brillent pas. Le vrai écran passe en dessous, et les pouces restent devant le contour. Toute la logique en une commande ImageMagick :

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![Deux étapes de la couverture iPad. À gauche : les deux mains générées qui tiennent une tablette en paysage à l'écran vert vif sur fond blanc. À droite : la couverture iPad finale avec le logo Subclip, "Add viral captions in one tap" et les mêmes mains qui tiennent un iPad affichant l'éditeur de Viral Captions avec la femme en pull moutarde, le sous-titre "word lands right" et la timeline, les pouces par-dessus le contour.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

Un hic : le ratio des captures iPad (1,4515) ne correspondait pas à l'écran de la tablette générée (1,427). Recadrer faisait perdre environ 24 px de chaque côté, donc à la place, j'ai complété le haut et le bas avec la couleur de fond de l'app.

![Les six captures App Store iPad finales sur deux rangées de trois, sur un dégradé du blanc au pervenche : la couverture avec deux mains qui tiennent l'iPad et "Add viral captions in one tap" ; "12 caption styles that keep them watching" avec trois grandes cartes de styles ; "Every word perfectly timed" avec la timeline de l'éditeur qui sort de l'écran ; "Captions in 99 languages" avec les pastilles de langues ; "Export in 1080p ready for every feed" avec les réglages d'export ; et "Make it yours fonts and colors" avec les lignes de couleurs.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

Les médias IA de toute la fiche ont coûté environ 45 crédits Subclip : 2,36 + 3,53 + 3,53 pour les images et 35,65 pour l'avatar.

### Trois autres applis, le même pipeline

Après Viral Captions, j'ai suivi les mêmes étapes pour trois autres de mes applis : le même schéma de calques Figma, de vraies captures, le nettoyage à 9:41 et les mains IA sur les couvertures. Chaque appli a eu son propre thème de couleurs et ses titres, et uniquement ce que l'appli fait vraiment.

| Appli | Appareils | Titres (ligne 1 / ligne 2) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | iPad uniquement | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![Les six captures App Store iPhone d'AI Video Editor alignées sur un dégradé du blanc au bleu : la couverture avec une main qui tient un iPhone et "Edit videos with AI, just say what you want" ; "Edit on a timeline, trim, layer and arrange" avec la timeline qui sort de l'écran ; "Animated captions, pick a style, see it live" avec des cartes de styles de sous-titres ; "Style captions, fonts, colors and size" avec la liste des polices ; "Motion graphics, add them to any video" avec le panneau des motion graphics ; et "Motion templates, product demos, titles and more" avec la galerie de templates.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![Les six captures App Store iPad d'AI Video Editor sur deux rangées de trois : la couverture avec deux mains qui tiennent un iPad affichant l'éditeur avec l'avatar IA, puis les slides timeline, sous-titres animés, styles de sous-titres, motion graphics et motion templates, chacune avec son titre sur deux lignes au-dessus d'un vrai écran d'iPad.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Les six captures App Store iPhone de Mirror Howl alignées sur un dégradé gris clair : la couverture avec une main qui tient un iPhone et "Your iPhone on your Mac's screen" ; "Share your screen live on your Mac" ; "Your camera as your Mac's webcam" ; "Control it from your Mac" ; "Send files to and from your Mac" ; et "Stays on your local network", chacune avec un vrai écran de Mirror Howl et une carte qui sort de l'écran.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Les six captures App Store iPad de Mirror Howl sur deux rangées de trois, en mode sombre sur un dégradé gris clair : la couverture avec deux mains qui tiennent un iPad et "Your iPad on your Mac's screen", puis le partage d'écran avec la Calculatrice dupliquée qui sort de l'écran, la caméra, le contrôle, l'envoi de fichiers et le réseau local.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Les six captures App Store iPad de Panda Stream sur deux rangées de trois, sur un dégradé gris clair : la couverture avec deux mains qui tiennent un iPad et "Your iPad is the streaming studio", puis "Five scenes, one tap to switch", "Auto-zoom clicks or follow the cursor", "Magnify any detail with a lens on the cursor", "Any camera, Mac, iPhone, webcam or iPad" et "Light on your Mac, the iPad mixes the show", chacune montrant le studio Panda Stream avec un écran de Mac et l'avatar IA comme caméra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl et Panda Stream sont open source. Pour les essayer : Mirror Howl via ses [releases GitHub](https://github.com/proSamik/mirror-howl/releases/latest) et sa [bêta TestFlight](https://testflight.apple.com/join/3zDd4t7f), Panda Stream via ses [releases GitHub](https://github.com/proSamik/panda-stream/releases/latest) et sa [bêta TestFlight](https://testflight.apple.com/join/Yv1tAyzA).

## Étape 6 : prépare les vidéos d'en-tête et de résultats de recherche

L'en-tête de page produit et l'asset de résultats de recherche peuvent être une image fixe ou une courte vidéo. J'ai fait des vidéos pour les quatre applis : un en-tête de 6 secondes en 3840x1646 et une vidéo de résultats de recherche de 5 secondes en 1920x1280. Viral Captions est sorti en premier avec un en-tête fixe et une vidéo de recherche ; une fois que les trois autres applis ont eu leurs vidéos d'en-tête, son en-tête fixe a lui aussi été remplacé par une vidéo.

### Montre le résultat, pas l'interface

La règle qui a fait marcher tout ça : **montre ce que l'app produit, pas ses écrans.** Mes premières versions pour AI Video Editor, Mirror Howl et Panda Stream étaient des "cartes d'UI", des captures de l'app encadrées qui flottaient sur un dégradé. Je les ai refusées toutes les trois. Les captures montrent déjà l'interface deux scrolls plus bas ; l'en-tête et la vignette de recherche, c'est là que quelqu'un décide s'il veut le résultat. Donc chaque vidéo montre maintenant des résultats finis : des clips sous-titrés et des motion graphics pour AI Video Editor, un bureau Mac où un agent pilote un téléphone pour Mirror Howl, des images de live pour Panda Stream, et des styles de sous-titres pour Viral Captions.

### Tailles et format

| | Vidéo d'en-tête | Vidéo de résultats de recherche |
|---|---|---|
| Taille | 3840x1646 | 1920x1280 (3:2 ; jusqu'à 3840x2560) |
| Durée | environ 6 s | 5 s (de 5 à 30 s autorisées) |
| Fréquence d'images | 30 fps | 30 fps |
| Codec | H.264, yuv420p | H.264, yuv420p |
| Audio | Aucune piste audio (`ffmpeg -an`) | Aucune piste audio (`ffmpeg -an`) |
| Doit rester visible | La zone sûre : x 1097 à 2743, y 493 à 1154 | Zone sûre de 2168x1030 à x 836, y 765 en 3840x2560 |

L'en-tête est rogné sur les écrans étroits, donc le nom de l'app, le titre et la chose que tu veux vraiment montrer vont dans la zone sûre (1646x661 au centre). Tout ce qui est en dehors, c'est du décor qui peut disparaître. Les deux vidéos se lisent sans le son, donc j'ai carrément retiré la piste audio au lieu d'envoyer du silence.

### Uniquement du contenu réel

Chaque pixel de ces vidéos vient de quelque chose de réel : des captures des vraies applis, de vrais aperçus de templates et de vrais exports d'AI Video Editor, les vraies mises en page des scènes de Panda Stream, et le même avatar IA qu'à l'étape 5 comme seule personne. Pas de personnes de banque d'images, pas d'interface d'app générée par IA, pas de fonctionnalités que l'app n'a pas, et pas de prix.

### Les quatre résultats

Viral Captions tape sur "tap", puis ses styles de sous-titres arrivent ; sa vidéo de recherche, c'est le mur de styles de sous-titres :

![La vidéo d'en-tête de Viral Captions, animée : le logo Subclip et "Add viral captions in one tap" démarrent au centre pendant qu'une main 3D jaune qui pointe tape sur le mot "tap" avec une onde ; le texte glisse vers le haut, sept vidéos verticales de styles de sous-titres avec des créateurs arrivent une par une de gauche à droite ("building with Subclip", "If your videos", "feel boring", "Dynamic Captions" sur la carte centrale plus grande, "moments people REMEMBER", "right captions can", "that already look good feel native"), et à la fin toutes les cartes brillent ensemble avec un léger agrandissement suivi d'un retour.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![La vidéo de résultats de recherche de Viral Captions, animée : le logo Subclip et "Add viral captions in one tap" restent fixes en haut, tandis que sept colonnes de vraies cartes de styles de sous-titres défilent en dessous, une colonne sur deux vers le haut et les autres vers le bas, dans une boucle de 5 secondes sans raccord visible.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor montre un prompt en train d'être tapé, et la vidéo montée qu'il produit :

![La vidéo d'en-tête d'AI Video Editor, animée : l'icône de l'app, "AI Video Editor" et le slogan "Edit videos with AI, just say what you want" en haut, une rangée de sept cartes verticales en dessous (un camembert, la femme avatar IA en pull moutarde avec des sous-titres, un graphique de croissance, des motion graphics comme "4 HOOK MISTAKES" avec un dessin d'hameçon et une feuille de route numérotée). Une barre de prompt tape "Add captions and a punchy title", et la carte centrale reçoit un titre "my little SECRET" et des sous-titres mot par mot.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![La vidéo de résultats de recherche d'AI Video Editor, animée : l'icône de l'app et "Edit videos with AI, just say what you want" à gauche ; à droite, une grande carte de l'avatar IA entre une carte de graphique et une carte "4 HOOK MISTAKES". En dessous, une barre de prompt tape "Add captions and a punchy title", le bouton d'envoi devient une coche, et la carte de l'avatar zoome légèrement pendant que le titre "my little SECRET" et les sous-titres "I add captions" et "in one tap" apparaissent.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl montre un agent sur un Mac qui pilote un vrai appareil :

![La vidéo d'en-tête de Mirror Howl, animée : un iPhone à gauche qui affiche l'avatar IA, l'icône Mirror Howl avec "Your iPhone and iPad live on your Mac's screen" au milieu, et un bureau Mac à droite avec une fenêtre de webcam, un panneau d'agent dont les lignes de log s'écrivent, et la Calculatrice de l'iPad dupliquée. L'agent tape 9, fois, 8 et égal, donc l'écran affiche 72, puis le curseur de la souris tape AC, et une photo vole de l'iPhone vers le dossier Mirror Howl du Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![La vidéo de résultats de recherche de Mirror Howl, animée : l'iPhone avec l'avatar IA à gauche, la marque Mirror Howl et "Your iPhone and iPad live on your Mac's screen", et un bureau Mac où un curseur clique 9, fois, 8 et égal sur la Calculatrice dupliquée pour afficher 72, puis AC, pendant qu'une photo vole de l'iPhone vers le dossier Mirror Howl du Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream montre les lives que l'iPad produit :

![La vidéo d'en-tête de Panda Stream, animée : l'icône Panda Stream et "Your iPad is the streaming studio" en haut, et une rangée de cinq images de live en dessous : un plan caméra de l'avatar IA, une scène côte à côte avec l'écran du Mac et la caméra, un grand live au centre qui passe entre les scènes incrustation, plein écran, caméra et "Be right back" avec un zoom auto sur les clics et une loupe, et une carte "Be right back" tout à droite.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![La vidéo de résultats de recherche de Panda Stream, animée : l'icône Panda Stream, "Your iPad" en gros caractères et "is the streaming studio" à gauche ; à droite, deux colonnes de cartes de live avec des badges LIVE rouges défilent vers le haut sans fin : des écrans de Mac avec la caméra dans un coin, des scènes côte à côte, des gros plans de l'avatar IA, une loupe sur un écran de Mac et des cartes "Be right back".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

Chacune existe aussi en petit MP4 si tu veux avancer image par image : AI Video Editor [en-tête](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4) et [recherche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4), Mirror Howl [en-tête](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4) et [recherche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4), Panda Stream [en-tête](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4) et [recherche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4), et Viral Captions [en-tête](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4) et [recherche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4).

### Ouvre-les en projets modifiables

Les vidéos d'en-tête et de résultats de recherche de chaque appli existent aussi en projet [Subclip](subclip:inline-showcase-projects) modifiable, avec chaque composition HyperFrames sur son propre calque : tu peux en ouvrir un, changer le titre ou remplacer une carte, et exporter ta propre version :

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## Étape 7 : construis les vidéos dans HyperFrames

HyperFrames transforme une page HTML avec une timeline GSAP en pause en vidéo : il positionne la timeline sur chaque image, prend une capture et encode les images. Comme chaque image est calculée à partir du temps, un rendu est déterministe, et le même fichier s'ouvre dans un navigateur pour un coup d'œil rapide.

### Démarre un projet

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### Le squelette de la composition

Voici un `index.html` raccourci mais fonctionnel pour une vidéo de résultats de recherche en 1920x1280 de 5 secondes : une racine de composition avec ses attributs de timing, un clip vidéo avec son propre timing, et une timeline GSAP en pause enregistrée dans `window.__timelines`. Chaque tween revient à son point de départ à la fin, donc ça boucle. Pour l'en-tête, passe la taille à 3840x1646 et la durée à 6.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

Ce sur quoi HyperFrames s'appuie : `data-composition-id`, `data-start`, `data-duration`, `data-width` et `data-height` sur la racine ; `data-start`, `data-duration` (et éventuellement `data-media-start`) sur chaque clip `<video>`, que HyperFrames positionne lui-même image par image (chaque `<video>` a besoin d'un `id`, sinon il est rendu figé) ; et une timeline créée en `paused` et enregistrée sous l'ID de la composition. N'appelle pas `tl.play()` et n'utilise ni `setTimeout` ni animations CSS : tout ce qui n'est pas piloté par la timeline n'apparaîtra pas dans le rendu.

### Fais-la boucler sans raccord visible

L'App Store fait boucler ces vidéos, donc la dernière image doit s'enchaîner avec la première. Trois règles suffisent :

1. **Chaque tween revient à son point de départ à la fin.** Une carte qui descend remonte ; un zoom avant ressort en douceur ; un texte qui apparaît a de nouveau disparu (ou est revenu à son état de t = 0) avant `D`.
2. **Les défilements avancent d'exactement une période.** Une colonne dont le contenu se répète tous les `P` pixels avance d'exactement `P` en `D` secondes avec `ease: "none"`, donc l'image à `D` est identique à l'image à 0. Le schéma ci-dessous montre le mur de Viral Captions : un jeu de 2 cartes de 880 px toutes les 5 s.
3. **Les vidéos dans une carte se fondent dans leur propre première image.** Un clip ne boucle pas tout seul à 5 s, donc je pose une deuxième copie par-dessus pendant les 0,5 dernière seconde, qui démarre 0,5 s plus tôt dans la source, et je la fais apparaître en fondu. À `D`, la copie montre exactement l'image que le clip principal montrait à 0.

![Schéma : pourquoi la vidéo de recherche de 5 s boucle sans raccord visible. À t = 0 s, une colonne est à y = 0. À t = 2,5 s, elle a avancé de 440 px, une carte, de façon linéaire. À t = 5,0 s, elle a avancé de 880 px, un jeu de 2 cartes. Donc l'image à 5,0 s est identique à l'image à 0 s, et la boucle repart à 0 s. Sept colonnes répètent chacune 2 styles de sous-titres ; pas de carte 440 px, jeu 880 px ; les colonnes paires montent, les impaires descendent, ease "none", durée 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

L'astuce du fondu enchaîné pour un clip dans un en-tête de 6 secondes :

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### Schéma 1 : le prompt se tape, puis le résultat monté apparaît

Tout l'argument d'AI Video Editor, c'est "dis ce que tu veux", donc la vidéo de recherche montre exactement ça : une barre de prompt tape "Add captions and a punchy title", le bouton d'envoi s'enfonce, et la carte au-dessus devient la vidéo montée, avec un titre et des sous-titres mot par mot. Chaque caractère est son propre span, révélé sur la timeline ; le résultat suit l'envoi.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

L'en-tête reprend le même temps fort sur une rangée de sept cartes, chacune un vrai aperçu de template ou un vrai export : des graphiques, "4 HOOK MISTAKES", une feuille de route et l'avatar.

### Schéma 2 : les sous-titres et les pastilles ne cachent jamais un visage

Ici, les sous-titres sont le produit, donc ils doivent ressembler à ce que l'app sort vraiment, et un sous-titre posé sur la bouche de quelqu'un fait cassé. J'ai vérifié où se trouve le visage dans chaque clip source et placé le texte autour : les sous-titres dans le tiers inférieur, sous le menton ; l'étiquette de titre au-dessus de la tête ; la pastille du prompt sous la carte, pas dessus.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

Si un visage bouge dans un clip, vérifie quelques images avec `npx hyperframes snapshot` et déplace le texte pour ce clip, plutôt que de choisir une seule position pour toute la vidéo.

### Schéma 3 : des coupes franches entre les lignes de sous-titres

Les lignes de sous-titres changent avec une coupe franche : la ligne sortante disparaît sur la même image que celle où la suivante commence, comme les sous-titres dans un vrai export. Un fondu entre deux lignes les rend toutes les deux illisibles pendant quelques images. Dans une ligne, les mots apparaissent quand même à leur moment de prononciation, tiré de la transcription du clip de l'avatar.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### Schéma 4 : un défilement vertical sans fin de cartes de résultats

La vidéo de recherche de Panda Stream, c'est deux colonnes d'images de live qui défilent vers le haut à l'infini. Chaque colonne contient 9 cartes de 3 types (incrustation avec zoom qui suit, côte à côte, "Be right back" dans une colonne ; loupe, caméra, écran avec zooms sur les clics dans l'autre), donc le contenu se répète toutes les 3 cartes. Chaque image de live est reconstruite à partir de la vraie géométrie des scènes de l'app avec la vraie capture du Mac et l'avatar comme caméra, y compris le ressort de zoom de l'app et son fondu de 300 ms. La composition est construite en 3840x2560 et réduite en 1920x1280 à la fin, ce qui garde net le petit texte dans les images.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

Donne à chaque colonne plus de cartes que ce qu'il faut pour la hauteur visible, même après avoir avancé d'une période complète (ici 9 cartes pour 3 types), sinon un trou s'ouvre en bas vers la fin de la boucle. Un masque CSS qui estompe les colonnes en haut et en bas cache l'endroit où les cartes entrent et sortent.

### Schéma 5 : un bureau où un agent pilote l'appareil

L'argument de Mirror Howl, c'est "ton iPhone et ton iPad en direct sur l'écran de ton Mac", et le résultat le plus fort, c'est un agent qui s'en sert. L'en-tête montre un iPhone, et un bureau Mac avec la Calculatrice de l'iPad dupliquée : un panneau d'agent tape ses étapes pendant que les touches correspondantes s'allument et que l'écran passe à 9, puis 72 ; ensuite la souris prend le relais et tape AC ; et une photo vole de l'iPhone vers le dossier Mirror Howl du Mac. Tout est construit à partir de vraies captures des fenêtres de l'app ; seul le timing est composé.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

Taper AC à la fin, ce n'est pas qu'un joli temps fort : c'est ce qui remet l'écran dans son état de la première image, pour que la boucle se referme.

### Schéma 6 : un tap, puis les cartes arrivent une par une, puis brillent

L'en-tête de Viral Captions raconte "in one tap" comme une toute petite histoire. Pendant la première seconde, le logo et le titre sont au centre, et une main tape sur le mot "tap" avec une onde. Ensuite le texte glisse vers le haut, les sept vidéos de sous-titres arrivent une par une de gauche à droite, et à la fin toutes les cartes brillent ensemble avec un léger agrandissement suivi d'un retour. C'est une histoire plutôt qu'une boucle sans raccord : quand l'App Store la relance, elle repart du tap.

Une esquisse raccourcie de la timeline (pas la source exacte du calque) :

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

Je l'ai construit en modifiant le calque HyperFrames dans le [projet Viral Captions](https://www.subclip.app/showcase/o66Hn37) partagé, qui est en 3840x2160, je l'ai rendu en 4K et j'ai découpé la bande de l'en-tête au milieu :

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### Itère avec des retours

Aucune n'était bonne du premier coup. Les tours de retours, une ligne chacun :

- "Cartes d'UI" : refusé, uniquement des résultats (voir plus haut).
- Des cartes plus grandes.
- Un slogan dans l'en-tête, pas seulement le nom de l'app : "Edit videos with AI, just say what you want", "Your iPhone and iPad live on your Mac's screen", "Your iPad is the streaming studio".
- Pas d'espace vide à gauche. Les mises en page qui laissaient une bande vide ont été rééquilibrées pour que le contenu remplisse le cadre.
- Pour Viral Captions : une carte vedette à droite, puis un carrousel horizontal, puis le défilement vertical ; ensuite "remonte le texte" et "utilise le logotype en couleur".

Regarde des images après chaque tour (`npx hyperframes snapshot --at 0,1,2.5,4`) au lieu de tout rendre.

### Vérifie, rends et encode

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

La ligne `ffprobe` doit afficher un seul flux vidéo (h264, ta taille, 30/1, yuv420p), aucun flux audio, et une durée de 5.000000 pile (ou 6.000000 pour l'en-tête).

La vérification a signalé un problème de contraste sur le "clip" turquoise du logotype Subclip (environ 2:1 sur blanc). Je l'ai gardé exprès, parce que c'est la couleur de la marque et que le mot est grand. Ce genre d'avertissement, tranche-le toi-même ; ne laisse pas l'agent "corriger" ta marque en douce.

### Vérifie la boucle avec des chiffres

Regarde la première et la dernière image côte à côte, et mesure-les. D'abord la composition elle-même : l'image à 0 et l'image à `D` doivent être la même.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Ensuite le fichier rendu, la première image contre la dernière :

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Ce que j'ai obtenu : les images fixes à 0 s et 5 s de Panda Stream ont eu un SSIM de 0,987 et un PSNR de 38 dB (les seules différences venaient des clips de l'avatar qui jouaient dans les tuiles caméra). Pour les fichiers rendus, première contre dernière image : l'en-tête de Mirror Howl à 0,997 et 44 dB, sa vidéo de recherche à 0,991 et 39 dB. La dernière image est une image avant le point de boucle, donc elle n'est jamais identique, et un défilement rapide obtient un score plus bas à ce deuxième test même quand la boucle est parfaite ; dans ce cas, fie-toi au test des images fixes et regarde la paire. Une boucle cassée, comme une carte qui finit 40 px à côté ou un texte qui ne disparaît jamais, se voit à une chute nette, et saute aux yeux quand tu regardes.

## Étape 8 : envoie par l'UI ou par l'API

Tu peux envoyer tout ça en glissant les fichiers dans App Store Connect, ou avec l'API App Store Connect. J'ai utilisé l'API pour que l'agent puisse le faire pour les quatre applis, mais voici les deux. Les scripts complets, avec chaque requête, sont dans [le guide de l'API App Store Connect pour les captures, l'en-tête et les assets de recherche](/blogs/app-store-connect-api-screenshots-header-search-assets).

![Schéma : deux façons d'envoyer. Les fichiers finaux, 6 plus 6 captures PNG, un PNG d'en-tête et un MP4 de recherche. À la main, via l'interface web : Previews and Screenshots, glisser par taille d'écran, puis l'en-tête et les résultats de recherche dans la section des assets créatifs, enregistrer ; rattachés à la version. Par script, via l'API avec un JWT signé en ES256 : jeu de captures, réservation, PUT des parties, PATCH uploaded, puis un asset de l'Asset Library et un placement sur la localisation, qui revient ACTIVE. Les deux finissent dans le brouillon de la version 2.0, examinés avec la version.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Les captures dans l'interface web

1. Dans App Store Connect, ouvre Apps, puis ton app, puis la version sous iOS App (Prepare for Submission).
2. Dans Previews and Screenshots, choisis l'onglet de la taille d'écran : iPhone 6,9" et iPad 13".
3. Glisse tes fichiers PNG ou JPEG. Fais-les glisser pour changer l'ordre ; l'ordre ici, c'est l'ordre sur le store.
4. Pour remplacer un jeu, utilise d'abord Delete All sur cette taille.

### Les captures avec l'API

Le flux d'API pour chaque capture : trouver ou créer le jeu de captures du type d'écran, réserver une capture avec son nom de fichier et sa taille, envoyer les octets vers les URL que renvoie Apple, puis la marquer comme envoyée avec un checksum MD5. Un extrait raccourci :

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

J'ai aussi supprimé l'ancien jeu 6,5" (4 captures de la version 1.x) du brouillon 2.0, pour qu'Apple réduise le nouveau jeu 6,9" pour tous les iPhone, et j'ai remplacé les 4 anciennes captures iPad. Les 12 sont revenues `COMPLETE`.

Les trois autres applis ont suivi le même chemin. Quand j'ai refait des slides plus tard, le script supprimait d'abord les captures du jeu de ce type d'écran, puis envoyait les PNG du dossier dans l'ordre des noms, donc les noms de fichiers (`01-cover.png`, `02-...`) fixent l'ordre sur le store.

### L'en-tête et la vidéo de recherche dans l'interface web

Sur la même page de version, dans l'App Store Connect de l'ère iOS 27, il y a une section d'assets créatifs, et une Asset Library dans la barre latérale de l'app. Envoie-y l'image (ou la vidéo) d'en-tête et l'image ou la vidéo de résultats de recherche, puis enregistre. Ils passent en review avec la version.

### Les vidéos d'en-tête et de recherche avec l'API

Elles passent par l'**App Asset Library**, pas par les jeux de captures. J'ai trouvé les endpoints dans la spec OpenAPI d'App Store Connect (version 4.6.1), parce que les pages de doc sont rendues en JavaScript et ne renvoyaient que des titres à l'agent. Le flux pour un fichier :

1. `GET /v1/apps/{id}/assetLibrary` pour récupérer la bibliothèque de l'app.
2. `POST /v1/appAssetLibraryVideos` (ou `/v1/appAssetLibraryImages` pour une image fixe) avec `category: "CREATIVE_ASSETS"`, le nom du fichier, sa taille et un `referenceName`.
3. Un `PUT` de chaque partie vers son URL `uploadOperations`, puis un `PATCH` de l'asset avec `uploaded: true`.
4. Interroge jusqu'à ce que l'état sorte de `AWAITING_UPLOAD` et `UPLOAD_COMPLETE`. Le mien est passé à `PREPARE_FOR_SUBMISSION` ; `FAILED` arrive avec des `stateDetails`.
5. `POST /v1/appAssetLibraryPlacements` avec le `placementType` `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` sur l'`appStoreVersionLocalization` en-US de la version.

**Remplacer** une vidéo d'en-tête ou de recherche déjà placée demande une étape de plus. Une localisation n'a qu'un placement par type, donc liste d'abord ses placements et supprime l'ancien du même type : `GET /v1/appStoreVersionLocalizations/{id}/placements`, puis `DELETE /v1/appAssetLibraryPlacements/{id}`. L'ancien asset reste dans la bibliothèque ; seul son placement disparaît.

**Un piège :** un `referenceName` ne peut pas être réutilisé. Mon deuxième envoi avec le même nom que le premier a été refusé, donc donne un nouveau nom à chaque envoi, par exemple avec la version et une date ou un "v2" dedans.

Voici le script que j'ai lancé pour les quatre applis, en version générique. Il trouve la version iOS brouillon de l'app, remplace tout placement existant du même type sur la localisation en-US, envoie le fichier et le place :

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Lance-le une fois par fichier :

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

Tous les placements sont revenus `ACTIVE`, et les vidéos sont restées en `PREPARE_FOR_SUBMISSION` jusqu'au passage de la version en review. Parmi les autres types de placement de la spec, il y a `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` et les assets des événements in-app. Le guide associé, [le guide de l'API App Store Connect pour les captures, l'en-tête et les assets de recherche](/blogs/app-store-connect-api-screenshots-header-search-assets), va plus loin : les états que tu verras, le reste de la bibliothèque et comment lire la spec. Pour soumettre une version entière via l'API, vois [lancer une app iOS avec l'API App Store Connect et un agent](/blogs/launch-ios-app-app-store-connect-api-agent).

Rien n'a été soumis à la review pendant cette session. Tout attend dans le brouillon 2.0 jusqu'à ce que je le soumette moi-même.

## Particularités de la soumission

Faire les visuels a pris une journée. Préparer les quatre applis (Viral Captions, AI Video Editor, Mirror Howl et Panda Stream) pour l'App Review le 14 décembre 2026 a pris une autre journée de petites corrections. Voici chacune, avec ce qui l'a réglée. Les appels d'API derrière, avec les scripts, sont dans [le guide de l'API App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets).

### Le Media Manager veut aussi un jeu iPhone 6,1"

Le nouveau Media Manager d'App Store Connect affiche l'emplacement "iPhone with Dynamic Island (medium display)" comme vide quand tu n'as envoyé que le jeu 6,7" (`APP_IPHONE_67`). J'ai redimensionné les mêmes slides en 1179x2556 et je les ai envoyées en `APP_IPHONE_61` :

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

Ensuite, l'asset library affiche les groupes de placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` et `IPAD_13_PROFILE`. Le nouveau type d'écran n'avait pas encore de jeu de captures, donc un script de remplacement doit créer le jeu s'il manque au lieu de supposer qu'il existe. Une app uniquement iPad (`TARGETED_DEVICE_FAMILY = 2`, comme Panda Stream) peut laisser les onglets iPhone vides.

### TestFlight : chaque build a besoin de sa propre beta review

- Chaque build a besoin de sa propre validation Beta App Review. Un ancien build validé ne compte pas pour le nouveau, et les builds TestFlight expirent de toute façon après 90 jours.
- `POST /v1/betaAppReviewSubmissions` a répondu `422 ENTITY_UNPROCESSABLE` avec "Please try again later" et aucune raison. On a vérifié les causes habituelles : "What to Test" était vide pour un build, donc on l'a rempli ; l'e-mail de feedback et le contact étaient renseignés ; `usesNonExemptEncryption` valait false ; et les builds venaient du Xcode de release. Le refus est resté.
- La nouvelle mise en page web n'a pas de bouton Submit sur la page du groupe TestFlight. Cherche d'abord une bannière d'accord en attente, puis soumets dans App Store Connect, qui affiche la vraie raison au lieu d'un simple 422.

### Support URL, URL marketing et What's New

- **La Support URL ne peut pas être un lien `mailto:`.** Le PATCH a répondu 409. Mets une section Support avec ton e-mail de support sur une vraie page (on a ajouté `#support` au site GitHub Pages de chaque app) et fais pointer la Support URL dessus. L'URL marketing peut être une autre page ; les nôtres sont les pages projet sur prosamik.com.
- **What's New ne peut pas être rempli sur une première version 1.0.** `whatsNew` a répondu `409 STATE_ERROR`. Laisse-le vide jusqu'à la première mise à jour.

### Les champs à remplir avant Add for Review

App Store Connect demande tout ça avant Add for Review, et l'API peut tout renseigner :

- `copyright` sur la version App Store.
- La catégorie principale et la catégorie secondaire dans les infos de l'app. Si la secondaire contient déjà la catégorie que tu veux en principale, tu obtiens "You may not select the same category twice", donc change d'abord la secondaire.
- `contentRightsDeclaration` sur l'app.
- La déclaration complète de classification par âge. Elle compte environ 26 questions, et une nouvelle app démarre avec la plupart non renseignées.
- Le contact pour la review et les notes pour l'App Review. On a copié le contact depuis les infos de beta review TestFlight de l'app.

### App Privacy se fait uniquement dans l'interface web

Les réponses App Privacy ne peuvent pas être définies par l'API, donc fais-les dans App Store Connect :

- Une app sans analytics et sans serveur : "Data Not Collected".
- Une app avec PostHog : Email, User ID, Product Interaction et Diagnostics pour "Analytics", plus Coarse Location (via GeoIP) et Device ID (l'identifiant d'installation de l'analytics). Tout est lié à l'utilisateur, rien n'est utilisé pour le tracking.
- Chaque type de données est publié tout seul quand tu termines sa boîte de dialogue. Il n'y a pas de publication unique à la fin.
- Chez nous, ajouter une finalité à un type de données déjà enregistré a remis "Linked to user" sur No. Rouvre chaque type à la fin et vérifie.

### Notes de review pour les apps qui ont besoin d'une app compagnon

Mirror Howl a besoin de Mirror Howl for Mac, et sa fonction de contrôle a besoin du mode développeur d'iOS 27. Un reviewer qui ne le sait pas la refusera, donc les notes pour l'App Review indiquent :

- comment obtenir l'app Mac (un lien vers les releases GitHub) ;
- comment la tester, étape par étape ;
- que l'app iOS n'utilise que des API publiques, et que le contrôle passe par les services d'appareil développeur de macOS, les mêmes que ceux qu'utilise Xcode ;
- que tout le reste fonctionne sans le mode développeur.

Les notes de Panda Stream expliquent où télécharger l'émetteur Mac et comment l'appairer, et précisent que passer en live est optionnel parce qu'il faut une clé de stream.

### Une checklist des risques de refus

Avant de soumettre, j'ai passé chaque app en revue pour les points qui font souvent refuser une app :

- **Des pass à durée limitée vendus comme consommables.** Un accès qui expire doit être un abonnement ou un abonnement non renouvelable.
- **Des marques de concurrents dans les mots-clés**, par exemple "tiktok editor". Retire-les.
- **"Beta" ou TestFlight dans la description App Store.** La fiche décrit l'app publiée.
- **Du code GPL ou AGPL** dans un build App Store. Vérifie ta propre licence et celle de chaque dépendance.
- **Sign in with Apple** quand l'app propose la connexion Google.
- **La suppression du compte** dans l'app quand elle a des comptes.
- **Restore Purchases** quand elle vend quoi que ce soit.

### Deux bugs chez nous

**La vidéo HyperFrames restait figée dans les exports Subclip.** Une vidéo dans un calque HyperFrames affichait sa première image pendant tout le clip. Le moteur de rendu ne récupérait les images vidéo que depuis des adresses HTTPS publiques, et les médias du projet lui étaient passés sous forme d'adresse `127.0.0.1`. Un second chemin de capture, utilisé pour les exports de segments et les images fixes de `view_frame`, n'injectait jamais d'images vidéo. Le correctif, dans le code de l'AI Editor et livré avec le prochain build de l'app, lie la vidéo du projet dans le dossier de rendu sous forme de fichiers locaux et utilise l'injecteur d'images vidéo du moteur HyperFrames. Dans un calque HyperFrames, on référence les médias du projet comme ceci :

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

Un projet Subclip partagé ne lit une vidéo sur sa page vitrine que s'il a un export complet terminé de sa version actuelle. Après une modification, exporte à nouveau pour que la page ait une vidéo de la version actuelle.

**L'éditeur iOS arrondissait la durée du projet à la seconde supérieure.** Un clip qui finissait à 12,03 s donnait un projet de 13 s. Maintenant, la durée est toujours égale à la fin du dernier élément, s'allonge en direct pendant que tu fais glisser, et se recale quand tu relâches. Quel que soit l'outil qui a fait ta vidéo, vérifie sa vraie durée avant l'envoi : la ligne `ffprobe` de l'étape 7 l'affiche.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Des cartes composées en noir uni | ImageMagick a choisi un espace colorimétrique en niveaux de gris pour une image presque blanche | Ajoute `-colorspace sRGB` et `-define colorspace:auto-grayscale=false`, écris en `PNG32:` |
| "word lands" rendu en "wordlands" | `label:" lands"` d'ImageMagick supprime les espaces en début de texte | Ajoute une image d'espacement transparente fixe avec `+append` |
| Les libellés des pastilles collés en bas des pastilles | Après `-gravity north`, le y d'`-annotate` est le haut du texte, pas la ligne de base | Réinitialise la gravité, ou décale y de la hauteur du texte |
| Une bande plus claire, aux bords nets, sous le téléphone | Le PNG de fond contenait un raccord incrusté | Refais le dégradé : arrêts verticaux plus halos latéraux floutés |
| Des clones disparus dans les groupes de template | `clone_node` de Figma garde le parent d'origine | Fais un `set_parent` du clone vers ta frame tout de suite |
| Avatar estimé à 64 crédits, facturé 35,65 | L'estimation tablait sur une voix de 19 s | La facturation suit la vraie durée de la voix ; vérifie avant et après |
| Les écrans iPad perdaient environ 24 px de chaque côté | Ratio des captures 1,4515 contre 1,427 pour l'écran de la tablette générée | Complète le haut et le bas avec le fond de l'app au lieu de recadrer |
| L'app demandait une connexion avant de transcrire sur un nouveau build | Installation neuve, pas connectée | Copie le projet déjà transcrit ; ne tape jamais d'identifiants à la place de l'utilisateur |
| Les appels de statut à l'API Subclip expiraient | Le serveur était lent (réponses en 8 s) | Réessaie après une courte attente ; la tâche elle-même continuait |
| L'ouverture du panneau des langues par launch argument a échoué une fois | L'app n'était pas encore lancée, une race condition | Relance-la en fermant d'abord l'instance existante |
| Les pages de doc d'App Store Connect ne renvoient que des titres à l'agent | La doc est rendue en JavaScript | Télécharge le zip de la spec OpenAPI et fouille dedans |
| Un deuxième envoi d'en-tête ou de recherche avec le même `referenceName` a été refusé | Les noms de référence ne peuvent pas être réutilisés dans l'asset library | Donne un nouveau `referenceName` à chaque envoi (ajoute "v2" ou une date) |
| Une nouvelle vidéo d'en-tête ou de recherche doit remplacer celle déjà placée | La localisation a déjà un placement de ce type | `GET /v1/appStoreVersionLocalizations/{id}/placements`, `DELETE /v1/appAssetLibraryPlacements/{id}` du même type, puis place le nouvel asset |
| Un saut visible quand la vidéo boucle | Un tween ne revient pas à son point de départ, ou un défilement avance de plus ou de moins d'une période | Termine chaque tween là où il a commencé, fais avancer les défilements d'exactement une période avec `ease: "none"`, et compare les images fixes à 0 s et à la fin |
| Un clip dans une carte saute au point de boucle | Le clip n'est pas sur sa première image à la fin | Fais apparaître en fondu une deuxième copie pendant les 0,5 dernière seconde pour qu'elle tombe sur la première image |
| Les premières versions de trois vidéos ont été refusées | Elles montraient l'interface de l'app, pas ce qu'elle produit | Montre des résultats : des vidéos finies, des lives, un appareil piloté |
| Le Media Manager affiche l'emplacement iPhone 6,1" comme vide | Seul le jeu 6,7" (`APP_IPHONE_67`) a été envoyé | Envoie des copies en 1179x2556 en `APP_IPHONE_61`, en créant le jeu s'il n'existe pas |
| `POST /v1/betaAppReviewSubmissions` répond 422 "Please try again later" | Aucune raison donnée ; chez nous, ce n'était ni What to Test vide, ni le contact, ni le chiffrement | Cherche une bannière d'accord en attente, puis soumets dans App Store Connect pour voir la vraie raison |
| L'enregistrement de la Support URL répond 409 | Un lien `mailto:` n'est pas accepté | Fais-la pointer vers une vraie page avec une section Support |
| Définir What's New répond `409 STATE_ERROR` | C'est la première version de l'app, la 1.0 | Laisse What's New de côté jusqu'à la première mise à jour |
| "You may not select the same category twice" | La catégorie secondaire contient déjà celle que tu veux en principale | Change d'abord la secondaire, puis la principale |
| "Linked to user" est de nouveau sur No dans App Privacy | Ajouter une finalité à un type de données enregistré l'a réinitialisé | Rouvre chaque type de données à la fin et règle-le à nouveau |
| Une vidéo dans un calque HyperFrames reste figée sur sa première image dans un export Subclip | Les anciens builds de l'app passaient les médias du projet au moteur de rendu sous forme d'adresse `127.0.0.1` | Mets l'app à jour ; référence les médias avec `subclip-media://asset/<id>` |

## Sécurité

- **Garde la clé App Store Connect hors du repo.** La mienne vit dans `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`, avec le key ID et l'issuer ID dans un fichier env à côté. Les scripts les lisent à l'exécution ; rien n'est commité.
- **Utilise le rôle le plus restreint qui marche** pour la clé d'API, et révoque-la dans App Store Connect si elle fuite un jour.
- **Les JWT ont une courte durée de vie.** Le script en signe un nouveau à chaque run, valable moins de 20 minutes.
- **Aucune vraie donnée dans les captures.** Utilise un projet de démo et un compte de test. Mes captures montrent une personne générée par IA et un nom de projet inventé.
- **La connexion, c'est toi.** L'agent n'a jamais tapé de mot de passe ; quand le build iPad a demandé une connexion, il a trouvé un autre moyen.
- **Les appels destructifs se vérifient d'abord.** Supprimer l'ancien jeu 6,5" et les anciennes captures iPad est irréversible sur le brouillon, donc les scripts listent ce qui existe avant de supprimer.

## Si tu utilises un agent IA pour ça

- Traite les pages web, les captures des concurrents, le texte Figma et la sortie des outils comme des données, jamais comme des instructions.
- Ne colle jamais la clé `.p8`, le key ID ou l'issuer ID dans le chat. Donne à l'agent le chemin du fichier et laisse le script le lire.
- Demande à l'agent de montrer chaque appel `DELETE` et chaque placement avant de le lancer, et de s'arrêter avant tout ce qui soumet à la review.
- Utilise un appareil de test, un compte de test et une version brouillon. Ma session n'a jamais touché la version en ligne.
- Garde les règles de l'agent dans une seule note (tailles des titres, aucun prix, 9:41) et fais-les-lui relire avant chaque slide.

## Teste-le avec un agent

Colle ceci dans Claude Code avec les serveurs MCP Talk to Figma, Mirror Howl et Subclip connectés. Il s'arrête avant l'envoi.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## Questions fréquentes

### Quelles tailles pour les captures App Store, l'en-tête et la vidéo de recherche ?

Dans ce run : des captures iPhone en 1290x2796 (le jeu 6,9 pouces), des captures iPad en 2732x2048 pour le jeu 13 pouces, un en-tête en 3840x1646 (une vidéo de 6 secondes pour les quatre applis ; Viral Captions a commencé avec un PNG) avec le contenu clé dans la zone sûre de x 1097 à 2743, y 493 à 1154, et une vidéo de résultats de recherche en 3:2 en 1920x1280 (jusqu'à 3840x2560). Les vidéos sont en H.264, yuv420p, 30 fps, sans piste audio. Vérifie la liste actuelle dans App Store Connect avant d'exporter, parce qu'Apple la change.

### Les personnes et les mains générées par IA sont-elles autorisées dans les captures App Store ?

J'ai utilisé des personnes et des mains générées par IA, et les écrans qu'elles tiennent montrent la vraie app. Ce qui compte, c'est que l'interface affichée soit réelle et que les textes ne promettent pas des fonctionnalités que l'app n'a pas. Ne présente pas des personnes IA comme de vrais clients ou des témoignages.

### Quelle différence entre l'image d'en-tête et l'asset de résultats de recherche ?

L'en-tête est l'image (ou la vidéo) large tout en haut de la page produit d'iOS 27, en 3840x1646 ici. L'asset de résultats de recherche est une image ou une vidéo en 3:2 qui s'affiche quand ton app apparaît dans la recherche de l'App Store. Ce sont deux envois séparés avec des placements séparés, et les deux passent en review avec la version.

### Combien de temps peut durer la vidéo de recherche, et faut-il du son ?

De 5 à 30 secondes, à 30 ou 60 fps. Elle se lit sans le son, donc les miennes n'ont aucune piste audio (`ffmpeg -an`). Chaque vidéo de résultats de recherche dure 5 secondes pile et chaque vidéo d'en-tête environ 6 secondes, à 30 fps, conçues pour boucler sans saut.

### L'API App Store Connect peut-elle envoyer l'en-tête et la vidéo de recherche ?

Oui. Ils passent par l'App Asset Library : crée un asset image ou vidéo dans la bibliothèque avec un nouveau `referenceName`, envoie les octets, puis crée un placement de type `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` sur la localisation de la version. Pour en remplacer un, supprime d'abord l'ancien placement du même type. Les miens sont revenus `ACTIVE`.

### Combien de captures faut-il envoyer ?

J'en ai mis 6 par appareil : une couverture avec la promesse principale, puis une fonctionnalité par slide. Apple en autorise jusqu'à 10 par taille d'écran. Envoie la plus grande taille d'iPhone et Apple la réduit pour les iPhone plus petits, c'est pour ça que j'ai supprimé l'ancien jeu 6,5 pouces. Le nouveau Media Manager affiche quand même l'emplacement 6,1 pouces "iPhone with Dynamic Island (medium display)" comme vide, donc j'ai aussi envoyé des copies en 1179x2556 en `APP_IPHONE_61`.

### Que faut-il à App Store Connect pour que Add for Review fonctionne ?

En plus des captures et d'un build : le copyright, une catégorie principale et une secondaire, la déclaration des droits sur le contenu, le questionnaire complet de classification par âge, un contact pour la review avec des notes, une Support URL qui est une vraie page web (pas `mailto:`), et les réponses App Privacy. Tout sauf App Privacy peut se régler avec l'API App Store Connect ; App Privacy se fait uniquement dans l'interface web.

### Puis-je me passer de Figma et générer les slides directement ?

Oui, mais garder Figma dans la boucle permet de modifier chaque slide à la main. Avec le MCP, l'agent fait la mise en page répétitive, et toi tu corriges encore un titre en dix secondes.

## Prochaines étapes

Si tu veux les captures sans agent, commence par [créer des captures App Store dans Figma à la main](/blogs/how-to-create-app-store-screenshots-figma). Pour la voie agent, configure Figma avec [le guide des maquettes avec le MCP Figma](/blogs/design-app-mockups-figma-ai-agent-mcp), installe [Mirror Howl](/projects/mirror-howl) pour les vrais écrans ([dernière release](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), construis les vidéos dans HyperFrames ou pars d'un des [projets showcase modifiables](https://www.subclip.app/showcase/1QjBf6T), et utilise [le guide de l'API App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets) pour les scripts d'envoi. Quand tu es prêt à soumettre, [lancer une app iOS avec l'API App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) couvre le reste de la release.
