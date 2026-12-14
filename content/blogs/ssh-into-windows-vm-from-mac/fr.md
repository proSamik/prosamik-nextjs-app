---
title: Comment se connecter en SSH à une VM Windows depuis un Mac (OpenSSH Server sur Windows 11)
seoTitle: SSH vers une VM Windows depuis un Mac (OpenSSH Server)
description: Installe OpenSSH Server sur une VM Windows 11, règle l'installation bloquée et les clés d'admin, puis connecte-toi depuis ton Mac pour relancer ton serveur MCP.
category: Accès à distance
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: ssh vers windows depuis mac
keywords: [ssh vers windows depuis mac, openssh server windows 11, administrators_authorized_keys, ssh vm windows, scp windows mac, service sshd introuvable]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip est un éditeur vidéo IA qui peut se connecter à des serveurs MCP, pratique pour transformer une session de débogage à distance enregistrée en mini tuto.
rankizzBlurb: Rankizz suit si tes guides publiés se positionnent et sont cités dans la recherche IA, via son app web, son API REST et son serveur MCP.
---

Ce guide t'emmène du Terminal de ton Mac jusqu'à une VM Windows 11 en SSH, avec connexion par clé, pour relancer le serveur MCP de Windows et lire ses logs sans ouvrir la fenêtre de la VM. Il te faut une VM Windows 11 accessible depuis le Mac (la mienne est une VM UTM sur le réseau partagé par défaut, en `192.168.x.x`) et un PowerShell administrateur à l'intérieur. Je te dis franchement où je me suis arrêté : sur ma VM, l'installation d'OpenSSH Server est restée bloquée, et mes notes ne montrent pas qu'elle ait fini. La section d'installation donne donc les étapes de la documentation, puis une section de dépannage pour ce blocage précis. Les commandes viennent de la documentation OpenSSH de Microsoft.

