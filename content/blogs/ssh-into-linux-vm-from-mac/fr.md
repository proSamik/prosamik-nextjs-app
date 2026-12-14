---
title: Comment te connecter en SSH à une VM Linux depuis un Mac
seoTitle: SSH vers une VM Linux depuis un Mac (pas à pas)
description: Installe OpenSSH sur Ubuntu, trouve l'IP de la VM, connecte-toi depuis macOS avec des clés ed25519, durcis sshd et ouvre un tunnel vers un serveur MCP.
category: Accès à distance
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: ssh vers linux depuis mac
keywords: [ssh vers vm linux depuis mac, serveur openssh ubuntu, ssh-copy-id mac, tunnel ssh mcp, ssh ubuntu utm, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip est un éditeur vidéo à IA qui peut brancher des serveurs MCP, pratique pour transformer un enregistrement d'écran terminal et bureau d'une session Linux distante en un court tutoriel.
rankizzBlurb: Rankizz suit tes positions sur les mots-clés et tes citations dans la recherche IA via une web app, une API REST et MCP, pour voir si un tuto comme celui-ci se fait trouver.
---

Ce guide te mène d'une machine Ubuntu toute neuve à un `ssh linux-vm` qui marche depuis ton Mac, avec une clé, sans mot de passe, et avec un tunnel SSH vers un serveur MCP qui n'écoute que sur localhost. Ça marche pour un invité UTM, n'importe quelle autre VM ou une machine Ubuntu dédiée.

Les commandes viennent de la documentation d'OpenSSH sur Ubuntu et des outils OpenSSH standard, vérifiées le 2026-11-17. Je n'ai pas testé ça moi-même sur une VM Linux. Par contre, je me suis bien connecté en SSH à mon invité Windows 11 sous UTM, c'est expliqué dans [SSH vers une VM Windows depuis un Mac](/blogs/ssh-into-windows-vm-from-mac).

![Schéma : sur le Mac, un client MCP ou curl appelle http://127.0.0.1:5200/mcp. ssh -N -L redirige le port 5200 du Mac via SSH, sur le port 22, vers ssh.service dans la VM Ubuntu, qui n'accepte plus que les clés une fois PasswordAuthentication no posé dans un fichier drop-in. Le tunnel arrive sur la boucle locale de la VM, 127.0.0.1:5200, où écoute computer-use-linux avec un jeton bearer. Seul le port 22 est joignable depuis le réseau.](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## Réponse rapide

1. Sur Ubuntu : `sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. Trouve l'IP : `ip -br addr`
3. Sur le Mac : `ssh-keygen -t ed25519` puis `ssh-copy-id user@IP`
4. Connecte-toi avec `ssh user@IP`
5. Désactive la connexion par mot de passe avec un fichier dans `/etc/ssh/sshd_config.d/`
6. Ouvre un tunnel vers un serveur MCP : `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## Étape 1 : installe le serveur SSH sur Ubuntu

Ubuntu Desktop n'embarque pas toujours de serveur SSH. Installe-le et lance-le au démarrage. Sur Ubuntu, le service s'appelle `ssh`, pas `sshd`.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

Tu dois voir `active (running)`. Si plus tard la connexion répond `Connection refused`, c'est presque toujours à cause de cette étape.

## Étape 2 : trouve l'adresse IP de la VM

```bash
ip -br addr
```

Cherche la ligne avec l'état `UP` et une adresse du genre `192.168.x.x/24`. Dans UTM avec Shared Network, l'invité est en général sur `192.168.x.x` ; mon invité Windows avait aussi une adresse privée `192.168.x.x`. Tu peux aussi lancer `utmctl ip-address "Ubuntu"` sur le Mac, commande que la doc d'UTM mentionne, mais je n'ai pas pu vérifier le format de sa sortie. La page réseau d'UTM explique que Shared Network permet à l'hôte et à l'invité de se joindre directement. Un réseau Host Only coupe l'accès à internet, et Bridged place la VM sur ton réseau local.

## Étape 3 : connecte-toi en SSH depuis le Mac

macOS embarque `ssh`. Utilise le nom d'utilisateur que tu as créé dans Ubuntu.

```bash
ssh <user>@<vm-ip>
```

À la première connexion, une question sur l'empreinte apparaît : `Are you sure you want to continue connecting (yes/no/[fingerprint])?`. Tape `yes`. Entre ensuite le mot de passe. Tu dois arriver sur le prompt du shell Ubuntu.

## Étape 4 : passe à l'authentification par clé

Les clés sont plus sûres que les mots de passe et laissent les outils se connecter sans rien demander. La doc d'Ubuntu recommande ed25519.

Sur le Mac :

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

La dernière commande doit te connecter sans demander le mot de passe du compte. Elle peut demander la passphrase de la clé si tu en as mis une. Si elle réclame toujours un mot de passe, vérifie que `~/.ssh/authorized_keys` sur la VM n'est pas modifiable par les autres : `chmod go-w ~/.ssh/authorized_keys`.

## Étape 5 : ajoute un alias court dans `~/.ssh/config`

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

Maintenant `ssh linux-vm` marche. Comme l'adresse d'un invité UTM peut changer après un redémarrage, mets `HostName` à jour si la connexion expire.

## Étape 6 : copie des fichiers avec scp et rsync

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync` n'envoie que les fichiers modifiés, donc il est plus adapté aux données de test que tu renvoies souvent. Les deux utilisent la même clé SSH.

## Étape 7 : n'ouvre le pare-feu que si nécessaire

Sur Ubuntu, `ufw` est en général inactif. Vérifie :

```bash
sudo ufw status
```

S'il est `active`, autorise SSH avant toute autre chose, sinon tu risques de te retrouver à la porte :

```bash
sudo ufw allow OpenSSH
```

Avec un tunnel SSH, tu n'ouvres aucun port MCP.

## Étape 8 : désactive le mot de passe une fois la clé validée

Ne le fais qu'après avoir confirmé une connexion par clé dans un second terminal. La doc d'Ubuntu utilise un fichier drop-in, qui prend le dessus sur `sshd_config` parce qu'Ubuntu inclut `sshd_config.d/*.conf` en haut et qu'OpenSSH garde la première valeur lue.

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

`sshd -t` n'affiche rien si la configuration est valide. Garde ta session actuelle ouverte jusqu'à ce qu'une nouvelle connexion fonctionne. Options en plus : `PermitRootLogin no` et une ligne `AllowUsers <user>`.

## Étape 9 : tunnel vers un serveur MCP sur localhost

Un serveur MCP de contrôle du bureau doit écouter sur `127.0.0.1` dans la VM. Une redirection de port locale permet au Mac de l'atteindre sans rien ouvrir sur le réseau. Par exemple, avec `computer-use-linux` lancé avec `--listen 127.0.0.1:5200` ([installation ici](/blogs/linux-mcp-server-ubuntu-desktop-control)), lance ceci sur le Mac :

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` veut dire sans commande distante, et `-L` redirige le port 5200 du Mac vers le port 5200 du loopback de la VM. Laisse-le tourner. Dans un autre terminal du Mac :

```bash
curl -i http://127.0.0.1:5200/mcp
```

D'après l'upstream, une requête sans le bearer token renvoie `401`, ce qui prouve que le tunnel a bien atteint le serveur. Pointe ensuite ton client MCP vers `http://127.0.0.1:5200/mcp` avec l'en-tête bearer. Pour te simplifier la vie, tu peux ajouter `LocalForward 5200 127.0.0.1:5200` à l'entrée d'hôte `linux-vm`, puis lancer `ssh -N linux-vm`.

Lancer `ssh user@host computer-use-linux mcp` comme démarrage stdio est aussi possible en principe. Je n'ai pas pu vérifier que ça marche avec un serveur de contrôle du bureau, parce qu'il a besoin des variables `DISPLAY` et D-Bus de la session de bureau.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `openssh-server` absent ou arrêté | `sudo apt install openssh-server`, `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | Mauvaise IP, VM éteinte ou `ufw` qui bloque | Revérifie `ip -br addr` ; `sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | `openssh-server` n'est pas installé | `sudo apt install openssh-server` (l'unité Ubuntu s'appelle `ssh`) |
| `Permission denied (publickey)` | Clé non installée ou mauvaises permissions | `ssh-copy-id` ; `chmod 700 ~/.ssh` ; `chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | VM recréée ou IP réattribuée | `ssh-keygen -R <vm-ip>`, puis reconnecte-toi |
| `bind [127.0.0.1]:5200: Address already in use` | Port local déjà pris | Choisis un autre port local, par exemple `-L 5201:127.0.0.1:5200` |
| Le tunnel marche mais `curl` reste bloqué | Le serveur MCP ne tourne pas | Lance-le dans la session de bureau |
| À la porte après le durcissement | Mot de passe désactivé et aucune clé valide | Utilise la console de la VM dans UTM pour corriger le fichier drop-in |

## Sécurité

SSH donne un accès complet au shell, alors verrouille-le. Un MCP de contrôle du bureau derrière peut en plus cliquer, taper et lire des fichiers.

- Utilise un utilisateur jetable et un snapshot ou un clone vers lequel tu peux revenir.
- Ne garde dans la VM aucune vraie clé SSH, aucun identifiant cloud ni aucune session de navigateur.
- Désactive la connexion par mot de passe dès que les clés marchent. Mets une passphrase sur la clé.
- Ne redirige jamais le port 22 ni le port MCP via un routeur ou vers internet.
- Fais écouter les serveurs MCP sur `127.0.0.1` et n'y accède qu'avec `-L`.
- N'utilise pas `-L 0.0.0.0:...` ni `-g`, qui exposent le port redirigé à ton réseau.

## Questions fréquentes

### Comment me connecter en SSH à une VM Linux depuis un Mac ?
Installe `openssh-server` dans la VM, trouve son IP avec `ip -br addr`, puis lance `ssh user@IP` dans le Terminal de macOS. Utilise `ssh-copy-id` pour passer à la connexion par clé.

### Comment s'appelle le service SSH sur Ubuntu ?
C'est `ssh` (`ssh.service`), donc utilise `sudo systemctl enable --now ssh`, comme le fait la doc d'Ubuntu elle-même.

### Pourquoi ma VM UTM a-t-elle une adresse 192.168.x.x ?
Le mode Shared Network d'UTM place l'invité sur un réseau que l'hôte route directement, et cette plage est la plus courante. La doc d'UTM décrit le mode, mais n'indique pas la plage.

### Puis-je joindre depuis mon Mac un serveur MCP sur localhost ?
Oui, avec `ssh -N -L 5200:127.0.0.1:5200 user@IP`. Le client du Mac utilise ensuite `http://127.0.0.1:5200/mcp`.

### Dois-je laisser la connexion par mot de passe activée ?
Désactive-la dès que la connexion par clé marche. Teste une nouvelle session avant de redémarrer `ssh`.

## Et ensuite ?

Installe le serveur avec [le guide du serveur MCP Linux](/blogs/linux-mcp-server-ubuntu-desktop-control), ou suis [le guide UTM](/blogs/utm-mcp-server-linux-test-automation). Pour voir le bureau toi-même, utilise [RDP d'un Mac vers Linux](/blogs/rdp-from-mac-to-linux).

Si tu écris des guides comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) peut suivre leur positionnement et leurs citations dans la recherche IA.
