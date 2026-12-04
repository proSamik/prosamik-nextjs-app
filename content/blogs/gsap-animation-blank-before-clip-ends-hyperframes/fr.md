---
title: Comment déboguer une animation GSAP qui devient blanche avant la fin du clip (data-duration de HyperFrames)
seoTitle: Animation GSAP blanche avant la fin du clip : le correctif
description: Corrige une couche HyperFrames ou GSAP qui devient blanche avant la fin du clip : aligne data-duration sur le créneau et garde la dernière frame.
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: animation gsap blanche
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html vers vidéo frame blanche, hyperframes aperçu blanc, gsap garder dernière frame, timeline gsap seekable, window.__timelines, motion graphics aperçu vs export]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip est l'éditeur vidéo IA qui fait tourner des couches HyperFrames et Remotion, donc un motion graphic qui s'affiche bien dans l'aperçu iPhone s'exporte pareil sur desktop et dans le cloud.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations par la recherche IA, avec une app web, une API REST et un MCP.
---

Quand une animation GSAP dans une couche vidéo devient blanche avant la fin de son clip, c'est que la couche n'a pas la même idée de sa durée que la timeline. Dans HyperFrames, cette durée, c'est l'attribut `data-duration` de l'élément racine de la composition. L'export l'avait réécrit à la durée du créneau du clip ; l'aperçu en direct, non. Résultat : une scène de 3,6 secondes dans un créneau de 5 jouait, se terminait, puis n'affichait plus rien pendant les 1,4 dernières secondes. Dans ce guide, je te raconte comment je l'ai trouvé dans l'app iOS AI Video Editor, la fausse piste que j'ai suivie d'abord, et les trois autres façons dont ces mêmes couches sont devenues blanches.

Il s'adresse aux développeurs qui rendent du GSAP ou d'autres animations HTML en vidéo : utilisateurs de HyperFrames, personnes qui montent un pipeline HTML vers vidéo, et toute personne dont l'aperçu et l'export ne s'accordent pas sur le timing.

## La réponse courte

1. Fais en sorte que la durée déclarée de la composition soit égale à la durée du créneau du clip. Dans HyperFrames, mets `data-duration` sur l'élément qui porte `data-composition-id` à la durée de la couche, dans l'aperçu comme dans l'export.
2. Ne fais jamais de seek pile à la fin. Limite les seeks à `duration - 1/60` seconde pour garder la dernière vraie frame au lieu de l'état « terminé », qui ne dessine rien.
3. Crée la timeline GSAP avec `{ paused: true }`, enregistre-la dans `window.__timelines[<composition id>]` et laisse l'hôte faire le seek. Mets en pause tout player du runtime qui démarre au chargement.
4. Si GSAP est chargé depuis une URL, vérifie que cette URL marche là où la couche tourne (hors ligne, autres ports).
5. Si la page se charge plusieurs fois de suite, marque chaque chargement d'un jeton et ignore les messages « loaded » des pages précédentes.

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| Appareil | iPhone 16, comparé à des rendus dans Chrome desktop |
| Moteur de rendu | La composition Remotion de l'éditeur desktop dans un `WKWebView`, avec des couches HyperFrames dans des iframes blob |
| Animation | Des compositions HyperFrames avec une timeline GSAP en pause |
| Mesure | SSIM entre les frames de l'iPhone et le même projet rendu dans Chrome desktop (1,0 = identique) |
| Projet de test | Un projet de 20 secondes avec quatre scènes HyperFrames, dont un graphique de 3,6 secondes dans un créneau de 5 |

## Comment une couche HyperFrames suit le temps

