---
title: Comment organiser projets et environnements Coolify pour une app Next.js
seoTitle: Organiser projets et environnements dans Coolify
description: Projets, environnements et ressources Coolify : comment les organiser pour une app Next.js avec une base de données, et où placer les variables partagées.
category: Déploiement
publishedAt: 2026-11-18T21:35:15+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 27
readTime: 8 min
primaryKeyword: projets et environnements coolify
keywords: [projets coolify, environnements coolify, variables partagées coolify, coolify staging et production, ressources coolify]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, pratique pour montrer à un collègue comment ton projet et tes environnements sont organisés.
rankizzBlurb: Rankizz suit le classement de tes guides publiés et leurs citations dans la recherche IA, pour savoir si ta doc de déploiement est trouvée.
---

Dans Coolify, un serveur héberge des projets, un projet contient des environnements, et un environnement contient des ressources, comme ton app Next.js et sa base de données. Bien poser cette organisation dès le départ garde staging et production séparés, et rend les variables plus faciles à gérer. Dans ce guide, j'explique chaque niveau et une organisation qui marche pour une app Next.js.

Une limite d'emblée : les pages de la doc de Coolify que j'ai pu consulter couvrent les concepts et les variables partagées, mais pas chaque bouton pour cloner ou déplacer des ressources. Quand je n'ai pas pu vérifier un détail de l'interface, je le dis.

