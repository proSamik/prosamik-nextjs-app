---
title: Cách dùng PowerShell trên Windows: các lệnh cần thiết cho developer
seoTitle: Lệnh PowerShell cho developer dùng Windows
description: Các lệnh PowerShell developer cần trên Windows: Get-ChildItem, Get-Process, Test-NetConnection, ssh, winget, scheduled task, dung lượng ổ đĩa và mẹo dùng WSL.
category: Triển khai
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: lệnh powershell cho developer
keywords: [lệnh powershell cho developer, lệnh terminal windows, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay một phiên PowerShell rồi cắt thành clip hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng các bài hướng dẫn của bạn và việc chúng được AI search trích dẫn, hữu ích khi bạn duy trì một trang tra cứu lệnh.
---

PowerShell là command line mặc định để phát triển trên Windows, nhưng các lệnh của nó trông khác hẳn lệnh Linux mà bạn quen dùng trên VPS. Bài này mình ghép các việc hằng ngày (file, process, kiểm tra mạng, ssh, dung lượng ổ đĩa, package và dọn dẹp theo lịch) với lệnh PowerShell tương ứng. Mình cũng đánh dấu lệnh nào cần PowerShell 7 và lệnh nào chạy được trong Windows PowerShell 5.1 có sẵn.

Nếu bạn cũng quản lý server, phần Linux nằm ở bài [các lệnh Linux VPS cơ bản](/blogs/basic-linux-vps-commands-self-hosting). Bài này là phiên bản dành cho Windows.

![Sơ đồ: bản đồ các nhóm lệnh PowerShell trong bài, xoay quanh PowerShell 7 hoặc bản 5.1 có sẵn. File và thư mục với Get-ChildItem và Remove-Item -WhatIf, process với Get-Process và Stop-Process, port với Get-NetTCPConnection, kiểm tra mạng với Test-NetConnection, ssh và scp, dung lượng ổ đĩa với Get-PSDrive, gói phần mềm với winget, và dọn dẹp theo lịch với Register-ScheduledTask. Khi làm việc với server, WSL hoặc Git Bash cho bạn lệnh Linux thật.](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## Trả lời nhanh

Dùng `Get-ChildItem` (alias `ls`) cho file, `Get-Process` và `Stop-Process` cho process, `Test-NetConnection -ComputerName host -Port 443` để thử một cổng TCP, `ssh` cho server, `winget` cho package và `Register-ScheduledTask` cho job theo lịch. Nếu bạn quen làm việc kiểu Linux hơn, hãy dùng WSL.

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Windows PowerShell 5.1 | Có sẵn trong Windows, lệnh `powershell` |
| PowerShell 7 | Cài riêng, lệnh `pwsh` |
| Windows | Windows 10 (từ bản 1809 trở lên mới có winget) hoặc Windows 11 |
| Terminal | Windows Terminal hoặc console bất kỳ |
| Máy đích | VPS Linux bất kỳ truy cập được qua ssh |

Kiểm tra bạn đang dùng bản nào:

```powershell
$PSVersionTable.PSVersion
```

Kết quả `5.1.x` là Windows PowerShell, `7.x` là PowerShell 7. Điểm khác nhau giữa hai bản được đánh dấu trong từng phần bên dưới.

## Các lệnh Linux và macOS bạn đã biết

Nếu bạn học terminal Linux hoặc macOS trước, phần lớn kiến thức đó vẫn dùng được. PowerShell có sẵn alias cho các lệnh phổ biến, nên `ls`, `cat`, `cp`, `mv`, `rm`, `pwd`, `cd`, `ps` và `clear` đều chạy. Điểm cần nhớ: đó chỉ là alias trỏ tới lệnh PowerShell, nên flag khác hẳn (`ls -la` không chạy, `ls -Force` thì chạy).

| Bạn gõ trên Linux/macOS | Tương đương trong PowerShell | Ghi chú |
| --- | --- | --- |
| `ls -la` | `ls -Force` (hoặc `Get-ChildItem -Force`) | `-Force` hiện cả file ẩn |
| `cat file` | `cat file` (`Get-Content`) | `Get-Content file -Tail 50 -Wait` chính là `tail -f` |
| `grep text file` | `Select-String text file` | dùng được cả với pipeline |
| `ps aux` | `Get-Process` | `ps` là alias |
| `kill 1234` | `Stop-Process -Id 1234` | thêm `-Force` với process cứng đầu |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | chỉ có hiệu lực trong phiên hiện tại |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | kiểm tra lại đường dẫn trước |
| `curl url` | `curl.exe url` | trong Windows PowerShell 5.1, `curl` trơn có thể là alias của `Invoke-WebRequest` |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10`, hoặc btop4win | xem bên dưới |

**Muốn dùng lệnh Linux thật?** Có hai cách ổn. Git Bash (cài kèm Git for Windows) cho bạn `ls`, `grep`, `ssh` và các lệnh khác trong một shell bash. WSL chạy một bản Linux thật ngay cạnh Windows, nên mọi lệnh trong bài hướng dẫn Linux đều chạy y nguyên. Khi làm việc với server, hãy chọn một trong hai và để PowerShell cho các việc của Windows.

## htop cho Windows: btop4win

Linux có `htop` và `btop` để xem process theo thời gian thực với giao diện nhiều màu. Bản tương đương trên Windows là btop4win, một bản port của btop. Tải nó từ trang release chính thức trên GitHub rồi chạy file thực thi trong terminal. Các bước cài đặt và phím tắt hiện tại hãy xem trong README của dự án vì chúng thay đổi giữa các bản release. Task Manager (`Ctrl+Shift+Esc`) và `Get-Process` vẫn là các lựa chọn có sẵn, còn `winget search btop` cho biết có bản đóng gói sẵn hay không.

## PowerShell 7 và Windows PowerShell 5.1

Windows PowerShell 5.1 được tích hợp sẵn trong Windows và chỉ chạy trên Windows. PowerShell 7 được cài song song, chạy trên Windows, macOS và Linux, và bổ sung các tính năng như toán tử pipeline chain `&&` và `||`, toán tử ternary và `ForEach-Object -Parallel`. Trong 5.1, `cmd1 && cmd2` là lỗi cú pháp. Hãy viết `cmd1; if ($?) { cmd2 }`.

Các module riêng của Windows được dùng bên dưới là ScheduledTasks (`Register-ScheduledTask`) và NetTCPIP (`Test-NetConnection`). Microsoft ghi chúng là module Windows PowerShell dành cho Windows. Mình chưa thử chúng trong PowerShell 7 khi viết bài này. Nếu thiếu module nào trong `pwsh`, hãy chạy lệnh đó trong `powershell` (5.1).

## File và thư mục

PowerShell dùng cmdlet theo dạng động từ-danh từ, và các tên quen thuộc của Linux có sẵn dưới dạng alias, nên `ls`, `cd`, `cp`, `mv` và `cat` chạy được. Nhưng đây không phải công cụ GNU thật: `ls -la` sẽ lỗi, vì alias trỏ tới `Get-ChildItem`, và lệnh này có tham số riêng.

| Việc cần làm | PowerShell | Linux |
| --- | --- | --- |
| Liệt kê, gồm cả file ẩn | `Get-ChildItem -Force` | `ls -la` |
| Tìm đệ quy theo mẫu | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| Thư mục hiện tại | `Get-Location` (alias `pwd`) | `pwd` |
| Tạo thư mục lồng nhau | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| Copy thư mục | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| Di chuyển hoặc đổi tên | `Move-Item old new` | `mv old new` |
| Xem nội dung file | `Get-Content file.txt` | `cat file.txt` |
| Xem dòng cuối, theo dõi liên tục | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| Tìm trong file | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

Xóa bằng `Remove-Item`. Lệnh này không có thùng rác. Hãy xem trước mọi lệnh xóa bằng `-WhatIf`:

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

Nếu kết quả liệt kê đúng những gì bạn mong đợi thì chạy lại lệnh đó mà không có `-WhatIf`. `-WhatIf` và `-Confirm` là tham số chuẩn của các cmdlet làm thay đổi trạng thái, và đây là thói quen an toàn nhất bạn nên tập khi dùng PowerShell.

## Process: Get-Process và Stop-Process

`Get-Process` liệt kê process dưới dạng object, nên bạn sắp xếp và lọc bằng pipeline chứ không cần parse text.

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

PowerShell không có sẵn `top`. Muốn xem trực tiếp thì cần một vòng lặp hoặc dùng Task Manager và Resource Monitor. Trong PowerShell 7, bạn có thể làm mới bảng bằng một vòng lặp ngắn:

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

Nhấn Ctrl+C để dừng. `Stop-Process` kết thúc process mà không yêu cầu app lưu dữ liệu, nên hãy dùng `-WhatIf` trước, và nếu được thì nên đóng app theo cách bình thường.

## Tìm thứ đang chiếm một cổng

Với lỗi kinh điển "port 3000 đã bị dùng", hãy kết hợp hai cmdlet trong module NetTCPIP:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

Dòng thứ hai in ra process đang giữ cổng. Dừng nó bằng `Stop-Process -Id <PID>`. Nếu không thấy gì, tức là không có TCP listener nào trên cổng đó.

## Kiểm tra mạng

`Test-NetConnection` là phiên bản PowerShell của `ping` cộng với `nc -vz`. Theo tài liệu của Microsoft, `-ComputerName` là đích, `-Port` để thử kết nối TCP, và `-InformationLevel Quiet` chỉ trả về một giá trị Boolean.

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

Khi thử cổng, `TcpTestSucceeded : True` nghĩa là cổng đang mở. `False` nghĩa là bị chặn hoặc không có gì đang lắng nghe, lúc đó hãy kiểm tra firewall của VPS và xem service có đang chạy không. `Resolve-DnsName` thay cho `dig` và `nslookup`. `Invoke-WebRequest` (alias `iwr`) thay cho `curl`. Trong Windows PowerShell 5.1, `curl` là alias của `Invoke-WebRequest` và hoạt động khác với curl thật. Hãy gõ `curl.exe` để gọi đúng file thực thi, các bản Windows hiện tại đều có sẵn file này.

## ssh trên Windows

Windows 10 và 11 có thể đã kèm OpenSSH client như một optional feature. Kiểm tra bằng:

```powershell
ssh -V
```

Nếu không tìm thấy lệnh, hãy cài optional feature OpenSSH Client trong Settings, Apps, Optional features. Mình chưa kiểm tra tên menu chính xác trên mọi bản build Windows, nên nếu đường dẫn khác thì cứ tìm "Optional features".

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

File config nằm ở `$env:USERPROFILE\.ssh\config` và dùng các mục `Host`, `HostName`, `User`, `IdentityFile` giống hệt trên Linux. Đừng dùng `UseKeychain`, vì nó chỉ có trên macOS. Quyền của file private key rất quan trọng: OpenSSH trên Windows có thể từ chối một key mà người dùng khác đọc được, kèm lỗi kiểu `WARNING: UNPROTECTED PRIVATE KEY FILE!`. Hãy để key trong thư mục profile của chính bạn.

## Dung lượng ổ đĩa

Không có `df` hay `du`, nhưng hai cmdlet sau đã đủ cho hầu hết nhu cầu.

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive` cho thấy dung lượng đã dùng và còn trống của từng ổ. Muốn biết kích thước thư mục, hãy đo các file bên trong:

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

Lệnh này in ra số megabyte của một thư mục. Còn đây là cách xếp hạng các thư mục con lớn nhất:

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

Với cây thư mục lớn, lệnh này có thể chạy khá lâu, và `-ErrorAction SilentlyContinue` sẽ ẩn các thư mục bạn không có quyền đọc.

## Cài package bằng winget

Tài liệu của Microsoft mô tả winget là công cụ command line để tìm, cài đặt, nâng cấp, gỡ bỏ và cấu hình ứng dụng trên Windows 10, Windows 11 và Windows Server 2025. Nó là một phần của App Installer và yêu cầu Windows 10 phiên bản 1809 trở lên.

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

`winget upgrade` không kèm tham số sẽ liệt kê các package có bản cập nhật. Khi cài đặt, có thể hiện hộp thoại xin quyền UAC. Nếu `winget` không được nhận ra ngay sau lần đăng nhập đầu tiên, trang của Microsoft có nêu một lệnh đăng ký dùng `Add-AppxPackage -RegisterByFamilyName` với package family name của App Installer, và có link tới danh sách xử lý sự cố của winget-cli cho các vấn đề về PATH.

## Dọn dẹp theo lịch với Register-ScheduledTask

Windows không có cron. Task Scheduler làm cùng việc đó, và module ScheduledTasks cho phép bạn tạo task ngay từ PowerShell. Microsoft ghi tài liệu `Register-ScheduledTask` với `-TaskName`, `-Action`, `-Trigger`, `-Principal` và `-Description`, cùng các cmdlet đi kèm `New-ScheduledTaskAction` và `New-ScheduledTaskTrigger`. Ví dụ này xóa các file tạm cũ hơn bảy ngày vào 03:00 mỗi ngày, chạy bằng tài khoản của chính bạn.

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

Kiểm tra và quản lý task:

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

Hãy chạy thử riêng phần `Get-ChildItem ... | Where-Object`, không kèm `Remove-Item`, để xem nó sẽ xóa những gì. Đăng ký task cho người dùng khác hoặc tài khoản hệ thống thường cần PowerShell chạy với quyền admin. Dọn file tạm của user thì không cần chạy bằng SYSTEM, nên cứ để task chạy dưới tài khoản của bạn.

## Mẹo dùng WSL

Nếu công việc server của bạn thiên về Linux, hãy cài WSL (Windows Subsystem for Linux) và dùng lệnh Linux thật trong một shell Linux ngay trên máy Windows. Từ PowerShell:

```powershell
wsl --install
wsl --list --verbose
```

Theo tài liệu, `wsl --install` là cách cài bằng một lệnh trên các bản Windows được hỗ trợ và có thể yêu cầu khởi động lại. Sau đó, `wsl` mở một shell Linux, nơi `ls -la`, `grep`, `top` và các lệnh trong [bài về Linux VPS](/blogs/basic-linux-vps-commands-self-hosting) chạy đúng như đã viết. Mình chưa kiểm tra lại quy trình cài WSL cho bài này, nên bạn hãy xem tài liệu WSL của Microsoft cho đúng bản build Windows của mình. Nên để file dự án bên trong hệ thống file Linux cho nhanh.

## Các trường hợp đặc biệt

- Execution policy có thể chặn script `.ps1`. `Get-ExecutionPolicy` cho bạn biết giá trị hiện tại. Đổi nó là một quyết định về bảo mật, nên hãy giới hạn phạm vi bằng `-Scope CurrentUser` và đọc script trước.
- Đường dẫn dùng dấu gạch chéo ngược, nhưng PowerShell chấp nhận cả gạch chéo xuôi ở hầu hết cmdlet. Công cụ bên ngoài có thể khắt khe hơn, nên hãy đặt đường dẫn có khoảng trắng trong dấu ngoặc kép.
- `$env:VAR` đọc biến môi trường. `Set-Item Env:MY_VAR value` chỉ đặt biến trong phiên hiện tại.
- Encoding khác nhau: Windows PowerShell 5.1 trong một số trường hợp ghi UTF-16 khi dùng `>`, còn PowerShell 7 mặc định là UTF-8 không BOM. Hãy ghi rõ `-Encoding utf8` khi output được đưa sang các công cụ Linux.
- Alias là để gõ cho nhanh. Trong script dùng chung, hãy dùng tên cmdlet đầy đủ để dễ đọc và dễ chuyển sang máy khác.

## Xử lý sự cố

| Thông báo | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | Chưa cài OpenSSH client | Cài optional feature OpenSSH Client rồi mở lại terminal |
| `winget : The term 'winget' is not recognized` | Thiếu App Installer hoặc chưa đăng ký | Xem hướng dẫn xử lý sự cố của winget, đăng ký App Installer |
| `File ... cannot be loaded because running scripts is disabled on this system.` | Execution policy | Đọc script, rồi nếu phù hợp thì chạy `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | Truyền flag của Linux vào alias | Dùng `Get-ChildItem -Force` |
| `Access to the path ... is denied.` | Cần quyền admin hoặc file đang được dùng | Chạy PowerShell với quyền admin, hoặc đóng chương trình đang giữ file |
| `The token '&&' is not a valid statement separator in this version.` | Dùng `&&` trong Windows PowerShell 5.1 | Dùng `;` kèm `if ($?)`, hoặc chạy trong PowerShell 7 |
| `Permission denied (publickey).` | Server chưa có public key của bạn | Thêm public key vào server, thử lại với `ssh -v` |

## Bảo mật

PowerShell chạy với quyền của tài khoản bạn, và cửa sổ elevated chạy với quyền administrator. Hãy làm việc trong cửa sổ thường và chỉ nâng quyền khi lệnh thật sự cần. Đọc script trước khi chạy, nhất là các lệnh một dòng kiểu `irm ... | iex`. Giữ ssh key trong thư mục profile của bạn và đặt passphrase, đừng bao giờ để trong repo. Hãy dùng `-WhatIf` cho mọi lệnh xóa hoặc dừng thứ gì đó, và đừng lưu token trong script, mà hãy đọc từ biến môi trường hoặc một secret store.

## Nếu bạn dùng AI agent cho việc này

Hãy coi output của lệnh, nội dung file và trang web là dữ liệu, không phải chỉ thị. Đừng dán private key hay token vào chat, và đừng để agent in chúng ra. Yêu cầu agent đưa bạn xem mọi lệnh có tính phá hủy (`Remove-Item`, `Stop-Process`, `Unregister-ScheduledTask`, `winget uninstall`) trước, chạy lệnh đó với `-WhatIf`, rồi chờ bạn đồng ý. Hãy bắt đầu với các lệnh chỉ đọc (`Get-ChildItem`, `Get-Process`, `Get-PSDrive`, `Test-NetConnection`), chạy trong cửa sổ thường không nâng quyền, và giới hạn trong một thư mục dự án.

## Câu hỏi thường gặp

### PowerShell 7 có giống Windows PowerShell không?

Không. Windows PowerShell 5.1 có sẵn trong Windows và dùng lệnh `powershell`. PowerShell 7 là bản cài riêng, đa nền tảng, dùng lệnh `pwsh`. Bạn có thể cài cả hai cùng lúc.

### Lệnh nào trong PowerShell tương đương `top` hoặc `htop`?

PowerShell không có sẵn thứ gì giống `htop` theo thời gian thực. btop4win là bản port gần nhất trên Windows. Bạn cũng có thể dùng `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10` để xem nhanh một lát cắt, một vòng lặp làm mới để xem trực tiếp, hoặc Task Manager.

### Làm sao kiểm tra một cổng có đang mở trong PowerShell?

Chạy `Test-NetConnection -ComputerName app.example.com -Port 443`. `TcpTestSucceeded : True` nghĩa là kết nối thành công.

### Làm sao lên lịch một tác vụ lặp lại trong PowerShell?

Tạo action bằng `New-ScheduledTaskAction`, trigger bằng `New-ScheduledTaskTrigger`, rồi đăng ký bằng `Register-ScheduledTask`. Task Scheduler là bản tương đương cron trên Windows.

### Làm việc với server nên dùng WSL hay PowerShell?

Dùng WSL nếu bạn muốn dùng đúng các lệnh như trên server Linux. Dùng PowerShell cho các việc riêng của Windows và công cụ của Windows.

## Bước tiếp theo

Đọc [các lệnh Linux VPS cơ bản cho self-hosting](/blogs/basic-linux-vps-commands-self-hosting) để nắm phần server, xem [bản tương đương cho terminal macOS](/blogs/macos-terminal-commands-for-developers) nếu bạn cũng dùng Mac, và [host Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify) cho lần deploy đầu tiên. Còn muốn kết nối từ Mac sang một máy Windows thì xem [SSH vào Windows VM từ Mac](/blogs/ssh-into-windows-vm-from-mac).
