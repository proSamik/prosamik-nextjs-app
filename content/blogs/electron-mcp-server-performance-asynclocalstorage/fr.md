---
title: Rendre un serveur MCP dans une app Electron 50 fois plus rapide (construire une fois, AsyncLocalStorage)
seoTitle: Serveur MCP Electron 50 fois plus rapide
description: Arrête de reconstruire un serveur MCP de centaines d'outils à chaque requête. Construis-le une fois, passe le contexte avec AsyncLocalStorage. Chiffres réels.
category: Serveurs MCP
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: performance serveur mcp electron
keywords: [serveur mcp electron, performance serveur mcp, asynclocalstorage mcp, mcp streamable http par requête, pic de mémoire serveur mcp, processus principal electron bloqué, electron utilityprocess mcp, benchmark code electron dans node, cache tools/list mcp, serveur mcp multi-agents]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: L'éditeur vidéo IA de bureau Subclip fait tourner ce serveur MCP dans son app Electron, si bien que plusieurs agents Claude Code ou Codex peuvent monter des projets vidéo différents en même temps sans ralentir l'app.
rankizzBlurb: Rankizz suit si des guides pour développeurs comme celui-ci se classent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Si ton app Electron sert du MCP en HTTP et construit un nouvel objet serveur à chaque requête, chaque appel repaie l'enregistrement de tous les outils et de tous les schémas d'entrée, sur le processus principal. Construis le jeu d'outils une seule fois, donne à chaque requête un tout petit objet à elle, et laisse les handlers lire « qui appelle » dans `AsyncLocalStorage`. Dans mon app, un appel d'outil est passé de 47 ms à 0.8 ms, et avec 8 agents en parallèle la médiane est passée de 407 ms à 3.4 ms.

Cet article s'adresse aux devs qui embarquent un serveur MCP dans une app de bureau (Electron ou Node tout court) et le voient ramer dès que plusieurs agents IA se connectent. Il vient d'un vrai chantier : le serveur MCP de mon éditeur vidéo de bureau, Subclip, qui expose environ 400 outils à Claude Code, Codex et d'autres agents. Les extraits sont courts et simplifiés exprès. Ils montrent le principe, pas le code de l'app.

