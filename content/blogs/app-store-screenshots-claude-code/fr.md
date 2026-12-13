---
title: Comment j'ai fait mes captures App Store, l'en-tête et la vidéo de recherche avec Claude Code
seoTitle: Captures App Store, en-tête et vidéo avec Claude Code
description: Comment Claude Code a fait 12 captures App Store, un en-tête de page produit et une vidéo de recherche dans Figma et HyperFrames, envoyés par l'UI ou l'API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, générateur de captures app store, captures d'écran app store claude code, image d'en-tête app store, vidéo résultats de recherche app store, captures app store ia, tailles captures app store 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip est un éditeur vidéo IA avec une app macOS et des outils MCP : un agent peut générer les mains, les portraits et les avatars parlants dont tes captures et previews App Store ont besoin.
rankizzBlurb: Rankizz suit tes positions de mots-clés App Store, et le classement et les citations IA des guides de ton app : un bon contrôle après la mise en ligne d'une nouvelle fiche.
---

J'ai confié une seule mission à Claude Code : faire toute la fiche App Store de la version 2.0 de mon app iOS, Viral Captions de [Subclip](subclip:inline-viral-captions). Ça voulait dire 6 captures iPhone, 6 captures iPad, la nouvelle image d'en-tête de page produit et une vidéo de résultats de recherche de 5 secondes, le tout envoyé dans le brouillon 2.0. Il a tout fait depuis une seule session de terminal, en pilotant Figma via un serveur MCP, avec de vrais écrans de l'app, des images IA et un avatar parlant, ImageMagick, HyperFrames et l'API App Store Connect.

Cet article raconte tout le run, dans l'ordre, avec ce qui a cassé. Il s'adresse aux devs indés qui veulent un "générateur de captures App Store" basé sur leur vraie app plutôt que sur un template, et qui veulent bien laisser un agent cliquer à leur place. Il te faut un Mac, Figma, Claude Code (ou un autre agent compatible MCP) et un compte App Store Connect.

