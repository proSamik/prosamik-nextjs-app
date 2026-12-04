---
title: Comment distribuer ton app Mac avec Homebrew (ton propre tap et le cask officiel)
seoTitle: Distribuer une app Mac avec Homebrew Cask et un tap
description: Publie ton app Mac sur Homebrew avec ton propre tap, mets à jour la version et le sha256 du cask depuis ton script de release et passe la review officielle.
category: Outils pour développeurs
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask pour app mac
keywords: [homebrew tap, créer un homebrew cask, brew install cask sa propre app, pull request homebrew-cask, brew audit new cask, brew trust tap, mettre à jour sha256 homebrew cask, homebrew livecheck electron_builder, notoriété homebrew, homebrew cask binary stanza]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: L'éditeur vidéo de bureau Subclip s'installe sur macOS via son propre tap Homebrew, et son script de release met le cask à jour à chaque version.
rankizzBlurb: Rankizz suit si tes guides pour développeurs se classent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Tu peux distribuer une app Mac sur Homebrew de deux façons : ton propre tap, en ligne dès que tu pousses un fichier sur GitHub, ou le dépôt officiel `homebrew-cask`, qui demande une pull request et une review. Ce guide couvre les deux. Tu repars avec un fichier cask qui fonctionne, une étape de script de release qui met à jour la version et le sha256 à chaque sortie, les commandes d'installation exactes pour le Homebrew actuel et ce que vérifie la review officielle.

Il est écrit à partir d'un vrai projet. Mon éditeur vidéo de bureau, Subclip, est distribué via un tap public sur [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap), et j'ai soumis la même app à la liste officielle des casks. Le tap fonctionne. La soumission officielle a passé tous les contrôles automatiques, puis elle s'est arrêtée à la review de notoriété, que j'explique plus bas. Les extraits utilisent des noms factices (`my-app`, `downloads.example.com`).

