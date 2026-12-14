---
title: Alternatives à Vercel Observability pour Next.js : choisir ses logs, traces et erreurs
seoTitle: Alternatives à Vercel Observability : comment choisir
description: Vercel Observability, Vercel Drains, log drains Coolify, OpenTelemetry ou PostHog : compare-les pour les logs, traces et erreurs de Next.js, avec un tableau.
category: Observabilité
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: alternatives à vercel observability
keywords: [alternatives à vercel observability, observabilité nextjs, opentelemetry nextjs, log drain coolify, logs posthog, monitoring nextjs auto-hébergé]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour montrer à un collègue comment lire des logs ou des traces dans l'outil que tu as choisi.
rankizzBlurb: Rankizz suit le classement de tes pages de comparatifs et de tutoriels publiées, et si les moteurs de recherche IA les citent.
---

Pour une app Next.js, tu as quatre jobs à couvrir : lire les logs, suivre une requête lente avec des traces, attraper les erreurs et voir comment se comportent les utilisateurs. Vercel Observability couvre les trois premiers sur Vercel. Si tu quittes Vercel, ou que tu veux les données dans un outil que tu contrôles, il faut choisir un remplaçant pour chaque job. Ici je compare les vraies options et je te dis laquelle prendre selon l'endroit où tourne ton app.

La comparaison se limite à ce que disent les docs officielles. Je n'ai pas benchmarké ces outils et je ne cite pas de prix de tiers, parce que je ne les ai pas vérifiés. Regarde chaque page de tarifs, en tenant compte de novembre 2026.

