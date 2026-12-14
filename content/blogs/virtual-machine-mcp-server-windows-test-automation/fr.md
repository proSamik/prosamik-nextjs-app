---
title: Comment monter un serveur MCP de machine virtuelle pour automatiser les tests Windows
seoTitle: Tester Windows avec un serveur MCP de machine virtuelle
description: Une méthode indépendante de l'hyperviseur pour qu'un agent teste des apps Windows : architecture, cas de test, image golden, qui tourne où et limites.
category: Automatisation de tests en VM
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: serveur mcp machine virtuelle
keywords: [serveur mcp machine virtuelle, automatisation tests windows vm, test gui avec agent ia, image golden, parallels vs utm vs vmware fusion, hyper-v mcp]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip est un éditeur vidéo IA qui sait se connecter à des serveurs MCP, donc un test d'agent qui échoue devient un petit clip à joindre au rapport de bug.
rankizzBlurb: Rankizz suit si tes guides publiés se positionnent et sont cités par la recherche IA, via son app web, son API REST et son serveur MCP.
---

Ce guide parle de la conception du banc de test, pas de l'installation d'un outil précis. Tu obtiens une architecture qui marche avec n'importe quel hyperviseur : l'agent tourne sur un hôte, parle MCP en HTTP à un serveur dans une VM Windows, restaure une image saine avant chaque run et sort un rapport pass/fail avec des captures comme preuves. La seule installation que j'ai vraiment faite, c'est Windows-MCP dans UTM sur un Mac. Pour celle-là, voir [le guide d'installation](/blogs/windows-mcp-server-for-mac-utm-vm). Les commandes propres à UTM sont dans [l'article sur UTM](/blogs/utm-mcp-server-windows-test-automation). Ici je reste à un niveau qui vaut aussi pour Parallels, VMware Fusion, Hyper-V ou une VM dans le cloud.

