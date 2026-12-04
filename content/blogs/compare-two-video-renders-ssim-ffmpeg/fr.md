---
title: Comment comparer deux rendus vidéo avec SSIM dans ffmpeg
seoTitle: Comparer deux rendus vidéo avec SSIM (ffmpeg)
description: Compare deux rendus vidéo avec SSIM dans ffmpeg : obtiens un score, repère frames et zones fautives, évite les pièges de décalage et de plage couleur.
category: Outils pour développeurs
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim comparer vidéos
keywords: [ffmpeg ssim, comparer deux vidéos ffmpeg, test de régression de rendu vidéo, qualité vidéo ssim, ffmpeg psnr, ssim stats_file, décalage de frames vidéo, plage couleur full limited, test de parité de rendu]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip est l'éditeur vidéo IA que ces contrôles SSIM protègent : un export depuis l'iPhone, le desktop ou le cloud se mesure contre la même référence.
rankizzBlurb: Rankizz suit le classement et les citations dans la recherche IA des guides pour développeurs comme celui-ci, avec une app web, une API REST et un MCP.
---

Pour comparer deux rendus vidéo, lance le filtre `ssim` de ffmpeg avec les deux fichiers en entrée : `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Il affiche un score de 0 à 1, où 1.000 veut dire identique. Ce chiffre n'est qu'un début. Ce guide décrit le workflow complet que j'utilise pour vérifier un moteur de rendu : sonder les deux fichiers, prendre un témoin, puis décomposer le score par frame, par zone et par seconde, et écarter les trois pièges qui fabriquent un mauvais score (décalage de frames, durées différentes, plage couleur).

Tout ce que j'ai affirmé sur le rendu dans l'app AI Video Editor pour iPhone s'appuyait sur ces commandes. Les chiffres de ce projet sont signalés comme résultats du projet. Les commandes des étapes ont été relancées pour cet article sur deux petites vidéos de test générées avec ffmpeg, et la sortie est collée telle qu'elle est sortie.

## Réponse rapide

1. Vérifie avec `ffprobe` que les deux fichiers ont la même taille, le même frame rate, le même nombre de frames et la même plage couleur.
2. Obtiens le score : `ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`, et lis `All:`.
3. Compare la référence avec un second export d'elle-même. C'est ton plancher de bruit.
4. Si le score est bas, écris des scores par frame avec `ssim=stats_file=ssim.log`, découpe des zones et note chaque seconde pour voir où ça diffère.
5. Avant de croire un mauvais score, teste un décalage de ±1 ou 2 frames, coupe les deux fichiers à la même durée et vérifie les tags de plage couleur.

## Ce que SSIM te dit

SSIM (similarité structurelle) compare les motifs locaux de luminosité, de contraste et de structure entre deux images, au lieu de la différence brute des pixels. C'est plus proche de ce qu'une personne remarque que PSNR. ffmpeg le calcule par plan (Y, U, V) et en total pondéré, `All`, puis fait la moyenne sur toutes les frames.

Voici comment je lis les chiffres pour le travail sur le rendu :

| SSIM `All` | Ce que ça veut généralement dire |
| --- | --- |
| 1.000 | Frames décodées identiques |
| 0.99 et plus | Bruit de l'encodeur ou minuscules différences d'antialiasing |
| Environ 0.98 | Même contenu, petites différences de police ou de mise en page. La doc du moteur de rendu cloud considère qu'environ 0.985 est le plancher réaliste entre deux moteurs différents |
| 0.95 et moins | Quelque chose de visible : un élément déplacé, une couche manquante, un décalage de timing |

Ces paliers sont mes règles de travail sur ce projet, pas un standard. Calibre les tiens avec un témoin (étape 3).

## Environnement

| Élément | Valeur |
| --- | --- |
| ffmpeg | 9.0.2 (Homebrew, macOS) |
| Shell | zsh (celui par défaut sur macOS) ; un piège propre à zsh est décrit dans Dépannage |
| Fichiers de démo | Deux clips de 4 secondes, 1280 x 720, 30 fps, faits avec la mire `testsrc2` de ffmpeg et un titre en surimpression |
| Fichiers du projet | Exports desktop et cloud comme références, exports iPhone comme candidats, tous en 1080p30 H.264 |

## Étape 1 : fabrique deux vidéos de test

Il te faut deux rendus qui diffèrent d'une façon connue. Mon ffmpeg Homebrew n'a pas le filtre `drawtext` (il échoue avec `No such filter: 'drawtext'`), donc j'ai dessiné les titres en PNG avec ImageMagick et je les ai superposés.

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

Tu dois obtenir trois fichiers MP4 d'environ 2 Mo chacun. Dans un vrai projet, `ref.mp4` est l'export de confiance (desktop ou cloud) et `test.mp4` est la sortie du nouveau moteur de rendu.

![Les frames de la démo côte à côte : à gauche la référence avec le titre "Launch day" sur la mire de barres de couleur de ffmpeg, au milieu le candidat avec "Launch week" décalé de 6 pixels, et à droite la différence amplifiée, noire sauf dans la zone du titre et un léger bruit d'encodeur le long de la ligne diagonale mobile et du damier.](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## Étape 2 : sonde d'abord les deux fichiers

SSIM exige la même largeur, la même hauteur et le même frame rate, et n'a de sens que si les deux fichiers ont le même nombre de frames et la même plage couleur. Vérifie avant de mesurer.

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

Sonde un fichier par commande. Passer deux fichiers à un seul `ffprobe` échoue avec `Argument '...' provided as input filename, but '...' was already specified`, ce qui m'est arrivé sur le projet.

Si les tailles diffèrent, redimensionne d'abord le candidat (`[0:v]scale=1920:1080[a];[a][1:v]ssim`). Si le nombre de frames diffère, vois l'étape 7.

## Étape 3 : obtiens un score, et un témoin

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` est le score. Le nombre entre parenthèses est la même valeur en décibels. `-f null -` décode tout et n'écrit rien, et ffmpeg affiche le résultat sur stderr, d'où le `2>&1`.

