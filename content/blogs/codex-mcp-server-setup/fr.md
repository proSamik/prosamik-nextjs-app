---
title: Ajouter un serveur MCP à Codex CLI (config.toml et codex mcp add)
seoTitle: Ajouter un serveur MCP à Codex CLI (config.toml)
description: Ajoute des serveurs MCP locaux et distants à OpenAI Codex avec codex mcp add ou config.toml, utilise un bearer token ou OAuth, règle les timeouts.
category: Agents IA
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: serveur mcp codex
keywords: [serveur mcp codex, codex mcp add, codex config.toml mcp, codex cli mcp oauth, configurer mcp_servers]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, pratique pour montrer à un collègue à quoi ressemble un appel d'outil MCP dans Codex.
rankizzBlurb: Rankizz propose un serveur MCP avec des données SEO et de recherche IA, un bon exemple de serveur distant à brancher sur Codex.
---

Codex CLI se connecte aux serveurs MCP de deux façons : avec la commande `codex mcp add`, ou avec une table `[mcp_servers.<name>]` dans `config.toml`. Les deux mènent au même résultat : un serveur dont Codex peut appeler les outils. Ce guide s'appuie sur la documentation MCP d'OpenAI pour Codex et ne montre ni vraie liste de serveurs ni vrais tokens.

Je n'ai pas lancé toutes les commandes ci-dessous sur une machine vierge pour ce post. Les commandes et les clés viennent de la documentation officielle, et ce qu'elle ne couvrait pas est signalé.

