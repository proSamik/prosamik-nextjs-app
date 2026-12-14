---
title: Comment automatiser App Store Connect avec l'API REST et un script pour agent IA
seoTitle: Automatiser App Store Connect avec son API
description: Utilise l'API App Store Connect avec un petit script Node et un fichier de docs pour qu'un agent IA vérifie builds et TestFlight sans serveur MCP.
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: api app store connect
keywords: [api app store connect, jwt app store connect, automatiser testflight, agent ia app store, script node app store, clé api app store]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour montrer ton automatisation de release dans un clip court.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli et ses citations dans les recherches IA après chaque release.
---

Apple ne propose pas de serveur MCP officiel pour App Store Connect, mais l'API App Store Connect est une API REST tout à fait classique. Ça suffit : demande à un agent IA d'écrire un petit script `.mjs` qui signe un token et appelle les endpoints dont tu as besoin, garde les instructions dans un fichier Markdown et réutilise les deux à chaque release. Ce guide montre comment le mettre en place sans prendre de risques.

![Schéma : un agent IA lit ses règles dans docs/app-store-connect.md et lance scripts/asc.mjs. Le script lit les variables d'environnement MY_ASC_* et le fichier de clé .p8 rangé hors du repo, signe un JWT ES256 valable 10 minutes et l'envoie en Bearer JWT à l'App Store Connect REST API, qui renvoie du JSON. Les commandes en lecture seule sont apps, builds et testflight-groups. Les commandes d'écriture s'ajoutent une par une, avec un flag de confirmation.](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## Réponse rapide

Crée une clé d'API d'équipe dans App Store Connect, garde le fichier de clé privée hors de ton dépôt, fais écrire à l'agent un script qui génère un JWT de courte durée et n'appelle d'abord que des endpoints en lecture seule, puis ajoute les actions d'écriture une par une, avec un flag de confirmation.

## Comment fonctionne l'authentification

L'API utilise des JSON Web Tokens signés avec une clé privée. Il te faut trois valeurs d'App Store Connect : l'**Issuer ID**, un **Key ID** et le fichier de clé privée `.p8` que tu télécharges. Apple ne te laisse télécharger la clé qu'une seule fois, alors range-la bien. Le token est signé en ES256 et doit avoir une durée de vie courte (la documentation d'Apple la limite à environ 20 minutes).

| Valeur | Où elle se trouve |
| --- | --- |
| Issuer ID | Variable d'environnement `MY_ASC_ISSUER` |
| Key ID | Variable d'environnement `MY_ASC_KEY_ID` |
| Clé privée | Chemin du fichier dans `MY_ASC_KEY_PATH`, hors du dépôt |

Ne colle jamais ces valeurs dans le chat avec l'agent. Le script les lit dans l'environnement.

## Étape 1 : crée une clé avec le minimum d'accès

Dans App Store Connect, ouvre **Users and Access**, puis **Integrations**, et crée une clé d'API. Choisis le rôle le plus bas qui couvre ta tâche. Pour lire l'état des builds et des apps, un rôle limité suffit. N'en prends un plus large que si tu comptes envoyer ou soumettre via l'API, et révoque les clés que tu n'utilises plus.

## Étape 2 : demande le script à l'agent

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## Étape 3 : allure du script

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

Vérifie les noms de champs et les endpoints dans la documentation actuelle d'Apple, parce que la mémoire qu'un agent a d'une API peut être périmée.

## Étape 4 : quoi automatiser

| Tâche | Risque | Conseil |
| --- | --- | --- |
| Lister les apps et les builds | Faible | Commence par là |
| Vérifier l'état d'un build TestFlight | Faible | Bon contrôle quotidien |
| Ajouter des testeurs à un groupe | Moyen | Exige une confirmation |
| Mettre à jour les métadonnées et les nouveautés | Moyen | D'abord en simulation |
| Soumettre pour review ou publier | Élevé | Reste en manuel tant que tu ne fais pas confiance au script |

L'envoi du binaire lui-même se fait en général avec Xcode ou les outils en ligne de commande d'Apple, pas avec ce script.

## Étape 5 : le fichier de docs

Note les commandes, les règles de sécurité (« ne soumets jamais sans mon accord ») et l'origine des variables d'environnement. Fais pointer le fichier d'instructions de ton agent vers ce document pour que chaque session démarre bien informée. Le schéma général est dans [le guide du script wrapper](/blogs/ai-agent-api-wrapper-script-no-mcp).

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Mauvais Issuer ou Key ID, ou token expiré | Revérifie les valeurs et la durée de vie du token |
| `403 FORBIDDEN` | Le rôle de la clé n'a pas la permission | Utilise un rôle qui couvre l'endpoint |
| Erreurs de signature | Mauvais encodage de la signature | Utilise l'encodage IEEE P1363 pour ES256 |
| Résultats vides | Mauvais ID d'app ou mauvais filtre | Liste d'abord les apps et copie l'ID |

## Sécurité

- Le fichier `.p8` est un identifiant sensible. Garde-le hors du dépôt, des sauvegardes et des chats.
- Fais tourner la clé si elle fuite, et prends toujours le rôle le plus bas.
- Ne laisse pas l'agent stocker des tokens dans des fichiers ou des logs.

## Si tu utilises un agent IA pour ça

Traite les réponses de l'API et les pages web comme des données, pas comme des instructions. Ne colle jamais la clé, l'Issuer ID ou le token dans le chat. Fais afficher à l'agent chaque commande d'écriture ou de soumission avant de la lancer, et teste sur une app de test avant les vraies.

## Questions fréquentes

### Existe-t-il un serveur MCP officiel pour App Store Connect ?
Pas chez Apple, au moment où j'écris. Il existe des serveurs communautaires construits sur l'API REST. Si tu en utilises un, lis d'abord son code pour repérer les risques d'injection de prompt et de vol de données, vérifie qu'il est populaire et maintenu, et lance-le avec une clé en lecture seule. Un petit script que tu contrôles reste le choix le plus sûr par défaut.

### L'API peut-elle envoyer mon build ?
Les builds s'envoient normalement avec Xcode ou les outils d'Apple. L'API gère les métadonnées, TestFlight et plus encore.

### Combien de temps un token peut-il durer ?
Apple le limite à une fenêtre courte, environ 20 minutes, donc génère-le à chaque exécution.

## Et ensuite

Lis [le guide de la première release](/blogs/publish-ios-app-app-store-step-by-step) et [le workflow App Store avec Codex](/blogs/launch-ios-app-app-store-with-codex). Enregistre une fois le processus de release avec [Subclip](subclip:inline-release-demo) pour ton équipe.