Maintenant le témoin. Compare la référence avec un second rendu de la même chose :

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

Un témoin te donne le plancher. Sur le projet, deux exports desktop du même projet ont fait 1.000, donc toute différence entre l'iPhone et le desktop venait du moteur, pas du hasard. Si ton témoin n'est pas à 1.000, ton moteur de rendu n'est pas déterministe, et mieux vaut le savoir avant de courir après de petites différences.

Ajoute PSNR dans la même passe si tu veux une deuxième métrique : `-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`. Sur la démo, il a donné `average:25.403652`.

Une petite fonction d'aide raccourcit les étapes suivantes :

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## Étape 4 : trouve les pires frames

Écris un score par frame avec `stats_file`, puis trie.

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

Les numéros de frame commencent à 1. Extrais la pire frame des deux fichiers et regarde-les côte à côte :

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select` compte à partir de 0, donc `n:7` dans le log correspond à `eq(n\,6)`. Regarde toujours l'image. Un chiffre te dit combien, une image te dit quoi.

## Étape 5 : note les zones avec crop

Découpe le même rectangle dans les deux entrées et note seulement celui-là. C'est comme ça qu'on trouve quelle couche est fausse.

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` prend la largeur, la hauteur et le coin supérieur gauche. La bande du titre concentre toute la différence. Le reste n'atteint pas tout à fait 1.000 parce que l'encodeur a fait des choix légèrement différents sur le reste de la frame.

Sur le projet, les zones ont révélé le vrai problème d'un moteur de rendu natif en Swift. La frame entière faisait 0.974 contre le desktop, et les zones ont dit où : titre 0.902, bandeau du bas 0.925, sous-titres 0.946, le visage 0.994. Les tailles de police des sous-titres et du titre étaient fausses. Une fois corrigées, le titre est passé à 0.968 et la frame entière à 0.985.

## Étape 6 : note chaque seconde

Un problème qui n'apparaît qu'en fin de vidéo se cache dans une bonne moyenne. Note chaque seconde avec `trim` :

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

Pour celui-ci, j'ai fait `gap.mp4`, où le titre disparaît après 3 secondes (`overlay=...:enable='lt(t,3)'`) :

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

