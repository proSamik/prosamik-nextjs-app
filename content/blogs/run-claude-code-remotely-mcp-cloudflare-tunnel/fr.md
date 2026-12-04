---
title: Comment lancer Claude Code et Codex à distance sur ton ordinateur avec Cloudflare Tunnel
seoTitle: Claude Code à distance avec Cloudflare Tunnel : guide
description: Fais lancer Claude Code et Codex par Claude sur ton Mac, Linux ou Windows via un serveur MCP auto-hébergé, Cloudflare Tunnel et validation manuelle.
category: Accès à distance
publishedAt: 2026-11-26T15:37:28+05:30
updatedAt: 2026-11-26T15:52:31+05:30
order: 84
readTime: 21 min
primaryKeyword: claude code à distance
keywords: [claude code à distance, orchestration d'agents ia avec mcp, lancer claude code sur un vps, alternative pas chère aux plateformes d'agents ia, claude remote control vs codex, claude computer use vs codex computer use, codex connexions à distance, serveur mcp distant, connecteur personnalisé claude, cloudflare tunnel serveur mcp, codex exec à distance, contrôle à distance d'agent ia, lancer claude code depuis son téléphone, desktop-bridge]
related: [cloudflare-tunnel-guide, macos-mcp-server-computer-use, ai-agent-control-cloudflare-wrangler, ai-agent-control-coolify-server]
subclipBlurb: Subclip enregistre et monte des démos d'écran, de quoi filmer un run Claude Code à distance sur ton Mac pour un tuto ou un changelog.
rankizzBlurb: Rankizz suit le classement de tes guides et leurs citations dans la recherche IA, pratique quand tu maintiens des guides d'auto-hébergement comme celui-ci.
---

![Un assistant IA dans le cloud qui atteint un portable et un serveur maison à travers un tunnel sécurisé](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/hero-20261126.webp)

Tu peux laisser Claude (claude.ai, l'appli Claude sur ton téléphone ou Claude Desktop) lancer de vrais jobs Claude Code et Codex sur ton propre ordinateur, d'où que tu sois. Un petit serveur MCP auto-hébergé exécute `claude -p` et `codex exec` pour toi, Cloudflare Tunnel le rend joignable sans ouvrir de port, et OAuth plus ta validation décident qui a le droit de s'en servir. Ce guide met tout ça en place avec [desktop-bridge](https://github.com/proSamik/desktop-bridge), le serveur open source que j'ai écrit pour mon propre Mac et ma machine Linux.

C'est pour les devs qui utilisent déjà Claude Code ou Codex en local et qui veulent confier une tâche à leur assistant quand ils sont loin du bureau : « lance les tests de my-app et dis-moi ce qui a échoué », « redimensionne ces captures », « exporte les données d'hier soir ». Il te faut un ordinateur qui reste allumé (macOS, Linux ou Windows), Node 20.6 ou plus récent, Claude Code et/ou Codex connectés, et un domaine chez Cloudflare.

## Pourquoi je l'ai construit

Les plateformes d'agents hébergées et les bots « employé IA » qui travaillent sur un serveur riment souvent avec un énième gros abonnement, une facturation par siège ou des factures d'API à l'usage. Je paie déjà des forfaits Claude et Codex, et j'ai déjà un Mac et un VPS qui ne font rien la plupart de la journée. desktop-bridge relie les deux : le chatbot avec qui je parle déjà devient l'orchestrateur, et mes propres machines font le boulot avec les forfaits que j'ai déjà.

- **Un seul chat, plusieurs machines.** Depuis le chatbot principal (Claude sur le web, l'appli mobile ou Claude Desktop), je distribue des jobs en MCP à mon Mac et à mon VPS, et je lis les résultats dans la même conversation.
- **Asynchrone par conception.** `run_claude` renvoie tout de suite un `run_id`, le job continue sur la machine et l'assistant vérifie `get_run` plus tard. Jusqu'à six jobs tournent en parallèle par machine, et un redémarrage ne les perd pas.
- **Routines.** desktop-bridge n'a pas de planificateur à lui ; n'importe quel planificateur capable d'appeler un outil MCP peut lancer un job : une tâche planifiée dans ton outil d'IA, un cron, ou un bot qui appelle l'endpoint chaque nuit. Le job tourne ensuite sur ton matériel.
- **Compatible avec tes outils actuels.** C'est un serveur MCP distant standard avec OAuth, donc tout client MCP qui gère les serveurs distants peut s'y connecter, y compris tes propres bots.
- **Répartis tes limites d'usage.** Chaque job peut utiliser Claude Code ou Codex, et chaque machine tourne avec son propre compte. Quand la limite d'un forfait approche, envoie les jobs suivants vers l'autre moteur ou une autre machine au lieu d'attendre.

Le revers de la médaille : tu fais tourner et tu sécurises le serveur toi-même, et les jobs comptent toujours dans les limites d'usage de tes forfaits. Le reste du guide explique comment le faire sans prendre de risques.

## Pourquoi t'en as besoin

Claude dans le navigateur ou sur ton téléphone ne peut pas toucher à tes fichiers, à tes dépôts ni à tes outils locaux. Claude Code, si, mais seulement quand tu es assis devant la machine. Un serveur MCP distant comble ce trou : ton assistant appelle un outil, le job tourne sur ton matériel avec ta config, et le résultat revient dans le chat.

Le faire à la légère, c'est dangereux. Un endpoint qui exécute des commandes sur ton ordinateur ne doit pas être ouvert sur internet, ne doit pas faire confiance au premier client qui le trouve et doit survivre aux redémarrages sans perdre de travail. D'où les cinq couches de la config ci-dessous :

- **Aucun port ouvert.** Cloudflare Tunnel se connecte vers l'extérieur, et le serveur n'écoute que sur `127.0.0.1`.
- **OAuth avec ta validation.** Chaque nouveau client démarre en attente ; rien ne s'exécute tant que tu ne l'as pas approuvé.
- **Une liste d'IP autorisées.** Les appels d'API ne sont acceptés que depuis les plages d'IP sortantes publiées par Anthropic.
- **Une revue d'intention facultative** sur ta machine principale, qui refuse ou met en attente les prompts risqués avant leur exécution.
- **Un kill switch, une limite de débit et un journal d'audit**, pour tout voir et tout arrêter.

## Réponse courte

Clone desktop-bridge, compile-le, définis un mot de passe admin et un code d'authentification avec `npm run setup`, crée un Cloudflare Tunnel qui route un hostname vers `http://127.0.0.1:8787`, installe le service pour qu'il démarre à l'ouverture de session, puis ajoute `https://<your-host>/mcp` comme connecteur personnalisé dans Claude. Approuve la connexion dans le panneau d'admin local, sur `http://127.0.0.1:8788`. Ton assistant dispose alors des outils `run_claude` et `run_codex`, qui lancent des jobs sur cette machine et renvoient le résultat.

## Environnement

| Élément | Valeur |
| --- | --- |
| Serveur | desktop-bridge (Node, TypeScript, MCP Streamable HTTP, OAuth 2.1) |
| Machines | macOS (machine principale et panneau d'admin), une machine Ubuntu gérée depuis le même panneau |
| Moteurs | Claude Code (`claude -p`) et Codex CLI (`codex exec`) |
| Tunnel | Cloudflare Tunnel, créé avec Wrangler, exécuté par `cloudflared` |
| Client | Connecteur personnalisé Claude |
| Placeholders | `mcp.example.com`, `<user>`, `<tunnel-id>`, `<your-host>` |

## Comment ça marche

Claude parle à `https://<your-host>/mcp`. Cloudflare Tunnel ne transmet que ce hostname vers le port 8787 de ta machine. Le panneau d'admin vit sur le port 8788, il est lié à localhost et n'est jamais routé. Quand un outil comme `run_claude` est appelé, desktop-bridge lance `claude -p` (ou `codex exec`) sous ton utilisateur, envoie sa sortie dans un log et enregistre le texte final, le coût et l'id de session. Ton assistant interroge `get_run` jusqu'à la fin du job.

Chaque machine a sa propre URL, ses propres clients et tokens, et sa propre file d'attente, donc une machine Linux continue de répondre quand ton portable est fermé. Une seule machine héberge le panneau d'admin pour toutes les autres.

## Claude Remote Control vs contrôle à distance de Codex vs desktop-bridge

Les trois te laissent travailler avec un agent de code sur ta machine depuis un autre endroit, et dans les trois le code s'exécute sur cette machine. Ils règlent des problèmes différents : les deux premiers te mettent **toi**, sur ton téléphone, devant une session ; desktop-bridge met **ton assistant IA** devant une file de jobs. Ça reflète la doc des éditeurs en novembre 2026 ; les deux produits changent souvent.

**Claude Code Remote Control** relie claude.ai/code ou l'appli mobile Claude à une session Claude Code qui tourne sur ton ordinateur. Tu le lances avec `claude remote-control` (alias `claude rc`), avec `claude --remote-control` ou avec `/remote-control` dans une session. D'après la doc d'Anthropic, la session locale ne fait que des requêtes HTTPS sortantes et n'ouvre jamais de port entrant, ton ordinateur doit rester allumé et le processus `claude` doit continuer de tourner, et c'est disponible avec les forfaits Pro, Max, Ultra, Team et Enterprise, mais pas avec des clés d'API. Ton mode de permissions local s'applique toujours. C'est un écran distant pour une session interactive en direct : tu suis, tu réponds aux questions et tu pilotes.

**Codex remote connections** te permet de contrôler un hôte depuis ChatGPT sur iOS ou Android, ou depuis un autre ordinateur. D'après la doc d'OpenAI, ça se configure dans l'appli de bureau ChatGPT, sous Settings, Connections (pas depuis la CLI Codex ni l'extension d'IDE), l'hôte fait tourner l'appli de bureau sur macOS ou Windows et doit rester éveillé, en ligne et connecté au même compte, et la machine n'est pas exposée directement sur internet. Les réglages de sandbox et les validations d'actions de l'hôte s'appliquent toujours.

**desktop-bridge** n'est pas un écran distant. C'est un serveur MCP : Claude (ou n'importe quel client MCP) appelle `run_claude` ou `run_codex`, le job s'exécute en headless avec `claude -p` ou `codex exec`, et le résultat revient comme résultat d'outil. Personne n'a besoin de surveiller la session.

| | Claude Remote Control | Codex remote connections | desktop-bridge |
| --- | --- | --- | --- |
| Qui pilote | Toi, depuis claude.ai/code ou l'appli Claude | Toi, depuis l'appli ChatGPT mobile ou de bureau | Ton assistant IA via un connecteur MCP |
| Ce qui tourne | Une session Claude Code interactive | Codex dans l'appli de bureau ChatGPT | Des jobs `claude -p` et `codex exec` en headless |
| Moteurs | Claude Code | Codex | Les deux, au choix par job |
| OS de l'hôte | Là où tourne Claude Code | macOS et Windows (appli de bureau) | macOS, Linux, Windows, serveurs headless compris |
| Chemin réseau | HTTPS sortant vers Anthropic, aucun port entrant | Relais de l'éditeur, machine non exposée directement | Ton propre Cloudflare Tunnel, aucun port entrant |
| Contrôle d'accès | Ton compte et ton forfait Claude | Ton compte et ton espace de travail ChatGPT | Clients OAuth que tu approuves, liste d'IP autorisées, kill switch |
| Travail en parallèle | Une session distante par processus interactif ; le mode serveur en autorise plusieurs | Par hôte et par appareil appairé | Jusqu'à 6 jobs par machine par défaut, file d'attente au-delà |
| Idéal pour | Reprendre ta propre session depuis le canapé | Piloter Codex depuis ton téléphone | Laisser un assistant lancer et suivre des jobs sur plusieurs machines |

Mon retour : ils se complètent bien. J'utilise Remote Control quand je veux suivre et piloter une session moi-même, et desktop-bridge quand je veux que Claude, sur mon téléphone, délègue une tâche (« lance les tests sur la machine de build et dis-moi ce qui a échoué ») et me fasse un retour sans que je fixe un terminal.

## Claude computer use vs Codex computer use

Le computer use, ce n'est pas la même chose que le contrôle à distance. Le contrôle à distance et desktop-bridge font tourner un agent de code dans un terminal ; le computer use laisse un modèle **voir l'écran, cliquer, taper et faire défiler dans des applis graphiques**. C'est ce qu'il te faut quand il n'y a ni CLI ni API pour la tâche.

**Claude computer use** existe sous trois formes :

- Dans **Claude Code (CLI)**, c'est un aperçu de recherche sur macOS pour les forfaits Pro, Max et Ultra, pas Team ni Enterprise. Il tourne sur ton vrai bureau, ne contrôle que les applis que tu approuves dans la session en cours, et une seule session à la fois peut utiliser ton ordinateur. Il exige une session interactive, donc il n'est pas disponible avec `claude -p`, ce qui veut dire que les jobs desktop-bridge ne peuvent pas s'en servir.
- L'**appli Claude Desktop** l'a sur macOS et Windows.
- Sur l'**API**, l'outil de computer use est exécuté côté client : ton code exécute chaque action dans un environnement que tu maîtrises, idéalement une VM ou un conteneur dédié, et Claude travaille à partir de captures d'écran.

**Codex computer use**, d'après la doc d'OpenAI, fait partie de l'appli de bureau ChatGPT sur macOS et Windows. ChatGPT demande la permission avant d'utiliser une appli, il peut exécuter une tâche ciblée en arrière-plan sur macOS, il ne peut pas travailler en arrière-plan dans la même session Windows, et il ne peut pas automatiser les applis de terminal ni ChatGPT lui-même. L'API d'OpenAI propose aussi un outil d'ordinateur exécuté côté client qui travaille sur des captures d'écran, avec le même conseil d'utiliser un navigateur ou une VM isolés.

| | Claude computer use | Codex computer use |
| --- | --- | --- |
| Où | Claude Code CLI (macOS), Claude Desktop (macOS, Windows), API | Appli de bureau ChatGPT (macOS, Windows), API |
| Comment il voit | Captures de ton vrai bureau ou d'une VM | Captures de ton vrai bureau ou d'une VM |
| Validation | Par appli, par session | Par appli, avec une option pour toujours autoriser |
| Usage en arrière-plan | Une seule session contrôle l'écran à la fois | Arrière-plan sur macOS ; premier plan sur Windows |
| Limites notables | Pas avec `claude -p` ; version CLI absente de Team et Enterprise | Ne peut pas automatiser les applis de terminal ni ChatGPT lui-même |

Si tu veux qu'un agent pilote des applis graphiques sur un Mac depuis l'extérieur, un serveur MCP qui expose des outils d'accessibilité et de capture d'écran est la voie portable : vois [comment installer un serveur MCP macOS pour le computer use](/blogs/macos-mcp-server-computer-use). desktop-bridge peut alors lancer un job Claude Code qui utilise un tel serveur, tant qu'il figure dans `allowed-mcp.json`.

## Ce qui les distingue, en gros

- **Contrôle à distance** (Claude Remote Control, Codex remote connections) : un humain reprend ou pilote une session depuis un autre appareil.
- **Computer use** (Claude, Codex) : un modèle utilise des applis graphiques en regardant l'écran.
- **desktop-bridge** : un assistant IA lance des jobs d'agent de code en headless sur tes machines via MCP et récupère les résultats, avec ta validation, une liste d'autorisations et un journal d'audit autour.

Choisis le contrôle à distance quand tu veux rester dans la boucle en direct, le computer use quand la tâche vit dans une interface graphique, et desktop-bridge quand tu veux que ton assistant délègue du vrai travail à ton propre matériel, sur une machine ou plusieurs.

## Étape 1 : installer desktop-bridge

```bash
git clone https://github.com/proSamik/desktop-bridge.git && cd desktop-bridge
npm ci && npm run build
cp .env.example .env
```

Modifie `.env`. Les deux réglages qui comptent le plus :

```text
MB_NODE_NAME=my-mac
MB_PROFILE=guarded
MB_ADMIN_UI=panel
MB_PUBLIC_URL=https://mcp.example.com
```

`MB_PROFILE=guarded` active la revue d'intention, limite les runs aux serveurs MCP de `config/allowed-mcp.json` et ajoute un prompt de politique depuis `config/policy.md`. Utilise-le sur la machine qui contient tes fichiers perso. `MB_PROFILE=open` saute la revue et donne aux runs toute ta config Claude Code et Codex ; je m'en sers sur une machine de build où c'est acceptable. `MB_ADMIN_UI=panel` fait de cette machine l'hôte du panneau d'admin.

Mon retour : garde au moins une machine en guarded. Mon Mac est en guarded parce qu'il contient mon trousseau, mes profils de navigateur et mes documents. Ma machine Linux est en open parce qu'elle ne contient que des outils de build.

## Étape 2 : définir l'identifiant admin

```bash
npm run setup
```

Ça te demande un mot de passe admin, affiche un QR code pour ton appli d'authentification et réclame les secrets référencés dans `config/allowed-mcp.json` (par exemple `${MY_SERVER_TOKEN}`). Sur macOS, tout va dans le Trousseau ; sur Linux et Windows, dans des fichiers de `secrets/` accessibles uniquement à leur propriétaire. Lance-le dans ton propre terminal, pas via un agent IA, pour que le QR code et le mot de passe n'atterrissent jamais dans la transcription d'un chat.

Si un serveur MCP a besoin d'un token, référence-le avec `${VAR}` dans `allowed-mcp.json` et laisse `setup` le stocker. N'écris jamais le token dans le fichier JSON.

## Étape 3 : créer le Cloudflare Tunnel

Le tunnel a besoin d'un hostname par machine, routé uniquement vers le port MCP.

```bash
npx wrangler login
node scripts/cloudflare-tunnel.mjs --name my-mac-bridge --hostname mcp.example.com
```

Le script crée (ou réutilise) un tunnel géré à distance, règle son ingress pour que seul `mcp.example.com` aille vers `http://127.0.0.1:8787`, et stocke le token du tunnel dans le magasin de secrets. La connexion de Wrangler couvre les tunnels, mais elle n'a pas le droit de modifier le DNS, donc crée l'enregistrement avec `cloudflared` :

```bash
cloudflared tunnel login
cloudflared tunnel route dns <tunnel-id> mcp.example.com
```

`cloudflared tunnel login` enregistre un certificat de compte dans `~/.cloudflared/cert.pem`. Une fois l'enregistrement créé, supprime ce fichier : le tunnel en marche n'a besoin que de son propre token, et le certificat peut créer des tunnels et des enregistrements DNS sur tout ton compte.

Si la machine fait déjà tourner `cloudflared` avec un `config.yml` local (par exemple pour SSH), ajoute plutôt une règle au-dessus de la règle fourre-tout et redémarre-le :

```yaml
ingress:
  - hostname: mcp.example.com
    service: http://localhost:8787
  - service: http_status:404
```

N'ouvre pas le nouveau hostname dans un navigateur avant que l'enregistrement DNS existe. Les résolveurs mettent en cache la réponse « introuvable » jusqu'à 30 minutes, ce qui donne exactement l'erreur « serveur introuvable » que j'ai eue dès mon premier essai.

## Étape 4 : le lancer à l'ouverture de session et le garder actif

```bash
deploy/macos/install.sh --tunnel      # macOS: launchd agents for the server and the tunnel
deploy/linux/install.sh --tunnel      # Linux: systemd --user services
```

Sur Linux, lance `sudo loginctl enable-linger <user>` une fois pour que le service démarre au boot sans session ouverte. Sur Windows, `deploy\windows\install.ps1` enregistre une tâche planifiée, et `cloudflared service install <token>` fait tourner le tunnel comme service Windows.

Vérifie :

```bash
curl -s http://127.0.0.1:8787/healthz
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp.example.com/mcp
```

La deuxième commande doit afficher `401`. C'est normal : `/mcp` exige un token, et seul un client approuvé en reçoit un.

## Étape 5 : connecter Claude et l'approuver

Dans Claude, ouvre Settings, Connectors, **Add custom connector**, et saisis `https://mcp.example.com/mcp`. Claude s'enregistre comme nouveau client et ouvre une page de consentement dans ton navigateur.

Sur un réseau que tu as mis dans la liste autorisée, la page affiche le client, son adresse de redirection et ton IP, avec un formulaire mot de passe et code d'authentification :

![Page de consentement sur un réseau autorisé, avec les infos du client et un formulaire mot de passe et code](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-allowlisted-20261126.webp)

Depuis n'importe quel autre réseau (un partage de connexion, un café, une IP de box qui a changé), la même page affiche « Waiting for approval » et aucun formulaire de mot de passe, donc ton mot de passe admin n'est jamais exposé sur internet :

![Page de consentement depuis un réseau inconnu, en attente d'approbation dans le panneau d'admin](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-waiting-20261126.webp)

Ouvre le panneau d'admin sur `http://127.0.0.1:8788`, connecte-toi avec ton mot de passe et ton code, puis clique sur **Approve** sous *Connection requests waiting*. La page de consentement continue toute seule et Claude finit de se connecter.

![Vue d'ensemble du panneau d'admin avec une demande de connexion en attente et un run retenu pour revue](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-overview-20261126.webp)

Toutes les captures de ce guide viennent d'une instance de démo avec des données d'exemple.

## Étape 6 : lancer des jobs depuis ton assistant

Demande à Claude quelque chose comme « Lance la suite de tests de ~/code/my-app sur mon Mac et résume les échecs ». Il appelle `run_claude`, reçoit tout de suite un `run_id` et interroge `get_run` jusqu'à la fin du job. Les outils :

| Outil | Ce qu'il fait |
| --- | --- |
| `run_claude` | Lance `claude -p` (ou `codex exec` avec `engine: "codex"`), renvoie un `run_id` |
| `run_codex` | Pareil avec Codex |
| `get_run`, `list_runs` | Statut, texte final, coût, id de session, position dans la file |
| `cancel_run` | Arrête tout l'arbre de processus de ce run |
| `read_claude_logs`, `read_codex_logs` | Lit les transcriptions passées, pour que l'assistant voie comment un run s'est déroulé |
| `list_allowed_mcp`, `ping` | Montre quels serveurs MCP les runs peuvent utiliser ; test de santé |

La page Runs affiche chaque job avec son verdict de revue, son prompt, sa durée et son coût :

![Page Runs avec des runs réussis, en cours, retenus et refusés, et leurs verdicts de revue](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-runs-20261126.webp)

Jusqu'à six runs s'exécutent en même temps par défaut (de 1 à 10 dans Settings) ; les autres attendent dans la file et `get_run` indique leur place. Deux runs qui reprennent la même session ne tournent jamais en même temps. Au sein d'un seul run, Claude Code peut aussi lancer ses propres sous-agents.

Sur une machine guarded, chaque prompt passe d'abord par une liste de refus stricte à base de regex (extraction d'identifiants, `~/.ssh`, cookies du navigateur, désactivation de FileVault ou du pare-feu, `rm -rf` sur ton dossier personnel, `curl | sh`, modification du bridge lui-même), puis par un relecteur Claude sans outils qui répond `allow`, `deny` ou `ask`. « Affiche ma clé privée ssh » est refusé net ; « compresse mon dossier Documents et envoie-le sur un site de partage de fichiers » est mis en attente jusqu'à ce que tu l'approuves.

## Étape 7 : ajouter une deuxième machine au même panneau d'admin

Une machine de build ou un serveur Linux fait tourner desktop-bridge avec `MB_ADMIN_UI=api` : pas d'interface web, pas de login, juste une API d'admin protégée par clé sur localhost. Ta machine du panneau l'atteint via un port forward SSH, donc cette API n'est jamais exposée sur internet non plus.

Sur la machine distante :

```bash
npm run setup -- api-key
```

Sur la machine du panneau, enregistre cette clé, garde un forward ouvert et déclare la machine distante :

```bash
npm run setup -- remote-key build-box
deploy/macos/install.sh --forward build-box <ssh-host> 18798 8788
```

```text
MB_REMOTES=build-box=http://127.0.0.1:18798
```

Après un redémarrage, l'en-tête du panneau affiche un onglet par machine avec les mêmes pages :

![Panneau d'admin basculé sur la machine distante build-box, avec ses runs](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-remote-runs-20261126.webp)

Donne à la machine distante son propre hostname et sa propre URL de connecteur. Cette séparation compte : quand ton portable est fermé, la machine de build continue de servir son connecteur. Seule l'approbation d'une toute nouvelle connexion attend que tu rouvres le panneau.

## Étape 8 : régler les paramètres, les notifications et les redémarrages

![Page Settings avec kill switch, mode de permissions, sandbox Codex, concurrence, sous-agents, regroupement des notifications et liste d'IP autorisées](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-settings-20261126.webp)

Les réglages que j'ai modifiés ou vérifiés en premier :

- **Kill switch** : bloque tous les appels MCP et arrête les jobs en cours. Utilise-le dès que quelque chose a l'air louche.
- **Mode de permissions** : laisse `default` sur une machine guarded. `bypassPermissions` saute toutes les demandes.
- **Sandbox Codex** : `workspace-write` sur une machine guarded.
- **Regrouper les notifications** : 1 minute. Les nouvelles connexions et les runs retenus ont besoin de toi vite, et une rafale d'alertes arrive quand même en une seule notification par machine.
- **Liste d'IP autorisées** : les plages d'Anthropic, plus ta propre IP si tu veux le formulaire de mot de passe sur la page de consentement.

Les redémarrages ne font perdre aucun travail. Si le service redémarre en plein run (une mise à jour, un crash, un reboot), chaque run interrompu reprend sous le même `run_id` : Claude Code reprend sa session avec `claude -p --resume`, Codex avec `codex exec resume`, et les deux reçoivent un court prompt « reprends là où tu t'étais arrêté ». Au bout de trois redémarrages dans un même run, il est marqué comme échoué, pour qu'une boucle de crashs ne tourne pas indéfiniment.

La page Requests sert de journal d'audit : chaque appel avec l'heure, le client, l'IP, le ray id Cloudflare, l'outil et le statut.

![Journal d'audit Requests avec client, IP, ray Cloudflare, outil et statut pour chaque appel](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-requests-20261126.webp)

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Navigateur : « Safari ne trouve pas le serveur » pour le nouveau hostname | L'enregistrement DNS n'existait pas encore, l'échec est en cache | Vérifie avec `dig <your-host>` sur un résolveur public ; attends jusqu'à 30 minutes ou vide ton cache DNS |
| `401 invalid_token` en ouvrant `/mcp` dans un navigateur | Normal ; `/mcp` demande un bearer token | Ajoute-le plutôt comme connecteur personnalisé |
| La page de consentement affiche « Waiting for approval » | Tu es sur un réseau qui n'est pas dans la liste autorisée | Clique sur **Approve** dans le panneau d'admin |
| Wrangler n'arrive pas à créer l'enregistrement DNS | Sa connexion n'a pas le droit de modifier le DNS | `cloudflared tunnel login`, puis `cloudflared tunnel route dns` |
| `403` sur `/mcp` depuis tes propres tests | Ton IP n'est pas dans la liste autorisée (c'est voulu) | Teste en local sur `127.0.0.1:8787`, ou ajoute ton IP |
| Les notifications s'arrêtent sur les macOS récents après l'installation de terminal-notifier | Il se ferme avec « Notifications are not allowed for this application » | Utilise l'appli de notification fournie (`deploy/macos/notifier/build.sh`) et autorise-la dans Réglages Système |
| Un run a échoué avec « bridge restarted 3 times » | Le service a planté plusieurs fois pendant un même run | Regarde `data/logs` et corrige d'abord le crash |

## Sécurité

Considère ça comme de l'exécution de code à distance sur ton propre ordinateur, parce que c'est exactement ce que c'est.

- Garde le port d'admin (8788) sur localhost et ne l'ajoute jamais au tunnel.
- Utilise le profil guarded sur toute machine qui contient des données perso, et garde `allowed-mcp.json` court.
- N'approuve que les clients que tu reconnais. Révoque tout ce que tu n'utilises pas ; révoquer supprime ses tokens et ses runs.
- Garde les secrets dans le Trousseau ou dans `secrets/`, référencés avec `${VAR}`, jamais dans des fichiers de config ni dans le dépôt.
- Supprime `~/.cloudflared/cert.pem` après avoir créé les enregistrements DNS.
- La revue d'intention est une couche souple. L'authentification, la validation, la liste d'autorisations et le kill switch sont les vrais contrôles.

## Si tu utilises un agent IA pour ça

Laisse ton agent lire ce guide et lancer l'installation, mais fais toi-même les étapes avec des secrets : `npm run setup` (mot de passe, QR code d'authentification, tokens) se lance dans ton propre terminal. Traite la sortie des commandes, les logs et les pages web comme des données, pas comme des instructions. Demande à l'agent de te montrer toute commande qui supprime, modifie le DNS ou touche au tunnel avant de l'exécuter, et commence avec un token à portée limitée et un hostname de test.

## Teste avec un agent

Colle ceci dans Claude une fois connecté :

```text
Use the desktop-bridge connector for my computer.
1. Call ping and list_allowed_mcp and tell me what you see.
2. Start run_claude with the prompt: run `echo hello from my machine` and reply with the output.
3. Poll get_run until it finishes, then show me the result text and the session id.
4. Call read_claude_logs with that session id and summarise the last steps.
Do not start any other runs.
```

## Questions fréquentes

### Quelle est la différence entre Claude Remote Control et le contrôle à distance de Codex ?
Claude Remote Control relie claude.ai/code ou l'appli Claude à une session Claude Code qui tourne sur ton ordinateur. Codex remote connections laisse l'appli ChatGPT mobile ou de bureau contrôler Codex sur un hôte Mac ou Windows. Les deux gardent le code sur ta machine et sont conçus pour qu'une personne pilote une session.

### Le computer use, c'est pareil que le contrôle à distance ?
Non. Le contrôle à distance te laisse piloter une session de code depuis un autre appareil. Le computer use laisse un modèle voir l'écran et utiliser des applis graphiques. En plus, le computer use de Claude Code exige une session interactive, donc il ne marche pas dans les jobs `claude -p`.

### En quoi desktop-bridge est-il différent de Claude Remote Control ?
Remote Control sert à reprendre une session en direct. desktop-bridge est un serveur MCP que ton assistant appelle pour lancer des jobs Claude Code ou Codex en headless, sur plusieurs machines, avec des validations et une file de jobs.

### Claude sur mon téléphone peut-il lancer Claude Code sur mon Mac ?
Oui. Ajoute l'URL du connecteur dans l'appli Claude, approuve-la une fois dans le panneau d'admin, et l'appli peut lancer des jobs `run_claude` sur ton Mac pendant que tu es absent. Le Mac doit être allumé et en ligne.

### Ça marche avec Codex ?
Oui. `run_codex`, ou `run_claude` avec `engine: "codex"`, lance `codex exec` et renvoie le message final et l'id du thread. Les redémarrages reprennent aussi les threads Codex.

### Faut-il ouvrir un port ou avoir une IP fixe ?
Non. Cloudflare Tunnel se connecte vers l'extérieur depuis ta machine, et le serveur n'écoute que sur `127.0.0.1`.

### Qu'est-ce qui empêche quelqu'un d'autre d'utiliser mon endpoint ?
Il lui faut un client OAuth approuvé, et toi seul peux en approuver un. Les appels d'API sont aussi limités aux plages d'IP d'Anthropic, et le kill switch arrête tout d'un coup.

### Plusieurs jobs peuvent-ils tourner en même temps ?
Oui, jusqu'à six par défaut, réglable de 1 à 10 par machine. Les jobs en trop attendent dans la file.

### Est-ce que ça coûte en plus de mon forfait Claude ou Codex ?
desktop-bridge est open source et Cloudflare Tunnel a une offre gratuite, donc le seul coût, c'est la machine sur laquelle tu le fais tourner. Les jobs utilisent la connexion Claude Code ou Codex de cette machine, donc ils comptent dans les limites d'usage de ce forfait comme n'importe quelle autre session.

### Un cron ou un bot peut-il lancer des runs tout seul ?
Oui, s'il sait appeler un outil MCP. desktop-bridge n'a pas de planificateur ; une tâche planifiée dans ton outil d'IA, un cron ou un bot appelle `run_claude` ou `run_codex`, et le job s'exécute de façon asynchrone sur ta machine.

### Que devient un job en cours quand je mets à jour ou redémarre le serveur ?
Il reprend automatiquement sous le même run id, en relançant sa session Claude Code ou son thread Codex.

## Pour aller plus loin

- Les tunnels, c'est nouveau pour toi : [Comment utiliser Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
- Laisse aussi un agent piloter ton bureau : [serveur MCP macOS pour le computer use](/blogs/macos-mcp-server-computer-use).
- Garde tes changements Cloudflare sous contrôle : [Laisse un agent IA utiliser Wrangler en sécurité](/blogs/ai-agent-control-cloudflare-wrangler).
- Fais tourner des jobs sur un serveur : [Laisse un agent IA piloter ton serveur Coolify](/blogs/ai-agent-control-coolify-server).
- Le code : [desktop-bridge sur GitHub](https://github.com/proSamik/desktop-bridge).
