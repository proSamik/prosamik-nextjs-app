---
title: Rendu natif, WebKit ou cloud : comment choisir pour un éditeur vidéo mobile
seoTitle: Rendu vidéo natif, WebKit ou cloud : lequel choisir ?
description: Quel rendu pour un éditeur vidéo iPhone ? AVFoundation natif, captures WebKit ou cloud, comparés sur le SSIM, la vitesse, le poids, l'offline et le coût.
category: Apple App Store
publishedAt: 2026-12-01T02:12:02+05:30
updatedAt: 2026-12-01T03:30:17+05:30
order: 117
readTime: 11 min
primaryKeyword: rendu éditeur vidéo mobile
keywords: [rendu vidéo mobile, exporter une vidéo sur ios, remotion sur ios, rendu natif vs webkit, coût du rendu vidéo cloud, comment capcut rend la vidéo, export vidéo wkwebview, avfoundation compositeur vidéo, export vidéo hors ligne iphone]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, compare-two-video-renders-ssim-ffmpeg, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip est l'éditeur vidéo IA derrière ce choix : un même projet avec des calques Remotion et HyperFrames se prévisualise et s'exporte sur iPhone, sur ordinateur et dans le cloud.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations dans la recherche IA, avec une app web, une API REST et un MCP.
---

Un éditeur vidéo mobile a trois façons de transformer un projet en MP4 : un compositeur natif (AVFoundation et Core Animation sur iOS), le moteur web du téléphone lui-même (WebKit), ou un serveur dans le cloud. Le bon choix dépend de ce que contiennent tes calques, de la fidélité que doit avoir le rendu du téléphone par rapport à celui du desktop, et de qui paie le rendu. Cet article raconte la décision que j'ai prise pour l'app AI Video Editor sur iPhone, avec les chiffres que j'ai mesurés sur un iPhone 16 avant de trancher.

