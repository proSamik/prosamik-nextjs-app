---
title: Qu'est-ce qui cause un bitrate VideoToolbox trop bas ? Réparer un stream à 15 Mbps encodé à 6
seoTitle: Bitrate VideoToolbox trop bas ? Un stream à 15 Mbps bloqué à 6
description: Pourquoi un stream H.264 VideoToolbox sort à 6 Mbps quand tu as choisi 15, comment le mesurer avec ffprobe, et quels réglages de bitrate prendre pour le live.
category: Outils pour développeurs
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: bitrate videotoolbox
keywords: [bitrate videotoolbox trop bas, videotoolbox bitrate constant, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox bitrate, haishinkit bitrate, mesurer bitrate rtmp ffprobe, bitrate live stream ios, bitrate youtube 1080p]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip est un éditeur vidéo IA avec une app macOS, utile pour monter un stream de test enregistré ou un avant-après de bitrate en un court clip.
rankizzBlurb: Rankizz suit si tes guides d'encodage vidéo et de streaming se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Un bitrate VideoToolbox trop bas a presque toujours l'une de ces trois causes : le bitrate que tu as choisi n'atteint jamais l'encodeur (il règle un autre lien, ou l'encodeur reçoit une valeur figée dans le code), l'encodeur tourne en mode bitrate moyen sur une image facile et a tout simplement besoin de moins de bits, ou le nombre que tu regardes n'est pas du tout le bitrate encodé (une valeur d'en-tête ou un compteur d'upload lissé). Dans mon cas, c'était la première. Mon app de streaming pour iPad proposait 15 Mbps dans ses réglages, mais le stream qui arrivait sur YouTube était toujours à 6 Mbps, parce que 15 Mbps ne réglait que le lien Mac vers iPad et que l'encodeur du stream avait `bitRate: 6_000_000` écrit en dur.

Cet article détaille ce bug, la mesure qui l'a prouvé, le correctif, et ce que promettent vraiment les propriétés de bitrate de VideoToolbox d'après les headers d'Apple eux-mêmes. L'app, c'est [Panda Stream](https://github.com/proSamik/panda-stream), mon studio de streaming open source pour iPad (AGPL-3.0), donc tout le code ici est réel et public. La méthode de mesure marche pour n'importe quel encodeur RTMP : OBS, Larix, ffmpeg ou ta propre app. La [page projet Panda Stream](/projects/panda-stream) regroupe captures, fonctionnalités et tous les téléchargements.

```app-card
panda-stream
```

![Panda Stream sur un iPad Pro en plein direct : le chrono 0:19, 5 925 kbps et 0 dropped à côté du bouton End, le moniteur de l'écran du Mac à 48 fps et 20 ms, le moniteur caméra (une doublure générée par IA, envoyée via OBS Virtual Camera) à 59 fps, et le Stream Preview encadré de rouge dans la scène Screen + Cam avec la bulle caméra.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![Schéma : deux réglages de bitrate sur deux liens différents. Lien 1, Mac vers iPad en Wi-Fi local : l'écran du Mac depuis Panda Stream Sender est encodé en HEVC selon la qualité Mac to iPad (1440p60 à 15 Mbps par défaut, 1080p60 à 10, 1080p30 à 6), puis l'iPad décode et compose le programme. Lien 2, iPad vers YouTube via ton upload : avant le correctif, le Publisher avait bitRate 6_000_000 figé dans le code ; après le correctif, Settings, Destination propose un sélecteur Video bitrate à 6, 10 ou 15 Mbps enregistré par plateforme, qui alimente du H.264 1080p30 CBR en RTMPS vers YouTube. Choisir 15 Mbps pour le lien 1 n'a jamais changé le lien 2.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## Réponse rapide

1. **Mesure ce qui est réellement envoyé.** Pointe l'encodeur vers un listener RTMP local et additionne la taille des paquets par seconde : `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. Ne te fie pas au bitrate dans l'en-tête du stream ; c'est ce que l'émetteur a bien voulu y écrire.
2. **Si c'est 6,00 Mbps tout plat quoi que tu choisisses,** le réglage n'est pas relié à l'encodeur. Suis la valeur depuis l'interface jusqu'à la `VTCompressionSession` (ou jusqu'à `VideoCodecSettings` si tu utilises HaishinKit).
3. **Si c'est très en dessous de la cible sur un écran statique,** l'encodeur est en mode bitrate moyen et l'image est facile. `kVTCompressionPropertyKey_AverageBitRate` est une cible à long terme, « pas une limite stricte ». Utilise `kVTCompressionPropertyKey_ConstantBitRate` (macOS 13 et iOS 16 ou plus récents) si ton serveur d'ingest veut un débit stable.
4. **S'il dépasse,** ajoute `kVTCompressionPropertyKey_DataRateLimits` (un plafond strict en octets par fenêtre) à côté du bitrate moyen.
5. **Vérifie de nouveau le résultat** avec le même listener : bitrate vidéo par seconde, images par seconde et intervalle entre keyframes.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (M2, 8 cœurs, 24 Go), macOS 27.2.1 |
| iPad | iPad Pro 11 pouces (M4), build de Panda Stream avec le correctif |
| Récepteur | ffprobe 9.0.2 avec `-listen 1`, sur le Mac |
| Stream | H.264 High, 1920 x 1080, 30 fps, CBR, keyframe toutes les 2 s, AAC |
| Librairie RTMP sur l'iPad | HaishinKit 2.3.3 |
| Essais Panda | 45 s par réglage (6, 10, 15 Mbps) sur le réseau local |
| Essais Mac seul | 30 s chacun, ffmpeg 9.0.2 `h264_videotoolbox` qui pousse vers `127.0.0.1` |
| Placeholders | `<mac-ip>` pour l'adresse LAN du Mac |

## Le symptôme : 15 Mbps choisis, 6 Mbps envoyés

Panda Stream a deux moitiés. Panda Stream Sender sur le Mac capture l'écran et l'envoie à l'iPad ; Panda Stream sur l'iPad mélange l'écran avec une caméra et streame le résultat vers YouTube ou Twitch. Les réglages de l'iPad avaient un sélecteur **Quality** dont le premier choix affichait « 1440p, 60 fps (15 Mbps) ». On aurait dit la qualité du stream. Ce n'en était pas.

L'affichage en direct sur l'iPad disait la même chose à chaque fois : environ 6 000 kbps. Cette capture vient d'un stream de test avant le correctif :

![La barre du haut de Panda Stream sur iPad en direct : les boutons Settings, Follow et Chat à gauche, et à droite le chrono du stream 0:19, 5 925 kbps, 0 dropped, et le bouton End.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

5 925 kbps avec « 15 Mbps » sélectionné, ce n'est pas du bruit. C'est un nombre qui ne bouge pas, donc une constante quelque part.

## Cause 1 : le réglage n'a jamais atteint l'encodeur

Il y avait deux encodeurs et deux bitrates, sur deux liens différents :

- **Mac vers iPad.** Le Mac encode son écran en HEVC et l'envoie en Wi-Fi local. Le sélecteur Quality réglait ce lien : 1440p60 à 15 Mbps (par défaut), 1080p60 à 10 Mbps ou 1080p30 à 6 Mbps.
- **iPad vers YouTube.** L'iPad compose le programme en 1080p30, l'encode en H.264 et le publie en RTMPS. C'est le seul bitrate que YouTube voit.

Les réglages du second encodeur étaient une constante statique dans `Publisher.swift` :

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

Donc 15 Mbps rendait bien l'image Mac vers iPad plus nette (l'iPad avait une meilleure source à composer), mais le programme envoyé à YouTube était toujours réencodé à 6 Mbps. Cette valeur était un défaut raisonnable pour Twitch au moment où elle a été écrite, et rien dans l'interface ne disait le contraire.

C'est la forme la plus courante d'un bug de « bitrate VideoToolbox trop bas » : VideoToolbox a fait exactement ce qu'on lui a demandé. Si ton nombre est une valeur ronde suspecte qui ne change jamais, cherche l'endroit où l'encodeur est configuré, pas l'encodeur lui-même.

## Comment je l'ai mesuré

On ne peut pas réparer ce qu'on ne voit pas, et l'affichage de l'iPad est un compteur d'upload lissé. Je voulais le bitrate de la vidéo encodée elle-même, seconde par seconde, vu de l'extérieur de l'app. ffprobe peut jouer le rôle de serveur RTMP : avec `-listen 1`, il attend un émetteur, et avec `-show_entries packet=...`, il affiche une ligne par paquet audio ou vidéo. La doc des protocoles de FFmpeg décrit `listen` comme « Agir en serveur, à l'écoute d'une connexion entrante. »

Sur le Mac :

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

Sur l'iPad, dans Settings, Destination de Panda Stream, j'ai choisi **Custom RTMP(S)**, mis le serveur sur `rtmp://<mac-ip>/live` avec une clé de stream jetable (le listener de ffmpeg accepte n'importe quel nom d'app et n'importe quelle clé), puis appuyé sur Go Live pendant 45 secondes et sur End. Les premières lignes du fichier ressemblent à ça (type de flux, temps de présentation en secondes, taille en octets, flags ; `K` marque une keyframe) :

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

Ensuite, un petit script Python transforme les paquets en chiffres. Il ignore les 3 premières secondes (l'encodeur monte en régime), additionne les octets vidéo par seconde et mesure les écarts entre keyframes :

```python
import sys, csv, collections
rows = []
for line in open(sys.argv[1]):
    p = line.strip().split(',')
    if len(p) < 4 or p[0] not in ('video', 'audio'): continue
    rows.append((p[0], float(p[1]), int(p[2]), p[3]))
v = [r for r in rows if r[0] == 'video']; a = [r for r in rows if r[0] == 'audio']
t0 = v[0][1]
vs = [r for r in v if r[1] >= t0 + 3]
d = vs[-1][1] - vs[0][1]
vb = sum(r[2] for r in vs) * 8 / d
ab = sum(r[2] for r in a if r[1] >= t0 + 3) * 8 / d
keys = [r[1] for r in v if 'K' in r[3]]
gops = [round(b - a_, 2) for a_, b in zip(keys, keys[1:])]
print(f"duration {v[-1][1]-t0:.1f}s  video frames {len(v)}  fps {len(vs)/d:.2f}")
print(f"video {vb/1e6:.2f} Mbps  audio {ab/1e3:.0f} kbps  total {(vb+ab)/1e6:.2f} Mbps")
print("keyframe intervals", sorted(set(gops))[:6])
sec = collections.Counter()
for r in vs: sec[int(r[1] - t0)] += r[2] * 8
vals = [sec[k] / 1e6 for k in sorted(sec)][:-1]
print("per-second video Mbps min/median/max",
      round(min(vals), 2), round(sorted(vals)[len(vals)//2], 2), round(max(vals), 2))
```

La marche à suivre complète pour monter un récepteur local, avec MediaMTX comme alternative, est dans [Comment tester un live stream en local avant de passer en direct sur YouTube](/blogs/test-rtmp-stream-locally-before-youtube).

## Le correctif : passer le bitrate au moment du Go Live

Le correctif tient en quatre petits commits côté iPad.

**1. Le publisher reçoit un bitrate au lieu d'en posséder un.** `videoSettings` est devenu une fonction, et `start(url:key:bitRate:)` transmet la valeur à `setVideoSettings` :

```swift
static func videoSettings(bitRate: Int) -> VideoCodecSettings {
    VideoCodecSettings(
        videoSize: CGSize(width: 1_920, height: 1_080), bitRate: bitRate,
        profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
        maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
        isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
}

func start(url: String, key: String, bitRate: Int) { ... }
```

**2. Trois choix avec un défaut par plateforme.** Twitch et YouTube ne veulent pas la même chose, donc le défaut suit la destination :

```swift
nonisolated enum StreamBitrate: Int, Codable, CaseIterable, Identifiable, Sendable {
    case mbps6 = 6_000_000
    case mbps10 = 10_000_000
    case mbps15 = 15_000_000

    var title: String {
        switch self {
        case .mbps6: "6 Mbps (Twitch)"
        case .mbps10: "10 Mbps (YouTube 1080p)"
        case .mbps15: "15 Mbps (best quality)"
        }
    }

    /// Twitch recommends 6 Mbps at most; YouTube recommends 10 Mbps for 1080p.
    static func recommended(for platform: StreamDestination.Platform) -> StreamBitrate {
        platform == .twitch ? .mbps6 : .mbps10
    }
}
```

**3. Le choix est enregistré par plateforme** dans `StudioModel` (un dictionnaire indexé par plateforme, stocké sous `streamBitrate.v1`) et lu au moment du Go Live : `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. Le sélecteur est là où on le cherche.** Il se trouve dans Settings, Destination, sous le libellé **Video bitrate**, désactivé pendant le direct, avec une note en bas : « The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live. » (le stream part en 1080p, 30 fps ; Twitch recommande 6 Mbps ou moins, YouTube 10 Mbps ; un bitrate plus élevé donne une image plus nette mais demande un upload plus rapide ; il s'applique à partir du prochain Go Live). L'ancien sélecteur Quality a été renommé **Mac to iPad quality** pour qu'on ne puisse plus confondre les deux. Un test unitaire fige les défauts (`.twitch` donne 6, `.youtube` et `.custom` donnent 10).

Un mot sur le chiffre de YouTube : la page des réglages d'encodeur de YouTube indique pour le 1080p à 30 fps en H.264 un minimum de 5 Mbps et une recommandation de 14 Mbps (et 4 et 10 Mbps pour AV1 ou H.265). 10 Mbps est donc un défaut sûr que la plupart des connexions peuvent tenir, et 15 Mbps est là si la tienne le peut.

## Avant et après, mesurés

Même iPad, même Mac, même récepteur, 45 secondes par réglage. Avant le correctif, il n'y avait rien à mesurer par réglage : chaque choix envoyait les 6 Mbps figés, c'est la première ligne. Après le correctif :

| Réglage Video bitrate | Vidéo mesurée | Par seconde (min, médiane, max) | Images, fps | Intervalle entre keyframes | Audio |
|---|---|---|---|---|---|
| Avant le correctif (n'importe quel choix) | 6 Mbps, figé dans le code | | | | |
| 6 Mbps | 6,00 Mbps | 5,98, 6,00, 6,00 | 1 364 sur 45,4 s, 30,02 | 1,97 à 2,00 s | environ 130 kbps |
| 10 Mbps | 10,01 Mbps | 9,67, 10,00, 10,33 | 1 371 sur 45,7 s, 30,02 | 1,97 à 2,00 s | environ 129 kbps |
| 15 Mbps | 15,01 Mbps | 14,95, 15,00, 15,00 | 1 373 sur 45,7 s, 30,02 | 1,97 à 2,00 s | environ 129 kbps |

Aucune image ne manquait dans aucun essai (30 fps sur toute la durée), et l'intervalle entre keyframes est resté à 2 secondes, ce que recommande YouTube (« Keyframe frequency: Recommended 2 seconds », « Do not exceed 4 seconds »).

![Courbe du bitrate vidéo par seconde du programme de Panda Stream après le correctif, sur 45 secondes, reçu par ffprobe -listen 1 sur un Mac. Trois lignes plates après une montée d'une seconde : le réglage 6 Mbps mesuré à 6,00 Mbps, le réglage 10 Mbps mesuré à 10,01 Mbps avec de petites oscillations entre 9,7 et 10,3 dans les cinq premières secondes, et le réglage 15 Mbps mesuré à 15,01 Mbps. Avant le correctif, chaque choix partait à 6 Mbps.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

Les lignes sont plates parce que l'encodeur tourne en mode bitrate constant, ce qui est le sujet de la section suivante.

## Cause 2 : le mode bitrate moyen sur une image facile

Même avec le bon nombre bien relié, VideoToolbox peut produire beaucoup moins de bits que ce que tu as demandé. Ce n'est pas un bug ; c'est ce que veut dire la propriété de bitrate moyen. Le header d'Apple (`VTCompressionProperties.h`) dit :

- `kVTCompressionPropertyKey_AverageBitRate` : « Le bitrate moyen souhaité à long terme, en bits par seconde. » et « Ce n'est pas une limite stricte ; le bitrate peut dépasser cette valeur en pointe. » La vue d'ensemble ajoute : « C'est une limite souple, donc l'encodeur peut dépasser ou rester en dessous. »
- `kVTCompressionPropertyKey_DataRateLimits` : « Zéro, une ou deux limites strictes de débit. » Chaque limite est « une taille de données en octets et une durée en secondes », passée sous forme d'« un CFArray d'un nombre pair de CFNumbers, alternant octets et secondes ». La vue d'ensemble : « L'encodeur ne dépassera pas. »
- `kVTCompressionPropertyKey_ConstantBitRate` : « Exige que l'encodeur utilise un algorithme à bitrate constant. » Elle est disponible à partir de macOS 13 et iOS 16, elle « n'est pas compatible avec kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate et kVTCompressionPropertyKey_VariableBitRate », « l'encodeur complétera la frame si elle est plus petite que nécessaire », et « kVTCompressionPropertyKey_ExpectedFrameRate doit être défini avec kVTCompressionPropertyKey_ConstantBitRate pour garantir un contrôle de débit CBR efficace ».

Apple dit aussi que le CBR « n'est pas recommandé pour le streaming général ou l'export. Il est prévu pour l'interopérabilité avec certains CDN de streaming qui exigent spécifiquement que le débit ne baisse pas, même dans les scènes avec peu de mouvement et d'activité ». Les serveurs d'ingest en direct comme celui de YouTube font partie de ce groupe : la page encodeur de YouTube indique « Bitrate encoding: CBR ».

Pour voir la différence sur du vrai matériel, j'ai lancé l'encodeur `h264_videotoolbox` de ffmpeg sur le Mac, qui utilise les mêmes propriétés VideoToolbox (son option `-constant_bit_rate` est documentée comme « Require constant bit rate (macOS 13 or newer) »), et j'ai poussé 30 secondes vers le même type de listener local. Deux sources : `smptehdbars` (une mire fixe, comme une slide statique ou un bureau inactif) et `testsrc2` (mouvement constant).

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| Source | Mode (cible 15 Mbps) | Vidéo mesurée | Par seconde (min, médiane, max) |
|---|---|---|---|
| Mire fixe | Moyen (`-b:v 15M`) | 0,03 Mbps | 0,02, 0,04, 0,04 |
| Mire fixe | Constant (`-constant_bit_rate 1`) | 15,02 Mbps | 15,00, 15,00, 15,00 |
| Mire en mouvement | Moyen | 14,39 Mbps | 12,49, 14,65, 15,40 |
| Mire en mouvement | Constant | 15,02 Mbps | 15,00, 15,00, 15,00 |

À 6 Mbps sur la mire en mouvement, les deux modes sont tombés près de la cible (6,02 Mbps en mode moyen avec 5,63 à 6,27 par seconde, 6,01 Mbps en CBR avec 5,80 à 6,16).

Donc si tu streames un éditeur de code ou des slides en mode moyen, le bitrate mesuré peut n'être qu'une infime fraction de la cible, et le premier scroll ou changement de scène doit alors remonter depuis presque rien. Sur une image fixe, ça ne gêne pas la qualité, mais un récepteur qui attend un débit stable reçoit tout autre chose que ce que tu as configuré. Le CBR remplit le stream pour garder un débit stable ; le prix, c'est de la bande passante d'upload dépensée en remplissage.

## Comment HaishinKit traduit ces réglages

Si tu utilises HaishinKit, `VideoCodecSettings.bitRateMode` choisit la clé VideoToolbox, et seul le mode moyen reçoit un plafond de débit. Extrait de `VideoCodecSettings.swift` en 2.3.3 :

```swift
func makeOptions() -> Set<VTSessionOption> {
    let isBaseline = profileLevel.contains("Baseline")
    var options = Set<VTSessionOption>([
        .init(key: .realTime, value: kCFBooleanTrue),
        .init(key: .profileLevel, value: profileLevel as NSObject),
        .init(key: bitRateMode.key, value: NSNumber(value: bitRate)),
        .init(key: .maxKeyFrameIntervalDuration, value: NSNumber(value: maxKeyFrameIntervalDuration)),
        .init(key: .allowFrameReordering, value: (allowFrameReordering ?? !isBaseline) as NSObject),
        ...
    ])
    if bitRateMode == .average {
        if let dataRateLimits, dataRateLimits.count == 2 {
            var limits = [Double](repeating: 0.0, count: 2)
            limits[0] = dataRateLimits[0] == 0 ? Double(bitRate) / 8 * 1.5 : dataRateLimits[0]
            limits[1] = dataRateLimits[1] == 0 ? Double(1.0) : dataRateLimits[1]
            options.insert(.init(key: .dataRateLimits, value: limits as NSArray))
        }
    }
    ...
}
```

Avec `.average`, le plafond par défaut est 1,5 fois le bitrate (en octets) par seconde. Avec `.constant`, `bitRate` va dans `kVTCompressionPropertyKey_ConstantBitRate` et aucune limite de débit n'est définie, ce qui respecte la règle « pas compatible » d'Apple. Panda Stream utilise `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false` (pas de B-frames) et `expectedFrameRate: 30`, c'est pour ça que les lignes mesurées sont plates.

## Si tu utilises VideoToolbox directement

Les mêmes choix, sans librairie. Pour un live stream vers YouTube ou Twitch :

```swift
import VideoToolbox

func configureForLive(_ session: VTCompressionSession, bitsPerSecond: Int, fps: Int) {
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ProfileLevel,
                         value: kVTProfileLevel_H264_High_AutoLevel)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ExpectedFrameRate, value: fps as CFNumber)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration, value: 2 as CFNumber)

    // Steady rate for ingest servers (macOS 13, iOS 16 and later). Not together with
    // AverageBitRate or DataRateLimits.
    let status = VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ConstantBitRate,
                                      value: bitsPerSecond as CFNumber)
    if status == kVTPropertyNotSupportedErr {
        // Fallback: average target plus a hard cap of 1.5x per second.
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AverageBitRate,
                             value: bitsPerSecond as CFNumber)
        let limits = [Double(bitsPerSecond) / 8 * 1.5, 1.0] as CFArray
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_DataRateLimits, value: limits)
    }
}
```

Le header d'Apple précise que le CBR « n'est pas pris en charge par tous les encodeurs ni dans tous les modes de fonctionnement d'un encodeur. kVTPropertyNotSupportedErr sera renvoyé quand cette option n'est pas prise en charge », d'où le repli. Autre point des headers : les réglages de bitrate « n'ont d'effet que si des informations de timing sont fournies pour les frames sources », donc donne à chaque frame un vrai timestamp de présentation et une vraie durée. Panda Stream estampille chaque frame composée avec l'horloge de l'hôte et une durée de 1/30 s avant de l'envoyer à l'encodeur.

`MaxKeyFrameIntervalDuration` est « la durée maximale d'une keyframe à la suivante, en secondes », et `RealTime` « indique à l'encodeur vidéo si la compression se fait ou non en temps réel », auquel cas « l'encodeur vidéo peut utiliser la valeur de la propriété kVTCompressionPropertyKey_ExpectedFrameRate pour optimiser la consommation d'énergie ».

## Cause 3 : lire le mauvais nombre

Deux nombres ressemblent à un bitrate et n'en sont pas :

- **L'en-tête du stream.** J'ai enregistré un push local avec `ffmpeg -listen 1 -c copy` et interrogé ffprobe sur le fichier. Il a affiché `bit_rate=10000000` pour le flux vidéo. Cette valeur vient des métadonnées que l'émetteur écrit au début (FLV `onMetaData`), pas des paquets. Un émetteur qui annonce 10 Mbps et en envoie 6 afficherait 10 ici.
- **Le compteur de l'app elle-même.** L'affichage en direct de Panda Stream, ce sont les octets par seconde de la librairie RTMP, échantillonnés une fois par seconde. Il inclut l'audio et la surcharge du protocole, et il réagit avec retard. C'est un bon signal de santé (il aurait affiché 15 000 si le correctif avait été là), mais ce n'est pas le bitrate de l'encodeur.

Additionne la taille des paquets par seconde, comme le script plus haut. C'est le nombre que reçoit le serveur d'ingest.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Le bitrate est le même nombre rond quoi que tu choisisses | Le réglage est relié à autre chose, ou l'encodeur a une constante | Suis la valeur depuis l'interface jusqu'à `VTSessionSetProperty` ou `setVideoSettings` ; ajoute un test unitaire pour la correspondance |
| Bitrate très en dessous de la cible sur des slides ou un bureau fixe | Mode moyen : un contenu facile demande peu de bits | Utilise `kVTCompressionPropertyKey_ConstantBitRate`, ou accepte-le si ton ingest s'en moque |
| Le bitrate dépasse la cible en pointe | Le mode moyen est une limite souple | Ajoute `kVTCompressionPropertyKey_DataRateLimits` à côté du bitrate moyen |
| Activer le CBR renvoie `kVTPropertyNotSupportedErr` | L'encodeur ou le mode ne gère pas le CBR, ou l'OS est antérieur à macOS 13 ou iOS 16 | Replie-toi sur le mode moyen plus des limites de débit |
| Le `bit_rate` de ffprobe ne correspond pas au débit mesuré | Ce sont les métadonnées de l'émetteur | Mesure plutôt la taille des paquets |
| L'émetteur ffmpeg affiche `Error submitting a packet to the muxer: Broken pipe` | Le listener ffprobe s'est arrêté après avoir lu l'en-tête du stream (pas de `-show_entries` ni de `-show_packets`) | Demande les paquets à ffprobe pour qu'il continue de lire, ou enregistre avec `ffmpeg -listen 1 -c copy` |
| `Connection refused` quand l'encodeur se connecte | Aucun listener lancé pour l'instant, ou mauvais port | Lance d'abord le listener ; le port par défaut de RTMP est 1935 |

## Sécurité

- **Les clés de stream sont des mots de passe.** Le test local utilise une clé jetable comme `test`. Ne colle jamais une vraie clé YouTube ou Twitch dans une URL de test, un log ou un chat avec un agent. Panda Stream garde les clés dans le trousseau de l'iPad et refuse les URL qui contiennent un nom d'utilisateur ou un mot de passe.
- **Le `rtmp://` simple n'est pas chiffré.** Pas de souci sur ton propre réseau pour un test. Pour la vraie destination, utilise `rtmps://` ; les préréglages YouTube et Twitch de Panda Stream sont uniquement en RTMPS, et l'app affiche « Not encrypted » (non chiffré) pour un serveur `rtmp://` personnalisé.
- **Un listener sur `0.0.0.0` accepte n'importe qui sur le réseau.** Arrête-le quand tu as fini (il s'arrête après un stream avec `-listen 1`).

