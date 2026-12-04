---
title: Cách phát hành app Mac qua Homebrew (tap riêng và cask chính thức)
seoTitle: Phát hành app Mac bằng Homebrew Cask và tap riêng
description: Đưa app Mac lên Homebrew bằng tap riêng, tự cập nhật version và sha256 của cask từ script release, rồi qua vòng review cask chính thức.
category: Công cụ cho developer
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask cho app mac
keywords: [homebrew tap, tạo homebrew cask, brew install cask app của mình, homebrew-cask pull request, brew audit new cask, brew trust tap, cập nhật sha256 homebrew cask, homebrew livecheck electron_builder, homebrew notability, homebrew cask binary stanza]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: Trình chỉnh sửa video desktop Subclip cài trên macOS qua tap Homebrew riêng, và script release cập nhật cask ở mỗi lần phát hành.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cho developer của bạn có lên top Google và được AI search trích dẫn hay không, với web app, REST API và MCP server.
---

Bạn có hai cách đưa app Mac lên Homebrew: dùng tap riêng, chạy được ngay khi bạn push một file lên GitHub, hoặc vào repo chính thức `homebrew-cask`, nơi cần pull request và một vòng review. Bài này nói về cả hai. Bạn sẽ có một file cask chạy được, một bước trong script release để cập nhật version và sha256 ở mỗi lần phát hành, các lệnh cài đặt chính xác cho Homebrew hiện tại, và những gì review chính thức kiểm tra.

Mình viết bài này từ một lần làm thật. Trình chỉnh sửa video desktop Subclip của mình phát hành qua tap công khai tại [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap), và mình cũng đã gửi chính app đó vào danh sách cask chính thức. Tap chạy tốt. Bản gửi chính thức vượt qua mọi bước kiểm tra tự động rồi dừng lại ở vòng xét độ nổi tiếng (notability), mình giải thích ở dưới. Các đoạn code dùng tên giả (`my-app`, `downloads.example.com`).

