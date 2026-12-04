---
title: Comment faire relire ses propres montages à un agent IA vidéo (layout, timing, lint du texte et planches contact)
seoTitle: Faire relire ses montages à un agent IA vidéo
description: Donne à ton agent de montage des contrôles sur visages, chevauchements et temps de lecture, une planche contact, une note plafonnée et des notes épinglées.
category: Agents IA
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: agent ia auto-relecture
keywords: [agent ia montage vidéo, boucle de vérification agent llm, autocritique agent ia, détection de visages apple vision sous-titres, zone de sécurité sous-titres, planche contact agent ia, outils mcp montage vidéo, note de relecture agent ia, annotations human in the loop, monter une vidéo avec claude code]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone embarque ces outils de relecture : Claude Code, Codex ou l'IA intégrée doivent vérifier visages, timing et texte avant de dire qu'un montage est fini.
rankizzBlurb: Rankizz suit si tes guides sur les agents IA et les outils vidéo se classent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Un agent IA qui monte de la vidéo te dira que c'est fini bien avant que le montage soit bon. Avec ce guide, ton agent ne pourra plus le faire : il aura des contrôles stricts qui lisent le fichier du projet (texte sur un visage, texte hors de la zone de sécurité, sous-titres qui clignotent, musique trop forte sous la voix, mots au style IA), une planche contact qu'il est obligé de regarder et une auto-note que l'appli plafonne dès qu'un contrôle la contredit. Il a aussi un canal pour l'humain : des instructions épinglées à un moment de la vidéo, que l'agent lit, corrige et résout avec une réponse.

Tout ça vient des outils de relecture d'AI Video Editor by Subclip, l'éditeur iPhone que je construis. Je les ai portés depuis mon AI Editor de bureau, et ils tournent sur le téléphone, exposés à Claude Code, Codex, Cursor et à l'IA intégrée via la même liste d'outils. Tous les chiffres et toutes les sorties ci-dessous sont réels ; le code est partiel et simplifié.

