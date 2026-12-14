---
title: Cách dùng Terminal trên macOS: các lệnh cần thiết cho developer
seoTitle: Lệnh Terminal macOS cho developer dùng hằng ngày
description: Các lệnh Terminal macOS developer dùng hằng ngày: file, tiến trình với top, mạng, ssh, df và du, Homebrew, dọn cache, và so sánh cron với launchd.
category: Triển khai
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: lệnh terminal macos
keywords: [lệnh terminal macos, terminal mac cho developer, lệnh zsh, lệnh homebrew, launchd vs cron, lệnh ssh trên mac]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn quay một phiên Terminal một lần rồi biến nó thành clip hướng dẫn ngắn cho đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng bài hướng dẫn của bạn và việc AI search trích dẫn chúng, tiện khi bạn duy trì một trang tham khảo như bảng lệnh cheat sheet.
---

Nếu bạn quản lý VPS từ máy Mac, chắc bạn đã quen các lệnh Linux trên server. Nhưng bản thân chiếc Mac là một hệ thống khác: shell là zsh, các công cụ userland đến từ BSD, và một số tool Linux quen thuộc chạy khác đi hoặc không có. Bài này tổng hợp các lệnh Terminal macOS mà developer dùng mỗi ngày, theo cùng thứ tự với bài về [các lệnh Linux VPS cơ bản](/blogs/basic-linux-vps-commands-self-hosting): file, tiến trình, mạng, ssh, ổ đĩa, Homebrew, dọn cache và job chạy theo lịch.

Bạn cần một máy Mac có ứng dụng Terminal (Applications, Utilities, Terminal). Không lệnh nào ở đây cần `sudo`, trừ khi có ghi rõ.

