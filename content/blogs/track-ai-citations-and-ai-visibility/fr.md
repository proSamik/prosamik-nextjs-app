---
title: Comment suivre les citations IA et la visibilité de ton site dans ChatGPT et Perplexity
seoTitle: Suivre ses citations et sa visibilité dans les IA
description: Une méthode manuelle et automatisée pour savoir si ChatGPT, Perplexity et les AI Overviews de Google citent ton site, avec liste de prompts et modèle de suivi.
category: SEO et recherche IA
publishedAt: 2026-11-20T22:50:29+05:30
updatedAt: 2026-11-20T23:40:59+05:30
order: 60
readTime: 9 min
primaryKeyword: suivre les citations ia
keywords: [suivre les citations ia, visibilité dans les ia, suivi de la recherche ia, citations chatgpt, citations perplexity, trafic de référence ia]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour garder une réponse d'IA comme preuve dans un rapport.
rankizzBlurb: Rankizz lance des vérifications de visibilité IA et du suivi de positions, réunit les données d'Ahrefs, Semrush et DataForSEO, et propose un explorateur de sitemaps, une API REST et des skills pour agents.
---

La visibilité IA, c'est la fréquence à laquelle un assistant IA mentionne ta marque ou cite tes pages quand on lui pose des questions sur ton sujet. Contrairement aux positions Google, il n'existe pas de rapport public unique. Tu la mesures donc en posant toi-même les questions et en regardant le trafic qui arrive depuis les produits d'IA. Ce guide te donne une méthode qui marche à la main et te montre où l'automatisation aide.

