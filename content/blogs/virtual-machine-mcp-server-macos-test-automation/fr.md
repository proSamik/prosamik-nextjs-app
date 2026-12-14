---
title: Monter un serveur MCP de machine virtuelle pour automatiser les tests macOS
seoTitle: Tests macOS avec un serveur MCP de machine virtuelle
description: Compare UTM, Tart, Parallels, VMware Fusion et Lume pour les invités macOS, puis monte une image de référence et une boucle de tests pour un agent.
category: Automatisation de tests en VM
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: serveur mcp machine virtuelle
keywords: [vm macos tart, image de référence macos vm, lume macos vm, parallels macos mcp, machine virtuelle macos ci, tests automatisés agent ia macos]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip est un éditeur vidéo IA qui se connecte à des serveurs MCP et propose une app macOS, pratique pour transformer les sessions enregistrées de l'agent en clips de preuve quand un test échoue.
rankizzBlurb: Rankizz suit les mots-clés et les citations dans la recherche IA pour des guides comme celui-ci, avec une app web, une API REST et un serveur MCP.
---

Dans ce guide, tu montes un environnement de tests macOS reproductible pour des agents IA : tu choisis un hyperviseur, tu prépares une image de référence avec un serveur MCP macOS, tu clones une VM neuve à chaque exécution et tu récupères les preuves. C'est le pendant orienté CI du [pas-à-pas avec UTM](/blogs/utm-mcp-server-macos-test-automation), qui couvre une seule VM et une seule personne.

Je n'ai pas encore testé cette configuration. Les commandes et les infos produit viennent de la doc officielle, vérifiée le 2026-11-17. Quand une source ne disait rien ou se contredisait, je le signale.

