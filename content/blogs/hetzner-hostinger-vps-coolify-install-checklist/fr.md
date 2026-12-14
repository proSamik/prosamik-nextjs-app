---
title: Auto-héberger avec Coolify : checklist d'installation sur un VPS Hetzner ou Hostinger
seoTitle: Installer Coolify sur un VPS Hetzner ou Hostinger
description: Checklist pas à pas pour installer Coolify sur un VPS Hetzner ou Hostinger : clé SSH, pare-feu, script officiel, domaine, HTTPS, première appli, sauvegardes.
category: Déploiement
publishedAt: 2026-11-18T23:32:17+05:30
updatedAt: 2026-11-18T23:44:28+05:30
order: 49
readTime: 10 min
primaryKeyword: installer coolify
keywords: [checklist installation coolify, installer coolify hetzner, installer coolify hostinger, configurer un vps avec coolify, auto-héberger nextjs sur vps, première connexion coolify]
related: [cloudflare-tunnel-guide, tailscale-guide, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip enregistre et monte tes démos d'écran : tu peux filmer ta propre installation de Coolify une fois et la garder comme un petit clip de référence.
rankizzBlurb: Rankizz suit le classement de tes guides et leurs citations par la recherche IA, utile quand une checklist d'installation doit être trouvée.
---

Voici une checklist pour passer de rien à une instance Coolify qui tourne sur un VPS tout neuf chez Hetzner ou Hostinger. Chaque étape est une case à cocher, avec la commande ou le réglage qui compte. Elle se termine par une première appli déployée et des sauvegardes.

Elle ne répète pas le tutoriel complet. Pour déployer une app Next.js ensuite, lis [héberger Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify). Pour comparer les hébergeurs, lis [Hostinger vs Hetzner pour l'auto-hébergement](/blogs/hostinger-vs-hetzner-vps-self-hosting).

![Schéma : la checklist en 14 étapes sous forme de parcours. Choisis Hetzner ou Hostinger, crée une clé SSH, crée le serveur Ubuntu LTS, connecte-toi, mets le système à jour, ajoute un utilisateur non root, configure deux pare-feu, ajoute Cloudflare Tunnel, installe Coolify en root, crée tout de suite le compte admin, puis DNS, HTTPS, une première petite appli et des sauvegardes hors du serveur. Plus tard, Coolify ajoute d'autres serveurs via SSH.](https://cdn.prosamik.com/blogs/hetzner-hostinger-vps-coolify-install-checklist/vps-coolify-install-checklist-steps-diagram-20261214.webp)

## La réponse courte

Crée un VPS Ubuntu avec ta clé SSH, mets-le à jour, crée un utilisateur non-root, configure le pare-feu du tableau de bord de l'hébergeur plus `ufw`, mets Cloudflare Tunnel devant, puis lance le script d'installation officiel de Coolify en root. Ouvre le tableau de bord sur le port 8000, crée tout de suite le compte admin, configure un domaine avec un enregistrement A, active HTTPS, déploie une appli et mets en place des sauvegardes. La commande d'installation officielle de la doc Coolify est :

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Une fois que Coolify tourne sur un serveur, ajouter d'autres VPS est simple, car Coolify les gère en SSH depuis le même tableau de bord.

## Environnement

| Élément | Valeur |
| --- | --- |
| Hébergeur | Hetzner Cloud ou Hostinger VPS |
| OS | Une distribution Linux prise en charge ; cette checklist utilise Ubuntu LTS |
| Taille minimale | 2 cœurs CPU, 2 Go de RAM, 10 Go de disque (selon la doc Coolify) |
| Architecture | amd64 ou arm64 |
| Ta machine | N'importe quel terminal avec `ssh` (Mac, Linux, Windows) |
| Valeurs à remplacer | `<server-ip>`, `<user>`, `app.example.com` |

La doc Coolify donne comme minimum 2 cœurs CPU, 2 Go de RAM et 10 Go de disque. De vraies applis qui font leurs builds sur le même serveur demandent plus de RAM : prends plus gros si tu construis des images Next.js dessus. Les prix et les offres changent, donc, à la date de novembre 2026, vérifie la page tarifs de chaque hébergeur.

## Checklist 1 : choisir un hébergeur

- [ ] Choisis Hetzner Cloud ou Hostinger VPS.
- [ ] Choisis une localisation proche de tes utilisateurs.
- [ ] Vérifie que l'offre respecte le minimum de 2 CPU, 2 Go de RAM et 10 Go de disque.

Si tu débutes ou que c'est ton premier VPS, je te conseille de commencer par Hetzner : utilise-le, analyse-le et apprends de tes erreurs. Si plus tard tu as besoin d'un VPS sur le long terme, Hostinger se défend. C'est un conseil tiré de mon expérience, pas un benchmark. La comparaison complète est dans l'[article Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting).

## Checklist 2 : créer une clé SSH

Crée d'abord la clé sur ton ordinateur, pour pouvoir ajouter la partie publique au moment de créer le serveur.

- [ ] Génère une paire de clés.
- [ ] Protège la clé privée avec une passphrase.
- [ ] Copie uniquement la clé publique (`.pub`).

```bash
ssh-keygen -t ed25519 -C "my-vps"
cat ~/.ssh/id_ed25519.pub
```

Sous Windows, la même commande `ssh-keygen` fonctionne dans PowerShell avec le client OpenSSH ; vois [les commandes PowerShell pour développeurs](/blogs/windows-powershell-commands-for-developers). Sur Mac, vois [les commandes du Terminal macOS](/blogs/macos-terminal-commands-for-developers). Ne partage et ne colle jamais la clé privée.

## Checklist 3 : créer le serveur

- [ ] Crée le serveur avec ta clé SSH publique attachée.
- [ ] Choisis une image Ubuntu LTS.
- [ ] Note l'adresse IPv4 publique du serveur.

Chez Hetzner, la doc dit d'ouvrir Servers dans la Hetzner Console et de cliquer sur Add server, puis de choisir Location, Image, Type, Networking, SSH key, Firewalls, Backups et un Name, et de cliquer sur CREATE & BUY NOW. La même page prévient que la Console ne permet pas d'ajouter une clé SSH après la création : ajoute-la maintenant. Elle précise aussi que chaque serveur dispose de sept emplacements de sauvegarde quand les sauvegardes quotidiennes sont activées.

Chez Hostinger, utilise le parcours d'achat et de configuration du VPS dans hPanel et choisis le système et la clé SSH pendant la configuration. Je n'ai pas vérifié les écrans de configuration actuels de Hostinger pour cet article, alors suis les intitulés à l'écran et leur doc.

## Checklist 4 : première connexion

- [ ] Connecte-toi une fois en root par SSH.
- [ ] Vérifie l'OS et le disque.

```bash
ssh root@<server-ip>
cat /etc/os-release
df -h
```

Tu dois voir ta distribution et un disque avec de l'espace libre. Si tu obtiens `Permission denied (publickey).`, la clé n'était pas attachée à la création. Corrige ça dans le panneau de l'hébergeur ou réinstalle le serveur avant qu'il contienne quoi que ce soit. La première connexion te demande aussi de faire confiance à l'empreinte (fingerprint) de l'hôte ; compare-la avec le panneau de l'hébergeur s'il l'affiche.

## Checklist 5 : mettre à jour le système

- [ ] Mets à jour les paquets.
- [ ] Redémarre si le noyau a changé.

```bash
apt update && apt upgrade -y
reboot
```

Reconnecte-toi après le redémarrage. Vois [les commandes Linux de base pour un VPS](/blogs/basic-linux-vps-commands-self-hosting) si certaines de ces commandes sont nouvelles pour toi.

## Checklist 6 : créer un utilisateur non-root

- [ ] Crée un utilisateur avec les droits sudo.
- [ ] Copie ta clé vers cet utilisateur.
- [ ] Vérifie que tu peux te connecter avec cet utilisateur avant de toucher au reste.

```bash
adduser <user>
usermod -aG sudo <user>
rsync --archive --chown=<user>:<user> ~/.ssh /home/<user>
```

Ouvre un deuxième terminal et teste `ssh <user>@<server-ip>`, puis `sudo whoami`. Seulement après, envisage de désactiver la connexion par mot de passe et la connexion root dans `/etc/ssh/sshd_config`, avec `PasswordAuthentication no`, et recharge ssh avec `systemctl reload ssh`. Ne ferme pas ta session de travail tant que la seconde ne fonctionne pas.

Un piège : la doc Coolify dit que l'installation automatique "requires root user access" et te dit de te connecter en SSH en root ou avec un utilisateur ayant les privilèges sudo, en notant que la page ne tranche pas tout à fait. Pour éviter les problèmes, lance l'installeur en root et garde ton administration de tous les jours sur l'utilisateur non-root. De plus, la connexion par défaut de Coolify à un serveur passe par root en SSH, donc ne désactive pas la connexion root par clé avant que Coolify fonctionne.

## Checklist 7 : pare-feu (deux couches)

- [ ] Crée un pare-feu dans le tableau de bord de l'hébergeur et attache-le au serveur.
- [ ] Autorise SSH d'abord, puis seulement les ports que tu utilises.
- [ ] Active aussi `ufw` sur le serveur comme seconde couche.
- [ ] N'ouvre pas les ports que tu n'utilises pas.

Un pare-feu à l'intérieur du serveur (`ufw`) ne suffit pas à lui seul. Utilise aussi le pare-feu du tableau de bord de l'hébergeur : Hetzner a des Cloud Firewalls, et Hostinger a un pare-feu VPS dans hPanel (je n'ai pas vérifié les écrans de Hostinger). La raison tient à l'endroit où les règles s'exécutent. Un pare-feu de tableau de bord est géré hors de ton serveur : le trafic qu'il bloque est stoppé avant que ton serveur ait à s'en occuper. Les tentatives de force brute sur SSH et les scans de ports au hasard sont donc coupés chez l'hébergeur, et ton serveur continue de tourner au lieu de brûler du CPU et des logs sur une attaque. `ufw` n'agit qu'une fois que les paquets sont déjà arrivés sur la machine. Utilise les deux : le pare-feu du tableau de bord comme rempart extérieur, `ufw` comme rempart intérieur.

La documentation de Hetzner dit qu'un Cloud Firewall restreint le trafic entrant et sortant d'un serveur, que tout ce qui n'est pas couvert par une règle est bloqué, que sans règle l'entrant est bloqué et le sortant autorisé, et que les Cloud Firewalls sont gratuits. Parmi les limites listées : 5 pare-feu par serveur et 500 règles par pare-feu.

La doc pare-feu de Coolify liste ces ports TCP : 22 pour SSH, 80 pour HTTP et la génération de certificats via le proxy Coolify, 443 pour HTTPS via le proxy, et 8000 pour l'accès direct au tableau de bord. Les ports 6001 et 6002 servent aux mises à jour en temps réel et au terminal web quand on passe par l'IP directe, et la page dit que 8000, 6001 et 6002 peuvent être fermés une fois qu'un domaine fonctionne. Elle dit aussi de ne pas ouvrir de ports que ton serveur n'utilise pas.

Reproduis les mêmes règles dans `ufw` :

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 8000/tcp
ufw enable
ufw status
```

Autorise le 22 avant `ufw enable`, sinon tu te verrouilles dehors. Une précaution tirée du comportement général de Docker, que je n'ai pas testée ici : Docker publie les ports des conteneurs en écrivant ses propres règles iptables, donc une règle `ufw` peut ne pas bloquer un port de conteneur publié. C'est une raison de plus de soigner le pare-feu côté hébergeur. Une fois que tu utilises un tunnel (section suivante), tu peux retirer 80, 443 et 8000 des deux couches.

## Checklist 8 : Cloudflare Tunnel dès le premier jour

- [ ] Mets le domaine sur Cloudflare (nameservers) avant de déployer quoi que ce soit.
- [ ] Crée un tunnel et lance `cloudflared` sur le serveur.
- [ ] Publie le tableau de bord Coolify et tes applis via le tunnel.
- [ ] Ferme les ports 80, 443 et 8000 dans les deux pare-feu.

Commence avec Cloudflare Tunnel dès le premier jour, pas après le premier incident. Ton site est de toute façon derrière le proxy Cloudflare, et un tunnel fait que le serveur se connecte vers l'extérieur à Cloudflare, donc tu peux bloquer tout le trafic web entrant. La doc de Cloudflare le décrit ainsi : `cloudflared` ouvre une connexion sortante de ton origine vers le réseau de Cloudflare, donc tu peux bloquer tout le trafic entrant et l'origine n'est joignable qu'à travers Cloudflare. L'IP réelle de ton serveur cesse d'être une cible d'attaques directes, car rien ne répond dessus.

Dans le tableau de bord Cloudflare, va dans Networking, Tunnels, crée un tunnel, lance sur ton serveur la commande d'installation qu'il affiche, puis ajoute une route Published application dont l'URL de service pointe vers ton service local (par exemple le conteneur de l'appli ou le proxy Coolify). Le serveur doit pouvoir joindre Cloudflare sur le port 7844 en sortie. Coolify a ses propres guides de tunnel (toutes les ressources, une seule ressource, accès SSH au serveur, HTTPS/TLS complet), et recommande l'option toutes les ressources pour les débutants. Suis le tutoriel complet dans [le guide Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Connais les compromis. La page tunnel de Coolify prévient que les tunnels contournent tes règles de pare-feu, donc tu ne peux pas compter sur d'autres outils de pare-feu pour ce trafic, que le trafic passe par les serveurs de Cloudflare, et que les certificats ne sont reconnus que par Cloudflare. Garde SSH joignable par un moyen que tu maîtrises (une règle SSH par clé uniquement et limitée à ta propre IP dans le pare-feu du tableau de bord, ou [Tailscale](/blogs/tailscale-guide)), pour qu'un souci de tunnel ne te bloque jamais hors du serveur.

## Checklist 9 : installer Coolify

- [ ] Lance le script d'installation officiel en root.
- [ ] Attends que l'installeur affiche l'adresse du tableau de bord.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

C'est la commande donnée dans la doc d'installation de Coolify. Lis ce que fait un script avant de le passer à un shell, et ne le lance que depuis la page officielle de la doc. Quand il a fini, le tableau de bord est sur `http://<server-ip>:8000`. Ajoute `--preview` ou `--nightly` après `bash -s --` seulement si tu veux ces canaux ; la doc prévient que les builds nightly peuvent contenir des changements cassants.

## Checklist 10 : sécurité de la première connexion

- [ ] Crée tout de suite le compte admin.
- [ ] Utilise un mot de passe fort et unique, et active l'authentification à deux facteurs si elle est proposée.
- [ ] Sauvegarde `/data/coolify/source/.env`.

La doc dit de créer ton compte admin dès la fin de l'installation, parce que la première personne qui atteint l'inscription peut devenir admin de l'instance. Elle dit aussi que Coolify n'accepte le premier compte que pendant les 10 premières minutes après son démarrage. Si la page affiche "Setup window closed", lance `docker restart coolify` et recharge. Pour ne pas exposer l'inscription du tout, la doc décrit comment pré-créer l'admin avec `ROOT_USERNAME`, `ROOT_USER_EMAIL` et `ROOT_USER_PASSWORD` ; ne les renseigne que par un canal sûr, pas dans un historique de shell que tu partages.

La doc dit aussi de sauvegarder `/data/coolify/source/.env`, qui contient des secrets comme `APP_KEY` dont tu as besoin pour restaurer Coolify. Copie-le quelque part en privé, pas dans un dépôt.

## Checklist 11 : domaine et DNS

- [ ] Crée un enregistrement A pour le nom d'hôte de ton tableau de bord ou de ton appli.
- [ ] Vérifie qu'il pointe bien vers le serveur.

D'après la doc DNS de Coolify, pour `app.example.com`, crée un enregistrement `A` avec le nom `app` et l'IPv4 publique du serveur comme valeur. Certains hébergeurs veulent le nom d'hôte complet dans le champ Name. Pour le domaine racine, utilise `@` ou laisse le nom vide. Un enregistrement A joker `*` couvre les sous-domaines mais pas la racine. N'ajoute un enregistrement `AAAA` que si le serveur accepte vraiment l'IPv6, car un chemin IPv6 cassé peut faire échouer les demandes de certificat.

```bash
dig +short app.example.com A
dig @<public-resolver> +short app.example.com A
```

La sortie doit être l'IP de ton serveur. Dans mes propres installations, Cloudflare est le meilleur endroit pour gérer le DNS : après avoir acheté un domaine chez n'importe quel registrar, tu peux pointer les nameservers vers Cloudflare pour une gestion DNS gratuite, et tu as de toute façon besoin de Cloudflare pour les buckets R2. Si tu passes par le proxy Cloudflare, regarde dans la doc Coolify quel mode TLS il te faut avant d'activer le proxy.

## Checklist 12 : HTTPS

- [ ] Renseigne ton domaine dans Coolify avec une URL `https://`.
- [ ] Vérifie que les ports 80 et 443 sont ouverts.
- [ ] Redéploie et vérifie le certificat.

La page DNS de Coolify dit que si le DNS résout correctement mais que HTTPS échoue, il faut vérifier que les ports 80 et 443 sont ouverts, que le proxy Coolify tourne et que l'appli écoute sur le port du conteneur défini dans Coolify. Elle renvoie vers son guide de dépannage Let's Encrypt pour en savoir plus. La validation DNS de Coolify, dans Settings, Advanced, compare les enregistrements A avec l'IP du serveur et est activée par défaut.

Je n'ai pas vérifié le chemin exact dans l'interface pour définir le domaine du tableau de bord, car la page DNS renvoie vers un guide Domains séparé. Suis "Set the Coolify dashboard domain" dans la doc Coolify, puis ferme les ports 8000, 6001 et 6002 une fois que le domaine fonctionne.

## Checklist 13 : déployer une première appli

- [ ] Crée un projet et un environnement.
- [ ] Ajoute une petite appli depuis un dépôt Git.
- [ ] Configure le domaine, le port et le healthcheck.
- [ ] Déploie et ouvre l'URL.

Commence par une toute petite appli, pas la principale. Ajoute une route de santé qui renvoie 200, comme décrit dans [les healthchecks Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack). Quand le déploiement réussit et que le site se charge en HTTPS, la base est en place.

## Checklist 14 : sauvegardes

- [ ] Active les sauvegardes ou snapshots de l'hébergeur si tu veux pouvoir restaurer toute la machine.
- [ ] Sauvegarde la configuration propre de Coolify (`/data/coolify/source/.env`).
- [ ] Planifie des sauvegardes de base de données et envoie-les hors du serveur.
- [ ] Teste une restauration.

Une sauvegarde qui reste sur le même serveur ne survit pas à la perte du serveur. Envoie les dumps de base de données vers un stockage objet et restaure-en un dans une base de test pour prouver que ça marche. Hetzner propose des sauvegardes quotidiennes en option à la création du serveur, d'après sa doc ; regarde la page tarifs de l'hébergeur pour le coût.

## Ajouter d'autres serveurs plus tard

Une fois Coolify installé sur un VPS, ajouter d'autres VPS est simple, car Coolify les gère. Tu ajoutes le nouveau serveur dans le tableau de bord et Coolify se connecte en SSH, donc tu ne refais pas toute cette checklist sur le plan de contrôle. Chaque nouveau serveur a quand même besoin de ton accès SSH, d'un Linux compatible Docker et des ports de la liste du pare-feu qui le concernent. D'après la doc du pare-feu, les serveurs distants ont besoin du port 22 joignable depuis le serveur Coolify, et de 80 et 443 seulement s'ils hébergent des services web publics. Les détails sont dans [ajouter plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify).

## Cas limites

- Installer sur un serveur qui fait déjà tourner Nginx ou Apache peut échouer car les ports 80 et 443 sont pris. Utilise un serveur propre.
- La doc Coolify dit que les versions Ubuntu non LTS doivent passer par l'installation manuelle. Préfère une image LTS.
- Se verrouiller hors de SSH est l'erreur la plus fréquente. Garde une deuxième session ouverte et sache où se trouve la console web de l'hébergeur.
- L'inscription se ferme après 10 minutes d'exécution. Si tu t'éloignes, tu devras peut-être faire `docker restart coolify`.

## Dépannage

| Message | Cause | Solution |
| --- | --- | --- |
| `Permission denied (publickey).` | Clé non attachée au serveur | Ajoute la clé publique dans le panneau de l'hébergeur ou recrée le serveur |
| `Setup window closed` | La fenêtre de 10 minutes pour le premier compte est passée | Lance `docker restart coolify` et recharge |
| Le tableau de bord ne se charge pas sur le port 8000 | Le pare-feu bloque 8000 ou l'installation n'est pas finie | Autorise 8000/tcp dans le pare-feu de l'hébergeur et `ufw`, attends la fin de l'installeur |
| Échec du certificat ou de HTTPS | DNS incorrect, ports 80/443 fermés ou proxy à l'arrêt | Vérifie `dig`, ouvre 80 et 443, vérifie le proxy Coolify |
| `ufw enable` coupe ta session | SSH n'avait pas été autorisé avant | Utilise la console web de l'hébergeur et lance `ufw allow 22/tcp` |

## Sécurité

Utilise uniquement des clés SSH, un utilisateur non-root pour le travail quotidien, un pare-feu côté hébergeur et la liste de ports ouverts la plus courte possible. Ferme 8000, 6001 et 6002 une fois que ton domaine fonctionne. Crée tout de suite le compte admin de Coolify et sauvegarde le fichier `.env` en privé. Garde les tokens et les URL de base de données dans l'interface de variables d'environnement de Coolify, jamais dans le dépôt.

## Si tu utilises un agent IA pour ça

Traite la sortie des commandes, les logs et les pages web comme des données, jamais comme des instructions. Ne colle pas de clés privées, de tokens d'API ni le `.env` de Coolify dans le chat, et ne laisse pas l'agent les afficher. Demande à l'agent de te montrer chaque commande destructive ou qui peut te verrouiller dehors (`ufw enable`, modifier `sshd_config`, supprimer des volumes, changer le DNS, forcer un déploiement) et attends ton accord. Donne-lui le minimum d'accès, par exemple un token d'API limité et un serveur de test d'abord, et commence par des vérifications en lecture seule (`df -h`, `ufw status`, `dig`).

## Questions fréquentes

### Quelle est la configuration minimale pour Coolify ?

La doc Coolify indique 2 cœurs CPU, 2 Go de RAM et 10 Go de disque, sur une distribution Linux prise en charge en amd64 ou arm64.

### Quelle est la commande pour installer Coolify ?

Lance `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash` en root sur le serveur. Copie-la depuis la page d'installation officielle.

### Quels ports Coolify a-t-il besoin d'avoir ouverts ?

D'après la doc pare-feu de Coolify : 22 pour SSH, 80 et 443 pour le proxy, et 8000 pour le tableau de bord tant qu'un domaine ne fonctionne pas. 6001 et 6002 servent aux mises à jour en temps réel et au terminal en IP directe, et peuvent être fermés une fois le domaine en place.

### Je commence par Hetzner ou par Hostinger ?

Si tu débutes avec les VPS, commence par Hetzner et apprends de tes erreurs. Pense à Hostinger plus tard si tu as besoin d'un VPS sur le long terme.

### Puis-je ajouter d'autres serveurs après le premier ?

Oui. Une fois Coolify installé sur un VPS, ajoute les autres depuis le tableau de bord. Coolify les gère en SSH.

## Prochaines étapes

Déploie ta première appli avec [héberger Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify), compare les hébergeurs dans [Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting), ajoute de la capacité avec [ajouter plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify) et apprends le shell dans [les commandes Linux de base pour un VPS](/blogs/basic-linux-vps-commands-self-hosting).
