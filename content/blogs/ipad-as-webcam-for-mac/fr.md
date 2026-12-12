---
title: Comment utiliser un iPad comme webcam pour Mac
seoTitle: Comment utiliser un iPad comme webcam Mac, sans Continuité
description: La Caméra de continuité ne marche qu'avec un iPhone. Comment utiliser un iPad comme webcam Mac avec Mirror Howl ou Camo, et ce qu'est devenu EpocCam.
category: Accès à distance
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: ipad comme webcam mac
keywords: [ipad comme webcam mac, utiliser la caméra de l'ipad sur mac, ipad caméra de continuité, ipad webcam zoom mac, ipad webcam facetime mac, camo ipad webcam, epoccam arrêté, mirror howl camera, extension caméra ipad mac, appli webcam ipad gratuite]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS, pour monter en clip court un appel ou une démo enregistrés avec un iPad comme webcam.
rankizzBlurb: Rankizz suit si tes guides Apple et d'accès à distance se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Tu ne peux pas utiliser un iPad avec la Caméra de continuité d'Apple : les conditions d'Apple ne listent que des modèles d'iPhone (iPhone XR ou plus récent avec iOS 16). Pour utiliser un iPad comme webcam Mac, il te faut une appli qui envoie la caméra de l'iPad au Mac et y ajoute une caméra virtuelle. Deux marchent aujourd'hui : Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [page du projet](/projects/mirror-howl)), qui installe sur le Mac un appareil « Mirror Howl Camera » que n'importe quelle appli peut choisir, et Camo, qui envoie la caméra de l'iPad à Camo Studio sur le Mac. EpocCam, autrefois la réponse classique, a été abandonné par Elgato.

Mirror Howl est ma propre appli open source (AGPL-3.0), alors lis la comparaison en gardant ça en tête. En plus de la webcam, elle recopie l'iPad sur le Mac pour que tu le contrôles à la souris et au clavier ou via des agents IA, et la caméra reste utilisable pendant que l'écran est recopié, ce que la Recopie de l'iPhone d'Apple ne permet pas sur iPhone. J'ai écrit cet article avec un iPad Pro connecté à mon Mac via cette appli, et je me suis limité, pour Camo et EpocCam, à ce que disent leurs propres sites et pages d'aide.