![Schéma : la VM de référence contient macOS, un utilisateur jetable, Remote Login, macos-mcp, et Accessibility et Screen Recording accordés une fois. Chaque passage la copie avec tart clone, la démarre avec tart run, récupère l'IP avec tart ip, ouvre un tunnel SSH vers le port 8000, lance le test de l'agent via le serveur macos-vm, puis supprime le clone avec tart stop et tart delete. La VM de référence reste intacte.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## Réponse rapide

1. Choisis un hyperviseur qui gère les invités macOS sur Apple Silicon. Tart est le plus simple à scripter ; UTM est le plus simple en mode graphique.
2. Construis une VM de référence : macOS, un utilisateur jetable, SSH activé, un serveur MCP macOS installé.
3. Accorde Accessibilité et Enregistrement de l'écran une seule fois dans l'interface de l'invité, puis enregistre cette VM comme image de référence.
4. À chaque exécution, clone l'image de référence, démarre-la, récupère son IP et connecte ton agent via un tunnel SSH.
5. Lance un prompt de test bien délimité, enregistre des captures comme preuves, puis supprime le clone.

## Connais les contraintes de tout invité macOS

Ces limites s'appliquent quel que soit l'hyperviseur, parce qu'elles viennent d'Apple, pas de l'outil.

- **Hôte Apple Silicon.** La doc d'UTM indique que les invités macOS exigent un hôte Apple Silicon. Tart le demande aussi (macOS 13 ou plus récent).
- **Deux VM macOS en même temps par Mac.** Un ingénieur DTS d'Apple explique sur les forums développeurs que le framework de virtualisation plafonne à deux, et qu'un troisième invité refuse de démarrer. Ça limite à deux les exécutions d'agents en parallèle par machine. Si tu montes en charge, vérifie la licence en vigueur.
- **Finalité de la licence.** La licence macOS autorise les copies virtuelles pour le développement logiciel, les tests pendant le développement, macOS Server et l'usage personnel. Je n'ai pas lu le texte actuel, et plusieurs sources notent que l'usage commercial est une zone grise. Lis la licence d'Apple pour ta version de macOS.
- **Les permissions sont manuelles.** Voir la section sur les images de référence plus bas.

## Choisis un hyperviseur

Pour des invités macOS, le choix concret se fait entre quatre outils, plus un à éviter. Voici ce que j'ai pu confirmer.

| Outil | Invité macOS sur Apple Silicon | Surface d'automatisation | Coût et licence |
|---|---|---|---|
| UTM | Oui, via la virtualisation d'Apple (hôte Apple Silicon, macOS 12+) | Interface graphique d'abord. Les instantanés et le mode jetable pour les invités macOS demandent macOS 27+ | Non vérifié ici, vois le site d'UTM |
| Tart (cirruslabs/tart) | Oui. Images OCI depuis des registres | `tart clone`, `tart run`, `tart ip` ; installation avec `brew install openai/tools/tart` | La licence a changé. Les anciens termes Fair Source fixaient une limite de 100 cœurs ; une nouvelle licence est évoquée, mais je n'ai pas pu la confirmer. Lis le LICENSE du dépôt |
| Parallels Desktop | Oui | La ligne de commande `prlctl` demande l'édition Pro ou Business | Abonnement payant |
| VMware Fusion | Faible. La base de connaissances de Broadcom dit que VMware ne s'engage pas à prendre en charge les nouvelles versions de macOS comme invité | Déconseillé pour les invités macOS | Gratuit pour un usage perso d'après ce que j'ai lu, non vérifié |
| Lume (trycua/cua) | Oui, basé sur Virtualization.Framework d'Apple | CLI pour créer, lancer et se connecter en SSH à des VM macOS | MIT pour Lume d'après le README du dépôt |

Choisis selon ta façon de travailler :

- **En local, de temps en temps, avec une interface :** UTM.
- **Reproductible, scripté, façon CI :** Tart ou Lume.
- **Tu paies déjà Parallels et tu veux `prlctl` :** Parallels Pro.
- **Fusion :** seulement si tu as besoin d'un autre type d'invité. Ne compte pas sur lui pour macOS.

## Conçois l'architecture

L'agent reste sur l'hôte. Le serveur MCP macOS tourne dans l'invité. Ils communiquent par un tunnel SSH.

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

Garde le serveur lié à `localhost` dans l'invité. Le tunnel est la seule porte d'entrée. C'est le même schéma que pour la version Windows, [serveur MCP de machine virtuelle pour Windows](/blogs/virtual-machine-mcp-server-windows-test-automation), sauf que là-bas le serveur était joignable sur l'adresse de la VM, d'où l'importance de bien le verrouiller.

## Construis l'image de référence

L'image de référence est une VM macOS avec tout installé et les permissions déjà accordées, pour que chaque exécution parte d'un état connu.

Avec Tart, les étapes documentées sont :

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

L'image d'exemple du README pèse environ 25 Go. La doc de Tart dit que toutes ses images utilisent l'utilisateur `admin` avec le mot de passe `admin` pour la connexion graphique et SSH. Change-le sur toute image que tu gardes, parce que ces identifiants sont publics.

Dans l'invité, active la Connexion à distance (Réglages Système > Général > Partage), puis installe le serveur :

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

`tart ip` renvoie l'adresse de l'invité quand il tourne et accepte le SSH, et `ssh admin@$(tart ip tahoe-base)` est le schéma du guide de démarrage rapide de Tart.

### Ce que tu peux accorder à l'avance, et ce que tu ne peux pas

Accessibilité et Enregistrement de l'écran doivent être approuvés une fois dans l'interface de l'invité. Fais-le dans la fenêtre de la VM ou via le Partage d'écran : ouvre Réglages Système > Confidentialité et sécurité, puis active les deux pour l'app qui lance le serveur MCP.

Ce que j'ai pu vérifier :

- macOS stocke ces autorisations dans TCC et les lie à la signature et à l'identité d'une app.
- Les profils de confidentialité MDM (PPPC) peuvent pré-approuver certains services, comme Accessibilité. Pour Enregistrement de l'écran, d'après mes sources, seule l'« approbation par l'utilisateur standard » est permise : impossible de l'accorder en silence.
- Je n'ai trouvé aucune commande prise en charge pour accorder l'une ou l'autre de ces permissions. `tccutil` ne sait que réinitialiser.
- Modifier la base TCC par script est signalé pour la caméra et le micro, pas pour Enregistrement de l'écran, et je ne bâtirais rien dessus.

Le plus raisonnable, c'est donc d'accorder les permissions à la main une fois, puis d'enregistrer la VM. Chaque clone en hérite. Si tu changes l'app qui lance le serveur (un autre terminal ou un binaire re-signé), l'autorisation peut ne plus s'appliquer et il te faut une nouvelle image de référence.

Un piège en mode headless, tiré de la FAQ de Tart : depuis macOS 15, une VM ne démarre pas sans trousseau de session déverrouillé. Leurs deux contournements : ouvrir une session une fois via l'interface (par Partage d'écran), ou créer et déverrouiller le trousseau depuis le terminal avec des commandes `security`.

