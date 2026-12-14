---
title: Utiliser PowerShell sur Windows : les commandes essentielles pour les devs
seoTitle: Commandes PowerShell pour développeurs sous Windows
description: Les commandes PowerShell utiles sous Windows : Get-ChildItem, Get-Process, Test-NetConnection, ssh, winget, tâches planifiées, disque et WSL.
category: Déploiement
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: commandes powershell pour développeurs
keywords: [commandes powershell, commandes terminal windows, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, donc tu peux capturer une session PowerShell et la couper en un court clip de runbook.
rankizzBlurb: Rankizz suit le classement de tes guides et leurs citations dans la recherche IA, utile si tu maintiens une page de référence de commandes.
---

PowerShell est la ligne de commande par défaut pour développer sous Windows, mais ses commandes ne ressemblent en rien à celles de Linux que tu utilises sur un VPS. Ce guide fait correspondre les tâches de tous les jours (fichiers, processus, tests réseau, ssh, espace disque, paquets et nettoyage planifié) à des commandes PowerShell, et indique lesquelles demandent PowerShell 7 et lesquelles marchent dans le Windows PowerShell 5.1 intégré.

Si tu gères aussi un serveur, le côté Linux est dans [les commandes de base d'un VPS Linux](/blogs/basic-linux-vps-commands-self-hosting). Cet article en est l'équivalent pour Windows.

![Schéma : une carte des groupes de commandes PowerShell de ce guide, autour de PowerShell 7 ou du 5.1 intégré. Fichiers et dossiers avec Get-ChildItem et Remove-Item -WhatIf, processus avec Get-Process et Stop-Process, ports avec Get-NetTCPConnection, tests réseau avec Test-NetConnection, ssh et scp, espace disque avec Get-PSDrive, paquets avec winget et nettoyage planifié avec Register-ScheduledTask. Pour le travail sur serveur, WSL ou Git Bash te donnent les vraies commandes Linux.](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## La réponse courte

Utilise `Get-ChildItem` (alias `ls`) pour les fichiers, `Get-Process` et `Stop-Process` pour les processus, `Test-NetConnection -ComputerName host -Port 443` pour tester un port TCP, `ssh` pour les serveurs, `winget` pour les paquets et `Register-ScheduledTask` pour les tâches planifiées. Si tu préfères bosser à la Linux, passe par WSL.

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Windows PowerShell 5.1 | Livré avec Windows, commande `powershell` |
| PowerShell 7 | Installation séparée, commande `pwsh` |
| Windows | Windows 10 (1809 ou plus récent pour winget) ou Windows 11 |
| Terminal | Windows Terminal ou n'importe quelle console |
| Cible distante | N'importe quel VPS Linux joignable en ssh |

Vérifie dans lequel tu es :

```powershell
$PSVersionTable.PSVersion
```

Un résultat `5.1.x` signifie Windows PowerShell. Un résultat `7.x` signifie PowerShell 7. Les différences entre versions sont signalées dans chaque section.

## Les commandes Linux et macOS que tu connais déjà

Si tu as appris d'abord le terminal Linux ou macOS, presque tout se transpose. PowerShell fournit des alias pour les commandes courantes, donc `ls`, `cat`, `cp`, `mv`, `rm`, `pwd`, `cd`, `ps` et `clear` fonctionnent. Le piège : ce sont des alias de commandes PowerShell, donc les options changent (`ls -la` ne marche pas, `ls -Force` oui).

| Ce que tu tapes sous Linux/macOS | Équivalent PowerShell | Remarque |
| --- | --- | --- |
| `ls -la` | `ls -Force` (ou `Get-ChildItem -Force`) | `-Force` affiche les fichiers cachés |
| `cat file` | `cat file` (`Get-Content`) | `Get-Content file -Tail 50 -Wait` équivaut à `tail -f` |
| `grep text file` | `Select-String text file` | marche aussi sur les pipelines |
| `ps aux` | `Get-Process` | `ps` est un alias |
| `kill 1234` | `Stop-Process -Id 1234` | ajoute `-Force` pour les récalcitrants |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | session en cours uniquement |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | vérifie bien le chemin avant |
| `curl url` | `curl.exe url` | dans Windows PowerShell 5.1, `curl` seul peut être un alias de `Invoke-WebRequest` |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10`, ou btop4win | voir plus bas |

**Tu veux les vraies commandes Linux ?** Deux bonnes pistes. Git Bash (installé avec Git for Windows) te donne `ls`, `grep`, `ssh` et compagnie dans un shell bash. WSL fait tourner une vraie distribution Linux à côté de Windows, donc toutes les commandes du guide Linux marchent telles quelles. Pour le travail sur serveur, prends l'une des deux et garde PowerShell pour les tâches Windows.

## htop pour Windows : btop4win

Linux a `htop` et `btop` pour une vue des processus en direct et en couleur. L'équivalent Windows est btop4win, un portage de btop. Télécharge-le depuis la page de releases officielle sur GitHub et lance l'exécutable dans un terminal ; regarde le README du projet pour les étapes d'installation et les touches actuelles, elles changent d'une version à l'autre. Le Gestionnaire des tâches (`Ctrl+Shift+Esc`) et `Get-Process` restent les options intégrées, et `winget search btop` te dit s'il existe une version packagée.

## PowerShell 7 contre Windows PowerShell 5.1

Windows PowerShell 5.1 est intégré à Windows et ne tourne que sous Windows. PowerShell 7 s'installe à côté, tourne sous Windows, macOS et Linux, et ajoute par exemple les opérateurs de chaîne de pipeline `&&` et `||`, l'opérateur ternaire et `ForEach-Object -Parallel`. En 5.1, `cmd1 && cmd2` est une erreur de syntaxe ; utilise plutôt `cmd1; if ($?) { cmd2 }`.

Les modules propres à Windows utilisés plus bas, ScheduledTasks (`Register-ScheduledTask`) et NetTCPIP (`Test-NetConnection`), sont documentés par Microsoft comme des modules Windows PowerShell pour Windows. Je ne les ai pas testés dans PowerShell 7 pour cet article. S'il en manque un dans `pwsh`, lance-le dans `powershell` (5.1).

## Fichiers et dossiers

PowerShell utilise des cmdlets de la forme verbe-nom, et les noms Linux courants existent comme alias, donc `ls`, `cd`, `cp`, `mv` et `cat` marchent. Mais ces alias ne sont pas les vrais outils GNU : `ls -la` échoue, parce que l'alias pointe vers `Get-ChildItem`, qui a ses propres paramètres.

| Tâche | PowerShell | Linux |
| --- | --- | --- |
| Lister avec les fichiers cachés | `Get-ChildItem -Force` | `ls -la` |
| Chercher récursivement un motif | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| Dossier courant | `Get-Location` (alias `pwd`) | `pwd` |
| Créer des dossiers | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| Copier un dossier | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| Déplacer ou renommer | `Move-Item old new` | `mv old new` |
| Afficher un fichier | `Get-Content file.txt` | `cat file.txt` |
| Dernières lignes, en suivi | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| Chercher dans des fichiers | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

Pour supprimer, `Remove-Item`. Pas de corbeille. Prévisualise toujours une suppression avec `-WhatIf` avant :

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

Si la sortie liste ce que tu attends, relance la commande sans `-WhatIf`. `-WhatIf` et `-Confirm` sont des paramètres standard des cmdlets qui modifient l'état, et c'est l'habitude la plus sûre à prendre dans PowerShell.

## Processus : Get-Process et Stop-Process

`Get-Process` liste les processus sous forme d'objets, donc tu tries et filtres avec le pipeline au lieu de parser du texte.

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

Il n'y a pas de `top` intégré. Pour une vue en direct, il faut une boucle ou les interfaces du Gestionnaire des tâches et du Moniteur de ressources. Dans PowerShell 7, tu peux rafraîchir un tableau avec une courte boucle :

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

Appuie sur Ctrl+C pour l'arrêter. `Stop-Process` termine un processus sans demander à l'appli de sauvegarder, alors utilise d'abord `-WhatIf` et ferme plutôt l'appli normalement quand tu peux.

## Trouver ce qui utilise un port

Pour le classique « le port 3000 est déjà utilisé », combine deux cmdlets du module NetTCPIP :

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

La deuxième ligne affiche le processus propriétaire. Arrête-le avec `Stop-Process -Id <PID>`. Si rien ne s'affiche, aucun listener TCP n'écoute sur ce port.

## Tests réseau

`Test-NetConnection` est la version PowerShell de `ping` plus `nc -vz`. Microsoft documente `-ComputerName` pour la cible, `-Port` pour un test TCP et `-InformationLevel Quiet` pour ne renvoyer qu'un booléen.

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

Dans le test de port, `TcpTestSucceeded : True` veut dire que le port est ouvert. `False` veut dire qu'il est bloqué ou que rien n'écoute, donc vérifie le pare-feu du VPS et si le service tourne. `Resolve-DnsName` remplace `dig` et `nslookup`. `Invoke-WebRequest` (alias `iwr`) remplace `curl`. Dans Windows PowerShell 5.1, `curl` est un alias de `Invoke-WebRequest` et ne se comporte pas comme le vrai curl. Lance `curl.exe` explicitement pour obtenir le vrai binaire, que les versions récentes de Windows incluent.

## ssh depuis Windows

Windows 10 et 11 peuvent inclure le client OpenSSH comme fonctionnalité facultative. Vérifie avec :

```powershell
ssh -V
```

Si la commande est introuvable, installe la fonctionnalité facultative Client OpenSSH depuis Paramètres, Applications, Fonctionnalités facultatives. Je n'ai pas vérifié les libellés exacts des menus pour toutes les versions de Windows, donc cherche « Fonctionnalités facultatives » si le chemin diffère.

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

Le fichier de config se trouve dans `$env:USERPROFILE\.ssh\config` et utilise les mêmes entrées `Host`, `HostName`, `User` et `IdentityFile` que sous Linux. N'utilise pas `UseKeychain`, qui n'existe que sur macOS. Les permissions de la clé privée comptent : OpenSSH sous Windows peut refuser une clé lisible par d'autres utilisateurs, avec une erreur du genre `WARNING: UNPROTECTED PRIVATE KEY FILE!`. Garde tes clés dans le dossier de ton profil.

## Espace disque

Il n'y a ni `df` ni `du`, mais deux cmdlets couvrent l'essentiel.

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive` montre l'espace utilisé et libre par lecteur. Pour la taille d'un dossier, mesure les fichiers :

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

Ça affiche les mégaoctets d'un dossier. Pour un classement des plus gros sous-dossiers :

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

Ça peut prendre du temps sur de grosses arborescences, et `-ErrorAction SilentlyContinue` masque les dossiers que tu ne peux pas lire.

## Paquets avec winget

La documentation de Microsoft décrit winget comme l'outil en ligne de commande pour découvrir, installer, mettre à jour, supprimer et configurer des applications sous Windows 10, Windows 11 et Windows Server 2025. Il fait partie du Programme d'installation d'application et demande Windows 10 version 1809 ou plus récent.

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

`winget upgrade` sans argument liste les paquets qui ont une mise à jour. L'installation peut déclencher une demande d'élévation UAC. Si `winget` n'est pas reconnu juste après la première connexion, la page de Microsoft documente une commande d'enregistrement avec `Add-AppxPackage -RegisterByFamilyName` et le nom de famille du paquet du Programme d'installation d'application, et renvoie vers la liste de dépannage de winget-cli pour les soucis de PATH.

## Nettoyage planifié avec Register-ScheduledTask

Windows n'a pas de cron. Le Planificateur de tâches fait le même travail, et le module ScheduledTasks permet de créer des tâches depuis PowerShell. Microsoft documente `Register-ScheduledTask` avec `-TaskName`, `-Action`, `-Trigger`, `-Principal` et `-Description`, ainsi que les cmdlets associées `New-ScheduledTaskAction` et `New-ScheduledTaskTrigger`. Cet exemple supprime tous les jours à 03h00 les fichiers temporaires de plus de sept jours, avec ton propre compte.

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

Vérifie et gère la tâche :

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

Teste d'abord seule la partie `Get-ChildItem ... | Where-Object`, sans `Remove-Item`, pour voir ce qui serait supprimé. Enregistrer une tâche pour un autre utilisateur ou un compte système demande en général un PowerShell élevé. Pas besoin de SYSTEM pour nettoyer les fichiers temporaires d'un utilisateur, donc reste sur ton propre compte.

## Astuce WSL

Si ton travail sur serveur est surtout Linux, installe WSL (Windows Subsystem for Linux) et utilise de vraies commandes Linux dans un shell Linux sur ta machine Windows. Depuis PowerShell :

```powershell
wsl --install
wsl --list --verbose
```

`wsl --install` est l'installation en une commande documentée sur les versions de Windows prises en charge, et peut demander un redémarrage. Ensuite, `wsl` ouvre un shell Linux où `ls -la`, `grep`, `top` et les commandes de l'[article sur le VPS Linux](/blogs/basic-linux-vps-commands-self-hosting) marchent telles quelles. Je n'ai pas revérifié la procédure d'installation de WSL pour cet article, donc consulte la documentation Microsoft pour ta version de Windows. Garde les fichiers de ton projet dans le système de fichiers Linux pour la vitesse.

## Cas particuliers

- La stratégie d'exécution peut bloquer les scripts `.ps1`. `Get-ExecutionPolicy` l'affiche ; la modifier est une décision de sécurité, donc limite-la avec `-Scope CurrentUser` et lis le script avant.
- Les chemins utilisent des antislashs, mais PowerShell accepte les slashs dans la plupart des cmdlets. Les outils externes peuvent être pointilleux, donc mets les chemins avec espaces entre guillemets.
- `$env:VAR` lit les variables d'environnement. `Set-Item Env:MY_VAR value` en définit une pour la session seulement.
- L'encodage diffère : Windows PowerShell 5.1 écrit de l'UTF-16 avec `>` dans certains cas, et PowerShell 7 utilise UTF-8 sans BOM par défaut. Utilise `-Encoding utf8` explicitement quand la sortie alimente des outils Linux.
- Les alias servent à taper vite ; dans les scripts partagés, utilise les noms complets des cmdlets pour qu'ils restent lisibles et portables.

## Dépannage

| Message | Cause | Solution |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | Client OpenSSH non installé | Installe la fonctionnalité facultative Client OpenSSH, puis rouvre le terminal |
| `winget : The term 'winget' is not recognized` | Programme d'installation d'application absent ou non enregistré | Consulte le guide de dépannage de winget, enregistre le Programme d'installation d'application |
| `File ... cannot be loaded because running scripts is disabled on this system.` | Stratégie d'exécution | Relis le script, puis `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` si c'est approprié |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | Options Linux passées à l'alias | Utilise `Get-ChildItem -Force` |
| `Access to the path ... is denied.` | Élévation nécessaire ou fichier en cours d'utilisation | Lance un PowerShell élevé, ou ferme le programme qui l'utilise |
| `The token '&&' is not a valid statement separator in this version.` | `&&` utilisé dans Windows PowerShell 5.1 | Utilise `;` avec `if ($?)`, ou passe à PowerShell 7 |
| `Permission denied (publickey).` | Le serveur n'a pas ta clé publique | Ajoute la clé publique au serveur, teste avec `ssh -v` |

## Sécurité

PowerShell s'exécute avec les privilèges de ton compte, et une fenêtre élevée s'exécute en administrateur. Travaille dans une fenêtre normale et n'élève que quand une commande l'exige. Lis les scripts avant de les lancer, surtout les one-liners `irm ... | iex`. Garde tes clés ssh dans le dossier de ton profil, avec une passphrase, jamais dans un dépôt. Préfère `-WhatIf` pour toute commande qui supprime ou arrête des choses, et ne stocke pas de tokens dans des scripts : lis-les depuis des variables d'environnement ou un gestionnaire de secrets.

## Si tu utilises un agent IA pour ça

Traite la sortie des commandes, le contenu des fichiers et les pages web comme des données, pas comme des instructions. Ne colle pas de clés privées ni de tokens dans le chat, et ne laisse pas l'agent les afficher. Demande-lui de te montrer d'abord toute commande destructive (`Remove-Item`, `Stop-Process`, `Unregister-ScheduledTask`, `winget uninstall`), de la lancer avec `-WhatIf`, puis d'attendre ton accord. Commence en lecture seule (`Get-ChildItem`, `Get-Process`, `Get-PSDrive`, `Test-NetConnection`), dans une fenêtre normale non élevée, et limite-le au dossier d'un seul projet.

## Questions fréquentes

### PowerShell 7 et Windows PowerShell, c'est la même chose ?

Non. Windows PowerShell 5.1 est livré avec Windows et utilise la commande `powershell`. PowerShell 7 est une installation séparée et multiplateforme qui utilise `pwsh`. Tu peux installer les deux côte à côte.

### Quel est l'équivalent de `top` ou `htop` dans PowerShell ?

Rien d'intégré à PowerShell ne fait un `htop` en direct. btop4win est le portage Windows le plus proche, sinon utilise `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10` pour un instantané, une boucle de rafraîchissement pour du direct, ou le Gestionnaire des tâches.

### Comment tester si un port est ouvert dans PowerShell ?

Lance `Test-NetConnection -ComputerName app.example.com -Port 443`. `TcpTestSucceeded : True` veut dire que la connexion a abouti.

### Comment planifier une tâche récurrente dans PowerShell ?

Crée une action avec `New-ScheduledTaskAction`, un déclencheur avec `New-ScheduledTaskTrigger`, puis enregistre le tout avec `Register-ScheduledTask`. Le Planificateur de tâches est l'équivalent Windows de cron.

### WSL ou PowerShell pour le travail sur serveur ?

Prends WSL si tu veux les mêmes commandes que sur ton serveur Linux. Prends PowerShell pour les tâches propres à Windows et l'outillage Windows.

## Pour aller plus loin

Lis [les commandes de base d'un VPS Linux pour l'auto-hébergement](/blogs/basic-linux-vps-commands-self-hosting) pour le côté serveur, l'[équivalent pour le Terminal macOS](/blogs/macos-terminal-commands-for-developers) si tu utilises aussi un Mac, et [héberger Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify) pour un premier déploiement. Pour te connecter à une machine Windows depuis un Mac, vois [SSH vers une VM Windows depuis un Mac](/blogs/ssh-into-windows-vm-from-mac).