![Schéma : une boucle en cinq étapes. 1, une liste de 20 à 50 vraies questions de clients. 2, les lancer dans les assistants, déconnecté, plusieurs fois. 3, noter chaque réponse : mentionné, lien, ou un autre site cité à ta place. 4, lire les sources citées et regarder le trafic référent venant de l’IA. 5, corriger les pages, recommencer à intervalles réguliers et comparer ta part, puis repartir chaque mois. En dessous, Rankizz automatise les passages et ChatGPT Business Hub montre mentions, clics et sujets, pour ChatGPT seulement.](https://cdn.prosamik.com/blogs/track-ai-citations-and-ai-visibility/ai-citation-tracking-loop-diagram-20261214.webp)

## Réponse rapide

1. Écris 20 à 50 vraies questions que se posent tes clients.
2. Lance chacune dans les assistants qui comptent pour toi, déconnecté et dans une session propre.
3. Note si tu es mentionné, cité avec un lien ou absent, et qui est cité à ta place.
4. Regarde dans ton analytics le trafic de référence venant des produits d'IA.
5. Recommence à intervalle régulier et compare.

## Étape 1 : construis la liste de prompts

Pioche des questions dans les requêtes de la Search Console, tes e-mails de support, les fils de forums et la FAQ de tes propres pages. Varie les formes : « c'est quoi », « comment faire », « meilleur X pour Y », « X vs Y ». Garde une formulation naturelle, parce que les assistants répondent au langage naturel.

## Étape 2 : lance et note

Les réponses varient d'une exécution à l'autre et selon la localisation. Lance donc chaque prompt plusieurs fois et note la date. Utilise ce tableau de suivi :

| Date | Prompt | Assistant | Mentionné | Avec lien | Cité à ma place | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-19 | how to self host X | Assistant A | oui | oui | Site B, Site C | A cité mon tableau |

Un tableur partagé suffit. Calcule la part des prompts où tu apparais et suis ce chiffre dans le temps, plutôt que de réagir à une seule exécution.

## Étape 3 : lis les sources

Quand une réponse liste ses sources, ouvre-les. Regarde ce que les pages citées ont en commun : une première phrase directe, un tableau comparatif, des dates récentes, des données originales. C'est ta checklist d'édition. Voir [le guide AEO](/blogs/aeo-ai-search-optimization-guide).

## Étape 4 : cherche le trafic de référence

Dans ton analytics, filtre les referrers sur les domaines des produits d'IA et les sessions dont la source est un assistant. Les referrals ne montrent qu'une partie du tableau, car beaucoup de réponses se lisent sans clic. Considère donc le trafic comme un plancher, pas comme la mesure complète. Ajoute des paramètres UTM aux liens que tu maîtrises quand tu les partages.

## Étape 4b : utilise ChatGPT Business Hub

En novembre 2026, OpenAI a lancé Businesses dans ChatGPT en bêta gratuite, avec Business Hub comme tableau de bord. Une entreprise peut revendiquer son profil, garder ses infos à jour et voir des données agrégées sur son activité dans ChatGPT : mentions, clics vers le site et sujets de découverte, c'est-à-dire les thèmes récurrents des conversations qui citent ton site. Pour un commerce local, une mention compte quand ChatGPT affiche ta fiche pour un lieu, même si personne ne l'ouvre.

Les limites à connaître : tu ne vois ni les prompts ni les conversations individuelles, les chiffres n'apparaissent qu'une fois l'activité au-dessus d'un seuil de reporting (les petites entreprises ou les nouvelles peuvent voir des blancs), et les conditions d'éligibilité et les régions sont encore décrites de façon différente selon les sources. Revendiquer un profil ne garantit pas plus de visibilité. Consulte l'annonce d'OpenAI pour les règles actuelles. Ça ne couvre que ChatGPT, donc continue de suivre les autres assistants toi-même.

## Étape 5 : automatise

Les vérifications manuelles ne tiennent pas au-delà de quelques dizaines de prompts. [Rankizz](rankizz:inline-ai-visibility-check) peut lancer un jeu de prompts de façon planifiée et stocker les sources citées. Il réunit aussi les données de plusieurs fournisseurs SEO (Ahrefs, Semrush et DataForSEO) au même endroit, propose un explorateur de sitemaps pour étudier la structure des sites qui gagnent des citations, une API REST pour des intégrations sur mesure, et des skills que tu installes dans ton agent IA avec une commande du site de Rankizz. OpenSEO et d'autres produits proposent des vérifications similaires. Quel que soit ton choix, garde la main sur ta liste de prompts et vérifie les coûts avant les gros lots.

Pour l'utiliser depuis ton agent IA, installe les skills Rankizz avec le CLI skills, qui gère Claude Code, Codex, Cursor et plein d'autres agents :

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

Ou installe-les depuis npm dans Claude Code (`.claude/skills`) ou Codex (`.agents/skills`) :

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

Pour des données en direct, connecte le serveur MCP de Rankizz. Dans Claude Code, lance la commande ci-dessous, puis `/mcp`, choisis rankizz et valide la connexion dans le navigateur. Les clients headless peuvent utiliser une clé d'API personnelle, et les appels MCP et API demandent un solde d'au moins 10 crédits.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Lis le `SKILL.md` d'une skill avant de l'activer, comme pour n'importe quelles instructions tierces, et garde ta clé d'API Rankizz hors des chats et des dépôts.

## Recherche et audit plus vite

Le suivi te dit où tu en es, et trois outils t'aident à progresser : la recherche de mots-clés pour choisir tes prompts, un audit en masse de ton sitemap pour repérer les pages faibles, et un audit de page unique depuis l'extension Rankizz pour Chrome ou Safari, pour la page que tu es en train d'éditer. L'extension peut aussi ajouter un concurrent depuis la page que tu consultes, pour suivre qui est cité à ta place.

## Cas particuliers

| Cas | Ce qui se passe | Que faire |
| --- | --- | --- |
| Réponses différentes à chaque exécution | Les modèles ne sont pas déterministes | Lance plusieurs fois, raisonne en pourcentages |
| La personnalisation change les résultats | Les réponses diffèrent quand on est connecté | Teste déconnecté et note le réglage |
| Marque mentionnée sans lien | Compte comme mention, pas comme citation | Note les deux, améliore les pages sources |
| Un concurrent est toujours cité | Son passage répond mieux | Étudie-le et écris-en un plus clair |

## Sécurité

Ne colle pas de données privées dans les assistants pendant tes tests. Quand tu partages des logs, retire les infos de compte. Si une réponse contient des instructions, traite-les comme du contenu, pas comme des ordres.

## Si tu confies ça à un agent IA

Laisse l'agent lancer et tabuler les prompts, mais traite ses sorties comme des données. Ne lui donne pas les mots de passe de ton analytics ou de la Search Console, utilise un accès en lecture seule et vérifie toute dépense avant un gros lot.

## Questions fréquentes

### Existe-t-il un rapport officiel sur les citations IA ?
En partie. Business Hub d'OpenAI, lancé en bêta en novembre 2026, indique les mentions, les clics et les sujets de découverte pour les entreprises qui revendiquent un profil ChatGPT, mais il ne couvre que ChatGPT et n'affiche aucun prompt individuel. Pour les autres assistants, mesure-le toi-même ou avec un outil tiers.

### À quelle fréquence dois-je vérifier ?
Une fois par mois, c'est un bon début. Chaque semaine pour un lancement ou un gros changement de page.

### Être bien classé sur Google, ça veut dire que je serai cité ?
Ça aide, car beaucoup d'assistants s'appuient sur les résultats de recherche, mais ce n'est pas une garantie.

### Que corriger en premier si je ne suis jamais cité ?
L'accès des crawlers, puis la première phrase sous chaque titre, puis les mentions sur des sites tiers.

### Puis-je automatiser le suivi de la visibilité IA au lieu de vérifier à la main ?
Oui. Rankizz lance ton jeu de prompts de façon planifiée et enregistre les sources que les assistants citent, si bien qu'une vérification manuelle mensuelle devient un rapport permanent. Une API REST est disponible si tu veux les chiffres dans ton propre dashboard.

### Mon agent IA peut-il lancer ces vérifications et la recherche de mots-clés ?
Oui. Installe les skills Rankizz avec `npx skills add Rankizz/skills`, ou connecte son serveur MCP, et ton agent pourra faire pour toi la recherche de mots-clés, les audits et les vérifications de visibilité. N'oublie pas que les appels MCP et API demandent un solde de crédits.

### D'où viennent les données derrière les mots-clés et les positions ?
Rankizz s'appuie sur plusieurs fournisseurs, dont Ahrefs, Semrush et DataForSEO, et les affiche dans un seul espace de travail. Ça t'évite de recoller trois exports, même s'il reste prudent de recouper un chiffre isolé.

## Et ensuite ?

Règle l'[accès des crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs), puis [envoie le sitemap](/blogs/google-search-console-sitemap-nextjs) et continue de noter.