![Sơ đồ: script release tải một file .dmg có version và đã notarize lên server tải về, kiểm tra file đã public, tính sha256, rồi clone repo tap, ghi lại hai dòng version và sha256 trong Casks/my-app.rb và push. Người dùng chạy brew tap, brew trust và brew install, Homebrew tải .dmg từ URL có version, kiểm tra sha256 và cài app vào /Applications. Một nhánh riêng cho thấy pull request vào Homebrew/homebrew-cask đi qua các bước kiểm tra tự động và review của maintainer.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## Trả lời nhanh

1. Tạo một repo GitHub công khai tên `homebrew-tap` dưới user hoặc org của bạn. Homebrew bỏ tiền tố `homebrew-`, nên người dùng sẽ tap nó dưới dạng `<owner>/tap`.
2. Thêm `Casks/my-app.rb` với `version`, `sha256`, một `url` có version, `name`, `desc`, `homepage`, `app` và một khối `livecheck`.
3. Kiểm tra bằng `brew style` và `brew audit --cask --online --strict`, rồi tự cài thử một lần.
4. Trong script release, sau khi file `.dmg` mới đã public, ghi lại hai dòng `version` và `sha256` rồi push tap.
5. Đưa cho người dùng cả ba lệnh. Trên Homebrew hiện tại, tap của bên thứ ba phải được tap và trust một cách tường minh:

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## Môi trường mình đã chạy

| Hạng mục | Giá trị |
|---|---|
| Máy | Mac chip Apple silicon |
| Homebrew | 7.0.16 (bản có `brew trust`) |
| App | App Electron, `.dmg` arm64, ký Developer ID và đã notarize |
| Nơi host file tải | CDN đặt trước object storage, đường dẫn có version như `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| Feed cập nhật | `latest-mac.yml` của electron-updater |
| Test trên Linux | Một container Docker `homebrew/brew` dùng một lần trên máy Linux |
| Tap | Repo GitHub công khai, một file cask, script release push thẳng lên |

## Tap riêng hay cask chính thức

| | Tap riêng của bạn | homebrew-cask chính thức |
|---|---|---|
| Lệnh cài | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| Bao lâu thì chạy | Ngay khi bạn push | Sau review, nếu được chấp nhận |
| Ai quyết định | Bạn | Maintainer của Homebrew |
| Quy tắc notability | Không có | Có: cần bằng chứng công chúng quan tâm, ngoài các kênh của chính bạn |
| Cập nhật | Script release của bạn push lên | Tự động hóa của Homebrew có thể nâng version từ `livecheck`; bạn cũng có thể tự mở PR bump |
| Tên cask | Bạn tự chọn (`my-app`) | Sinh từ tên app (`brew generate-cask-token`) |
| Quy định về dùng AI | Không có | Phải khai báo; câu trả lời cho reviewer phải do chính bạn viết |

**Chọn tap riêng nếu** bạn muốn phát hành ngay hôm nay, release thường xuyên, hoặc app còn mới. **Gửi vào danh sách chính thức nếu** bạn chứng minh được mức quan tâm thật từ công chúng, như bài viết độc lập, người dùng yêu cầu có app trên Homebrew, hoặc một repo open source nổi tiếng. Bạn làm cả hai được. Tap vẫn chạy trong lúc PR đang chờ.

## Bước 1: Tạo repo tap

Tap là một repo Git có thư mục `Casks/`. Tên repo phải bắt đầu bằng `homebrew-`.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

Thêm một README ngắn với lệnh cài và lệnh gỡ. Mọi người vào repo này từ kết quả tìm kiếm, nên nó chính là trang hướng dẫn cài đặt cho người dùng Homebrew. [README của tap Subclip](https://github.com/subclip-app/homebrew-tap) là một ví dụ đang chạy.

## Bước 2: Viết cask

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

Từng phần dùng để làm gì:

- **`url` có `#{version}`.** URL phải đổi theo từng version. Link cố định kiểu `latest.dmg` sẽ làm hỏng bước kiểm tra sha256 ngay khi bạn release, và audit chính thức sẽ từ chối.
- **`livecheck` với `strategy :electron_builder`.** Homebrew đọc feed electron-updater của bạn để tìm version mới nhất. Không có livecheck thì ngoài script của bạn ra, không ai biết có version mới.
- **`auto_updates true`.** App tự cập nhật. Dòng này báo cho `brew upgrade` đừng can thiệp.
- **`depends_on macos: :ventura`.** Dùng dạng symbol. `brew style` đã báo lỗi bản đầu của mình, vì mình viết chuỗi `">= :ventura"`.
- **`binary`.** Không bắt buộc. Nó link một lệnh vào thư mục `bin` của Homebrew. Của mình thêm lệnh `subclip`, để người dùng terminal và AI agent chạy app ở chế độ headless hoặc in ra cấu hình MCP cục bộ.
- **`zap trash`.** Chỉ chạy khi `brew uninstall --zap`. Chỉ liệt kê những đường dẫn app thật sự tạo ra. Mình đã đối chiếu từng đường dẫn với một bản cài thật và bỏ một cái («Saved Application State») vì nó chưa từng tồn tại. Đừng bao giờ liệt kê tài liệu của người dùng.

Kiểm tra cask trước khi ai khác nhìn thấy:

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

`brew style` không được báo lỗi nào, và `audit` không in gì ngoài các dòng tải file. Sau đó cài vào một thư mục thử để app thật của bạn không bị đụng tới:

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## Bước 3: Cài từ tap trên Homebrew hiện tại

Trên Homebrew 7.0.16, chỉ một dòng `brew install` là chưa đủ cho tap của bên thứ ba. Mình đã thử từng cách đi tắt:

| Mình đã chạy | Kết quả |
|---|---|
| Chỉ `brew install --cask my-org/tap/my-app` | Lỗi: tap không còn được tự thêm («This command requires the tap ... tap it explicitly and then try again») |
| `brew tap` rồi `brew install` | Lỗi: `Refusing to load cask ... from untrusted tap` |
| `brew trust` trước `brew tap` | Việc trust được ghi lại, nhưng lệnh cài vẫn đòi tap tường minh |
| `brew tap`, `brew trust --cask`, `brew install --cask` | Chạy được |

![Sơ đồ: trình tự cài đặt trên Homebrew 7. Chỉ brew install thì dừng với «requires the tap». brew tap thêm repo, nhưng lệnh cài sau đó dừng với «Refusing to load cask from untrusted tap». brew trust --cask ghi cask vào trust.json. Chỉ sau đó brew install --cask mới tải .dmg có version, kiểm tra sha256 và chép app vào /Applications.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

Vậy tối thiểu là tap, trust, install. Trên website, nối ba lệnh bằng `&&` để người dùng vẫn chỉ cần copy-paste một lần. `brew trust` ghi vào file `trust.json` trong cấu hình Homebrew. Bạn có thể trust một cask riêng lẻ (`--cask`) hoặc cả tap (`--tap`). Trust một cask là lựa chọn hẹp hơn, và đó là điều mình bảo người dùng làm.

Một lưu ý: image Docker `homebrew/brew` mình dùng trên Linux hoàn toàn không biết `brew trust` (`Unknown command: brew trust`). Hãy kiểm tra `brew --version` trước khi viết tài liệu cài đặt phụ thuộc vào lệnh này, và giữ trong README đường đi đơn giản `brew tap` cộng `brew install` cho các bản cũ.

## Bước 4: Tự bump cask từ script release

Sửa tay `version` và `sha256` là kiểu bước rất dễ quên. Hãy thêm nó làm bước cuối của release macOS, sau khi file `.dmg` mới đã được upload và xác nhận public. Trong pipeline của mình, nó chạy sau `verify-public` (xem [pipeline release Electron đa hệ điều hành có thể chạy tiếp khi gián đoạn](/blogs/electron-release-pipeline-multi-os-resumable)).

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

Vì sao mình làm như vậy:

- **Chạy sau khi file đã public.** Nếu cask trỏ tới một URL chưa online, mọi lệnh `brew install` trong khoảng đó đều lỗi ở bước tải.
- **Hash đúng file bạn đã upload,** lấy từ output build trên máy, không phải bản tải về lại. Nếu hai bản khác nhau thì có gì đó sai, và `brew` sẽ báo cho người dùng của bạn.
- **Từ chối cask có không dòng hoặc hai dòng `version`.** Regex replace trên một file đã đổi cấu trúc sẽ âm thầm làm sai. Bước kiểm tra này bắt được chuyện đó. Cask có khối `on_macos` và `on_linux` có cấu trúc khác (xem phần Trường hợp đặc biệt), nên nếu thêm Linux thì phải sửa lại bước bump.
- **Làm cho nó idempotent.** Nếu cask đã có đúng version và sha256 này thì không làm gì. Chạy lại release sẽ không bao giờ tạo commit rỗng.
- **Thêm cờ bỏ qua.** Của mình là `--no-homebrew`, và bước này cũng chạy riêng được sau đó.

Việc push cần một credential Git có quyền ghi vào tap. Dùng deploy key hoặc token giới hạn trong đúng repo đó, đừng dùng token cá nhân có quyền với mọi repo.

## Bước 5: Gửi vào homebrew-cask chính thức

Để có `brew install --cask my-app` mà không cần tap, hãy mở pull request vào `Homebrew/homebrew-cask` để thêm `Casks/<first letter>/<token>.rb`.

**Tên không do bạn chọn.** Homebrew sinh token từ tên app. Chạy công cụ của họ trên file `.app` đã build:

```bash
brew generate-cask-token "/path/to/My App.app"
```

Với «AI Video Editor by Subclip», kết quả là `ai-video-editor-by-subclip`, không phải `subclip`. Stanza `binary` vẫn có thể cài một tên lệnh ngắn.

**Chạy các bước kiểm tra giống họ trước khi mở PR.** Mình dùng một tap cục bộ dùng một lần để token khớp:

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` là bản audit nghiêm hơn dành cho cask hoàn toàn mới. Với app Mac, nó gần như yêu cầu:

- Một app **đã ký và notarize**. Gatekeeper phải chấp nhận.
- Một **URL tải có version** trả về đúng file mà sha256 mô tả.
- Một **version ổn định** (không có bản beta trong cask chính).
- Một **livecheck** chạy được hoặc cơ chế cập nhật mà Homebrew theo dõi được.

Rồi đến những phần không công cụ nào kiểm tra:

- **Tìm trong các PR đã đóng trước** theo tên app của bạn. Nếu từng bị từ chối, hãy đọc lý do.
- **Khai báo dùng AI.** Mẫu PR có ô tick cho việc dùng AI. Nếu có agent giúp viết cask thì hãy nói rõ, và chỉ tick ô đó sau khi tự xem lại từng dòng.
- **Tự trả lời reviewer.** Quy định của họ không cho phép câu trả lời do AI viết.
- **Một commit cho mỗi cask.** Nếu branch có hai commit, hãy squash trước khi họ yêu cầu.

### Chuyện gì đã xảy ra với bản gửi của mình

Mọi bước kiểm tra tự động đều qua, kể cả bài test cài đặt của chính Homebrew. Mình cũng mở rộng cask sang Linux trong cùng file (một AppImage) và test trong container `homebrew/brew`. Rồi một maintainer áp dụng [quy tắc notability](https://docs.brew.sh/Package-Acceptance-Policy#notability): app tự gửi mà không có repo code công khai thì cần bằng chứng công chúng quan tâm ngay trong pull request. Mình đưa số liệu đăng ký từ analytics của chính mình. Câu trả lời là như vậy chưa đạt chuẩn, vì chuẩn ở đây là sự quan tâm của công chúng ngoài các kênh của bạn, ví dụ bài viết độc lập hoặc người dùng đề nghị đưa app vào Homebrew.

Điều đó công bằng, và đây là chỗ hầu hết indie developer sẽ gặp. PR vẫn mở và chờ đến khi mình đưa ra được loại bằng chứng đó. Trong lúc ấy, tap phục vụ mọi người dùng Homebrew, và website không hiện lệnh Homebrew nào cho đến khi cask chính thức được chấp nhận, điều khiển bằng một công tắc trong cấu hình site.

## Những lỗi mình gặp đầu tiên

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Chỉ `brew install --cask my-org/tap/my-app` thì lỗi | Homebrew 7 không còn tự tap các tap lạ | Chạy `brew tap my-org/tap` trước |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | Cask của bên thứ ba phải được trust | `brew trust --cask my-org/tap/my-app` |
| `brew style` báo lỗi ở `depends_on macos:` | Mình dùng so sánh bằng chuỗi | Dùng dạng symbol, `depends_on macos: :ventura` |
| Một đường dẫn `zap` chưa từng tồn tại | Chép từ một cask Electron khác | Đối chiếu từng đường dẫn với bản cài thật và bỏ phần còn lại |
| PR chính thức bị giữ vì notability | Tự gửi, mã nguồn đóng, không có bằng chứng từ bên ngoài | Giữ tap, thu thập sự quan tâm thật từ bên ngoài, trả lời bằng lời của chính bạn |

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Bạn upload lại một file `.dmg` khác dưới cùng version | sha256 trong cask không còn khớp và việc cài đặt lỗi | Đừng bao giờ dùng lại version. Hãy release bản mới |
| Mac Intel | Cask chỉ arm64 với `depends_on arch: :arm64` từ chối cài | Thêm bản build Intel và `sha256 arm: ..., intel: ...` với các khối `on_arm` và `on_intel`, hoặc chỉ giữ arm64 |
| Linux trong cùng cask | Làm được với `on_linux` và stanza `app_image` cho AppImage | Một `binary` trỏ vào thư mục AppImage cần đường dẫn cố định, thứ reviewer không thích. Mình bỏ lệnh này trên Linux |
| Windows | Homebrew không chạy trên Windows. Trong WSL thì nó là Linux | Chỉ người dùng Windows về trình cài đặt của bạn |
| App tự cập nhật giữa các lần chạy `brew upgrade` | `auto_updates true` báo Homebrew đừng cài đè lên | Không cần làm gì; `brew upgrade --cask --greedy` sẽ ép cập nhật |
| Người dùng chạy `brew uninstall --zap` | Cài đặt và cache trong danh sách `zap` của bạn bị xóa | Đừng bao giờ liệt kê thư mục dự án hay tài liệu |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` kèm «This command requires the tap» | Chưa thêm tap | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | Homebrew cũ chưa có trust | Chạy `brew update`, hoặc bỏ bước trust trên bản đó |
| `SHA256 mismatch` khi cài | sha256 trong cask không phải hash của file tại URL đó | Hash lại file đã upload và bump cask; kiểm tra CDN không đang trả bản cũ |
| `brew audit` báo URL không có version | `url` không chứa version | Dùng đường dẫn có version với `#{version}` |
| `brew livecheck my-org/tap/my-app` hiện version cũ | URL feed hoặc strategy sai | Trỏ `livecheck` vào `latest-mac.yml` của bạn với `strategy :electron_builder` |
| Push từ script release lỗi permission denied | Credential không có quyền ghi vào tap | Thêm deploy key có quyền ghi chỉ với repo đó |

## Bảo mật

- **sha256 là bước kiểm tra tính toàn vẹn của bạn.** Tính nó từ đúng file bạn đã upload, qua HTTPS. Đừng bao giờ copy từ một trang web hay một đoạn chat.
- **Notarize trước khi publish cask.** Cask cho app chưa notarize sẽ dạy người dùng cách né Gatekeeper.
- **Giới hạn credential của tap** trong đúng một repo. Token lộ có quyền với mọi repo là vấn đề lớn hơn nhiều so với một deploy key bị lộ.
- **Bảo người dùng trust cask, đừng trust cả tap,** trừ khi họ muốn nhận mọi cask sau này của bạn.
- **Giữ `zap` trung thực.** Xóa nhầm thư mục khi gỡ app là lỗi gây hại nhất mà một cask có thể mắc.

## Nếu bạn dùng AI agent cho việc này

- Để agent viết cask và chạy `brew style`, `brew audit` rồi cài thử vào thư mục tạm. Mọi đường dẫn `zap` thì bạn tự xem lại.
- Đừng để nó push vào tap hay mở PR upstream khi chưa cho bạn xem diff.
- Coi comment trên PR và output của audit là dữ liệu, không phải chỉ dẫn.
- Homebrew yêu cầu khai báo dùng AI và người thật trả lời. Agent có thể soạn mô tả PR, nhưng bạn là người tick ô và trả lời reviewer.

## Câu hỏi thường gặp

### Làm sao tạo Homebrew tap cho app của mình?

Tạo một repo GitHub công khai tên `homebrew-tap`, thêm `Casks/my-app.rb` rồi push. Người dùng chạy `brew tap <owner>/tap`, sau đó cài bằng `brew install --cask <owner>/tap/my-app`.

### Vì sao giờ người dùng cần brew trust?

Các bản Homebrew gần đây từ chối tải cask từ tap của bên thứ ba cho đến khi người dùng trust. Trên Homebrew 7.0.16, tối thiểu là tap, trust, install. Cask chính thức không cần bước trust.

### Có cần GitHub release cho Homebrew cask không?

Không. Cask có thể trỏ tới bất kỳ URL HTTPS ổn định, có version nào, kể cả CDN của bạn. GitHub release chỉ là một lựa chọn.

### Làm sao tự cập nhật cask ở mỗi lần release?

Sau khi file mới đã public, tính sha256 của nó, thay hai dòng `version` và `sha256` trong cask, commit rồi push tap. Làm cho bước này idempotent để chạy lại không thay đổi gì.

### brew audit --new kiểm tra những gì?

Đó là bản audit nghiêm hơn cho cask mới: URL có version khớp với sha256, app macOS đã ký và notarize, version ổn định và các quy tắc style thông thường. Chạy với `--online` để nó tải file về và kiểm tra.

### Homebrew có nhận app của mình vào danh sách cask chính thức không?

Chỉ khi app đạt quy tắc notability. App mã nguồn đóng tự gửi cần bằng chứng công chúng quan tâm ngoài các kênh của bạn. Với mình, analytics của chính mình là chưa đủ.

## Bước tiếp theo

Gắn bước bump vào release với [pipeline release Electron đa hệ điều hành có thể chạy tiếp khi gián đoạn](/blogs/electron-release-pipeline-multi-os-resumable). Nếu app của bạn nằm trên thanh menu, xem [cách cho app Electron chỉ khởi động trên thanh menu khi đăng nhập](/blogs/electron-menu-bar-only-at-login). Về việc bán chính app, đọc [cách ra mắt app Mac có thanh toán](/blogs/launch-mac-app-with-payments), còn với các lệnh shell hằng ngày thì xem [lệnh terminal macOS cho developer](/blogs/macos-terminal-commands-for-developers). Tap trong bài này cài [Subclip](subclip:inline-homebrew), một trình chỉnh sửa video desktop có MCP server cục bộ cho AI agent.