![Schéma : l'hôte de l'agent, un Mac ou un runner de CI, garde l'agent et les identifiants du modèle, les prompts de test et les résultats attendus, les rapports et le contrôle de l'hyperviseur. Il parle MCP en HTTP au serveur Windows-MCP de la VM Windows, qui pilote l'appli testée et ses fichiers d'entrée et renvoie des captures. Avant chaque passage, l'hôte restaure l'image de référence, avec connexion automatique, serveur lancé à l'ouverture de session, mises à jour en pause et aucun secret.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## La réponse courte

1. Choisis un hyperviseur avec une CLI pour démarrer, arrêter et faire des snapshots, et un réseau que l'hôte peut joindre.
2. Construis une seule image golden Windows : l'OS, l'app à tester, le serveur MCP lancé à l'ouverture de session, un utilisateur jetable, et le snapshot fait.
3. Lance l'agent sur l'hôte, pas dans la VM. Il se connecte à `http://<vm-ip>:<port>/mcp`.
4. À chaque run : restaure l'image golden, démarre, attends que le serveur réponde, lance un prompt déterministe, sauvegarde le rapport et les captures, arrête.
5. Prends un échec comme un résultat qui demande un coup d'œil humain, pas comme un verdict. Relance une fois avant d'y croire.

## L'architecture

L'hôte de l'agent appelle MCP en HTTP streamable, et c'est le serveur dans la VM qui clique.

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

Pourquoi l'agent reste sur l'hôte : c'est là que sont tes identifiants, ton dépôt et ton accès au modèle. La VM ne doit rien avoir de tout ça. La VM contient l'app et un bureau. L'agent n'a jamais besoin de se connecter à la VM, sauf via les outils MCP.

J'ai fait exactement ça avec un MacBook comme hôte, UTM, et un invité Windows 11 ARM sur le réseau partagé d'UTM (une adresse `192.168.x.x`). Le serveur était `windows-mcp 0.8.9` sur le port 8000, et un GET sur `/mcp` a renvoyé `400 Bad Request: Missing session ID`, ce qui m'a confirmé que le chemin de l'hôte à la VM fonctionnait. Tout ce que je dis plus bas sur les autres hyperviseurs vient de connaissances générales et des docs des éditeurs, pas de mes essais.

## Choisir un hyperviseur

Choisis selon ce que tu dois automatiser et l'endroit où tourne l'hôte, pas selon la marque.

| Option | Bien pour | À surveiller |
|---|---|---|
| UTM (Mac) | Gratuit, Windows 11 ARM sur Apple Silicon, `utmctl` pour scripter | Windows x86 est émulé et lent. J'ai utilisé UTM. |
| Parallels Desktop (Mac) | Soigné, bon support de Windows, a un outil en ligne de commande | Payant. Je ne l'ai pas utilisé pour ça. |
| VMware Fusion (Mac) | Workflow de VM familier, outils en ligne de commande | Licences. Je ne l'ai pas utilisé pour ça. |
| Hyper-V (hôte Windows) | Hôte Windows ou runner de CI, checkpoints | Il faut un hôte Windows. Je ne l'ai pas testé. |
| VM Windows dans le cloud | Reproductible, pas de ressources locales, tourne en CI | Ça coûte de l'argent tant que ça tourne, et le réseau doit être sérieusement verrouillé. Je ne l'ai pas testé. |

Quel que soit ton choix, vérifie quatre points dans sa doc avant de t'engager : puis-je démarrer et arrêter depuis un script, puis-je faire un snapshot et restaurer depuis un script, l'hôte peut-il joindre un port de l'invité, et l'hyperviseur fait-il tourner l'architecture Windows dont mon app a besoin. Si l'une des réponses est « seulement depuis l'interface », le banc ne tournera pas sans surveillance.

## Concevoir l'image golden

Une image golden est un snapshot dans lequel tu ne testes jamais. Chaque run part d'une copie, donc construis-la avec soin et garde-la petite.

- Un Windows tout neuf avec l'app à tester installée mais jamais lancée, sauf si le test porte sur le premier lancement.
- Le serveur MCP Windows lancé à l'ouverture de session. Sur ma VM, je l'ai fait avec `windows-mcp install`, qui crée une tâche planifiée nommée `windows-mcp-server`.
- Connexion automatique d'un utilisateur local jetable, sinon une tâche d'ouverture de session ne se déclenche jamais après un démarrage à froid.
- Mises à jour en pause, pour qu'une mise à jour Windows ne démarre pas en plein test.
- Aucun compte perso, aucune session de navigateur, aucun secret.

Ensuite, fais un snapshot ou exporte-la, et mets une date dans le nom. Quand l'app ou la version du serveur change, construis une nouvelle image plutôt que de rafistoler l'ancienne.

## Ce qui tourne dans la VM et ce qui tourne sur l'hôte

Ne mets dans la VM que ce qui doit voir le bureau Windows.

| Dans la VM | Sur l'hôte |
|---|---|
| L'app à tester | L'agent et les identifiants du modèle |
| Le serveur MCP | Les prompts de test et les résultats attendus |
| Les fichiers d'entrée que l'app ouvre | Le rapport, les captures et les logs |
| Rien d'autre | Le contrôle de l'hyperviseur (démarrer, arrêter, restaurer) |

Le serveur peut aussi exécuter du PowerShell et modifier le registre dans la VM. Windows-MCP liste des outils comme `PowerShell`, `FileSystem` et `Registry`. Pour des tests d'interface, tu en as rarement besoin, et l'amont documente `--exclude-tools` pour désactiver des outils. Je n'ai pas lancé ce flag, donc teste-le avant de t'y fier. Moins d'outils, c'est aussi moins de façons pour l'agent de s'égarer.

## Écrire des cas de test qu'un agent peut exécuter

Un bon test pour agent est un script avec des vérifications, pas un objectif. Les objectifs vagues donnent un run différent à chaque fois.

- Donne des étapes numérotées. « Clique sur Enregistrer » vaut mieux que « enregistre le fichier ».
- Indique le résultat attendu de chaque étape avec des mots que l'écran peut confirmer : le texte de la barre de titre, un message, un nom de fichier.
- Demande une capture après chaque étape importante, et pour l'état final.
- Dis-lui ce qu'il ne doit pas faire : pas de PowerShell, pas d'installation de logiciel, pas de clic en dehors de l'app.
- Exige un résultat structuré : un tableau étape, attendu, obtenu, PASS ou FAIL.
- Dis-lui de s'arrêter au premier échec et de rapporter le texte de l'erreur.

Les captures, c'est la preuve. Un PASS de l'agent sans capture, c'est une affirmation. Un PASS avec la capture du message de réussite, une personne le vérifie en cinq secondes.

## La boucle d'exécution

La boucle est la même sur tous les hyperviseurs. Seules les trois lignes de l'hyperviseur changent.

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

Le test du `400` sert de barrière de disponibilité. C'est ce que mon serveur a renvoyé à un simple GET quand il était en forme. Si ta version du serveur répond autrement, utilise ce que renvoie ton build. Les lignes de l'hyperviseur, c'est à toi de les remplir. Parallels, VMware Fusion et Hyper-V fournissent chacun un outil en ligne de commande ou des cmdlets pour les snapshots, mais je ne les ai pas lancés, donc lis leur doc pour les commandes exactes. Pour UTM, la doc liste `utmctl snapshot restore`, traité dans [l'article sur UTM](/blogs/utm-mcp-server-windows-test-automation).

## Limites et instabilité

Un agent qui pilote une interface graphique est plus lent et moins sûr qu'un test unitaire, donc prévois de la marge.