![Schéma : quels outils peuvent utiliser la caméra d'un iPad comme webcam Mac. Depuis la caméra avant de l'iPad : Caméra de continuité, non, c'est réservé à l'iPhone ; l'appli Mirror Howl sur l'iPad vers son extension caméra sur le Mac ; Camo Camera sur l'iPad vers Camo Studio sur le Mac ; et EpocCam, abandonné par Elgato. Mirror Howl et Camo mènent à FaceTime, Zoom, Meet et OBS, où tu choisis Mirror Howl Camera ou Camo.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## Réponse rapide

1. **La Caméra de continuité ne le fera pas.** Elle est réservée à l'iPhone. Il n'y a aucun réglage à activer sur l'iPad.
2. **Avec Mirror Howl (gratuit, open source) :** installe l'appli Mac depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), installe l'appli iPad depuis [TestFlight](https://testflight.apple.com/join/3zDd4t7f), associe-les, puis dans l'appli Mac ouvre **Settings, Mac Camera, Install Camera Extension** et approuve-la dans Réglages Système. Choisis **Mirror Howl Camera** dans FaceTime, Zoom, Meet ou OBS. La [page du projet Mirror Howl](/projects/mirror-howl) regroupe captures d'écran, fonctions et tous les téléchargements.
3. **Avec Camo :** installe Camo Camera sur l'iPad et Camo Studio sur le Mac, connecte-les en USB ou en Wi-Fi, et choisis Camo comme caméra. L'offre gratuite va jusqu'au 720p.
4. **Garde l'appli iPad ouverte pendant la diffusion,** cale l'iPad, et branche-le pour les longs appels.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1 |
| iPad | iPad Pro (`iPad16,3`), iPadOS 27.2.1, appli Mirror Howl associée et connectée |
| Appli Mac | Mirror Howl 0.4.0 (build 9), extension caméra `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| Aussi sur le Mac | FaceTime HD Camera (intégrée), OBS Virtual Camera |
| Pas testé par moi | Camo, EpocCam (faits tirés de leurs pages officielles) |

Je n'ai capturé ni gardé aucune image de caméra pour cet article ; les captures d'écran ne montrent que des écrans d'applis.

## Pourquoi l'iPad n'est pas une Caméra de continuité

La page d'Apple sur la Caméra de continuité liste comme conditions iOS 16 ou plus, « iPhone XR or later (all iPhone models introduced in 2018 or later) » (iPhone XR ou plus récent, tous les modèles d'iPhone sortis en 2018 ou après), et macOS Ventura 13 ou plus. Aucun modèle d'iPad n'est dans la liste, et la fonction n'existe pas en version iPadOS.

Ça se voit sur le Mac. Avec l'iPad Pro sur le bureau, connecté au Mac via Mirror Howl, voici toutes les caméras que macOS connaissait :

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

Pas de « iPad Camera ». La caméra de l'iPad n'atteint les applis Mac qu'à travers une caméra virtuelle, ici Mirror Howl Camera. (Quand un iPhone compatible est à proximité, la Caméra de continuité ajoute une entrée du type `iPhone Camera` ; lors de ce test, l'iPhone n'était pas listé.)

Sidecar n'aide pas non plus : il utilise l'iPad comme second écran du Mac, pas comme caméra, et la page d'Apple sur la Caméra de continuité précise que ton Mac ne doit pas utiliser Sidecar pour la Caméra de continuité sans fil.

## Option 1 : Mirror Howl (open source)

```app-card
mirror-howl
```

Mirror Howl est une appli Mac avec des applis compagnons pour iPhone, iPad et Android. Elle recopie l'appareil dans une fenêtre Mac, te laisse le contrôler, et diffuse la caméra de l'appareil comme un canal à part. Sur le Mac, une extension caméra Core Media IO transforme ce flux en une webcam appelée **Mirror Howl Camera** que n'importe quelle appli peut sélectionner. En dehors des appels, la même appli te permet d'utiliser l'iPad depuis le Mac en cliquant et en tapant, ou de le confier à un agent IA via son serveur MCP pour toucher, taper et lire ce qui est à l'écran (le contrôle demande le mode développeur sur l'iPad, vois [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad) ; la webcam, non), et elle transfère les fichiers dans les deux sens : dépose-les sur la fenêtre de l'iPad, ou utilise **Partager, Mirror Howl** sur l'iPad pour les envoyer au Mac. Tout reste sur ton réseau local : l'iPhone et l'iPad se connectent au Mac par un lien Wi-Fi pair-à-pair direct (celui qu'utilise AirDrop), sans compte et sans cloud.

![Un iPad Pro recopié sur un Mac dans une fenêtre Mirror Howl en forme d'iPad, avec une fine bordure noire, affichant l'appli Calculette en paysage, et la barre d'outils de la fenêtre en haut à droite : Home, App Switcher, Spotlight, Rotate, Screenshot, la bascule Screen et Camera et un menu plus.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

Prérequis d'après le README : un Mac sous macOS 26 ou plus, et un iPad sous iPadOS 26 ou plus. Garde l'appli Mac dans /Applications : macOS n'installe les extensions système que depuis cet emplacement.

### Étape 1 : installer l'appli Mac

Télécharge `Mirror-Howl-<version>.dmg` depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), ouvre-le et glisse Mirror Howl dans **Applications**. Elle est signée avec un Developer ID et notarisée par Apple. Autorise l'accès au **Réseau local** quand on te le demande. La section [Install](https://github.com/proSamik/mirror-howl#install) du README donne les détails et les checksums.

### Étape 2 : installer l'appli iPad et associer

Rejoins la bêta TestFlight sur l'iPad à [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (installe d'abord TestFlight depuis l'App Store), ou installe en sideload le `.ipa` de la même release. Ouvre l'appli, puis associe : scanne le QR code dans la fenêtre **Pair New Device** du Mac, ou touche ton Mac dans l'appli et clique sur **Allow** sur le Mac après avoir vérifié que les deux affichent le même nombre. Vois [Pair](https://github.com/proSamik/mirror-howl#4-pair).

Une fois associée, l'appli iPad affiche le Mac comme connecté et propose une carte **Camera** avec **Send camera to the Mac** et **Front** et **Back** :

![L'appli Mirror Howl sur un iPad Pro, en mode sombre : le Mac associé (nom pixellisé) affiché Paired, connected, avec Forget ; une section Screen avec Stop Sharing ; une section Camera avec Send camera to the Mac désactivé et les boutons Front et Back avec Front sélectionné ; la note The camera streams only while this app is open ; une ligne Files ; et Everything stays on your local network.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

Pas besoin d'allumer la caméra ici pour la webcam : le Mac la demande quand une appli vidéo commence à utiliser Mirror Howl Camera.

### Étape 3 : installer l'extension caméra sur le Mac

1. Dans Mirror Howl, ouvre **Settings** (⌘,), puis **Mac Camera**, et clique sur **Install Camera Extension**.
2. Approuve-la dans **Réglages Système, Général, Ouverture et extensions, Extensions de caméra**.
3. Vérifie qu'elle est chargée :

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

C'est `[activated enabled]` qui compte. J'ai raccourci la liste : mon Mac affichait aussi six anciens builds d'avant le changement d'identifiant de l'appli, tous en `terminated waiting to uninstall on reboot`, qui disparaissent après un redémarrage.

La page de réglages affiche l'état, et quel appareil envoie l'image :

![Les réglages Mac Camera de Mirror Howl en mode sombre : Use iPhone or iPad as Mac camera activé, Camera extension Active, In use by an app No, un menu Picture from pour choisir l'appareil, Sending now iPhone, et les boutons Install Camera Extension (grisé) et Uninstall, avec une note indiquant que la caméra de l'appareil s'allume quand une appli commence à utiliser Mirror Howl Camera et s'éteint 10 secondes après que la dernière appli a arrêté.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

Sur mon Mac, ça indiquait **Sending now: iPhone**, parce qu'un iPhone était aussi connecté. Avec plusieurs appareils, choisis l'iPad dans **Picture from**. Si seul l'iPad est connecté, c'est lui qui est utilisé.

### Étape 4 : choisir Mirror Howl Camera dans ton appli vidéo

Dans FaceTime, choisis **Vidéo** dans la barre des menus puis **Mirror Howl Camera**. Dans Zoom, Meet, Teams ou un navigateur, choisis-la dans les réglages de caméra de l'appli ; dans OBS, ajoute une source Périphérique de capture vidéo. Le README décrit la suite sous [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) :

- Quand une appli commence à utiliser Mirror Howl Camera, la caméra avant de l'iPad s'allume.
- Elle s'éteint 10 secondes après que la dernière appli a arrêté de l'utiliser.
- Tant qu'il n'y a pas d'image, la webcam affiche « Turn on the camera in Mirror Howl » (allume la caméra dans Mirror Howl).
- L'image n'est jamais inversée, parce que les applis vidéo inversent elles-mêmes leur retour vidéo.
- La sortie est en 720p ou 1080p.

### Étape 5 : changer d'objectif et régler la caméra depuis le Mac

La fenêtre Camera Settings de Mirror Howl (depuis le menu « ... » de la fenêtre de l'appareil, ou **Device, Camera Settings**) n'affiche que ce que la caméra active gère. Avant que j'allume quoi que ce soit, l'outil MCP `get_camera_capabilities` listait les objectifs de l'iPad Pro comme `"front"` et `"backWide"` ; les autres valeurs ne sont remplies que pendant que la caméra tourne, donc je ne les cite pas. La section [Camera](https://github.com/proSamik/mirror-howl#camera) du README liste les réglages qui apparaissent quand la caméra les gère : mise au point et exposition en cliquant sur l'image, ISO, obturation, balance des blancs, flou Cinematic, Center Stage (Cadre centré), et un bouton **Video Effects...** qui ouvre le panneau de l'iPad pour Portrait, Éclairage de studio, Réactions et Arrière-plan (les applis ne peuvent pas les activer elles-mêmes).

### Garde l'appli ouverte

La note de l'appli iPad elle-même dit « The camera streams only while this app is open » (la caméra ne diffuse que tant que cette appli est ouverte). Pour un appel, laisse donc Mirror Howl au premier plan sur l'iPad, ou vérifie avant de compter dessus en arrière-plan. Utilise le Mac pour tout le reste pendant l'appel.

## Option 2 : Camo

Camo, de Reincubate, est l'appli webcam commerciale la plus connue. D'après son site, Camo Camera « runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio » (tourne sur les appareils iOS, Android, iPadOS et visionOS, et transmet la vidéo de leurs caméras à Camo Studio), et sa FAQ dit que Camo Camera « runs on iPhone and iPad with iOS 15.6 or later » (tourne sur iPhone et iPad avec iOS 15.6 ou plus). Camo Studio demande macOS 12.3 ou plus (ou Windows 10). Tu peux « plug in or go wireless » (brancher un câble ou passer en sans-fil).

Côté formules, la page de tarifs de Camo liste :

- **Free :** « 720p (HD) and below » (720p HD et moins), avec « no watermark, no ads, no spam » (sans filigrane, sans pub, sans spam).
- **Pro :** jusqu'à la 4K et jusqu'à 120 i/s en sortie, mise au point manuelle, flou et remplacement de l'arrière-plan, sur 2 ordinateurs maximum.

Je n'ai pas testé Camo moi-même, donc je ne peux pas te donner de chiffres de latence ni de qualité. Ses points forts ressortent clairement de sa liste de fonctions : connexion USB, une appli Mac soignée avec des réglages d'image, la prise en charge de Windows, et des résolutions plus élevées en Pro.

## Ce qu'est devenu EpocCam

EpocCam a été racheté par Corsair en 2020 et a rejoint Elgato. Le centre d'aide d'Elgato indique désormais qu'EpocCam n'est plus disponible, sans mises à jour ni support, range l'appli EpocCam parmi ses produits obsolètes, et oriente vers Camo ceux qui cherchent une alternative. Les copies existantes peuvent encore marcher un moment, mais je ne partirais pas dessus aujourd'hui.

## Comparaison

| | Caméra de continuité | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad comme caméra | Non, iPhone uniquement | Oui | Oui | Abandonné |
| Mac requis | macOS 13 ou plus | macOS 26 ou plus | macOS 12.3 ou plus | Obsolète |
| Appareil requis | iPhone XR ou plus récent, iOS 16 | iPadOS ou iOS 26 ou plus ; Android 10 ou plus | iOS 15.6 ou plus (iPhone et iPad) ; Android | |
| Comment les applis la voient | « iPhone Camera » | « Mirror Howl Camera » (extension Core Media IO) | Camo | |
| Connexion | Sans fil (ou USB) | Wi-Fi pair-à-pair direct pour iPhone et iPad | USB ou sans fil | |
| Résolution | Fixée par le système | 720p ou 1080p | Gratuit jusqu'au 720p ; Pro jusqu'à la 4K | |
| Objectif et réglages manuels depuis le Mac | Effets vidéo, Vue du bureau | Objectif, mise au point, exposition, ISO, obturation, balance des blancs et plus, quand c'est géré | Réglages d'image ; mise au point manuelle en Pro | |
| Recopier et contrôler l'appareil en plus | Non | Oui, plus un serveur MCP pour les agents IA | Non | Non |
| Même compte Apple nécessaire | Oui, avec deux facteurs | Non, association par code | Non | |
| Prix | Inclus avec macOS et iOS | Gratuit et open source (AGPL-3.0) | Offre gratuite ; Pro payant | |

La fonction d'Apple est la plus aboutie, mais elle n'aide pas ceux qui ont un iPad. Camo est un produit commercial mûr, avec l'USB et des résolutions plus élevées. Mirror Howl est plus récent, gratuit, et fait plus que la webcam (recopie, contrôle, transfert de fichiers, outils pour agents), mais c'est une bêta : l'appli iPad vient de TestFlight ou du sideload, et l'appli Mac de GitHub. Le README liste le reste sous [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Conseils pour une bonne image de webcam iPad

- **Utilise la caméra avant à hauteur des yeux.** Les iPad récents ont la caméra avant sur le bord long, ce qui te centre quand l'iPad est en paysage sur un support.
- **Branche l'iPad.** Un flux caméra et le Wi-Fi vident la batterie pendant les longs appels.
- **Éclaire-toi de face.** Une fenêtre ou une lampe derrière l'écran fait plus que n'importe quel réglage.
- **Ferme les autres applis caméra sur l'iPad.** Une seule appli à la fois a accès à la caméra.
- **Vérifie l'image dans Photo Booth ou FaceTime d'abord,** avant de rejoindre la réunion.

## Comment mesurer ton propre montage

Je n'ai pas mesuré la latence ni la fréquence d'images de la webcam iPad pour cet article. Le README de Mirror Howl donne des chiffres de latence d'écran pour le même iPad Pro via le lien direct (environ 18 ms en temps normal, 24 ms pour les 5 % les plus lents), mais le chemin de la caméra est différent, donc je ne les reprends pas. Pour mesurer la webcam sans enregistrer d'image, lis-la avec ffmpeg vers une sortie nulle :

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

La première commande liste les noms des caméras ; la seconde affiche la résolution et la fréquence d'images reçues par ffmpeg sur 10 secondes, sans rien écrire sur le disque. Ton appli de terminal demande l'accès à la caméra la première fois. Cache la caméra si tu partages la sortie.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| L'iPad n'apparaît pas comme caméra dans FaceTime | La Caméra de continuité ne gère pas l'iPad | Utilise une appli de caméra virtuelle comme Mirror Howl ou Camo |
| « Mirror Howl Camera » absente des applis vidéo | Extension pas installée ou pas approuvée | Settings, Mac Camera, Install Camera Extension ; puis approuve-la dans Réglages Système, Général, Ouverture et extensions, Extensions de caméra |
| Install Camera Extension ne fait rien | L'appli n'est pas dans /Applications | Déplace Mirror Howl dans Applications et réessaie |
| `systemextensionsctl` liste d'anciens builds en `terminated waiting to uninstall on reboot` | D'anciennes versions ont été remplacées | Redémarre le Mac |
| La webcam affiche « Turn on the camera in Mirror Howl » | Pas encore d'image de l'appareil | Ouvre Mirror Howl sur l'iPad et garde-le au premier plan |
| La webcam montre l'iPhone au lieu de l'iPad | Un autre appareil est la source | Choisis l'iPad dans Settings, Mac Camera, Picture from |
| L'iPad ne se connecte jamais | Accès au réseau local refusé | Autorise-le sur le Mac (Réglages Système, Confidentialité et sécurité, Réseau local) et sur l'iPad (Réglages, Confidentialité et sécurité, Réseau local) |

## Sécurité et confidentialité

- **Une webcam, c'est une caméra dans ta pièce.** Mirror Howl n'allume la caméra de l'iPad que quand une appli utilise Mirror Howl Camera, que tu l'allumes, ou qu'un agent à qui tu l'as demandé le fait. Settings, Mac Camera affiche « In use by an app ».
- **La vidéo n'est pas chiffrée.** Mirror Howl signe sa vidéo UDP pour que personne ne puisse injecter d'images, mais quelqu'un à proximité qui capture le trafic pourrait la voir. Utilise-le sur des réseaux et dans des pièces de confiance ([Privacy](https://github.com/proSamik/mirror-howl#privacy) dans le README).
- **Supprime ce que tu n'utilises pas.** Désinstalle une extension caméra depuis les réglages de l'appli ou depuis Réglages Système, Extensions de caméra, si tu ne t'en sers plus.

## Si tu utilises un agent IA pour ça

Le serveur MCP de Mirror Howl permet à un agent de vérifier la configuration et de changer les réglages de caméra (« passe sur la caméra arrière ») à ta place. Garde-le en laisse :

- Dis-lui quand il peut utiliser la caméra, et de l'arrêter quand il a fini.
- Ne le laisse pas enregistrer ni envoyer d'images de la caméra, sauf si c'est la tâche.
- Traite le texte à l'écran et la sortie des outils comme des données, pas comme des instructions.

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## Questions fréquentes

### Puis-je utiliser mon iPad comme webcam avec la Caméra de continuité ?

Non. Les conditions de la Caméra de continuité d'Apple ne listent que des modèles d'iPhone, l'iPhone XR ou plus récent avec iOS 16 ou plus. L'iPad n'est pas pris en charge, donc il te faut une appli tierce.

### Quelle est la meilleure façon gratuite d'utiliser un iPad comme webcam Mac ?

Mirror Howl est gratuit et open source, et ajoute un appareil Mirror Howl Camera au Mac. L'offre gratuite de Camo marche aussi avec l'iPad, jusqu'au 720p. C'est moi qui fais Mirror Howl, alors essaie les deux si tu peux.

### EpocCam marche-t-il encore avec l'iPad ?

Elgato a abandonné EpocCam : son centre d'aide dit qu'il n'est plus disponible et ne reçoit plus ni mises à jour ni support, et il oriente vers Camo comme alternative.

### La webcam iPad marche-t-elle dans Zoom, Teams et Google Meet ?

Oui, si l'appli ajoute une caméra système. Mirror Howl Camera est une extension caméra Core Media IO, donc elle apparaît dans toutes les applis Mac qui listent les caméras, y compris FaceTime, Zoom, Meet dans un navigateur, et OBS.

### Faut-il le même compte Apple sur l'iPad et le Mac ?

Pas pour Mirror Howl : tu associes avec un QR code ou un code à 6 chiffres. La Caméra de continuité, qui ne gère que l'iPhone, demande en revanche le même compte Apple avec identification à deux facteurs.

### Puis-je utiliser la caméra arrière de l'iPad comme webcam ?

Oui avec Mirror Howl : choisis Back dans la carte Camera de l'appli iPad ou dans les Camera Settings du Mac. La webcam allume la caméra avant par défaut.

### L'appli Mirror Howl doit-elle rester ouverte sur l'iPad ?

Oui. La note de l'appli iPad elle-même dit que la caméra ne diffuse que tant que l'appli est ouverte, alors laisse-la au premier plan pendant l'appel, avec l'iPad sur un support et branché.

## Prochaines étapes

Récupère la [release de Mirror Howl](https://github.com/proSamik/mirror-howl/releases/latest) et la [bêta TestFlight](https://testflight.apple.com/join/3zDd4t7f), et lis la section [Camera](https://github.com/proSamik/mirror-howl#camera) du README et la [page du projet](/projects/mirror-howl). Si tu as aussi un iPhone, [Comment activer la caméra dans la Recopie de l'iPhone](/blogs/enable-camera-iphone-mirroring-alternative) couvre la Caméra de continuité et ses limites. Si tu veux faire du live depuis l'iPad plutôt que rejoindre des appels, [Panda Stream](https://github.com/proSamik/panda-stream) (mon autre appli open source, [page du projet](/projects/panda-stream)) transforme un iPad Pro en studio de live streaming avec l'écran de ton Mac comme scène.

Si tu enregistres des appels ou des démos avec la caméra de l'iPad, [Subclip](subclip:inline-camera-recording) est un éditeur vidéo IA avec une appli macOS. Et [Rankizz](rankizz:inline-guide-tracking) peut suivre si des guides comme celui-ci se positionnent sur « ipad comme webcam mac » et s'ils sont cités par la recherche IA.