## Un clone par test

Cloner, démarrer, ouvrir le tunnel, tester, supprimer. C'est la boucle à scripter.

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

Ensuite, lance le serveur dans l'invité et enregistre-le auprès de ton agent :

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

La doc de Tart ne décrit aucune option headless dans les pages que j'ai consultées, alors regarde `tart run --help` pour les options graphiques avant de lancer ça sur un serveur sans écran. Le `sleep` fixe est un bouche-trou ; interroge plutôt `tart ip` en boucle.

Quand l'exécution se termine :

```bash
tart stop run-001
tart delete run-001
```

Tu dois voir le clone disparu et l'image de référence intacte. La doc de Tart ne couvrait ni `stop` ni `delete` dans les pages que j'ai lues, donc vérifie avec `tart --help`.

## Écris des tests qu'un agent peut exécuter

Un bon test d'agent est court, délimité et a une condition de réussite sans ambiguïté. C'est dans les tests longs et ouverts que naît l'instabilité.

- Un seul objectif par test : « crée un projet et vérifie que la bannière de succès s'affiche », pas « explore l'app ».
- Nomme le serveur dans le prompt, pour que l'agent ne touche pas à l'hôte.
- Décris le signal de réussite avec les mots que l'interface affiche (« une bannière qui dit Project saved »).
- Exige une capture à chaque vérification, pas seulement à la fin.
- Dis à l'agent de s'arrêter devant les boîtes de dialogue de mot de passe ou d'authentification. Ces serveurs MCP ne savent pas les piloter.

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## Récupère les preuves

Considère les captures et le journal d'étapes de l'agent comme les artefacts de ton test, et stocke-les hors de la VM avant de la supprimer. Copie les fichiers avec `scp` ou écris-les dans un dossier de l'hôte que l'agent contrôle.

Si tu veux de la vidéo, enregistre la fenêtre de la VM sur l'hôte. [Subclip](subclip:inline-test-recording) est un éditeur vidéo IA qui se connecte à des serveurs MCP et propose une app macOS : tu peux ainsi réduire une exécution enregistrée à l'étape qui échoue.

## Réduis l'instabilité

La plupart des tests d'agent instables viennent du timing et de l'état, pas du modèle.

- Pars toujours d'un clone neuf, jamais d'un clone réutilisé.
- Attends du texte, pas des délais fixes. Demande à l'agent de confirmer qu'un élément existe avant d'agir.
- Fige la version de macOS et le build de l'app dans l'image de référence.
- Fixe la résolution d'écran, car les clics par coordonnées en dépendent.
- Désactive l'économiseur d'écran et la mise en veille dans l'invité.
- Relance un échec une fois sur un clone neuf avant de parler de régression.

## Dépannage

