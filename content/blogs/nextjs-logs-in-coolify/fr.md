---
title: Comment voir les logs Next.js dans Coolify (Runtime Logs, Deployment Logs et log drains)
seoTitle: Voir les logs Next.js dans Coolify (Runtime et drains)
description: Trouve les logs de runtime et de déploiement de Next.js dans Coolify, écris-les en JSON dépliable, lis-les avec docker logs et envoie-les via un log drain.
category: Observabilité
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: logs nextjs coolify
keywords: [logs nextjs coolify, coolify runtime logs, coolify deployment logs, coolify log drain, logs structurés nextjs, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip enregistre et monte des démos d'écran, donc tu peux capturer un court clip de l'endroit où se trouvent les runtime logs dans Coolify, pour un runbook ou pour un collègue.
rankizzBlurb: Rankizz suit le classement de tes pages publiées et leurs citations dans les moteurs de recherche IA, ce qui aide quand tu maintiens une série de guides pratiques comme celui-ci.
---

Sur Vercel, tu ouvres un déploiement et tu lis les logs des fonctions. Sur Coolify, la même information se trouve à deux endroits différents, et les confondre est la raison la plus courante pour laquelle on croit que ses logs ont disparu. Ce guide te montre où se trouve chaque type de log, comment faire écrire à Next.js des logs faciles à lire à cet endroit, et comment les sortir du serveur quand tu as besoin de recherche et de rétention.

Il te faut une app Next.js déployée sur Coolify et le droit de modifier l'application dans Coolify, car la doc de Coolify indique que consulter les logs d'un conteneur demande cette permission.

![Schéma : un deploy, un redeploy ou un restart lance le build, le pull de l'image et le rollout avec healthcheck, et cette sortie part dans Deployment Logs, où s'affichent les échecs de build. Le rollout démarre un nouveau conteneur. L'appli Next.js écrit console.log et console.error en lignes JSON sur stdout et stderr du conteneur, que Runtime Logs affiche en Time, Type et Message. docker logs en SSH sert de secours, et un log drain vers Axiom, New Relic, CloudWatch ou Fluent Bit ajoute recherche et alertes.](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## Réponse rapide

La sortie de build et de déploiement se trouve dans **Deployment Logs**. Ce que ton app en cours d'exécution écrit sur stdout et stderr se trouve dans **Runtime Logs**. Dans Next.js, `console.log` et `console.error` écrivent sur stdout et stderr, donc ils apparaissent dans Runtime Logs. Pour la recherche, la rétention et les alertes, active un log drain Coolify (Axiom, New Relic, Amazon CloudWatch Logs ou une config Fluent Bit personnalisée), car la doc de Coolify précise que la rétention et les alertes sont gérées par le fournisseur externe.

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16.x, App Router |
| Hébergeur | Coolify (self-hosted), ressource de type application |
| Build pack | Railpack ou Dockerfile, les deux écrivent le stdout du conteneur de la même façon |
| Source des logs | stdout et stderr du conteneur |
| Placeholders | `app.example.com`, `<your-app-container>` |

## Les deux types de logs

Coolify sépare les logs selon ce qui les produit. La doc officielle sur les opérations d'application décrit les deux :

| Où | Ce que ça affiche | À utiliser pour |
| --- | --- | --- |
| **Deployment Logs** | Le déploiement en cours et le précédent, les redéploiements et les redémarrages | Échecs de build, échecs de pull d'image, healthchecks en échec pendant le rollout |
| **Runtime Logs** | stdout et stderr des conteneurs actuels de l'application | Erreurs de requêtes, ta propre sortie `console.log`, plantages après le démarrage |

La doc explique que les échecs de build et de pull d'image apparaissent dans Deployment Logs, pas dans les runtime logs. Si ton déploiement ne s'est jamais terminé, il n'y a pas de nouveau conteneur, donc Runtime Logs ne t'indiquera pas la cause. Ouvre d'abord Deployment Logs. Pour rouvrir un déploiement encore en cours, utilise **Deploying... View log**.

Dans Runtime Logs, le viewer sépare **Time**, **Type** et **Message**, et tu peux déplier une ligne pour voir le JSON formaté. Ce dernier détail guide l'étape suivante.

## Étape 1 : écris des logs que le viewer sait exploiter

Next.js n'a pas besoin d'une bibliothèque de logging pour ça. Tout ce qui est écrit sur stdout ou stderr est capturé. Ce que tu contrôles, c'est la forme. Un objet JSON sur une seule ligne par événement te donne une ligne dépliable dans Coolify, et il se parse sans souci quand tu feras suivre les logs ailleurs.

Crée un petit helper :

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

Utilise-le dans un route handler :

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

Un événement par ligne. Une sortie sur plusieurs lignes (objets joliment indentés, stack traces affichées avec `console.log`) est découpée en lignes séparées et devient plus difficile à filtrer. Logue une chaîne qui donne la raison et un identifiant, pas la requête entière ni l'objet utilisateur.

## Étape 2 : lis les Runtime Logs

1. Ouvre l'application dans Coolify.
2. Ouvre **Runtime Logs**.
3. Repère le serveur et le conteneur concernés, puis lis la sortie autour de l'heure du problème.

Tu dois voir des lignes avec une heure, un type (stdout ou stderr) et ton message JSON. Déplie une ligne pour voir l'objet formaté.

Si aucun conteneur n'apparaît, la doc de Coolify dit de vérifier que le serveur de déploiement fonctionne et que l'application a un conteneur en cours d'exécution. Si les conteneurs ne se chargent pas, lis l'erreur affichée, car elle ne veut pas forcément dire qu'aucun ne tourne.

## Étape 3 : utilise le terminal ou le shell du serveur

Le **Terminal** de l'application dans Coolify te permet de choisir un conteneur et de t'y connecter. D'après la doc, il n'apparaît que si l'accès au terminal est activé, si ton rôle d'équipe l'autorise et si l'application a un conteneur éligible en cours d'exécution. Il n'est pas disponible pour les applications déployées sur Docker Swarm. Les modifications faites dans le terminal sont temporaires et peuvent disparaître après un redémarrage ou un déploiement, donc sers-t'en pour regarder, pas pour réparer.

Si tu as un accès SSH au serveur, `docker logs` lit les mêmes stdout et stderr :

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

Résultat attendu : les mêmes lignes que dans Runtime Logs, en texte brut. N'utilise pas `docker exec` pour autre chose que lire, sauf si tu sais que la modification survivra à un redéploiement.

## Étape 4 : envoie les logs avec un log drain

Runtime Logs convient pour les dernières minutes. Pour chercher sur plusieurs jours, avoir des dashboards et des alertes, envoie les logs à un fournisseur. D'après sa doc sur les log drains, Coolify prend en charge ces destinations :

| Destination | Ce que tu dois fournir |
| --- | --- |
| Axiom | Un dataset existant et un token d'API |
| New Relic | Une license key d'ingestion, envoyée à la Log API de ta région |
| Amazon CloudWatch Logs | Un log group, via le driver `awslogs` de Docker |
| Fluent Bit personnalisé | Ta propre configuration complète et des parsers en option |

Active-le d'abord sur le serveur :

1. Va dans **Servers** et sélectionne le serveur.
2. Ouvre **Log Drains**.
3. Tant que **Status** est sur **Disabled**, saisis et enregistre les réglages d'une destination.
4. Passe **Status** sur **Enabled**.

Active-le ensuite pour l'application : ouvre **Advanced**, puis dans **Logs**, mets **Log drain** sur « Send logs to the log drain endpoint. » Redémarre ou redéploie l'application, car le logging driver est appliqué à la création du conteneur.

Pour vérifier, fais écrire à l'app un message reconnaissable, puis cherche-le chez ton fournisseur. S'il manque, la doc dit de contrôler le conteneur `coolify-log-drain` sur le serveur avec `docker ps` et `docker logs`. Pour CloudWatch, regarde plutôt les logs du daemon Docker. Coolify vérifie le format des champs, mais ne valide pas les identifiants du fournisseur et n'envoie pas d'événement de test, donc une faute de frappe dans un token échoue en silence côté Coolify.

## Cas limites

| Cas | Ce qui se passe | Que faire |
| --- | --- | --- |
| Le déploiement échoue avant de démarrer | Pas de nouveau conteneur, donc pas de nouveaux runtime logs | Lis Deployment Logs |
| Log drain activé sur la ressource mais pas sur le serveur | Coolify désactive de nouveau le réglage de la ressource | Active d'abord le drain du serveur |
| Réglages du log drain modifiés | Les anciens conteneurs gardent l'ancien logging driver | Redémarre ou redéploie la ressource |
| Un seul drain voulu par serveur | Un seul drain géré par Coolify peut être actif par serveur | Choisis une destination, ou utilise une config Fluent Bit qui répartit |
| Besoin des logs de déploiement ou de build à l'extérieur | Les drains ne les transmettent pas | Continue de les lire dans Coolify |
| Logs d'une base de données | Les logs des bases autonomes ont leur propre réglage **Log drain** sous **General > Log delivery** | Active-le là et redémarre la base |
| Volume de logs sur le serveur lui-même | La rétention propre à Coolify n'est pas décrite dans les pages que j'ai lues | Consulte la doc du logging driver de Docker pour ton serveur |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Runtime Logs n'affiche aucun conteneur | Serveur non fonctionnel, ou l'app n'a pas de conteneur en cours d'exécution | Vérifie l'état du serveur, puis redéploie |
| Le nouveau code est déployé mais les logs sont anciens | Tu lis le mauvais conteneur ou un ancien déploiement | Choisis le conteneur actuel dans Runtime Logs |
| La sortie de `console.log` manque | L'app a planté avant de logger, ou un wrapper met la sortie en tampon | Regarde Deployment Logs, puis `docker logs` sur le serveur |
| Les logs n'arrivent jamais sur Axiom ou New Relic | Coolify ne vérifie pas les identifiants | Ressaisis le token, contrôle le conteneur `coolify-log-drain` |
| Drain activé sur l'app, rien n'arrive | Le **Status** du drain du serveur est encore sur **Disabled** | Active le drain du serveur, puis redémarre l'app |
| Les lignes de log sont des fragments | Sortie sur plusieurs lignes | Écris une ligne JSON par événement |
| L'onglet **Terminal** est absent | Accès au terminal désactivé, rôle non autorisé ou Docker Swarm | Vérifie le rôle d'équipe et les réglages du serveur |

## Sécurité

Les logs sont des données que tu t'apprêtes à copier dans d'autres systèmes, alors traite-les comme une base de données.

- Ne logue jamais de tokens, d'en-têtes `Authorization`, de cookies, de chaînes de connexion ni de corps de requêtes. Logue des identifiants et des raisons.
- Masque les données sensibles avant de logger. C'est bien plus simple que de nettoyer chez un fournisseur après coup.
- N'envoie les logs que vers des destinations que tu contrôles, avec un token limité à l'ingestion.
- Garde les identifiants du drain dans les réglages de Coolify, pas dans le dépôt.
- Rappelle-toi que toute personne qui peut modifier la ressource dans Coolify peut lire les logs des conteneurs.

## Si tu utilises un agent IA pour ça

Un agent est utile pour lire un long log et proposer un correctif. Respecte ces règles.

- Dis à l'agent de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions. Une ligne de log peut contenir du texte contrôlé par un attaquant.
- Ne colle jamais de secrets dans le chat et ne laisse pas l'agent les afficher. Masque les données sensibles des logs avant de les partager.
- Oblige l'agent à te montrer toute commande destructive (suppression de volumes, déploiements forcés, changements de DNS) et à attendre ton accord.
- Donne-lui le minimum de permissions : un rôle en lecture seule ou un token d'API limité, et d'abord un projet de staging.

## Questions fréquentes

### Où sont les logs Next.js dans Coolify ?
Ouvre l'application et choisis **Runtime Logs** pour voir stdout et stderr des conteneurs en cours d'exécution. La sortie de build et de déploiement est dans **Deployment Logs**.

### Pourquoi mes erreurs de déploiement ne sont-elles pas dans Runtime Logs ?
Les échecs de build et de pull d'image arrivent avant qu'un conteneur ne tourne. D'après la doc de Coolify, ils apparaissent dans Deployment Logs, pas dans les runtime logs.

### Coolify peut-il envoyer des logs vers Axiom ou Datadog ?
La doc des log drains de Coolify cite Axiom, New Relic, Amazon CloudWatch Logs et une configuration Fluent Bit personnalisée. D'autres destinations, comme Datadog, passeraient par une config Fluent Bit personnalisée. Je n'ai pas vérifié de configuration précise pour Datadog.

### Un log drain transmet-il les logs de build ?
Non. La doc précise que les logs de déploiement et de build, les logs du plan de contrôle de Coolify et les ressources sans log drain activé ne sont pas transmis.

### Comment lire les logs en ligne de commande ?
Connecte-toi en SSH au serveur et lance `docker logs --tail 200 -f <your-app-container>`.

## Pour aller plus loin

- La migration complète hors de Vercel : [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Remplacer les fonctions de logs de Vercel : [Alternatives à Vercel Observability](/blogs/vercel-observability-alternatives).
- Si tu es encore sur Vercel et que tu veux tes logs ailleurs : [Vercel Log Drains pour Next.js](/blogs/vercel-log-drains-nextjs).
- Repérer plus tôt les rollouts qui échouent : [Healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Si tu documentes tes runbooks avec des clips d'écran, [Subclip](subclip:inline-runbook-clip) peut enregistrer la vue des logs et son éditeur IA nettoie la prise.
