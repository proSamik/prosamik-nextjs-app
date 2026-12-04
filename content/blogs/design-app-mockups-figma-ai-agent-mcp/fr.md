---
title: Comment designer des maquettes d'appli dans Figma avec un agent IA (Talk to Figma MCP)
seoTitle: Maquettes d'appli dans Figma avec un agent IA (MCP)
description: Laisse Claude Code dessiner des maquettes iPhone dans Figma avec Talk to Figma MCP : canaux, sections, images, exports de contrôle, sous-agents et limites.
category: Serveurs MCP
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, générer des maquettes figma avec l'ia, figma mcp design, claude code figma, figma mcp set_image_fill, figma mcp exporter image, maquette onboarding appli ia, limites figma mcp, agent ia design ui figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip est l'éditeur vidéo IA pour lequel ces maquettes ont été dessinées, et son appli iPhone comme Viral Captions reprennent les écrans construits par un agent dans Figma.
rankizzBlurb: Rankizz suit si tes guides Figma et design IA se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Un agent IA peut dessiner de vrais écrans d'appli dans Figma : des frames, du texte, des images et des parcours que tu peux ouvrir, modifier et passer à un développeur. À la fin de ce guide, tu sauras le mettre en place avec Claude Code et le serveur gratuit Talk to Figma MCP, éviter qu'il saccage un fichier partagé, le faire vérifier son propre travail et repérer où le plugin atteint ses limites.

Je m'appuie sur deux chantiers de design dans le fichier Figma de mes applis iPhone. Claude Code a construit le parcours d'onboarding d'AI Video Editor by Subclip, puis un sous-agent a dessiné 16 écrans pour Viral Captions v2. Les deux ont demandé plusieurs tours de corrections de ma part, et ces corrections se sont révélées le plus utile, donc je les ai toutes mises plus bas.