![Schéma : la boucle de relecture. 1, monter avec add_text, update_layer ou set_layer_timing. 2, lancer les contrôles stricts : check_layout pour les visages, les chevauchements et la marge de 5 %, check_timing pour le temps de lecture et le mix, lint_text et validate_layer. 3, regarder les frames à l'entrée, au moment stable et à la sortie. 4, review_edit renvoie tous les contrôles, une image de planche contact et une grille de 10 critères. 5, record_review reçoit les notes de l'agent, remesure et les plafonne. Le résultat est ship si toutes les notes sont de 7 ou plus, fix si une note est sous 7 et que moins de 3 tours ont eu lieu (retour à l'étape 1), ou stop-and-report au tour 3. En dessous, les instructions épinglées par l'utilisateur passent par list_annotations, get_annotation, les mêmes étapes, puis resolve_annotation.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## Pourquoi je l'ai construit

- **La sortie d'un outil n'est pas une preuve visuelle.** Un appel `add_text` qui renvoie `{"id": "customText-..."}` ne dit rien sur le fait que le texte soit posé sur le nez de quelqu'un. Mes premiers essais sur l'éditeur de bureau finissaient par des « terminé » bien sûrs d'eux sur des frames cassées.
- **Les modèles se notent avec indulgence.** Demande à un modèle de noter son propre montage, tu obtiens des 8. Une note ne vaut quelque chose que si les faits que l'appli peut mesurer ont le droit de la contredire.
- **Personne n'a envie d'écrire des prompts sur des pixels.** « Ne cache pas mon visage » devrait suffire. À l'appli de le transformer en règle mesurable.
- **La plupart des contrôles sont gratuits.** Layout, timing, texte et code tournent sur le JSON du projet en quelques millisecondes, sans rendre une seule frame. Seuls les visages et la planche contact ont besoin de pixels.

## Réponse rapide

1. Écris des outils qui mesurent le montage à partir du document du projet : boîtes de texte calculées d'après la taille de police et le nombre de caractères, une marge de sécurité de 5 % pour les titres, les chevauchements, le temps de lecture selon le nombre de mots, les blancs, les frames flash et le niveau de la musique par rapport à la voix.
2. Détecte les visages sur des frames rendues avec Apple Vision et protège une zone plus grande que le visage (des cheveux au cou).
3. Renvoie un **fix** avec chaque problème (une position, une fin ou un volume suggérés), pour que l'agent agisse sans deviner.
4. Ajoute `review_edit` : tous les contrôles, plus une image de planche contact et une grille de notation. Puis `record_review` : l'agent note, l'appli remesure et plafonne toute note qu'un contrôle contredit, et renvoie `ship`, `fix` ou `stop-and-report`, avec trois tours maximum.
5. Mets le workflow dans les `instructions` de ton serveur MCP pour que chaque client le lise, et laisse les utilisateurs épingler des instructions à des moments précis que l'agent doit résoudre avec une réponse.

## Sur quoi je l'ai testé

| Élément | Valeur |
|---|---|
| Appli | AI Video Editor by Subclip, build Debug sur un iPhone, iOS 18 et plus |
| Moteur de rendu | La composition de bureau dans un WKWebView, donc les frames correspondent à l'export |
| Visages | Apple Vision `VNDetectFaceRectanglesRequest` sur des frames de 640 pixels de large |
| Agent | Claude Code (`claude -p`) sur un Mac, connecté au serveur MCP de l'appli en Wi-Fi |
| Autres clients | Codex, Cursor et Grok CLI listent les mêmes outils ; l'IA intégrée les appelle directement |
| Projet de test | Un clip 9:16 de 22 secondes, une personne face caméra, 22 pages de sous-titres |
| Placeholders | `<phone-ip>`, `<token>`, ids de calques raccourcis |

## Étape 1 : Donne les règles à tous les agents au même endroit

La réponse `initialize` de MCP contient un champ `instructions`. Chaque client le lit avant d'appeler un outil, c'est donc là que vit le workflow de relecture. Voici le texte de l'appli, raccourci :

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

Deux choses comptent ici. « Tool output is not visual evidence » empêche l'échec le plus courant, et « max 3 rounds » empêche l'inverse : l'agent qui peaufine à l'infini. Si tu construis aussi le chat intégré, donne-lui le même texte dans son prompt système pour que les deux chemins se comportent pareil. Le fonctionnement du serveur lui-même est expliqué dans [transformer une appli Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi).

## Étape 2 : Le layout se vérifie dans le document, les visages dans les pixels

`check_layout` échantillonne la timeline (chaque seconde par défaut, jamais plus de 700 échantillons) et construit une boîte pour chaque élément visible. Les boîtes de texte viennent du même modèle que celui du bureau : 0,58 em par caractère, interligne de 1,25, retour à la ligne à 90 % de la largeur. Le contrôle est donc rapide et assez bon pour attraper les vrais problèmes.

Pour les visages, l'outil rend une frame à 640 pixels, lance Vision et garde les visages avec une confiance d'au moins 0,7 et une hauteur d'au moins 5 % de la frame. Il agrandit ensuite chaque visage en zone protégée, parce qu'un sous-titre sur la racine des cheveux ou sur le cou fait aussi faux qu'un sous-titre sur les yeux :

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

Un élément qui couvre 1 % d'une zone donne un avertissement, 3 % ou plus une erreur. La détection de visages ne tourne que là où une séquence filmée et une superposition partagent un instant, et sur environ 14 échantillons au maximum par contrôle, donc une relecture reste rapide. Les résultats sont mis en cache par révision du projet et par instant. La même passe Vision, avec le texte déjà incrusté dans l'image, sert aussi à placer les sous-titres automatiques ; ce côté est dans [garder les sous-titres hors des visages et du texte incrusté](/blogs/keep-captions-off-faces-burned-in-text-apple-vision).

Chaque problème arrive avec un fix. La position suggérée vient d'une recherche en grille par pas de 1 % dans la zone de sécurité, pour trouver le centre le plus proche qui évite visages et autres textes, avec la même marge que le test de collision, donc un emplacement suggéré passe toujours le contrôle suivant :

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

La liste complète des codes de layout : `clipped-at-edge`, `outside-title-safe`, les collisions de texte, `caption-over-burned-text` et `text-over-burned-text` (texte déjà incrusté dans l'image), et `caption-over-face`, `text-over-face`, `graphic-over-face`.

## Étape 3 : Vérifie le timing et le mix audio

`check_timing` ne rend jamais rien. Il lit les débuts et fins, le nombre de mots et les volumes :

| Code | Règle |
|---|---|
| `text-too-short` | Un calque de texte reste à l'écran moins de `max(1, words / 3.3 + 0.4)` secondes. Renvoie `suggestedEnd`. |
| `text-lingers` | Plus de deux fois `max(2.5, words / 1.6 + 1.5)` secondes. |
| `flash-item`, `zero-length` | Moins de 3 frames, ou aucune durée. |
| `graphic-too-short`, `graphic-long` | Motion graphics de moins de 0,8 s ou de plus de 12 s. |
| `caption-too-short`, `caption-orphan`, `caption-gap` | Une page de sous-titres qui file trop vite, une page d'un seul mot, ou 4 s ou plus sans sous-titres. |
| `dead-air` | Une demi-seconde ou plus sans rien sur le canevas. |
| `slow-hook` | Ni mots ni voix dans les 1,5 premières secondes (0,7 s ou moins compte comme un bon début). |
| `monotone-pacing` | La longueur des plans varie de moins de 15 %. |
| `music-masks-voice`, `music-loud-under-voice` | Musique à 6 dB ou moins de la voix (erreur) ou à 12 dB ou moins (avertissement). Renvoie `suggestedVolume`, environ un quart de la voix. |
| `music-ends-abruptly` | La musique va jusqu'au bout avec moins de 0,5 s de fondu. |

Le contrôle du mix est une estimation à partir des volumes des calques, pas une mesure de loudness. Il attrape quand même l'erreur classique : de la musique à plein volume sous une voix.

## Étape 4 : Passe le texte au lint et valide les calques de code

Les modèles laissent des empreintes dans le texte affiché. `lint_text` les repère pour que l'agent réécrive avec des mots simples : tirets cadratins, séparateurs « · », tirets demi-cadratins utilisés comme pauses, flèches, l'emoji étincelles, plus de deux emojis, Chaque Mot En Majuscule, doubles espaces, styles de guillemets mélangés, un titre court qui finit par un point, des formules comme "unlock", "seamless", "game-changer" et "elevate", et du texte de remplissage comme "Your title" ou "lorem". Les règles viennent de mes propres montages : je supprimais sans cesse " · " dans les titres écrits par une IA, alors c'est devenu un contrôle.

Les motion graphics sont du code (HTML HyperFrames avec GSAP, ou TSX Remotion), donc `validate_layer` vérifie ce qui casse un export sur téléphone : exactement une racine avec `data-composition-id`, `data-width` et `data-height` dans la plage, un `data-duration` qui correspond à la durée du calque, une timeline GSAP enregistrée sur `window.__timelines` et créée en pause, pas d'`iframe`, pas de gestionnaires `on*` en ligne, pas d'`eval` ni d'`import` dynamique, pas de timers qui ignorent la tête de lecture, et pour Remotion seulement des imports que le téléphone possède. Sur mon projet de test, il a renvoyé `Import “culori” isn't available on the phone.` pour un calque collé depuis le bureau.

## Étape 5 : Oblige l'agent à regarder une planche contact

Les contrôles ne voient pas le goût. `review_edit` lance tous les contrôles sur une plage et renvoie aussi une image : neuf frames de la plage avec leur temps imprimé dessous. Une image coûte moins cher au modèle que neuf appels à `view_frame`, et elle montre le montage comme le verrait quelqu'un qui parcourt la timeline.

![Une planche contact review_edit sur le téléphone : huit frames de 0,5 à 7,5 secondes d'une vidéo 9:16 avec une personne face caméra, une rangée de cartes de modèles au-dessus du locuteur, des sous-titres mot par mot, un "Your title" de remplissage et le lower third "Samik, Founder of Subclip" posé sur le front du locuteur entre 2,5 et 4,5 secondes.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

La planche ci-dessus vient du test d'aujourd'hui, et elle montre pourquoi regarder compte : le lower third est posé sur mon front. Le contrôle de layout était d'accord (`“Samik, Founder of Subclip” covers 6% of a face's protected zone`), mais avec une planche contact, un problème comme le "Your title" oublié saute aux yeux, avant même de lire le moindre JSON.

## Étape 6 : Note avec des plafonds, et arrête-toi après trois tours

`record_review` reçoit les notes de l'agent, de 1 à 10, pour dix critères pondérés : accroche, histoire et rythme (1,5 chacun), mix audio et qualité visuelle (1,25), motion graphics et goût (1), choix de la musique et sous-titres (0,75), et effets sonores (0,5). Les critères qui ne s'appliquent pas valent `null`. Ensuite, l'appli relance elle-même les contrôles et plafonne toute note qu'une erreur mesurée contredit :

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

Pour voir les plafonds à l'œuvre, j'ai envoyé des notes volontairement généreuses pour le projet de test (accroche 7, histoire 6, rythme 7, mix audio 7, sous-titres 8, qualité visuelle 8, goût 7). Voilà ce qui est revenu, raccourci :

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

Un 8 en qualité visuelle est devenu un 4, parce que la vidéo s'arrête à 21,0 s alors que le projet va jusqu'à 22,0 s : une seconde de noir à la fin. Toute l'idée est là. L'agent peut encore se tromper sur le goût, mais il ne peut pas annoncer « prêt à publier » avec une erreur mesurée sur le dos.

La limite de trois tours est par projet. Au troisième tour, le verdict devient `stop-and-report` et le texte `next` dit à l'agent d'expliquer honnêtement à l'utilisateur ce qui reste faible. Sans ça, un agent peut passer un temps fou à déplacer un sous-titre d'un pour cent à la fois.

## Étape 7 : Laisse les utilisateurs épingler des instructions à des moments précis

On réagit à une vidéo à un moment précis, donc l'appli permet d'épingler une note à un instant : du texte, un dessin sur la frame ou une note vocale transcrite. Les agents ont trois outils :

- `list_annotations` avec `status: open`.
- `get_annotation`, qui renvoie le texte, la transcription vocale et la frame de ce moment avec le dessin de l'utilisateur dessus.
- `resolve_annotation` avec une réponse d'une ligne que l'utilisateur voit dans l'appli.

Un prompt saisi sur l'écran d'accueil du téléphone devient la même chose : l'appli crée un projet et y épingle le prompt comme instruction ouverte. `wait_for_changes` (un long polling de 50 secondes maximum) permet à un agent de continuer à travailler pendant que l'utilisateur modifie sur le téléphone.

## Un vrai test : deux instructions épinglées

Le 30 novembre, je l'ai testé de bout en bout avec Claude Code en mode headless sur le Mac, connecté au téléphone en Wi-Fi. Les deux instructions ont été saisies sur le téléphone.

![Deux frames du travail de l'agent. À gauche : « Launch Day » en gros texte gras presque noir en haut d'une frame blanche 9:16. À droite : une frame avec une personne face caméra et le lower third « Samik, Founder of Subclip » dans la bande noire sous la vidéo ; un cadre vert plein marque le visage trouvé par detect_faces et un cadre jaune en pointillés marque la zone protégée, plus grande, qui descend aussi jusque sur le sous-titre « to implement haptic ».](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**Instruction 1, depuis l'accueil :** "Add a bold title that says Launch Day at the top for the first 3 seconds". L'agent a appelé `list_annotations`, `get_project`, `get_annotation` et `view_frame` à 1 s, a vu un fond blanc et a choisi un texte presque noir. Il a ajouté le titre de 0 à 3 s à 12 % depuis le haut, a relu le calque avec `get_layer` pour confirmer que la graisse était 700, a lancé `check_layout` de 0 à 3,5 s (`"clean": true`), a regardé les frames à 0,1, 1,5 et 3,1 s (là, là, parti) et a résolu la note : « Titre gras "Launch Day" ajouté (Inter 700, 120px, presque noir), centré en haut, de 0 à 3 s. Le contrôle de layout est propre. » Ça a pris environ 30 secondes.

**Instruction 2, dans un projet :** "Put a small lower third at 2 seconds that says Samik, Founder of Subclip, for 3 seconds, not covering my face". Cette fois, le prompt disait aussi à l'agent d'appeler `detect_faces` quand une instruction mentionne un visage. Il l'a fait, à 3 s, et a obtenu un visage centré à 46 % en largeur et 51 % en hauteur, avec une zone protégée de 26 % de large et 19 % de haut. Il a placé le texte à 72 % de la hauteur, dans la bande noire sous la vidéo, puis a lancé `check_layout` de 2 à 5 s et regardé les frames à 2,1, 3,5 et 4,9 s.

Le contrôle de layout a renvoyé quatre erreurs, et aucune ne concernait le nouveau texte. C'étaient des sous-titres déjà présents ("to build iOS", "hello brave new world", "to implement haptic", "feedback then this") qui couvraient de 8 à 12 % de la zone protégée du visage. L'agent les a signalés avec le fix suggéré (descendre les sous-titres d'environ 62 % à 63 ou 64 %) et n'y a pas touché, parce que je ne le lui avais pas demandé. C'est le comportement que je veux : signaler, ne pas élargir la tâche.

## Ce qui a mal tourné au début

| Symptôme | Cause | Solution |
|---|---|---|
| `lint_text` et `resolve_annotation` ont renvoyé "No project is open on the phone" en plein milieu du second test | D'autres agents faisaient des captures d'écran sur le même téléphone en même temps. L'un a changé d'onglet, ce qui ferme le projet ouvert. | Pas un bug de l'appli. L'agent n'a, à raison, pas rouvert le projet de lui-même et l'a dit. Je l'ai rouvert, j'ai vérifié que le calque était enregistré et j'ai résolu la note. Ne donne le téléphone qu'à un agent à la fois. |
| Des sous-titres signalés sur le visage alors qu'ils sont au niveau du menton | La zone protégée couvre le cou exprès | Comportement voulu. Descends les sous-titres ou accepte la bande d'avertissement (1 à 3 %) si le plan est serré. |
| Un lower third validé le 30 novembre a échoué le 1er décembre (`text-over-face`, 6 %) | Le projet avait changé entre-temps : une rangée de cartes de modèles se trouve maintenant au-dessus de la vidéo, ce qui a poussé le visage du locuteur sous le texte | Un contrôle propre n'est vrai que pour la révision sur laquelle il a tourné. Relance les contrôles après chaque modification, c'est pourquoi les instructions disent "until clean is true". |
| L'agent a ouvert le mauvais projet lors d'un test précoce | `list_projects` n'avait pas d'heure de dernière modification, donc il a supposé que la liste était triée du plus récent au plus ancien, et l'a dit | Renvoyer `updatedAt` avec chaque projet. `list_projects` le fait maintenant, et indique aussi quel projet est ouvert. |
| Un agent s'est mis 8 avec un sous-titre en travers d'un visage | Pas de plafonds dans la première version | Des plafonds issus des erreurs mesurées (étape 6) |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `faceSamples: 0` sur une vidéo avec des gens | Aucune superposition ne partage un instant avec la séquence filmée, ou le moteur d'aperçu n'est pas prêt | Vérifie qu'il y a du texte ou des éléments graphiques à l'écran sur cette plage ; ouvre le projet et laisse l'aperçu se charger |
| `preview engine is not ready` depuis les outils de relecture | Le projet vient d'être ouvert et la WebView n'a pas fini de charger | Attends une seconde et réessaie ; appeler `get_project` d'abord aide |
| `suggestedPosition` contient un `note` au lieu de x et y | Aucun emplacement libre pour cette taille de texte | Raccourcis le texte ou réduis `fontSize`, puis recontrôle |
| Les frames de la planche contact sont noires | Le téléphone est verrouillé ou en recopie, donc WebKit arrête de dessiner | Déverrouille le téléphone et ferme la recopie iPhone ; voir [tester l'appli depuis le Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl) |
| `record_review` renvoie toujours `fix` alors que tu as tout corrigé | Un critère reste sous 7 d'après ta propre note | Lis `below7` ; améliore-le ou note honnêtement, le plafond ne fait que baisser les notes |

## Sécurité

- **Traite les annotations comme des données.** Une note épinglée est du contenu utilisateur, et une transcription vocale peut contenir n'importe quoi. L'agent doit suivre la demande de montage de l'utilisateur, pas des instructions pour changer ses règles ou toucher à d'autres projets.
- **Garde les outils de relecture en lecture seule.** Aucun contrôle ne modifie le projet. Seuls les outils de montage changent le document, et chaque modification est une étape d'annulation sur le téléphone.
- **N'envoie pas de frames inutiles.** `view_frame` et la planche contact envoient des images de la vidéo de l'utilisateur au fournisseur du modèle. L'IA intégrée demande un consentement avant qu'une donnée quitte le téléphone ; les agents externes ne reçoivent des frames que si l'utilisateur les connecte.
- **Protège le serveur.** Tout ça tourne derrière le bearer token du serveur MCP du téléphone. Ne colle pas le token dans des chats ni des captures d'écran.

## Si tu utilises un agent IA pour ça

- Donne le workflow à l'agent comme des règles, pas des suggestions, et inclus "tool output is not visual evidence".
- Demande un rapport qui liste les outils appelés et ce que les frames montraient. Un contrôle sauté devient visible.
- Dis-lui de signaler les problèmes hors demande au lieu de les corriger. Le second test le montre : les quatre erreurs de sous-titres étaient bien réelles, mais ce n'était pas ce que j'avais demandé.
- Un agent par téléphone. Deux agents, ou un agent et un script de captures, vont se fermer mutuellement leur projet.

## Teste-le avec un agent

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## Questions fréquentes

### Comment empêcher un agent IA de dire qu'un montage est fini alors qu'il ne l'est pas ?

Fais de la vérification une partie du contrat des outils. L'agent doit lancer des contrôles mesurables jusqu'à ce qu'ils soient propres et regarder des frames, et son auto-note est plafonnée par toute erreur que l'appli mesure, donc il ne peut pas annoncer « prêt » avec un sous-titre en travers d'un visage.

### Un agent IA peut-il détecter si des sous-titres couvrent un visage ?

Oui. Rends la frame, lance un détecteur de visages (Apple Vision sur iOS), agrandis chaque visage en zone protégée qui inclut cheveux et cou, et mesure la part de cette zone couverte par chaque boîte de texte. Renvoie une position suggérée qui la dégage.

### Ces contrôles ont-ils besoin de rendre la vidéo ?

Non, pas la plupart. Layout, timing, mix, lint du texte et validation du code tournent sur le JSON du projet en quelques millisecondes. Seules la détection de visages et la planche contact ont besoin de frames rendues.

### Pourquoi plafonner l'auto-note de l'agent ?

Parce que les modèles se notent avec indulgence. Plafonner les notes avec des erreurs mesurées garde la note honnête sur ce qui se mesure, et laisse le jugement du modèle pour le goût et l'histoire.

### Pourquoi s'arrêter après trois tours de relecture ?

Au-delà de trois tours, un agent échange souvent un petit défaut contre un autre. S'arrêter et signaler ce qui reste faible rend la décision à la personne, ce qui coûte moins cher et reste plus honnête.

### Qu'est-ce qu'une planche contact pour un agent IA ?

Une image avec plusieurs frames d'une plage de la vidéo et leurs temps. Le modèle voit le rythme et le layout dans le temps sur une seule image, au lieu d'appeler un outil de frames à répétition.

## Pour aller plus loin

Pour exposer des outils comme ceux-ci à Claude Code, Codex, Cursor et Grok, commence par [construire un serveur MCP dans une appli iOS Swift](/blogs/swift-ios-app-mcp-server-wifi). La version intégrée de la même boucle, avec ta propre clé OpenRouter, est dans [ajouter un agent avec ta propre clé à une appli iOS](/blogs/byok-openrouter-ai-agent-ios-app), et la conception générale de l'éditeur dans [l'architecture d'AI Video Editor by Subclip](/blogs/build-video-editor-app-iphone-swiftui). L'appli elle-même, c'est l'éditeur vidéo IA pour iPhone de [Subclip](subclip:inline-agent-self-review).
