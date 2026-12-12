---
title: Les meilleures façons d'envoyer des fichiers entre Android et Mac sans câble
seoTitle: Envoyer des fichiers entre Android et Mac sans fil
description: Mirror Howl, LocalSend, Quick Share, KDE Connect et Google Drive comparés pour transférer des fichiers sans fil entre Android et Mac, avec un test de 200 Mo.
category: Accès à distance
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: transférer fichiers android vers mac
keywords: [transférer fichiers android vers mac, envoyer fichiers android mac sans fil, transfert android mac sans câble, localsend android mac, quick share mac, quick share airdrop android, kde connect mac, envoyer fichiers mac vers android, partager vers mac android, mirror howl fichiers]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS qui peut se connecter à des serveurs MCP, pour que les vidéos du téléphone passées sur le Mac partent direct au montage.
rankizzBlurb: Rankizz suit si tes tutos Android et Mac se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour échanger des fichiers entre un téléphone Android et un Mac sans câble, tu as trois familles d'outils : les applis qui envoient directement sur ton réseau local (Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [page du projet](/projects/mirror-howl)), LocalSend, KDE Connect), Quick Share de Google, qui peut maintenant passer des fichiers à AirDrop sur certains téléphones, et le stockage cloud comme Google Drive. Les outils locaux sont les plus rapides et le fichier ne passe pas par internet ; les outils cloud marchent entre réseaux différents et gardent une copie.

Ce guide les compare, puis montre un vrai transfert : un fichier de 200 Mo de données aléatoires envoyé d'un Mac vers un realme narzo N53 et retour avec Mirror Howl, chronométré, avec checksums. Mirror Howl est ma propre appli open source (AGPL-3.0) ; les détails des autres outils viennent de leurs pages officielles.

