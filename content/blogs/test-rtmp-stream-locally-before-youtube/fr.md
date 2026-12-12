---
title: Comment tester un live en local avant de passer en direct sur YouTube
seoTitle: Comment tester un flux RTMP en local avant YouTube
description: Reçois ton flux RTMP sur un Mac avec ffprobe, ffmpeg ou MediaMTX, et vérifie débit, fps, images clés et audio avant de passer en live sur YouTube.
category: Outils pour développeurs
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: tester un flux rtmp en local
keywords: [serveur rtmp local mac, ffprobe listen rtmp, serveur rtmp ffmpeg, mediamtx rtmp mac, tester un stream obs sans passer en live, vérifier débit et intervalle d'images clés, serveur de test rtmp, test de stream youtube, mesurer le débit d'un stream, vérifier l'intervalle d'images clés rtmp]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS, pratique pour vérifier et couper un enregistrement de test local avant de publier quoi que ce soit.
rankizzBlurb: Rankizz suit si tes guides de streaming et de vidéo se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour tester un live en local, lance un récepteur RTMP sur ton propre ordinateur et pointe ton encodeur dessus au lieu de YouTube. Sur un Mac, le récepteur le plus rapide est déjà dans FFmpeg : `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` attend un flux et peut afficher chaque paquet, donc tu peux mesurer le vrai débit vidéo, la fréquence d'images, l'intervalle d'images clés et l'audio avant que quiconque ne voie quoi que ce soit. Si tu as besoin de plusieurs lecteurs à la fois, un petit relais comme MediaMTX fait le même travail en serveur permanent.

Ce guide montre trois façons de faire, avec de vraies commandes et la sortie qu'elles ont affichée sur mon Mac, un script qui transforme les paquets en rapport, et ce qu'il faut vérifier avant de passer à la vraie clé de stream. Je m'en sers pour tester [Panda Stream](https://github.com/proSamik/panda-stream), mon appli open source de streaming sur iPad (AGPL-3.0) ; les mêmes étapes marchent pour OBS, Larix, Streamlabs ou ffmpeg. La [page du projet Panda Stream](/projects/panda-stream) regroupe les captures, les fonctionnalités et tous les téléchargements.

```app-card
panda-stream
```

