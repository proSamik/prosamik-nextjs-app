---
title: Générer des icônes d'app avec Codex CLI et les comparer dans Figma
seoTitle: Générer une icône d'app avec Codex CLI et Figma
description: Génère des options d'icône iOS avec codex exec et son outil d'image intégré, retouche-les par séries, compare-les dans Figma, puis installe la gagnante.
category: Agents IA
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: générer une icône d'app avec l'ia
keywords: [générer une icône d'app avec l'ia, codex cli génération d'images, codex exec image, idées d'icône d'app ia, icône d'app ios 1024, prompt icône d'app ia, codex exec -i image, comparer des icônes d'app dans figma, appiconset taille unique, taille d'icône écran d'accueil]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone porte l'icône du pingouin assis de cet article, choisie parmi plusieurs séries d'options générées avec Codex et comparées dans Figma.
rankizzBlurb: Rankizz suit si tes guides sur les apps et les outils d'IA se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Codex CLI sait générer des options d'icône à partir d'un brief écrit et d'une image de référence, et un agent peut toutes les poser dans Figma pour que tu les compares. À la fin de ce guide, tu auras une boucle reproductible : brief, génération avec `codex exec`, relecture dans Figma, retouche de la favorite, test à la taille de l'écran d'accueil, installation dans Xcode.

C'est la boucle que j'ai utilisée pour AI Video Editor by Subclip. En un après-midi, elle a produit des séries d'options étiquetées de A à T : des symboles play abstraits, une mascotte pingouin dans plein de poses, des variantes du logo « Sub », et enfin un pingouin assis derrière une timeline courbe, qui est l'icône actuelle de l'app. Claude Code pilotait Codex et Figma ; moi, je choisissais et je corrigeais.