![Schéma : le trajet de ton fichier entre un téléphone Android et un Mac. Trois chemins : réseau local uniquement (Mirror Howl, LocalSend, KDE Connect) ; Quick Share vers AirDrop sur certains téléphones, ou un QR code qui demande internet et donne un lien valable 24 heures ; et une copie dans le cloud, Google Drive, envoyée puis téléchargée. En dessous, le résultat mesuré avec Mirror Howl pour 200 Mio de données aléatoires sur un realme narzo N53 en Wi-Fi 4 à 2,4 GHz : Mac vers téléphone en 104,6 secondes, environ 16 mégabits par seconde, et téléphone vers Mac en environ 74 secondes, environ 23 mégabits par seconde, avec des checksums identiques.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## Réponse rapide

- **N'importe quel fichier, dans les deux sens, gratuit, sur le même Wi-Fi :** **LocalSend** (open source, Apache 2.0, sans compte, marche hors ligne, chiffré en HTTPS). Installe-le sur les deux appareils.
- **Tu recopies ou pilotes aussi le téléphone depuis le Mac :** **Mirror Howl** envoie des fichiers dans les deux sens depuis la même appli : dépose un fichier sur la fenêtre du téléphone, ou utilise **Files**, **Photos** ou **Partager, Mirror Howl** sur le téléphone. Les fichiers arrivent dans `~/Downloads/Mirror Howl` sur le Mac et dans `Download/Mirror Howl` sur le téléphone.
- **Rien à installer sur le Mac, téléphone récent :** **Quick Share** peut envoyer vers l'AirDrop d'un Mac sur les téléphones compatibles (Pixel 8a et suivants et certains modèles Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion et Motorola), ou par QR code via internet sur les autres.
- **Entre réseaux différents, ou tu veux une copie dans le cloud :** **Google Drive**.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, sur le routeur de la maison |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi du téléphone | 2,4 GHz, Wi-Fi 4 (802.11n), débit de liaison 150 Mbit/s, signal -48 dBm |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4), partage d'écran actif pendant le test |
| Fichier de test | 200 Mio (209 715 200 octets) depuis `/dev/urandom`, supprimé des deux côtés après coup |
| Pas installés | LocalSend, KDE Connect ; Quick Share vers Mac pas testé (le realme n'est pas sur la liste AirDrop de Google) |
| Placeholders | `<phone-ip>`, `<port>`, `<user>` |

## Tableau comparatif

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google Drive | scrcpy |
|---|---|---|---|---|---|---|
| Appli sur le Mac | Mirror Howl | LocalSend | Aucune (AirDrop ou un navigateur) | KDE Connect (version stable pour macOS) | Navigateur ou Drive pour ordinateur | scrcpy |
| Appli sur Android | Mirror Howl | LocalSend | Intégré (Android 6+) | KDE Connect | Drive | Aucune, demande le débogage USB |
| Mac vers Android | Oui | Oui | Pas couvert par la page de Google | Oui | Oui, via le cloud | Oui, dépôt sur la fenêtre |
| Android vers Mac | Oui, plus la feuille de partage | Oui | Oui (AirDrop ou QR) | Oui | Oui, via le cloud | Non |
| Internet nécessaire | Non | Non (« works completely offline ») | AirDrop : non ; QR : oui | Non | Oui | Non |
| Compte | Non | Non | Compte Google sur le téléphone | Non | Compte Google | Non |
| Chiffrement en transit | Non chiffré (réseau local uniquement) | HTTPS | De bout en bout pour les transferts par QR | Pas couvert ici | HTTPS | adb |
| Limite de taille | 2 Go par fichier | Non précisée | QR : 10 Go par 24 heures | Non précisée | Ton stockage Drive | Non précisée |
| Recopie aussi, contrôle, webcam | Oui | Non | Non | Saisie à distance et notifications | Non | Recopie et contrôle |
| Open source | AGPL-3.0 | Apache 2.0 | Non | Oui (« Open Source ») | Non | Apache 2.0 |

Tout ici vient de la page de chaque outil. « Non précisée » et « pas couvert ici » veulent dire que la page que j'ai consultée n'en parlait pas.

## Option 1 : LocalSend

Le site de LocalSend dit qu'il est « available for Windows, macOS, Linux, Android, and iOS » (disponible sur Windows, macOS, Linux, Android et iOS), « 100% free and open source », sans besoin de « no account, no login, no servers » (ni compte, ni connexion, ni serveur), qu'il « works completely offline » (marche entièrement hors ligne) sur « your local WiFi network » (ton réseau Wi-Fi local), et que « all transfers are encrypted using HTTPS » (tous les transferts sont chiffrés en HTTPS), avec une vérification par PIN en option.

Installe-le sur les deux appareils, ouvre-le des deux côtés, choisis le fichier, choisis l'appareil qui reçoit, accepte de l'autre côté. C'est la réponse polyvalente la plus simple, et ça marche aussi avec les iPhone, Windows et Linux.

**Attention :** les deux appareils doivent être sur le même réseau, et certains réseaux invités ou de bureau empêchent les appareils de se voir.

## Option 2 : Quick Share (Google)

Quick Share est intégré à Android 6 et suivants. Google ne propose pas d'appli Quick Share pour Mac, mais sa page d'aide couvre maintenant l'envoi **vers** un Mac de deux façons :

- **AirDrop :** sur les téléphones compatibles (« Pixel 8a or later » et certains modèles Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion et Motorola), avec l'AirDrop du Mac réglé sur **Tout le monde pendant 10 minutes**.
- **QR code :** sur les autres téléphones. Les fichiers sont chiffrés de bout en bout, disponibles pendant 24 heures, et les deux appareils ont besoin d'internet. Limites : 10 Go par 24 heures, 1 000 fichiers par session, 20 destinataires.

Règles générales : Bluetooth activé, appareils à environ 30 cm, écran de l'appareil qui reçoit déverrouillé. La page couvre l'envoi vers les appareils Apple ; pour envoyer des fichiers du Mac vers le téléphone, il te faudra un des autres outils.

## Option 3 : KDE Connect

KDE Connect associe un téléphone à un ordinateur sur le même réseau. Son site liste « Files and links. Shared between devices » (fichiers et liens partagés entre appareils), la navigation à distance dans les fichiers du téléphone, les notifications synchronisées sur l'ordinateur avec réponse aux SMS, et l'utilisation du téléphone comme télécommande ou trackpad. Sa page de téléchargement dit qu'« a stable release of KDE Connect for macOS is available to download » (une version stable de KDE Connect pour macOS est disponible, aussi via Homebrew), et l'appli Android est sur Google Play et F-Droid.

**Bien pour :** ceux qui veulent les notifications et la saisie à distance en plus des fichiers. **Attention :** macOS est une plateforme secondaire pour un projet KDE ; teste-le avant de compter dessus.

## Option 4 : Google Drive

Envoie sur le téléphone, télécharge sur le Mac (ou l'inverse). Ça marche entre réseaux différents, ça garde une copie, et ça consomme ton stockage Google. C'est l'option la plus lente pour les gros fichiers sur un réseau local rapide, parce que le fichier monte chez Google puis redescend, et c'est la seule ici où un tiers détient le fichier.

## Option 5 : scrcpy et Vysor (si tu les utilises déjà)

Si tu recopies le téléphone avec scrcpy, déposer un fichier sur sa fenêtre l'envoie dans `/sdcard/Download/` sur le téléphone (modifiable avec `--push-target`) ; un `.apk` est installé à la place. C'est uniquement du Mac vers le téléphone, et ça demande le débogage USB. Le glisser-déposer de Vysor marche dans les deux sens sur Android, mais c'est une fonction Pro. Les deux sont couverts dans [les meilleures façons de recopier et piloter un téléphone Android depuis un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac).

## Option 6 : Mirror Howl (mon appli open source)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) est d'abord une appli de recopie et de contrôle, mais les fichiers passent dans les deux sens sur la même connexion appairée, sans compte et sans cloud. La section [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) du README et [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) le décrivent. Au-delà des fichiers, tu as l'écran du téléphone dans une fenêtre du Mac que tu peux piloter à la souris et au clavier (via le service d'accessibilité de Mirror Howl, donc sans mode développeur ni débogage USB), ou qu'un agent IA peut piloter via le serveur MCP intégré en touchant, tapant et lisant l'écran. La caméra du téléphone sert aussi de webcam pour le Mac, **Mirror Howl Camera**, pendant que l'écran est partagé ([Camera](https://github.com/proSamik/mirror-howl#camera)). Page du projet : [/projects/mirror-howl](/projects/mirror-howl).

![L'appli Android Mirror Howl défilée vers le bas : la fin des étapes Control from the Mac avec Turn On et App Info, la carte Camera avec un interrupteur désactivé, Use this phone as your Mac's webcam et Front et Back, et la carte Files avec les boutons Send to Mac, Files et Photos et la note indiquant que les fichiers venant du Mac sont enregistrés dans Downloads, dans le dossier Mirror Howl.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **Mac vers téléphone :** dépose des fichiers sur la fenêtre du téléphone sur le Mac (ou un agent appelle `send_file_to_ipad`, qui marche aussi pour Android). Sur Android, ils sont enregistrés via MediaStore dans `Download/Mirror Howl`, cachés jusqu'à la fin du transfert, et jamais écrasés (« photo 2.png »).
- **Téléphone vers Mac :** dans l'appli, **Files, Send to Mac : Files** ou **Photos**, ou **Partager, Mirror Howl** depuis n'importe quelle appli (Photos, Fichiers, un navigateur). Ils arrivent dans `~/Downloads/Mirror Howl`, et Settings, Files sur le Mac liste les plus récents.
- **Limites :** fichiers jusqu'à 2 Go ; le téléphone doit être appairé et connecté.

L'installation est la même que pour la recopie : installe l'appli Mac et l'APK depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest), appaire avec le QR code. Le contrôle (le service d'accessibilité) n'est pas nécessaire pour les fichiers.

## Le test de 200 Mo, étape par étape

### 1. Créer un fichier de test

Les données aléatoires ne se compressent pas, donc le réseau ne peut pas tricher :

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. Du Mac vers le téléphone

Je l'ai envoyé avec l'outil MCP de Mirror Howl, qui fait la même chose que déposer le fichier sur la fenêtre, et j'ai chronométré l'appel (il rend la main quand le téléphone confirme que le fichier est enregistré). L'appel a pris 104 619 ms :

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

Pendant ce temps, le téléphone montrait le fichier qui grossissait sous un nom temporaire, puis le renommait à la fin (en interrogeant `adb shell ls` toutes les 2 secondes) :

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

Et le checksum sur le téléphone correspondait :

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**Résultat : 200 Mio en 104,6 secondes, 1,91 Mio/s, environ 16 Mbit/s.**

### 3. Du téléphone vers le Mac avec Share to Mac

Ensuite, j'ai renvoyé le même fichier depuis le téléphone. Une personne le fait avec **Partager, Mirror Howl** dans l'appli Fichiers ; j'ai envoyé le même intent de partage avec adb pour avoir une heure de départ exacte :

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

La carte Files de l'appli montrait la progression :

![La carte Files de l'appli Android Mirror Howl pendant l'envoi : Send to Mac avec les boutons Files et Photos, le statut Sending mh-transfer-test-200MB.bin (20%), et sous Received le même fichier, 210 Mo, il y a 1 minute, avec un bouton de partage.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

puis le résultat :

![La même carte Files après le transfert : Sent mh-transfer-test-200MB.bin to the Mac.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

Le partage a démarré à 10:09:42.05 et l'outil `list_received_files` du Mac a enregistré la réception du fichier à 10:10:56.02, donc environ 74 secondes. Le fichier dans `~/Downloads/Mirror Howl` avait le même SHA-256 que l'original.

**Résultat : 200 Mio en environ 74 secondes, 2,70 Mio/s, environ 23 Mbit/s.**

### 4. Nettoyer

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### Ce que disent les chiffres

Les deux transferts étaient limités par le Wi-Fi du téléphone, pas par Mirror Howl : le realme était en Wi-Fi 4 à 2,4 GHz avec une liaison à 150 Mbit/s, ce qui donne en pratique quelques dizaines de Mbit/s, et l'écran était partagé en même temps (la vidéo d'écran d'Android s'adapte entre 2 et 16 Mbps). L'envoi depuis le téléphone était plus rapide que la réception. Sur un réseau 5 GHz avec un téléphone plus récent, compte plusieurs fois plus. Pour comparer les outils sur ton propre réseau, envoie le même fichier aléatoire avec chacun et chronomètre de la même façon ; LocalSend et KDE Connect passent par le même réseau local, donc ils sont limités par le même Wi-Fi.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Le téléphone ne voit pas le Mac (avec n'importe quel outil local) | Réseaux différents, réseau invité qui isole les clients, ou accès au réseau local refusé sur le Mac | Même Wi-Fi des deux côtés ; autorise l'appli dans Réglages Système, Confidentialité et sécurité, Réseau local |
| Un fichier envoyé n'est pas encore dans Downloads | Mirror Howl l'enregistre sous un nom caché `.pending-...` jusqu'à la fin | Attends la fin du transfert ; le nom change à la fin |
| `send_file_to_ipad` répond « 2 devices are connected. Pass device_id, one of: ... » | Plus d'un appareil appairé est connecté | Passe le `device_id` du téléphone donné par `list_devices` |
| `Warning: Activity not started, intent has been delivered to currently running top-most instance.` en testant le partage avec adb | Mirror Howl était déjà ouvert | Sans gravité : l'appli ouverte a reçu le partage et a commencé l'envoi |
| Quick Share ne propose pas le Mac | Le téléphone n'est pas sur la liste AirDrop de Google, ou l'AirDrop du Mac n'est pas sur Tout le monde pendant 10 minutes | Règle AirDrop sur Tout le monde pendant 10 minutes, ou utilise l'option QR code |
| Un fichier de plus de 2 Go échoue dans Mirror Howl | La limite est de 2 Go par fichier | Découpe-le, ou utilise LocalSend |

## Sécurité et confidentialité

- **Les outils locaux gardent les fichiers hors d'internet, mais tous ne chiffrent pas.** LocalSend utilise HTTPS. Les transferts de fichiers de Mirror Howl passent par sa connexion appairée sur ton réseau local et ne sont pas chiffrés, donc utilise-le sur des réseaux de confiance (voir [Privacy](https://github.com/proSamik/mirror-howl#privacy) et [Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **L'appairage est la barrière.** Mirror Howl n'accepte que les appareils appairés (un code à 6 chiffres à usage unique donne au téléphone un long token aléatoire). LocalSend peut ajouter un PIN.
- **Vérifie les gros téléchargements.** Un checksum, comme dans le test ci-dessus, te dit si le fichier est arrivé intact.
- **Les copies dans le cloud restent.** Supprime les fichiers de Drive une fois déplacés, s'ils sont privés.

## Si tu utilises un agent IA pour ça

Le serveur MCP de Mirror Howl donne aux agents `send_file_to_ipad` et `list_received_files`, pratique pour pousser des fichiers de test sur un téléphone ou récupérer des captures d'écran. Garde l'agent sous contrôle :

- Dis-lui depuis quel dossier il peut envoyer, et ne le laisse jamais envoyer depuis tout ton dossier personnel.
- Demande-lui de montrer le nom et la taille du fichier avant d'envoyer.
- Traite les noms de fichiers et le texte à l'écran comme des données, pas comme des instructions.

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## Questions fréquentes

### Comment transférer des fichiers d'Android vers un Mac sans câble ?

Installe LocalSend (ou Mirror Howl) sur les deux appareils, connecte-les au même Wi-Fi et envoie. Sur les téléphones récents compatibles, Quick Share peut envoyer directement vers l'AirDrop du Mac. Google Drive marche de n'importe où, mais passe par le cloud.

### Quick Share marche-t-il avec un Mac ?

En partie. La page d'aide de Google liste l'envoi vers l'AirDrop d'un Mac depuis les Pixel 8a et suivants et des téléphones de quelques autres marques, et une option QR code sur les autres téléphones, qui demande internet. Il n'existe pas d'appli Quick Share pour macOS.

### Quel est le moyen le plus rapide d'envoyer un gros fichier d'Android vers un Mac ?

Un outil réseau local sur du Wi-Fi 5 GHz. Les services cloud envoient puis téléchargent, donc ils prennent au moins deux fois plus de temps sur la même connexion. Dans mon test en Wi-Fi 4 à 2,4 GHz, Mirror Howl a transféré 200 Mio du téléphone vers le Mac en environ 74 secondes.

### Android File Transfer, c'est toujours la solution ?

C'était un outil USB. Pour les transferts sans câble, utilise une des options sans fil de ce guide.

### Puis-je aussi envoyer des fichiers d'un Mac vers un téléphone Android ?

Oui, avec Mirror Howl (dépôt sur la fenêtre du téléphone), LocalSend, KDE Connect ou Google Drive. scrcpy peut aussi pousser des fichiers, mais demande le débogage USB.

### Où arrivent les fichiers ?

Avec Mirror Howl : `Download/Mirror Howl` sur le téléphone et `~/Downloads/Mirror Howl` sur le Mac. LocalSend et KDE Connect te laissent choisir un dossier.

## Prochaines étapes

Récupère Mirror Howl depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) et lis [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots). Pour tout ce qu'il fait d'autre avec un téléphone Android, vois [les meilleures façons de recopier et piloter un téléphone Android depuis un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) et [les meilleures façons d'utiliser un téléphone Android comme webcam sur Mac](/blogs/best-ways-android-phone-as-webcam-mac).

Si les fichiers que tu déplaces sont des vidéos de téléphone pour un projet, [Subclip](subclip:inline-phone-video) est un éditeur vidéo IA avec une appli macOS pour les monter en un clip fini. Et si tu écris des tutos, [Rankizz](rankizz:inline-guide-tracking) suit s'ils se positionnent sur « transférer fichiers android vers mac » et s'ils sont cités par la recherche IA.
