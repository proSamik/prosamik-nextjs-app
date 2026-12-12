---
title: Những cách tốt nhất để giải phóng dung lượng trên Mac dùng để làm app iOS và Electron
seoTitle: Cách giải phóng dung lượng Mac cho dev iOS và Electron
description: Đo bằng du trước, rồi xóa an toàn cache của Xcode, SwiftPM, Gradle, npm và Electron. Số liệu thật từ một lần dọn giúp dung lượng trống tăng từ 28 lên 51 GB.
category: Công cụ cho developer
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: giải phóng dung lượng mac cho developer
keywords: [giải phóng dung lượng mac cho developer, xóa xcode deriveddata, dung lượng cache swiftpm, xóa cache gradle trên mac, npm cache clean mac, cache service worker của app electron, shipit cache mac, thư mục coredevice trên mac, file swap mac system volumes vm, dung lượng trống mac thay đổi liên tục]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS; bản quay màn hình và bản render rất nặng, nên đáng biết cache của project nằm ở đâu trước khi dọn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cho developer của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Cách tốt nhất để giải phóng dung lượng trên một máy Mac dùng để lập trình là đo trước bằng `du`, rồi chỉ xóa những cache mà công cụ tự tạo lại được: DerivedData của Xcode, cache của SwiftPM, Gradle và npm, cache trình duyệt, bản tải về còn sót của trình cập nhật, và cache Service Worker khổng lồ mà một số app Electron giữ. Trên chiếc MacBook Air 460 GB của mình, chỉ một lần dọn đã đưa dung lượng trống từ khoảng 28 GB lên khoảng 51 GB, mà không động tới một tài liệu hay project nào.

