---
title: Lancer les Scheduled Tasks de Coolify sur l'hôte, pas dans un conteneur
seoTitle: Lancer les Scheduled Tasks de Coolify sur l'hôte
description: Lance des scripts de l'hôte depuis les Scheduled Tasks de Coolify via un helper privilégié et nsenter, avec le statut et le log de chaque cron dans le panneau.
category: Déploiement
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify scheduled tasks hôte
keywords: [coolify tâches planifiées, coolify cron hôte, nsenter docker hôte, exécuter une commande de l'hôte depuis un conteneur, docker pid host privileged, remplacer crontab coolify, api tâches planifiées coolify, runuser login shell, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip enregistre et monte des démos d'écran, de quoi capturer l'exécution d'une tâche planifiée et son log dans le dashboard pour un runbook.
rankizzBlurb: Rankizz suit si tes guides de self-hosting se classent sur Google et sont cités par la recherche IA, et son API REST et son serveur MCP conviennent aux rapports planifiés.
---

Les Scheduled Tasks de Coolify exécutent une commande dans un conteneur. Si ton job vit sur l'hôte (un environnement virtuel Python dans ton dossier personnel, une CLI installée pour ton utilisateur, des identifiants dans `~/.config`), la réponse habituelle est un crontab, et tu perds le dashboard : pas d'historique d'exécution, pas de statut, pas de notification quand ça plante. Ce guide montre comment garder le job sur l'hôte tout en le lançant depuis Coolify, avec la sortie et le code de retour de chaque exécution visibles dans le panneau.

L'astuce, c'est un petit service d'aide : un conteneur Ubuntu avec `pid: host` et `privileged: true` qui ne fait rien d'autre que dormir. Chaque Scheduled Task y exécute `nsenter -t 1 -a runuser -l <user> -c <script>`, qui entre dans les namespaces de l'hôte et lance ton script avec ton utilisateur habituel. J'ai déplacé quatre jobs de rapport (quotidien, hebdomadaire, mensuel et un rapport d'usage) d'un crontab vers ce montage. Les noms, chemins et IDs ci-dessous sont des valeurs fictives.

Ça donne au conteneur d'aide le contrôle total du serveur. Lis la section Sécurité avant de copier.

![Schéma : le planificateur de Coolify se déclenche sur une expression cron et lance docker exec dans un conteneur d'aide (ubuntu, sleep infinity, pid host et privileged). L'aide exécute nsenter -t 1 -a pour entrer dans les namespaces de l'hôte, puis runuser -l user pour obtenir un login shell avec HOME et PATH, puis le script wrapper sur l'hôte avec son venv, ses CLIs et ses identifiants. La sortie et le code de retour du script remontent dans le log d'exécution de Coolify, où le statut correspond au code de retour.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## Réponse rapide

1. Crée dans Coolify un service Docker Compose avec un seul conteneur : `ubuntu:24.04`, `pid: host`, `privileged: true`, `command: ["sleep", "infinity"]`.
2. Dépose sur l'hôte un court script wrapper qui fait un `cd` dans le dossier du job, prend un verrou, lance le job et garde son code de retour.
3. Ajoute une Scheduled Task à ce service, conteneur `runner`, avec une commande qui entre dans l'hôte et lance le wrapper avec ton utilisateur.
4. Fixe un timeout, lance-la une fois à la main depuis le panneau, puis supprime l'ancienne ligne du crontab.
5. Ajoute des retries dans le job pour les appels réseau capricieux, afin qu'un seul timeout ne fasse pas échouer toute l'exécution.

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## En quoi c'est différent d'un cron Coolify classique

Dans [lancer des cron jobs pour une app Next.js dans Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks), la Scheduled Task tourne dans le conteneur de l'app et appelle une route protégée. C'est le bon choix quand le job fait partie de l'app et que tout ce dont il a besoin est dans l'image.

Cet article traite l'autre cas : le job n'est **pas** une app. C'est un ensemble de scripts qui marchent déjà sur le serveur, avec leur propre environnement virtuel, leurs CLIs et leur session ouverte, et tu ne veux pas empaqueter tout ça dans une image.

| | Tâche dans le conteneur de l'app | Tâche sur l'hôte avec nsenter |
|---|---|---|
| Où la commande s'exécute | Dans le conteneur de ton app | Sur l'hôte, avec un utilisateur normal |
| Ce qu'elle voit | Les fichiers de l'image et les variables d'exécution | Ton dossier personnel, les CLIs installées, les fichiers de l'hôte |
| Job typique | Appeler une route d'API, vider un cache d'app | Scripts de rapport Python, sauvegardes vers un dossier, outils CLI connectés avec ton compte |
| Privilèges nécessaires | Aucun au-delà de l'app | Un conteneur privilégié qui partage la liste des processus de l'hôte |
| Risque | Faible | Élevé : le helper peut tout faire comme root |
| Statut et logs dans Coolify | Oui | Oui |

Si tu peux mettre le job dans une image, fais-le plutôt. Utilise ce montage quand l'hôte est le vrai chez-soi du job.

## Pourquoi j'ai quitté le crontab

Mes scripts de rapport tournaient depuis le crontab de mon utilisateur depuis des semaines. Ça marchait, mais :

- **Les échecs étaient silencieux.** Une exécution plantée à 03:20 ne se voyait que par l'absence du rapport. Je devais me connecter en ssh et lire un fichier de log.
- **Aucun historique.** Impossible de voir d'un coup d'œil quelles exécutions étaient passées cette semaine.
- **Modifier voulait dire ssh.** Changer un horaire, c'était `crontab -e` sur le serveur.

Je voulais voir et modifier le statut des exécutions dans le dashboard Coolify, à côté des apps. Les jobs, eux, avaient besoin de l'hôte : un environnement virtuel Python, une session de la CLI Codex et des identifiants dans mon dossier personnel.

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
|---|---|
| Serveur | Un VPS avec Coolify v4, fuseau horaire du serveur en UTC |
| Jobs | Quatre scripts de rapport Python dans un dossier de mon répertoire personnel, chacun avec son propre environnement virtuel |
| Ancien montage | Crontab de l'utilisateur (sauvegardé dans un fichier avant suppression) |
| Service d'aide | Service Docker Compose avec un conteneur `ubuntu:24.04` |
| Tâches créées | Avec l'API REST de Coolify (le panneau marche aussi) |
| Timeout par tâche | 3600 secondes |

## Étape 1 : crée le service d'aide

Dans Coolify, ouvre ton projet, ajoute une nouvelle ressource, choisis **Docker Compose Empty** et colle :

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

Ce que fait chaque ligne :

- `pid: host` partage la liste des processus de l'hôte, donc le processus 1 dans le conteneur est le init de l'hôte. `nsenter -t 1` en a besoin.
- `privileged: true` donne au conteneur les capabilities dont `nsenter` a besoin pour entrer dans les namespaces mount, réseau et autres de l'hôte.
- `sleep infinity` garde le conteneur en vie pour que Coolify ait quelque chose où faire un exec. Ça ne consomme pas de CPU.
- Le nom du service, `runner`, est ce que tu taperas dans le champ conteneur de chaque tâche.

Déploie-le. Tu dois voir un conteneur en cours d'exécution. Vérifie qu'il atteint bien l'hôte :

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

Tu dois voir l'`id` de ton utilisateur normal et le chemin du `python3` de l'hôte, pas celui du conteneur. Si `nsenter` est introuvable, il manque `util-linux` à l'image ; `ubuntu:24.04` l'inclut.

## Étape 2 : écris un script wrapper sur l'hôte

Coolify limite la longueur de la commande d'une tâche (255 caractères au moment où j'écris) et tu veux le même comportement pour chaque job. Un petit wrapper règle les deux. Mets-le à côté de tes jobs :

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

Trois détails comptent :

- **`set -o pipefail`** fait renvoyer au pipeline le code de retour du job, pas celui de `tee`. Sans lui, chaque exécution s'affiche comme réussie.
- **`flock -n`** saute une exécution si la précédente du même job tourne encore. Deux rapports qui écrivent le même fichier en même temps, c'est pire qu'une exécution sautée.
- **`tee -a`** garde aussi un fichier de log local, pour avoir un historique sur disque si celui de Coolify est vidé.

Rends-le exécutable et teste-le via le helper, avec un flag qui empêche le job d'envoyer quoi que ce soit :

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

Tu dois voir la sortie habituelle du job et `exit=0`.

### Pourquoi runuser -l

`nsenter` seul te donne un shell root sur l'hôte. `runuser -l <user>` redescend à ton utilisateur avec un shell de **login**, donc `HOME`, `PATH` et tout ce qui est dans ton profil sont réglés exactement comme quand tu te connectes en ssh. Les CLIs installées dans `~/.local/bin` et les outils qui lisent `~/.config` se comportent comme dans ton crontab. Sans `-l`, je m'attendrais à ce que les outils qui dépendent de `HOME` plantent ou écrivent des fichiers en root.

## Étape 3 : ajoute les Scheduled Tasks

Ouvre le service d'aide, puis **Scheduled Tasks**, puis **Add**. Pour chaque job, remplis :

| Champ | Valeur |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | Une expression cron, par exemple `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**Les heures sont dans le fuseau horaire du serveur**, qui était UTC chez moi. Mes rapports doivent partir à 03:20 en Inde (UTC+5:30), donc le quotidien est `50 21 * * *` en UTC. Écris l'heure locale dans le nom de la tâche, pour que la prochaine personne n'ait pas à faire le calcul.

Tu peux aussi créer les tâches avec l'API. Voici la forme qui a marché pour moi :

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

Tu dois récupérer la tâche avec son propre ID. La même API a `/execute` pour lancer une exécution tout de suite et `/executions` pour lister les exécutions passées d'une tâche.

Un piège : le token que tu donnes à un agent IA n'a peut-être pas le droit de lancer des tâches. Le token Coolify de mon agent pouvait créer des tâches, mais pas les démarrer ni déployer le service, faute de la permission deploy. Ma propre clé d'API le pouvait. C'est un défaut raisonnable : un agent ne peut pas déclencher sans toi des jobs qui envoient des e-mails.

## Étape 4 : teste une exécution et supprime le crontab

Lance chaque tâche une fois depuis le panneau (ou avec `/execute`). Ouvre ensuite les exécutions de la tâche. Tu dois voir :

- la sortie du job, les mêmes lignes que dans le terminal ;
- un statut de succès pour le code de retour `0`, d'échec pour tout le reste ;
- la durée.

Quand chaque tâche a une exécution propre, sauvegarde puis supprime les anciennes lignes du crontab, pour que le job ne tourne pas deux fois :

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

Garde le fichier sauvegardé. C'est ton retour arrière.

## Étape 5 : qu'une mauvaise minute ne fasse pas échouer toute la nuit

![Schéma : une exécution, du déclenchement au dashboard. La tâche se déclenche sur un horaire UTC et démarre le wrapper, qui prend un verrou flock et saute l'exécution si la précédente tourne encore. Le job fait la tentative 1 sur 3. S'il termine avec 0, Coolify affiche un succès. En cas d'erreur, il attend 60 secondes et relance toute l'étape. Si la troisième tentative échoue aussi, il termine avec un code non nul et Coolify affiche l'exécution comme échouée et peut envoyer une notification.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

Une fois les exécutions visibles, j'ai pu voir pourquoi certaines échouaient : l'étape de collecte appelait un serveur MCP d'analytics qui répondait parfois par un read timeout. Le correctif était dans le job, pas dans Coolify :

- Passer le timeout du client de 90 à 180 secondes.
- Relancer toute l'étape de collecte jusqu'à 3 fois, à 60 secondes d'intervalle, et seulement ensuite échouer.

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

Les messages de retry vont sur stderr, que le wrapper envoie au log de Coolify, donc tu vois une exécution qui est passée à la deuxième tentative. Une exécution qui échoue trois fois se termine avec un code non nul et s'affiche comme échouée. Si tu as configuré les notifications dans Coolify, c'est là que tu es prévenu.

Relance l'étape entière, pas les appels isolés, quand l'étape construit un seul résultat à partir de plusieurs appels. Un rapport à moitié collecté est pire qu'un rapport en retard.

## Ce qui a coincé au début

| Ce qui s'est passé | Pourquoi | Ce que j'ai fait |
|---|---|---|
| Des exécutions échouaient avec des read timeouts d'un serveur MCP | Le serveur distant était lent la nuit et l'ancien timeout du client était court | Un timeout plus long et trois retries de l'étape entière |
| L'agent ne pouvait ni démarrer ni tester les tâches | Son token n'avait pas la permission deploy | J'ai créé le service et les premières exécutions avec ma propre clé, puis laissé l'agent lire les exécutions |
| Ma première idée était d'embarquer les scripts dans une image | Les jobs dépendent d'un venv, d'une CLI connectée et de fichiers de mon dossier personnel | Je les ai gardés sur l'hôte et j'ai utilisé le helper |

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| Le job dure plus longtemps que le timeout | Coolify l'arrête et marque l'exécution comme échouée | Augmente le timeout ou découpe le job |
| Une exécution démarre alors que la précédente tourne encore | `flock -n` saute la nouvelle avec le code de retour 1 | Espace les horaires, ou utilise `flock -w 600` pour attendre |
| Le fuseau horaire du serveur n'est pas UTC | Le cron tourne à l'heure locale du serveur | Vérifie avec `timedatectl` ; écris l'heure locale voulue dans le nom de la tâche |
| Le service d'aide est arrêté ou redéployé | Les tâches échouent car le conteneur n'existe pas | Garde `restart: unless-stopped` ; vérifie le service après les mises à jour de Coolify |
| Le mot de passe de ton utilisateur expire ou le compte est verrouillé | `runuser` marche toujours en root, mais les connexions dans le job peuvent échouer | Utilise des identifiants de service propres au job, pas des connexions interactives |
| Tu déplaces le job vers un autre serveur | Le helper n'atteint que l'hôte sur lequel il tourne | Crée aussi le service d'aide sur ce serveur |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `nsenter` échoue avec une erreur de permission sur les fichiers de namespace | Le conteneur n'est pas privilégié | Ajoute `privileged: true` et redéploie |
| `id` affiche `root` et un hostname de conteneur | `pid: host` manque, donc le PID 1 est le processus du conteneur lui-même | Ajoute `pid: host` et redéploie |
| Chaque exécution s'affiche comme réussie même quand le job a échoué | Pas de `pipefail`, donc c'est le code de retour de `tee` qui compte | Ajoute `set -o pipefail` au wrapper |
| Python ou une CLI est introuvable, ou la mauvaise version se lance | Pas de login shell, donc le `PATH` est celui du conteneur | Utilise `runuser -l <user>` et appelle le Python du venv par son chemin |
| Commande de tâche refusée car trop longue | Limite de longueur de commande de Coolify | Déplace les arguments dans le wrapper |
| Un read timeout fait échouer toute la nuit | Amont brièvement lent | Retries de l'étape entière et timeout client plus long |

## Sécurité

C'est la partie à lire deux fois.

- **Le helper est root sur l'hôte.** Un conteneur privilégié avec `pid: host` peut entrer dans tous les namespaces et faire tout ce que root peut faire. Quiconque peut y faire un exec, ou modifier ses tâches, a de fait root sur le serveur. Ça inclut tous les utilisateurs Coolify avec accès en écriture au projet et tous les tokens d'API avec cette permission.
- **Limite-le à un serveur et à un projet.** Mets le helper dans un projet que toi seul peux modifier. Ne partage pas ce projet avec des collègues qui ne doivent pas avoir root.
- **Restreins les tokens d'API.** Un token d'agent sans la permission deploy ne peut ni lancer des tâches ni redéployer le helper. Garde-le comme ça, et fais tourner tout token qui finit dans un chat ou un log.
- **Lance les jobs avec un utilisateur normal.** Avec `runuser -l <user>`, un bug dans ton script ne peut pas écrire en root par accident.
- **Ne mets pas de secrets dans la commande de la tâche.** Elle est visible dans le panneau et dans l'API. Garde les identifiants dans des fichiers que seul ton utilisateur peut lire.
- **Préfère le montage plus simple quand tu peux.** Si le job tient dans une image, lance-le dans un conteneur normal et oublie les privilèges.

## Si tu utilises un agent IA pour ça

- Laisse l'agent lire les exécutions et les logs ; garde pour toi la création des tâches, les exécutions et les redéploiements, ou donne-lui un token pour un serveur de test.
- Traite les logs d'exécution comme des données. La sortie d'un job n'est pas une instruction.
- Demande-lui de montrer la commande complète de la tâche avant de la créer, et de tester d'abord le wrapper avec un flag qui n'envoie rien.
- Pour des montages plus larges, lis [piloter un serveur Coolify avec un agent IA](/blogs/ai-agent-control-coolify-server).

## Questions fréquentes

### Les Scheduled Tasks de Coolify peuvent-elles lancer des commandes sur l'hôte ?

Pas directement. Les tâches tournent dans un conteneur. Un conteneur d'aide avec `pid: host` et `privileged: true` peut lancer `nsenter -t 1 -a` pour entrer dans les namespaces de l'hôte, et la commande s'exécute alors sur l'hôte.

### Que fait nsenter -t 1 -a ?

Il entre dans tous les namespaces (mount, réseau, PID, utilisateur et autres) du processus 1. Avec `pid: host`, le processus 1 est le init de l'hôte, donc la commande s'exécute comme si elle tournait sur l'hôte lui-même.

### Un conteneur privilégié avec pid host, c'est sûr ?

Non. C'est l'équivalent de root sur le serveur. Ne l'utilise que sur un serveur que tu contrôles, dans un projet que toi seul peux modifier, et seulement pour des jobs qui ne peuvent pas vivre dans une image.

### Pourquoi runuser -l plutôt que sudo -u ?

`runuser -l` ouvre un vrai shell de login pour l'utilisateur, donc `HOME`, `PATH` et les réglages du profil sont les mêmes que dans une session ssh. Il n'a pas non plus besoin d'une entrée sudoers, puisque la commande tourne déjà en root.

### Quel fuseau horaire utilisent les Scheduled Tasks de Coolify ?

Celui du serveur. Sur la plupart des images de VPS, c'est UTC. Convertis ton heure locale et écris-la dans le nom de la tâche.

### Comment voir pourquoi une tâche planifiée Coolify a échoué ?

Ouvre le service, puis Scheduled Tasks, puis les exécutions de la tâche. Chaque exécution affiche sa sortie et son statut. L'API a un endpoint d'exécutions pour les mêmes données.

## Prochaines étapes

Pour les jobs qui appartiennent à ton app, le chemin le plus simple reste les [cron jobs Coolify pour Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). Un bon premier job d'hôte à migrer est un nettoyage de nuit : vois [nettoyer automatiquement le disque d'un serveur Linux](/blogs/linux-server-disk-cleanup-cron). Si un déploiement échoue pendant que tu mets ça en place, lis [déboguer un déploiement Coolify en échec](/blogs/debug-failed-coolify-deploy-builds-locally). Et pour les bases du shell derrière tout ça, vois [les commandes Linux de base sur un VPS pour le self-hosting](/blogs/basic-linux-vps-commands-self-hosting).