- Il peut mal lire l'écran ou cliquer au mauvais endroit, donc lance deux fois les vérifications importantes avant de croire à un échec.
- Une boîte de dialogue modale, une notification ou une demande de mise à jour peuvent faire dérailler un run. L'image golden doit supprimer celles qu'elle peut.
- La résolution et la mise à l'échelle changent ce que voit l'agent. Garde l'affichage de la VM fixe.
- Les délais varient. Utilise des attentes sur un état (« attends que la boîte Enregistrer apparaisse ») plutôt que des pauses fixes. Windows-MCP liste les outils `Wait` et `WaitFor`.
- Il ne trouvera pas un bug qu'on ne lui a pas demandé de chercher. Ce n'est pas du QA exploratoire.
- Le coût et la durée augmentent à chaque capture, donc garde chaque cas court.

Je n'ai pas mesuré l'instabilité sur une app et je ne vais pas inventer de chiffre. Mesure la tienne : lance le même cas dix fois et compte.

## Dépannage

| Ce que tu vois | Cause | Solution |
|---|---|---|
| La boucle de disponibilité ne voit jamais `400` | La VM démarre encore, la tâche du serveur n'a pas démarré, ou le port est bloqué | Vérifie la tâche `windows-mcp-server`, la règle du pare-feu et la connexion automatique. |
| `Microsoft Visual C++ 14.0 or greater is required` en compilant `pyyaml` | Windows ARM64 sans paquet précompilé | Utilise `uvx --python 3.12 --no-build-package cryptography ...`. |
| Le même test passe, puis échoue | Timing d'interface instable ou popup | Utilise des attentes sur un état, relance une fois, répare l'image. |
| L'agent modifie des fichiers qu'il ne devrait pas | Outils trop larges | Exclus `PowerShell` et `Registry`, restaure l'image golden. |
| Un run laisse l'app dans un mauvais état | Tu as sauté la restauration | Restaure toujours avant un run, pas seulement après. |

## Sécurité

Le port MCP, c'est une télécommande pour toute la VM. J'ai lancé mon serveur avec `--allow-insecure-remote`, ce qui veut dire aucune authentification, donc l'isolement du réseau est la seule protection. En CI ou dans le cloud, n'expose pas ce port sur internet. Mets la VM sur un réseau privé que seul l'hôte de l'agent atteint, utilise un utilisateur jetable, restaure l'image golden après chaque run et garde les secrets dehors. L'amont documente `--auth-key`, une liste d'IP autorisées et des options TLS, que je n'ai pas lancées. Pour tout ce qui est partagé, lis le README de Windows-MCP et teste avant de faire confiance. Pour arrêter le serveur, arrête la tâche planifiée ou lance `windows-mcp uninstall`.

## À tester avec un agent

Enregistre ça sous `tests/save-file.md` et adapte le nom de l'app. C'est écrit pour une image golden fraîchement restaurée.

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

Quand un cas échoue, la preuve peut être un enregistrement. [Subclip](subclip:inline-failing-step-clip) est un éditeur vidéo IA qui sait se connecter à des serveurs MCP, donc tu peux couper un run enregistré pour ne garder que l'étape qui échoue.

## Questions fréquentes

### Qu'est-ce qu'un serveur MCP de machine virtuelle ?

C'est un serveur MCP qui tourne dans une VM, pour qu'un agent situé à l'extérieur pilote le bureau du système invité avec des outils. La VM contient l'app, et l'agent reste sur l'hôte.

### Quel hyperviseur est le meilleur pour ça ?

Celui qui te laisse démarrer, arrêter et restaurer depuis un script, et joindre un port de l'invité. J'ai utilisé UTM sur un Mac. Parallels, VMware Fusion, Hyper-V et les VM cloud rentrent dans la même architecture, mais je ne les ai pas testés pour ça.

### L'agent doit-il tourner dans la VM ?

Non. Garde l'agent sur l'hôte pour que les identifiants restent hors de la VM, et connecte-le au serveur MCP de la VM en HTTP.

### Je peux le faire tourner en CI ?

L'architecture le permet : restaurer l'image, démarrer, attendre, lancer, rapporter. Je ne l'ai fait qu'à la main sur un Mac. Un runner de CI a besoin d'une VM qu'il peut contrôler et d'un réseau privé pour y accéder.

### Les tests d'interface par agent sont-ils fiables ?

Moins que des tests scriptés. Prends un échec comme quelque chose à confirmer, relance les cas importants et garde les preuves. Je n'ai pas de chiffres, donc mesure sur ta propre app.

## Étapes suivantes

Monte le banc une fois, sur un seul hyperviseur. L'installation Windows est dans [Comment monter un serveur MCP Windows sur un Mac](/blogs/windows-mcp-server-for-mac-utm-vm), et les détails UTM dans [l'article sur UTM](/blogs/utm-mcp-server-windows-test-automation). Si ton app sort aussi sur d'autres plateformes, la même architecture s'applique aux [VM Linux](/blogs/virtual-machine-mcp-server-linux-test-automation) et aux [VM macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).
