---
title: VNC vs RDP : différences, sécurité et lequel utiliser depuis un Mac
seoTitle: VNC vs RDP : lequel choisir depuis un Mac (sécurité)
description: VNC vs RDP expliqué : protocoles, ports, sécurité, performances, sessions et lequel choisir depuis un Mac pour te connecter à Windows, Linux ou macOS.
category: Accès à distance
publishedAt: 2026-11-18T01:30:17+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 13
readTime: 9 min
primaryKeyword: vnc vs rdp
keywords: [rdp vs vnc, client vnc mac, visionneuse vnc macos, sécurité vnc vs rdp, tunnel ssh vnc, partage d'écran mac]
related: [rdp-from-mac-to-linux, ssh-into-windows-vm-from-mac, ssh-into-linux-vm-from-mac, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip est un éditeur vidéo avec IA qui peut brancher des serveurs MCP et a une appli macOS, pratique pour transformer une session distante enregistrée en tuto court.
rankizzBlurb: Rankizz suit le classement de tes mots-clés et les citations dans les moteurs de recherche IA, pour vérifier qu'une page comparative comme celle-ci est trouvée et citée.
---

VNC et RDP t'affichent tous les deux le bureau d'un ordinateur distant, mais ils ne fonctionnent pas pareil. VNC envoie les pixels de l'écran et tourne sur presque tous les systèmes. RDP est le protocole de Microsoft, envoie des instructions de dessin et il est en général plus rapide et mieux intégré à Windows. Dans ce guide, j'explique la différence, je compare sécurité et performances, et je te dis lequel utiliser depuis un Mac.

![Schéma : depuis ton Mac, c'est la cible qui décide. Pour Windows, RDP avec Windows App sur le port 3389, avec TLS et NLA. Pour macOS, VNC avec le Partage d'écran (Screen Sharing) intégré sur le port 5900. Pour Linux, VNC, ou RDP s'il fait tourner xrdp. Un agent IA n'a besoin d'aucun des deux, car le serveur MCP capture l'écran lui-même. N'expose jamais ces ports sur Internet, passe par un tunnel SSH.](https://cdn.prosamik.com/blogs/vnc-vs-rdp/vnc-vs-rdp-mac-decision-diagram-20261214.webp)

## Réponse rapide

- **VNC** (Virtual Network Computing, basé sur le protocole RFB) : multiplateforme, partage un seul écran visible, port par défaut 5900, en général non chiffré sauf si tu ajoutes un tunnel ou TLS.
- **RDP** (Remote Desktop Protocol) : le protocole de Microsoft, crée une session de connexion séparée sous Windows, port par défaut 3389, utilise TLS et l'authentification au niveau du réseau (NLA).
- **D'un Mac vers Windows** : utilise RDP avec Windows App.
- **D'un Mac vers macOS** : utilise VNC avec l'appli Partage d'écran déjà intégrée.
- **D'un Mac vers Linux** : utilise VNC, ou RDP si la machine Linux fait tourner xrdp.
- **Avec des agents IA** : ni l'un ni l'autre. Le serveur MCP capture l'écran lui-même. Utilise VNC ou RDP uniquement pour regarder.

## C'est quoi VNC ?

VNC est un système de bureau à distance basé sur le protocole RFB (Remote Framebuffer). Le serveur envoie le contenu de l'écran, sous forme de rectangles de pixels, à une visionneuse. La visionneuse renvoie les événements souris et clavier.

Comme il ne déplace que des pixels et des événements de saisie, peu importe qui les dessine. C'est pour ça que VNC tourne sur Windows, Linux, macOS et d'autres. Les implémentations courantes sont TigerVNC, RealVNC et le serveur VNC intégré au Partage d'écran de macOS.

Les numéros d'affichage correspondent à des ports. L'affichage `:0` est le port 5900, l'affichage `:1` est le port 5901, et ainsi de suite. L'authentification VNC classique est un défi avec un mot de passe court, et le trafic de la session n'est pas chiffré par défaut.

## C'est quoi RDP ?

RDP est le Remote Desktop Protocol de Microsoft. Au lieu d'envoyer chaque pixel, il envoie des commandes de dessin de plus haut niveau et utilise des canaux séparés pour l'audio, le presse-papiers, les imprimantes et la redirection de lecteurs. Le client fait le rendu en local.

Il écoute par défaut sur le port TCP 3389. Windows moderne exige l'authentification au niveau du réseau, qui t'authentifie avant l'ouverture de la session complète, et chiffre la connexion avec TLS.

Sous Windows, RDP te donne normalement une **session de connexion séparée**. La personne devant l'écran physique est verrouillée tant que tu es connecté. Windows Server peut héberger plusieurs sessions simultanées avec la bonne licence. Sous Linux, le serveur open source xrdp parle RDP, donc les clients Windows et Mac peuvent s'y connecter. Tu peux aussi héberger du RDP sur une édition de Windows qui le gère, comme Pro, mais pas Famille.

## Comparatif VNC vs RDP

| Fonctionnalité | VNC | RDP |
|---|---|---|
| Origine | Protocole ouvert (RFB) | Microsoft, propriétaire |
| Ce qui circule | Pixels de l'écran (framebuffer) | Commandes de dessin et canaux |
| Port par défaut | 5900 plus le numéro d'affichage | 3389 |
| Chiffrement par défaut | Souvent aucun ; ajoute un tunnel SSH ou TLS | TLS, avec NLA |
| Modèle de session | Partage en général l'écran existant | Session de connexion séparée sous Windows |
| Connexions lentes | Plus faible, dépend des pixels modifiés | Mieux optimisé |
| Presse-papiers | Géré par beaucoup de clients | Intégré, via des canaux |
| Transfert de fichiers | Variable selon l'implémentation | Redirection de lecteurs |
| Audio | Variable, souvent absent | Intégré |
| Multi-écrans | Limité, selon l'implémentation | Géré |
| Systèmes pris en charge | Windows, Linux, macOS, autres | Windows en natif ; Linux via xrdp ; macOS en client uniquement |

Le tableau reste général. Chaque produit a ses particularités. RealVNC et TigerVNC, par exemple, ne se comportent pas de la même façon, et le Partage d'écran de macOS a ses propres fonctions.

## Comparer les performances

RDP paraît en général plus rapide sur des liaisons lentes ou à forte latence, parce qu'il envoie des instructions et met les graphismes en cache. VNC doit envoyer les pixels modifiés, donc la vidéo plein écran ou les animations coûtent plus de bande passante.

Sur un réseau local rapide, ou avec une VM sur ton propre Mac, la différence est minime. Les deux conviennent pour un terminal, un écran de réglages ou pour regarder un test tourner. Pour travailler longtemps chaque jour sur une machine Windows distante, RDP offre la meilleure expérience.

## Comparer la sécurité

Aucun des deux protocoles n'est sûr à exposer directement sur Internet. Mets-les derrière un tunnel SSH ou un VPN.

- **VNC** : authentification classique par mot de passe et pas de chiffrement par défaut. Quiconque voit le trafic voit ton écran et tes frappes. Certains serveurs ajoutent TLS ou une authentification plus solide, mais vérifie le tien.
- **RDP** : chiffrement TLS et NLA par défaut sur Windows récent. C'est quand même un service très ciblé : un port 3389 exposé attire des tentatives de force brute et a connu de graves vulnérabilités. Ne l'ouvre pas sur Internet.
- **Les deux** : utilise des mots de passe forts et uniques, limite l'accès à ton IP ou à ton VPN, et coupe le service quand tu ne t'en sers pas.

Passe l'un ou l'autre dans un tunnel SSH et le port distant n'a pas besoin d'être joignable. Voir la section sur le tunnel plus bas.

## Choisir depuis un Mac

Le bon choix dépend de la machine cible.

### Cible Windows : utilise RDP

Utilise **Windows App** de Microsoft (l'appli Mac que Microsoft fournit désormais pour le Bureau à distance ; elle a remplacé l'ancienne appli Microsoft Remote Desktop). Active le Bureau à distance sur la machine Windows (Pro ou supérieur), puis ajoute un PC avec son adresse. RDP gère bien le presse-papiers, l'audio et les écrans multiples. Si ta machine Windows est une VM, vois [SSH vers une VM Windows depuis un Mac](/blogs/ssh-into-windows-vm-from-mac) pour l'atteindre d'abord.

### Cible macOS : utilise VNC avec Partage d'écran

Sur le Mac cible, active le Partage d'écran dans Réglages Système > Général > Partage. Depuis ton Mac, ouvre l'appli **Partage d'écran**, ou utilise Finder > Aller > Se connecter au serveur (Command-K) et saisis `vnc://hostname-or-ip`. C'est ce qui se rapproche le plus d'un « client VNC pour Mac » dont tu as besoin, et il est déjà installé. Pour un invité macOS dans UTM, vois [comment utiliser UTM pour automatiser des tests sur macOS](/blogs/utm-mcp-server-macos-test-automation).

### Cible Linux : VNC ou RDP

Utilise VNC si la machine Linux fait tourner un serveur VNC comme TigerVNC. Utilise RDP si elle fait tourner xrdp, qui te donne l'expérience client façon Windows avec une session séparée. Le pas à pas pour la voie RDP est dans [RDP d'un Mac vers Linux](/blogs/rdp-from-mac-to-linux), et l'accès SSH dans [SSH vers une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac).

## Se connecter depuis macOS

Voici les moyens intégrés pour se connecter depuis un Mac.

Pour VNC, ouvre Partage d'écran ou passe par le Finder :

```text
Finder > Go > Connect to Server (Command-K)
vnc://<host-ip>
```

Pour RDP, installe Windows App depuis le Mac App Store, ajoute le PC et connecte-toi avec le compte Windows.

Si tu préfères le terminal, tu peux ouvrir une adresse VNC avec :

```bash
open vnc://<host-ip>
```

macOS envoie les liens `vnc://` vers Partage d'écran.

## Sécuriser l'un ou l'autre avec un tunnel SSH

Un tunnel SSH enveloppe la connexion de bureau à distance dans SSH, donc seul le port 22 doit être joignable. Pour VNC :

```bash
ssh -L 5901:localhost:5900 user@host
```

Laisse tourner, puis connecte ta visionneuse à `vnc://localhost:5901`. Le trafic vers le port local 5901 est transféré via SSH vers le port 5900 de l'hôte distant.

Pour RDP, fais pareil avec le port 3389 et pointe le client vers `localhost:3390` :

```bash
ssh -L 3390:localhost:3389 user@host
```

Si le service VNC ou RDP n'écoute que sur le loopback de la machine distante, personne sur le réseau ne peut l'atteindre directement. C'est la configuration à viser.

## Quoi utiliser avec des agents IA

Ni l'un ni l'autre. Un serveur MCP de contrôle du bureau capture l'écran et envoie la saisie lui-même, sur la machine où il tourne. L'agent n'a besoin ni de VNC ni de RDP pour voir quoi que ce soit.

Utilise VNC ou RDP uniquement pour regarder ce que fait l'agent, ou pour finir une étape qui demande un humain, comme accorder une fois une autorisation macOS dans l'interface graphique d'une VM ou taper un mot de passe. Vois [comment utiliser UTM pour automatiser des tests sur macOS](/blogs/utm-mcp-server-macos-test-automation) pour voir où ça s'insère. Si tu enregistres une session que tu regardes, [Subclip](subclip:inline-session-recording) est un éditeur vidéo avec IA qui peut brancher des serveurs MCP et a une appli macOS, de quoi monter l'enregistrement en tuto court.

## Liste de décision

- La cible est Windows et tu veux la meilleure expérience : RDP.
- La cible est macOS : VNC via Partage d'écran.
- La cible est Linux avec un bureau et tu veux faire simple : VNC.
- La cible est Linux et tu veux une session séparée ou la connexion de clients Windows : xrdp via RDP.
- Tu as besoin de nombreux utilisateurs simultanés sur un même hôte Windows : RDP sur Windows Server (vérifie les licences).
- Tu as besoin de voir exactement ce qui s'affiche sur un écran physique : VNC.
- Tu traverses Internet : ni l'un ni l'autre en direct. Utilise un tunnel SSH ou un VPN.
- Tu pilotes la machine avec un agent IA : ni l'un ni l'autre, utilise un serveur MCP.

## Questions fréquentes

### Quelle est la principale différence entre VNC et RDP ?
VNC envoie les pixels de l'écran et fonctionne entre systèmes d'exploitation. RDP envoie des commandes de dessin via des canaux et c'est le protocole de Microsoft, donc plus rapide et plus riche sous Windows.

### Lequel est le plus sûr, VNC ou RDP ?
RDP est plus sûr par défaut, avec TLS et NLA. VNC est en général non chiffré par défaut. Aucun des deux ne doit être exposé sur Internet, et les deux sont plus sûrs derrière un tunnel SSH.

### Quels ports utilisent VNC et RDP ?
VNC utilise le port 5900 plus le numéro d'affichage (5900 pour l'affichage 0, 5901 pour l'affichage 1). RDP utilise le port TCP 3389.

### Comment utiliser VNC sur un Mac ?
Ouvre l'appli Partage d'écran intégrée, ou utilise Finder > Aller > Se connecter au serveur et saisis `vnc://host`. Aucune visionneuse supplémentaire n'est nécessaire.

### Puis-je utiliser RDP depuis un Mac ?
Oui. Installe Windows App depuis le Mac App Store, ajoute le PC distant et connecte-toi sur le port 3389. Les hôtes Linux avec xrdp marchent aussi.

### Les agents IA ont-ils besoin de VNC ou RDP ?
Non. Un serveur MCP de computer use capture l'écran et envoie la saisie directement. Utilise VNC ou RDP uniquement pour ta propre vue.

## Prochaines étapes

Mets en place la connexion dont tu as besoin : [RDP d'un Mac vers Linux](/blogs/rdp-from-mac-to-linux), [SSH vers une VM Windows depuis un Mac](/blogs/ssh-into-windows-vm-from-mac) ou [SSH vers une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac). Pour savoir si une comparaison comme celle-ci se classe sur « vnc vs rdp » et se fait citer par la recherche IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés via une appli web, une API REST et MCP.