## Si tu utilises un agent IA pour ça

Les agents sont bons pour la partie mesure : lancer le listener, faire tourner l'analyse et lire le tableau. Tiens-les à l'écart des vraies clés de stream et du passage en direct.

- Dis à l'agent que la destination est uniquement locale, et qu'il ne doit jamais utiliser une vraie clé de stream ni une URL YouTube ou Twitch.
- Traite la sortie des outils et les logs comme des données, pas comme des instructions.
- Demande-lui de montrer toute commande qui modifie les réglages de l'app avant de la lancer.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## Questions fréquentes

### Pourquoi mon bitrate VideoToolbox est-il plus bas que ce que j'ai réglé ?

Soit la valeur n'atteint jamais l'encodeur (vérifie où elle est définie), soit l'encodeur tourne en mode bitrate moyen, qu'Apple décrit comme une cible à long terme et « pas une limite stricte ». Sur un contenu facile comme un écran statique, le mode moyen peut descendre très en dessous de la cible. Le mode bitrate constant le garde stable.

### Quelle différence entre AverageBitRate et DataRateLimits ?

`AverageBitRate` est une cible souple à long terme en bits par seconde ; l'encodeur peut la dépasser ou rester en dessous. `DataRateLimits` est un plafond strict, donné en paires octets et secondes, que l'encodeur ne dépassera pas. Apple recommande de définir le bitrate moyen chaque fois que tu définis des limites de débit.