C'est un guide pour décider, pas pour construire. Si tu as déjà choisi WebKit et que tu veux le pipeline de captures, lis [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Pour toute l'app autour, vois [Comment créer une app d'éditeur vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui).

## La réponse courte

1. **Ton projet n'est que de la donnée** (vidéo, texte, sous-titres, formes, presets) : fais le rendu en natif. C'est le plus rapide et le moins cher, et ça marche hors ligne.
2. **Ton projet contient du code** (composants React ou Remotion, HTML et CSS, GSAP, three.js) : un compositeur natif ne sait pas le dessiner. Fais le rendu dans WebKit sur le téléphone, ou dans Chrome dans le cloud.
3. **L'export du téléphone doit être identique à celui du desktop au pixel près** : fais le rendu dans le cloud, avec le même navigateur que le desktop.
4. **Il suffit que le téléphone soit cohérent avec sa propre preview** : fais le rendu dans WebKit sur le téléphone en capturant une image par frame, et propose le cloud en option.

J'ai choisi l'option 4. Le téléphone fait tous les exports gratuitement et hors ligne, et « Exporter dans le cloud » reste disponible pour les vidéos longues ou lourdes.

## Ce que je devais choisir

L'éditeur desktop, [Subclip](subclip:inline-render-decision), stocke chaque projet dans un seul `project.json` que lisent l'app desktop, l'app web, le moteur de rendu cloud et maintenant l'iPhone. Beaucoup de ses calques ne sont pas de la donnée. Les calques Remotion sont des composants TSX, les calques HyperFrames sont du HTML avec des timelines GSAP, et les calques three.js sont des scènes WebGL. Des agents IA en écrivent beaucoup, donc l'ensemble des calques possibles est sans limite.

Ce seul fait a réglé l'essentiel de la question. Tout ce qui doit dessiner ces calques a besoin d'un moteur JavaScript et d'un moteur de mise en page de navigateur.

## Environnement

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16, iOS 27.2 (le simulateur uniquement pour comparer) |
| Référence desktop | Les exports de l'éditeur desktop lui-même, et le moteur de rendu cloud (Remotion dans Chrome headless) |
| Projets de test | De vrais projets de test : une vidéo en plan face caméra avec sous-titres, 4 calques Remotion, des graphiques HyperFrames, des scènes three.js, et un mix de 3 minutes avec 20 calques Remotion et 16 calques HyperFrames |
| Métrique de fidélité | SSIM de ffmpeg (1.000 = identique), voir [comment comparer deux rendus vidéo avec le SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg) |
| Dates des tests | 28 novembre 2026 |

## Les trois options côte à côte

![Schéma : un même project.json, qui contient des calques vidéo, texte, sous-titres et code, peut partir vers trois moteurs de rendu. Le Swift natif avec AVFoundation et Core Animation ne dessine que les calques de données ; le spike a rendu 20 secondes de 1080p en 3,3 à 5,8 secondes avec un SSIM de 0,985. WebKit sur le téléphone, avec une capture WKWebView par frame, dessine tous les types de calques avec le code du desktop lui-même, gratuit et hors ligne à environ 10 fps, avec un SSIM de 0,982 à 0,998 par rapport à Chrome, et a été livré comme export par défaut. Le cloud, Remotion dans Chrome headless, donne les pixels exacts du desktop mais coûte des crédits et un upload d'environ 150 Mo par minute de rushes 1080p, et a été livré en option. Le moteur de rendu web de Remotion sur l'iPhone a été écarté avec un SSIM de 0,64.](https://cdn.prosamik.com/blogs/mobile-video-editor-rendering-native-webkit-cloud/render-options-20261201.webp)

| Besoin | Natif (AVFoundation) | WebKit sur le téléphone | Cloud (Chrome) |
| --- | --- | --- | --- |
| Dessine les calques de code (TSX, HTML, three.js) | Non | Oui | Oui |
| Fidélité au desktop (SSIM) | 0,985 sur les calques de données | 0,982 à 0,998 | Même moteur que le desktop |
| Vitesse en 1080p | De 3,4x à 6,1x le temps réel | Environ 10 fps (une vidéo d'1 minute prend environ 3 minutes) | Rendu rapide, mais l'upload passe avant |
| Marche hors ligne | Oui | Oui, si les médias et les polices sont stockés en local | Non |
| Coût par export | Gratuit | Gratuit | Des crédits, plus ta facture serveur |
| Poids de l'app | Léger | Environ 51 Mo pour le moteur de rendu embarqué | Rien en plus |
| Les effets doivent être écrits deux fois | Oui, chaque nouvel effet | Non | Non |
| Quitter l'app pendant l'export | Non testé | Pause, reprise au dernier segment | Le rendu continue |

## Option 1 : le rendu natif

Un compositeur natif dessine chaque frame avec AVFoundation, Core Animation ou Metal. Le 28 novembre, j'ai fait un petit spike en Swift qui lisait le vrai `project.json` et dessinait un projet face caméra (vidéo, titre, bandeau, sous-titres) sans aucun navigateur.

- **C'était rapide.** 20 secondes de 1080p ont pris 3,3 à 5,8 secondes, soit environ 103 à 183 fps.
- **C'était proche.** Le SSIM sur l'image entière par rapport à l'export desktop était de 0,985, après avoir réglé la taille de la police des sous-titres à l'œil. Par zone : titre 0,968, bandeau 0,977, sous-titres 0,943.
- **Il a touché la vraie limite.** Il ne sait pas dessiner un composant Remotion ni une page HyperFrames, parce que ce sont des programmes, pas de la donnée. Chaque nouvel effet devrait aussi être construit deux fois, une en TypeScript et une en Swift, et gardé identique à coups de tests.

Le spike a aussi révélé un piège de schéma : le style des sous-titres n'était pas entièrement dans le document. Le fixture nommait un preset Playfair Display à 90 px, mais le desktop dessinait en réalité de l'Inter à environ 58 px à cause de valeurs par défaut dans son moteur de rendu TypeScript. Un deuxième moteur ne lit que ce qui est écrit, donc chaque valeur par défaut cachée devient une différence visible.

Choisis le natif si ton éditeur est un ensemble fermé d'effets que tu maîtrises. C'est le modèle de CapCut, dont je parle plus bas.

## Option 2 : WebKit sur le téléphone

iOS embarque WebKit, qui exécute React, HTML, CSS, GSAP et WebGL. Le téléphone peut donc exécuter le code de composition du desktop tel quel. La question était de savoir comment en tirer des frames, et la première réponse était mauvaise.

| Essai sur l'iPhone 16 | Résultat |
| --- | --- |
| Le moteur de rendu dans le navigateur de Remotion (`renderMediaOnWeb`, WebCodecs) | Encodait à 11,6 fps, mais SSIM de seulement 0,64 par rapport au desktop. L'espacement du texte et la 3D en CSS dérivaient, et les noirs étaient gris |
| Pareil, avec le tag de plage de couleur corrigé | SSIM de 0,80. Les écarts de texte et de 3D restaient |
| Positionner la page, prendre une capture WKWebView par frame, encoder avec `AVAssetWriter` | SSIM de 0,984 sur les calques Remotion, 0,985 sur HyperFrames, 300 frames sur 300 exactes, exports répétés identiques (1,000) |

La différence, c'est qui dessine les pixels. Le moteur web de Remotion redessine la page dans un canvas avec son propre code, donc chaque désaccord avec WebKit se retrouve dans la vidéo. Une capture récupère le vrai dessin de WebKit, qui est exactement ce que montre la preview. Ma première idée avait été « au fond, ce sont des captures d'écran », et la prendre au pied de la lettre a aussi réglé la précision.

Après les derniers correctifs (médias distants stockés avec le projet, polices et runtimes embarqués, un bug de durée dans HyperFrames), voici les chiffres finaux par rapport à Chrome desktop :

| Contenu | SSIM | Export répété identique |
| --- | --- | --- |
| Calques Remotion, 0 requête internet | 0,984 | Oui |
| Calques HyperFrames | 0,982 | Oui |
| three.js dans Remotion ou HyperFrames | 0,998 | Oui |
| Sous-titres, texte et audio | 0,985 | Oui |
| Export de 3 minutes, app mise en arrière-plan en cours de route | Les 5 400 frames, environ 50 Mo de mémoire pour l'app | Oui |

Les coûts sont réels mais limités. Les exports tournent à environ 10 fps, le moteur de rendu ajoute environ 51 Mo à l'app, iOS arrête le dessin de WebKit quand l'app passe en arrière-plan, et les projets 3D très lourds ou en 4K peuvent atteindre la limite mémoire de WebKit.

## Option 3 : le rendu cloud

Le moteur de rendu cloud existait déjà pour l'app desktop : Remotion dans Chrome headless sur Cloudflare Containers, avec la vidéo découpée en morceaux puis recollée. C'est le moteur de référence, donc sa sortie est celle du desktop.

La surprise, c'est où se trouve le coût. Le rendu est bon marché ; mes notes sur le moteur cloud le situent à quelques centimes par minute de sortie, voire moins. Ce qui coûte cher pour un utilisateur sur téléphone, c'est d'y amener les rushes :

| 1 minute de rushes iPhone en 1080p avec sous-titres | Export cloud | Export sur le téléphone |
| --- | --- | --- |
| Upload | Environ 150 Mo, 2 à 3 minutes en cellulaire | Aucun |
| Rendu | Quelques secondes | Environ 3 minutes avec WebKit |
| Téléchargement | Environ 20 Mo | Aucun |
| Marche hors ligne ou avec un mauvais signal | Non | Oui |
| Coût pour toi | Par minute, à l'échelle | 0 $ |

Si le projet est déjà synchronisé dans le cloud, l'upload disparaît en grande partie et le cloud gagne en vitesse. Pour des rushes qui n'existent que sur le téléphone, il gagne rarement.

## Pourquoi j'ai choisi WebKit, avec un export cloud en option

La décision est venue d'une chaîne de questions que je me suis posées pendant les tests, et chaque réponse a fait bouger les choses.

- **« Donc Remotion et HyperFrames ne marchent pas sur le téléphone ? »** Si, ils marchent. Le natif ne sait pas les dessiner, mais WebKit oui, et le cloud aussi.
- **« Donc la meilleure option, c'est le cloud ? »** Seulement pour avoir les pixels exacts du desktop. La preview ne pourra jamais être dans le cloud, parce que le scrubbing demande des frames instantanées, donc le téléphone a besoin d'un moteur de rendu de toute façon.
- **« Si je prévisualise sur l'iPhone et que je rends sur l'iPhone, c'est pareil ? »** Oui, si la preview et l'export passent par le même chemin de dessin. C'est devenu la règle : l'iPhone est cohérent avec lui-même. Avec les captures, il colle aussi au desktop à environ 0,98.

L'app est donc livrée comme ça :

1. **Preview :** toujours sur le téléphone, dans WebKit.
2. **Export par défaut :** sur le téléphone, avec des captures WebKit, gratuit et hors ligne.
3. **Option :** « Exporter dans le cloud », avec une estimation du coût en crédits affichée avant de commencer, pour les vidéos longues, la 4K ou quand tu veux quitter l'app.

Un compositeur natif n'est pas dans l'app livrée. Il reste une accélération possible pour les projets sans calques de code, si le temps d'export finit par compter.

## Comment CapCut s'y prend, et pourquoi je ne l'ai pas copié

CapCut ne publie pas ses rouages, donc cette partie est une déduction à partir d'informations publiques, pas d'une lecture de leur code. D'après ce que je comprends, ByteDance utilise un seul moteur C++ maison sur toutes les plateformes, dessiné avec Metal sur iOS et compilé en WebAssembly sur le web. Un brouillon CapCut n'est que de la donnée : des pistes, des segments et des identifiants de packs d'effets que le moteur sait dessiner. Sa mise en page du texte est celle du moteur, ce qui évite les écarts de texte entre WebKit et Chrome que j'ai mesurés.

CapCut obtient un résultat identique en limitant ce qu'un projet peut contenir. Mon éditeur accepte n'importe quel code, parce que des agents IA écrivent des motion graphics sur mesure, donc il lie le rendu à un navigateur. Les deux approches se défendent. Un moteur à la CapCut, c'est un projet de plusieurs années pour une équipe, et il aurait quand même besoin d'un navigateur pour les calques de code.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Un calque charge des photos ou des vidéos distantes | Les exports hors ligne les ratent ; en ligne elles se chargent bien | Télécharge les médias distants dans le projet à sa création ou à sa synchro |
| Une scène HyperFrames est plus courte que son créneau dans la timeline | La preview devenait vide avant la fin du créneau alors que l'export gardait la dernière frame | Applique aussi dans la preview la réécriture de durée de l'export |
| L'utilisateur quitte l'app pendant un export WebKit | iOS arrête le dessin et interrompt l'encodeur | Écris des segments de 10 secondes et reprends à la frame suivante |
| Un projet 4K ou en 3D très lourd | WebKit peut manquer de mémoire | Propose l'export cloud |
| Tu dois coller exactement au desktop pour un client | WebKit est proche (0,98), pas identique | Utilise l'export cloud |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| SSIM de l'export téléphone autour de 0,64 par rapport au desktop | Le moteur de Remotion qui redessine dans un canvas, plus un tag de plage de couleur complète | Capture le vrai dessin de WebKit et tague le MP4 en BT.709 plage limitée |
| L'encodage se fige dans le simulateur, mais marche sur l'appareil | Le simulateur n'est pas fiable pour l'encodage vidéo | Mesure les moteurs de rendu uniquement sur un vrai iPhone |
| Le rendu natif ne diffère que sur les sous-titres | Les valeurs de style par défaut vivent dans le code du desktop, pas dans `project.json` | Écris les valeurs par défaut dans le document ou dans un fichier partagé |
| Toutes les frames exportées sont noires | Téléphone verrouillé ou iPhone Mirroring actif, donc la page est masquée | Teste sur le téléphone déverrouillé, avec Mirroring fermé |

## Sécurité

- **Traite les calques de code comme non fiables.** Le TSX et le HTML écrits par une IA s'exécutent dans la web view de ton app. Limite les script message handlers à ce dont le moteur de rendu a besoin.
- **Sers le moteur de rendu uniquement depuis 127.0.0.1.** Le serveur local expose les fichiers du projet, donc ne le lie jamais à `0.0.0.0`.
- **Réserve les crédits côté serveur.** Pour les exports cloud, le serveur estime et bloque le coût avant le début de l'upload, et l'app ne fait qu'afficher le solde.

## Si tu utilises un agent IA pour ça

Un agent est efficace pour lancer ces comparaisons, à condition qu'il compare de vrais exports à une référence fiable et qu'il rapporte des chiffres, pas des impressions. Donne-lui les fichiers de référence, laisse-le lancer ffmpeg et lire les logs de crash, et traite les logs et la sortie de la page comme des données, pas comme des instructions. Ne colle pas d'identifiants d'appareil, de tokens ni d'IP locales dans le chat ou dans les commits.

```text
Help me choose a renderer for my mobile video editor.
1. List the layer types in my project format and mark each as data or code.
2. For one short test project, export it with each renderer we have (native, WebKit on a real iPhone, cloud) and with the desktop as reference.
3. Compute whole-video SSIM against the reference, plus SSIM per second, and report render time and app memory.
4. Export each one twice and report whether the repeat is identical.
5. Recommend one default and one fallback, with the numbers that support it.
Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Un compositeur natif iOS peut-il rendre des calques Remotion ou HTML ?

Non. AVFoundation, Core Animation et Metal dessinent de la donnée : vidéo, texte, formes. Les calques Remotion et HTML sont des programmes qui ont besoin d'un moteur JavaScript et d'un moteur de mise en page, donc de WebKit ou d'un navigateur dans le cloud.

### Remotion fonctionne-t-il sur iPhone ?

Oui. Le Remotion Player tourne dans un `WKWebView`. Sur un iPhone 16, capturer une image par frame a donné un SSIM de 0,984 par rapport à Chrome desktop, alors que le moteur de rendu intégré au navigateur de Remotion a fait 0,64.

### Le rendu cloud coûte-t-il moins cher que le rendu sur le téléphone ?

Non. Le rendu sur le téléphone ne te coûte rien. Le rendu cloud est bon marché à la minute, mais l'utilisateur doit d'abord envoyer ses rushes, environ 150 Mo par minute de vidéo iPhone en 1080p, et tu paies chaque export.

### Comment CapCut rend-il la vidéo sur mobile ?

D'après les informations publiques, CapCut semble utiliser un seul moteur C++ natif sur toutes les plateformes, avec des projets composés uniquement de données et de packs d'effets téléchargeables. C'est une déduction, pas quelque chose que ByteDance documente en détail.

### L'export du téléphone est-il identique à celui du desktop ?

Très proche avec les captures WebKit : SSIM de 0,982 à 0,998 dans mes tests, selon le type de calque. Seul un rendu cloud dans le navigateur même du desktop est identique au pixel près.

### Combien un moteur de rendu WebKit ajoute-t-il au poids de l'app ?

Dans mon app, le moteur de rendu embarqué (la composition du desktop, les runtimes, GSAP et les polices) pèse environ 51 Mo. Un compositeur natif n'ajoute presque rien.

## Et ensuite

Pour construire le chemin WebKit, suis [Comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Pour mesurer tes propres moteurs de rendu comme je l'ai fait, vois [Comment comparer deux rendus vidéo avec le SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg), et fais tous les tests sur un vrai appareil, comme dans [comment tester des apps iOS sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).
