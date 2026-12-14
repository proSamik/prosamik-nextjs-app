---
title: Cách SSH vào máy ảo Windows từ Mac (OpenSSH Server trên Windows 11)
seoTitle: SSH vào máy ảo Windows từ Mac: OpenSSH Server
description: Cài OpenSSH Server trên Windows 11, xử lý lỗi cài đặt bị treo và lỗi key của tài khoản admin, rồi SSH từ Mac để khởi động lại MCP server và đọc log.
category: Truy cập từ xa
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: ssh vào windows từ mac
keywords: [ssh vào windows từ mac, openssh server windows 11, administrators_authorized_keys, ssh máy ảo windows, scp windows mac, sshd service not found]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip là trình edit video bằng AI có thể kết nối MCP server, tiện khi bạn muốn biến một buổi debug từ xa đã quay thành video hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn bạn đăng có lên thứ hạng và được AI search trích dẫn hay không, qua web app, REST API và MCP server.
---

Bài này đưa bạn từ Terminal trên Mac vào máy ảo Windows 11 qua SSH, đăng nhập bằng key, để bạn khởi động lại Windows MCP server và đọc log mà không cần mở cửa sổ máy ảo. Bạn cần một máy ảo Windows 11 mà Mac truy cập được (máy của mình là máy ảo UTM trong Shared Network mặc định, địa chỉ `192.168.x.x`) và một PowerShell chạy bằng quyền Administrator bên trong. Mình nói thẳng luôn chỗ mình bị kẹt: trên máy ảo của mình, bước cài OpenSSH Server bị treo, và ghi chú của mình không cho thấy nó từng cài xong. Vì vậy phần cài đặt chỉ nêu các bước theo tài liệu, sau đó là phần xử lý sự cố cho đúng lỗi treo này. Các lệnh lấy từ tài liệu OpenSSH của Microsoft.