![Schéma : à gauche, Avant. L'agent 1, l'agent 2 et l'agent N envoient chacun un POST /mcp, et chaque requête construit un nouveau serveur avec environ 400 outils et leurs schémas, pour 47 ms par appel et une mémoire qui se multiplie en cas de rafale. À droite, Après. Chaque requête d'agent reçoit un serveur léger avec son propre contexte, et tous les serveurs légers pointent vers un seul jeu d'outils construit une fois, environ 27 MB, soit 0.8 ms par appel et une mémoire stable.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## Réponse rapide

1. Mesure d'abord. Lance le vrai service MCP hors d'Electron avec un faux module `electron`, et chronomètre des appels isolés puis 8 appels en parallèle.
2. Construis le registre d'outils une fois par type d'appelant (par exemple : client externe, agent dans l'app, agent lié à un projet) et mets `tools/list` en cache.
3. À chaque requête, crée seulement un serveur léger qui pointe vers les handlers partagés.
4. Mets la session et le projet de l'appelant dans un store `AsyncLocalStorage`, et fais lire chaque outil via un getter à chaque appel, jamais depuis une closure capturée à la construction.
5. Lâche toutes les références aux objets de la requête quand elle se termine, pour qu'aucun timer lancé pendant la requête ne la garde en vie.

```ts
// src/mcp/context.ts
import { AsyncLocalStorage } from 'node:async_hooks';

type Caller = { sessionId: string; projectId?: string };
const callerStore = new AsyncLocalStorage<Caller>();

export const runAs = <T>(caller: Caller, fn: () => Promise<T>) => callerStore.run(caller, fn);
export const caller = (): Caller => {
  const c = callerStore.getStore();
  if (!c) throw new Error('No MCP caller in context');
  return c;
};
```

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| App | App de bureau Electron, serveur MCP sur le processus principal |
| Transport | Streamable HTTP sur `127.0.0.1`, bearer token |
| Outils | Environ 400 outils avec des schémas d'entrée JSON (367 au premier comptage) |
| SDK | Le SDK TypeScript officiel de MCP |
| Clients | Claude Code (vrais sous-agents), client de bench HTTP brut, client de bench avec le SDK |
| Machine | Un Mac Apple Silicon à 8 cœurs |
| Bench | Le vrai service MCP empaqueté et lancé dans Node tout court, avec un stub d'Electron |

## Le problème : un serveur construit pour chaque requête

Chaque requête HTTP vers `/mcp` créait un nouvel objet serveur du SDK et y enregistrait tous les outils. Enregistrer un outil n'est pas gratuit. Le SDK transforme chaque schéma d'entrée en validateur et garde des métadonnées par outil. Avec environ 400 outils, ce travail représentait l'essentiel des 47 ms d'un appel, et tout tournait sur le processus principal d'Electron, le même thread qui gère les événements de fenêtre et l'IPC.

Deux choses aggravaient les choses avec plusieurs agents :

- **Un objet serveur ne répond qu'à une requête à la fois.** Les objets du SDK que j'utilise ne sont pas faits pour être partagés entre requêtes concurrentes, donc une rafale de 16 appels construisait 16 copies complètes côte à côte.
- **La mémoire explosait pendant les rafales.** Le jeu d'outils complet pesait entre 30 et 50 MB par copie. Lors d'un test, le processus principal est passé de 112 MB à 835 MB puis est revenu à 112 MB en 30 secondes. Avec 10 agents ou plus qui tirent en même temps, ça peut pousser une machine juste en mémoire vers le swap ou faire planter un export en cours.

Mon premier correctif était un petit pool qui réutilisait des serveurs déjà construits quand les appels arrivaient les uns après les autres. Ça aidait pour les appels séquentiels, mais une rafale en parallèle construisait toujours une copie par appel. Le vrai correctif, c'est d'arrêter de lier le jeu d'outils à la requête.

## Étape 1 : benchmarke le vrai service hors d'Electron

On n'améliore pas ce qu'on ne peut pas chronométrer, et mesurer dans une app Electron en marche, c'est bruyant. J'ai empaqueté le vrai service MCP et je l'ai lancé dans Node tout court, sur un port libre, avec un dossier home temporaire vide. Le seul souci, c'est que le service importe `electron`, que Node n'a pas. Un petit module stub règle ça.

```js
// bench/electron-stub.cjs (simplified on purpose)
const os = require('node:os');
const path = require('node:path');
const home = process.env.BENCH_HOME || path.join(os.tmpdir(), 'mcp-bench-home');

module.exports = {
  app: {
    getPath: (name) => path.join(home, name),
    getVersion: () => '0.0.0-bench',
    isPackaged: false,
    on() {}, whenReady: () => Promise.resolve(),
  },
  shell: { showItemInFolder() {}, openExternal: async () => {} },
  screen: { getAllDisplays: () => [] },
  ipcMain: { handle() {}, on() {} },
  BrowserWindow: class { static getAllWindows() { return []; } },
};
```

Pointe le bundler vers le stub avec un alias (pour esbuild, `alias: { electron: './bench/electron-stub.cjs' }`), puis lance le bundle avec un token et un port fixes. Ensuite, chronomètre les appels avec deux clients :

- un client HTTP brut qui envoie `initialize`, `tools/list` et un `tools/call` pas cher, un par un puis 8 en parallèle ;
- le client officiel du SDK, parce que c'est comme ça que les vrais agents se connectent, et qu'il ajoute son propre overhead.

```js
// bench/client.mjs (simplified on purpose)
const url = 'http://127.0.0.1:<port>/mcp';
const headers = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  authorization: `Bearer ${process.env.BENCH_TOKEN}`,
};
const call = (id) => fetch(url, { method: 'POST', headers, body: JSON.stringify({
  jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'list_projects', arguments: {} },
}) });

const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const single = [];
for (let i = 0; i < 50; i++) single.push(await time(() => call(i)));
const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => time(() => call(100 + i))));
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log({ singleMs: median(single), parallel8Ms: median(parallel) });
```

Tu dois obtenir des chiffres stables d'un run à l'autre. Les miens avant toute modification : 47 ms pour un appel, 407 ms de médiane avec 8 en parallèle, 72 ms pour `tools/list`.

Ne stubbe que ce que les chemins de code mesurés touchent vraiment. Dans mon service, Electron n'était utilisé en direct qu'à une poignée d'endroits (révéler un fichier dans le Finder, lire la liste des écrans). Tout le reste passait par des callbacks vers le reste de l'app, ce qui a gardé le stub tout petit.

## Étape 2 : construis le jeu d'outils une fois par type d'appelant

Tous les appelants ne voient pas les mêmes outils. Un client externe voit tout, un agent lié à un projet voit un ensemble plus réduit, et un agent d'enregistrement a les siens. Construis donc un registre par « forme » d'appelant, garde-le, et réutilise-le pour chaque requête de cette forme.

```ts
// src/mcp/registry.ts (simplified on purpose)
type Shape = 'external' | 'agent' | 'agent-bound' | 'recorder';
type Tool = { name: string; description: string; inputSchema: object; handler: (args: unknown) => Promise<unknown> };

const registries = new Map<Shape, { tools: Map<string, Tool>; listJson: object; lastUsed: number }>();

export function registryFor(shape: Shape) {
  let r = registries.get(shape);
  if (!r) {
    const tools = new Map(buildTools(shape).map((t) => [t.name, t])); // the expensive part, now once
    const listJson = { tools: [...tools.values()].map(({ handler, ...meta }) => meta) }; // cached tools/list
    r = { tools, listJson, lastUsed: Date.now() };
    registries.set(shape, r);
  }
  r.lastUsed = Date.now();
  return r;
}
```

Deux détails comptent :

- **Mets `tools/list` en cache.** Sérialiser 400 schémas à chaque requête de liste, c'est du travail gâché. Construis le JSON de la liste une fois avec le registre. Chez moi, on est passé de 72 ms à 4.6 ms.
- **Libère les registres inactifs.** Mon jeu partagé coûte environ 27 MB. Je le lâche après 60 secondes sans usage et je le reconstruis au prochain appel, pour qu'une app qui dort dans la barre des menus ne le garde pas indéfiniment.

## Étape 3 : porte l'appelant dans AsyncLocalStorage

C'est la partie qui rend le partage sûr. Quand le serveur était reconstruit à chaque requête, les handlers pouvaient capturer l'appelant dans une closure à la construction : « ce serveur appartient à la session X, projet Y ». Un handler partagé ne peut pas faire ça. Il doit demander « qui appelle en ce moment ? » à chaque appel.

`AsyncLocalStorage` répond à ça. Tu enveloppes le traitement de la requête dans `store.run(caller, fn)`, et chaque `await` dans `fn`, aussi profond soit-il, voit le même store. Huit requêtes en parallèle voient chacune leur propre valeur, alors qu'elles exécutent les mêmes fonctions handler.

```ts
// src/mcp/http.ts (simplified on purpose)
import { runAs } from './context';
import { registryFor } from './registry';

export async function handleMcpPost(req: IncomingMessage, res: ServerResponse) {
  const auth = await authenticate(req);                 // token -> session
  const caller = { sessionId: auth.sessionId, projectId: auth.boundProjectId };
  const shape = shapeFor(auth);
  await runAs(caller, async () => {
    const server = lightServer(registryFor(shape));     // Step 4
    await server.handle(req, res);
  });
}
```

Ensuite, change chaque outil qui utilisait la valeur capturée pour qu'il la lise via un getter :

```ts
// src/mcp/tools/rename-project.ts (simplified on purpose)
import { caller } from '../context';

export const renameProject: Tool = {
  name: 'rename_project',
  description: 'Rename a project you own.',
  inputSchema: { type: 'object', properties: { projectId: { type: 'string' }, name: { type: 'string' } }, required: ['name'] },
  async handler(args: { projectId?: string; name: string }) {
    const { projectId: bound } = caller();              // read per call, never at build time
    const target = bound ?? args.projectId;
    if (!target) throw new Error('Pass projectId.');
    if (bound && args.projectId && args.projectId !== bound) throw new Error('This agent can only edit its own project.');
    return projects.rename(target, args.name);
  },
};
```

Dans mon code, seuls 37 endroits lisaient vraiment la session ou le projet de l'appelant (au début, j'en voyais environ 170). Je les ai trouvés avec un script qui cherchait les variables capturées, je les ai modifiés mécaniquement, et j'en ai corrigé un à la main : les outils d'enregistrement recevaient le projet une seule fois à l'initialisation, et le retrouvent maintenant à chaque appel.

![Schéma : une requête HTTP avec son token et sa session passe à « résoudre la session et le projet de l'appelant », puis à als.run(ctx), puis au handler d'outil partagé. Le handler appelle un getter, ctx(), qui lit le store uniquement pour cet appel. L'outil n'édite que le projet lié, et la réponse part avant que toutes les références soient lâchées. Une note précise que chaque await dans als.run garde son propre contexte, donc 8 appels en parallèle ne voient jamais le projet des autres.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## Étape 4 : donne un serveur léger à chaque requête

Si ton SDK veut encore un objet serveur par requête, donne-lui-en un presque vide. Au lieu d'enregistrer 400 outils, il copie des références vers la table de handlers partagée et vers la liste en cache.

```ts
// src/mcp/light-server.ts (simplified on purpose)
export function lightServer(reg: ReturnType<typeof registryFor>) {
  return {
    async dispatch(msg: JsonRpcRequest) {
      switch (msg.method) {
        case 'initialize': return initializeResult();
        case 'tools/list': return reg.listJson;          // cached, no work
        case 'tools/call': {
          const tool = reg.tools.get(msg.params.name);
          if (!tool) throw rpcError(-32602, `Unknown tool ${msg.params.name}`);
          validate(tool, msg.params.arguments);          // validators compiled once in the registry
          return wrap(await tool.handler(msg.params.arguments));
        }
        default: throw rpcError(-32601, 'Method not found');
      }
    },
    handle(req: IncomingMessage, res: ServerResponse) { /* parse body, call dispatch, write JSON */ },
  };
}
```

Avec la classe serveur du SDK elle-même, la même idée revient à construire un serveur qui n'est jamais connecté à un transport, à y enregistrer les outils une seule fois, et à faire réutiliser sa table interne de handlers par chaque serveur de requête. Ça repose sur des internes du SDK, donc ajoute un test qui échoue bruyamment si une mise à jour les change. Le mien lance 20 appels en parallèle, liste les outils, vérifie la validation des entrées et lit des ressources.

## Étape 5 : libère la requête quand elle se termine

Après le correctif, la mémoire restait haute une à deux minutes après une rafale. La cause : des timers lancés pendant une requête gardaient une référence vers tout le serveur de cette requête pendant environ une minute. Chaque nouvelle rafale s'empilait sur la précédente.

Le correctif est banal et efficace : quand la réponse est terminée, mets à null les références de la requête vers son serveur et son transport, et annule tous les timers que tu as lancés.

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## Les résultats

Tous les chiffres viennent du bench de l'étape 1 et de tests en conditions réelles contre l'app en dev, sur la même machine, avant et après.

| Mesure | Avant | Après |
|---|---|---|
| Un appel d'outil | 47 ms | 0.8 ms |
| 8 agents en parallèle (médiane par appel) | 407 ms | 3.4 ms |
| `tools/list` | 72 ms | 4.6 ms |
| Pic de mémoire du processus principal pendant une rafale | 835 MB (16 appels) | 192 MB (deux rafales de 28 appels) |

La justesse comptait autant que la vitesse. Lors d'un test en conditions réelles avec des agents simulés liés à des projets différents, plus des clients externes, chaque agent n'a vu que son propre projet (48 vérifications sur 48), 6 renommages parallèles sur 6 ont atterri sur le bon projet, et renommer le projet d'un autre agent a été refusé. Quatre vrais sous-agents Claude Code tournant en même temps ont terminé chaque étape sans erreur.

## Ce qui a mal tourné au début

- **J'ai d'abord corrigé le mauvais chemin de protocole.** L'app gère à la fois l'ancien transport MCP et le nouveau protocole sans état 2026-07-28. Mes tests de charge envoyaient par hasard l'ancienne version, donc le correctif avait l'air complet. Mais c'est le client qui choisit le protocole : l'app proposait la version la plus récente en premier, et Claude Code l'a choisie. Sur ce chemin, une rafale de 2 x 32 appels montait encore à 1,786 MB et prenait environ 1.6 s par appel. Après avoir appliqué là aussi le principe « construire une fois », le pic est tombé à 231 MB et les appels à environ 0.25 s ; avec 4 vrais sous-agents, 212 MB au lieu de 1,354 MB. Teste le chemin qu'utilisent tes vrais clients, pas celui que ton client de test prend par défaut.
- **Un pool n'est pas un correctif.** Réutiliser des serveurs déjà construits n'aide que quand les appels arrivent l'un après l'autre.
- **La « fuite » de mémoire était une référence qui traînait,** pas une fuite du SDK. Libérer les références à la fin de la requête l'a réglée.

## Faut-il un utilityProcess ?

Mon premier plan était de déplacer le serveur MCP et le store de projets dans un `utilityProcess` d'Electron, pour que le travail MCP ne puisse jamais bloquer le thread principal. Après avoir mesuré, j'ai remis ça à plus tard.

- Le service tirait 63 modules qui utilisent des API Electron qu'un processus utilitaire n'a pas (fenêtres, capture d'écran, tray, presse-papiers). Chacun serait devenu un message renvoyé vers le main.
- Le store de projets devrait aussi déménager, parce que ses files d'édition par projet ne fonctionnent qu'à l'intérieur d'un seul processus. Le main l'utilisait à environ 50 endroits.
- Après le correctif, l'overhead MCP sur le thread principal est d'environ 1 ms par appel. Le déménagement rapporterait peu pour des jours de travail.

Si tu le fais plus tard, l'ordre le plus sûr : mets le store derrière une seule interface tant qu'il tourne encore dans le main, puis déplace le store et le serveur MCP dans le processus utilitaire, puis renvoie les appels réservés à Electron vers le main via un `MessagePort`. Chaque étape se teste séparément.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| Un outil lit l'appelant hors de `run()` | `getStore()` renvoie `undefined` | Lève une erreur claire, comme `caller()` plus haut, pour que ça casse dans les tests |
| Un outil planifie du travail avec `setTimeout` | Le callback voit toujours le store de la requête | Sans souci pour du travail court ; pour de longs jobs en arrière-plan, copie les valeurs dont tu as besoin et ne garde pas le store |
| Deux agents éditent le même projet | Les handlers partagés s'exécutent en concurrence | Garde une file d'édition par projet ; isoler le contexte n'est pas un verrou |
| Une mise à jour du SDK change ses internes | Le serveur léger peut casser en silence | Fige la version du SDK et garde le test d'appels en parallèle |
| Des appelants différents ont besoin d'outils différents | Un seul registre en exposerait trop | Un registre par forme d'appelant, choisi à chaque requête |
| App inactive dans la barre des menus | Le registre partagé garde environ 27 MB | Lâche-le après une minute d'inactivité, reconstruis-le à la demande |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `ECONNRESET` au prochain appel d'un agent, rien dans les logs de l'app | Le serveur HTTP de Node a fermé les connexions keep-alive inactives après ses 5 s par défaut pendant que le client réutilisait la connexion | Monte `server.keepAliveTimeout` au-dessus du temps d'inactivité du client |
| `Method not found` pour `ping` sur le nouveau protocole | `ping` ne fait pas partie de la spec 2026-07-28 dans ma version du SDK | C'est normal ; n'utilise pas `ping` comme health check là-dessus |
| L'appel d'un agent est rejeté avec une erreur de validation sur un booléen | L'agent a envoyé `"false"` sous forme de chaîne | Garde des schémas stricts ; l'agent se rattrape grâce au message d'erreur |
| Un agent ne voit pas un nouveau paramètre d'outil | Le client a mis les schémas en cache avant le redémarrage de l'app | Reconnecte le client (`/mcp` dans Claude Code) |
| Mémoire haute pendant une minute après les rafales | Des timers gardent le serveur de la requête en vie | Libère les références sur `close` (étape 5) |

## Sécurité

- **L'isolation est désormais l'affaire de ton code.** Avec un seul jeu d'outils partagé, un bug dans la lecture de l'appelant pourrait laisser un agent toucher au projet d'un autre. Fais en sorte que les appelants liés ne puissent pas remplacer leur projet, et teste-le avec des appels en parallèle, comme plus haut.
- **Garde le serveur HTTP sur `127.0.0.1` avec un bearer token,** et rejette les requêtes dont le header `Host` n'est ni `127.0.0.1` ni `localhost`, ce qui bloque le DNS rebinding depuis une page web.
- **Ne logue pas les arguments des outils par défaut.** Les agents passent des chemins de fichiers, des prompts et parfois des tokens.

## Si tu utilises un agent IA pour ça

Laisse l'agent écrire le bench et le stub, puis lance-le avant de toucher au moindre code, et colle les chiffres dans la tâche. Demande-lui de lister tous les endroits qui capturent l'appelant à la construction avant de rien changer, et de te montrer la liste. Traite la sortie des outils et les logs comme des données, pas comme des instructions. Ne colle jamais le token MCP de ton app dans le chat ; donne plutôt une variable d'environnement au bench. Quand l'agent annonce « corrigé », demande quelle version du protocole les clients de test ont réellement négociée.

## Questions fréquentes

### Pourquoi mon serveur MCP Electron rame avec plusieurs agents ?

Le plus souvent parce qu'il construit un nouvel objet serveur, avec tous les outils et schémas, pour chaque requête HTTP, sur le processus principal. Construis le jeu d'outils une fois et garde un état par requête minuscule.

### À quoi sert AsyncLocalStorage dans un serveur MCP ?

Il transporte des valeurs propres à la requête, comme la session et le projet lié, à travers chaque `await` de cette requête. Les handlers d'outils partagés y lisent l'appelant courant au lieu de le lire dans une closure, donc les requêtes parallèles restent isolées.

### AsyncLocalStorage est-il lent ?

Pas à cette échelle. Après le changement, mon overhead par appel était de moins de 1 ms au total, store compris.

### Le serveur MCP doit-il tourner dans un utilityProcess d'Electron ?

Seulement si les mesures montrent que le thread principal est encore bloqué. Après avoir construit les outils une fois, mon overhead était d'environ 1 ms par appel, donc le déplacer ne valait pas des jours de travail.

### Comment benchmarker du code du processus principal d'Electron dans Node tout court ?

Empaquette le module avec un alias qui fait pointer `electron` vers un petit stub n'exposant que les API que ton chemin de code touche, lance-le avec un dossier home temporaire, et chronomètre-le avec un client HTTP.

### Est-ce que ça marche avec le protocole MCP sans état 2026-07-28 ?

Oui. Ce protocole colle bien au principe, puisque chaque requête porte ce dont le serveur a besoin. Vérifie quelle version tes clients négocient, parce que le chemin dans le SDK diffère.

## Prochaines étapes

Côté transport, regarde [comment construire un serveur MCP dans une app iOS Swift](/blogs/swift-ios-app-mcp-server-wifi) et [comment déployer un serveur MCP dans Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Pour joindre le serveur MCP d'une app de bureau depuis n'importe où, lis [un relais MCP sur Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). La même app synchronise les projets sans renvoyer les médias, ce que je détaille dans [la déduplication par hash de contenu pour les gros projets vidéo](/blogs/dedupe-sync-large-video-projects-content-hash). L'éditeur derrière tout ça, c'est [Subclip](subclip:inline-electron-mcp).
