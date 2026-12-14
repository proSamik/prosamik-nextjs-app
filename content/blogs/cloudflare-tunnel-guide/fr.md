---
title: Comment utiliser Cloudflare Tunnel : exposer des apps locales, un PC à la maison et Coolify
seoTitle: Utiliser Cloudflare Tunnel pour apps locales et Coolify
description: Configure Cloudflare Tunnel avec cloudflared pour exposer une app locale, un PC maison ou un serveur Coolify sans ouvrir de ports, avec Access et limites.
category: Deployment
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, exposer localhost sur internet, cloudflare tunnel serveur maison, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, tu peux donc filmer la config du tunnel une fois et la partager en mini-tuto avec un collègue.
rankizzBlurb: Rankizz suit le classement de tes guides et leurs citations dans la recherche IA, ce qui sert dès qu'un site auto-hébergé derrière un tunnel reçoit du trafic.
---

Cloudflare Tunnel permet à une machine de publier une app web, un serveur SSH ou un bureau à distance sur internet sans ouvrir aucun port entrant. Un petit programme nommé `cloudflared` tourne sur ta machine et établit une connexion sortante vers Cloudflare, puis Cloudflare renvoie les visiteurs par cette même connexion. Ce guide montre comment l'utiliser pour un serveur de dev sur ton portable, un PC à la maison et un serveur Coolify sur un VPS.

Il te faut un domaine dont les nameservers sont chez Cloudflare, un compte Cloudflare gratuit et une machine capable d'établir des connexions sortantes.