| Erreur ou symptôme | Cause | Solution |
|---|---|---|
| Une troisième VM macOS ne démarre pas | Plafond de deux VM du framework de virtualisation | Lance deux clones au maximum en même temps |
| `tart ip` ne renvoie rien | VM pas démarrée ou Connexion à distance désactivée | Attends le démarrage, active la Connexion à distance dans l'invité |
| `Permission denied` en SSH | Mauvais utilisateur ou mot de passe | Les images Tart utilisent `admin` / `admin` ; utilise des clés sur tes propres images |
| La VM ne démarre pas en headless sur macOS 15+ | Pas de trousseau de session déverrouillé | Ouvre une session une fois via l'interface ou déverrouille le trousseau avec `security` (FAQ de Tart) |
| Capture vide ou clics ignorés dans un clone | Permissions non accordées avant l'enregistrement de l'image | Accorde-les dans l'interface de l'invité, puis ré-enregistre l'image de référence |
| Les permissions disparaissent après une mise à jour du serveur | L'app de lancement ou sa signature a changé | Accorde-les de nouveau et reconstruis l'image |
| `permission_denied` renvoyé par un serveur | Permission système manquante | Rétablis la permission et redémarre le serveur |
| L'invité Fusion ne prend pas en charge le nouveau macOS | Broadcom ne s'engage pas sur les nouveaux invités macOS | Utilise UTM, Tart, Parallels ou Lume |

## Sécurité

Le clone est jetable, mais l'image de référence et l'hôte ne le sont pas : protège-les.

- Ne mets jamais ton identifiant Apple, de vrais comptes ou des secrets dans l'image de référence.
- Change le mot de passe `admin` par défaut sur toute image que tu gardes.
- Lie le serveur MCP à `localhost` dans l'invité et passe par un tunnel SSH. N'expose jamais le port.
- Ne partage pas de dossiers de l'hôte ni le presse-papiers, sauf si un test en a besoin.
- Limite la Connexion à distance à un seul utilisateur, avec authentification par clé.
- Supprime les clones après chaque exécution pour ne laisser aucune donnée de test.
- Garde la liste de serveurs de l'agent courte, pour qu'un prompt ne puisse pas atteindre ton hôte.

## Questions fréquentes

### Quel hyperviseur utiliser pour automatiser les tests macOS ?
Tart ou Lume pour des exécutions scriptées et reproductibles, UTM pour une configuration pilotée en mode graphique, Parallels si tu as déjà l'édition Pro pour `prlctl`. VMware Fusion est un mauvais choix pour les invités macOS.

### Peut-on accorder Accessibilité et Enregistrement de l'écran à l'avance dans une image de référence ?
Tu peux les accorder une fois à la main dans l'interface de l'invité, puis enregistrer l'image : les clones en héritent. Je n'ai trouvé aucune commande prise en charge pour le faire, et les profils MDM ne peuvent pas accorder Enregistrement de l'écran en silence.

### Combien de VM macOS peuvent tourner en parallèle sur un Mac ?
Deux. Le framework de virtualisation refuse la troisième, d'après un ingénieur DTS d'Apple sur les forums développeurs.

### Faut-il une image de référence différente par version de macOS ?
Oui. Construis-en une par version de macOS et par build d'app que tu testes, et réaccorde les permissions dans chacune.

### La même configuration permet-elle de tester des apps Windows et Linux ?
La structure est la même, avec un serveur MCP différent par invité. Vois les versions [Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) et [Linux](/blogs/virtual-machine-mcp-server-linux-test-automation).

## Pour aller plus loin

Commence avec une VM dans [UTM](/blogs/utm-mcp-server-macos-test-automation), puis fais-en une image de référence. Pour le serveur lui-même, vois [comment configurer un serveur MCP macOS](/blogs/macos-mcp-server-computer-use). Quand ton propre article sera en ligne, [Rankizz](rankizz:inline-guide-tracking) pourra suivre s'il se positionne et s'il est cité par la recherche IA.