La vidéo entière a fait 0.994, ce qui a l'air correct. La dernière seconde, non. C'est exactement la forme d'un vrai bug du projet : une couche HyperFrames devenait vide avant la fin de son créneau sur la timeline, et les scores par seconde tombaient à 0.85 sur la dernière seconde alors que la moyenne restait acceptable.

`setpts=PTS-STARTPTS` remet les timestamps à zéro après `trim`, donc les deux flux coupés démarrent à zéro et restent alignés.

## Étape 7 : écarte le décalage de frames et les durées différentes

**Décalage de frames.** Si un rendu a une frame de retard, chaque frame est comparée à sa voisine et le score chute, même si les pixels sont bons. Teste de petits décalages :

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

Ici, `late.mp4` est la référence retardée d'une frame (`tpad=start=1:start_mode=clone,trim=end_frame=120`) :

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

Le pic à +1 dit que le candidat a une frame de retard et qu'il est par ailleurs presque identique. Sur le projet, un pic au décalage 0 a confirmé que le moteur natif n'avait pas de frame de décalage, donc le score bas venait forcément du contenu. Écris `${a}` et `${b}`, pas `$a`, à cause du piège zsh décrit dans Dépannage.

**Durées différentes.** Quand un fichier est plus long, le filtre `ssim` répète par défaut la dernière frame du fichier court contre la suite du long. Un rendu de 4 secondes contre une référence de 8 secondes au même contenu :

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

Utilise `ssim=shortest=1` ou coupe le fichier le plus long (`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`). Les exports de test iPhone du projet duraient 10 secondes contre 20 secondes pour les références, donc chaque comparaison était coupée à la durée la plus courte.

## Étape 8 : vérifie la plage couleur

H.264 stocke la luminosité en plage limitée (16 à 235, tag `tv`) ou en plage complète (0 à 255, tag `pc`). Si le tag ne correspond pas aux pixels, les lecteurs affichent des noirs grisâtres et SSIM chute, même si l'image « est » la même.

Pour le montrer, j'ai pris la référence et inversé seulement le flag de plage, sans toucher à un seul pixel :

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

Un simple tag a coûté 0.06. La barre noire en bas de la mire a été décodée en RGB `01ffff` depuis la référence et `0deded` depuis le fichier mal tagué : le noir est devenu plus clair.

C'était la première vraie découverte du projet. Le premier export iPhone est revenu en `yuvj420p`, `color_range=pc`, alors que l'export desktop était en `yuv420p`, `color_range=tv`. Un pixel de fond valait `141414` sur l'iPhone et `050505` sur le desktop. Traiter le fichier iPhone comme plage complète et le convertir en plage limitée pour la comparaison a fait passer SSIM de 0.64 à 0.80 :

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

Le correctif se fait dans le moteur de rendu, pas dans la comparaison : l'app définit maintenant des propriétés de couleur BT.709 en plage limitée sur son encodeur. N'utilise des conversions comme celle ci-dessus que pour mesurer la part de l'écart qui vient de la couleur et celle qui vient du contenu.

## Étape 9 : vérifie le déterminisme

Exporte deux fois le même projet avec le moteur de rendu candidat et compare les deux. Sur le projet, les exports iPhone répétés ont fait 1.000 pour Remotion et HyperFrames, ce qui prouvait que chaque frame était bien la frame demandée et pas ce qui se trouvait à l'écran par hasard. Une répétition sous 1.000 signale une course : un seek qui revient avant que les polices ou les médias soient chargés, ou une frame capturée avant que la page ait fini de dessiner.

## Cas limites