![Schéma : un serveur héberge le projet my-app, qui a deux environnements. Production contient une ressource web pour l'appli Next.js sur app.example.com et une ressource postgres qu'elle joint via MY_DB_URL au runtime. Staging a sa propre ressource web sur la branche de staging, à staging.example.com, et une base postgres séparée. Les deux ressources web référencent une variable partagée du projet.](https://cdn.prosamik.com/blogs/coolify-projects-environments-nextjs/coolify-project-environment-resource-diagram-20261214.webp)

## Réponse rapide

Prends un projet par produit et, à l'intérieur, des environnements comme production et staging. Mets l'app Next.js et sa base Postgres dans le même environnement, en ressources séparées. Utilise des variables partagées, référencées avec `{{project.NAME}}`, pour les valeurs dont plusieurs ressources ont besoin, et garde les secrets en runtime uniquement.

## Environnement

| Élément | Valeur |
| --- | --- |
| Coolify | Auto-hébergé, doc actuelle |
| App | Next.js 16 avec Railpack ou un Dockerfile |
| Base de données | Postgres comme ressource Coolify à part |
| Valeurs d'exemple | `app.example.com`, `MY_DB_URL`, `my-app` |

## Les quatre concepts

La page Concepts de Coolify les définit ainsi.

| Terme | Signification |
| --- | --- |
| Serveur | Un ordinateur qui fait tourner des applications ou des services, physique ou loué |
| Projet | Un groupe d'environnements et de ressources que tu as déployés sur ton serveur ; tu peux faire tourner plusieurs projets sur un même serveur |
| Environnement | Une configuration qui détermine comment tes ressources fonctionnent, par exemple development pour tester et production pour l'app en ligne |
| Ressource | Une application ou un service que tu configures, comme un site web, une base de données ou une API, chacun avec ses propres domaines, sauvegardes et healthchecks |

La relation d'après la doc : un serveur héberge un ou plusieurs projets, chaque projet contient ses propres environnements et ressources, et chaque ressource est déployée dans un conteneur Docker.

## Une organisation qui marche pour une app Next.js

Pour mon petit site, le découpage utile, c'est un projet, un environnement de production et deux ressources : l'application Next.js et une base Postgres. L'app utilise un build Railpack et la base est une ressource séparée, pas intégrée au conteneur de l'app.

```text
Project: my-app
  Environment: production
    Resource: Next.js app (Git, Railpack)   -> app.example.com
    Resource: Postgres database
  Environment: staging
    Resource: Next.js app (Git, staging branch)
    Resource: Postgres database (separate)
```

Staging a sa propre base de données. Pointer staging vers la base de production est la façon la plus courante d'abîmer de vraies données pendant un test.

## Étape 1 : crée le projet

Dans le dashboard, clique sur **New Project**, saisis un nom, puis clique sur **Continue**. Ouvre ensuite le projet et clique sur **Create New Resource**. C'est le parcours du guide de première app de Coolify.

## Étape 2 : ajoute des ressources à un environnement

Ajoute d'abord l'application Git, en choisissant le build pack et le port exposé. Ajoute ensuite la base de données comme deuxième ressource dans le même environnement. Pour la configuration côté app, vois [héberger Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).

Dans les pages que j'ai consultées, je n'ai pas pu vérifier les étapes exactes pour créer des environnements supplémentaires, en cloner un ou déplacer une ressource de l'un à l'autre. Vérifie l'interface et la doc actuelles de Coolify avant de t'y fier.

## Étape 3 : relie l'app à la base de données

Les ressources d'un même environnement peuvent communiquer entre elles. Donne la chaîne de connexion à l'app comme variable de runtime, pas de build.

```text
MY_DB_URL=<copy the internal URL from the database resource, set in the secret UI>
```

Les réglages de variables de Coolify ont des options **Build time** et **Runtime** indépendantes. Les nouvelles variables sont actives dans les deux par défaut. Pour une URL de base que l'app ne lit qu'après son démarrage, mets Build time sur "Not available during build". La doc précise aussi que les arguments de build peuvent rester visibles dans les métadonnées de l'image, et que les secrets Docker BuildKit existent pour les valeurs sensibles au build quand le serveur de build gère BuildKit.

## Étape 4 : variables partagées

Les variables partagées te permettent de référencer une même valeur depuis plusieurs ressources au lieu de la copier. Coolify documente quatre portées : équipe, projet, environnement et serveur. Les variables de portée projet utilisent la syntaxe `{{project.VARIABLE_NAME}}`, et la page environnement montre `{{environment.DATABASE_URL}}` en exemple.

Ce que dit la doc et qu'il vaut mieux savoir :

- Définir une variable partagée ne l'ajoute à aucune ressource. Tu ajoutes une référence là où une ressource en a besoin, puis tu redéploies ou redémarres.
- Les références de portée serveur sont résolues avec le serveur qui fait tourner la ressource.
- Supprimer une variable partagée ne supprime pas ses références dans la configuration des ressources.
- Les références à des variables partagées verrouillées restent des références et n'exposent pas le secret quand tu utilises le bouton de copie.

Exemple de référence dans les variables d'une ressource :

```text
MY_ANALYTICS_HOST={{project.MY_ANALYTICS_HOST}}
```

## Des noms qui restent lisibles

Nomme les projets d'après les produits, les environnements d'après les phases, et les ressources d'après ce qu'elles font. Un truc comme `my-app` pour le projet, `production` et `staging` pour les environnements, `web` et `postgres` pour les ressources rend le dashboard et les logs de déploiement faciles à parcourir quand tu as plusieurs serveurs. Évite les noms avec des dates ou des personnes, ils vieillissent mal. La doc de Coolify dit que chaque ressource a ses propres domaines, sauvegardes et healthchecks, donc un nom clair t'indique aussi quels réglages tu es en train de modifier.

## Étape 5 : sépare staging et production

Donne à chaque environnement son propre domaine, sa branche et sa base de données. Une app de staging sur `staging.example.com` qui se déploie depuis une branche staging, c'est l'assurance qu'un changement cassé ne touche jamais la production. Ajoute un healthcheck dans chacun pour repérer un mauvais déploiement, comme dans [le guide du healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Cas particuliers

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Deux apps dans un projet | Elles sont dans le même groupe, dans des conteneurs séparés | Très bien pour un seul produit ; utilise des projets séparés pour des produits sans rapport |
| Secret marqué build time | Peut être visible dans les métadonnées de l'image | Utilise le runtime seul ou les secrets BuildKit |
| Variable partagée supprimée | Les références restent dans la config de la ressource | Supprime les références à la main |
| Variable modifiée | Les conteneurs en cours ne la prennent pas en compte | Redéploie ou redémarre |
| Ressource sur un serveur de build uniquement | Pas autorisé | Les serveurs de build ne peuvent pas héberger de ressources |
| Déploiements de preview | Ce n'est pas un environnement de staging | Traite-les à part |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| L'app n'atteint pas la base de données | Mauvaise chaîne de connexion, ou environnement ou réseau différent | Utilise l'URL interne de la ressource base de données |
| Valeur `NEXT_PUBLIC_` vide dans le navigateur | Variable indisponible au build | Active Build time et refais le build |
| La variable partagée s'affiche comme du texte brut | Mauvaise portée ou syntaxe | Vérifie `{{project.NAME}}` et que la variable existe à cette portée |
| Staging a modifié les données de production | Base de données partagée | Donne à staging sa propre base |
| Le changement n'a aucun effet | Conteneur non redémarré | Redéploie |

## Sécurité

- Ne marque pas les secrets en build time, sauf si le build en a vraiment besoin.
- Utilise des variables partagées verrouillées pour les secrets, comme ça le bouton de copie ne les révèle pas.
- Garde des identifiants différents pour la production et le staging.
- Ne commite pas de fichiers `.env` et retire-les des images.
- Donne à la base un utilisateur avec uniquement les droits dont l'app a besoin.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne le laisse pas afficher les valeurs des variables.
- Fais-lui montrer les actions destructrices (supprimer une ressource, un environnement ou un volume, déploiements forcés) et attendre ton accord.
- Donne-lui un token d'API à portée limitée et travaille d'abord dans un environnement de staging.

## Questions fréquentes

### Quelle est la différence entre un projet et un environnement dans Coolify ?
Un projet est le groupe de plus haut niveau. Un environnement, comme production ou development, se trouve à l'intérieur et détermine comment ses ressources fonctionnent.

### Puis-je faire tourner plusieurs projets sur un même serveur ?
Oui. La doc de Coolify indique que tu peux faire tourner plusieurs projets sur un serveur, par exemple un projet perso et un projet pro.

### Qu'est-ce qu'une ressource ?
Une application ou un service que tu configures, comme un site web, une base de données ou une API. Chacune est déployée dans un conteneur Docker.

### Comment fonctionnent les variables partagées ?
Tu définis une valeur à la portée équipe, projet, environnement ou serveur, puis tu la références, par exemple avec `{{project.NAME}}`, dans chaque ressource qui en a besoin.

### La base de données doit-elle être dans le même environnement que l'app ?
Chez moi, c'est une ressource séparée à côté de l'app. Garde une base de données par environnement.

## Étapes suivantes

- Installe et déploie d'abord : [Héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Répartis sur plusieurs machines : [Ajouter plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify).
- Tu viens de Vercel : [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
