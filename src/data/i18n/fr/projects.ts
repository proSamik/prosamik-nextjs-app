import type { ProjectTranslation } from '../types';

export const projectsFr: Record<string, ProjectTranslation> = {
    rankizz: {
        type: "App web, extension Chrome et Safari",
        description: "SEO, recherche IA, découverte sur les réseaux sociaux et analytics abordables dans un seul espace de travail",
        problem: [
            "Pendant que je construisais Subclip, j'ai testé plusieurs méthodes de marketing, et le SEO s'est démarqué parce qu'il donnait des résultats qui s'accumulent avec le temps. Le problème, c'est que les outils SEO comme Ahrefs et Semrush coûtent cher pour un débutant, et le retour sur investissement est difficile à justifier quand on démarre à peine.",
            "En plus, la recherche ne se limite plus au classement web. Il faut comprendre les citations et la visibilité dans l'IA, dans les listicles, sur Reddit, YouTube et LinkedIn, tout en surveillant Google Search Console, Bing Webmaster et Google Analytics. Ces outils et plateformes sont en général éparpillés dans des tableaux de bord séparés.",
        ],
        motivation: [
            "Je voulais combler ce manque pour les indie hackers, les fondateurs solo et les solopreneurs qui ont besoin d'une recherche utile avant d'avoir les moyens de prendre le risque d'un gros abonnement logiciel. Rankizz rassemble les données de plusieurs fournisseurs d'IA et plateformes de recherche au même endroit, pour que chacun comprenne où il est visible et où il doit progresser.",
            "Je voulais aussi que Rankizz colle à la façon dont les gens construisent aujourd'hui. Au lieu d'obliger tout le monde à vivre dans un tableau de bord de plus, le produit propose un accès REST API et MCP, pour créer ses propres workflows et brancher les données SEO et de recherche IA sur ses propres agents.",
        ],
        mistakes: [
            "Le périmètre est bien plus large que celui d'un outil classique de recherche de mots-clés. Combiner recherche web, citations IA, découverte sur les réseaux sociaux, analytics, APIs, accès MCP et une extension de navigateur veut dire que chaque partie a besoin de limites claires et d'un workflow utile, au lieu de devenir une énième collection de rapports sans lien entre eux.",
        ],
        learnings: [
            "Rankizz m'a confirmé que la visibilité moderne est éclatée. Se classer sur Google n'est qu'une partie du fait d'être découvert\u202f; être cité par les systèmes d'IA et apparaître sur les plateformes dont ils apprennent peut compter tout autant.",
            "Le produit m'a aussi fait réfléchir plus profondément à la différence entre collecter des données et les rendre exploitables. Un tableau de bord commun est utile quand il aide quelqu'un à décider quoi rechercher, publier, surveiller ou automatiser ensuite.",
        ],
        achievements: [
            "Rankizz rassemble le classement web, les citations IA, la recherche de listicles, Reddit, YouTube, LinkedIn, Search Console, Bing Webmaster et Google Analytics dans un espace de travail commun, pour ceux qui veulent une alternative plus accessible aux outils SEO d'entreprise hors de prix.",
            "L'extension Chrome gratuite permet d'enregistrer des sites concurrents ou d'inspiration pour les étudier plus tard côté SEO. Selon la préférence de chacun, ces enregistrements peuvent se synchroniser avec la base de données de Rankizz ou rester en local sur l'appareil.",
            "Rankizz est disponible en app web avec un accès REST API et MCP, ce qui permet d'utiliser la même recherche dans des workflows personnalisés et des automatisations pilotées par des agents.",
        ],
        storyLinkLabels: ["extension Chrome"],
    },
    subclip: {
        type: "App web, macOS, iOS et Windows",
        description: "Éditeur vidéo IA pour les sous-titres, le doublage, la transcription et la traduction",
        problem: [
            "J'enregistrais une vidéo par jour pour ma chaîne YouTube, et le montage est devenu la partie qui me coûtait le plus. Ajouter des sous-titres prenait du temps, et je ne trouvais aucun outil qui me permette de les générer sans limites. Je savais déjà créer des apps, donc ça m'a paru être un problème qui valait la peine d'être résolu. Subclip.app a commencé comme ma première vraie tentative d'application de bureau avec Electron.",
        ],
        motivation: [
            "Je voulais créer un produit de bureau que les gens pourraient acheter une fois et continuer à utiliser. Une app locale voulait aussi dire que les créateurs pouvaient garder leurs vidéos et leurs montages sur leur propre machine au lieu de tout envoyer sur un autre service.",
        ],
        mistakes: [
            "Subclip.app est mon projet le plus long, donc la liste des erreurs est longue. J'en ai trop attendu avant d'avoir fait assez d'études de marché. J'ai aussi commencé sans stratégie de distribution claire, ce qui m'a laissé un mauvais taux de conversion, même après avoir mis énormément de travail dans le produit.",
            "La plus grosse erreur, c'était d'attendre d'un seul projet qu'il me rapporte de quoi changer de vie. Cette attente rendait chaque période creuse encore plus dure et m'a poussé vers trop d'expériences avant que je comprenne quelle partie du produit ou du marketing avait vraiment besoin d'attention.",
        ],
        learnings: [
            "Ce projet m'a plus appris sur la distribution que tout ce que j'avais construit avant. J'ai découvert ce que le build in public représente pour moi, comment poster sur Reddit sans faire de chaque post une pub, et comment le SEO et le SEO technique fonctionnent en pratique.",
            "J'ai continué à faire pivoter le produit au lieu de m'en tenir à la première version de bureau. Chaque pivot est venu avec des leçons techniques et business. Il me reste beaucoup de choses à documenter, mais la leçon principale, c'est que construire le produit et trouver une façon reproductible de le vendre sont deux métiers différents.",
        ],
        achievements: [
            "Subclip.app est devenue ma première vraie startup et le projet sur lequel je suis resté le plus longtemps. Elle a généré plus de $1,100 de revenus au total jusqu'ici. C'est un gros chiffre pour moi, même si l'activité n'est pas encore rentable parce que j'ai beaucoup dépensé en expériences et en apprentissage.",
            "Le produit a aussi généré des revenus récurrents. Mon objectif maintenant est de le rendre autonome, puis rentable à terme. Je ne sais pas si ça prendra quelques mois ou une année de plus, mais c'est vers ça que je travaille.",
        ],
        storyLinkLabels: ["chaîne YouTube"],
    },
    'vm-mcp-test-lab': {
        type: "Guides et configuration",
        description: "Laisser un agent IA sur mon Mac piloter des machines virtuelles Windows, Linux et macOS pour tester des apps de bureau",
        problem: [
            "Je développe sur Mac, mais les apps que je publie doivent aussi marcher sur Windows et Linux. Tester à la main voulait dire démarrer une VM, refaire le même parcours en cliquant, et espérer ne pas oublier d'étape. Je voulais qu'un agent IA sur mon Mac fasse ces clics à ma place dans une machine virtuelle.",
        ],
        motivation: [
            "Les serveurs MCP peuvent donner à un agent un écran, une souris et un clavier. Si l'un d'eux tourne dans une machine virtuelle UTM et que l'agent s'y connecte par le réseau, l'agent peut lancer une app, suivre un script de test et rapporter ce qu'il a vu. J'ai commencé par Windows parce que c'était le trou dans mes propres tests, puis j'ai étudié les équivalents Linux et macOS.",
            "J'écris aussi tout ça sous forme d'une série de guides, avec les commandes exactes et les erreurs rencontrées, parce que la plupart de ce que j'ai trouvé était éparpillé dans des fils d'issues. Le guide du serveur MCP Windows est le point de départ, et chaque guide a aussi une version Markdown pour que d'autres agents puissent le lire.",
        ],
        mistakes: [
            "Je pensais que l'installation tiendrait en une commande. La version de Python par défaut a essayé de compiler des paquets depuis les sources sur Windows ARM et a échoué, puis un deuxième paquet a échoué faute d'éditeur de liens C++. Fixer Python 3.12 et éviter la compilation depuis les sources d'une dépendance a réglé le problème, mais il m'a fallu environ une heure de builds ratés pour le comprendre.",
            "J'ai aussi essayé de me connecter en SSH à la VM Windows et j'ai découvert que la fonctionnalité OpenSSH Server n'était pas installée, et que son téléchargement restait bloqué longtemps sur une barre de progression. J'aurais dû vérifier que Windows arrivait à joindre Windows Update avant d'accuser la commande.",
        ],
        learnings: [
            "Faire tourner le serveur MCP comme tâche planifiée qui démarre à la connexion, c'est ce qui transforme une démo en quelque chose sur lequel je peux compter. Avant ça, toute la configuration dépendait d'une fenêtre PowerShell restée ouverte.",
            "Un agent qui contrôle un bureau est aussi puissant que ça en a l'air. Le serveur que j'ai utilisé n'a aucune authentification, donc le réseau est la seule protection. Les guides conseillent de garder la VM sur le réseau partagé d'UTM, de prendre un snapshot avant chaque test, d'utiliser un compte jetable et de ne jamais rediriger le port.",
        ],
        achievements: [
            "La configuration Windows marche de bout en bout\u202f: une VM Windows 11 sur mon Mac lance un serveur MCP Windows à la connexion, et le Mac peut atteindre son endpoint MCP par le réseau local.",
            "Les guides Linux et macOS sont rédigés à partir de la documentation officielle, et je le précise dans chacun\u202f; je n'ai pas encore fait tourner ces configurations. Les guides couvrent le serveur MCP Windows, le serveur MCP Linux, le serveur MCP macOS, UTM et l'automatisation de tests en machine virtuelle, SSH, RDP, et VNC contre RDP.",
        ],
        storyLinkLabels: ["guide du serveur MCP Windows", "serveur MCP Linux", "serveur MCP macOS"],
    },
    'track-bad-habits': {
        type: "App iOS",
        description: "Note tes écarts, comprends ce qui les déclenche et reste responsable avec des séries et des widgets",
        problem: [
            "Consistent Tracker m'a aidé à voir le travail que je faisais régulièrement. Je voulais l'outil inverse pour les habitudes que j'essayais d'arrêter. Mon idée était de noter honnêtement les mauvaises habitudes et de m'appuyer sur la responsabilité pour rendre ces schémas plus difficiles à ignorer.",
        ],
        motivation: [
            "J'avais déjà un moyen de suivre ma régularité positive, donc construire Track Bad Habits m'a semblé être l'étape suivante. Cette fois, je ne voulais pas d'une énième app web. Je voulais créer une application iOS native en Swift et me servir du projet pour apprendre comment une app Apple fonctionne, du développement jusqu'à la publication.",
        ],
        mistakes: [
            "FreeScreenshot était ma première app macOS, et je ne voulais pas refaire les mêmes erreurs sur iOS. J'ai pris le temps d'apprendre SwiftUI et de comprendre la structure de l'app avant de demander à l'IA de m'aider à la construire.",
            "J'ai quand même rendu le backend plus compliqué que nécessaire. J'ai ajouté un paywall et utilisé Supabase avec PostgreSQL alors qu'une configuration plus simple, local-first, aurait sans doute suffi pour la première version.",
        ],
        learnings: [
            "Le plus gros apprentissage a été le processus de publication. J'ai appris comment fonctionne App Store Connect, comment préparer un build pour la review, et ce qu'il faut pour faire approuver une app iOS. Le processus compte beaucoup d'étapes, mais j'ai réussi à toutes les passer.",
        ],
        achievements: [
            "Track Bad Habits est la première app, tous types confondus, que j'ai officiellement lancée sur un store. J'avais déjà créé des apps Android, mais je n'en avais jamais publié sur le Play Store. Voir une app partie de mon propre téléphone devenir disponible pour d'autres personnes via l'App Store, ça a été une vraie réussite.",
        ],
    },
    mapyourideas: {
        type: "App web",
        description: "App de brainstorming et de mind mapping propulsée par l'IA",
        problem: [
            "Après avoir construit plusieurs outils liés entre eux, je voulais un seul endroit pour cartographier ce que je voulais faire, ce que je ne voulais pas faire, et comment les idées se reliaient entre elles. Je ne trouvais pas de workflow qui suive la façon dont mon esprit passe d'une idée à l'autre.",
        ],
        motivation: [
            "Je voulais construire quelque chose comme Miro, mais avec l'IA qui fait une plus grande partie du travail. L'IA aiderait à créer le graphe, à structurer le flux et à transformer une idée brute en quelque chose d'organisé. mapyourideas.com a été mon premier produit avec l'IA intégrée directement au cœur de l'expérience.",
        ],
        mistakes: [
            "Comme c'était mon premier produit IA, j'ai fait plusieurs erreurs de débutant. J'ai tout construit autour des WebSockets alors que je n'en avais pas besoin, puis j'ai découvert que l'approche ne collait pas avec un déploiement serverless sur Vercel. Je ne savais pas non plus que les fournisseurs d'IA géraient déjà le streaming, donc j'ai rendu le flux de réponse bien plus compliqué que nécessaire.",
            "J'ai construit quelque chose de proche de mon propre SDK IA avant de comprendre les options existantes. Je découvrais aussi React Flow, ce qui m'a mené à quelques contournements bancals. Quand j'ai mis le produit en vente, j'apprenais en même temps le processus de paiement et de mise en vente, y compris comment utiliser Creem comme fournisseur de paiement.",
        ],
        learnings: [
            "L'exécution technique était difficile, mais la leçon la plus importante est venue de la distribution. J'ai été plus courageux au lancement de ce produit. J'en ai parlé sur Threads, que je n'avais jamais vu comme un canal de vente, et ce post m'a amené un client.",
            "Le positionnement a fait plus de travail qu'un pitch générique de mind map. Au lieu de dire que j'avais construit un énième outil de diagrammes, je l'ai décrit comme un mélange de Google Docs, ChatGPT et Miro. Une carte pouvait devenir un document, et l'IA pouvait aider à façonner les deux. Cette explication a parlé à au moins une personne, et je pense que ça aurait pu devenir une vraie activité si j'avais continué.",
        ],
        achievements: [
            "mapyourideas.com m'a apporté ma première vente de logiciel. Le client est resté quatre mois. J'ai gagné environ $36 au total et touché à peu près $28 après les frais. Un seul utilisateur payant n'en fait pas une activité rentable, mais ça a prouvé que quelqu'un était prêt à payer pour une idée que j'avais construite.",
            "Même après avoir coupé le backend et le frontend, des gens visitaient encore le site et m'envoyaient des e-mails. Je ne comprenais pas le potentiel du SEO à l'époque, donc je n'ai jamais misé dessus. Avec le recul, le positionnement et l'intérêt qui a continué montrent que l'idée avait plus de potentiel que je ne le pensais.",
        ],
    },
    freescreenshot: {
        type: "App macOS",
        description: "Ajoute de jolis fonds colorés à tes captures d'écran sur Mac",
        problem: [
            "Pendant que je construisais Consistent Tracker, je voulais partager des captures d'écran du produit. J'ai remarqué que beaucoup de gens utilisaient des outils à part pour ajouter des fonds colorés et rendre leurs captures plus faciles à partager. J'ai décidé de construire cet outil pour moi au lieu d'ajouter un service de plus à mon workflow.",
        ],
        motivation: [
            "FreeScreenshot était surtout un projet d'apprentissage. Je voulais savoir si je pouvais créer une application macOS avec l'aide de l'IA. C'était ma première app macOS, et j'ai échoué de plein de façons en la mettant au point.",
        ],
        mistakes: [
            "J'avais de l'expérience en Android et en développement web, mais presque aucune en développement natif macOS. Je me suis lancé dans le projet sans comprendre Swift, la signature d'app, le packaging ou la façon dont une app Mac doit être structurée. Même les petites décisions sont devenues plus difficiles que nécessaire.",
        ],
        learnings: [
            "Le produit en lui-même était simple, donc j'ai passé plus de temps à apprendre la distribution. Je l'ai posté sur Reddit avec un titre direct qui le présentait comme une alternative à un outil de capture d'écran existant. Les gens connaissaient déjà l'ancien produit, donc ils ont tout de suite compris ce que faisait le mien et ont voulu essayer l'alternative open source.",
            "Ce lancement m'a appris que la distribution peut compter plus que la complexité technique. Un tout petit MVP peut quand même attirer l'attention si les gens comprennent vite le problème et le positionnement.",
        ],
        achievements: [
            "J'ai construit une application macOS qui fonctionne et j'ai appris la notarisation, la signature de code et les différences entre les builds pour Mac Intel et Apple Silicon.",
            "Le post Reddit a reçu plus de 20,000 visites, et la vidéo YouTube environ 200 à 300 vues. J'ai aussi vu des conversions. Si j'avais rendu l'app payante, certaines personnes l'auraient peut-être achetée, mais mon objectif à l'époque était de sortir l'idée, de tester la réaction et d'apprendre. Cette partie a mieux marché que prévu.",
        ],
        storyLinkLabels: ["posté sur Reddit"],
    },
    githubme: {
        type: "App web",
        description: "Transforme n'importe quel README GitHub en article agréable à lire",
        problem: [
            "J'avais presque fini prosamik.com quand je me suis demandé comment j'allais publier mes articles de blog. J'avais travaillé dans une entreprise WordPress, donc je savais ce que faisait un CMS, mais j'ignorais que des outils comme Payload CMS marchaient déjà bien avec Next.js. Construire mon propre CMS m'a paru être la solution évidente à l'époque.",
            "Je ne voulais pas construire et maintenir un backend complet juste pour stocker des articles. Je voulais aussi un contrôle de version pour chaque article. GitHub gérait déjà le stockage et l'historique des versions grâce aux fichiers README et Markdown, donc j'ai utilisé GitHub comme CMS et affiché ces fichiers dans l'interface de prosamik.com.",
        ],
        motivation: [
            "Une fois que l'idée a marché pour mon portfolio, j'ai voulu la rendre utile à toute personne ayant un README GitHub public mais pas de site perso. La règle était simple\u202f: remplacer github.com par githubme.com dans l'URL d'un dépôt ou d'un fichier Markdown, et le même contenu s'ouvrait dans une page de lecture plus propre.",
        ],
        mistakes: [
            "Ma première erreur a été de ne pas étudier les options de CMS qui existaient déjà pour Next.js. Payload CMS et d'autres outils maintenus résolvaient déjà le problème de publication. Je me suis lancé directement dans le développement parce que l'idée m'emballait.",
            "J'ai aussi supposé que beaucoup de gens voulaient embellir leurs pages README sans valider cette demande. C'était une décision produit impulsive, et j'ai construit la solution avant de vérifier si assez d'utilisateurs se souciaient du problème.",
        ],
        learnings: [
            "githubme.com m'a appris à construire une landing page bien plus réussie que mes travaux précédents. Côté technique, j'ai appris comment fonctionnaient le contenu et les APIs de GitHub, comment connecter directement le frontend et le backend, et comment faire passer les requêtes par un proxy quand le navigateur ne pouvait pas appeler une source comme prévu.",
            "Le projet cachait plus de logique de parsing et de rendu que ne le laissait penser la simple astuce d'URL. Je suis devenu meilleur pour construire, mais j'étais encore plus concentré sur l'implémentation que sur la distribution ou sur la compréhension de ce que voulaient les utilisateurs.",
        ],
        achievements: [
            "Le produit final pouvait afficher un README sur mon propre domaine en identifiant le dépôt et le fichier Markdown à partir de l'URL. Il gérait aussi les vidéos YouTube intégrées, que les pages README de GitHub n'affichent pas directement.",
            "Un développeur pouvait utiliser githubme.com comme landing page publique d'un projet sans construire de site à part. C'était la partie la plus utile de l'expérience, même si je n'en ai pas fait une activité plus grande.",
        ],
    },
    'consistency-tracker': {
        type: "App web",
        description: "Suis ta régularité sur GitHub, Twitter, Instagram et YouTube",
        problem: [
            "Quand je travaille régulièrement sans voir de résultats immédiats, c'est facile d'avoir l'impression que l'effort ne mène nulle part. GitHub me donnait déjà un graphique de contributions pour le code, mais je n'avais rien de similaire pour publier des vidéos YouTube ou rester régulier sur Twitter et d'autres plateformes.",
            "Je voulais une vue publique de cet effort. Si je voyais les jours s'additionner, je pensais qu'il serait plus facile de rester motivé, même avant l'arrivée des résultats.",
        ],
        motivation: [
            "Je ne trouvais pas exactement le tracker que je voulais, alors j'ai construit Consistent Tracker. J'étais convaincu que la même idée pouvait aider les indie hackers et les créateurs vidéo qui voulaient une trace visible du travail qu'ils faisaient chaque jour.",
        ],
        mistakes: [
            "J'ai construit l'outil surtout pour moi et je me suis arrêté avant de le rendre prêt pour la production pour d'autres utilisateurs. J'ai publié une landing page, et Google a commencé à la classer pour des recherches comme consistency tracker, mais il n'y avait pas de produit complet derrière cette demande.",
            "Comme je n'ai jamais fini l'expérience de production, je n'ai pas pu savoir si le trafic de recherche se serait transformé en utilisateurs ou en ventes.",
        ],
        learnings: [
            "Suivre l'activité publique sur plusieurs plateformes a été plus dur que prévu. Certaines plateformes n'exposaient pas assez de données sans authentification du compte. Je ne connaissais pas encore les outils de scraping utilisables pour les comptes publics, et les données des comptes privés demandaient une vraie connexion et un tableau de bord utilisateur.",
            "YouTube m'a appris une leçon particulièrement utile sur les dates et les fuseaux horaires. Je vivais en IST, le serveur tournait aux États-Unis, et certaines parties du tracker calculaient l'activité en UTC. Un post publié vers minuit pouvait apparaître sur le mauvais jour si je ne stockais et n'affichais pas les dates dans l'heure locale de l'utilisateur.",
        ],
        achievements: [
            "J'ai utilisé Consistent Tracker pour enregistrer 180 jours de publication de vidéos YouTube. Certaines plateformes avaient déjà leur propre vue façon contributions, mais j'ai construit le tracker YouTube moi-même, je le vérifiais chaque jour et j'ai tenu la série.",
            "Voir le résultat final a rendu l'effort concret. Le projet a fait ce dont j'avais besoin au départ, même si je n'ai pas fini d'en faire un produit pour tout le monde.",
        ],
    },
    'tweet-copier': {
        type: "Extension Chrome",
        description: "Enregistre des tweets et des threads en un clic au format texte, pour les analyser ou t'en inspirer",
        problem: [
            "Je gardais souvent de l'inspiration trouvée sur Twitter, mais sélectionner et copier un tweet entier à la souris était pénible. Les threads étaient populaires à l'époque, et copier un thread complet rendait le processus encore plus fastidieux.",
        ],
        motivation: [
            "Je n'avais jamais créé d'extension Chrome. Les outils d'IA étaient devenus assez bons pour aider, et j'utilisais déjà Cursor, donc j'ai décidé de faire une petite extension qui ajoutait un bouton de copie directement sur Twitter. Elle copiait un tweet ou rassemblait un thread complet dans un format texte réutilisable.",
        ],
        mistakes: [
            "J'ai construit l'extension en HTML, CSS et JavaScript purs. Ça a marché, mais j'aurais aimé utiliser un framework comme Plasmo. Le projet m'aurait appris une façon plus maintenable de faire des extensions, au lieu de seulement les briques de plus bas niveau.",
        ],
        learnings: [
            "J'ai appris comment les extensions Chrome sont structurées, comment elles interagissent avec un site existant, et comment déboguer du code qui tourne dans l'interface d'un autre produit. À la fin, je savais que je pouvais créer une extension de navigateur utile avec l'aide de l'IA.",
        ],
        achievements: [
            "J'ai terminé et publié le code sur GitHub. Je n'ai pas publié Tweet Copier sur le Chrome Web Store parce qu'il fallait payer des frais de développeur. Avec le recul, payer ces frais aurait sans doute valu le coup, surtout parce que je prévois de créer d'autres extensions.",
            "Le projet m'a aussi donné un dépôt de plus à maintenir correctement et une base qui marche, réutilisable pour de futures idées d'extensions de navigateur.",
        ],
    },
    onlinedb: {
        type: "App web",
        description: "Connecte des bases de données en localhost ou serverless pour voir et modifier les données facilement",
        problem: [
            "Pendant que je construisais githubme.com, j'avais du mal à inspecter les enregistrements de ma base PostgreSQL locale. Je voulais coller l'URL d'une base de données dans une interface publique et voir ses tables, que la base soit locale ou hébergée chez un fournisseur comme Supabase ou Neon.",
        ],
        motivation: [
            "La motivation honnête, c'est que je voulais gagner de l'argent avec ce projet. Je voulais aussi un moyen plus simple d'inspecter mes données PostgreSQL locales sans écrire une requête sur mesure à chaque fois. Je ne connaissais pas encore Drizzle Studio, donc un visualiseur de base de données dans le navigateur me semblait être un produit utile.",
            "Je n'avais aucune idée non plus de comment marchaient les paiements ou la plupart des aspects business. J'ai décidé de construire l'outil d'abord et de voir ensuite si quelqu'un paierait pour.",
        ],
        mistakes: [
            "La première erreur était familière\u202f: je n'avais pas assez étudié les options existantes. Drizzle Studio permettait déjà d'inspecter facilement une base de données locale.",
            "J'avais aussi mal compris ce qu'une app web déployée pouvait atteindre. Un serveur qui tourne sur Vercel ou ailleurs ne peut pas se connecter directement à une base de données sur le localhost d'un utilisateur. L'exposer demandait un tunnel comme ngrok, et un tunnel HTTPS ne suffisait pas pour PostgreSQL. Il me fallait une redirection TCP, limitée sur l'offre gratuite de ngrok. Demander à quelqu'un de payer ngrok puis de me payer juste pour voir une base locale rendait le produit difficile à justifier.",
        ],
        learnings: [
            "L'échec m'a appris la différence entre les connexions HTTP, HTTPS et TCP, et ce que veut dire exposer un port local sur le web. J'ai aussi compris comment le même problème change quand la base de données est sur un VPS plutôt que sur une machine locale.",
            "J'en ai appris plus sur les bases de données, sur la façon de construire une interface de tableau utilisable, et sur la façon dont des commandes peuvent tourner derrière l'interface. C'est aussi le projet qui m'a fait découvrir Drizzle.",
        ],
        achievements: [
            "J'ai mené un projet techniquement compliqué du début à la fin. J'ai réussi à exposer ma base de données locale via une connexion TCP et à l'inspecter depuis une interface web.",
            "Ce n'est pas devenu une activité viable, mais faire marcher cette connexion restait une réussite. L'expérience terminée m'a appris bien plus que ce que laissait penser l'idée de départ.",
        ],
    },
    prosamik: {
        type: "App web",
        description: "Site perso et portfolio de produits",
        problem: [
            "Je venais du développement Android et j'avais de bonnes bases en code, mais je ne connaissais pas le développement web. Next.js était populaire, donc l'apprendre semblait un moyen pratique de comprendre comment fonctionnent les applications web modernes.",
            "Le problème classique du débutant, c'était de décider quoi construire. Je ne voulais pas suivre un tutoriel et copier le projet de quelqu'un d'autre, donc j'ai choisi quelque chose dont j'avais vraiment besoin\u202f: ce site portfolio.",
        ],
        motivation: [
            "Tout développeur a besoin d'un portfolio. Quand j'ai commencé mon parcours d'indie hacker, je voulais aussi garder une trace du travail derrière. Si le parcours ne marchait pas en tant qu'activité, j'aurais quand même un endroit qui montre ce que j'ai construit et à quel point j'ai travaillé dur.",
            "Je voulais qu'un futur employeur, collaborateur ou client puisse regarder prosamik.com et comprendre que je vais au bout de ce que je dis. À ce moment-là, construire le portfolio comme une application Next.js me semblait être la bonne première étape.",
        ],
        mistakes: [
            "Ma première erreur a été de choisir la complexité parce que je voulais que le projet soit un défi technique. J'avais beaucoup entendu parler de la concurrence en Go, donc j'ai décidé de construire une architecture en microservices avec un frontend Next.js et un backend Go. Un portfolio n'avait pas besoin de cette architecture.",
            "Je ne savais pas encore connecter correctement un frontend et un backend. J'ai appris en posant des questions à ChatGPT, en mettant les réponses dans le code, en lisant les erreurs et en réessayant. Je n'utilisais pas Codex ni Claude à l'époque. ChatGPT était moins capable que les outils d'aujourd'hui, mais ce processus plus lent m'a obligé à voir beaucoup des bugs et des décisions qu'un développeur gère normalement.",
        ],
        learnings: [
            "Construire prosamik.com m'a appris comment un frontend et un backend communiquent. J'ai appris à déployer le frontend sur Vercel et le backend sur Railway, y compris à dockeriser le backend et à comprendre ce que faisait le conteneur.",
            "J'ai aussi mis en place OAuth et l'envoi d'e-mails en SMTP pour la première fois. Aucune de ces briques n'avait rien d'extraordinaire, mais les faire de zéro en discutant avec ChatGPT m'a donné une vision concrète de la façon dont une application web complète s'assemble.",
        ],
        achievements: [
            "La principale réussite a été d'apprendre à coder avec l'IA sans abandonner la réflexion technique. Mon expérience de code précédente m'a aidé à comprendre ce qui se passait derrière le code généré, ce qui rendait mes prompts plus précis.",
            "Plus je construisais l'application, plus mes connaissances progressaient, et mes questions aussi. prosamik.com est devenu à la fois un portfolio et le projet qui m'a montré à quel point le développement assisté par l'IA marche mieux quand la personne qui écrit les prompts comprend encore le système.",
        ],
    },
};