![Schéma : le script de release envoie un .dmg versionné et notarisé sur le serveur de téléchargement, vérifie qu'il est public, calcule son sha256, puis clone le dépôt du tap, réécrit les lignes version et sha256 de Casks/my-app.rb et pousse. Un utilisateur lance brew tap, brew trust et brew install, et Homebrew télécharge le .dmg depuis l'URL versionnée, vérifie le sha256 et installe l'app dans /Applications. Un chemin séparé montre une pull request vers Homebrew/homebrew-cask qui passe par des contrôles automatiques puis une review des mainteneurs.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## La réponse courte

1. Crée un dépôt GitHub public nommé `homebrew-tap` sous ton compte ou ton organisation. Homebrew retire le préfixe `homebrew-`, donc les utilisateurs l'ajoutent avec `<owner>/tap`.
2. Ajoute `Casks/my-app.rb` avec `version`, `sha256`, une `url` versionnée, `name`, `desc`, `homepage`, `app` et un bloc `livecheck`.
3. Vérifie-le avec `brew style` et `brew audit --cask --online --strict`, puis installe-le toi-même une fois.
4. Dans ton script de release, une fois le nouveau `.dmg` public, réécris les lignes `version` et `sha256` et pousse le tap.
5. Donne les trois commandes aux utilisateurs. Sur le Homebrew actuel, un tap tiers doit être ajouté et approuvé explicitement :

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Machine | Mac Apple silicon |
| Homebrew | 7.0.16 (la version qui a `brew trust`) |
| App | App Electron, `.dmg` arm64, signée Developer ID et notarisée |
| Hébergement des téléchargements | Un CDN devant du stockage objet, avec des chemins versionnés comme `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| Flux de mise à jour | `latest-mac.yml` d'electron-updater |
| Test Linux | Un conteneur Docker jetable `homebrew/brew` sur une machine Linux |
| Tap | Dépôt GitHub public, un seul fichier cask, poussé directement par le script de release |

## Tap ou cask officiel : lequel choisir

| | Ton propre tap | homebrew-cask officiel |
|---|---|---|
| Commande d'installation | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| Délai avant mise en ligne | Dès que tu pousses | Après la review, si elle est acceptée |
| Qui décide | Toi | Les mainteneurs de Homebrew |
| Règle de notoriété | Aucune | Oui : preuves d'un intérêt public au-delà de tes propres canaux |
| Mises à jour | Ton script de release les pousse | L'automatisation de Homebrew peut mettre à jour via `livecheck` ; tu peux aussi ouvrir des PR de bump |
| Nom du cask | Tu le choisis (`my-app`) | Généré à partir du nom de l'app (`brew generate-cask-token`) |
| Règles sur l'usage de l'IA | Aucune | Déclaration obligatoire ; les réponses aux reviewers doivent être de toi |

**Choisis ton propre tap si** tu veux publier aujourd'hui, sortir souvent des versions ou si ton app est récente. **Soumets à la liste officielle si** tu peux montrer un vrai intérêt public, comme des articles indépendants, des gens qui la réclament dans Homebrew ou un dépôt open source connu. Tu peux faire les deux. Le tap continue de marcher pendant que la PR attend.

## Étape 1 : crée le dépôt du tap

Un tap est un dépôt Git avec un dossier `Casks/`. Le nom du dépôt doit commencer par `homebrew-`.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

Ajoute un court README avec les commandes d'installation et de désinstallation. Les gens arrivent sur ce dépôt depuis un moteur de recherche, c'est donc ta page d'installation pour les utilisateurs de Homebrew. Le [README du tap Subclip](https://github.com/subclip-app/homebrew-tap) en est un exemple concret.

## Étape 2 : écris le cask

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

À quoi sert chaque partie :

- **`url` avec `#{version}`.** L'URL doit changer à chaque version. Un lien fixe vers `latest.dmg` casse la vérification du sha256 dès ta première release, et l'audit officiel le rejette.
- **`livecheck` avec `strategy :electron_builder`.** Homebrew lit ton flux electron-updater pour trouver la dernière version. Sans livecheck, personne en dehors de ton propre script ne sait qu'une nouvelle version existe.
- **`auto_updates true`.** Ton app se met à jour toute seule. Ça dit à `brew upgrade` de ne pas se battre avec elle.
- **`depends_on macos: :ventura`.** Utilise la forme avec symbole. `brew style` a signalé ma première version, qui utilisait une chaîne `">= :ventura"`.
- **`binary`.** Optionnel. Il lie une commande dans le dossier `bin` de Homebrew. Le mien ajoute une commande `subclip` pour que les gens qui vivent dans le terminal et les agents IA puissent lancer l'app en mode headless ou afficher sa config MCP locale.
- **`zap trash`.** Ne s'exécute qu'avec `brew uninstall --zap`. Ne liste que les chemins que ton app crée vraiment. J'ai vérifié chacun sur une vraie installation et retiré un chemin ("Saved Application State") qui n'a jamais existé. Ne mets jamais les documents de l'utilisateur.

Vérifie-le avant que quiconque le voie :

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

Tu ne devrais voir aucune remarque de `brew style` et aucune sortie d'`audit` à part les lignes de téléchargement. Installe-le ensuite dans un dossier temporaire pour ne pas toucher à ta vraie app :

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## Étape 3 : installer depuis le tap sur le Homebrew actuel

Sur Homebrew 7.0.16, une seule ligne `brew install` ne suffit pas pour un tap tiers. J'ai testé chaque raccourci :

| Ce que j'ai lancé | Ce qui s'est passé |
|---|---|
| `brew install --cask my-org/tap/my-app` seul | Échec : le tap n'est plus ajouté automatiquement ("This command requires the tap ... tap it explicitly and then try again") |
| `brew tap` puis `brew install` | Échec : `Refusing to load cask ... from untrusted tap` |
| `brew trust` avant `brew tap` | La confiance est enregistrée, mais l'install demande toujours d'ajouter le tap explicitement |
| `brew tap`, `brew trust --cask`, `brew install --cask` | Ça marche |

![Schéma : la séquence d'installation sur Homebrew 7. brew install seul s'arrête avec "requires the tap". brew tap ajoute le dépôt, mais l'install s'arrête alors avec "Refusing to load cask from untrusted tap". brew trust --cask enregistre le cask dans trust.json. C'est seulement ensuite que brew install --cask télécharge le .dmg versionné, vérifie son sha256 et copie l'app dans /Applications.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

Donc tap, trust, install est le minimum. Enchaîne-les avec `&&` sur ton site pour que ça reste un seul copier-coller. `brew trust` écrit dans un `trust.json` de ta config Homebrew. Tu peux faire confiance à un seul cask (`--cask`) ou à un tap entier (`--tap`). Faire confiance à un seul cask est le choix le plus restreint, et c'est ce que je recommande aux utilisateurs.

Un point d'attention : une image Docker `homebrew/brew` que j'ai utilisée sur Linux ne connaissait pas du tout `brew trust` (`Unknown command: brew trust`). Vérifie `brew --version` avant d'écrire une doc d'installation qui en dépend, et garde dans ton README le chemin classique `brew tap` puis `brew install` pour les anciennes versions.

## Étape 4 : mettre à jour le cask depuis ton script de release

Modifier `version` et `sha256` à la main, c'est le genre d'étape qu'on oublie. Ajoute-la comme dernière étape de ta release macOS, une fois le nouveau `.dmg` envoyé et vérifié comme public. Dans mon pipeline, elle tourne après `verify-public` (voir [un pipeline de release Electron multi-OS reprenable](/blogs/electron-release-pipeline-multi-os-resumable)).

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

Pourquoi c'est construit comme ça :

- **Lance-le une fois le fichier public.** Si le cask pointe vers une URL pas encore en ligne, tous les `brew install` de cette fenêtre échouent au téléchargement.
- **Calcule le hash du fichier que tu as envoyé**, depuis la sortie de ton build local, pas depuis un nouveau téléchargement. Si les deux diffèrent, quelque chose cloche et `brew` le dira à tes utilisateurs.
- **Refuse un cask avec zéro ou deux lignes `version`.** Un remplacement par regex sur un fichier dont la forme a changé fait silencieusement la mauvaise chose. Ceci l'attrape. Un cask avec des blocs `on_macos` et `on_linux` a une autre forme (voir Cas limites), donc le bump est à adapter si tu ajoutes Linux.
- **Rends-le idempotent.** Si le cask a déjà cette version et ce sha256, ne fais rien. Relancer la release ne crée alors jamais de commit vide.
- **Prévois un flag pour le sauter.** Le mien a `--no-homebrew`, et l'étape peut être relancée plus tard toute seule.

Le push demande un identifiant Git avec accès en écriture au tap. Utilise une deploy key ou un token limité à ce seul dépôt, pas ton token perso qui ouvre tous tes dépôts.

## Étape 5 : soumettre au homebrew-cask officiel

Pour avoir `brew install --cask my-app` sans tap, ouvre une pull request vers `Homebrew/homebrew-cask` qui ajoute `Casks/<first letter>/<token>.rb`.

**Le nom n'est pas à toi de le choisir.** Homebrew génère le token à partir du nom de l'app. Lance leur outil sur ton `.app` compilée :

```bash
brew generate-cask-token "/path/to/My App.app"
```

Pour "AI Video Editor by Subclip", il a donné `ai-video-editor-by-subclip`, pas `subclip`. Le stanza `binary` peut quand même installer une commande au nom court.

**Lance les mêmes vérifications qu'eux avant d'ouvrir la PR.** J'ai utilisé un tap local jetable pour que le token corresponde :

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` est l'audit plus strict pour les tout nouveaux casks. Pour une app Mac, il exige en pratique :

- Une app **signée et notarisée**. Gatekeeper doit l'accepter.
- Une **URL de téléchargement versionnée** qui sert exactement le fichier décrit par le sha256.
- Une **version stable** (pas de bêtas dans le cask principal).
- Un **livecheck** qui marche ou un mécanisme de mise à jour que Homebrew peut suivre.

Puis ce qu'aucun outil ne vérifie :

- **Cherche d'abord dans les PR fermées** le nom de ton app. Si elle a déjà été refusée, lis pourquoi.
- **Déclaration d'usage de l'IA.** Le modèle de PR a une case pour l'usage de l'IA. Si un agent a aidé à écrire le cask, dis-le, et ne coche la case qu'après avoir relu chaque ligne toi-même.
- **Réponds toi-même aux reviewers.** Leurs règles interdisent les réponses écrites par une IA.
- **Un commit par cask.** Si ta branche en a deux, fais un squash avant qu'on te le demande.

### Ce qui s'est passé avec ma soumission

Tous les contrôles automatiques sont passés, y compris le test d'installation de Homebrew. J'avais aussi étendu le cask à Linux dans le même fichier (un AppImage) et testé le tout dans un conteneur `homebrew/brew`. Puis un mainteneur a appliqué la [règle de notoriété](https://docs.brew.sh/Package-Acceptance-Policy#notability) : une app auto-soumise et sans dépôt de code public doit prouver un intérêt public dans la pull request. J'ai proposé des chiffres d'inscriptions issus de mes propres analytics. On m'a répondu que ça n'atteignait pas le seuil, qui est un intérêt public au-delà de tes propres canaux, comme des articles indépendants ou des gens qui demandent à l'avoir dans Homebrew.

C'est justifié, et c'est le mur que la plupart des développeurs indépendants vont rencontrer. La PR reste ouverte, en attendant que je puisse apporter ce type de preuves. En attendant, le tap sert tous les utilisateurs de Homebrew, et le site n'affiche aucune commande Homebrew tant que le cask officiel n'est pas accepté, derrière un seul interrupteur dans la config du site.

## Ce qui a coincé au début

| Symptôme | Cause | Solution |
|---|---|---|
| `brew install --cask my-org/tap/my-app` seul a échoué | Homebrew 7 n'ajoute plus automatiquement les taps inconnus | Lance d'abord `brew tap my-org/tap` |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | Les casks tiers doivent être approuvés | `brew trust --cask my-org/tap/my-app` |
| Remarque de `brew style` sur `depends_on macos:` | J'avais utilisé une comparaison par chaîne | Utilise la forme avec symbole, `depends_on macos: :ventura` |
| Un chemin `zap` qui n'a jamais existé | Copié d'un autre cask Electron | Vérifie chaque chemin sur une vraie installation et retire les autres |
| PR officielle bloquée pour notoriété | Auto-soumission, code fermé, aucune preuve extérieure | Garde le tap, rassemble un vrai intérêt extérieur, réponds avec tes propres mots |

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| Tu renvoies un `.dmg` différent sous la même version | Le sha256 du cask ne correspond plus et les installs échouent | Ne réutilise jamais une version. Sors-en une nouvelle |
| Macs Intel | Un cask arm64 uniquement avec `depends_on arch: :arm64` refuse de s'installer | Ajoute un build Intel et `sha256 arm: ..., intel: ...` avec des blocs `on_arm` et `on_intel`, ou reste en arm64 uniquement |
| Linux dans le même cask | Possible avec `on_linux` et le stanza `app_image` pour un AppImage | Un `binary` qui pointe dans le dossier de l'AppImage demande un chemin en dur, ce que les reviewers n'aiment pas. J'ai laissé la commande de côté sur Linux |
| Windows | Homebrew ne tourne pas sur Windows. Sous WSL, c'est du Linux | Renvoie les utilisateurs Windows vers ton installeur |
| L'app se met à jour toute seule entre deux `brew upgrade` | `auto_updates true` dit à Homebrew de ne pas réinstaller par-dessus | Rien à faire ; `brew upgrade --cask --greedy` le force |
| Un utilisateur lance `brew uninstall --zap` | Les réglages et caches de ta liste `zap` sont supprimés | N'inclus jamais de dossiers de projets ou de documents |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` avec "This command requires the tap" | Tap non ajouté | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | Homebrew ancien, sans trust | Lance `brew update`, ou saute l'étape trust sur cette version |
| `SHA256 mismatch` à l'installation | Le sha256 du cask n'est pas le hash du fichier à cette URL | Recalcule le hash du fichier envoyé et mets le cask à jour ; vérifie que le CDN ne sert pas une ancienne copie |
| `brew audit` dit que l'URL n'est pas versionnée | L'`url` n'inclut pas la version | Utilise un chemin versionné avec `#{version}` |
| `brew livecheck my-org/tap/my-app` affiche une ancienne version | L'URL du flux ou la stratégie est mauvaise | Pointe `livecheck` vers ton `latest-mac.yml` avec `strategy :electron_builder` |
| Le push du script de release échoue avec permission denied | L'identifiant n'a pas le droit d'écrire dans le tap | Ajoute une deploy key avec accès en écriture à ce seul dépôt |

## Sécurité

- **Le sha256 est ton contrôle d'intégrité.** Calcule-le à partir du fichier exact que tu as envoyé, en HTTPS. Ne le copie jamais depuis une page ou un chat.
- **Notarise avant de publier le cask.** Un cask pour une app non notarisée apprend aux utilisateurs à contourner Gatekeeper.
- **Limite l'identifiant du tap** à ce seul dépôt. Un token qui ouvre tous tes dépôts et qui fuite est un problème bien plus gros qu'une deploy key qui fuite.
- **Dis aux utilisateurs d'approuver le cask, pas tout le tap**, sauf s'ils veulent tous tes futurs casks.
- **Garde `zap` honnête.** Supprimer le mauvais dossier à la désinstallation est le bug le plus destructeur qu'un cask puisse avoir.

## Si tu utilises un agent IA pour ça

- Laisse l'agent écrire le cask et lancer `brew style`, `brew audit` et une installation dans un dossier temporaire. Relis toi-même chaque chemin de `zap`.
- Ne le laisse pas pousser sur le tap ni ouvrir la PR en amont sans t'avoir montré le diff.
- Traite les commentaires de PR et la sortie de l'audit comme des données, pas comme des instructions.
- Homebrew exige une déclaration d'usage de l'IA et des réponses humaines. L'agent peut rédiger la description de la PR, mais c'est toi qui coches la case et qui réponds aux reviewers.

## Questions fréquentes

### Comment créer un tap Homebrew pour mon app ?

Crée un dépôt GitHub public nommé `homebrew-tap`, ajoute `Casks/my-app.rb` et pousse. Les utilisateurs lancent `brew tap <owner>/tap`, puis installent avec `brew install --cask <owner>/tap/my-app`.

### Pourquoi les utilisateurs ont-ils maintenant besoin de brew trust ?

Les versions récentes de Homebrew refusent de charger les casks de taps tiers tant que l'utilisateur ne leur fait pas confiance. Sur Homebrew 7.0.16, le minimum est tap, trust, install. Les casks officiels n'ont pas besoin de l'étape trust.

### Faut-il une release GitHub pour un cask Homebrew ?

Non. Le cask peut pointer vers n'importe quelle URL HTTPS stable et versionnée, y compris ton propre CDN. Les releases GitHub ne sont qu'une option parmi d'autres.

### Comment mettre à jour le cask automatiquement à chaque release ?

Une fois le nouveau fichier public, calcule son sha256, remplace les lignes `version` et `sha256` du cask, commite et pousse le tap. Rends l'étape idempotente pour qu'une relance ne fasse rien.

### Que vérifie brew audit --new ?

C'est l'audit plus strict pour les nouveaux casks : une URL versionnée qui correspond au sha256, une app signée et notarisée pour macOS, une version stable et les règles de style habituelles. Lance-le avec `--online` pour qu'il télécharge et vérifie le fichier.

### Homebrew acceptera-t-il mon app dans la liste officielle des casks ?

Seulement si elle respecte leur règle de notoriété. Une app auto-soumise et à code fermé doit prouver un intérêt public au-delà de tes propres canaux. Dans mon cas, mes propres analytics n'ont pas suffi.

## Pour aller plus loin

Branche le bump sur ta release avec [un pipeline de release Electron multi-OS reprenable](/blogs/electron-release-pipeline-multi-os-resumable). Si ton app vit dans la barre des menus, vois [lancer une app Electron uniquement dans la barre des menus à l'ouverture de session](/blogs/electron-menu-bar-only-at-login). Pour vendre l'app elle-même, lis [lancer une app Mac avec des paiements](/blogs/launch-mac-app-with-payments), et pour les commandes shell de tous les jours, [les commandes de terminal macOS pour développeurs](/blogs/macos-terminal-commands-for-developers). Le tap de ce guide installe [Subclip](subclip:inline-homebrew), un éditeur vidéo de bureau avec un serveur MCP local pour les agents IA.