![Les six captures App Store iPhone finales de Viral Captions 2.0 côte à côte sur un dégradé du blanc au pervenche. 1 : logo Subclip, "Add viral captions in one tap" avec "in one tap" en écriture manuscrite bleu marine, et une main qui tient un iPhone montrant un homme avec le sous-titre "Dynamic Captions". 2 : "12 caption styles that keep them watching" avec la grille Styles et la carte Spotlight qui sort de l'écran. 3 : "Every word perfectly timed" avec l'éditeur, une femme en pull moutarde et la timeline des sous-titres qui sort de l'écran. 4 : "Captions in 99 languages" avec les pastilles de langues qui sortent de l'écran. 5 : "Export in 1080p ready for every feed" avec la carte des réglages d'export (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) qui sort de l'écran. 6 : "Make it yours fonts and colors" avec les lignes de couleurs qui sortent de l'écran.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Schéma : le pipeline en huit étapes. 1 Référence, des planches de concurrents, donne le style à 2 Design dans Figma via Talk to Figma MCP, qui donne les calques à 3 Vrais écrans de l'app, qui remplissent le calque Screen pour 4 Nettoyage, 9:41 et aucun prix. Les recadrages pop-out mènent à 5 Avatar IA et mains, dont les slides de couverture mènent à 6 Image d'en-tête 3840x1646, la même marque à 7 Vidéo de recherche 1920x1280, 5 s, et les fichiers PNG et MP4 à 8 Envoi, par l'UI ou l'API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Réponse rapide

1. Rassemble 5 à 10 jeux de captures de concurrents dans un fichier Figma et choisis un style à suivre.
2. Connecte Claude Code à Figma avec le serveur MCP Talk to Figma et fais-lui construire chaque slide en calques séparés : fond, écran, cadre de l'appareil, carte pop-out, titre.
3. Récupère de vrais écrans de l'app sur un vrai appareil. Pour ça, je recommande le serveur MCP de [Mirror Howl](/projects/mirror-howl) : l'agent ouvre l'app, navigue et prend les captures lui-même. Des launch arguments réservés au debug, qui ouvrent directement un écran, rendent ça rapide.
4. Nettoie chaque capture : une barre d'état à 9:41, et aucun prix, aucune offre, aucun crédit.
5. Génère les personnes et les mains avec l'IA sur un écran vert pur, puis détoure le vert pour glisser ton vrai écran dedans.
6. Construis l'image d'en-tête en 3840x1646 et la vidéo de résultats de recherche en 1920x1280 (HyperFrames, 5 s, boucle sans raccord visible).
7. Envoie le tout dans App Store Connect en glissant les fichiers, ou avec l'API App Store Connect : les jeux de captures pour les captures, l'App Asset Library pour l'en-tête et la vidéo de recherche.

## Le setup

| Outil | Son rôle dans ce run |
|---|---|
| Claude Code | L'agent. Il a piloté tout ce qui suit depuis une seule session de terminal |
| Talk to Figma MCP | Un plugin Figma open source avec un serveur MCP en WebSocket. Il a construit et modifié chaque slide dans Figma |
| Mirror Howl MCP | Mon app Mac et serveur MCP pour les écrans de vrais iPhone, iPad et Android : lancer, taper, swiper, capturer. La méthode recommandée pour capturer de vrais écrans |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` pour les images de mains et de tablette, un portrait de créatrice et la vidéo d'avatar parlant |
| HyperFrames | Du HTML plus GSAP rendu en MP4, pour la vidéo de résultats de recherche |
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

Le MCP Talk to Figma permet à Claude Code de créer et modifier de vrais calques Figma : frames, rectangles, texte, remplissages d'image depuis un fichier local, clones, parentés, déplacements, redimensionnements, remplissages, contours, arrondis, renommages, suppressions et exports. Claude a rejoint le canal du plugin, lu le document et construit 6 slides iPhone en 1290x2796 et 6 slides iPad en 2732x2048 (paysage) sur une page appelée My Apps. J'ai détaillé la configuration dans [concevoir des maquettes d'app dans Figma avec un agent IA](/blogs/design-app-mockups-figma-ai-agent-mcp), et comment le faire tourner sans bureau dans [faire tourner le serveur MCP Figma sur un VPS Linux headless](/blogs/figma-mcp-server-linux-vps-headless).

![La page Figma My Apps telle que Claude Code l'a laissée : les six slides iPhone alignées en haut, l'image d'en-tête et une ancienne image fixe du design de résultats de recherche au milieu, et les six slides iPad sur deux rangées en dessous, chacune avec son titre et un appareil qui affiche un vrai écran de Viral Captions.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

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

Le MCP est puissant, mais il a ses angles morts. Les connaître dès le départ évite beaucoup d'essais ratés :

- **Pas d'outil de rotation.** Tout ce qui est incliné doit être tourné avant l'import.
- **`create_text`, c'est Inter uniquement.** Les graisses marchent, les autres polices non.
- **Les remplissages d'image plafonnent à 4096 px.** Réduis d'abord les images plus grandes.
- **Les coordonnées de `move_node` et `set_parent` sont relatives au parent**, pas à la page.
- **`clone_node` garde le clone dans le parent de l'original**, ce qui, dans un groupe de template, veut dire qu'il disparaît dans le groupe. Sors chaque clone avec `set_parent` tout de suite.
- **`create_text` sans `parentId` atterrit sur la page ouverte, quelle qu'elle soit.**
- **Pas de couleur de texte par plage.** Le logotype bicolore ("Sub" en bleu marine #153591, "clip" en turquoise #26C9D5), c'est deux calques de texte dans un groupe.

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

Pour prendre les captures elles-mêmes, je recommande [Mirror Howl](https://github.com/proSamik/mirror-howl), mon app Mac open source qui partage et contrôle un vrai iPhone, iPad ou téléphone Android et l'expose aux agents via MCP. Une fois connecté, l'agent peut faire toute la boucle de capture tout seul :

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

## Étape 6 : l'image d'en-tête de la page produit

L'en-tête, c'est l'image large tout en haut de la page produit d'iOS 27. La mienne fait 3840x1646, en PNG sans alpha (PNG obligatoire pour une app universelle), avec le contenu important dans la zone sûre décrite par App Store Connect : 1646x661 à x 1097, y 493. Tout ce qui dépasse peut être rogné sur certains appareils, donc garde le texte et le logo au centre.

Ce qu'il y a dessus :

- Le logo Subclip et le logotype bicolore.
- Le titre "Add viral captions in one tap".
- Une rangée de 7 vraies cartes de styles de sous-titres, celle du centre large de 560 px.
- Un emoji 3D de main qui pointe (le Fluent Emoji de Microsoft, licence MIT) et tape sur le mot "tap", avec deux ondes autour.

![L'image d'en-tête en 3840x1646, en taille réduite : le logo et le logotype Subclip centrés en haut, "Add viral captions in one tap" en dessous, une main 3D jaune qui pointe et tape sur le mot "tap" avec deux ondes, et une rangée de sept cartes de styles de sous-titres avec des créateurs et des sous-titres comme "building with Subclip", "If your videos", "feel boring", "Dynamic Captions" sur la carte centrale plus grande, "moments people REMEMBER", "right captions can" et "that already look good feel native".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## Étape 7 : la vidéo de résultats de recherche

L'asset de résultats de recherche est une courte vidéo en 3:2 qui se lit, sans le son, dans la recherche de l'App Store. Les limites : minimum 1920x1280, maximum 3840x2560, de 5 à 30 secondes, 30 ou 60 fps, avec une zone sûre de 2168x1030 à x 836, y 765 à la taille maximale. La mienne fait 1920x1280, 30 fps, 5,0 secondes pile, sans piste audio.

Elle montre le logo et le titre en haut, et un mur de 7 colonnes de vraies cartes de styles de sous-titres qui défilent à la verticale, une colonne sur deux vers le haut et les autres vers le bas. Le mur apparaît en fondu sous le texte grâce à un masque CSS. Il a fallu trois tours pour y arriver : une carte vedette à droite, puis un carrousel horizontal, puis le défilement vertical ; ensuite "remonte le texte" et "utilise le logotype en couleur".

![Trois images de la vidéo de résultats de recherche à 0 s, 1,25 s et 2,5 s : le logo Subclip et "Add viral captions in one tap" restent fixes en haut, tandis que les sept colonnes de cartes de styles de sous-titres en dessous ont bougé, une colonne sur deux vers le haut et les autres vers le bas.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![Une image complète de la vidéo de résultats de recherche en 1920x1280 : le logo Subclip et son logotype en couleur, "Add viral captions in one tap" en grand texte noir, et en dessous un mur de sept colonnes de cartes arrondies de créateurs avec des sous-titres comme "moments people REMEMBER", "Dynamic Captions", "building with Subclip", "right captions can", "normal talking video", "Ive been thinking" et "should", qui apparaissent en fondu sous le titre.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### Pourquoi la boucle ne se voit pas

La boucle ne se voit pas parce que chaque colonne avance d'exactement une répétition de son contenu sur exactement la durée de la vidéo. Chaque colonne répète une paire de styles. Une carte plus son espacement font 440 px, donc une paire fait 880 px. En 5 s, avec une progression linéaire, chaque colonne avance de 880 px, donc l'image à 5,0 s montre les mêmes cartes aux mêmes endroits que l'image à 0. Quand l'App Store la fait boucler, il n'y a aucun saut.

![Schéma : pourquoi la vidéo de recherche de 5 s boucle sans raccord visible. À t = 0 s, une colonne est à y = 0. À t = 2,5 s, elle a avancé de 440 px, une carte, de façon linéaire. À t = 5,0 s, elle a avancé de 880 px, un jeu de 2 cartes. Donc l'image à 5,0 s est identique à l'image à 0 s, et la boucle repart à 0 s. Sept colonnes répètent chacune 2 styles de sous-titres ; pas de carte 440 px, jeu 880 px ; les colonnes paires montent, les impaires descendent, ease "none", durée 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Voici la partie de la composition HyperFrames qui s'en charge :

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

Deux détails font que ça marche : `ease: "none"` (n'importe quel easing ralentirait les cartes aux extrémités et montrerait le raccord), et sept cartes par colonne pour que la colonne soit toujours plus haute que la zone visible, même après avoir avancé d'un jeu complet. Les colonnes qui descendent partent un jeu plus haut (`- SET`) pour la même raison.

Vérifier, regarder des images, rendre :

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

La vérification a signalé un problème de contraste sur le "clip" turquoise du logotype (environ 2:1 sur blanc). Je l'ai gardé exprès, parce que c'est la couleur de la marque et que le mot est grand. Ce genre d'avertissement, tranche-le toi-même ; ne laisse pas l'agent "corriger" ta marque en douce.

## Étape 8 : envoie par l'UI ou par l'API

Tu peux envoyer tout ça en glissant les fichiers dans App Store Connect, ou avec l'API App Store Connect. J'ai utilisé l'API pour que l'agent puisse le faire, mais voici les deux. Les scripts complets, avec chaque requête, sont dans [le guide de l'API App Store Connect pour les captures, l'en-tête et les assets de recherche](/blogs/app-store-connect-api-screenshots-header-search-assets).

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

### L'en-tête et la vidéo de recherche dans l'interface web

Sur la même page de version, dans l'App Store Connect de l'ère iOS 27, il y a une section d'assets créatifs, et une Asset Library dans la barre latérale de l'app. Envoie-y l'image (ou la vidéo) d'en-tête et l'image ou la vidéo de résultats de recherche, puis enregistre. Ils passent en review avec la version.

### L'en-tête et la vidéo de recherche avec l'API

Ils passent par l'**App Asset Library**, pas par les jeux de captures. J'ai trouvé les endpoints dans la spec OpenAPI d'App Store Connect (version 4.6.1), parce que les pages de doc sont rendues en JavaScript et ne renvoyaient que des titres à l'agent. Le flux :

1. `GET /v1/apps/{id}/assetLibrary` pour récupérer la bibliothèque.
2. `POST /v1/appAssetLibraryImages` (ou `/v1/appAssetLibraryVideos`) avec `category: "CREATIVE_ASSETS"`, le nom et la taille du fichier.
3. Un `PUT` des octets vers chaque URL de `uploadOperations`, puis un `PATCH` avec `uploaded: true`.
4. Interroge jusqu'à ce que l'état sorte de `AWAITING_UPLOAD` et `UPLOAD_COMPLETE` (le mien est passé à `PREPARE_FOR_SUBMISSION`).
5. `POST /v1/appAssetLibraryPlacements` pour le placer sur la localisation de la version.

L'appel de placement, c'est la partie nouvelle :

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

Les deux placements sont revenus `ACTIVE`. Parmi les autres types de placement de la spec, il y a `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` et les assets des événements in-app. Pour soumettre une version entière via l'API, vois [lancer une app iOS avec l'API App Store Connect et un agent](/blogs/launch-ios-app-app-store-connect-api-agent).

Rien n'a été soumis à la review pendant cette session. Tout attend dans le brouillon 2.0 jusqu'à ce que je le soumette moi-même.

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

Dans ce run : des captures iPhone en 1290x2796 (le jeu 6,9 pouces), des captures iPad en 2732x2048 pour le jeu 13 pouces, un en-tête PNG en 3840x1646 avec une zone sûre centrale, et une vidéo de résultats de recherche en 3:2 entre 1920x1280 et 3840x2560. Vérifie la liste actuelle dans App Store Connect avant d'exporter, parce qu'Apple la change.

### Les personnes et les mains générées par IA sont-elles autorisées dans les captures App Store ?

J'ai utilisé des personnes et des mains générées par IA, et les écrans qu'elles tiennent montrent la vraie app. Ce qui compte, c'est que l'interface affichée soit réelle et que les textes ne promettent pas des fonctionnalités que l'app n'a pas. Ne présente pas des personnes IA comme de vrais clients ou des témoignages.

### Quelle différence entre l'image d'en-tête et l'asset de résultats de recherche ?

L'en-tête est l'image (ou la vidéo) large tout en haut de la page produit d'iOS 27, en 3840x1646 ici. L'asset de résultats de recherche est une image ou une vidéo en 3:2 qui s'affiche quand ton app apparaît dans la recherche de l'App Store. Ce sont deux envois séparés avec des placements séparés, et les deux passent en review avec la version.

### Combien de temps peut durer la vidéo de recherche, et faut-il du son ?

De 5 à 30 secondes, à 30 ou 60 fps. Elle se lit sans le son dans la recherche, donc la mienne n'a aucune piste audio et dure 5 secondes pile, conçue pour boucler sans saut.

### L'API App Store Connect peut-elle envoyer l'en-tête et la vidéo de recherche ?

Oui. Ils passent par l'App Asset Library : crée un asset image ou vidéo dans la bibliothèque, envoie les octets, puis crée un placement de type `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` sur la localisation de la version. Les miens sont revenus `ACTIVE`.

### Combien de captures faut-il envoyer ?

J'en ai mis 6 par appareil : une couverture avec la promesse principale, puis une fonctionnalité par slide. Apple en autorise jusqu'à 10 par taille d'écran. Envoie la plus grande taille d'iPhone et Apple la réduit pour les iPhone plus petits, c'est pour ça que j'ai supprimé l'ancien jeu 6,5 pouces.

### Puis-je me passer de Figma et générer les slides directement ?

Oui, mais garder Figma dans la boucle permet de modifier chaque slide à la main. Avec le MCP, l'agent fait la mise en page répétitive, et toi tu corriges encore un titre en dix secondes.

## Prochaines étapes

Si tu veux les captures sans agent, commence par [créer des captures App Store dans Figma à la main](/blogs/how-to-create-app-store-screenshots-figma). Pour la voie agent, configure Figma avec [le guide des maquettes avec le MCP Figma](/blogs/design-app-mockups-figma-ai-agent-mcp), installe [Mirror Howl](/projects/mirror-howl) pour les vrais écrans, et utilise [le guide de l'API App Store Connect](/blogs/app-store-connect-api-screenshots-header-search-assets) pour les scripts d'envoi. Quand tu es prêt à soumettre, [lancer une app iOS avec l'API App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) couvre le reste de la release.
