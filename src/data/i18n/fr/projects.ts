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
    "mirror-howl": {
        type: "App Mac, iPhone, iPad et Android",
        description: "Partage et contrôle l'écran d'un iPhone, d'un iPad ou d'un Android depuis ton Mac, à la main ou via des agents IA (MCP), comme la Recopie de l'iPhone, caméra comprise",
        problem: [
            "La plupart des outils de recopie d'écran font passer chaque image par le routeur Wi-Fi, donc chaque image traverse les airs deux fois et attend dans la file du routeur derrière le reste du trafic. Quand j'ai mesuré ce chemin sur mes propres appareils, le délai typique était environ 1,5 fois plus élevé qu'avec une liaison directe, et les 5% d'images les plus lentes arrivaient environ 4 fois plus tard. Ça se voit sous forme de saccades pendant le défilement.",
            "Voir l'écran, ce n'était que la moitié du travail. Je voulais aussi cliquer pour toucher, glisser pour balayer et taper sur le clavier du Mac, et sur iPhone et iPad, ça veut dire passer par des services développeur privés et non documentés d'iOS 27 qu'Apple peut changer à tout moment.",
        ],
        motivation: [
            "Je voulais une seule app Mac pour iPhone, iPad et Android : une fenêtre par appareil, à la forme de l'appareil, dans laquelle je peux cliquer et taper, avec un serveur MCP intégré à la même app pour que des agents IA puissent prendre des captures d'écran, lire le texte à l'écran, toucher, balayer, taper et ouvrir des apps sur un vrai appareil. VM MCP Test Lab donne à un agent un écran, une souris et un clavier dans des machines virtuelles ; Mirror Howl lui donne de vrais téléphones et de vraies tablettes.",
            "Je voulais aussi que ça reste local et ouvert. Il n'y a ni service cloud, ni compte, ni analytics, et le serveur MCP n'écoute que sur le Mac lui-même. Le code est open source sous AGPL-3.0 dans le dépôt GitHub, la dernière version contient toujours des fichiers prêts à l'emploi, et l'app iPhone et iPad est en bêta publique sur TestFlight.",
        ],
        mistakes: [
            "Mirror Howl disait aux gens d'activer Réseau local alors que l'app Mac était simplement fermée. Ça les envoyait vers le mauvais réglage. Maintenant, l'app n'accuse Réseau local que quand le système signale la vraie erreur de politique ; sinon, elle dit que le Mac est introuvable et propose d'ouvrir Mirror Howl sur le Mac, de le réveiller ou de rejoindre le même Wi-Fi.",
            "Pour la version 0.4.0, j'ai dû passer toutes les apps sur de nouveaux bundle IDs com.prosamik, et un nouvel ID s'installe comme une nouvelle app. L'app Mac copie maintenant les appareils jumelés, le jeton MCP et les réglages de l'ancienne app au premier lancement. Les outils de sideloading re-signent l'app iPhone et iPad avec un autre App Group, donc l'app trouve maintenant son App Group à l'exécution et le partage d'écran continue de marcher dans les copies installées en sideloading.",
            "Sur Android, le paramètre restreint pour les apps installées en sideloading bloque sans rien dire le service d'accessibilité d'un APK installé en dehors du Play Store, et c'est par le service d'accessibilité que le Mac contrôle le téléphone. Rien n'échouait de façon visible ; le contrôle ne marchait tout simplement pas. Le message de l'app Mac pour le contrôle Android couvre maintenant ce cas.",
            "Le toucher rapide utilise des interfaces privées d'Apple, et une app Mac qui s'en sert ne peut aller ni sur le Mac App Store ni même sur TestFlight pour Mac. L'app Mac est donc distribuée en DMG signé avec un Developer ID et notarié par Apple, tandis que l'app iPhone et iPad passe par TestFlight.",
            "macOS 14 et versions ultérieures peuvent ignorer NSApp.activate, donc un appareil en attente de Allow pouvait laisser la fenêtre de jumelage cachée derrière d'autres apps. La fenêtre de jumelage flotte maintenant au-dessus des autres fenêtres pendant qu'un appareil attend.",
        ],
        learnings: [
            "Mesurer valait mieux que deviner. Les mesures glass-to-glass ont montré que la liaison Wi-Fi directe en pair à pair (AWDL, la liaison qu'utilise AirDrop) valait le travail en plus, et elles ont montré exactement ce que coûte à Android, qui n'a pas d'AWDL, le passage par le routeur.",
            "Une mauvaise piste dans un message d'erreur coûte plus cher aux gens qu'un message neutre. Je n'affiche maintenant une solution précise que quand le système a dit à l'app ce qui n'allait pas.",
            "Distribuer en dehors de l'App Store a ses propres règles : la notarisation pour le Mac, la review bêta pour TestFlight, des copies re-signées avec d'autres IDs pour le sideloading, et les limites d'Android sur les apps installées en sideloading. Chacune a demandé un changement dans l'app, pas juste une ligne dans le README.",
        ],
        achievements: [
            "L'iPhone et l'iPad streament par la liaison directe avec un délai glass-to-glass d'environ 18 ms en typique et 24 ms pour les 5% d'images les plus lentes sur un iPad Pro 11-inch (M4), et d'environ 21 ms et 29 ms sur un iPhone 16, mesurés sur 40 secondes de balayage sans arrêt. En passant par le routeur, les mêmes appareils ont mesuré 24 ms et 98 ms, et 34 ms et 110 ms.",
            "Android n'a pas d'AWDL, donc un téléphone ou une tablette Android streame toujours par le routeur Wi-Fi. Un realme narzo N53 sous Android 15 a mesuré environ 16 ms en typique et environ 60 ms pour les 5% les plus lents en UDP (fenêtres de 5 secondes : 11 à 18 ms et 51 à 98 ms).",
            "Avec le toucher rapide, un toucher depuis le Mac arrive sur un iPhone ou un iPad en 30 à 32 ms, et le toucher rapide est prêt environ 1 seconde après le lancement de l'app Mac. Sur Android, les outils d'agent ont pris 56 ms pour Home et 121 ms pour App Switcher.",
            "La reconnexion se fait toute seule. Après un arrêt forcé de l'app Mac, un iPhone ou un iPad se reconnecte en 9 à 10 secondes environ et la diffusion d'écran continue ; Android reprend le partage environ 5 secondes après le redémarrage de l'app Mac.",
            "Le projet compte 210 tests Swift. La dernière version contient toujours un DMG Mac notarié, un APK Android et une app iPhone et iPad à installer en sideloading.",
        ],
        storyLinkLabels: [
            "dépôt GitHub",
            "TestFlight",
            "dernière version",
        ],
        product: {
            tagline: "Partage et contrôle l'écran de ton téléphone ou de ta tablette depuis le Mac, à la main ou via des agents IA. Comme la Recopie de l'iPhone, aussi pour iPad et Android, et la caméra continue de fonctionner.",
            buttonLabels: [
                "Télécharger pour Mac",
                "TestFlight",
                "Android APK",
                "GitHub",
            ],
            iconAlt: "Icône de l'app Mirror Howl : un loup argenté qui hurle sur un fond sombre",
            screenshots: [
                {
                    alt: "L'iPad recopié sur le Mac avec Calculette ouverte et la barre d'outils affichée : Home, App Switcher, Spotlight, Rotate, Screenshot, Screen ou Camera, et plus",
                    caption: "iPad recopié, barre d'outils affichée",
                },
                {
                    alt: "L'iPhone recopié sur le Mac dans une fenêtre à la forme de l'iPhone, avec la Dynamic Island et une fine bordure noire",
                    caption: "iPhone recopié",
                },
                {
                    alt: "La liste des appareils sur le Mac : un iPhone, un iPad et deux téléphones Android jumelés avec leur état, Webcam, Start ou Stop Sharing, et Open",
                    caption: "Mac : la liste des appareils",
                },
                {
                    alt: "Pair New Device sur le Mac avec des données de démo : les étapes, un QR code et un code à 6 chiffres",
                    caption: "Mac : Pair New Device",
                },
                {
                    alt: "L'app Mirror Howl sur iPhone : le Mac jumelé, Start Sharing, la caméra et les fichiers",
                    caption: "App iPhone",
                },
                {
                    alt: "L'app Android, jumelée à un Mac : Start Sharing et les étapes pour activer le contrôle depuis le Mac",
                    caption: "App Android",
                },
            ],
            features: [
                {
                    title: "Recopie en direct",
                    text: "Chaque appareil a sa propre fenêtre, à la forme de l'appareil, en taille réelle. La fenêtre pivote quand l'appareil pivote.",
                },
                {
                    title: "Contrôle depuis le Mac",
                    text: "Clique pour toucher, glisse pour balayer, maintiens pour un appui long, et tape sur le clavier du Mac. Avec le toucher rapide, un toucher arrive en environ 30 ms.",
                },
                {
                    title: "Agents IA",
                    text: "Un serveur MCP intégré permet aux agents de prendre des captures d'écran, de lire le texte à l'écran, de toucher, de balayer, de taper, d'ouvrir des apps et d'envoyer des fichiers. Connecte Claude Code, Codex, Claude Desktop, Cursor ou VS Code en un clic.",
                },
                {
                    title: "Caméra et webcam",
                    text: "La caméra continue de fonctionner pendant la recopie, contrairement à la Recopie de l'iPhone, et tu la contrôles depuis le Mac. Avant, grand-angle, ultra grand-angle et téléobjectif, avec réglages manuels. Choisis Mirror Howl Camera dans FaceTime, Zoom, OBS ou un navigateur, en 720p ou 1080p.",
                },
                {
                    title: "Fichiers et presse-papiers",
                    text: "Dépose des fichiers sur la fenêtre d'un appareil pour les envoyer, renvoie des fichiers et des photos vers le Mac, et partage le presse-papiers dans les deux sens. Les captures d'écran arrivent dans le dossier de captures de ton Mac.",
                },
                {
                    title: "Jumelage facile",
                    text: "Scanne le QR code affiché par le Mac, ou vérifie que les deux écrans affichent le même numéro, comme avec le Bluetooth. Un code à 6 chiffres sert de solution de secours.",
                },
                {
                    title: "Android",
                    text: "Android 10 ou ultérieur : recopie, contrôle via le service d'accessibilité de l'app, caméra et fichiers. Même app Mac, même protocole. Ni mode développeur, ni débogage USB, ni adb.",
                },
                {
                    title: "Local uniquement",
                    text: "Aucun service cloud, aucun compte et aucun analytics. Seuls les appareils que tu jumelles sont acceptés.",
                },
            ],
            diagram: {
                alt: "Schéma d'architecture. L'iPhone ou l'iPad fait tourner l'app Mirror Howl, une extension de diffusion, une extension de partage et les services CoreDevice d'iOS 27. Le téléphone ou la tablette Android fait tourner Mirror Howl pour Android avec son service d'accessibilité, via le routeur Wi-Fi. Le Mac fait tourner le serveur de connexion, le récepteur vidéo UDP, le décodage matériel, une fenêtre par appareil, le routeur d'entrées, le toucher rapide, la lecture d'écran, le serveur MCP et l'extension caméra. FaceTime, Zoom, OBS et les navigateurs utilisent la caméra ; les agents IA utilisent le serveur MCP.",
                caption: "Les éléments sur l'iPhone ou l'iPad, sur Android, sur le Mac, et les autres apps Mac qui s'en servent.",
            },
            install: [
                "Mac : télécharge le DMG, ouvre-le et fais glisser Mirror Howl dans Applications.",
                "iPhone ou iPad : installe TestFlight depuis l'App Store, ouvre le lien TestFlight sur l'appareil, touche Accepter, puis Installer.",
                "Android : ouvre l'APK sur le téléphone et autorise son installation, puis active Mirror Howl une fois dans Paramètres, Accessibilité pour le contrôler depuis le Mac.",
                "Jumelage : scanne le QR code affiché par le Mac, ou vérifie que les deux écrans affichent le même numéro, puis lance le partage.",
            ],
            requirements: [
                "Un Mac sous macOS 26 ou ultérieur.",
                "Un iPhone ou un iPad sous iOS ou iPadOS 26 ou ultérieur. La recopie, la caméra, la webcam et les fichiers fonctionnent sans le mode développeur ; le contrôle depuis le Mac et les outils d'agent demandent iOS ou iPadOS 27 avec le mode développeur.",
                "Des téléphones et tablettes Android sous Android 10 ou ultérieur.",
                "Le Wi-Fi activé sur les deux, sur le même réseau.",
            ],
            guideLabels: [
                "Guide d'installation",
                "Le faire tourner toi-même",
                "Configuration Android",
                "Outils MCP pour agents",
                "Site du projet",
            ],
        },
    },
    "panda-stream": {
        type: "App iPad et Mac",
        description: "Transforme un iPad Pro en studio de live streaming pendant que le Mac envoie seulement son écran",
        problem: [
            "OBS est lourd sur un MacBook Air. Quand des agents de code travaillent, font des rendus et compilent sur la même machine, avec peu de cœurs CPU et peu de RAM, il ne reste pas grand-chose pour le stream, et un stream OBS plante ou rame.",
            "Les apps de streaming de bureau capturent, composent, encodent et envoient tout sur le même Mac, donc le stream entre en concurrence avec le travail même que j'essaie de montrer.",
        ],
        motivation: [
            "Panda Stream déplace le mixage et l'encodage sur l'iPad, donc le Mac envoie seulement son écran. L'iPad devient le centre de commande : il décode le flux du Mac, ajoute une webcam et un micro USB, construit les scènes dans un compositeur Metal et passe en direct sur Twitch, YouTube ou n'importe quel serveur RTMPS.",
            "Je voulais aussi que le Mac reste à l'écart des secrets. La clé de stream est stockée dans le trousseau de l'iPad, le Mac n'envoie rien tant qu'un iPad n'est pas jumelé avec le même code à 6 chiffres sur les deux écrans, et tout ce qui passe entre eux est chiffré de bout en bout avec de nouvelles clés à chaque session.",
        ],
        mistakes: [
            "J'ai changé les bundle IDs plus d'une fois avant de m'arrêter sur com.prosamik.pandastream pour l'iPad et com.prosamik.pandastream.sender pour le Mac dans la 1.2.0. Chaque changement s'installe comme une nouvelle app, donc toute personne qui met à jour doit de nouveau autoriser Enregistrement de l'écran, refaire le jumelage et saisir la clé de stream.",
            "L'émetteur Mac plantait quand la caméra était la caméra virtuelle d'OBS, parce qu'il limitait la fréquence d'images sur un format qui ne le permet pas. Il ne limite maintenant la fréquence d'images que quand le format l'autorise.",
            "Une reconnexion rapide de l'iPad pouvait perdre l'écran du Mac, parce que le démarrage et l'arrêt de la capture se chevauchaient. Ils s'exécutent maintenant l'un après l'autre.",
            "Le premier build iPad n'était pas une app iPad native en plein écran, et les moniteurs scintillaient. Le compiler comme une app iPad native et faire le rendu dans un nouveau drawable Metal à chaque image a réglé les deux problèmes.",
        ],
        learnings: [
            "Répartir le travail, c'est le vrai gain. L'émetteur Mac a utilisé 10 à 28% d'un cœur CPU et environ 157 MB pendant le stream. Mon estimation pour tout faire sur le même M2 est d'environ 35 à 60% d'un cœur et environ 300 MB. C'est une estimation, pas une mesure, mais ça divise à peu près par deux la charge de streaming du Mac.",
            "Les moteurs multimédias d'Apple changent la donne. L'encodage et le décodage vidéo tournent dessus sur les deux appareils, donc ils apparaissent à peine dans l'usage CPU, et les deux apps laissent plus de 95% du CPU de leur appareil libre.",
            "Garder le protocole réseau dans un seul paquet Swift partagé, StudioKit, empêche les apps Mac et iPad de diverger. Son test de loopback fait tourner l'encodage matériel, l'UDP chiffré et le décodage dans un seul processus et vérifie que la latence médiane reste sous 80 ms.",
        ],
        achievements: [
            "J'ai fait un stream de test YouTube non répertorié de 4,5 minutes avec le zoom au clic, la pulsation au clic, le curseur redessiné, le zoom de suivi, la loupe et des changements de scène, et il s'est terminé avec 0 image perdue.",
            "Dans les streams de test mesurés, le Mac envoyait son écran entre 31 et 50 fps, l'aller-retour du Mac à l'iPad était de 9 à 33 ms, et l'iPad composait à 30 fps et publiait 5,5 à 6,5 Mbps en RTMPS.",
            "Tout le compositeur Metal tient dans un seul shader de 80 lignes. L'app iPad a 66 tests, et le paquet partagé StudioKit en a 82 de plus pour le protocole, la crypto, le transport, les codecs et le loopback.",
            "Les deux apps sont gratuites et open source sous AGPL-3.0 dans le dépôt GitHub. La dernière version contient toujours un DMG Mac notarié et une app iPad à installer en sideloading, et l'app iPad est en bêta publique sur TestFlight.",
        ],
        storyLinkLabels: [
            "dépôt GitHub",
            "TestFlight",
            "dernière version",
        ],
        product: {
            tagline: "Deux apps. Le Mac capture et envoie. L'iPad est le centre de commande où toutes les entrées sont mixées et d'où part le stream.",
            buttonLabels: [
                "Télécharger pour Mac",
                "TestFlight",
                "GitHub",
            ],
            iconAlt: "Icône de l'app Panda Stream : un panda qui dépasse d'un iPad, un micro à la main",
            screenshots: [
                {
                    alt: "Panda Stream sur iPad : l'écran et la caméra du Mac à gauche, la Stream Preview avec la bulle caméra à droite, les boutons de scène en dessous",
                    caption: "Le studio sur iPad : les entrées à gauche, la Stream Preview à droite",
                },
                {
                    alt: "La scène Side by Side : l'écran du Mac et la caméra côte à côte dans la Stream Preview",
                    caption: "Scènes : Screen, Screen + Cam, Camera, Side by Side, Be Right Back",
                },
                {
                    alt: "En direct : le minuteur, le débit et les images perdues à côté du bouton End, et une Stream Preview en rouge",
                    caption: "En direct, avec le minuteur, le débit et les images perdues",
                },
                {
                    alt: "Panda Stream Sender sur le Mac en mode clair : stream en cours vers l'iPad, Enregistrement de l'écran autorisé, un iPad de confiance",
                    caption: "Panda Stream Sender tourne sur le Mac",
                },
                {
                    alt: "Le Mac demande si l'iPad peut voir l'écran et affiche un code de jumelage à six chiffres à comparer avec celui de l'iPad",
                    caption: "Jumelle une seule fois : autorise l'iPad si les deux affichent le même code",
                },
                {
                    alt: "Les réglages sur l'iPad : la clé de stream gardée dans le trousseau, le serveur de destination et le Mac connecté",
                    caption: "Réglages : destination du stream et options du Mac",
                },
            ],
            features: [
                {
                    title: "Écran du Mac vers l'iPad",
                    text: "Panda Stream Sender capture un écran, une seule fenêtre, ou un écran avec certaines apps masquées, plus l'audio système du Mac.",
                },
                {
                    title: "Caméras et micros",
                    text: "Utilise la caméra et le micro du Mac, y compris une webcam USB ou un iPhone avec Continuity Camera. L'iPad accepte aussi une webcam USB comme une DJI Osmo Pocket.",
                },
                {
                    title: "Scènes",
                    text: "Screen, Screen + Cam, Camera, Side by Side et Be Right Back, avec des fondus enchaînés. Touche un bouton de scène pour basculer.",
                },
                {
                    title: "Zoom auto et curseur",
                    text: "Zoom au clic, zoom de suivi et une loupe. Le curseur est redessiné sur l'iPad, avec une pulsation à chaque clic.",
                },
                {
                    title: "Mixeur audio",
                    text: "Mixe le micro de l'iPad, le micro du Mac et l'audio du Mac, avec un décalage de synchro labiale.",
                },
                {
                    title: "Passer en direct",
                    text: "Streame sur Twitch, YouTube ou n'importe quel serveur RTMPS. Ta clé de stream reste dans le trousseau de l'iPad.",
                },
                {
                    title: "Chat en direct",
                    text: "Vois ton chat Twitch, ou ton chat YouTube avec ta propre clé d'API, dans un panneau que toi seul vois.",
                },
                {
                    title: "Léger pour le Mac",
                    text: "Le Mac ne fait jamais la composition. Pendant les tests, l'émetteur a utilisé 10 à 28% d'un cœur CPU pendant le stream.",
                },
            ],
            diagram: {
                alt: "Schéma d'architecture. Le MacBook fait tourner Panda Stream Sender : la capture d'écran, l'audio système, la caméra et le micro du Mac, ainsi que les clics et le curseur, passent par un encodeur matériel et sont chiffrés par session. Les médias UDP chiffrés et un canal de contrôle TCP vont vers l'iPad. L'iPad Pro fait tourner Panda Stream : déchiffrement et décodage matériel, caméra et micro USB, mixeur audio, compositeur Metal, encodage H.264 et AAC et le module de publication RTMPS. La sortie part vers Twitch, YouTube ou n'importe quel serveur RTMPS, et le chat en direct revient.",
                caption: "Du Mac, en passant par l'iPad, jusqu'aux plateformes de live.",
            },
            install: [
                "Mac : télécharge le DMG, fais glisser Panda Stream Sender dans Applications et ouvre-le. L'app vit dans la barre des menus.",
                "Autorise Enregistrement de l'écran quand macOS le demande, puis quitte et rouvre l'app.",
                "iPad : installe TestFlight depuis l'App Store, ouvre le lien TestFlight sur l'iPad, touche Accepter, puis Installer.",
                "Jumelage : sur l'iPad, touche Mac et choisis ton Mac, vérifie que le code correspond, puis colle ta clé de stream dans Réglages et touche Go Live.",
            ],
            requirements: [
                "Un Mac avec Apple silicon et macOS 14 ou ultérieur.",
                "Un iPad sous iPadOS 17 ou ultérieur. Un iPad Pro avec USB-C est recommandé pour pouvoir brancher une webcam.",
                "Les deux sur le même Wi-Fi.",
                "Une clé de stream pour Twitch ou YouTube, ou pour n'importe quel serveur RTMPS.",
            ],
            guideLabels: [
                "Télécharger et installer",
                "Le faire tourner toi-même",
                "Connexion YouTube avec ton propre client Google",
                "Sécurité",
                "Site du projet",
            ],
        },
    },
};
