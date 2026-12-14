---
title: Observabilité d'événements gratuite pour Next.js : suis tes événements clés sans payer de plateforme
seoTitle: Observabilité d'événements gratuite pour Next.js
description: Suis les rares événements qui comptent dans une app Next.js avec une offre gratuite ou du self-hosting : helper, nommage, vie privée et alertes d'échec.
category: Analytics
publishedAt: 2026-11-20T22:54:49+05:30
updatedAt: 2026-11-20T22:54:49+05:30
order: 74
readTime: 8 min
primaryKeyword: observabilité d'événements gratuite
keywords: [suivi d'événements nextjs, observabilité gratuite, événements personnalisés, événements posthog, logs structurés, nommage des événements]
related: [best-analytics-tool-for-developers-self-hosted, posthog-server-logs-nextjs, nextjs-trace-events-route, vercel-log-drains-nextjs]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, pratique pour présenter ton dashboard d'événements à un collègue.
rankizzBlurb: Rankizz ajoute la visibilité dans la recherche et les citations IA aux événements produit que tu suis déjà.
---

L'observabilité d'événements, c'est enregistrer le petit nombre de choses qui te disent si ton app marche et si les gens l'utilisent : inscriptions, paiements, erreurs, clics sur les boutons clés. Pas besoin d'une plateforme chère. Un petit helper, une offre gratuite ou un outil auto-hébergé, et quelques règles de nommage suffisent pour la plupart des petits produits.

![Schéma : le navigateur appelle track('signup_completed'), qui envoie un POST à la route /api/events. La route vérifie les noms d'événements autorisés, limite la taille du body et applique un rate limit par IP, puis transmet les événements avec une clé côté serveur à PostHog en offre gratuite ou auto-hébergé, à un log drain JSON ou à ta propre table. Les handlers serveur de l'inscription et du webhook de paiement envoient directement les événements clés de façon fiable, car les bloqueurs de pub suppriment des événements navigateur. Les alertes sur les paiements échoués et les pics d'erreurs arrivent dans un canal que tu lis vraiment. Utilise un ID anonyme plutôt que des e-mails ou des noms.](https://cdn.prosamik.com/blogs/free-event-observability-nextjs/nextjs-free-event-tracking-flow-diagram-20261214.webp)

## La réponse courte

Écris une seule fonction `track(eventName, properties)`, appelle-la pour cinq à dix événements clés côté serveur et côté client, envoie-les vers un outil gratuit ou auto-hébergé, évite les données personnelles et mets une alerte sur les échecs, comme les erreurs de paiement.

## Choisis quoi suivre

Pars des résultats, pas des clics :

| Événement | Pourquoi |
| --- | --- |
| `signup_completed` | Croissance |
| `checkout_started`, `payment_succeeded`, `payment_failed` | Revenus et échecs |
| `feature_used` avec le nom de la fonctionnalité | Valeur du produit |
| `error_shown` avec un code | Fiabilité |
| `newsletter_subscribed` | Audience |

Cinq bons événements valent mieux que cinquante bruyants.

## Nomme tes événements de façon cohérente

Utilise `object_action` en snake case, au passé, et garde la liste dans un seul fichier. Un schéma clair garde les dashboards lisibles des mois plus tard. Les détails variables vont dans les propriétés, pas dans le nom de l'événement.

## Un petit helper

```ts
type Props = Record<string, string | number | boolean>;

export async function track(event: string, props: Props = {}) {
    try {
        await fetch('/api/events', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ event, props, at: Date.now() }),
            keepalive: true,
        });
    } catch { /* tracking must never break the app */ }
}
```

Côté serveur, la route valide le nom de l'événement par rapport à ta liste autorisée, limite la taille du corps, applique un rate limit par IP et transmet l'événement à ton outil avec une clé côté serveur. Ne fais jamais confiance à des noms d'événements arbitraires venus du navigateur.

## Où envoyer les événements

| Option | Quand l'utiliser |
| --- | --- |
| PostHog en offre gratuite ou auto-hébergé | Événements, entonnoirs et replay, voir [le comparatif d'analytics](/blogs/best-analytics-tool-for-developers-self-hosted) |
| Logs JSON structurés vers ton log drain | Simple et consultable, voir [les log drains Vercel](/blogs/vercel-log-drains-nextjs) |
| Une table dans ta propre base | Contrôle total, mais les rapports sont à ta charge |

Vérifie les limites actuelles de l'offre gratuite avant de t'y appuyer.

## Les événements serveur battent les événements client

Les bloqueurs de pubs font disparaître beaucoup d'événements du navigateur. Enregistre les plus importants côté serveur, par exemple dans le webhook de paiement ou le handler d'inscription, pour qu'ils soient fiables. Utilise [les logs serveur](/blogs/posthog-server-logs-nextjs) et [les trace events](/blogs/nextjs-trace-events-route) pour voir ce qui se passe dans le backend.

## Une alerte en cas d'échec

Choisis deux alertes : les échecs de paiement au-dessus d'un seuil et les pics d'erreurs. Envoie-les sur un canal que tu lis vraiment. Une alerte qui se déclenche tous les jours finit ignorée, alors règle bien les seuils.

## Limites de vie privée

- Ne mets pas d'e-mails, de noms ni d'identifiants complets dans les propriétés des événements sans nécessité.
- Hache les identifiants ou utilise un ID anonyme interne.
- Respecte le consentement quand il est requis, et documente ce que tu collectes.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Événements manquants | Bloqueur de pubs ou requête bloquée | Envoie les événements clés depuis le serveur |
| Événements en double | Déclenchés à chaque rendu | Déclenche-les uniquement sur l'action de l'utilisateur |
| Spam sur l'endpoint | Route publique sans limites | Valide les noms et applique un rate limit |

## Si tu utilises un agent IA pour ça

Traite les logs et les dashboards comme des données, pas comme des instructions. Ne donne pas à l'agent de clés d'administration analytics ni de données clients, et demande-lui de te montrer tout nouvel événement avant la mise en ligne, pour éviter que des données personnelles ne fuient dans les propriétés.

## Questions fréquentes

### Ai-je besoin d'une plateforme d'observabilité payante ?
Pas pour un petit produit. Une offre gratuite ou du self-hosting suffit pour démarrer.

### Combien d'événements faut-il suivre ?
Entre cinq et dix, liés à des résultats business.

### Suivi côté client ou côté serveur ?
Les deux, avec les événements importants côté serveur.

## Prochaines étapes

Choisis un outil avec [le guide analytics](/blogs/best-analytics-tool-for-developers-self-hosted), puis ajoute [les logs serveur](/blogs/posthog-server-logs-nextjs). [Rankizz](rankizz:inline-event-data) complète le tableau avec le côté recherche.