![Sơ đồ: trên Mac, key ed25519 và mục winvm trong ~/.ssh/config cho phép ssh winvm kết nối qua cổng 22. Trong VM Windows 11, rule firewall OpenSSH-Server-In-TCP cho kết nối đi tới service sshd, rồi sshd mở PowerShell làm shell mặc định để khởi động lại task windows-mcp-server và đọc server.log. Public key nằm trong administrators_authorized_keys nếu là tài khoản admin, còn không thì trong authorized_keys của user.](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## Trả lời nhanh

1. Trong PowerShell chạy bằng quyền Administrator trên Windows: `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`
2. `Start-Service sshd`, rồi `Set-Service -Name sshd -StartupType 'Automatic'`
3. Kiểm tra rule tường lửa `OpenSSH-Server-In-TCP` đã có chưa (bước cài đặt thường tự tạo rule này).
4. Trên Mac: `ssh <windows-user>@<vm-ip>`, chấp nhận host key rồi nhập mật khẩu.
5. Chuyển sang đăng nhập bằng key. Với tài khoản administrator, hãy đặt public key vào `C:\ProgramData\ssh\administrators_authorized_keys` và siết quyền của file bằng `icacls`.
6. Thêm một mục vào `~/.ssh/config` để bạn chỉ cần gõ `ssh winvm`.

## Môi trường

| Mục | Giá trị |
|---|---|
| Máy chủ | MacBook, macOS, OpenSSH client có sẵn |
| Máy khách ảo | Windows 11 ARM64 trong UTM, Shared Network (địa chỉ `192.168.x.x`) |
| OpenSSH trên Windows | Feature on Demand `OpenSSH.Server~~~~0.0.1.0` |
| MCP server | windows-mcp, scheduled task `windows-mcp-server` |

## Bước 1: Kiểm tra những gì đã cài

Trước hết hãy xem OpenSSH Server đã có chưa. Trong PowerShell chạy bằng quyền admin:

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

Máy ảo của mình hiện thế này: client đã cài, server thì chưa có.

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## Bước 2: Cài OpenSSH Server

Server được cài dưới dạng một Windows capability. Tài liệu của Microsoft đưa ra lệnh này:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

Kết quả mong đợi theo tài liệu:

```text
Path          :
Online        : True
RestartNeeded : False
```

Trên máy ảo của mình, lệnh này đứng yên ở thanh tiến trình rất lâu. Capability này được tải qua Windows Update nên có thể bị kẹt. Cách làm bằng giao diện là **Settings, rồi System, rồi Optional features, rồi View features, rồi OpenSSH Server, rồi Add** (tài liệu của Microsoft dùng từ khóa tìm kiếm "Optional Features" trên Windows 11). Nếu máy bạn cũng bị kẹt, hãy xuống phần Xử lý sự cố. Đừng làm tiếp khi bước kiểm tra ở bước 1 chưa hiện `Installed`.

## Bước 3: Khởi động sshd và mở tường lửa

Khởi động service trước khi cài xong capability sẽ báo lỗi. Mình chạy `Start-Service sshd` quá sớm và gặp lỗi dưới đây, nó chỉ có nghĩa là bước cài đặt chưa xong:

```text
Cannot find any service with service name 'sshd'
```

Khi đã cài xong, chạy các lệnh trong tài liệu của Microsoft:

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

Theo tài liệu, việc cài server sẽ tự tạo rule cho cổng 22. Khối `if` chỉ để phòng trường hợp rule bị thiếu.

## Bước 4: Kết nối từ Mac bằng mật khẩu

Hãy thử bằng mật khẩu trước để biết service chạy ổn. Dùng tên tài khoản Windows của bạn và IP của máy ảo (lệnh `ipconfig` trong Windows sẽ cho bạn thấy):

```bash
ssh <windows-user>@<vm-ip>
```

Bạn sẽ được hỏi có tin host key không, rồi nhập mật khẩu. Theo tài liệu, shell mặc định là Command Prompt của Windows, nên bạn sẽ thấy kiểu như `<user>@<pc-name> C:\Users\<user>>`. Nếu bạn dùng tài khoản Microsoft, tên người dùng có thể khác với email, nên hãy kiểm tra bằng `whoami` trong Windows.

## Bước 5: Đặt PowerShell làm shell mặc định

Hãy đặt PowerShell làm shell SSH mặc định nếu bạn muốn các lệnh như `Get-Content` chạy thẳng được. Theo tài liệu, bạn tạo giá trị chuỗi `DefaultShell` trong `HKLM:\SOFTWARE\OpenSSH`, từ PowerShell chạy bằng quyền admin:

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

Thiết lập này chỉ áp dụng cho server. Các phiên mới sẽ nhận cấu hình này.

## Bước 6: Thiết lập đăng nhập bằng key

Dùng key thì không phải gõ mật khẩu, và script cũng kết nối được. Trên Mac, tạo key nếu bạn chưa có:

```bash
ssh-keygen -t ed25519
```

Public key đặt ở đâu còn tùy loại tài khoản. Người dùng thường dùng `C:\Users\<user>\.ssh\authorized_keys`. Thành viên nhóm Administrators thì không. Theo tài liệu của Microsoft, file dành cho administrator là `C:\ProgramData\ssh\administrators_authorized_keys`, và key đặt trong file của từng user sẽ bị bỏ qua với họ. Đây là lý do thường gặp khiến đăng nhập bằng key âm thầm quay về hỏi mật khẩu.

Copy key sang, chạy từ Mac:

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

Sau đó, trong PowerShell chạy bằng quyền Administrator trên Windows, nối key vào file và sửa quyền. Đây là các lệnh trong tài liệu, đã chỉnh cho một file cục bộ:

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

Theo tài liệu, file này chỉ được có mục cho `SYSTEM` và `Administrators`, trong đó `SYSTEM` có full control. Trên Windows không phải tiếng Anh, tên nhóm sẽ khác, nên tài liệu gợi ý dùng dạng SID `*S-1-5-32-544` cho Administrators. Mình chưa chạy phần thiết lập key này trên máy ảo, vì bước cài của mình chưa xong.

## Bước 7: Thêm mục vào SSH config

Một mục trong config giúp mọi thứ ngắn gọn hơn. Trên Mac, sửa `~/.ssh/config`:

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

Giờ `ssh winvm` chạy được, `scp file.txt winvm:C:/Users/<windows-user>/` cũng vậy. Nếu IP của máy ảo đổi giữa các lần khởi động, hãy cập nhật `HostName` ở đây.

## Bước 8: Dùng SSH để quản lý MCP server

Đây là lý do mình cần SSH: khởi động lại Windows MCP server và đọc log ngay từ Mac. Khi shell mặc định là PowerShell, các lệnh này chạy trực tiếp. Tên task và đường dẫn log là những cái lệnh `windows-mcp install` đã tạo trên máy ảo của mình.

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

Rồi xác nhận từ Mac: `curl -v http://<vm-ip>:8000/mcp` phải trả về `400 Bad Request: Missing session ID`. Cách thiết lập đầy đủ cho server nằm trong [bài hướng dẫn Windows MCP server](/blogs/windows-mcp-server-for-mac-utm-vm). Một lưu ý từ tài liệu: phiên mở bằng xác thực key không có thông tin đăng nhập của người dùng, nên nó không thể xác thực ra bên ngoài nhân danh bạn. Với các lệnh này thì không sao. Một task có thể hoạt động khác với phiên tương tác, nên hãy kiểm tra kết quả bằng `curl`.

## Xử lý sự cố

| Bạn thấy gì | Nguyên nhân | Cách xử lý |
|---|---|---|
| `Add-WindowsCapability` đứng yên ở thanh tiến trình | Feature on Demand tải qua Windows Update, có thể bị kẹt hoặc chậm | Chờ vài phút. Thử dùng màn hình Optional features. Kiểm tra kết nối bằng `Test-NetConnection windowsupdate.microsoft.com -Port 443`. Nếu vẫn lỗi, reset các service cập nhật hoặc dùng bản portable bên dưới. |
| `Cannot find any service with service name 'sshd'` | Capability của server chưa được cài | Chạy lại bước kiểm tra ở bước 1. Chỉ khởi động service khi nó hiện `Installed`. |
| `Connection refused` từ Mac | `sshd` chưa chạy | `Start-Service sshd` trên Windows. |
| `ssh` bị treo rồi timeout | Thiếu rule tường lửa hoặc sai IP | Kiểm tra rule `OpenSSH-Server-In-TCP`, và kiểm tra IP bằng `ipconfig`. |
| Bị hỏi mật khẩu dù đã thiết lập key (tài khoản admin) | Key nằm trong file của user, hoặc quyền `icacls` sai | Dùng `C:\ProgramData\ssh\administrators_authorized_keys` và chạy lệnh `icacls`. |
| Lệnh in ra `'Get-Content' is not recognized` | Shell mặc định vẫn là `cmd.exe` | Đặt `DefaultShell` như ở bước 5. |

Bốn dòng cuối lấy từ tài liệu của Microsoft và kinh nghiệm chung, không phải lỗi mình gặp trong phiên làm việc của mình.

Nếu Feature on Demand không bao giờ cài được, còn một cách khác: Microsoft duy trì bản OpenSSH portable, [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases). Trang release có `OpenSSH-ARM64.zip` và `OpenSSH-Win64.zip` cùng các bộ cài MSI. Mình chưa cài thử. Hãy xem wiki của dự án để biết cách đăng ký service trước khi dùng.

## Bảo mật

SSH cho quyền shell đầy đủ vào máy ảo, nhiều hơn những gì MCP server cho. Hãy giữ cổng 22 trong UTM Shared Network và đừng forward nó qua router. Dùng đăng nhập bằng key, và khi key đã chạy ổn, hãy cân nhắc tắt đăng nhập bằng mật khẩu trong `C:\ProgramData\ssh\sshd_config` (khởi động lại `sshd` sau khi sửa). Dùng một user Windows dùng một lần, đừng dùng tài khoản hằng ngày. Chụp snapshot trước khi đổi bất cứ thứ gì. Để tắt, chạy `Stop-Service sshd`, `Set-Service -Name sshd -StartupType 'Disabled'`, và tắt rule tường lửa bằng `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'`. Nhớ rằng MCP server ở bài kia dùng một cổng riêng, 8000, và nếu bạn khởi động nó với `--allow-insecure-remote` thì nó hoàn toàn không có xác thực.

## Thử với một agent

Nếu agent của bạn chạy được lệnh shell trên Mac, bạn có thể đưa cho nó mục SSH config. Dán đoạn này:

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## Câu hỏi thường gặp

### Làm sao bật SSH trên Windows 11?

Cài tính năng tùy chọn OpenSSH Server, rồi khởi động service `sshd` và đặt nó tự chạy cùng hệ thống. Trong PowerShell là `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0` rồi đến `Start-Service sshd`.

### Tại sao đăng nhập bằng key vẫn bị hỏi mật khẩu trên Windows?

Nếu tài khoản của bạn là administrator, Windows đọc `C:\ProgramData\ssh\administrators_authorized_keys` chứ không đọc file trong thư mục user. File này cũng cần quyền chỉ dành cho `Administrators` và `SYSTEM`, đặt bằng `icacls`.

### Tại sao mình không tìm thấy service sshd?

Capability OpenSSH Server chưa được cài. Kiểm tra bằng `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'`. Server phải hiện `Installed`.

### Có dùng scp để copy file từ Mac sang Windows được không?

Được. `scp file.txt winvm:C:/Users/<user>/` copy file khi SSH đã chạy. Trong đường dẫn Windows, hãy dùng dấu gạch chéo xuôi.

### Có nên mở SSH trên Windows ra internet không?

Không. Hãy giữ nó trong mạng host-only hoặc mạng shared của máy ảo. Đừng bao giờ forward cổng 22 vào một máy ảo test dùng một lần.

## Bước tiếp theo

Khi SSH đã chạy, bạn có thể khởi động lại và debug MCP server ngay từ Mac. Phần thiết lập server nằm trong [Cách thiết lập Windows MCP server trên Mac](/blogs/windows-mcp-server-for-mac-utm-vm), còn quy trình test nằm trong [hướng dẫn tự động hóa test với UTM](/blogs/utm-mcp-server-windows-test-automation). Nếu máy ảo chạy Linux, xem [SSH vào máy ảo Linux](/blogs/ssh-into-linux-vm-from-mac) và [RDP từ Mac sang Linux](/blogs/rdp-from-mac-to-linux).