![La section Viral Captions v2 dans Figma, construite par un agent IA : huit écrans d'onboarding sur la rangée du haut (bienvenue, où tu publies, style de sous-titres, langue parlée, ton look, connexion, paywall, accès à Photos) et l'appli principale sur la rangée du bas (accueil, import, éditeur de sous-titres, export sur iPhone, rendu cloud et terminé), chacun avec une légende d'une ligne au-dessus.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## Pourquoi designer avec un agent

- **De la vitesse sur les tâches ingrates.** Douze frames iPhone cohérentes, avec de vrais textes, de vrais prix et de vrais états, ont demandé un run de sous-agent, pas une journée à pousser des rectangles.
- **Le design reste modifiable.** Contrairement à un générateur d'images, le résultat, ce sont des calques Figma. Je peux corriger un mot ou changer une photo moi-même.
- **L'agent connaît le code.** Il a lu les fichiers SwiftUI de l'appli et la grille de prix avant de dessiner, donc les maquettes collaient à ce que l'appli savait faire.
- **La relecture se fait là où je travaille déjà.** Chaque option, parcours et série d'icônes a atterri dans le même fichier Figma, et je validais ou refusais là-bas avant de toucher au code.

Le revers : le goût de l'agent reste générique tant que tu ne le corriges pas, et le plugin a de vraies limites (polices, effets, gestion des fichiers). Prévois des tours de relecture.

## La réponse courte

1. Installe le serveur Talk to Figma MCP et son plugin Figma ([mon fork gratuit](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)), ajoute le serveur à Claude Code avec `claude mcp add -s user`, puis lance le plugin dans un fichier de design léger.
2. Donne à l'agent le nom du canal du plugin et dis-lui de faire `join_channel` en premier.
3. Dis-lui précisément où travailler : une seule nouvelle section à une position fixe, et les sections existantes qu'il ne doit jamais déplacer.
4. Laisse-le construire les frames avec `create_frame`, `create_text` et `set_image_fill` (qui prend un chemin de fichier local), à partir des vrais assets que tu lui indiques.
5. Fais-lui exporter chaque frame avec `export_node_as_image` et regarder le PNG avant de rendre compte.
6. Relis dans Figma, note tes corrections sous forme de règles, puis lance le tour suivant.

## Mon environnement de test

| Élément | Valeur |
|---|---|
| Agent | Claude Code sur macOS, plus des sous-agents pour les longs chantiers de design |
| Serveur MCP | Talk to Figma ([mon fork gratuit](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin) de [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), lancé avec Bun), stdio, portée utilisateur |
| Figma | Appli de bureau Figma avec le plugin lancé dans le fichier |
| Fichier | Un fichier de design avec une section par projet, environ 20 000 px de haut à la fin |
| Frames | iPhone 393 x 852 |
| Assets | Logos d'applis, vraies miniatures de styles de sous-titres, icônes de marque rendues en PNG |

## Étape 1 : connecter l'agent à Figma

L'installation de Talk to Figma comporte trois pièces : un serveur MCP que l'agent démarre, un petit relais WebSocket et un plugin Figma qui exécute les commandes dans le fichier ouvert. Le plugin affiche un nom de canal quand il se connecte, et l'agent doit rejoindre ce canal avant tout autre appel.

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

Ensuite, dans la session de l'agent :

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

Le nom du canal change à chaque relance du plugin. Quand les appels se mettent à échouer avec `Request to Figma timed out` après avoir rouvert le plugin, l'agent est resté sur l'ancien canal. Donne-lui le nouveau. Pour les portées et vérifier que le serveur est bien chargé, voir [ajouter un serveur MCP à Claude Code](/blogs/claude-mcp-add-claude-code-scopes). Pour faire tourner Figma et le plugin sur un serveur 24 h/24, voir [la config headless de Figma MCP](/blogs/figma-mcp-server-linux-vps-headless).

## Étape 2 : pars d'un fichier léger, pas d'un tas de templates

Mon premier essai s'est fait dans une copie d'un fichier de la communauté avec plus de 500 templates de captures App Store. L'agent a demandé les détails d'un gros frame de template avec `get_node_info`, et le plugin a gelé. Ensuite, même `get_pages` partait en timeout, et rejoindre à nouveau le canal n'y changeait rien.

La solution a été un nouveau fichier de design vide et un plugin relancé. Tout est devenu rapide. Deux leçons :

- **Garde le fichier de travail léger.** Les instances imbriquées lourdes rendent les lectures assez lentes pour bloquer le plugin. Ne copie que les frames dont tu as besoin.
- **Ne laisse jamais l'agent lire de gros nœuds à l'aveugle.** Demande d'abord `get_document_info`, puis `get_node_info` sur des nœuds petits et précis.

Le plugin ne sait pas non plus créer ni renommer des fichiers. L'agent a ouvert un nouveau fichier en pilotant l'appli Figma sur mon Mac, puis m'a demandé de renommer le fichier à la main.

## Étape 3 : donne à l'agent une section et une liste d'interdits

Sur un board partagé, la consigne la plus importante, c'est où ne pas toucher. Chaque brief que j'ai donné après le premier jour commençait ainsi :

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

Cette règle vient d'un vrai incident. Un agent a ajouté une rangée d'icônes à la section « App icon options », la section a grandi par-dessus d'autres frames, puis il l'a déplacée par programme pour faire de la place. Je l'ai ensuite traînée à la main là où je la voulais vraiment et j'ai demandé à Claude de s'en souvenir, ce qui a donné une règle en mémoire : **ajoute des rangées dans une section placée par l'utilisateur et n'augmente que sa hauteur, n'appelle jamais `move_node` dessus**. Les agents suivants ont lu cette règle et ont redimensionné la section au lieu de la déplacer.

## Étape 4 : construire avec de vrais assets

Le plugin sait créer des frames, des rectangles, du texte et des sections, définir fonds, contours, rayon des coins, auto layout et padding, et remplir un nœud avec une image. Ce dernier point est ce qui rend les maquettes crédibles. `set_image_fill` accepte un chemin de fichier local, donc l'agent peut y mettre n'importe quel PNG ou JPG du disque :

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

Le sous-agent qui a dessiné Viral Captions v2 a construit chaque écran comme ça :

1. `create_frame` pour l'écran de 393 x 852 dans la section.
2. Des enfants `create_frame` ou `create_rectangle` avec `parentId`, pour les cartes, boutons et emplacements d'image.
3. `create_text` pour chaque libellé, avec de vrais textes.
4. `set_image_fill` pour les photos, logos et icônes.
5. `clone_node` sur un écran terminé comme point de départ du suivant, pour garder des marges et une échelle typographique cohérentes.

**Les icônes doivent être des images.** Il n'y a pas de SF Symbols dans Figma et le plugin ne sait pas importer de SVG. Le sous-agent a récupéré les logos de marque sur simple-icons et les icônes d'interface sur Lucide (deux sous licence libre), les a rendus en PNG avec Chrome headless et en a rempli de petits frames. Le G de Google et le logo Apple des boutons de connexion ont été faits de la même façon.

![Trois écrans d'onboarding de Viral Captions v2 tirés du fichier Figma : l'écran de bienvenue avec trois cartes de styles de sous-titres en 9:16, le logo Subclip et le titre « Captions people stop for. » ; l'écran « Where do you post? » avec une grille compacte sur deux colonnes de vrais logos TikTok, Instagram, Shorts, YouTube, LinkedIn, X, Facebook et Snapchat ; et l'écran « Pick your caption style » avec six vraies miniatures de styles comme Bold Clean, Spotlight et Kinetic Yellow.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## Étape 5 : fais vérifier ses propres frames à l'agent

Les résultats des outils disent seulement qu'un nœud a été créé. Ils ne disent pas s'il est bien rendu. Chaque brief que je donne se termine par cette règle :

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

Ça a attrapé de vrais problèmes. Sur le premier écran de l'éditeur, l'export montrait les libellés de la barre d'outils collés à l'indicateur d'accueil et une bande de texte incrusté en bas de l'image de la vidéo. Lors d'une autre passe, un écran avait perdu en silence les enfants de sa barre de chips et de son clavier, et seul l'export a révélé les conteneurs vides. L'agent les a reconstruits.

Une bizarrerie de Figma à connaître. Après un nouveau `set_image_fill` sur le même nœud, Figma a continué d'afficher l'ancienne image alors que le plugin annonçait un nouveau hash d'image. Un autre nœud avec le même hash affichait la nouvelle. Ce qui a marché : remplir un rectangle neuf, le placer au même index de calque et supprimer l'ancien.

## Étape 6 : dessiner les parcours comme un board à embranchements

Pour l'onboarding, une rangée d'écrans ne suffit pas. Je voulais voir ce qui se passe après chaque choix. Les vrais connecteurs n'existent que dans FigJam, donc `set_default_connector` a échoué avec « No connector found in the current page ». L'agent a dessiné les flèches sous forme de frames fins de 4 px avec une étiquette de texte pour chaque choix (« Subclip AI », « Claude / ChatGPT », « Own API key », « Not now »).

![Schéma Figma de l'onboarding d'AI Video Editor sous forme de parcours à embranchements : bienvenue, que vas-tu créer, permissions et « How should AI edit for you? » sur une rangée, puis trois branches étiquetées. Subclip AI mène directement à l'écran d'accueil ; Claude ou ChatGPT mène à un écran de connexion, l'écran du pass, la connexion et un code par e-mail ; la clé API personnelle mène à un écran de clé puis à l'accueil. Le champ e-mail est flouté.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

La première version affichait le mot « arrow » au-dessus de chaque ligne. Figma montre le nom d'un frame sur le canevas, et tous les frames de flèche s'appelaient « arrow ». Vider ces noms a nettoyé le board.

Le board a aussi changé le produit. En voyant les branches, j'ai compris que la connexion ne devait pas arriver juste après les permissions, et que choisir Subclip AI devait mener directement à l'éditeur, avec les écrans du pass et de l'e-mail seulement au premier envoi de prompt. C'est une décision que je n'aurais pas prise à partir d'une simple liste d'écrans.

## Calques modifiables ou écrans rendus

À un moment, j'ai demandé 24 écrans en thème sombre et clair. Construire environ 2 000 calques via des appels au plugin n'était pas jouable, donc l'agent a monté les écrans dans un kit HTML, les a rendus en PNG avec Chrome headless et les a placés comme fonds d'image. C'était rapide, mais les frames étaient des images à plat.

| Approche | Bien pour | Faible sur |
|---|---|---|
| Calques modifiables via le plugin | Écrans finaux à retoucher dans Figma, passation | Lent pour des dizaines d'écrans complexes ; polices et effets limités |
| Kit HTML rendu en PNG puis placé dans Figma | Beaucoup d'écrans, deux thèmes depuis un même token de couleur, exploration rapide | Impossible de modifier un mot dans Figma ; il faut changer le HTML et refaire le rendu |

Ma règle aujourd'hui : j'explore avec des écrans rendus, puis je construis la direction retenue en calques modifiables.

## Mes corrections, transformées en règles

Voici les corrections que j'ai données sur les deux chantiers. Elles figurent maintenant dans chaque brief de design que j'écris, parce que les agents refont ces erreurs.

| Ce qu'a fait l'agent | Ce que j'ai dit | La règle |
|---|---|---|
| A utilisé des images de moi tirées de ma vidéo de test comme « créateur » dans tous les frames | N'utilise pas mon image | Pas de photos perso. Utilise de vrais assets du produit ou des personnes clairement sous licence ou générées |
| Est passé à des photos de stock génériques, puis à des avatars générés | Utilise nos vraies miniatures de styles de sous-titres | Privilégie les assets du produit lui-même ; ils montrent la vraie fonctionnalité |
| A dessiné les logos de plateformes comme de simples glyphes | Les logos sont faux, mauvais design | Utilise de vrais logos de marque rendus en images |
| A écrit des libellés du genre « Subclip AI · Claude · Own key » | Enlève les points entre les mots, ça fait généré par IA | Pas de séparateurs point médian ; utilise des sauts de ligne, des virgules ou des chips séparés |
| A étalé le sélecteur de plateformes sur une longue liste | Rends-le compact dans l'ensemble | Grilles sur deux colonnes et espacement serré pour les sélecteurs |
| A affiché un badge du pass dès le premier écran | Ne montre pas le pass à l'entrée | Pas de paywall ni de connexion avant que l'utilisateur ait fait quoi que ce soit |
| A utilisé un logo provisoire | Utilise le vrai logo Subclip | Uniquement de vrais fichiers de logo |

Le sous-agent a appliqué le dernier lot en passant en revue les 176 nœuds de texte à la recherche de points médians, en remplaçant tous les fonds d'image qui utilisaient mes photos et en réexportant chaque frame. Il a aussi signalé ses propres choix d'appréciation (« Recommended » sur le Pass 30 jours, des chiffres d'exemple inventés comme « 260 credits »), ce qui a accéléré la relecture.

## Les limites du plugin

| Limite | Ce qui se passe | Contournement |
|---|---|---|
| Polices | Tout est sorti en Inter ; le plugin ne pouvait pas choisir une autre famille | Montrer les polices spéciales via des images (les miniatures de styles portaient les polices à empattement) |
| Dégradés, flou, rotation | Indisponibles via les outils | Aplats, ou rendre l'effet en PNG |
| Rayon par coin | Non géré dans cette version du plugin | Rayon uniforme ; laisser un frame parent rogner les coins |
| Connecteurs | FigJam uniquement | Frames fins comme lignes, étiquettes de texte, noms de frame vides |
| Fichiers | Impossible de créer ou renommer un fichier | Le faire à la main, ou piloter l'appli Figma |
| Fichiers lourds | De grosses lectures avec `get_node_info` peuvent geler le plugin | Travailler dans un fichier léger ; relancer le plugin et rejoindre à nouveau |
| Import SVG | Non | Rendre le SVG en PNG et utiliser `set_image_fill` |

## Utilise un sous-agent pour les longs chantiers de design

Le design de Viral Captions v2 a tourné dans un sous-agent pendant que je travaillais sur le code de connexion dans la session principale. Ça a gardé des centaines d'appels Figma hors de mon contexte principal. Les corrections lui arrivaient en cours de route sous forme de messages, et il les appliquait avant de rendre compte. Trois choses ont fait que ça marche :

- **Un brief complet.** Le canal, la position de la section, la liste d'interdits, les faits produit (prix qui ne doivent pas changer, couleurs de marque, spec du bouton de connexion), la liste des frames et les chemins des assets.
- **L'autorelecture dans le brief.** Exporter chaque frame, le regarder, puis seulement rendre compte.
- **Un rapport structuré.** Les ids des frames, ce que chacun montre, ce qui a changé après les corrections, et chaque choix d'appréciation.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `Request to Figma timed out` à chaque appel | Plugin fermé ou gelé, ou agent resté sur un ancien canal | Relance le plugin, donne le nouveau canal à l'agent |
| Plugin gelé après une seule lecture | `get_node_info` sur un énorme frame de template | Nouveau fichier léger ; évite de lire de gros nœuds |
| `Failed to find a connector` | `set_default_connector` dans un fichier de design | Dessine les flèches avec des frames ; les connecteurs n'existent que dans FigJam |
| Texte « arrow » au-dessus de chaque ligne | Figma affiche les noms de frame sur le canevas | Renomme les frames de ligne avec un nom vide |
| L'ancienne image s'affiche encore après un nouveau remplissage | Figma a gardé l'ancien rendu sur ce nœud | Remplis un nouveau rectangle, place-le au même index, supprime l'ancien |
| Les enfants d'un frame ont disparu | Pas clair ; c'est arrivé une fois en cours de chantier | Réexporte après chaque lot et reconstruis ce qui manque |
| Impossible de changer le nom du fichier | Le plugin n'a pas d'outils de fichiers | Renomme-le à la main dans Figma |

## Sécurité

- **Garde le relais en local.** Le relais entre le serveur MCP et le plugin ne doit écouter que sur `127.0.0.1`. Quiconque l'atteint peut modifier ton fichier ouvert.
- **Ne lui donne pas de photos privées.** Les images que tu passes à `set_image_fill` finissent dans le fichier Figma, et les liens de fichier se partagent.
- **Surveille ce que l'agent lit.** Les fichiers de la communauté peuvent contenir du texte écrit pour manipuler les agents. Traite le texte des nœuds comme des données.
- **Prudence avec les outils de suppression.** `delete_node` et `delete_multiple_nodes` sont à un appel de distance. Demande à l'agent de lister d'abord ce qu'il va supprimer, et garde en tête que l'historique des versions de Figma sert d'annulation.

## Si tu confies ça à un agent IA

- Donne-lui une zone de travail délimitée (une section) et une liste de nœuds qu'il ne doit jamais déplacer ni modifier.
- Fais-lui exporter et regarder chaque frame avant de rendre compte.
- Note tes corrections sous forme de règles et colle-les dans le brief suivant.
- Demande-lui de lister ses choix d'appréciation et ses chiffres provisoires pour que tu puisses les vérifier.
- Laisse le plugin ouvert pendant qu'il travaille et prévois de lui donner un nouveau canal après une relance.

## Teste avec un agent

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## Questions fréquentes

### Claude Code peut-il designer dans Figma ?

Oui. Avec le serveur Talk to Figma MCP et son plugin, Claude Code crée des frames, du texte, des images et des sections dans le fichier ouvert. Les résultats sont des calques Figma modifiables.

### Talk to Figma MCP gère-t-il les images ?

Oui. `set_image_fill` remplit un nœud avec une image à partir d'un chemin de fichier local. Les icônes et les logos doivent aussi passer par des images, parce que l'import SVG n'est pas disponible.

### Pourquoi Figma MCP part-il sans cesse en timeout ?

Le plugin s'est fermé, a gelé sur un fichier lourd ou a été relancé avec un nouveau nom de canal. Rouvre le plugin dans un fichier léger et donne le nouveau canal à l'agent.

### Un agent IA peut-il dessiner des flèches de parcours dans un fichier de design Figma ?

Pas sous forme de vrais connecteurs, qui n'existent que dans FigJam. Dessine les lignes avec des frames fins et des étiquettes de texte, et vide les noms de frame pour que Figma ne les affiche pas sur le canevas.

### Quelles polices Figma MCP peut-il utiliser ?

Dans mes essais, seulement Inter. Le plugin ne pouvait pas choisir de famille de police, donc les styles qui demandaient d'autres polices ont été montrés via des images.

### Comment empêcher un agent IA de déplacer ma mise en page Figma ?

Donne-lui une seule nouvelle section où travailler et liste les nœuds qu'il ne doit jamais déplacer. Dis-lui d'augmenter la hauteur d'une section plutôt que de la repositionner.

## Et ensuite ?

Pour le côté icônes du même fichier Figma, lis [générer des options d'icône d'appli avec Codex CLI et les relire dans Figma](/blogs/generate-app-icon-codex-cli-figma). Pour faire tourner Figma pour des agents sur un serveur, voir [le guide du serveur Figma MCP headless](/blogs/figma-mcp-server-linux-vps-headless), et pour les visuels de store, [créer des captures App Store dans Figma](/blogs/how-to-create-app-store-screenshots-figma). Les écrans présentés ici sont ceux des applis iPhone de [Subclip](subclip:inline-figma-mockups).