![Schéma : sur le Mac, une clé ed25519 et une entrée winvm dans ~/.ssh/config permettent à ssh winvm de se connecter sur le port 22. Dans la VM Windows 11, la règle de pare-feu OpenSSH-Server-In-TCP laisse passer la connexion vers le service sshd, qui ouvre PowerShell comme shell par défaut pour relancer la tâche windows-mcp-server et lire server.log. La clé publique va dans administrators_authorized_keys pour un compte admin, sinon dans le authorized_keys de l'utilisateur.](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## Réponse courte

1. Dans PowerShell administrateur sur Windows : `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`
2. `Start-Service sshd` puis `Set-Service -Name sshd -StartupType 'Automatic'`
3. Vérifie que la règle de pare-feu `OpenSSH-Server-In-TCP` existe (l'installation la crée normalement).
4. Sur le Mac : `ssh <windows-user>@<vm-ip>`, accepte la clé de l'hôte, saisis le mot de passe.
5. Passe à la connexion par clé. Pour un compte administrateur, mets la clé publique dans `C:\ProgramData\ssh\administrators_authorized_keys` et verrouille ses permissions avec `icacls`.
6. Ajoute une entrée dans `~/.ssh/config` pour pouvoir taper `ssh winvm`.

## Environnement

| Élément | Valeur |
|---|---|
| Hôte | MacBook, macOS, client OpenSSH intégré |
| Invité | Windows 11 ARM64 dans UTM, réseau partagé (une adresse `192.168.x.x`) |
| OpenSSH sur Windows | Fonctionnalité à la demande `OpenSSH.Server~~~~0.0.1.0` |
| Serveur MCP | windows-mcp, tâche planifiée `windows-mcp-server` |

## Étape 1 : Vérifie ce qui est installé

Commence par regarder si OpenSSH Server est déjà là. Dans un PowerShell élevé :

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

Ma VM affichait ceci : le client installé, le serveur absent.

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## Étape 2 : Installe OpenSSH Server

Installe le serveur comme une capability Windows. La documentation de Microsoft donne cette commande :

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

Sortie attendue d'après la documentation :

```text
Path          :
Online        : True
RestartNeeded : False
```

Sur ma VM, cette commande est restée longtemps sur une barre de progression. La capability se télécharge via Windows Update, donc elle peut caler. Par l'interface, le chemin est **Paramètres, puis Système, puis Fonctionnalités facultatives, puis Afficher les fonctionnalités, puis OpenSSH Server, puis Ajouter** (la documentation de Microsoft utilise le terme de recherche « Optional Features » sur Windows 11). Si la tienne cale, passe au Dépannage. Ne continue pas tant que la vérification de l'étape 1 n'affiche pas `Installed`.

## Étape 3 : Démarre sshd et ouvre le pare-feu

Démarrer le service avant l'installation de la capability échoue. J'ai lancé `Start-Service sshd` trop tôt et j'ai obtenu ceci, ce qui veut juste dire que l'installation n'était pas terminée :

```text
Cannot find any service with service name 'sshd'
```

Une fois installé, lance les commandes de la documentation de Microsoft :

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

D'après la documentation, l'installation du serveur crée automatiquement cette règle pour le port 22. Le bloc `if` ne sert qu'au cas où elle manquerait.

## Étape 4 : Connecte-toi depuis le Mac avec un mot de passe

Teste d'abord avec le mot de passe pour savoir que le service fonctionne. Utilise le nom de ton compte Windows et l'IP de la VM (`ipconfig` sous Windows te la donne) :

```bash
ssh <windows-user>@<vm-ip>
```

On te demandera d'approuver la clé de l'hôte, puis ton mot de passe. D'après la documentation, le shell par défaut est l'invite de commandes Windows, donc tu verras quelque chose comme `<user>@<pc-name> C:\Users\<user>>`. Si tu utilises un compte Microsoft, le nom d'utilisateur peut différer de ton e-mail, alors vérifie avec `whoami` sous Windows.

## Étape 5 : Mets PowerShell comme shell par défaut

Définis PowerShell comme shell SSH par défaut si tu veux que des commandes comme `Get-Content` marchent directement. La documentation indique de définir la valeur de type chaîne `DefaultShell` sous `HKLM:\SOFTWARE\OpenSSH`, depuis un PowerShell élevé :

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

Cela ne concerne que le serveur. Les nouvelles sessions en tiennent compte.

## Étape 6 : Configure la connexion par clé

Les clés t'évitent de taper le mot de passe et permettent aux scripts de se connecter. Sur le Mac, crée une clé si tu n'en as pas :

```bash
ssh-keygen -t ed25519
```

L'emplacement de la clé publique dépend du type de compte. Un utilisateur standard utilise `C:\Users\<user>\.ssh\authorized_keys`. Un membre du groupe Administrateurs, non. La documentation de Microsoft indique que le fichier des administrateurs est `C:\ProgramData\ssh\administrators_authorized_keys`, et qu'une clé placée dans le fichier par utilisateur est ignorée pour eux. C'est la raison habituelle pour laquelle la connexion par clé retombe discrètement sur le mot de passe.

Copie la clé depuis le Mac :

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

Ensuite, dans un PowerShell administrateur sous Windows, ajoute-la et corrige les permissions. Ce sont les commandes de la documentation, adaptées à un fichier local :

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

La documentation précise que ce fichier ne doit contenir que des entrées pour `SYSTEM` et `Administrators`, avec `SYSTEM` en contrôle total. Sur un Windows qui n'est pas en anglais, les noms de groupes changent, donc la documentation suggère la forme SID `*S-1-5-32-544` pour Administrators. Je n'ai pas exécuté cette configuration de clés sur ma VM, parce que mon installation n'a pas abouti.

## Étape 7 : Ajoute une entrée dans la config SSH

Une entrée de config raccourcit tout. Sur le Mac, édite `~/.ssh/config` :

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

Maintenant `ssh winvm` marche, et `scp file.txt winvm:C:/Users/<windows-user>/` aussi. Si l'IP de la VM change d'un démarrage à l'autre, mets à jour `HostName` ici.

## Étape 8 : Utilise SSH pour piloter le serveur MCP

C'est pour ça que je voulais SSH : relancer le serveur MCP de Windows et lire ses logs depuis le Mac. Avec PowerShell comme shell par défaut, ces commandes s'exécutent directement. Le nom de la tâche et les chemins des logs sont ceux que la commande `windows-mcp install` a créés sur ma VM.

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

Confirme ensuite depuis le Mac : `curl -v http://<vm-ip>:8000/mcp` doit renvoyer `400 Bad Request: Missing session ID`. La mise en place complète du serveur est dans [le guide du serveur MCP Windows](/blogs/windows-mcp-server-for-mac-utm-vm). Une précaution tirée de la documentation : une session ouverte par authentification à clé n'a pas d'identifiants utilisateur, donc elle ne peut pas s'authentifier vers l'extérieur en ton nom. Pour ces commandes, ce n'est pas un souci. Une tâche peut se comporter autrement qu'une session interactive, alors vérifie le résultat avec `curl`.

## Dépannage

| Ce que tu vois | Cause | Solution |
|---|---|---|
| `Add-WindowsCapability` reste sur une barre de progression | La fonctionnalité à la demande se télécharge via Windows Update, qui cale ou est lent | Attends plusieurs minutes. Essaie l'écran Fonctionnalités facultatives. Vérifie la connexion avec `Test-NetConnection windowsupdate.microsoft.com -Port 443`. Si ça échoue encore, réinitialise les services de mise à jour ou utilise la version portable plus bas. |
| `Cannot find any service with service name 'sshd'` | La capability du serveur n'est pas encore installée | Refais la vérification de l'étape 1. Ne démarre le service que quand elle affiche `Installed`. |
| `Connection refused` depuis le Mac | `sshd` ne tourne pas | `Start-Service sshd` sous Windows. |
| `ssh` se fige puis expire | Règle de pare-feu manquante, ou mauvaise IP | Vérifie la règle `OpenSSH-Server-In-TCP`, et l'IP avec `ipconfig`. |
| Mot de passe demandé alors qu'une clé est configurée (compte administrateur) | La clé est dans le fichier utilisateur, ou les permissions `icacls` sont mauvaises | Utilise `C:\ProgramData\ssh\administrators_authorized_keys` et lance la commande `icacls`. |
| Les commandes affichent `'Get-Content' is not recognized` | Le shell par défaut est toujours `cmd.exe` | Définis `DefaultShell` comme à l'étape 5. |

Les quatre dernières lignes viennent de la documentation de Microsoft et de l'expérience générale, pas d'erreurs que j'ai vues dans ma propre session.

Si la fonctionnalité à la demande ne s'installe jamais, il y a une autre voie : Microsoft maintient une version portable d'OpenSSH, [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases). La page des releases liste `OpenSSH-ARM64.zip` et `OpenSSH-Win64.zip`, ainsi que des installeurs MSI. Je ne l'ai pas installée. Regarde le wiki du projet pour savoir comment enregistrer le service avant de l'utiliser.

## Sécurité

SSH donne un accès complet au shell de la VM, ce qui dépasse ce que donne le serveur MCP. Garde le port 22 sur le réseau partagé d'UTM et ne le redirige pas depuis ta box. Utilise la connexion par clé et, une fois que les clés marchent, pense à désactiver la connexion par mot de passe dans `C:\ProgramData\ssh\sshd_config` (redémarre `sshd` après modification). Utilise un utilisateur Windows jetable, pas ton compte de tous les jours. Fais un snapshot avant de toucher à quoi que ce soit. Pour tout désactiver, lance `Stop-Service sshd`, `Set-Service -Name sshd -StartupType 'Disabled'`, et désactive la règle de pare-feu avec `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'`. N'oublie pas que le serveur MCP de l'autre guide utilise un autre port, le 8000, et que si tu l'as lancé avec `--allow-insecure-remote`, il n'a aucune authentification.

## Teste avec un agent

Si ton agent peut exécuter des commandes shell sur le Mac, tu peux lui confier l'entrée de config SSH. Colle ceci :

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## Questions fréquentes

### Comment activer SSH sur Windows 11 ?

Installe la fonctionnalité facultative OpenSSH Server, puis démarre le service `sshd` et règle-le sur démarrage automatique. Dans PowerShell, c'est `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0` suivi de `Start-Service sshd`.

### Pourquoi la connexion par clé demande-t-elle encore un mot de passe sous Windows ?

Si ton compte est administrateur, Windows lit `C:\ProgramData\ssh\administrators_authorized_keys`, pas le fichier de ton dossier utilisateur. Ce fichier exige aussi des permissions limitées à `Administrators` et `SYSTEM`, réglées avec `icacls`.

### Pourquoi je ne trouve pas le service sshd ?

La capability OpenSSH Server n'est pas installée. Vérifie avec `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'`. Le serveur doit afficher `Installed`.

### Peut-on utiliser scp pour copier des fichiers vers Windows depuis un Mac ?

Oui. `scp file.txt winvm:C:/Users/<user>/` copie un fichier dès que SSH fonctionne. Utilise des barres obliques (/) dans le chemin Windows.

### Faut-il exposer SSH de Windows sur Internet ?

Non. Garde-le sur un réseau de VM host-only ou partagé. Ne redirige jamais le port 22 vers une VM de test jetable.

## Et maintenant

Avec SSH qui marche, tu peux relancer et déboguer le serveur MCP depuis le Mac. La mise en place du serveur est dans [Comment installer un serveur MCP Windows sur un Mac](/blogs/windows-mcp-server-for-mac-utm-vm), et le workflow de test dans [le guide d'automatisation des tests avec UTM](/blogs/utm-mcp-server-windows-test-automation). Pour un invité Linux, regarde [SSH vers une VM Linux](/blogs/ssh-into-linux-vm-from-mac) et [RDP d'un Mac vers Linux](/blogs/rdp-from-mac-to-linux).