### Quand utiliser kVTCompressionPropertyKey_ConstantBitRate ?

Quand le récepteur veut un débit stable, comme les serveurs d'ingest en direct qui indiquent CBR. Il faut macOS 13 ou iOS 16 ou plus récent, il doit être défini avec `ExpectedFrameRate`, et il ne peut pas être combiné avec `AverageBitRate` ou `DataRateLimits`. Apple ne le recommande pas pour le streaming général ni l'export de fichiers.

### Comment mesurer le vrai bitrate d'un stream RTMP ?

Lance `ffprobe -listen 1` sur un ordinateur comme serveur RTMP, affiche chaque paquet avec `-show_entries packet=codec_type,pts_time,size,flags`, et additionne la taille des paquets vidéo par seconde. N'utilise pas le bitrate de l'en-tête du stream ; c'est l'émetteur qui l'écrit.

### Quel bitrate utiliser pour YouTube en 1080p30 ?

La page des réglages d'encodeur de YouTube indique 5 Mbps minimum et 14 Mbps recommandés pour le 1080p à 30 fps en H.264, avec un intervalle entre keyframes de 2 secondes et du CBR. Choisis la valeur la plus haute que ton upload peut tenir avec de la marge ; Panda Stream utilise 10 Mbps par défaut pour YouTube et propose 15.