![La section « App icon options » dans Figma : des rangées d'icônes candidates, des symboles play abstraits et des premiers pingouins avec casque, puis des pingouins qui tiennent un bouton play ou un triangle « AI », six variantes du logo « Sub », des pingouins en pied avec le logo Sub, des pingouins avec l'éditeur sur un téléphone, et les pingouins assis T1 à T3 avec une timeline courbe, plus un T3W sur fond blanc et trois symboles 3D arrondis en couches.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## Pourquoi générer des options plutôt qu'une seule icône

- **On ne peut pas décrire une icône qu'on n'a jamais vue.** Mes premiers briefs étaient corrects, et les résultats quand même à côté. Voir dix options d'un coup m'a montré ce que je voulais (« la 4e, mais avec un simple bouton play »).
- **Retoucher ne coûte presque rien.** Codex peut modifier une image jointe, donc « le même pingouin, sur fond blanc » est un run de plus, pas un nouveau design.
- **Figma garde l'historique.** Chaque série reste sur le board, donc j'ai pu revenir à une option vieille de trois séries (K est devenue K2, K3, puis la série T).
- **Rien ne part sans avoir été vu.** Ma règle pour l'agent est devenue : toujours montrer les options dans Figma avant d'en installer une.

## Réponse rapide

1. Écris le brief dans un fichier (`BRIEF.md`) : quoi dessiner, noms de fichiers exacts, 1024 x 1024, carré plein cadre, sans transparence, et la liste de ce qui est interdit.
2. Lance `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`. Le prompt avant `-i`, et stdin fermé.
3. Vérifie chaque PNG avec `sips` (1024 de large, `hasAlpha: no`) et regarde-le.
4. Mets toutes les options dans une seule section Figma, en cadres d'image de 450 x 450 avec légende, avec `set_image_fill` et le chemin local.
5. Choisis-en une, retouche-la dans un autre run Codex avec la favorite jointe, et vérifie-la entre 60 et 180 px.
6. Copie la gagnante dans `AppIcon.appiconset/AppIcon-1024.png` et recompile.

## Ce que j'ai utilisé

| Élément | Valeur |
|---|---|
| Génération d'images | Codex CLI 0.172 (`codex exec`), son outil de génération d'images intégré (pas besoin de `OPENAI_API_KEY` pour l'outil intégré) |
| Pilote | Claude Code, qui lance Codex en arrière-plan et place les résultats dans Figma |
| Figma | Talk to Figma MCP et son plugin, une seule section « App icon options » |
| App | App iPhone en SwiftUI, catalogue d'assets avec une seule icône de 1024 x 1024 |
| Marque | Cyan `#26C9D6`, bleu marine `#153592`, blanc, et une mascotte pingouin tirée de la page 404 du site |

## Étape 1 : écris le brief dans un fichier

Les longs prompts en ligne de commande cassent à cause des guillemets et se font tronquer dans les logs. J'ai écrit le brief de chaque série dans un fichier du dossier de sortie, et j'ai dit à Codex de le suivre. Voici la première série de pingouins (abrégée) :

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

Ce qui a fait marcher les briefs :

- **Des noms de fichiers exacts**, pour que l'agent puisse les attendre et les placer sans deviner.
- **« Full-bleed square, no rounded corners, no transparency ».** iOS arrondit les coins lui-même, et les icônes de l'App Store ne peuvent pas avoir de canal alpha.
- **Une liste « STRICT » des choses interdites.** Chaque ligne vient d'une correction que j'avais donnée à une série précédente.
- **« Readable at 60px ».** Ça pousse le modèle vers des formes grosses et simples.
- **« Do not stop until the files exist ».** Sans ça, un run s'arrêtait parfois après avoir décrit le plan.

## Étape 2 : lance codex exec en évitant les deux pièges

Voici la commande qui a marché, depuis le dossier qui contient le brief et l'image de référence :

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

Je suis tombé dans deux pièges en route :

| Symptôme | Cause | Solution |
|---|---|---|
| Codex s'arrête aussitôt avec `Reading prompt from stdin...` et `No prompt provided via stdin.` | `-i` prend une liste de fichiers (`-i, --image <FILE>...`). Avec `-i ref.png "prompt"`, le prompt a été lu comme une deuxième image, et Codex n'avait plus de prompt | Mets le prompt avant `-i` |
| Le run reste bloqué après `Reading additional input from stdin...`, aucune image n'apparaît | Lancé en arrière-plan, `codex exec` attendait une entrée sur stdin | Ferme stdin avec `< /dev/null` |

Ensuite, attends les fichiers au lieu de deviner une durée :

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

Tu dois voir `pixelWidth: 1024` et `hasAlpha: no` pour chaque fichier. Si une image a un canal alpha, demande une nouvelle génération avec « no transparency », ou aplatis-la sur la couleur de fond.

Les logs montraient aussi des erreurs MCP au démarrage de Codex (des serveurs de ma config Codex qui demandent une connexion). Elles n'ont pas gêné la génération d'images, mais une config Codex légère rend le log plus lisible.

## Étape 3 : retouche la favorite au lieu de repartir de zéro

Quand j'avais choisi une option, le brief suivant joignait cette image et ne changeait qu'une chose. Ça a gardé le personnage et le style stables d'une série à l'autre :

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

« Keep everything the same except » est la formule clé. Mes séries, dans l'ordre, avec ce que j'ai dit :

| Série | Ce que j'ai essayé | Mon retour |
|---|---|---|
| A à D | Des symboles play abstraits et une première mascotte | D est restée installée un moment |
| I | Pingouin avec casque | « Don't use headset » |
| K à N | Pingouin avec un téléphone, des lunettes, une bulle, un bouton play neuronal | « I like the 4th, but use a simple play button » |
| N2 à N6 | Bouton play simple, « AI » dedans, centré, fonds blanc et dégradé | « Penguin to the center, looking at the camera » ; « use white background » |
| S1 à S6 | Le logo « Sub » sans pingouin | « Show other options than the penguin » |
| P1 à P3 | Pingouin en pied avec le logo Sub | Gardées comme options |
| K2, K3 | Retour à K, avec le vrai éditeur sur l'écran du téléphone | « Use this image but with our editor interface » |
| T1 à T3 | Pingouin assis derrière une timeline courbe, à partir d'une miniature qui me plaisait | T3 installée |
| T3W | T3 sur blanc | Gardée comme option |

Deux règles en sont sorties. Ne jamais utiliser d'étoiles ni d'étincelles pour dire « IA » (on dirait toutes les autres apps d'IA). Et toujours voir l'image avant qu'elle n'entre dans l'app.

## Étape 4 : pose chaque série dans Figma

Une grille d'options vaut mieux qu'un dossier de fichiers. J'ai demandé à Claude Code de placer chaque série dans une seule section Figma via Talk to Figma MCP, une rangée par série :

- Des cadres de 450 x 450, espacés de 600 px, rangées espacées de 700 px.
- Chaque cadre rempli avec `set_image_fill` et un `imagePath` local, sans base64.
- Une légende sous chaque image (« T3 Timeline, close crop ») et un titre de rangée (« Full penguin holding Sub logo »), en Inter 28.
- Un rayon d'angle sur les symboles abstraits pour prévisualiser le masque iOS, aucun sur les images de pingouin.
- Après chaque rangée, exporte la section à l'échelle 0.25 et regarde-la.

Une règle compte plus que la mise en page : **l'agent ne déplace jamais la section**. Je l'avais placée à la main, donc les nouvelles rangées vont sous la dernière et la section ne fait que grandir en hauteur. Je l'ai appris le jour où un agent l'a repositionnée. Pour le travail d'un agent dans Figma en général, lis [concevoir des maquettes d'app dans Figma avec un agent IA](/blogs/design-app-mockups-figma-ai-agent-mcp).

## Étape 5 : vérifie l'icône à la taille de l'écran d'accueil

Une image de 1024 px cache des défauts qui se voient à 60 px. Je ne l'ai pas vérifié pendant la session ; j'ai fait la comparaison ci-dessous en écrivant cet article, avec ImageMagick et le masque arrondi façon iOS :

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![Les candidates finales à 180, 120 et 60 pixels sur fond clair et sombre : K3 (pingouin avec un téléphone), T1, T2, T3 (installée) et T3W. À 60 pixels, le visage du pingouin et les barres colorées de la timeline de T1 et T3 restent lisibles, alors que l'écran du téléphone de K3 devient du bruit.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

Ce que ça montre : les designs T gardent un visage lisible et des barres colorées à 60 px, alors que l'écran du téléphone de K3 devient une bouillie. Le cadrage plus serré de T3 fait du visage l'élément le plus grand, et c'est pour ça qu'elle se lit le mieux. Le fond blanc de T3W disparaît sur un écran d'accueil clair. Fais cette vérification avant de choisir, pas après.

## Étape 6 : installe la gagnante

Les versions récentes de Xcode acceptent une seule icône d'app de 1024 x 1024 et génèrent les tailles plus petites. Mon `Contents.json` n'a qu'une entrée :

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

L'installation, c'est une copie, avec une sauvegarde de l'ancienne icône :

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

J'ai aussi mis une copie de 256 px dans un image set à part (`sips -Z 256`) pour le logo de l'en-tête dans l'app, afin que la mascotte de l'app corresponde à celle de l'écran d'accueil. Recompile et installe, et la nouvelle icône apparaît sur l'appareil. Si ce n'est pas le cas, supprime l'app du téléphone une fois : l'écran d'accueil met les icônes en cache.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `No prompt provided via stdin.` | Prompt placé après `-i`, lu comme une image | Le prompt d'abord, puis `-i file.png` |
| Le run bloque sur `Reading additional input from stdin...` | stdin est resté ouvert | Ajoute `< /dev/null` |
| Moins de fichiers que demandé | Le run s'est arrêté après une ou deux images | Ajoute « Do not stop until all N files exist » et attends selon le nombre de fichiers |
| `hasAlpha: yes` | Fond transparent | Demande « no transparency », ou aplatis sur la couleur de fond |
| Des étoiles ou des étincelles reviennent sans cesse | C'est la façon par défaut du modèle de dire « IA » | Liste-les sous STRICT dans chaque brief |
| Le personnage change d'une série à l'autre | Nouveau prompt sans la référence | Joins la favorite avec `-i` et dis « keep everything the same except » |
| L'ancienne icône reste sur le téléphone | Cache des icônes de l'écran d'accueil | Supprime l'app et réinstalle-la |

## Sécurité

- **Ne joins pas d'images privées à un modèle dans le cloud.** Les références partent vers le service d'images. Utilise des éléments de marque qui t'appartiennent, pas des photos de personnes.
- **Laisse de côté les logos d'autres entreprises.** Mon idée de timeline vient d'une miniature avec des logos de marques d'éditeurs vidéo. Le brief disait de ne prendre que la composition. App Review comme le droit des marques y sont attentifs.
- **Lance Codex dans un sandbox étroit.** `-s workspace-write` avec `-C` pointé sur le dossier des icônes l'empêche d'écrire ailleurs. N'utilise pas les flags de contournement pour des jobs d'image.
- **Garde l'icône précédente.** Sauvegarde-la avant chaque installation pour pouvoir revenir en arrière d'une seule copie.

## Si tu fais ça avec un agent IA

- Fais-lui écrire le brief dans un fichier et te le montrer avant de lancer Codex.
- Oblige-le à poser chaque option dans Figma et à attendre ton choix. Installer une icône que tu n'as pas vue, c'est un build gâché.
- Donne-lui à chaque série la liste des interdits issue de tes retours précédents.
- Dis-lui que la position de la section Figma t'appartient, donc il ajoute seulement des rangées et la hauteur grandit.
- Demande-lui de vérifier la taille, l'alpha et l'aperçu à 60 px avant de te répondre.

## Teste avec un agent

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## Questions fréquentes

### Codex CLI peut-il générer des images ?

Oui. `codex exec` peut utiliser l'outil de génération d'images intégré de Codex. Dans ma config, il n'a pas demandé de clé API séparée, et il peut aussi retoucher une image que tu joins avec `-i`.

### Pourquoi codex exec affiche-t-il « No prompt provided via stdin » ?

Parce que le prompt est venu après `-i`. Ce flag prend une liste de fichiers, donc le prompt a été lu comme une autre image. Mets le prompt en premier.

### Pourquoi codex exec reste-t-il bloqué dans un script ?

Il attend une entrée sur stdin. Ajoute `< /dev/null` à la commande quand tu la lances en arrière-plan ou depuis un autre agent.

### Quelle taille pour une icône d'app iOS générée par IA ?

1024 x 1024 pixels, carrée, sans coins arrondis et sans transparence. iOS applique le masque arrondi, et Xcode récent crée les tailles plus petites à partir de cette seule image.

### Comment relire des options d'icône avec mon équipe ?

Mets toutes les options dans une seule section Figma avec des légendes, une rangée par série. On peut les comparer côte à côte et les commenter, et l'historique des séries reste visible.

### Comment rendre une icône IA lisible sur l'écran d'accueil ?

Demande des formes grosses et simples, « readable at 60px », puis regarde-la vraiment entre 60 et 180 px avec le masque arrondi, sur fond clair et sombre, avant de choisir.

## Et ensuite

Pour le reste du travail de design dans le même fichier, lis [concevoir des maquettes d'app dans Figma avec un agent IA](/blogs/design-app-mockups-figma-ai-agent-mcp). Pour utiliser Codex avec d'autres outils, vois [ajouter un serveur MCP à Codex CLI](/blogs/codex-mcp-server-setup), et pour les visuels du store, [créer des captures App Store dans Figma](/blogs/how-to-create-app-store-screenshots-figma). Le pingouin vit dans l'AI Video Editor pour iPhone de [Subclip](subclip:inline-app-icon).