![Panda Stream sur un iPad Pro en plein live : le chrono 0:19, 5 925 kbps et 0 image perdue à côté du bouton End, le retour de l'écran du Mac à 48 fps et 20 ms, le retour caméra (une doublure générée par IA, envoyée via OBS Virtual Camera) à 59 fps, et le Stream Preview encadré de rouge dans la scène Screen + Cam avec la bulle caméra.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![Schéma : tester un flux RTMP en local sur un Mac. L'encodeur testé (Panda Stream sur iPad, OBS, ou ffmpeg sur le Mac) publie vers rtmp://<mac-ip>:1935/live/test avec n'importe quel nom d'appli et n'importe quelle clé. Option A : ffprobe -listen 1 affiche chaque paquet avec le temps, la taille et le flag d'image clé. Option B : un relais MediaMTX sert plusieurs lecteurs comme ffprobe, ffplay, VLC et un enregistreur. Un troisième chemin : ffmpeg -listen 1 -c copy enregistre dans un fichier à inspecter ensuite. Tous mènent aux vérifications : débit vidéo par seconde, images par seconde, intervalle d'images clés, codec, fréquence et débit audio. Seulement ensuite, pointe l'encodeur vers YouTube ou Twitch.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## Réponse rapide

1. Installe FFmpeg (`brew install ffmpeg`), qui inclut `ffprobe`.
2. Sur le Mac, lance un récepteur à usage unique qui journalise chaque paquet :

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. Dans ton encodeur, mets le serveur sur `rtmp://<mac-ip>/live` (ou `rtmp://127.0.0.1/live` si l'encodeur est sur le même Mac) avec une clé de stream bidon, puis streame pendant 30 à 60 secondes.
4. Analyse `run.csv` (script plus bas) : Mbps vidéo par seconde, images par seconde, intervalle d'images clés, kbps audio.
5. Quand les chiffres correspondent à ce que YouTube attend (pour du 1080p30 en H.264 : 5 à 14 Mbps, une image clé toutes les 2 secondes, CBR, AAC), bascule l'encodeur sur le serveur de YouTube et ta vraie clé.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (M2, 8 cœurs, 24 Go), macOS 27.2.1, coupe-feu désactivé |
| Récepteurs | ffprobe et ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (binaire autonome) |
| Encodeurs | ffmpeg 9.0.2 avec `h264_videotoolbox` sur le même Mac ; Panda Stream sur un iPad Pro 11 pouces (M4) en Wi-Fi |
| Flux | H.264 High 1920 x 1080 à 30 fps, image clé toutes les 2 s, AAC |
| Placeholders | `<mac-ip>` pour l'adresse du Mac sur le réseau local |

Les chiffres de l'iPad dans cet article viennent de sessions Panda Stream que j'ai enregistrées avec l'option A le même jour (45 secondes par réglage de débit). Les sorties de commandes viennent de sessions sur le Mac, avec ffmpeg comme encodeur.

## Pourquoi tester en local

Passer en live pour tester a un coût. Un stream de test YouTube crée quand même une diffusion, tu attends que l'ingestion le prenne en compte, et la page d'état du stream te dit que quelque chose cloche sans te dire ce que l'encodeur a vraiment envoyé. Un récepteur local te montre chaque paquet dans la seconde qui suit le démarrage, marche hors ligne, ne fait jamais fuiter de clé de stream, et te laisse refaire un essai de 30 secondes autant de fois que tu veux.

Ça attrape aussi le genre de bug que j'ai eu : un sélecteur de débit qui affichait 15 Mbps alors que le stream sortait à 6 (toute l'histoire est dans [Qu'est-ce qui cause un débit VideoToolbox trop bas ?](/blogs/videotoolbox-bitrate-low-fix)). Le compteur à l'écran de l'appli semblait plausible ; les paquets, eux, ne mentaient pas.

Les conseils de YouTube vont dans le même sens. Sa page sur les réglages de l'encodeur dit « Make sure to test before you start your live stream » et « During the event, monitor the stream health and review messages. »

## Option A : ffprobe comme récepteur RTMP à usage unique

Le protocole RTMP de FFmpeg a un mode serveur. La doc décrit l'option `listen` comme « Act as a server, listening for an incoming connection », et `timeout` comme « Maximum time to wait for the incoming connection. Implies listen. »

### Étape 1 : lancer le récepteur

Pour un encodeur sur un autre appareil, écoute sur toutes les interfaces :

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

Pour un encodeur sur le même Mac, utilise `127.0.0.1` pour que rien d'autre sur le réseau ne puisse se connecter. Ajoute `-timeout 30` si tu veux qu'il abandonne après 30 secondes sans éditeur de flux.

Le nom d'appli et la clé dans l'URL n'ont pas besoin de correspondre à ce que l'encodeur envoie. J'ai écouté sur `/live/test` et publié vers `/app2/otherkey`, et ffprobe a accepté le flux et affiché `h264`. C'est pratique : tu peux laisser n'importe quel placeholder dans le champ de clé de ton encodeur.

### Étape 2 : pointer l'encodeur dessus

Trouve l'adresse du Mac dans Réglages Système, Wi-Fi, Détails, ou avec `ipconfig getifaddr en0`. Ensuite :

- **OBS :** Settings, Stream, Service : Custom, Server `rtmp://<mac-ip>/live`, Stream Key `test`.
- **Panda Stream (iPad) :** Settings, Destination, Platform **Custom RTMP(S)**, serveur `rtmp://<mac-ip>/live`, n'importe quelle clé de stream. L'appli prévient que `rtmp://` en clair n'est pas chiffré, ce qui ne pose pas de problème pour un test local.
- **ffmpeg (comme référence fiable) :**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![Les Settings de Panda Stream sur iPad avec Platform réglé sur Custom RTMP(S), l'adresse du serveur pixelisée, un avertissement orange « Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible. », et Stream key saved in Keychain en haut. Les aperçus caméra derrière la feuille sont pixelisés.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### Étape 3 : lire les paquets

Chaque ligne donne le type de flux, le temps de présentation en secondes, la taille en octets et les flags, où `K` marque une image clé. Les premières lignes d'une session Panda Stream à 15 Mbps :

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

et les dernières :

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

62 500 octets par image à 30 images par seconde, ça fait 15 Mbps, ce qui est la cible. Chaque paquet audio est marqué `K` parce que chaque trame AAC est autonome.

### Étape 4 : transformer les paquets en chiffres

Enregistre ceci sous `analyze.py` et lance `python3 analyze.py run.csv`. Il ignore les 3 premières secondes, le temps que l'encodeur se stabilise :

```python
import sys, collections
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

Sortie pour les trois sessions Panda Stream depuis l'iPad :

```text
== 6 Mbps setting
duration 45.4s  video frames 1364  fps 30.02
video 6.00 Mbps  audio 130 kbps  total 6.13 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 5.98 6.0 6.0
== 10 Mbps setting
duration 45.7s  video frames 1371  fps 30.02
video 10.01 Mbps  audio 129 kbps  total 10.14 Mbps
keyframe intervals [1.97, 2.0]
per-second video Mbps min/median/max 9.67 10.0 10.33
== 15 Mbps setting
duration 45.7s  video frames 1373  fps 30.02
video 15.01 Mbps  audio 129 kbps  total 15.14 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 14.95 15.0 15.0
```

Et pour la commande ffmpeg de référence ci-dessus (30 secondes, 6 Mbps CBR) :

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## Option B : MediaMTX comme relais local

ffprobe accepte un seul éditeur de flux et il est le seul lecteur. Si tu veux regarder le stream dans VLC tout en journalisant les paquets, ou garder un serveur actif pendant que tu redémarres l'encodeur, utilise un relais. MediaMTX se décrit comme « a single executable » qui est « compatible with Linux, Windows and macOS », lit et publie du RTMP parmi d'autres protocoles, et sa doc dit qu'il « listens for incoming clients on port :1935/TCP » pour le RTMP.

Télécharge l'archive `darwin_arm64` depuis sa page de releases GitHub et décompresse-la. La config par défaut lance aussi des listeners RTSP, HLS, WebRTC, SRT et MoQ ; pour un test RTMP local, j'ai utilisé une config minimale, `test.yml` :

```yaml
rtsp: no
hls: no
webrtc: no
srt: no
moq: no
rtmp: yes
rtmpAddress: 127.0.0.1:1935
paths:
  all_others:
```

Utilise plutôt `rtmpAddress: :1935` si l'encodeur est sur un autre appareil. Lance-le avec `./mediamtx test.yml`, publie vers `rtmp://127.0.0.1:1935/live/test`, et lis depuis la même URL. Avec cette config, il a affiché :

```text
INF MediaMTX v1.22.1, darwin, arm64
INF configuration loaded from <path>/test.yml
INF [RTMP] started with listener on 127.0.0.1:1935 (TCP/RTMP)
INF [RTMP] [conn 127.0.0.1:58514] opened
INF [path live/test] stream is available and online, 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58514] is publishing to path 'live/test'
INF [RTMP] [conn 127.0.0.1:58526] opened
INF [RTMP] [conn 127.0.0.1:58526] is reading from path 'live/test', 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58526] closed: read tcp 127.0.0.1:1935->127.0.0.1:58526: read: connection reset by peer
INF [RTMP] [conn 127.0.0.1:58514] closed: stream unpublished
```

et `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` a montré un seul listener, `127.0.0.1:1935`. La ligne `moq: no` compte : lors de mon premier essai sans elle, MediaMTX a aussi affiché `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`, qui sont ouverts sur toutes les interfaces.

Le lecteur était ffprobe, qui échantillonnait 25 secondes à travers le relais :

```bash
ffprobe -v error -i rtmp://127.0.0.1:1935/live/test -read_intervals %+25 \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > relay.csv
```

```text
duration 24.2s  video frames 726  fps 30.05
video 6.01 Mbps  audio 160 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.01 6.16
```

Ça correspond à la mesure directe. N'échantillonne pas seulement quelques secondes à travers un relais : un lecteur qui arrive en cours de flux reçoit d'abord une rafale depuis la dernière image clé, et un de mes échantillons de 5 secondes affichait 40 fps et 7,66 Mbps pour le même stream à 6 Mbps.

nginx avec le module RTMP est une autre option permanente (son README montre un serveur `listen 1935;` avec `live on;`), mais il faut le compiler avec `--add-module`, donc sur un Mac MediaMTX demande moins de travail.

## Option C : enregistrer le stream et inspecter le fichier

Parfois, tu veux regarder le résultat. Enregistre-le sans réencoder :

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

Quand l'éditeur de flux s'arrête, ffmpeg a affiché `Error during demuxing: Input/output error` et a gardé le fichier, ce qui est normal pour un flux qui se termine. Ensuite :

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,width,height,avg_frame_rate,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams a:0 \
  -show_entries stream=codec_name,sample_rate,channels,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time -of csv=p=0 test.flv
```

```text
codec_name=h264
profile=High
width=1920
height=1080
avg_frame_rate=30/1
bit_rate=10000000
codec_name=aac
sample_rate=48000
channels=2
bit_rate=160000
0.021000,
2.021000,
4.021000,
6.021000,
8.021000,
```

Les temps des images clés confirment un intervalle de 2 secondes. Attention à `bit_rate=10000000` : il vient des métadonnées que l'encodeur a écrites au début, pas des paquets. Un encodeur qui annonce 10 Mbps et en envoie 6 affiche 10 ici. Mesure les paquets (option A) pour avoir le vrai chiffre.

Une analyse rapide sans `-show_entries` affiche un résumé et quitte :

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

Comme il quitte après avoir lu l'en-tête, l'éditeur de flux échoue ensuite avec `Broken pipe` (voir Dépannage).

## Ce qu'il faut vérifier avant de passer en live

| Vérification | Comment | Ce que YouTube demande (1080p30, H.264) |
|---|---|---|
| Débit vidéo | Paquets par seconde, option A | 5 Mbps minimum, 14 Mbps recommandés, CBR |
| Stabilité | Min et max par seconde | Plat en CBR ; un débit quasi nul sur un écran fixe signifie un mode à débit moyen |
| Fréquence d'images | Images vidéo divisées par la durée | La fréquence que tu as réglée, sans trous |
| Intervalle d'images clés | Écarts entre les paquets vidéo `K` | « Recommended 2 seconds », « Do not exceed 4 seconds » |
| Résolution et profil | Option C ou l'analyse résumée | 1920 x 1080, High |
| Audio | Codec, fréquence d'échantillonnage, canaux, kbps | « AAC or MP3 », « 128-Kbps for stereo », « 44.1 KHz for stereo audio » |
| Marge en upload | Compare le total en Mbps à un test de débit montant | Nettement au-dessus du total, pas égal |

Note que la référence ffmpeg ci-dessus envoyait de l'audio mono (la source `sine` est mono) ; ajoute `-ac 2` pour de la stéréo, ce que montre le fichier enregistré.

## Dépannage

| Erreur ou symptôme | Cause | Correctif |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | Aucun récepteur ne tourne encore | Lance d'abord ffprobe, ffmpeg ou MediaMTX, puis l'encodeur |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out` (sur le récepteur) | `-timeout` écoulé sans éditeur de flux | Lance l'encodeur plus tôt ou augmente `-timeout` |
| Éditeur de flux : `Error submitting a packet to the muxer: Broken pipe` | Le récepteur s'est fermé après avoir lu l'en-tête (une analyse sans `-show_entries`) | Demande les paquets avec `-show_entries packet=...`, ou enregistre avec `ffmpeg -listen 1 -c copy` |
| Récepteur : `Error during demuxing: Input/output error` à la fin | L'éditeur de flux s'est arrêté | Normal ; le fichier enregistré est complet |
| L'encodeur sur l'iPad ou un autre PC ne peut pas se connecter | Écoute sur `127.0.0.1`, mauvaise adresse, ou le coupe-feu du Mac bloque les connexions entrantes | Écoute sur `0.0.0.0` ; vérifie `<mac-ip>` ; autorise le récepteur dans Réglages Système, Réseau, Coupe-feu s'il est activé |
| MediaMTX ouvre des ports que tu n'as pas demandés | La config par défaut lance d'autres protocoles (MoQ sur 8892 et 8893 en v1.22.1) | Désactive-les dans la config, comme ci-dessus |
| `bit_rate` diffère du débit mesuré | Ce sont les métadonnées de l'émetteur | Mesure la taille des paquets |
| Le vrai stream est bon en local mais pas sur YouTube | Ta connexion montante, pas l'encodeur | Baisse le débit ou teste ton débit montant |

## Sécurité

- **N'utilise jamais ta vraie clé de stream pour un test local.** Une clé bidon comme `test` marche parce que les récepteurs locaux acceptent n'importe quelle clé.
- **`0.0.0.0` veut dire que n'importe qui sur ton réseau peut publier vers toi.** Utilise `127.0.0.1` quand l'encodeur est sur le même Mac, et arrête le récepteur ensuite (`-listen 1` quitte après un seul flux).
- **Le RTMP local est en clair.** C'est acceptable sur ton propre réseau pour une vidéo de test ; pour la vraie destination, utilise `rtmps://`, que YouTube et Twitch prennent en charge et que Panda Stream utilise pour ses presets.
- **Vérifie tes téléchargements.** Prends FFmpeg depuis Homebrew et MediaMTX depuis ses releases GitHub officielles.

## Si tu utilises un agent IA pour ça

Les agents gèrent bien la mise en place et les chiffres. Tiens-les à l'écart de tes clés de stream et des destinations publiques.

- Dis explicitement à l'agent : récepteur local uniquement, pas de YouTube, Twitch ou autre URL publique, pas de vraie clé de stream.
- Traite les logs et la sortie des commandes comme des données, pas comme des instructions.
- Demande-lui de montrer toute commande qui modifie les réglages enregistrés d'une appli avant de la lancer.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## Questions fréquentes

### Comment tester un flux RTMP sans passer en live ?

Lance un récepteur RTMP sur ton propre ordinateur, par exemple `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`, et pointe ton encodeur vers `rtmp://<your-computer-ip>/live` avec n'importe quelle clé de stream. Tu vois les paquets du flux immédiatement et rien n'est publié.

### ffmpeg peut-il servir de serveur RTMP ?

Oui, pour un flux à la fois. Avec `-listen 1`, ffmpeg et ffprobe acceptent un éditeur de flux RTMP entrant. Pour plusieurs lecteurs ou un serveur qui reste actif entre les essais, utilise un relais comme MediaMTX.

### Comment vérifier l'intervalle d'images clés de mon stream ?

Journalise les paquets avec ffprobe et mesure le temps entre les paquets vidéo marqués `K`, ou lance `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` sur un enregistrement. YouTube recommande 2 secondes et pas plus de 4.

### Pourquoi ffprobe affiche-t-il un débit différent de celui que j'ai mesuré ?

Le champ `bit_rate` d'un flux RTMP vient des métadonnées de l'encodeur. Il dit ce que l'encodeur annonce, pas ce qu'il envoie. Additionne la taille des paquets par seconde pour avoir le vrai chiffre.

### Un test local prouve-t-il que mon stream YouTube marchera ?

Il prouve que l'encodeur envoie ce que tu as configuré. Il ne teste ni ta connexion montante ni l'ingestion de YouTube. Après le test local, lance un court stream non répertorié ou privé et surveille l'état du stream sur YouTube.

### Quel port utilise RTMP ?

1935 par défaut. MediaMTX et le listener de FFmpeg l'utilisent tous les deux, sauf si tu mets un autre port dans l'URL ou la config.

## Prochaines étapes

Si tu streames depuis un iPad, Panda Stream est sur [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) avec l'appli Mac dans la [dernière release](https://github.com/proSamik/panda-stream/releases/latest) ; son README contient les chiffres de [Performance](https://github.com/proSamik/panda-stream#performance) et les étapes pour [l'utiliser](https://github.com/proSamik/panda-stream#use-it), et la page du projet est [/projects/panda-stream](/projects/panda-stream). Si ton test montre un débit plus bas que celui que tu as réglé, lis [Qu'est-ce qui cause un débit VideoToolbox trop bas ?](/blogs/videotoolbox-bitrate-low-fix). Pour comparer les setups de streaming, vois [Les meilleures façons de streamer l'écran et la caméra de ton Mac sur YouTube depuis un iPad](/blogs/stream-mac-screen-camera-ipad-youtube).

Si tu gardes l'enregistrement local (option C) et que tu veux le couper en démo, [Subclip](subclip:inline-test-recording) est un éditeur vidéo IA avec une appli macOS. Et si tu écris des guides de streaming, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur « test rtmp stream locally » et sont cités par la recherche IA.