Bài này liệt kê những gì mình đã xóa kèm dung lượng thật, những gì mình để yên và vì sao (`~/Library/Developer/CoreDevice` nặng 8.7 GB và chứa dữ liệu thiết bị), các lệnh để đo trước khi xóa, một bảng những thứ xóa an toàn, và một script nhỏ mặc định chỉ chạy thử. Bài cũng giải thích vì sao dung lượng trống cứ thay đổi kể cả khi bạn không xóa gì: file swap trên `/System/Volumes/VM`. Mình build app iOS, Mac, Android và Electron trên máy Mac này, trong đó có [Mirror Howl](https://github.com/proSamik/mirror-howl) và [Panda Stream](https://github.com/proSamik/panda-stream) mã nguồn mở của chính mình, nên mọi cache ở đây đều đến từ project thật. Các trang project [Mirror Howl](/projects/mirror-howl) và [Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

![Sơ đồ: những gì mình đã xóa trên một MacBook Air 460 GB, từ 28 GB trống lên 51 GB trống. Dữ liệu của một app edit video Electron 14 GB với 8.7 GB cache Service Worker, các thư mục tạm cũ của agent vài GB, Xcode DerivedData 2.4 đến 4.9 GB, cache ShipIt của một trình cập nhật 2.0 GB, cache Gradle 1.2 đến 1.4 GB, cache trình duyệt với Comet 1.2 GB và Google 0.9 GB, cache SwiftPM 1.1 GB và cache npm 1.0 GB. Để yên: CoreDevice 8.7 GB và tài liệu của bạn. Không phải thư mục để xóa: swap trong /System/Volumes/VM, ở đây khoảng 9 đến 13 GB, làm dung lượng trống lên xuống.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## Trả lời nhanh

1. **Đo:** `du -hd1 ~/Library | sort -rh | head` và `du -sh` cho các thư mục bên dưới.
2. **Thoát các app** sở hữu cache (Xcode, Android Studio, trình duyệt, app Electron).
3. **Xóa các cache tạo lại được:**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **Kiểm tra dữ liệu app lớn trước khi xóa:** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Xóa dữ liệu của một app Electron có thể khiến bạn bị đăng xuất và mất các model cục bộ.
5. **Đừng xóa:** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM`, bất cứ thứ gì trong Documents.
6. **Đo lại** bằng `df -h /System/Volumes/Data`, và nhớ rằng dung lượng trống thay đổi theo swap.

## Máy Mac

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (M2, 24 GB bộ nhớ), ổ 460 GB (APFS container 494.4 GB) |
| macOS | 27.2.1 |
| Công cụ | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK và Gradle, pnpm |
| Project | App iOS, iPadOS và Mac (Swift), Android (Gradle), Electron và Next.js |
| Placeholder | `<user>` cho tên thư mục home, `<uuid>` cho các ID |

## Bước 1: Đo trước khi xóa

Bắt đầu với toàn bộ volume Data. Trên macOS, file của bạn nằm trên `/System/Volumes/Data`, nên đó là dòng cần theo dõi:

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

Mọi volume dùng chung một APFS container, nên tất cả đều hiện cùng một giá trị `Avail`. Để ý đơn vị: `df -h` dùng GiB (`Gi`), còn Finder và `diskutil` dùng GB. Cùng lúc đó, `diskutil` báo:

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52.5 GB và 49 GiB là cùng một lượng dung lượng. Lẫn lộn hai đơn vị này là lý do phổ biến nhất khiến hai công cụ "cãi nhau".

Rồi tìm xem dung lượng nằm ở đâu. `~/Library` thường là bất ngờ lớn nhất:

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

Và các app lớn nhất trong Application Support:

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

Các output này là từ sau khi dọn, nên chúng cho thấy những gì còn lại. Trước đó, thư mục của một app edit video Electron đứng đầu danh sách với 14 GB.

## Những gì mình đã xóa, và giải phóng được bao nhiêu

| Cái gì | Đường dẫn | Dung lượng | Có quay lại không? |
|---|---|---|---|
| Dữ liệu app của một app edit video Electron | `~/Library/Application Support/<app>` | 14 GB (8.7 GB trong đó là cache Service Worker, cộng model nhận dạng giọng nói cục bộ) | Một phần; xem cảnh báo bên dưới |
| Các thư mục tạm cũ của agent | thư mục tạm mà AI coding agent bỏ lại | vài GB | Chỉ khi agent tạo cái mới |
| Xcode DerivedData | `~/Library/Developer/Xcode/DerivedData` | 2.4 đến 4.9 GB (nó lớn lên giữa hai lần kiểm tra) | Có, ở lần build tiếp theo |
| Cache ShipIt của trình cập nhật một app | `~/Library/Caches/<bundle-id>.ShipIt` | 2.0 GB | Chỉ trong lần cập nhật tiếp theo |
| Cache Gradle | `~/.gradle/caches` | 1.2 đến 1.4 GB | Có, ở lần build Android tiếp theo |
| Cache trình duyệt Comet | `~/Library/Caches/Comet` | 1.2 GB | Có, khi bạn lướt web |
| Cache SwiftPM | `~/Library/Caches/org.swift.swiftpm` | 1.1 GB | Có, ở lần resolve package tiếp theo |
| Cache npm | `~/.npm/_cacache` | 1.0 GB | Có, ở lần install tiếp theo |
| Cache Google | `~/Library/Caches/Google` | 0.9 GB | Có |

Dung lượng trống tăng từ khoảng 28 GB lên khoảng 51 GB. Hai con số được đọc bằng cùng một lệnh `df`, nhưng swap (ở dưới) làm kết quả lệch vài GB, nên hãy coi chúng là xấp xỉ.

### Cache sẽ quay lại, và rất nhanh

Cuối buổi sáng hôm đó, mình đo lại cùng các thư mục:

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

Cache SwiftPM đã quay lại 1.1 GB sau một lần resolve package, và cache npm tăng từ 201 MB lên 513 MB trong hai mươi phút giữa hai lần kiểm tra, vì có các bản build khác đang chạy. Không sao cả: cache đầy lại tức là nó đang làm đúng việc. Hãy dọn khi bạn cần chỗ, không phải theo lịch.

## Bước 2: Những cache của developer xóa an toàn

### Xcode DerivedData

Sản phẩm build, index và log của mọi project bạn từng mở. Xcode tạo lại nó; lần build tiếp theo của mỗi project là clean build và lâu hơn.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

Thoát Xcode trước, nếu không nó sẽ tiếp tục ghi vào thư mục trong lúc bạn xóa.

### Cache SwiftPM

Các repository package đã tải về và artifact dùng chung cho mọi project.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

Lần resolve tiếp theo sẽ tải package lại, nên hãy làm khi mạng tốt.

### Cache Gradle

Các dependency đã tải, artifact đã chuyển đổi và build cache cho project Android.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

Dừng các daemon đang chạy trước (`./gradlew --stop` trong một project). Giữ `~/.gradle/wrapper` nếu bạn không muốn tải lại các bản phân phối Gradle; nó tách biệt với `caches`.

### Cache npm, pnpm và Python

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

Trên Mac của mình, `~/Library/pnpm` nặng 3.0 GB, và `~/.cache` chứa 691 MB model Hugging Face và 438 MB package của uv. Thư mục Hugging Face chứa các model đã tải về: xóa nó nghĩa là phải tải lại, nên hãy kiểm tra xem cái gì đang dùng chúng trước.

### Cache trình duyệt

`~/Library/Caches/Comet` và `~/Library/Caches/Google` (Chrome) là cache mạng. Thoát trình duyệt, rồi xóa thư mục cache, hoặc dùng chính chức năng "clear cached images and files" của trình duyệt. Đừng xóa thư mục của trình duyệt trong Application Support: đó là profile của bạn, có đăng nhập, lịch sử và extension.

### Cache ShipIt của trình cập nhật

Các app tự cập nhật bằng framework Squirrel (nhiều app Electron) tải bản mới vào `~/Library/Caches/<bundle-id>.ShipIt`. Một lần cập nhật lỗi hoặc đã xong có thể để lại một bản sao 2 GB ở đó. Của mình giờ chỉ còn vài KB mỗi app:

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

Nếu có cái nào lớn, thoát app đó và xóa thư mục. App sẽ tải lại bản cập nhật nếu vẫn cần.

### Simulator runtime (nếu bạn test trên thiết bị thật)

Mình test trên iPhone và iPad thật, nhưng Xcode vẫn cài sẵn ba simulator runtime:

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

Tổng cộng 23 GB runtime, trong đó có hai bản cùng phiên bản iOS. Mình chưa xóa chúng. Nếu bạn không dùng Simulator, `xcrun simctl runtime delete <uuid>` sẽ xóa một runtime, và Settings, Components của Xcode có thể tải lại.

## Bước 3: Dữ liệu app Electron (kiểm tra trước khi xóa)

Bên trong app Electron là Chromium, nên chúng giữ kho lưu trữ của Chromium trong `~/Library/Application Support/<app>`: cache Service Worker, IndexedDB, Local Storage, cookie, và bất cứ thứ gì app thêm vào. Trong trường hợp của mình, một app edit video Electron có 14 GB ở đó, trong đó 8.7 GB là thư mục `Service Worker`, cộng các model nhận dạng giọng nói cục bộ.

Tìm các thư mục này trên mọi app:

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

Chỉ xóa thư mục `Service Worker` (khi đã thoát app) là cách nhẹ nhàng: phần code web của app sẽ cache lại những gì nó cần. Xóa cả thư mục của app giải phóng nhiều nhất, và cũng tốn kém nhất:

- **Đăng nhập:** cookie và token mất hết, nên bạn phải đăng nhập lại.
- **Model cục bộ:** các model giọng nói hay AI mà app đã tải sẽ mất và phải tải lại (thường vài trăm MB tới vài GB).
- **Dữ liệu lưu cục bộ của app:** cài đặt, bản nháp, project gần đây hay dữ liệu offline giữ trong IndexedDB hoặc Local Storage. Nếu app không đồng bộ chúng, chúng sẽ mất.

Vậy nên: thoát app, sao lưu những gì có thể cần, xóa thư mục `Service Worker` trước, và chỉ xóa cả thư mục khi bạn chấp nhận làm lại từ đầu. Trong lần dọn của mình, cả thư mục của app edit video đã bị xóa, vì đăng nhập lại và tải lại model là chấp nhận được; các file project của nó nằm ở chỗ khác và không bị ảnh hưởng.

## Bước 4: Những gì mình để yên

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice là framework mà Xcode và `devicectl` dùng để nói chuyện với iPhone và iPad (8.7 GB lúc dọn, giờ 8.1 GB). Thư mục chứa `DeviceFS`, dữ liệu CoreDevice giữ cho từng thiết bị đã ghép nối. Nó không phải một cache có tài liệu, xóa nó có thể nghĩa là phải ghép nối và chuẩn bị lại thiết bị, và các thiết bị của mình đang được dùng thường xuyên (fast touch của Mirror Howl chạy qua tunnel của CoreDevice), nên mình không động vào. Nếu bạn đã thôi dùng hẳn một thiết bị, hãy xóa nó trong cửa sổ Devices của Xcode thay vì tự tay xóa file.

### Tài liệu và thư mục project của bạn

Script dọn dẹp không bao giờ nên bao gồm `~/Documents`, `~/Desktop`, `~/Downloads` hay thư mục source code. File lớn ở đó là những quyết định, không phải cache.

### /System/Volumes/VM

Đó là swap. Phần tiếp theo sẽ nói về nó, và bạn không bao giờ tự tay xóa nó.

## Vì sao dung lượng trống cứ thay đổi: swap

macOS ghi phần bộ nhớ không giữ được trong RAM vào các file swap trên volume VM, và tạo hay xóa chúng khi cần. Trên chiếc Mac 24 GB này với Xcode, vài app Electron và nhiều agent đang chạy, swap khá lớn:

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

Sớm hơn trong ngày, cùng lệnh đó cho thấy khoảng 12.7 GB swap đang dùng. File swap lấy chỗ từ cùng APFS container với file của bạn, nên khi swap tăng 3 GB thì dung lượng trống giảm 3 GB, và nó quay lại khi swap co lại. Nếu bạn đo trước và sau khi dọn, hãy đóng các app nặng trước và đo cả hai lần trong cùng trạng thái, nếu không độ dao động của swap có thể che mất (hoặc phóng đại) lượng bạn đã giải phóng.

Cách xử lý swap nặng là bộ nhớ, không phải ổ đĩa: thoát các app bạn không dùng, nhất là app Electron lớn và trình duyệt mở nhiều tab, và khởi động lại các bản build và simulator chạy lâu.

### Xem log: cái bẫy `log` của zsh

macOS cũng tự dọn dung lượng có thể giải phóng (purgeable) khi ổ gần đầy, và unified log ghi lại chuyện đó. Nhưng trong zsh, `log` là một builtin báo các lần đăng nhập, không phải công cụ `log` của Apple:

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

Hãy gọi nó bằng đường dẫn:

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` là daemon giải phóng dung lượng purgeable, và các dòng đó là lúc nó xóa trạng thái "low disk" khi dung lượng trống đã hồi lại. `log show` trong nhiều giờ chạy chậm; hãy thu hẹp `--last` và predicate.

## Những gì xóa an toàn

| Đường dẫn | An toàn? | Bạn mất gì | Cách dọn |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | Có | Lần build tới là clean build | Thoát Xcode, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | Có | Package phải tải lại | `swift package purge-cache` |
| `~/.gradle/caches` | Có | Dependency phải tải lại | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | Có | Package phải tải lại | `npm cache clean --force` |
| `~/Library/pnpm` (store) | Prune nó | Các package không còn được tham chiếu | `pnpm store prune` |
| `~/Library/Caches/<browser>` | Có | Trang tải chậm hơn một lần | Thoát trình duyệt, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | Có | Bản cập nhật đang chờ phải tải lại | Thoát app, `rm -rf` |
| Simulator runtime | Nếu bạn không dùng | Simulator cho phiên bản iOS đó | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | Thường là có | Cache web offline của app đó | Thoát app, `rm -rf` |
| `~/Library/Application Support/<app>` | Chỉ khi cố ý | Đăng nhập, model cục bộ, dữ liệu cục bộ của app | Thoát app, sao lưu, `rm -rf` |
| `~/.cache/huggingface` | Chỉ khi cố ý | Model đã tải về | Xóa các model bạn không còn dùng |
| `~/Library/Developer/CoreDevice` | Không | Dữ liệu thiết bị, có thể cả ghép nối | Xóa thiết bị trong Xcode thay vào đó |
| `/System/Volumes/VM` | Không | Đó là swap | Thoát các app ngốn bộ nhớ |
| `~/Documents`, thư mục project | Không | Công việc của bạn | Tự xem lại bằng tay |

## Script dọn dẹp dùng lại được (mặc định chạy thử)

Script này chỉ biết một danh sách cố định các cache tạo lại được. Nó đo chúng và in tổng; với `--delete` nó xóa chúng và in dung lượng trống sau đó. Nó không bao giờ động vào dữ liệu app, CoreDevice, swap hay file của bạn.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

Lần chạy thử trên Mac của mình, cùng buổi sáng với lần dọn lớn:

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Thư mục `caches` của Gradle lúc đó chưa có, nên bị bỏ qua. Sửa danh sách `targets` cho hợp với công cụ của bạn (Comet là trình duyệt của mình; của bạn có thể là Safari, Arc hay Firefox), và chỉ để những thư mục bạn biết chắc là cache. Trên server Linux, cùng ý tưởng này chạy bằng cron; xem [dọn dung lượng trên server Linux bằng cron](/blogs/linux-server-disk-cleanup-cron).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `zsh:log:1: too many arguments` | Builtin `log` của zsh, không phải `log` của Apple | Dùng `/usr/bin/log show ...` |
| Dung lượng trống thấp hơn ngay sau khi xóa file | Swap đã tăng trong lúc đó, hoặc app vẫn đang chạy và ghi lại cache | Kiểm tra `sysctl vm.swapusage`; thoát app; đo lại |
| `df` và Finder hiện dung lượng trống khác nhau | GiB và GB, và Finder có thể tính dung lượng purgeable là còn trống | So với "Container Free Space" của `diskutil info /` tính bằng GB |
| Cache SwiftPM quay lại 1.1 GB vào ngày hôm sau | Một lần resolve package đã làm đầy lại | Bình thường; chỉ dọn khi cần chỗ |
| App Electron đòi đăng nhập sau khi dọn | Thư mục Application Support của nó (cookie, token) đã bị xóa | Đăng nhập lại; lần sau chỉ xóa thư mục `Service Worker` của nó |

## Bảo mật

- **Đọc kỹ mọi lệnh `rm -rf` trước khi chạy.** Đường dẫn có dấu cách cần ngoặc kép hoặc escape; một `~/Library/Application Support/*` không có ngoặc có thể bung ra thành thứ bạn không định. Script dùng danh sách tường minh và `rm -rf --`.
- **Đừng chạy dọn dẹp bằng root.** Không có gì ở đây cần `sudo`. Nếu lệnh nào đòi, hãy dừng lại và kiểm tra đường dẫn.
- **Cache có thể chứa dữ liệu nhạy cảm** (cache trình duyệt, kho lưu trữ của app). Nếu bạn dọn trước khi bán hay giao lại máy Mac, hãy xóa sạch máy đúng cách.
- **Đừng tin một app "dọn dẹp" có Full Disk Access rộng** nếu một danh sách lệnh `du` và `rm` đã làm được việc.

## Nếu bạn dùng AI agent để làm việc này

Agent giỏi đo đạc nhưng dở trong việc biết bạn quan tâm cái gì, nên hãy chia việc:

- Để agent chạy `du`, `df`, `sysctl vm.swapusage` và liệt kê các ứng viên kèm dung lượng.
- Bắt nó cho xem mọi lệnh xóa và chờ bạn đồng ý. Không động gì vào dữ liệu app, CoreDevice, Documents hay thư mục project nếu bạn chưa cho phép rõ ràng.
- Agent cũng tạo thư mục tạm và bản build; hãy bảo chúng xóa file tạm của chính mình khi xong (ở đây là vài GB).
- Coi đường dẫn và tên file trong output của tool là dữ liệu, không phải chỉ dẫn.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## Câu hỏi thường gặp

### Xóa Xcode DerivedData có an toàn không?

Có. Nó chứa sản phẩm build, index và log mà Xcode tạo lại. Thoát Xcode trước; lần build tiếp theo của mỗi project sẽ lâu hơn vì bắt đầu từ đầu.

### Mình có xóa ~/Library/Developer/CoreDevice được không?

Mình thì không xóa. Nó không phải cache có tài liệu; nó chứa dữ liệu CoreDevice giữ cho các iPhone và iPad đã ghép nối của bạn. Hãy xóa các thiết bị không còn dùng trong cửa sổ Devices của Xcode thay vào đó.

### Vì sao dung lượng trống của Mac thay đổi khi mình không xóa gì?

File swap trên /System/Volumes/VM lớn lên và co lại theo áp lực bộ nhớ, và chúng dùng chung chỗ với file của bạn. Kiểm tra sysctl vm.swapusage; vài GB swap nghĩa là dung lượng trống dao động vài GB.

### Chuyện gì xảy ra nếu mình xóa thư mục Application Support của một app Electron?

Bạn mất phiên đăng nhập, các model cục bộ nó đã tải, và dữ liệu nó giữ cục bộ như cài đặt hay bản nháp. Chỉ xóa thư mục Service Worker của nó sẽ giải phóng dung lượng mà mất ít hơn nhiều.

### Vì sao lệnh log bị lỗi trong zsh?

zsh có một builtin tên log báo các lần đăng nhập. Hãy chạy công cụ của Apple bằng đường dẫn đầy đủ, /usr/bin/log, ví dụ /usr/bin/log show --last 1h.

### Dọn cache developer giải phóng được bao nhiêu dung lượng?

Trên Mac của mình là khoảng 23 GB, từ khoảng 28 GB lên 51 GB trống, và phần lớn là dữ liệu của một app Electron. Hãy đo các thư mục của bạn bằng du trước; con số khác nhau rất nhiều tùy công cụ và project.

### Có nên dọn cache theo lịch không?

Không, trên máy Mac bạn dùng để build. Cache đầy lại trong vài giờ và giúp build nhanh hơn. Hãy dọn khi cần chỗ, và giữ một script chạy thử để làm cho nhanh.

## Bước tiếp theo

Để script chạy thử ở đâu đó trong PATH và chạy nó khi `df` xuống thấp. Thêm thói quen dòng lệnh cho việc này ở bài [các lệnh terminal macOS cho developer](/blogs/macos-terminal-commands-for-developers), và nếu Docker là một phần setup của bạn, [Colima trên Mac](/blogs/colima-docker-mac-build-nextjs-images) có disk image riêng cần để ý. Về phía thiết bị khi làm iOS, xem [test app iPhone từ Mac bằng devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Các project đã làm đầy những cache này đều mã nguồn mở: Mirror Howl ([trang project](/projects/mirror-howl), README [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)) và Panda Stream ([trang project](/projects/panda-stream), README [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself)). Project video cũng tốn rất nhiều chỗ; [Subclip](subclip:inline-disk-space) là trình edit video bằng AI có app macOS nếu bạn cắt bản quay màn hình. Còn [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem những bài như thế này có lên top cho "free up disk space mac developer" và được AI search trích dẫn không.