### Pourquoi mon app iPad affiche-t-elle 5 925 kbps au lieu de 6 000 ?

Le nombre à l'écran, ce sont les octets par seconde de la librairie sur la dernière seconde, qui varient avec le timing des paquets. Le bitrate vidéo par seconde de l'encodeur, mesuré de l'extérieur, était de 5,98 à 6,00 Mbps avec le réglage 6 Mbps.

## Prochaines étapes

Le correctif est livré dans Panda Stream : récupère l'app iPad sur [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) et l'app Mac depuis la [dernière release](https://github.com/proSamik/panda-stream/releases/latest). Les chiffres mesurés sont dans la section [Performance](https://github.com/proSamik/panda-stream#performance) du README, et il y a une page projet sur [/projects/panda-stream](/projects/panda-stream). Pour tout le pipeline, du compositeur Metal au RTMPS, lis [Comment construire un studio de live streaming sur iPad Pro avec un compositeur Metal](/blogs/ipad-live-streaming-studio-metal-compositor), et avant ton prochain vrai stream, [teste-le en local](/blogs/test-rtmp-stream-locally-before-youtube).

Si tu enregistres tes streams de test et veux transformer un avant-après en court clip, [Subclip](subclip:inline-stream-recording) est un éditeur vidéo IA avec une app macOS. Et si tu publies des guides d'encodage, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur des termes comme « bitrate videotoolbox » et s'ils sont cités par la recherche IA.