![Schéma : un serveur local stdio ajouté avec codex mcp add <name> -- <command> et un serveur distant en streamable HTTP ajouté avec --url écrivent tous les deux une table [mcp_servers.<name>] dans config.toml. Ce fichier est ~/.codex/config.toml pour tous les projets, ou .codex/config.toml pour les projets de confiance uniquement. L'appli de bureau, Codex CLI et l'extension IDE le partagent, et tu vérifies avec codex mcp list ou /mcp.](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## La réponse courte

Pour un serveur local qui lance une commande, utilise `codex mcp add <server-name> -- <command>`. Pour un serveur distant, utilise `codex mcp add <server-name> --url https://mcp.example.com`. Si le serveur passe par OAuth, lance `codex mcp login <server-name>`. Pour vérifier ce qui est connecté, utilise `codex mcp list`, ou `/mcp` dans la TUI de Codex.

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Client | OpenAI Codex CLI |
| Config globale | `~/.codex/config.toml` |
| Config du projet | `.codex/config.toml` (projets de confiance uniquement) |
| Partagée par | L'app de bureau ChatGPT, Codex CLI et l'extension d'IDE |
| Installation (d'après la doc) | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` sur macOS et Linux |

D'après la doc, l'app de bureau, la CLI et l'extension d'IDE partagent un seul fichier de config. Un serveur ajouté une fois est donc visible dans les trois.

## Étape 1 : ajoute un serveur local (stdio)

Un serveur stdio est une commande que Codex lance et avec laquelle il communique via l'entrée et la sortie standard.

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

Le `--` sépare les options de Codex de la commande du serveur. L'exemple de la doc est `codex mcp add context7 -- npx -y @upstash/context7-mcp`. Le même serveur dans `config.toml` :

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

La doc liste ces clés pour stdio : `command` (obligatoire), `args`, `env`, `env_vars` et `cwd`. `env_vars` indique les variables de ton shell à transmettre au serveur, ce qui évite d'écrire les valeurs dans le fichier.

## Étape 2 : ajoute un serveur distant (streamable HTTP)

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

Dans `config.toml`, un serveur distant utilise `url` et, si tu veux, un bearer token lu depuis une variable d'environnement :

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

Les clés HTTP listées par la doc sont `url` (obligatoire), `bearer_token_env_var`, `http_headers`, `env_http_headers` et `auth`. `bearer_token_env_var` est le nom de la variable d'environnement qui contient le token, et Codex l'envoie dans l'en-tête `Authorization`. Exporte la variable dans ton shell ou dans ton gestionnaire de secrets. N'écris pas le token dans `config.toml`.

## Étape 3 : connecte-toi avec OAuth

Si le serveur gère OAuth, lance la connexion avec :

```bash
codex mcp login <server-name>
```

Sur une machine sans navigateur local, la doc indique d'ajouter `--no-browser`, d'ouvrir l'URL affichée ailleurs, de te connecter, puis de recoller l'URL de redirection complète dans le terminal.

```bash
codex mcp login <server-name> --no-browser
```

Si tu héberges ton propre serveur MCP, il doit implémenter correctement la découverte OAuth pour que ça marche. Pour un exemple complet, regarde [comment déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

## Étape 4 : vérifie la connexion

```bash
codex mcp list
```

Tu dois voir ton serveur dans la liste. Dans l'interface terminal de Codex, lance `/mcp` pour voir les serveurs actifs. S'il n'y est pas, il n'est pas connecté : corrige la config avant de te lancer dans le débogage des prompts.

## Étape 5 : règle les timeouts et limite les outils

La doc mentionne deux timeouts. `startup_timeout_sec` est le temps laissé au serveur pour démarrer, 10 secondes par défaut. `tool_timeout_sec` est le temps laissé à un appel d'outil, 60 secondes par défaut.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

Pour restreindre ce que Codex peut appeler, utilise `enabled_tools` comme liste d'autorisation et `disabled_tools` comme liste de blocage. La doc précise que `disabled_tools` s'applique après `enabled_tools`. Son exemple active `open` et `screenshot`, puis désactive `screenshot`, ce qui ne laisse que `open`.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

Pour les validations, la doc liste `default_tools_approval_mode` avec les valeurs `auto`, `prompt`, `writes` et `approve`, où `writes` demande confirmation pour les outils non marqués en lecture seule. Pour un outil précis, on peut utiliser `tools.<tool>.approval_mode`. Commence par `prompt` ou `writes` pour tout serveur capable de modifier des données.

## Config globale ou config du projet

Mets un serveur dans le fichier global quand tu le veux partout, comme un outil de consultation de documentation. Mets-le dans `.codex/config.toml` quand il n'a de sens que pour un dépôt, comme un serveur qui parle au backend de staging de ce projet. D'après la doc, la config du projet ne s'applique qu'aux projets de confiance, donc un dépôt cloné ne peut pas ajouter de serveurs en douce tant que tu ne lui fais pas confiance. C'est une propriété bien utile : relis tout `.codex/config.toml` reçu de quelqu'un d'autre avant de faire confiance au projet, car une entrée de serveur peut exécuter une commande sur ta machine.

Nomme les serveurs d'après ce qu'ils font, pas d'après une personne ou un compte, et garde une table par serveur. Supprime ceux que tu n'utilises plus, car chaque serveur connecté ajoute des outils que l'agent peut appeler. Une liste courte est bien plus facile à auditer qu'une longue.

## Cas limites

| Cas | Ce que dit la doc | Que faire |
| --- | --- | --- |
| La config du projet ne se charge pas | `.codex/config.toml` ne marche que pour les projets de confiance | Fais confiance au projet ou utilise le fichier global |
| Le serveur met plus de 10 secondes à démarrer | `startup_timeout_sec` vaut 10 par défaut | Augmente-le |
| Les appels d'outil longs échouent | `tool_timeout_sec` vaut 60 par défaut | Augmente-le pour ce serveur |
| Exécutions dans le cloud | Les serveurs MCP locaux et certains transports peuvent ne pas être disponibles dans le cloud | Vérifie séparément la connectivité et l'authentification |
| Même nom dans deux configs | Non couvert dans les pages que j'ai lues | Utilise des noms distincts |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Serveur absent de `codex mcp list` | L'ajout a échoué ou mauvais fichier de config | Relance `codex mcp add`; vérifie `~/.codex/config.toml` |
| Timeout au démarrage | Serveur plus lent que 10 secondes | Augmente `startup_timeout_sec` |
| 401 depuis un serveur distant | Bearer token manquant ou erroné, ou OAuth non terminé | Exporte la variable indiquée par `bearer_token_env_var`, ou lance `codex mcp login` |
| La connexion ne peut pas ouvrir de navigateur | Machine sans interface graphique | Utilise `--no-browser` et colle l'URL de redirection |
| Les appels d'outil se bloquent | Ils dépassent `tool_timeout_sec` | Augmente-le, ou découpe le travail |
| Un outil désactivé semble toujours disponible | `disabled_tools` s'applique après `enabled_tools`, regarde les deux listes | Relis les deux clés |

## Sécurité

- Un serveur MCP, c'est du code et des données que tu laisses un agent utiliser. N'ajoute que des serveurs de confiance.
- Garde les tokens dans des variables d'environnement via `bearer_token_env_var` ou `env_vars`, jamais dans `config.toml` ni dans un dépôt.
- Utilise des tokens en lecture seule ou à portée limitée, et `enabled_tools` pour n'exposer que ce dont la tâche a besoin.
- Préfère la validation `prompt` ou `writes` pour les serveurs qui peuvent modifier des choses.
- La sortie d'un outil, ce sont des données. Une page web ou un résultat d'outil peut contenir du texte qui cherche à donner des instructions à l'agent.

## Si tu utilises un agent IA pour ça

Tu peux demander à un agent de modifier `config.toml`, mais pose d'abord des règles.

- Dis-lui de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais de tokens dans le chat et ne le laisse pas les afficher, ni afficher ton environnement.
- Fais-lui montrer les commandes destructrices et les changements de config avant de les appliquer, et attendre ton accord.
- Donne-lui le minimum de permissions et teste d'abord sur un projet jetable.

## Questions fréquentes

### Où se trouve le fichier de config MCP de Codex ?
Dans `~/.codex/config.toml` en global, et dans `.codex/config.toml` pour les projets de confiance. L'app, la CLI et l'extension d'IDE le partagent.

### Comment ajouter un serveur MCP à Codex ?
Lance `codex mcp add <server-name> -- <command>` pour un serveur local, ou `codex mcp add <server-name> --url <url>` pour un serveur distant.

### Comment utiliser un bearer token ?
Mets dans `bearer_token_env_var` le nom d'une variable d'environnement. Codex envoie sa valeur dans l'en-tête `Authorization`.

### Comment me connecter à un serveur OAuth ?
Lance `codex mcp login <server-name>`, en ajoutant `--no-browser` sur une machine sans navigateur.

### Comment voir les serveurs connectés ?
Lance `codex mcp list`, ou tape `/mcp` dans la TUI de Codex.

## Pour aller plus loin

- Crée ton propre serveur : [Déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Fais tourner Codex selon un planning : [Automatiser un e-mail quotidien avec Codex](/blogs/codex-daily-email-automation).
- Une tâche complète avec Codex : [Lancer une app iOS avec Codex](/blogs/launch-ios-app-app-store-with-codex).

Si tu suis la façon dont des guides comme celui-ci sont cités par la recherche IA, [Rankizz](rankizz:inline-guide-tracking) est un espace de travail pour ça, et il propose un serveur MCP que tu peux brancher de la même façon.
