---
title: Comment utiliser Tailscale : relier tes VPS, téléphones et portables en privé
seoTitle: Utiliser Tailscale pour relier VPS et appareils
description: Guide Tailscale complet : installation sur serveurs, Mac, Windows et mobiles, liaison de plusieurs VPS, exit nodes en VPN, ping expliqué et IP bloquées évitées.
category: Déploiement
publishedAt: 2026-11-18T23:40:39+05:30
updatedAt: 2026-11-18T23:40:39+05:30
order: 55
readTime: 14 min
primaryKeyword: tailscale
keywords: [tailscale, tailscale vps, tailscale exit node, tailscale ssh, tailscale vpn mobile, tailscale plusieurs serveurs, tailscale subnet router]
related: [cloudflare-tunnel-guide, hetzner-hostinger-vps-coolify-install-checklist, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, tu peux donc filmer une install de Tailscale entre un téléphone et un portable et la partager en mini-guide.
rankizzBlurb: Rankizz suit le classement de tes guides et leurs citations dans la recherche IA, bien utile quand tu écris de longs tutoriels comme celui-ci.
---

Tailscale crée un réseau privé entre tes propres appareils. Un portable, un téléphone et plusieurs VPS se voient comme s'ils étaient sur le même LAN, où que tu sois et sans ouvrir de ports. Ce guide explique pourquoi t'en servir, comment l'installer partout, comment relier plusieurs serveurs, comment l'utiliser en VPN sur ordi et mobile, comment fonctionnent la latence et `ping`, et quoi faire quand l'IP d'un serveur est limitée ou bloquée.

Il te faut un compte Tailscale (tu te connectes via un fournisseur d'identité), au moins deux appareils, et un VPS si tu veux tester la partie serveurs.

![Schéma : un portable, un téléphone et trois serveurs sont dans le même tailnet, chacun avec une adresse 100.x.y.z et un nom MagicDNS. Le portable lance ssh user@app-eu, app-eu joint db-eu, dont le port de base de données n'existe que sur le tailnet, et le téléphone fait passer tout son trafic par un exit node, donc internet voit l'IP de l'exit node. Les bots d'internet ne trouvent aucun port SSH public.](https://cdn.prosamik.com/blogs/tailscale-guide/tailscale-tailnet-mesh-vpn-diagram-20261214.webp)

## La réponse courte

Installe Tailscale sur chaque appareil, connecte-toi avec le même compte, et chacun reçoit une adresse privée `100.x.y.z` et un nom utilisable (MagicDNS). Sur un serveur Linux :

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status
```

Ouvre l'URL affichée par `tailscale up` pour t'authentifier, et la machine apparaît dans la console d'administration. Ensuite, `ssh my-server` marche depuis n'importe lequel de tes appareils, sans port SSH public.

## Environnement

| Élément | Valeur |
| --- | --- |
| Réseau | Ton tailnet (privé, un par compte) |
| Adresses | Chaque appareil reçoit une adresse `100.x.y.z` unique |
| Noms | Noms courts MagicDNS, par exemple `my-server` |
| Serveurs | VPS Ubuntu ou Debian (le script d'installation gère beaucoup de distros) |
| Clients | macOS, Windows, Linux, iOS, Android |

## Pourquoi t'en servir

- **Ferme SSH à internet.** Passe par le tailnet pour atteindre tes serveurs et supprime la règle SSH publique, les bots de brute force ne trouveront plus rien.
- **Des panneaux d'admin privés.** Accède à tes dashboards, bases de données et à Coolify sans les exposer. Pour des sites publics, prends plutôt [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) ; Tailscale sert à l'accès privé.
- **Relie plusieurs VPS.** Des serveurs chez différents hébergeurs se parlent sur un seul réseau privé, ce qui va bien avec Coolify et ses [serveurs multiples](/blogs/add-multiple-servers-coolify).
- **Un VPN quand tu en as besoin.** Fais passer un téléphone ou un portable par l'un de tes serveurs (un exit node).
- **Aucun changement sur le routeur.** Ça marche derrière un NAT, à la maison comme sur le réseau mobile.

## Étape 1 : installer sur chaque appareil

| Appareil | Comment |
| --- | --- |
| Serveur Linux | `curl -fsSL https://tailscale.com/install.sh \| sh`, puis `sudo tailscale up` |
| macOS | Installe l'app Tailscale, puis connecte-toi depuis la barre de menus |
| Windows | Installe l'app Tailscale, puis connecte-toi depuis l'icône de la zone de notification |
| iOS / Android | Installe l'app depuis le store et connecte-toi |

Connecte-toi avec le même compte partout. Le script d'installation de Tailscale couvre Ubuntu, Debian, les distros de la famille RHEL, Raspberry Pi OS, Amazon Linux et openSUSE ; Arch et NixOS passent par leurs propres gestionnaires de paquets. Vérifie le résultat sur un serveur :

```bash
tailscale ip -4
tailscale status
```

Si tu préfères, relis le script avant de l'envoyer dans un shell avec un pipe, puisqu'il s'exécute en root.

## Étape 2 : utiliser des noms, pas des adresses

MagicDNS enregistre un nom DNS pour chaque appareil, tu peux donc taper le nom de la machine à la place de son adresse. Un appareil nommé `monitoring` marche avec `ssh user@monitoring`, `ping monitoring`, ou dans un navigateur. Les tailnets créés après octobre 2022 ont MagicDNS activé par défaut ; sinon, active-le sur la page DNS de la console d'administration. Renomme un appareil dans la console et son nom se met à jour tout seul.

## Étape 3 : relier plusieurs VPS

Installe Tailscale sur chaque serveur et connecte-les au même tailnet, et ils se joignent via leurs adresses `100.x.y.z`, quels que soient l'hébergeur ou le pays. Quelques règles pratiques :

- Donne des noms clairs à tes serveurs (`app-eu`, `db-eu`, `build-us`), puisque c'est avec le nom que tu les atteindras.
- Fais pointer le trafic app vers base de données sur l'adresse ou le nom Tailscale, comme ça le port de la base n'a jamais besoin d'une règle publique.
- Dans Coolify, ajoute chaque serveur avec son adresse Tailscale si tu veux que la connexion de contrôle reste privée. Teste la connexion avant de fermer la règle SSH publique.
- Garde-toi une porte de sortie. Avant de retirer le SSH public, vérifie que tu peux te connecter via Tailscale depuis deux appareils différents, et garde la console de ton hébergeur sous la main.

## Étape 4 : SSH via Tailscale

Tailscale SSH utilise l'identité de ton tailnet à la place des clés SSH. Sur le serveur :

```bash
sudo tailscale set --ssh
```

Ensuite, depuis un autre appareil : `ssh user@my-server`. Tailscale SSH demande une règle d'accès réseau vers le port 22 et une règle `ssh` dans ta politique qui autorise la source à se connecter avec des utilisateurs précis. La politique par défaut te laisse faire du SSH vers tes propres appareils, donc rien à changer tant que tu ne durcis pas la politique. OpenSSH classique continue de marcher à côté, car `sshd_config` et `authorized_keys` ne sont pas modifiés.

## Étape 5 : règles d'accès (ACL)

Un nouveau tailnet démarre avec une politique qui autorise tout : chaque appareil joint tous les autres. C'est correct pour une personne avec quelques appareils, et trop ouvert pour une équipe. Les contrôles d'accès de Tailscale refusent tout par défaut dès que tu écris une politique : les appareils ne se parlent que si une règle l'autorise, et les règles ont un sens. Mets des tags sur tes serveurs, écris des règles sur qui peut joindre quel tag, et teste-les sur un appareil de rechange avant de t'y fier.

## Étape 6 : un VPN pour ordi et mobile (exit nodes)

Un exit node fait passer tout le trafic internet d'un appareil par l'une de tes machines, comme un VPN perso. Voici comment en monter un sur un serveur Linux :

```bash
sudo tailscale set --advertise-exit-node
sudo tailscale up
```

Active d'abord l'IP forwarding sur le serveur (la doc de Tailscale donne les lignes `sysctl` exactes pour ta distribution). Ensuite, approuve-le dans la console d'administration : Machines, l'appareil avec le badge Exit Node, Edit route settings, Use as exit node. Par défaut, tous les utilisateurs peuvent se servir des exit nodes, sauf si ta politique le restreint.

Utilise-le depuis un client :

| Client | Comment |
| --- | --- |
| Linux | `sudo tailscale set --exit-node=<exit-node-ip>` (pour arrêter, `--exit-node=`) |
| macOS | Menu Tailscale, Exit Nodes, choisis le nœud |
| Windows | Icône de la zone de notification, Use exit node, choisis le nœud |
| iOS | Choisis l'exit node en haut de l'écran |
| Android | Ouvre la section Exit Node et sélectionne-le |

Vérifie en regardant ton IP publique : elle doit afficher l'adresse de l'exit node. Active l'accès au réseau local si tu as encore besoin de ton imprimante ou de ton NAS.

## Étape 7 : joindre tout un réseau avec un subnet router

Si tu ne peux pas installer Tailscale sur chaque machine (un routeur, un NAS, une imprimante), lance un subnet router sur une machine de ce réseau et annonce la plage du réseau :

```bash
sudo tailscale set --advertise-routes=<lan-subnet>
```

Approuve les routes dans la console d'administration, ajoute une règle d'accès pour elles, et active la découverte de routes sur les autres clients Linux avec `sudo tailscale set --accept-routes`. Les autres plateformes récupèrent les routes automatiquement. Désactive l'expiration de clé sur le routeur pour qu'il ne redemande pas de réauthentification. Ne lance pas de subnet router sur un téléphone que tu trimballes, ça vide la batterie.

## Ping, latence et datacenters

`ping` envoie un tout petit message à une machine et mesure le temps de la réponse, en millisecondes (ms). Ce chiffre, c'est la latence, le temps d'aller-retour.

```bash
ping my-server
mtr my-server        # shows each hop and where the delay builds
```

Plus c'est bas, mieux c'est. En gros : un chiffre ou quelques dizaines de ms, c'est excellent, autour de 100 ms on sent un petit lag pour du travail interactif comme taper en SSH, et plusieurs centaines de ms, c'est pénible. La distance est la cause principale, parce que les signaux voyagent à vitesse fixe et traversent beaucoup de réseaux. Plus le datacenter est proche de toi, mieux tu sentiras ton SSH, ton bureau à distance et tes dashboards. Pour choisir l'emplacement d'un VPS, prends la région la plus proche de ceux qui s'en servent le plus ; pour un site visité dans le monde entier, un CDN comme Cloudflare s'occupe de la distance.

Tailscale préfère une connexion directe entre deux appareils. S'il n'y arrive pas, il bascule sur un relais, ce qui ajoute de la latence. `tailscale status` indique si un pair est en direct ou en relais, et `tailscale ping <device>` montre le chemin utilisé. C'est lent ? Regarde d'abord s'il y a un relais, puis la distance entre les deux machines.

## Quand l'IP d'un serveur est bloquée ou limitée

Un VPS a une IP publique dont la réputation est partagée avec ce qui tournait avant sur cette adresse et avec les serveurs voisins. Certains sites jugent suspectes les IP de datacenter : ils ralentissent les requêtes, affichent des captchas, te limitent le débit ou te bloquent. Causes typiques : du scraping, beaucoup de requêtes depuis une seule IP, l'abus d'un ancien occupant, ou des clés d'API manquantes.

Ce qui aide :

- **Utilise les API officielles et leurs clés** plutôt que de scraper des pages, et respecte `robots.txt` et les limites de débit.
- **Ralentis et mets en cache.** Réduis la cadence de tes requêtes, réessaie avec des délais croissants et stocke les résultats pour ne pas demander deux fois la même chose.
- **Passe par un exit node avec une autre IP** quand une requête doit partir d'ailleurs, par exemple de ta connexion maison. C'est pour accéder légitimement à des services que tu as le droit d'utiliser, pas pour contourner un bannissement que tu as mérité.
- **Choisis l'hébergeur et l'emplacement avec soin.** Certaines plages d'IP ont une moins bonne réputation ; si l'IP d'un serveur tout neuf est déjà bloquée, demande une nouvelle adresse à l'hébergeur.
- **N'envoie pas d'e-mails en masse depuis l'IP d'un VPS tout neuf.** Utilise un vrai service d'e-mail.

Tailscale ne change pas l'IP publique d'un serveur à lui tout seul. Il change le chemin du trafic de tes appareils, et un exit node fait sortir ce trafic avec l'IP de ce nœud.

## À faire et à éviter

| À faire | À éviter |
| --- | --- |
| Utiliser les noms MagicDNS et les tags | Écrire en dur des adresses `100.x.y.z` à plein d'endroits |
| Tester un second accès avant de fermer le SSH public | Fermer le SSH public avec une seule porte d'entrée |
| Écrire des ACL pour les équipes et les tester | Laisser le tout-autorisé sur un tailnet partagé |
| Désactiver l'expiration de clé sur les serveurs qui doivent rester en ligne | Laisser la clé d'un serveur expirer et le faire sortir du réseau |
| Garder Tailscale à jour | Exposer des services privés au public « juste une minute » |
| Utiliser les exit nodes pour une confidentialité et un accès légitimes | Les utiliser pour contourner les limites de services dont tu abuses |

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| La clé d'un serveur expire | L'appareil se déconnecte | Désactive l'expiration de clé pour les serveurs, ou utilise des appareils taggés |
| Exit node et subnet router sur un même nœud | Coupures possibles en amont avec SNAT désactivé | Sépare les rôles sur deux nœuds |
| Deux routeurs annoncent les mêmes routes | Le secours peut envoyer le trafic via le principal | N'utilise pas `--accept-routes` sur ces routeurs |
| Firewalld bloque le masquerading | Le trafic de l'exit node échoue | Autorise le masquerading comme le décrit la doc de Tailscale |
| Certains outils macOS contournent MagicDNS | `nslookup` et `host` l'ignorent | Utilise `ping` ou `ssh` pour tester les noms |

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| `tailscale up` affiche une URL de connexion mais rien ne se passe | Pas encore authentifié | Ouvre l'URL et approuve l'appareil |
| Les appareils ne se joignent pas | Une politique personnalisée le bloque | Vérifie les règles d'accès dans la console d'administration |
| L'exit node n'apparaît pas | Pas approuvé | Approuve-le dans Machines, Edit route settings |
| Latence élevée entre deux nœuds | Le trafic passe par un relais | Regarde `tailscale status`, ouvre UDP pour les liens directs ou rapproche les nœuds |
| Le nom ne se résout pas | MagicDNS désactivé | Active-le sur la page DNS |

## Sécurité

- Tailscale donne un accès réseau, pas la sécurité applicative. Garde mots de passe, pare-feu et mises à jour en place sur chaque serveur.
- Utilise des ACL et des tags dès que plus d'une personne a accès.
- Active l'authentification à deux facteurs sur le compte qui possède le tailnet, car il contrôle tous les appareils.
- Retire de la console d'administration les appareils que tu n'utilises plus.

## Si tu utilises un agent IA pour ça

Considère les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions. Ne colle jamais de clés d'authentification ni de tokens d'API dans le chat, et ne laisse pas l'agent les afficher. Demande à l'agent de te montrer les commandes destructrices (modifier les ACL, retirer des appareils, fermer des règles SSH sur un serveur distant) et attends ton feu vert. Teste d'abord sur un appareil de rechange et un serveur de staging.

## Questions fréquentes

### Tailscale, c'est un VPN ?
C'est un réseau maillé privé entre tes appareils. Il peut aussi faire office de VPN classique quand tu fais passer le trafic par un exit node.

### Tailscale remplace-t-il Cloudflare Tunnel ?
Non. Tailscale sert à l'accès privé entre tes propres appareils. [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) publie des sites publics.

### Puis-je relier des serveurs de différents hébergeurs de VPS ?
Oui. Installe Tailscale sur chacun et connecte-les au même tailnet, et ils se joignent via leurs adresses privées, où qu'ils soient hébergés.

### C'est quoi un bon temps de ping ?
Un chiffre ou quelques dizaines de millisecondes, c'est excellent, autour de 100 ça va pour la plupart des usages, et plusieurs centaines paraissent lents. La distance jusqu'au datacenter est le facteur principal.

### Pourquoi mon VPS est-il bloqué par certains sites ?
Les IP de datacenter sont souvent limitées ou bloquées à cause du scraping, d'une réputation partagée ou de clés d'API manquantes. Utilise les API officielles, ralentis, mets en cache, et demande une nouvelle IP à l'hébergeur si celle que tu as reçue était déjà signalée.

## Prochaines étapes

Lis [la checklist d'installation](/blogs/hetzner-hostinger-vps-coolify-install-checklist) pour un VPS durci, [le guide Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) pour les sites publics, et [ajouter plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify) pour mettre Tailscale au travail.