![Schéma : tout part de l'endroit où tourne ton appli Next.js. Sur Vercel, choisis Vercel Observability si les dashboards répondent à tes questions, ou Vercel Drains s'il te faut de la rétention ou des alertes dans un autre outil. Sur Coolify, les Runtime Logs suffisent pour une petite appli, et un log drain Coolify apporte recherche, rétention et alertes. Sur les deux hébergeurs, OpenTelemetry couvre les traces et PostHog l'analytics, les erreurs et les logs.](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## Réponse rapide

Si tu restes sur Vercel, commence par Observability intégré et n'ajoute Vercel Drains que si tu as besoin des données dans un autre outil. Si tu auto-héberges sur Coolify, utilise les Runtime Logs au quotidien, ajoute un log drain Coolify pour garder l'historique, passe par OpenTelemetry avec `instrumentation.ts` pour les traces, et PostHog pour l'analytics produit et, en option, les logs serveur. Choisis un endroit par job au lieu de tout envoyer partout.

## Environnement

| Élément | Valeur |
| --- | --- |
| Framework | Next.js 16.x, App Router |
| Hébergeurs comparés | Vercel, Coolify (auto-hébergé) |
| Signaux | Logs, traces, erreurs, analytics produit |
| Ma config | Un petit site Next.js sur Coolify avec PostHog pour l'analytics, migré depuis Vercel |

Mon expérience se limite à cette config : après avoir déplacé deux apps Next.js de Vercel vers Coolify, j'ai remplacé les logs de Vercel par ceux de Coolify et par mon propre analytics. Tout le reste vient de la documentation.

## Tableau de décision

| Besoin | Vercel (tu restes) | Coolify (auto-hébergé) | Outil qui marche sur les deux |
| --- | --- | --- | --- |
| Lire les logs récents | Observability et logs runtime | **Runtime Logs** dans l'application | `docker logs` sur le serveur |
| Garder les logs des semaines | Log Drains vers un endpoint ou une intégration | Log drain vers Axiom, New Relic, CloudWatch ou Fluent Bit | N'importe quel stockage compatible OTLP |
| Traces | Tracing Vercel et Trace Drains | Pas intégré | OpenTelemetry avec un collector |
| Alertes d'erreurs | Alertes Observability | Pas intégré | Suivi d'erreurs dans un outil comme PostHog, ou `onRequestError` vers ton propre endpoint |
| Analytics produit | Vercel Web Analytics | Pas intégré | PostHog |
| Logs serveur à côté de l'analytics | Drain vers PostHog via un endpoint que tu écris | Envoi depuis l'app | Logs PostHog (natif ou OpenTelemetry) |

## Option 1 : Vercel Observability (et Observability Plus)

Les docs de Vercel disent qu'Observability est disponible sur tous les plans sans coût supplémentaire, avec des limites, et qu'Observability Plus est disponible sur Pro et Enterprise avec des fonctionnalités en plus, des limites plus hautes et une rétention plus longue. Il affiche Vercel Functions, les API externes, les requêtes CDN, le Middleware, Image Optimization, ISR et plus, au niveau de l'équipe et du projet. Parmi les exemples CLI des docs, il y a `vercel logs requests --environment production --query 'httpStatus:500' --json`.

Prends-le si tu es sur Vercel et que le dashboard répond à tes questions. Il ne marche pas pour une app hébergée ailleurs.

## Option 2 : Vercel Drains

Les drains transfèrent logs, traces, Speed Insights, Web Analytics et audit logs vers un endpoint HTTP perso ou une intégration du Marketplace. Ils sont réservés à Pro et Enterprise et facturés au volume. Pour la mise en place, regarde [Vercel Log Drains pour Next.js](/blogs/vercel-log-drains-nextjs). Prends-les si tu restes sur Vercel mais que tu veux de la rétention, des alertes ou de l'analyse dans un outil que tu contrôles.

## Option 3 : logs et log drains Coolify

Coolify te donne des **Runtime Logs** et des **Deployment Logs** par application, et un log drain au niveau du serveur vers Axiom, New Relic, Amazon CloudWatch Logs ou une config Fluent Bit perso. Un seul log drain géré par Coolify peut être actif par serveur, et les logs de déploiement ou de build ne sont pas transmis. La rétention et les alertes vivent chez le fournisseur externe. Les détails sont dans [Logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify).

Prends-le si tu auto-héberges sur Coolify et que ton besoin principal, c'est « ce que l'app a affiché ».

## Option 4 : OpenTelemetry dans Next.js

Next.js documente OpenTelemetry comme la méthode recommandée pour instrumenter une app, et instrumente déjà Next.js lui-même. Tu ajoutes un `instrumentation.ts` avec `registerOTel` de `@vercel/otel`, ou tu configures `NodeSDK` à la main pour le runtime Node.js. Les docs précisent que `@vercel/otel` marche aussi bien sur Vercel qu'en auto-hébergement, et qu'auto-héberger veut dire faire tourner ton propre OpenTelemetry Collector. Mets `NEXT_OTEL_VERBOSE=1` pour voir plus de spans.

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

Prends-le si tu as besoin de traces de requêtes et que tu acceptes de faire tourner (ou de payer) un collector et un backend. C'est plus de config que les autres.

## Option 5 : PostHog

PostHog couvre l'analytics produit et le suivi d'erreurs, et son produit Logs est décrit comme un stockage de logs natif OpenTelemetry. Pour Node.js, ses docs décrivent un logger natif dans `posthog-node` 5.65.0 ou plus récent, ou OpenTelemetry. Regarde [Logs serveur PostHog pour Next.js](/blogs/posthog-server-logs-nextjs). Prends-le si tu utilises déjà PostHog pour l'analytics et que tu veux les logs serveur, les erreurs et le comportement des utilisateurs au même endroit.

J'utilise PostHog pour l'analytics de mon site. Je n'ai pas vérifié son produit de logs sur mes apps, donc cette partie vient de ses docs.

## Choisis X si / choisis Y si

| Choisis | Si |
| --- | --- |
| Vercel Observability | Tu es sur Vercel et les dashboards répondent à tes questions |
| Vercel Drains | Tu es sur Vercel et il te faut de la rétention ou des alertes dans un autre outil |
| Runtime Logs Coolify seuls | Tu auto-héberges et une petite app n'a besoin que des logs récents |
| Log drain Coolify | Tu auto-héberges et il te faut de la recherche, de la rétention et des alertes |
| OpenTelemetry | Tu as besoin de traces à travers les routes, les fetchs et les appels base de données |
| PostHog | Tu veux analytics, erreurs et logs dans un seul projet |

Un minimum raisonnable pour une petite app auto-hébergée : Runtime Logs, un log drain, PostHog pour l'analytics et les erreurs, et pas de tracing tant qu'une vraie requête lente ne t'y force pas.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Routes en runtime edge | La config OpenTelemetry réservée à Node n'y tourne pas | Utilise `@vercel/otel`, qui gère edge |
| Deux outils reçoivent les mêmes logs | Coût en double et alertes en double | Choisis une destination par signal |
| Quitter Vercel | Drains et Observability s'arrêtent | Remplace chaque job avant de basculer |
| Données personnelles dans les logs | Elles sont copiées vers chaque destination | Masque-les à la source |
| Erreurs côté client | Les logs serveur ne les couvrent pas | Utilise le suivi d'erreurs côté client |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Aucun span n'apparaît | `register` s'est exécuté mais aucun exporter ou collector n'est joignable | Vérifie l'URL de l'exporter et le collector |
| Les spans créés dans `register` sont des traces séparées | Les docs signalent que les spans dans `register` ne rejoignent pas les traces de requêtes | Crée les spans dans le code qui traite la requête |
| Le log drain n'affiche rien | Drain serveur désactivé ou app pas redémarrée | Active le drain serveur et redémarre l'app |
| Événements en double dans l'analytics | Le client et le serveur capturent le même événement | Capture chaque événement à un seul endroit |

## Sécurité

Les données d'observabilité sont une copie de tes données de production.

- Ne logue pas de secrets, de tokens, de cookies ni de corps de requête.
- Utilise des tokens en ingestion seule pour les destinations de logs et de traces.
- Garde les identifiants de l'exporter dans les variables runtime de l'hébergeur.
- Vérifie les signatures sur tout endpoint qui reçoit des données d'un drain.
- Décide de la rétention par destination et supprime ce dont tu n'as pas besoin.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne laisse pas l'agent les afficher.
- Fais-lui montrer les commandes destructrices (supprimer des drains, des volumes, changer le DNS, forcer un déploiement) et attendre ton accord.
- Donne-lui le minimum de permissions : des tokens limités, des rôles en lecture seule quand c'est possible, et un projet de staging d'abord.

## Questions fréquentes

### Vercel Observability est-il gratuit ?
Les docs disent qu'Observability est disponible sur tous les plans sans coût supplémentaire, avec des limites, et qu'Observability Plus est disponible sur Pro et Enterprise. En novembre 2026, regarde la page de tarifs d'Observability Plus.

### Qu'est-ce qui remplace Vercel Observability sur Coolify ?
Les Runtime Logs et les log drains de Coolify couvrent les logs. Pour les traces, il faut OpenTelemetry plus un backend, et pour les erreurs et l'analytics, un outil à part.

### Next.js gère-t-il OpenTelemetry en dehors de Vercel ?
Oui. Les docs de Next.js disent que `@vercel/otel` marche aussi bien sur Vercel qu'en auto-hébergement, avec ton propre OpenTelemetry Collector.

### PostHog peut-il remplacer les logs Vercel ?
Il peut stocker les logs envoyés par son logger Node natif ou par OpenTelemetry. Il ne remplace pas les vues de build et de déploiement de Vercel.

### Ai-je besoin de tout ça ?
Non. La plupart des petites apps n'ont besoin que de logs récents, d'une destination avec rétention et d'analytics.

## Prochaines étapes

- [Vercel Log Drains pour Next.js](/blogs/vercel-log-drains-nextjs)
- [Logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify)
- [Logs serveur PostHog pour Next.js](/blogs/posthog-server-logs-nextjs)
- [Une route d'événements first-party dans Next.js](/blogs/nextjs-trace-events-route)

Si tu publies des comparatifs comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) est un espace de travail SEO et recherche IA qui suit le classement d'un guide publié et vérifie si les moteurs IA le citent.