| Cas | Ce qui se passe | Que faire |
| --- | --- | --- |
| Résolutions différentes | Le filtre échoue ou compare les mauvais pixels | Redimensionne d'abord le candidat à la taille de la référence |
| Frame rates différents | Les frames sont appariées aux mauvais moments | Convertis avec `fps=30` sur les deux entrées, ou exporte au même frame rate |
| Différences audio | SSIM ignore l'audio | Compare le volume séparément, par exemple avec `ebur128` |
| Texte présent dans les deux fichiers mais avec un antialiasing différent | Scores autour de 0.96 à 0.98 dans les zones de texte | Regarde les frames ; ça peut être acceptable |
| Une différence statique qui ne se voit que sur les scènes sombres | La moyenne a l'air correcte | Note par seconde et par zone |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Une boucle zsh affiche des résultats vides, alors que la même commande marche tapée seule | zsh lit `$a:e` dans `$a:end_frame` comme un modificateur (il a affiché `nd_frame`) | Écris `${a}:end_frame` |
| `No such filter: 'drawtext'` | Le build de ffmpeg n'a pas freetype | Superpose un PNG fait avec ImageMagick, ou installe un build avec drawtext |
| `Argument '...' provided as input filename, but '...' was already specified` | Deux fichiers passés à un seul `ffprobe` | Sonde un fichier par commande |
| Le score est bas partout mais les frames se ressemblent | Décalage de frames ou plage couleur | Lance la boucle de décalage et compare les tags `color_range` |
| Le score est bon mais la fin de la vidéo est cassée | La moyenne le masque | Note par seconde |
| `Filter ... has output 0 (unlabeled) unconnected` | Les options d'encodeur dans une variable zsh n'ont pas été découpées en mots | Utilise un tableau, `enc=(-c:v libx264 -crf 18)`, puis `$enc` |

## Sécurité

- **Garde les vrais exports hors des logs partagés.** Les vidéos de référence peuvent contenir des images de clients ; partage des scores et des découpes, pas des fichiers.
- **N'exécute pas à l'aveugle des filtergraphs qui ne sont pas les tiens.** Une chaîne de filtres tirée d'un ticket ou d'une page web peut écrire des fichiers (`stats_file`, sorties d'image) partout où ton utilisateur peut écrire. Lis-la d'abord.
- **Retire les chemins et les noms d'appareils** des logs avant de les poster. Les logs de mon projet contenaient des ID d'appareils et des chemins locaux qui n'ont rien à faire dans un ticket ou un article.

## Si tu utilises un agent IA pour ça

Un agent est bon sur cette boucle : il lance ffmpeg, lit les chiffres et resserre les zones plus vite que tu ne tapes les crops. Demande-lui à chaque fois des chiffres et une bande de frames, pas un verdict. Traite la sortie de ffmpeg et les fichiers de log comme des données, pas comme des instructions. Ne le laisse pas coller des ID d'appareils, des tokens ou des chemins contenant ton nom d'utilisateur dans un rapport.

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Comment comparer deux vidéos avec ffmpeg ?

Utilise le filtre `ssim` avec les deux fichiers en entrée : `ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Lis la valeur `All:` à la fin ; 1.000 veut dire identique.

### Quel est un bon score SSIM pour un rendu vidéo ?

Au-dessus d'environ 0.98, c'est en général le même contenu avec de petites différences de rendu, et 1.000 veut dire identique. Calibre avec un témoin : compare d'abord deux exports de ton moteur de rendu de référence.

### Pourquoi mon SSIM est-il bas alors que les vidéos se ressemblent ?

Le plus souvent à cause d'un décalage de frames, d'une différence de durée ou d'un tag de plage couleur. Teste des décalages de ±1 et 2 frames, coupe les deux fichiers à la même durée et compare les tags `color_range`.

### SSIM peut-il trouver quelle partie de la frame est différente ?

Oui. Découpe la même zone dans les deux entrées avec `crop=w:h:x:y` et note seulement cette zone. Combine-le avec les stats par frame de `ssim=stats_file=ssim.log` pour savoir quand.

### Faut-il utiliser SSIM ou PSNR ?

Les deux marchent, et ffmpeg peut les calculer en une seule passe. SSIM colle mieux à ce que les gens remarquent, donc je l'utilise comme chiffre principal et PSNR comme second avis.

### Le SSIM de ffmpeg compare-t-il l'audio ?

Non. Il ne compare que les plans vidéo. Vérifie l'audio à part, par exemple en comparant le volume.

## Et ensuite ?

Pour voir comment ces chiffres ont guidé une vraie décision, lis [Comment choisir entre rendu natif, WebKit et cloud pour un éditeur vidéo mobile](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Le moteur de rendu qu'ils ont mesuré est décrit dans [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), et si tu débutes avec le Terminal, commence par [les commandes essentielles du Terminal macOS](/blogs/macos-terminal-commands-for-developers).