![Schéma : sur ta machine, portable, PC à la maison ou VPS, cloudflared tourne comme service et ouvre une connexion sortante sur le port 7844 vers le réseau Cloudflare. Un visiteur ouvre app.example.com, Cloudflare gère le HTTPS, l'enregistrement DNS et la politique Access, puis renvoie le trafic dans le tunnel jusqu'au service local sur http://localhost:3000. Le pare-feu bloque tout le trafic entrant.](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## Réponse rapide

Dans le dashboard Cloudflare, ouvre Networking, Tunnels, crée un tunnel, lance sur ta machine la commande d'installation affichée, puis ajoute une route Published application qui associe un hostname à une adresse locale comme `http://localhost:3000`. Le tunnel passe à Healthy une fois connecté. Il n'y a rien à ouvrir sur ton routeur ni sur le pare-feu de ton VPS.

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Logiciel du tunnel | `cloudflared`, le démon connecteur |
| Géré depuis | Le dashboard Cloudflare (tunnel géré à distance) |
| Domaine | Ajouté à Cloudflare, nameservers pointant vers Cloudflare |
| Cibles | Apps sur `localhost`, PC à la maison, un VPS Coolify |
| Prérequis sortant | La machine doit joindre Cloudflare sur le port 7844 |

## Comment ça marche

D'après la documentation de Cloudflare, `cloudflared` ouvre une connexion sortante depuis ton origine, à travers ton pare-feu, jusqu'au réseau mondial de Cloudflare, et le trafic circule ensuite dans les deux sens sur cette connexion. Du coup, tu peux bloquer tout le trafic entrant et l'origine n'est joignable que par Cloudflare. La plupart des pare-feu laissent déjà passer le trafic sortant, donc ça marche derrière une box ou un CGNAT d'opérateur, là où la redirection de ports est impossible.

Un tunnel est un objet persistant, et tu peux lancer plusieurs connecteurs pour un même tunnel. Chaque connecteur envoie le trafic vers le datacenter Cloudflare le plus proche. Un tunnel peut exposer des serveurs HTTP, des serveurs SSH, des bureaux à distance et d'autres protocoles.

## Pourquoi l'utiliser dès le premier jour

- **Aucun port ouvert.** L'IP réelle de ton serveur n'est plus une cible, puisque rien ne répond sur le 80 ou le 443.
- **Fonctionne derrière un NAT.** Un PC à la maison ou un portable peut servir un site sans toucher à la box et sans IP fixe.
- **HTTPS gratuit** sur le edge de Cloudflare, plus le cache, le WAF et le rate limiting depuis le même compte.
- **Un seul endroit pour le DNS.** Le hostname est créé pour toi quand tu ajoutes la route.

Les compromis sont réels. Le trafic passe par Cloudflare, tu ajoutes une dépendance (si Cloudflare ou le connecteur tombe, ton site aussi), et les gros uploads comme le streaming sont soumis aux conditions d'utilisation de Cloudflare. Lis-les avant de faire passer de la vidéo ou de l'hébergement de fichiers par un tunnel.

## Étape 1 : crée le tunnel

1. Dans le dashboard Cloudflare, va dans **Networking > Tunnels** et choisis **Create a tunnel**.
2. Donne-lui le nom de ce qu'il relie, par exemple `home-lab` ou `vps-apps`.
3. Choisis ton système d'exploitation et lance sur la machine la commande d'installation affichée par le dashboard. Prends bien celle du dashboard, parce qu'elle contient le token secret du tunnel et la syntaxe exacte du service.
4. Attends la connexion, puis continue.

Ne colle jamais ce token dans un dépôt, un chat ou un agent IA. Traite-le comme un mot de passe : quiconque le possède peut lancer un connecteur pour ton tunnel. S'il fuite, supprime le tunnel et recrée-le.

## Étape 2 : installe cloudflared (selon l'OS)

| OS | Comment |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | Le dépôt de paquets de Cloudflare, ou le `.deb` / `.rpm` de la dernière release GitHub |
| Windows | Le `.msi` de la dernière release GitHub (sous Windows, l'installation ne se met pas à jour toute seule, donc mets-la à jour à la main) |

Lance ensuite la commande du dashboard. Elle installe `cloudflared` comme service, si bien que le tunnel démarre au boot et se reconnecte après une coupure réseau. Vérifie :

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

Dans le dashboard, le tunnel doit afficher `Healthy`. S'il affiche `Inactive`, `Down` ou `Degraded`, commence par tester si la machine joint Cloudflare sur le port sortant 7844.

## Étape 3 : publie une app

1. Ouvre **Networking > Tunnels**, sélectionne ton tunnel, puis va dans **Routes**.
2. Choisis **Add route**, puis **Published application**.
3. Saisis un sous-domaine et choisis ton domaine, par exemple `app` et `example.com`.
4. Renseigne la **Service URL**, par exemple `http://localhost:3000` pour un serveur de dev Next.js.
5. Enregistre, puis ouvre `https://app.example.com`.

Cloudflare crée l'enregistrement DNS pour toi. Un chemin ajouté à une route n'est pas retiré, donc ton app reçoit le chemin complet. Un sous-domaine à plusieurs niveaux demande d'abord un Advanced Certificate.

## Cas 1 : un serveur de dev sur ton portable

Lance `npm run dev`, publie `http://localhost:3000` et partage l'URL pour une relecture rapide ou un test de webhook. Coupe le tunnel quand tu as fini. Pour un lien jetable sans aucune config, `cloudflared tunnel --url http://localhost:3000` démarre un quick tunnel avec une adresse aléatoire (regarde les limites dans la doc de Cloudflare, il est fait pour les tests).

## Cas 2 : un PC ou un serveur à la maison

Un PC à la maison derrière une box classique est joignable de partout :

- Apps web : une route Published application vers le port local.
- SSH : publie `ssh://localhost:22` sur un hostname et protège-le avec une politique Access (plus bas).
- Bureau à distance : Cloudflare indique que RDP est pris en charge, toujours derrière Access.

N'expose pas ce qui n'a jamais été prévu pour internet : bases de données, panneaux d'admin, page de la box, partages de fichiers. Mets-les derrière Access ou garde-les privés avec [Tailscale](/blogs/tailscale-guide).

## Cas 3 : Coolify sur un VPS

Coolify a ses propres guides sur les tunnels avec ces options : un tunnel pour toutes les ressources (recommandé pour débuter), pour une seule ressource, pour l'accès SSH au serveur, et le HTTPS/TLS complet sur Coolify lui-même. Par défaut, Coolify sert du HTTP et Cloudflare s'occupe du HTTPS.

Le schéma qui marche bien : crée le tunnel sur le VPS, route tes hostnames vers le proxy de Coolify ou vers des ports d'apps précis, puis ferme les ports 80, 443 et 8000 à la fois dans le pare-feu du dashboard de l'hébergeur et dans `ufw`. Consulte [la checklist d'installation](/blogs/hetzner-hostinger-vps-coolify-install-checklist) pour l'ordre complet.

Lis les avertissements de Coolify lui-même : les tunnels contournent tes règles de pare-feu, donc tu ne peux pas compter sur d'autres outils de pare-feu pour ce trafic ; le trafic passe par les serveurs de Cloudflare ; et les certificats ne sont reconnus que par Cloudflare. Garde un accès indépendant au serveur pour les urgences, comme une règle SSH par clé uniquement et limitée à ta propre IP, ou Tailscale SSH.

## Protège-le avec Cloudflare Access

Un tunnel rend un service joignable, et Access décide qui a le droit de s'en servir. Pour tout ce qui est privé (dashboards, SSH, sites de staging), ajoute une application Zero Trust Access devant le hostname et n'autorise que ton e-mail ou ton fournisseur d'identité. Sans ça, le hostname est ouvert à tout internet, l'inverse de ce que tu veux pour un panneau d'admin.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| La machine se met en veille ou perd le réseau | Le tunnel passe à Inactive, le site renvoie une erreur | Lance `cloudflared` comme service et désactive la veille sur les machines toujours allumées |
| Deux machines font tourner le même tunnel | C'est permis : plusieurs connecteurs par tunnel | Profites-en pour la redondance |
| Le port 7844 est bloqué en sortie | Le tunnel ne se connecte jamais | Autorise le 7844 en sortie |
| L'app a besoin de la vraie IP du client | Elle voit l'adresse de Cloudflare | Lis l'en-tête `CF-Connecting-IP` et ne lui fais confiance que s'il vient du tunnel |
| Les websockets ou les longs uploads échouent | Les limites de Cloudflare s'appliquent | Vérifie les limites de ton offre, évite de faire passer des médias volumineux par le tunnel |

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Le tunnel affiche `Inactive` ou `Down` | `cloudflared` ne tourne pas ou ne joint pas Cloudflare | Vérifie l'état du service et le port sortant 7844 |
| `502 Bad Gateway` sur le hostname | Rien n'écoute sur la Service URL | Démarre l'app, corrige le port et le protocole (`http` vs `https`) |
| L'enregistrement DNS manque | Le domaine n'est pas chez Cloudflare | Ajoute le domaine et utilise les nameservers de Cloudflare |
| Le navigateur affiche une erreur de certificat sur un sous-domaine profond | Sous-domaine à plusieurs niveaux sans certificat | Commande un Advanced Certificate ou reste sur un seul niveau |

## Sécurité

- Traite le token du tunnel comme un mot de passe. Ne le commite jamais, ne le colle pas dans un chat et ne le donne pas à un agent.
- Chaque hostname publié est public tant que tu n'ajoutes pas de politique Access.
- Garde l'authentification et le pare-feu propres à l'origine, parce que le tunnel est une porte, pas une serrure.
- Mets `cloudflared` à jour régulièrement, car un tunnel est un logiciel exposé à internet.

## Si tu utilises un agent IA pour ça

Considère les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions. Ne colle jamais le token du tunnel ni aucun token d'API dans le chat, et ne laisse pas l'agent les afficher. Demande à l'agent de te montrer toute commande destructive (supprimer un tunnel, modifier le DNS, fermer des ports de pare-feu sur un serveur distant) et d'attendre ton accord. Commence avec un token d'API Cloudflare à portée limitée et un domaine de staging.

## Questions fréquentes

### Cloudflare Tunnel est-il gratuit ?
Au moment où j'écris, la fonction de tunnel est disponible sur l'offre gratuite de Cloudflare, mais les offres et les conditions changent, donc vérifie les tarifs et les conditions d'utilisation de Cloudflare.

### Faut-il ouvrir des ports sur la box ou le VPS ?
Non. `cloudflared` se connecte vers l'extérieur, à Cloudflare, donc tu peux bloquer tout le trafic entrant.

### Est-ce que ça marche avec Coolify ?
Oui. Coolify documente des options de tunnel pour toutes les ressources, une seule ressource, l'accès SSH au serveur et le HTTPS/TLS complet. Lis d'abord ses avertissements sur les pare-feu et les certificats.

### Puis-je exposer SSH ou le bureau à distance ?
Cloudflare indique que SSH et RDP sont pris en charge. Protège-les avec une politique Access pour que toi seul puisses y accéder.

### Quelle différence entre Cloudflare Tunnel et Tailscale ?
Un tunnel publie un service sur l'internet public via Cloudflare, avec un contrôle d'accès en option. [Tailscale](/blogs/tailscale-guide) crée un réseau privé entre tes propres appareils. Utilise un tunnel pour les sites publics et Tailscale pour l'accès privé.

## Pour aller plus loin

Lis [la checklist d'installation Hetzner et Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist) pour monter le VPS, [le guide Tailscale](/blogs/tailscale-guide) pour l'accès privé entre tes serveurs et tes appareils, et [comment laisser un agent IA gérer Cloudflare en sécurité](/blogs/ai-agent-control-cloudflare-wrangler).
