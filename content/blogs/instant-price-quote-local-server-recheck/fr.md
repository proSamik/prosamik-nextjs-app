---
title: Comment afficher un prix instantané dans ton app (calcul local, revérification côté serveur)
seoTitle: Afficher un prix instantané dans ton app
description: Partage ta formule de prix en fonction pure avec une config en cache et versionnée, affiche les prix en millisecondes et laisse le serveur les revérifier.
category: Outils pour développeurs
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: prix instantané dans une app
keywords: [prix instantané, calcul de prix côté client, fonction de prix partagée, vérification du prix côté serveur, config en cache stale-while-revalidate, config de prix versionnée, presets de vitesse, infobulle temps estimé, mémoriser les derniers réglages d'export, tarification electron]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: L'éditeur vidéo de bureau Subclip affiche le prix du rendu cloud de chaque vitesse dès que tu ouvres l'onglet Cloud, et le serveur revérifie le prix quand tu appuies sur Render.
rankizzBlurb: Rankizz suit si des guides d'ingénierie produit comme celui-ci se classent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Pour afficher un prix instantanément, calcule-le dans l'app au lieu de le demander au serveur. Mets la formule dans une seule fonction pure que l'app et le serveur importent tous les deux, livre ses données dans une petite config en cache avec un numéro de version, et laisse le serveur recalculer le job quand l'utilisateur appuie sur Start. Le chiffre de l'app sert à l'affichage. Celui du serveur est celui qui est facturé.

C'est pour tout écran du type « choisis des options, vois le prix » qui paraît lent : exports cloud, génération par IA, commandes d'impression, jobs de calcul. Tu repars avec le pattern, de courts extraits TypeScript, un test de parité et les choix d'interface qui vont avec : presets de vitesse, infobulles pour les temps estimés et réglages mémorisés.

Je l'écris à partir d'un vrai changement dans mon éditeur vidéo de bureau, Subclip. Son onglet d'export Cloud mettait environ 7,8 secondes à apparaître, et chaque changement de vitesse ou de résolution attendait de 5 à 7 secondes une nouvelle estimation. Après le changement, l'onglet apparaît en environ 26 ms et les quatre vitesses affichent leur prix d'un coup. Les tarifs et les montants de crédits de cet article sont illustratifs, ce ne sont pas ceux de Subclip.

![Schéma : avant, l'app de bureau demande une estimation à l'API web, qui vérifie la session et le solde, puis demande un prix à un service de tarification, parfois à froid. L'onglet Cloud attendait environ 7,8 secondes, puis de 5 à 7 secondes à chaque changement. Après, l'app de bureau exécute quote() avec une config en cache en version 7 et affiche les quatre vitesses d'un coup ; l'onglet Cloud s'ouvre en environ 26 ms. Au Start, l'app envoie le job au serveur, qui exécute le même quote() et réserve le vrai montant. Une flèche en pointillés montre la config rafraîchie en arrière-plan.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Réponse rapide

1. Déplace la formule dans un package partagé : `quote(job, config)`, pure, sans réseau, sans horloge, sans base de données.
2. Garde tous les chiffres dont la formule a besoin (tarifs, réglages de chaque vitesse, arrondi) dans un objet de config avec un champ `version`. Sers-le depuis un seul endpoint.
3. Dans l'app, enregistre la dernière config sur disque, affiche directement à partir d'elle et rafraîchis-la en arrière-plan au lancement de l'app, à la connexion et à l'ouverture de l'écran.
4. Au Start, envoie le job et la version de config avec laquelle tu as calculé. Le serveur exécute la même fonction avec sa config actuelle et réserve son propre montant.
5. Ajoute un test de parité qui passe plein d'entrées dans les deux copies et échoue à la moindre différence.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| App | App de bureau Electron (Subclip), renderer React |
| Serveur | Routes API Next.js avec Postgres, plus un service de rendu séparé sur Cloudflare |
| Code partagé | Un package TypeScript importé par l'app et par le serveur |
| Réseau depuis mon bureau | Environ 1 seconde par requête ; même un simple health check a pris 0,95 s |
| Mesuré avant | Onglet Cloud visible après environ 7,8 s ; de 5 à 7 s par estimation |
| Mesuré après | Onglet Cloud visible après environ 26 ms ; les estimations se mettent à jour dans la même frame |

## Pourquoi le prix était lent

L'ancien flux enchaînait des appels à chaque fois que l'utilisateur touchait un réglage :

1. L'app lisait les infos du projet : durée, fréquence d'images, calques lourds. Ça prenait environ 0,03 seconde.
2. Elle appelait la route d'estimation de l'API web.
3. L'API web vérifiait la session, lisait le solde de crédits dans la base et demandait un prix au service de rendu. Ce service pouvait être à froid s'il n'avait pas tourné depuis un moment.
4. La réponse revenait et l'app affichait le prix d'une seule vitesse.

Presque toute l'attente, c'étaient des allers-retours réseau. Lire le projet ne coûtait rien. Le calcul non plus. En plus, l'onglet Cloud restait caché tant qu'un autre appel de config n'avait pas répondu à « le rendu cloud est-il activé pour ce compte ? », et l'app ne gardait cette réponse qu'une minute, donc l'attente revenait souvent.

Rien de tout ça n'était nécessaire pour afficher un prix. Le serveur sert à le facturer.

## Étape 1 : fais du prix une fonction pure

Une fonction pure prend des entrées et rend des sorties. Pas de fetch, pas de `Date.now()`, pas de base de données. C'est ce qui permet au même code de tourner dans l'app, sur le serveur et dans un test avec des résultats identiques.

```ts
// packages/pricing/src/quote.ts (simplified on purpose, illustrative numbers)
export type Tier = 'saver' | 'economy' | 'standard' | 'fast';
export type Resolution = '480p' | '720p' | '1080p' | '1440p' | '4k';

export interface JobInput {
  durationSec: number;
  fps: number;
  resolution: Resolution;
  heavyLayers: number; // effects that cost more to draw
  tier: Tier;
}

export interface PricingConfig {
  version: number;
  creditsPerWorkUnit: number;
  resolutionFactor: Record<Resolution, number>;
  heavyLayerFactor: number;
  tiers: Record<Tier, { costFactor: number; parallelism: number; startupSec: number }>;
}

export interface Quote { credits: number; renderSec: number; configVersion: number }

export function quote(job: JobInput, c: PricingConfig): Quote {
  const frames = Math.max(1, Math.round(job.durationSec * job.fps));
  const work = frames * c.resolutionFactor[job.resolution] * (1 + job.heavyLayers * c.heavyLayerFactor);
  const t = c.tiers[job.tier];
  return {
    credits: Math.max(1, Math.ceil(work * c.creditsPerWorkUnit * t.costFactor)),
    renderSec: Math.ceil(t.startupSec + work / t.parallelism),
    configVersion: c.version,
  };
}
```

Quelques règles pour rester honnête :

- **Arrondis à un seul endroit.** `Math.ceil` se trouve dans `quote`, jamais dans l'interface. Si le bouton arrondit dans un sens et le serveur dans l'autre, l'utilisateur voit 10 et paie 11.
- **Renvoie la version de la config.** Le serveur s'en sert pour repérer un prix périmé.
- **Pas d'entrées cachées.** Si le prix dépend du compte (une remise, un abonnement), passe-le en argument. Ne laisse pas la fonction le lire ailleurs.

Calcule toutes les vitesses d'un coup. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` prend des microsecondes, donc toute la rangée de vitesses se remplit dès le premier rendu.

## Étape 2 : livre une config en cache avec une version

La formule, c'est du code, mais ses chiffres changent : tu ajustes un tarif, tu ajoutes une vitesse, tu changes la taille d'une machine. Mets tous les chiffres dans la config, sers-la depuis une seule route et incrémente `version` à chaque changement.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

Dans l'app, traite la config en stale-while-revalidate : affiche tout de suite la copie enregistrée, récupère-en une nouvelle en arrière-plan et ne réaffiche que si la version a changé.

```ts
// src/renderer/pricing/usePricingConfig.ts (simplified on purpose)
export function usePricingConfig() {
  const [config, setConfig] = useState<PricingConfig | null>(() => readSaved('pricing-config'));

  useEffect(() => {
    let alive = true;
    fetch('https://app.example.com/api/pricing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: PricingConfig | null) => {
        if (!alive || !fresh) return;
        if (fresh.version !== config?.version) {
          save('pricing-config', fresh);
          setConfig(fresh);
        }
      })
      .catch(() => {}); // offline: keep showing the saved copy
    return () => { alive = false; };
  }, []);

  return config ?? bundledDefaultConfig; // ships inside the app for the very first launch
}
```

Trois moments pour la récupérer, pour qu'elle soit prête avant que l'utilisateur ouvre l'écran :

- au lancement de l'app,
- juste après la connexion,
- à l'ouverture de l'écran (comme ci-dessus).

Pareil pour le flag « cette fonctionnalité est-elle activée pour moi ? » qui masquait tout l'onglet. Enregistre la dernière réponse par compte, affiche l'onglet à partir de là tout de suite, et ne le masque ensuite que si la vérification en arrière-plan dit que la fonctionnalité a été coupée. Ce seul changement a fait passer l'onglet Cloud d'environ 7,8 s à environ 26 ms.

## Étape 3 : revérifie côté serveur au Start

Le prix local est une promesse sur ce qui s'affiche à l'écran, pas sur ce qui est facturé. Quand l'utilisateur appuie sur Start, le serveur recalcule le job à partir des entrées du job lui-même, avec sa config actuelle, et c'est ce montant qu'il réserve. Les détails pour réserver, facturer et libérer sont dans [facturer des jobs cloud avec des crédits](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
import { quote, currentPricingConfig } from '@my-org/pricing';

export async function POST(req: Request) {
  const { job, shownCredits, configVersion } = await req.json();
  const server = quote(job, currentPricingConfig);

  if (configVersion !== server.configVersion && server.credits > shownCredits) {
    // Prices changed since the app last refreshed. Do not charge more than the user saw.
    return Response.json({ code: 'price_changed', quote: server, config: currentPricingConfig }, { status: 409 });
  }
  return startJob(job, server.credits); // reserve the server's number
}
```

Gérer un écart est un choix produit. Le défaut le plus sûr est celui ci-dessus : si le prix a augmenté, refuse en renvoyant le nouveau prix et la nouvelle config, laisse l'app se mettre à jour et afficher le nouveau chiffre, puis demande à l'utilisateur de rappuyer sur Start. Si le prix a baissé ou n'a pas bougé, continue avec le montant du serveur.

Ne prends jamais `shownCredits` pour le montant. Il n'est là que pour décider si l'utilisateur doit voir un nouveau prix.

## Étape 4 : teste que les deux copies sont d'accord

Comme les deux côtés importent le même package, ils sont normalement d'accord par construction. La dérive vient de la config : l'app sort avec une vieille config par défaut embarquée, ou un changement côté serveur seulement se glisse dans la formule. Un test de parité l'attrape.

![Schéma : la config de prix, version 7 avec tarifs et vitesses, est l'entrée d'un package partagé qui expose quote(job, config), pure et sans E/S. Le package est embarqué dans l'app de bureau, qui affiche le prix, importé par le serveur, qui réserve et facture, et exécuté en CI par un test de parité qui vérifie que la même entrée donne la même sortie.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

```ts
// packages/pricing/test/parity.test.ts (simplified on purpose)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('app and server quotes match for every case', async () => {
  const serverConfig = await loadServerConfig(); // what production serves
  for (const job of generateCases()) {          // durations, fps, resolutions, tiers, heavy layers
    assert.deepEqual(quote(job, bundledDefaultConfig), quote(job, serverConfig), JSON.stringify(job));
  }
});
```

Si ton ancien calcul de prix vivait dans un autre service, teste aussi contre la formule de ce service pendant la migration. Pour Subclip, le nouveau prix de l'app a été comparé à la production pour un projet en quatre résolutions, où le temps et les crédits de chaque vitesse correspondaient, et un test a passé 121 cas de plus contre la formule du service de rendu lui-même. Ce n'est qu'après que l'ancienne route d'estimation a cessé d'être appelée.

## Étape 5 : utilise des presets de vitesse, pas des réglages bruts

Le service de rendu a bien des réglages comme la longueur des chunks ou le nombre de machines. L'utilisateur ne devrait pas les voir. Donne-lui quelques presets nommés et laisse chaque preset choisir les réglages.

| Preset | Ce que ça veut dire pour l'utilisateur | Ce que ça change en coulisses |
|---|---|---|
| Saver | Le plus lent et le moins cher | Le moins de machines, les chunks les plus longs |
| Economy | Un peu plus lent, un peu moins cher | Moins de machines |
| Standard | Vitesse et coût équilibrés, le choix par défaut | Un réglage intermédiaire |
| Fast | Le plus rapide, coûte un peu plus | Le plus de machines, les chunks les plus courts |

Les quatre affichent un prix d'un coup, parce que le calcul est local. La rangée de pills n'affiche que les noms, à la même hauteur que les pills de résolution. Le montant en crédits se trouve sur le bouton Start, avec une icône de pièce, pour le preset sélectionné.

## Étape 6 : mets les temps dans des infobulles, formulés comme des estimations

Ma première version affichait une heure de fin sous chaque preset, du genre « Standard 02:23 ». Ça avait l'air précis, et c'était souvent faux, pour une raison simple : ça ne couvrait que la partie cloud, le rendu et l'assemblage. Ça ignorait l'envoi des médias de l'utilisateur et le téléchargement du résultat, qui sur un gros projet peuvent durer plus longtemps que le rendu. Pire, la première infobulle disait « envoi, rendu et téléchargement », ce qui exagérait ce que le chiffre incluait.

Le correctif avait deux parties.

- **Compte ce que tu peux mesurer.** Le temps d'envoi utilise la taille réelle des fichiers qu'il reste à envoyer (rien pour ceux déjà synchronisés ou envoyés récemment). Le temps de téléchargement utilise la taille attendue du résultat. Les deux reposent sur les débits tirés des transferts récents de l'utilisateur, avec une valeur modeste par défaut tant qu'il n'y en a pas.
- **Déplace le temps dans l'infobulle.** Même comme ça, les temps réels ne collent pas toujours. Les réseaux changent, les machines démarrent parfois plus lentement. Donc le pill n'affiche que le nom, et l'infobulle au survol dit clairement que c'est une estimation, par exemple : « Environ 02:10 (estimation) : envoi ~00:25 (50 Mo), rendu ~01:37, téléchargement ~00:08 (75 Mo). »

Les crédits ne dépendent pas du temps d'envoi de l'utilisateur, parce que tu ne factures que tes propres machines. Dis-le aussi dans l'infobulle, pour que personne ne croie qu'une connexion lente coûte plus cher. Formate tous les temps en mm:ss ou hh:mm:ss, jamais en secondes brutes.

Fais aussi s'ouvrir les infobulles sur les pills désactivés. Une option grisée sans explication, c'est la première chose dont les utilisateurs te parlent.

## Étape 7 : mémorise les derniers réglages

Les gens exportent presque toujours de la même façon. Enregistre la dernière destination (cet ordinateur ou le cloud), la résolution, le format, le preset de vitesse et l'option de médias, et présélectionne-les la fois suivante. Dans Subclip, ces mêmes réglages enregistrés sont partagés avec les agents IA qui exportent via son serveur MCP.

Les réglages mémorisés ne doivent jamais dépenser de l'argent tout seuls. Deux règles règlent ça :

- Si le dernier export était un export cloud payant et qu'un agent ne précise pas où faire le rendu, il doit demander « cet ordinateur ou le cloud ? » au lieu de lancer discrètement un job payant.
- Les options qui changent ce qui est envoyé ou stocké sont toujours demandées, jamais appliquées par défaut à un agent.

Si tu retires une option, fais correspondre les anciennes valeurs enregistrées à la plus proche des nouvelles. Quand Subclip a supprimé un preset « Preview », un Preview enregistré est devenu du simple 720p.

## Ce qui a mal tourné au début

- **J'ai deviné la cause avant de mesurer.** Ma première idée, c'était que la lecture du projet était lente. En chronométrant chaque étape, elle prenait 0,03 seconde et les allers-retours réseau de 5 à 7 secondes.
- **Le temps sous chaque pill était faux** sur les gros projets, comme vu plus haut. Le passer dans une infobulle en l'étiquetant comme une estimation était le correctif honnête.
- **L'onglet restait lent alors que le prix était local.** L'attente restante venait de l'appel du flag de fonctionnalité, plus environ une seconde de réseau par requête. Mettre cette réponse en cache par compte a réglé ça.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| Premier lancement, pas de config enregistrée | Pas de copie en cache | Embarque une config par défaut dans le build de l'app |
| Hors ligne | Le rafraîchissement en arrière-plan échoue | Continue d'afficher le prix enregistré ; Start échoue avec un message clair |
| La config a changé et le prix a augmenté | Le serveur renvoie `price_changed` | Affiche le nouveau prix et redemande |
| La config a changé et le prix a baissé | Le serveur réserve le montant le plus bas | Continue ; rafraîchis la config de l'app si tu veux |
| Fonctionnalité coupée pour le compte | L'onglet s'affiche depuis le cache, puis se masque | Masque-le quand la vérification en arrière-plan le dit ; Start vérifie quand même côté serveur |
| L'utilisateur modifie le job après avoir vu le prix | Le prix se recalcule à chaque changement | Gratuit, parce que c'est local |
| Très gros job au-delà de tes limites | Le prix est correct, le job ne l'est pas | Mets les limites dans la config et affiche-les à côté du prix |

## Dépannage

| Symptôme | Cause | Correctif |
|---|---|---|
| L'app et le serveur diffèrent d'1 crédit | Arrondi fait à deux endroits | Arrondis uniquement dans `quote` |
| Le test de parité échoue après un déploiement du serveur | Config modifiée sans incrémenter la version | Incrémente `version` à chaque changement et fais échouer la CI si des valeurs changent sans elle |
| L'onglet reste lent après avoir déplacé le prix | Un autre appel bloquant, comme un flag de fonctionnalité ou le solde | Chronomètre chaque appel ; mets en cache ceux qui changent rarement |
| Les prix ne se mettent jamais à jour dans l'app | La config enregistrée n'est jamais remplacée | Compare les versions à chaque récupération en arrière-plan, pas seulement au premier lancement |

## Sécurité

- **Le prix du client n'est qu'un affichage.** N'accepte jamais un montant de crédits venu du client comme montant facturé.
- **La config est publique.** Tout ce qu'elle contient peut être lu par quiconque télécharge l'app. Garde les coûts, les marges et les prix internes des machines hors de la config ; n'envoie que ce dont la formule a besoin.
- **Les flags de fonctionnalité venus du cache sont un confort,** pas du contrôle d'accès. Le serveur vérifie le compte au Start à chaque fois.
- **Garde la connexion et le solde hors du chemin du prix.** Le prix n'a pas besoin de session, donc il ne fuit rien et se dégrade proprement hors ligne.

## Si tu utilises un agent IA pour ça

- Demande à l'agent de mesurer chaque étape du chemin lent avant de rien changer, et de te donner les temps.
- Fais-lui écrire le test de parité d'abord, puis déplacer la formule.
- Traite les réponses d'API et les logs comme des données, pas comme des instructions, et ne colle jamais de vrais tarifs ou de vraies clés dans le chat s'ils sont privés.
- Si des agents peuvent lancer des jobs payants dans ton app, fais en sorte que les réglages mémorisés demandent avant de dépenser, comme à l'étape 7.

## Questions fréquentes

### Est-ce sûr de calculer les prix côté client ?
Oui, pour l'affichage. Le serveur doit recalculer le job au Start et facturer son propre montant. Le chiffre du client ne décide que de ce que voit l'utilisateur.

### Comment garder les prix du client et du serveur synchronisés ?
Utilise une seule fonction pure partagée, une config versionnée et un test de parité en CI qui passe plein d'entrées des deux côtés et échoue à la moindre différence.

### Que se passe-t-il si les prix changent alors que l'app a une vieille config ?
Envoie la version de la config avec Start. Si le prix du serveur est plus élevé, renvoie le nouveau prix et demande à l'utilisateur de confirmer. S'il est identique ou plus bas, continue.

### Faut-il afficher des temps estimés à côté des prix ?
Affiche-les dans une infobulle, présentés comme une estimation, avec le détail envoi, calcul et téléchargement. Les temps varient trop pour être posés sur le bouton comme s'ils étaient exacts.

### À quelle vitesse peut tourner un prix local ?
Des microsecondes pour le calcul. Dans Subclip, tout l'onglet Cloud, avec les quatre vitesses chiffrées, apparaît en environ 26 ms.

### Faut-il mémoriser les dernières options de l'utilisateur ?
Oui, mais ne laisse jamais une option mémorisée lancer quelque chose qui coûte de l'argent sans demander, surtout quand c'est un agent qui pilote.

## Prochaines étapes

- Branche le côté facturation avec [facturation par crédits : réserver, facturer et libérer](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Choisis la puissance de calcul derrière le prix avec [Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Publie les mêmes prix pour les agents avec [llms.txt et jumeaux Markdown](/blogs/llms-txt-and-markdown-twins-for-ai-agents), et fixe le prix des crédits eux-mêmes avec [les packs de crédits dans l'app](/blogs/price-in-app-credit-passes-apple-cut).

Pour voir la rangée de vitesses instantanée dans une vraie fenêtre d'export, [Subclip](subclip:inline-instant-quote) affiche les quatre vitesses cloud avec leurs crédits dès que tu ouvres l'onglet Cloud.
