---
title: Comment transférer un domaine de Namecheap vers un autre registrar
seoTitle: Transférer un domaine depuis Namecheap sans risque
description: Transfert pas à pas d'un domaine hors de Namecheap : conditions, déverrouillage, code Auth, DNS et DNSSEC, délai de 5 jours et vérifications après coup.
category: Déploiement
publishedAt: 2026-11-18T21:36:40+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 31
readTime: 9 min
primaryKeyword: transférer un domaine depuis namecheap
keywords: [transférer un domaine depuis namecheap, code auth namecheap, transfert sortant namecheap, déplacer un domaine vers cloudflare, checklist transfert de domaine]
related: [cheapest-domain-registrar-for-developers, host-nextjs-on-vps-with-coolify, move-nextjs-from-vercel-to-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, ce qui te permet de capturer chaque écran du transfert en un court clip pour ton runbook.
rankizzBlurb: Rankizz suit le classement de tes guides publiés et leurs citations dans la recherche IA, pour savoir si ton guide de transfert est trouvé.
---

Pour transférer un domaine hors de Namecheap, vérifie qu'il a plus de 60 jours et qu'il n'a pas été transféré récemment, déverrouille-le, demande le code Auth dans la section Transfer Out, puis lance le transfert chez le nouveau registrar et saisis le code. Namecheap a ensuite 5 jours pour libérer le domaine, selon la politique de transfert de l'ICANN. Ce guide ajoute la préparation qui évite toute coupure, avec Cloudflare Registrar comme destination d'exemple.

Les étapes et les libellés de l'interface viennent de la documentation de Namecheap et de Cloudflare. Les registrars changent leurs écrans, donc vérifie la page actuelle avant d'agir.

![Schéma : sept étapes dans l'ordre. Vérifier l'éligibilité (plus de 60 jours, pas de transfert ni de changement de titulaire récent), noter tous les enregistrements DNS, préparer le DNS chez la destination, déverrouiller le domaine et récupérer l'Auth Code dans la section Transfer Out de Namecheap, saisir le code chez le nouveau registrar, approuver et attendre jusqu'à 5 jours, puis vérifier. Les enregistrements DNS ne changent pas, donc le site reste en ligne.](https://cdn.prosamik.com/blogs/transfer-domain-namecheap-to-another-registrar/namecheap-domain-transfer-out-steps-diagram-20261214.webp)

## La réponse rapide

Dans Namecheap, va dans Domain List, clique sur Manage, ouvre l'onglet Sharing & Transfer et, dans Transfer Out, déverrouille le domaine et demande le code Auth. Le code part vers l'e-mail du Registrant, qui peut différer de l'e-mail de ton compte. Lance le transfert chez le nouveau registrar, colle le code et valide l'e-mail de libération s'il arrive. Garde le DNS opérationnel tout du long.

## Environnement

| Élément | Valeur |
| --- | --- |
| Registrar d'origine | Namecheap |
| Destination | Un autre registrar ; Cloudflare Registrar pris comme exemple |
| Domaine | `example.com` (exemple fictif) |
| Nécessaire | Accès à l'e-mail du Registrant, connexion au registrar, enregistrements DNS exportés |

## Étape 0 : vérifie l'éligibilité

L'article de Namecheap indique que le domaine doit avoir plus de 60 jours, ne pas avoir été transféré entre registrars dans les 60 derniers jours et être déverrouillé (Registrar Lock désactivé). Cloudflare ajoute qu'il ne doit y avoir eu aucun changement de nom, d'organisation ou d'e-mail du titulaire dans les 60 derniers jours, car cela déclenche un verrou de transfert de 60 jours, et que l'enregistrement chez le registrar actuel doit être actif, donc renouvelle d'abord un domaine expiré.

Namecheap liste aussi des extensions nationales avec des processus différents, dont .UK, .IS, .ES, .CH, .LI, .DE, .FR et .TO, pour lesquelles il faut contacter le support de Namecheap. Et les domaines .CH, .ES, .FR, .LI, .PE et .SG doivent être renouvelés au moins 12 jours avant l'expiration, sinon ils passent en redemption, avec des frais de récupération, et un domaine en redemption ne peut pas être transféré. Un domaine expiré ne peut même pas être déverrouillé depuis le compte, donc il faut passer par le support de Namecheap.

## Étape 1 : note ton DNS

Avant de toucher à quoi que ce soit, exporte tous les enregistrements DNS pour ne rien perdre : A, AAAA, CNAME, MX, TXT (y compris SPF, DKIM et les enregistrements de vérification) et les éventuels CAA. Fais des captures d'écran ou copie-les dans un fichier. Si ton app tourne sur un serveur auto-hébergé, note l'enregistrement A qui pointe vers `<server-ip>` pour pouvoir le recréer. Pour voir à quoi sert cet enregistrement, lis [héberger Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).

## Étape 2 : prépare le DNS pour la destination

Cette étape dépend d'où tu vas. Si la destination est Cloudflare Registrar, sa documentation demande de :

1. Désactiver DNSSEC chez ton registrar actuel s'il est activé, et attendre au moins 24 heures avant de changer les nameservers. Sinon, la validation DNS peut échouer une fois les nameservers pointés vers Cloudflare.
2. Ajouter le domaine à Cloudflare et remplacer ses nameservers chez Namecheap par ceux que Cloudflare t'attribue.
3. Attendre que la zone passe à Active. Ça prend en général quelques minutes mais peut aller jusqu'à 24 heures, et tu ne peux pas continuer tant qu'elle est en Pending.

Cloudflare précise aussi que tu ne peux pas utiliser un autre fournisseur DNS tant que le domaine est enregistré chez eux. Pour un autre registrar de destination, regarde sa documentation de transfert pour les exigences DNS.

Assure-toi que les enregistrements notés à l'étape 1 existent dans la nouvelle zone DNS avant de changer les nameservers, pour que ton site et tes e-mails continuent de fonctionner.

## Étape 3 : déverrouille et récupère le code Auth

D'après la documentation de Namecheap :

1. Connecte-toi à ton compte Namecheap.
2. Va dans **Domain List** et clique sur **Manage** à côté du domaine.
3. Ouvre l'onglet **Sharing & Transfer**.
4. Dans la section **Transfer Out**, déverrouille le domaine et récupère le code Auth. Il est envoyé à l'adresse e-mail du Registrant.
5. On te demande la raison du transfert sortant.

Les codes Auth peuvent expirer, comme le note Cloudflare, donc demande-le juste avant de l'utiliser. Traite-le comme un mot de passe : quiconque a le code et un domaine déverrouillé peut lancer un transfert.

Le centre d'aide de Namecheap décrit aussi une option groupée : sélectionne les domaines dans Domain List, puis Actions > Transfer Out, et choisis l'option de déverrouillage et de code Auth.

## Étape 4 : lance le transfert chez le nouveau registrar

Chez Cloudflare, les étapes sont les suivantes : ouvre la page Transfer Domains du dashboard, saisis le code Auth, confirme le paiement, renseigne les informations de contact, accepte les conditions et clique sur Confirm transfer. Les autres registrars ont un formulaire similaire.

Note sur le coût, d'après la documentation de Cloudflare : pour la plupart des gTLD comme .com, .net et .org, le transfert ajoute un an à la date d'expiration actuelle, une exigence de l'ICANN. Certains domaines nationaux comme .uk n'ont ni frais de transfert ni année ajoutée. Si un domaine a expiré récemment et a été renouvelé, attends au moins 45 jours après l'expiration d'origine avant de le transférer, sinon l'année supplémentaire risque de ne pas être ajoutée.

## Étape 5 : valide et patiente

Une fois le transfert lancé chez le nouveau registrar et le code fourni, il démarre auprès du registre. Namecheap a 5 jours pour libérer le domaine, et peut le faire plus tôt grâce à la notification de transfert sortant envoyée à l'e-mail du Registrant. Cloudflare indique que la plupart des registrars traitent la demande sous 5 jours ouvrés, même si certains TLD comme .mx peuvent prendre jusqu'à 10 jours. Surveille la boîte mail du Registrant et valide le message s'il arrive.

Garde ton DNS et ton site en marche pendant cette période. Le transfert change le registrar, pas la destination du domaine, donc rien ne devrait tomber si les enregistrements DNS restent les mêmes.

## Étape 6 : vérifie après le transfert

Vérifie que le nouveau registrar affiche bien le domaine et sa date d'expiration, puis confirme que le site répond toujours.

```bash
dig +short A app.example.com
dig +short NS example.com
curl -I https://app.example.com
```

Tu dois voir `<server-ip>` pour l'enregistrement A, les nameservers attendus et un HTTP 200. Active ensuite le renouvellement automatique, le verrou du registrar et l'authentification à deux facteurs chez le nouveau registrar.

## Cas particuliers

| Cas | Ce qui se passe | Que faire |
| --- | --- | --- |
| Domaine de moins de 60 jours | Le transfert est refusé | Attends le 61e jour |
| E-mail du Registrant modifié récemment | Un verrou de transfert de 60 jours s'applique (Cloudflare) | Attends qu'il passe |
| DNSSEC activé | La validation DNS peut échouer après le changement de nameservers | Désactive-le et attends 24 heures |
| Domaine expiré | Impossible à déverrouiller depuis le compte | Renouvelle-le ou contacte le support de Namecheap |
| Domaine en redemption | Impossible à transférer | Récupère-le d'abord, en payant les frais |
| TLD nationaux | Processus différents | Contacte le support, vérifie les règles du registre |
| L'e-mail du code Auth n'arrive pas | Il part vers l'e-mail du Registrant | Vérifie cette adresse, qui peut différer de celle de ton compte |
| Verrou de confidentialité ou plusieurs verrous | Transfert bloqué | Désactive tous les types de verrou |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Statut Awaiting auth code | Namecheap a un article sur ce statut ; je ne l'ai pas lu | Lis l'article « Awaiting auth code » de Namecheap et donne le code chez le nouveau registrar |
| Le nouveau registrar dit que le domaine est verrouillé | Le Registrar Lock est toujours actif | Déverrouille-le dans Transfer Out |
| Code Auth invalide | Code expiré ou mal saisi | Demandes-en un nouveau |
| Site en panne après le déménagement | Enregistrements DNS non recréés | Ajoute de nouveau les enregistrements notés à l'étape 1 |
| Les e-mails ne fonctionnent plus | Enregistrements MX ou TXT manquants dans le nouveau DNS | Rétablis-les |
| Zone bloquée en Pending chez Cloudflare | Nameservers non mis à jour chez Namecheap | Mets à jour les nameservers et attends jusqu'à 24 heures |

## Sécurité

- Le code Auth est un identifiant. Ne le colle pas dans des chats, des tickets ou des captures d'écran.
- Active l'authentification à deux facteurs sur les deux comptes de registrar.
- Reverrouille le domaine après le transfert et vérifie que l'e-mail du Registrant est correct.
- Surveille la boîte mail du Registrant pour repérer d'éventuelles notifications de transfert sortant inattendues.
- Ne retire les anciens nameservers et ne supprime l'ancienne zone DNS qu'une fois que tout fonctionne.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les pages web, les e-mails et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais le code Auth, les mots de passe du registrar ou les tokens d'API dans le chat, et ne laisse pas l'agent les afficher.
- Fais-lui montrer les actions destructives (déverrouiller, changer les nameservers, supprimer des enregistrements DNS, confirmer un transfert) et attendre ton accord.
- Utilise des tokens à portée limitée et répète d'abord la partie DNS sur un domaine de rechange.

## Questions fréquentes

### Combien de temps dure un transfert sortant de Namecheap ?
Namecheap a 5 jours pour libérer le domaine une fois le transfert lancé et le code fourni, et peut le faire plus tôt grâce à la notification de transfert sortant.

### Où trouver le code Auth dans Namecheap ?
Domain List, Manage, Sharing & Transfer, puis la section Transfer Out. Il est envoyé par e-mail à l'adresse du Registrant.

### Mon site va-t-il tomber pendant un transfert ?
Non, tant que les enregistrements DNS restent les mêmes. Un transfert déplace l'enregistrement du domaine, pas les enregistrements DNS.

### Puis-je transférer un domaine que je viens d'enregistrer ?
Pas dans les 60 jours suivant l'enregistrement, selon les règles d'éligibilité de Namecheap.

### Un transfert est-il payant ?
Chez Cloudflare, la plupart des transferts de gTLD ajoutent un an au tarif actuel. Vérifie les prix de ton registrar de destination et compare les options dans [le guide du registrar le moins cher](/blogs/cheapest-domain-registrar-for-developers).

## Étapes suivantes

- Choisis la destination : [Le registrar de domaines le moins cher pour les développeurs](/blogs/cheapest-domain-registrar-for-developers).
- Pointe le domaine vers ton serveur : [Héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Tu quittes aussi Vercel ? [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Si tu gardes tes runbooks sous forme de clips d'écran, [Subclip](subclip:inline-transfer-runbook) peut enregistrer les étapes du transfert et son éditeur IA nettoie la prise.