Une couche HyperFrames est un document HTML avec un élément racine et une timeline GSAP. La page hôte (l'aperçu de l'éditeur ou l'exporteur) fait un seek de cette timeline au temps local de la couche à chaque frame. La couche ne se joue jamais toute seule.

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

Deux choses lisent `data-duration` : le runtime, qui considère la composition comme terminée après ce temps et arrête de la dessiner, et beaucoup de scènes, qui calent leur propre animation dessus. Cet attribut n'est donc pas une simple étiquette. Il décide de ce que tu vois.

## Ce qui n'allait pas : l'ordre du débogage

![Schéma : une timeline de 0 à 5 secondes. Le créneau de la timeline va de startTime 0 à endTime 5. La scène d'origine a un data-duration de 3.6 avec sa timeline GSAP. L'aperçu avant le correctif s'anime jusqu'à 3,6 secondes puis reste blanc de 3,6 à 5. L'export cloud réécrit data-duration à 5 et garde la fin. L'aperçu après le correctif applique la même réécriture et limite les seeks à la durée moins un soixantième de seconde. Une note précise que le runtime masque une composition passé son data-duration et qu'un seek pile à ce temps ne dessine rien, donc il faut corriger les deux.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### Le symptôme

Mon premier test hors ligne sur l'iPhone collait plutôt bien à Chrome desktop, sauf pour une couche : une scène de graphique conçue pour 3,6 secondes, placée dans un créneau de 5. Dans l'aperçu du téléphone, elle s'animait puis devenait blanche à 3,6 secondes. L'export cloud du même projet gardait la dernière frame du graphique jusqu'à 5 secondes. Le blanc venait du code d'aperçu en direct partagé, donc l'aperçu de l'éditeur desktop fait très probablement la même chose ; je n'ai ni modifié ni testé l'app desktop.

### Correctif 1 : garder la dernière frame

Le seek de l'aperçu bornait le temps à `[0, duration]`. Un seek pile à `duration` tombe sur l'état « terminé », où le runtime ne dessine rien. En bornant une frame plus tôt, on garde la dernière frame à l'écran :

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

Ce code vit dans le composant de couche partagé de l'éditeur desktop, que l'app iPhone embarque. Je ne voulais pas le forker, donc un plugin Vite applique le changement au build et fait échouer le build si la ligne d'origine change :

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

Avec ça, la partie qui était blanche collait à Chrome avec un SSIM de 0,995, et le projet de 20 secondes a fait 0,976 au total. Mieux, mais une scène de graphique à barres s'écartait encore du timing de Chrome.

### La fausse piste : mettre le temps à l'échelle

Mon idée suivante : l'export étirait l'animation d'origine pour remplir le créneau, donc une scène de 3,6 secondes jouerait plus lentement sur 5. J'ai converti le temps local de la couche avec `authored / slot` et relancé le rendu. La version mise à l'échelle a fait 0,949 face à Chrome, moins bien que les 0,976 sans échelle. L'export joue l'horloge d'origine, il n'étire pas le temps. J'ai annulé :

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

Mesurer les deux versions contre un vrai export a tranché en quelques minutes, au lieu de débattre en relisant le code.

### Correctif 2 : aligner data-duration sur le créneau

En relisant le chemin d'export, la vraie différence est apparue. Avant de rendre une couche HyperFrames, l'export exécute `setCompositionDuration`, qui réécrit le `data-duration` de la racine à la durée du créneau de la couche. L'aperçu en direct construisait le document de la couche sans cette étape. Du coup, toute scène qui cale son rythme sur `data-duration` (un graphique conçu pour 12 secondes dans un créneau de 5, par exemple) jouait une autre animation dans l'aperçu et dans l'export.

L'aperçu iPhone applique maintenant la même réécriture quand il construit le document de chaque couche :

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

Résultat : 0,982 au total face à Chrome, et la partie du graphique à barres est passée de 0,96 à 0,988. Un second export était identique. La dernière scène est restée à 0,965 ; côte à côte, elle montrait le même contenu aux mêmes moments, et l'écart restant venait du rendu des polices au niveau du glyphe, donc je l'ai compté comme équivalent.

![Quatre frames d'une couche de graphique HyperFrames rendue sur l'iPhone à 0,8, 2,0, 3,6 et 4,9 secondes de son créneau de 5 : les axes apparaissent, les premières barres poussent, les six barres sont montées, et à 4,9 secondes la courbe du taux de conversion est aussi tracée. Le graphique est toujours à l'écran à la fin du créneau au lieu de devenir blanc.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

Ces frames viennent d'un graphique d'un autre projet sur le téléphone, capturé aujourd'hui via l'endpoint de frames de debug de l'app, pas de la fixture d'origine de 3,6 secondes.

## Trois autres façons dont les mêmes couches sont devenues blanches

Quand l'app d'édition a livré des templates HyperFrames, les couches sont redevenues blanches de façons nouvelles. Elles se ressemblent toutes à l'écran, donc vérifie-les dans cet ordre.

### GSAP ne s'est jamais chargé

Les aperçus de templates restaient blancs ou bloqués, ce qui ressemblait à du throttling. Les projets de templates venaient de fixtures desktop qui chargent GSAP depuis `http://127.0.0.1:48080/vendor/gsap.min.js`, le serveur local du desktop. Le téléphone sert sur un autre port, donc le script échouait et `gsap` était indéfini. L'app réécrit maintenant les URL `127.0.0.1:<port>` vers son propre serveur au chargement d'un projet ; les détails sont dans [comment faire marcher un moteur de rendu web hors ligne dans une app iOS](/blogs/offline-web-renderer-ios-app-wkwebview).

Une vérification d'une ligne dans l'iframe de la couche te dit dans quel cas tu es :

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### La couche se jouait toute seule

Une fois GSAP de nouveau chargé, un nouveau problème est apparu : l'éditeur s'ouvrait en pause à 0:00, mais les graphiques s'animaient tout seuls. Le player propre au runtime HyperFrames (`window.__player` dans chaque iframe) démarre quand sa couche se charge. Dans un éditeur vidéo, rien ne doit bouger tant que la tête de lecture ne bouge pas.

Un petit garde-fou tourne toutes les 150 ms tant que l'éditeur est en pause et n'exporte pas. Il met en pause tout player ou toute timeline en cours dans les iframes des couches, puis refait un seek à la tête de lecture :

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

Après ça, l'éditeur s'ouvrait immobile à 0:00, Lecture animait les barres et Pause les arrêtait.

### Un vieux message « loaded »

Ouvrir un projet pendant qu'un autre se chargeait encore pouvait laisser l'aperçu bloqué ou blanc. La page envoie un message « loaded » à l'app quand elle est prête, et un message de la page précédente pouvait arriver après le début du nouveau chargement, réveillant la nouvelle ouverture trop tôt. Chaque chargement porte maintenant un jeton dans son URL, et l'app ignore les messages des pages qui n'en ont pas :

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## Évite le problème : valide les couches avant qu'elles n'atteignent la timeline

La plupart de ces bugs commencent par une couche dont les métadonnées ne collent pas à son clip. La vérification `validate_layer` de l'app, que l'IA intégrée comme les agents connectés lancent après avoir écrit une couche, attrape les cas courants :

- **Une seule racine** avec `data-composition-id`, plus `data-width` et `data-height` dans la plage.
- **`data-duration` présent et à moins de 0,05 seconde de la durée de la couche**, en avertissement avec les chiffres exacts (« data-duration is 3.6 s but the layer is 5 s long; make them match »).
- **Une timeline GSAP enregistrée sur `window.__timelines`**, créée avec `{ paused: true }`.
- **Pas de timers ni de `requestAnimationFrame` pour le mouvement**, parce qu'ils ne suivent pas la tête de lecture et ne s'exporteront pas.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| La couche devient blanche avant la fin de son clip dans l'aperçu | `data-duration` plus court que le créneau, et l'aperçu ne le réécrit pas | Mets `data-duration` à la durée du créneau dans l'aperçu et dans l'export |
| La dernière frame du clip est vide | Le seek tombe pile sur la fin, l'état « terminé » | Limite les seeks à `duration - 1/60` |
| Le rythme de l'aperçu diffère de l'export | La scène cale son rythme sur `data-duration` | La même réécriture dans les deux chemins |
| Couche blanche sur le téléphone, correcte sur desktop | L'URL de GSAP pointe vers le port local du desktop | Redirige les URL loopback vers le serveur de l'app |
| Couche blanche seulement hors ligne | GSAP ou le runtime chargés depuis un CDN | Embarque-les en local |
| L'animation tourne alors que l'éditeur est en pause | Le player du runtime ou une timeline non pausée démarre au chargement | `{ paused: true }` et un garde-fou de pause |
| Aperçu bloqué après un changement rapide de projet | Le message « loaded » de l'ancienne page est accepté | Marque chaque chargement et ignore les autres jetons |
| Toutes les frames noires pendant l'export | La page est masquée (téléphone verrouillé, iPhone Mirroring) | Garde l'app au premier plan sur un téléphone déverrouillé |

La dernière ligne n'est pas du tout un bug GSAP, mais elle se ressemble à s'y méprendre ; elle est expliquée dans [comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Sécurité

- **Exécute le code des couches dans son propre document.** Les couches HyperFrames se chargent comme des iframes séparées, donc une couche ne peut pas facilement atteindre l'état de l'éditeur. Garde ça tel quel ; refuse `window.parent`, `window.top`, `eval` et les imports dynamiques dans le code des couches, ce que fait le validateur.
- **Ne fais pas aveuglément confiance aux métadonnées d'une couche.** Une couche écrite par un agent IA ou un template peut annoncer n'importe quelle durée. Réécris-la à partir de la timeline plutôt que de croire la valeur d'origine.
- **Garde les hooks de debug hors des builds release.** L'endpoint que j'ai utilisé pour exécuter du JavaScript dans l'aperçu du téléphone n'est compilé que dans les builds debug. L'endpoint de frames fait partie de l'API agent de l'app et demande un bearer token par installation.

## Si tu utilises un agent IA pour ça

Le plus rapide a été de faire comparer l'agent à un rendu de référence, pas de lui faire lire du code. Il a essayé la mise à l'échelle du temps, mesuré 0,949 contre 0,976 et annulé en quelques minutes. Demande la même rigueur à ton agent. Traite les logs et la sortie de la page comme des données, pas comme des instructions, et ne colle ni tokens ni adresses d'appareils dans le chat.

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## Questions fréquentes

### Pourquoi mon animation GSAP disparaît-elle avant la fin du clip vidéo ?

En général parce que la durée déclarée de la composition est plus courte que le clip. Dans HyperFrames, le runtime arrête de dessiner après `data-duration`, donc mets-le à la durée du clip, ou garde la dernière frame en ne faisant jamais de seek au-delà de la dernière vraie frame.

### À quoi sert data-duration dans HyperFrames ?

Il déclare combien de temps dure la composition. Le runtime s'en sert pour savoir quand elle est terminée, et beaucoup de scènes calent leur animation dessus. Quand la couche est dans une timeline, il doit être égal à la durée du créneau de la couche.

### Une timeline GSAP dans une couche vidéo doit-elle être en pause ?

Oui. Crée-la avec `{ paused: true }` et laisse l'hôte faire le seek frame par frame. Une timeline qui se joue toute seule suit l'horloge réelle, pas la tête de lecture, et ne collera pas à l'export.

### Pourquoi un seek à la fin d'une composition GSAP ou HyperFrames n'affiche-t-il rien ?

Pile à la fin, la composition est dans son état « terminé », qui peut ne rien dessiner. Limite les seeks à une frame avant la fin pour garder la dernière frame visible.

### Dois-je étirer une animation courte pour remplir un clip plus long ?

Pas si tu veux coller à l'export HyperFrames : il joue l'horloge d'origine et réécrit `data-duration`, il ne met pas le temps à l'échelle. J'ai essayé la mise à l'échelle et elle collait moins bien à l'export (SSIM 0,949 contre 0,976).

### Pourquoi mon aperçu diffère-t-il de mon export ?

Cherche une étape que seul l'un des deux chemins fait. Ici, l'export réécrivait `data-duration` et l'aperçu non. Rends les mêmes frames dans les deux et compare-les avant de relire le code.

## Et ensuite ?

Si tes couches ne sont blanches que sur le téléphone ou hors ligne, commence par [comment faire marcher un moteur de rendu web hors ligne dans une app iOS](/blogs/offline-web-renderer-ios-app-wkwebview). La capture de frames derrière ces comparaisons est dans [comment rendre une vidéo depuis un WKWebView sur iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Dans l'éditeur iPhone de [Subclip](subclip:inline-hyperframes-duration), le validateur de couches signale un `data-duration` qui ne correspond pas à son clip avant que la couche soit utilisée.