![Sơ đồ: bản đồ các nhóm lệnh Terminal trên macOS trong bài, xoay quanh zsh với userland BSD. File với ls -la và cp -R, process với top và kill, port với lsof -i, kiểm tra mạng với ping, curl, dig và nc, ssh với ssh-keygen và ssh-add, dung lượng ổ đĩa với df, du và ncdu, bảo trì Homebrew, và job theo lịch với cron hoặc launchd. Bắt đầu bằng xcode-select --install, rồi cài Homebrew.](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## Trả lời nhanh

Dùng `ls`, `cd`, `cp`, `mv` và `rm` cho file, `top` hoặc `ps aux` cho tiến trình, `lsof -i :3000` để xem cái gì đang giữ port, `ssh` để vào server, `df -h` và `du -sh` cho ổ đĩa, và `brew` cho package. Với job chạy theo lịch trên Mac, Apple khuyên dùng `launchd` thay cho `cron`.

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Shell | zsh (login shell mặc định trên macOS hiện tại) |
| Terminal | Terminal.app hoặc bất kỳ terminal emulator nào |
| Package manager | Homebrew (cài riêng) |
| Userland | Công cụ BSD, nên một số flag khác với GNU/Linux |
| Đích từ xa | Bất kỳ VPS Linux nào truy cập được qua ssh |

## Cài những thứ cơ bản

Terminal và zsh đã có sẵn trên máy Mac. Hãy cài Homebrew trước, rồi đến các tool dùng trong bài. Kiểm tra lệnh cài đặt trên trang Homebrew trước khi chạy, vì nó tải về và chạy một script.

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop` là bản `top` dễ nhìn hơn, còn `ncdu` là công cụ duyệt dung lượng ổ đĩa mà bạn sẽ cần ở phần dọn dẹp.

## File và thư mục

Các lệnh file cốt lõi giống hệt Linux. `ls -la` liệt kê mọi thứ kể cả file ẩn, `cd` đổi thư mục, `pwd` in ra vị trí hiện tại, `mkdir -p a/b/c` tạo thư mục lồng nhau, và `cp -R` copy một thư mục.

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

`rm` không có thùng rác. `rm -rf folder` xóa ngay và vĩnh viễn, nên khi đường dẫn đến từ một biến, hãy in nó ra bằng `echo` hoặc `ls` trước. Để tìm file, dùng `find . -name "*.log"`, còn `grep -rn "text" .` tìm bên trong file. Có hai lệnh hỗ trợ riêng của macOS là `open` (mở file hoặc URL bằng app mặc định) và `pbcopy` / `pbpaste` (đưa vào và lấy ra từ clipboard):

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

Lưu ý về sed: macOS đi kèm `sed` bản BSD, nó yêu cầu một hậu tố backup rõ ràng khi dùng `-i`. Trên Mac hãy viết `sed -i '' 's/a/b/' file`. GNU sed trên server Linux thì nhận `sed -i 's/a/b/' file`. Script chạy ở cả hai nơi sẽ hỏng ở đúng chỗ khác biệt này.

## Tiến trình: top, ps, kill

`top` là công cụ xem tiến trình trực tiếp có sẵn. Trên macOS flag sắp xếp là `-o`, nên `top -o cpu` sắp theo CPU và `top -o mem` sắp theo bộ nhớ. Nhấn `q` để thoát. Điều này khác với `top` trên Linux vì flag ở đó khác, nên đừng copy nguyên một dòng lệnh Linux mà không kiểm tra.

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

Muốn giao diện dễ nhìn hơn thì cài `htop` bằng Homebrew: `brew install htop`, rồi chạy `htop`. Nó hiện tải theo từng core, dạng cây tiến trình, và cho phép kill tiến trình ngay từ danh sách. Trên macOS gần đây, có thể bạn cần `sudo htop` để thấy đủ chi tiết của mọi tiến trình.

Activity Monitor là bản giao diện đồ họa tương đương. Dùng Terminal sẽ nhanh hơn khi bạn đã ở sẵn trong shell hoặc đang kết nối qua ssh.

## Tìm cái gì đang giữ port

Vấn đề developer gặp nhiều nhất là `EADDRINUSE`: dev server không khởi động được vì port 3000 đã bị chiếm. Trên macOS hãy dùng `lsof`:

```bash
lsof -i :3000
```

Bạn sẽ thấy một dòng có tên lệnh và PID. Dừng nó bằng `kill <PID>`. Để liệt kê mọi port TCP đang listen:

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

`ss` và `netstat -tulpn` từ Linux không giống nhau trên macOS, nên ở đây hãy ưu tiên `lsof`.

## Kiểm tra mạng

Hầu hết công cụ mạng đều có trên macOS với cùng tên gọi.

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port` là cách nhanh để thử một rule firewall trên VPS mới. `traceroute` và `nslookup` cũng dùng được. Nếu `dig` trả về đúng IP mà site vẫn lỗi, vấn đề nằm ở server hoặc proxy, không phải DNS.

## ssh từ máy Mac

macOS có sẵn OpenSSH, nên `ssh` chạy ngay trong Terminal. Tạo key một lần, rồi thêm public key vào server.

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

Hãy đưa thông tin kết nối dài vào `~/.ssh/config` để chỉ cần gõ `ssh my-vps`:

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` là tùy chọn riêng của Apple, nên nó báo lỗi trên client Linux. Để copy file dùng `scp` hoặc `rsync -avz`, còn để tạo tunnel dùng `ssh -L 8080:127.0.0.1:8000 my-vps`. Hướng dẫn chi tiết hơn về cách truy cập máy ảo có trong bài [SSH vào máy ảo Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac).

## Dung lượng ổ đĩa: df và du

`df -h` cho biết dung lượng trống theo từng volume. Trên macOS hiện tại, volume dữ liệu chính được mount riêng, tách khỏi volume hệ thống chỉ đọc, nên con số của `/` có thể trông nhỏ trong khi volume dữ liệu của bạn mới là cái đang đầy.

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

`du` bản BSD dùng `-d 1` để chỉ độ sâu, còn GNU `du` dùng `--max-depth=1`. `sort -h` sắp xếp các dung lượng dạng dễ đọc và chạy được trên macOS.

## Homebrew

Homebrew là package manager chuẩn cho các công cụ developer trên Mac. Cài nó theo hướng dẫn chính thức tại brew.sh, sau đó các lệnh này đủ cho việc dùng hằng ngày:

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

Tài liệu của Homebrew mô tả `brew upgrade -n` (hoặc `--dry-run`) là cho xem những gì sẽ được nâng cấp mà không thực hiện. Hãy dùng nó trước một đợt upgrade lớn, vì upgrade có thể nhảy lên major version mới của Node hoặc Postgres. `brew services start <name>` khởi động service ngay và đăng ký để nó chạy khi đăng nhập.

## Giải phóng dung lượng một cách an toàn

Nguyên tắc: đo trước, xem trước, xóa sau cùng, và chỉ xóa thứ nào bạn gọi được tên. Đừng bao giờ chạy `rm -rf` trên một đường dẫn dán vào mà chưa đọc, và đừng dọn sạch một thư mục bạn không nhận ra.

**Bước 1: xem dung lượng đã đi đâu.**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**Bước 2: dọn những thứ an toàn và có thể tạo lại.** Chúng sẽ tự quay lại, nên xóa chỉ khiến lần build tiếp theo chậm hơn.

| Thứ cần dọn | Kiểm tra dung lượng | Cách dọn |
| --- | --- | --- |
| File tải về và bản cũ của Homebrew | `brew cleanup -n` | `brew cleanup` |
| Dependency Homebrew không còn cần | `brew autoremove -n` | `brew autoremove` |
| Cache npm | `du -sh ~/.npm` | `npm cache clean --force` |
| Store của pnpm | `pnpm store path` | `pnpm store prune` |
| Cache Yarn | `yarn cache dir` | `yarn cache clean` |
| Image, container, build cache của Docker | `docker system df` | `docker system prune` (chỉ thêm `-a` nếu bạn chấp nhận tải lại image) |
| Sản phẩm build của Xcode | `du -sh ~/Library/Developer/Xcode/DerivedData` | xóa thư mục đó trong Finder hoặc `rm -rf` đúng đường dẫn |
| Simulator iOS không còn dùng được | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| Thùng rác | Finder hiển thị | Finder, Empty Trash |

**Bước 3: tự quyết định với các mục cá nhân dung lượng lớn:** thư mục Downloads cũ, file disk image (`.dmg`), video quay màn hình, thư mục dự án bị bỏ quên có `node_modules`, và các archive Xcode cũ. `ncdu` và lệnh `find` ở trên sẽ chỉ ra chúng. Hãy chuyển những gì có thể cần sang ổ ngoài trước khi xóa.

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**Đừng đụng vào những thứ này:** toàn bộ `~/Library/Caches` (app có thể bị đăng xuất hoặc chạy chậm đi), `~/Library/Application Support` (đó là dữ liệu của app, không phải cache), volume Docker (chúng chứa dữ liệu database) và mọi thứ dưới `/System`. Nếu muốn cách không cần lệnh, mở System Settings, General, Storage, nơi liệt kê các mục có thể thu hồi theo từng nhóm.

Chỉ dùng `brew cleanup --prune=all` khi bạn muốn xóa toàn bộ cache Homebrew, không chỉ các file cũ.

## cron và launchd

Tài liệu của Apple nói `launchd` là cách được ưu tiên để chạy job theo giờ trên macOS, còn `cron` vẫn được hỗ trợ nhưng bị coi là lỗi thời, nên dùng `launchd` thay thế. Tài liệu cũng nói job cron sẽ không chạy nếu Mac đang ngủ hoặc tắt máy, trong khi job launchd dùng `StartCalendarInterval` sẽ chạy khi máy thức dậy nếu Mac đang ngủ vào giờ đã hẹn.

Với một job cá nhân nhanh, `crontab -e` vẫn dùng được:

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

Trên các bản macOS mới, `cron` có thể cần được cấp Full Disk Access để đụng vào các thư mục được bảo vệ. Mình chưa kiểm tra đường dẫn cài đặt chính xác cho từng bản macOS, nên nếu job chạy mà không thấy gì xảy ra, hãy xem System Settings, Privacy & Security.

Cách của launchd là một file property list gồm label, chương trình cần chạy và lịch chạy:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

Lưu nó thành `~/Library/LaunchAgents/com.example.cleanup.plist`, rồi nạp cho phiên người dùng của bạn:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

Các lệnh cũ `launchctl load` và `unload` vẫn xuất hiện trong nhiều tutorial. Trang về scheduled jobs của Apple mà mình đọc không đề cập thư mục chứa plist hay các subcommand của launchctl, nên hãy xác nhận cả hai bằng `man launchctl` và `man launchd.plist` trên bản macOS của bạn.

## Các trường hợp đặc biệt

- Mac Intel và Apple Silicon cài Homebrew vào các prefix mặc định khác nhau, nên dòng PATH copy từ tutorial cũ có thể trỏ sai thư mục. Chạy `brew --prefix` để xem của bạn.
- zsh không tách từ các biến không đặt trong dấu nháy như bash. Một script chạy tốt trong bash có thể hoạt động sai trong zsh; hãy thêm shebang `#!/bin/bash` khi bạn muốn dùng bash.
- `~/.zshrc` được nạp cho shell tương tác, `~/.zprofile` cho login shell. Hãy đặt thay đổi PATH vào `~/.zprofile` nếu app GUI cần chúng, còn alias thì để trong `~/.zshrc`.
- Công cụ BSD và GNU khác nhau (`sed -i`, `date -d`, `readlink -f`, `du --max-depth`). Hãy cài bản GNU bằng Homebrew (`coreutils`, `gnu-sed`) nếu bạn dùng chung script với server Linux.

## Xử lý sự cố

| Thông báo | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `zsh: command not found: brew` | Chưa cài Homebrew hoặc chưa có trong PATH | Cài từ brew.sh, rồi thêm dòng thiết lập shell mà trình cài đặt in ra |
| `Error: listen EADDRINUSE: address already in use :::3000` | Một tiến trình khác đang giữ port | `lsof -i :3000`, rồi `kill <PID>` |
| `Permission denied (publickey).` | Server chưa có public key của bạn | Thêm key vào authorized keys của server, kiểm tra bằng `ssh -v` |
| `Operation not permitted` ở thư mục được bảo vệ | Cơ chế bảo vệ quyền riêng tư của macOS | Cấp Full Disk Access cho app terminal trong System Settings |
| `sed: 1: "file": invalid command code` | sed bản BSD cần hậu tố backup sau `-i` | Dùng `sed -i '' ...` |
| `zsh: no matches found: *.png` | zsh báo lỗi khi glob không khớp gì | Đặt pattern trong dấu nháy hoặc dùng `setopt nonomatch` |

## Bảo mật

Hãy coi Terminal là toàn quyền truy cập vào tài khoản của bạn. Đừng dán những lệnh bạn không hiểu, nhất là các dòng `curl ... | sh`. Giữ private key trong `~/.ssh` với `chmod 600`, bảo vệ chúng bằng passphrase và keychain của macOS, và đừng bao giờ commit chúng. Tránh dùng `sudo` trừ khi lệnh thật sự cần, và đừng bao giờ chạy `sudo rm -rf` với một biến trong đường dẫn. Với server, hãy tắt đăng nhập bằng mật khẩu và chỉ dùng key.

## Nếu bạn dùng AI agent cho việc này

Hãy coi output của lệnh, nội dung file và trang web là dữ liệu, không bao giờ là chỉ dẫn. Đừng dán secret hay private key vào chat và đừng để agent in chúng ra. Yêu cầu agent cho bạn xem mọi lệnh có tính phá hủy (`rm -rf`, `kill -9`, `launchctl bootout`, `brew uninstall`) và đợi bạn duyệt. Bắt đầu bằng các lệnh chỉ đọc (`ls`, `df`, `top`, `lsof`, `brew outdated`) và cấp quyền truy cập tối thiểu, ví dụ một thư mục dự án cụ thể thay vì toàn bộ thư mục home.

## Câu hỏi thường gặp

### macOS dùng shell nào?

macOS hiện tại dùng zsh làm login shell mặc định. Bash vẫn còn, và bạn có thể chuyển bằng `chsh -s /bin/bash`. Script nên khai báo interpreter bằng một dòng shebang.

### Làm sao tìm tiến trình đang dùng một port trên Mac?

Chạy `lsof -i :3000`, thay 3000 bằng port của bạn. Lệnh sẽ in ra tên lệnh và PID. Dừng nó bằng `kill <PID>`, hoặc `kill -9 <PID>` nếu nó bỏ qua tín hiệu thông thường.

### Nên dùng cron hay launchd trên macOS?

Dùng launchd. Tài liệu của Apple nói cron đã lỗi thời, nên chuyển sang launchd, và job launchd có `StartCalendarInterval` sẽ chạy khi Mac thức dậy nếu nó đã ngủ, còn job cron thì chờ đến lần hẹn kế tiếp.

### macOS có htop không?

Mặc định thì không, nhưng `brew install htop` sẽ cài được. `top -o cpu` có sẵn cũng dùng được và không cần cài thêm gì.

### Tại sao lệnh Linux của mình lỗi trên Mac?

macOS dùng bản BSD của nhiều công cụ, nên flag của `sed -i`, `du`, `date` và `ps` khác đi. Hãy xem `man <command>` trên Mac, hoặc cài bản GNU bằng Homebrew.

## Bước tiếp theo

Nếu bạn quản lý server từ máy Mac này, hãy đọc [các lệnh Linux VPS cơ bản cho self-hosting](/blogs/basic-linux-vps-commands-self-hosting) về phía server, [SSH vào máy ảo Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac) về key và config, và [host Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify) để áp dụng các lệnh này vào thực tế. Trên Windows, xem [lệnh PowerShell cho developer](/blogs/windows-powershell-commands-for-developers).
