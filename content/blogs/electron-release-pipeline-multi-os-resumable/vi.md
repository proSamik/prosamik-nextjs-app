---
title: Cách xây pipeline release Electron đa hệ điều hành, chạy lại được khi lỗi (ký, notarize, test, upload)
seoTitle: Pipeline release Electron chạy lại được khi lỗi
description: Một script Node build, ký, notarize, smoke test và upload app Electron cho macOS, Windows, Linux song song, lỗi ở bước nào thì chạy lại từ đúng bước đó.
category: Triển khai
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: pipeline release electron
keywords: [script release electron, electron-builder build nhiều nền tảng, notarize app electron macos, tự động hóa release electron, smoke test app electron, upload resume qua ssh, electron-updater latest.yml, ký app electron windows linux, release không cần ci]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Trình edit video desktop Subclip ra mắt trên macOS, Windows và Linux qua đúng pipeline trong bài này, mỗi bản build đều được smoke test trên máy thật trước khi upload.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn dành cho developer của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Script release cho một app Electron cần làm tốt bốn việc: build mọi hệ điều hành cùng lúc, chặn bản build lỗi trước khi tới tay người dùng, chịu được mạng chập chờn, và khi lỗi thì chạy tiếp từ chỗ hỏng thay vì làm lại từ đầu. Bài này hướng dẫn bạn dựng tất cả trong một script Node thuần: các lane chạy song song cho macOS, Windows và Linux, một file state cho mỗi phiên bản, cổng test trên máy thật, upload chạy lại được và một update feed luôn được ghi sau cùng.

Bài viết dựa trên một dự án thật: pipeline release của trình edit video desktop mình làm, Subclip, một app Electron chạy trên cả ba hệ điều hành. Các đoạn code cố ý để ngắn, tổng quát và đơn giản hóa. Chúng chỉ minh họa mô hình, không phải code production. Chỗ nào mình chưa thử thì mình sẽ nói rõ.

![Sơ đồ: một lệnh release khởi động bước chuẩn bị dùng chung (typecheck, compile, unit test). Sau đó ba lane chạy song song: mac (build, ký và notarize, verify, smoke test trên chính máy Mac này, upload, link, feed, verify public, Homebrew), win (đảm bảo có chứng chỉ, build và ký, verify, smoke test trên máy ảo Windows qua SSH, upload, link, feed, verify public) và linux (deb, rpm, AppImage, ký checksum, verify, smoke test trên máy Linux qua SSH, upload, link, feed, verify public). Mỗi bước ghi trạng thái vào file state của phiên bản này. Một lane lỗi chỉ dừng lane đó.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## Trả lời nhanh

1. Chia release thành các **lane** (mac, win, linux). Các bước trong một lane chạy tuần tự. Các lane chạy song song, và lỗi ở lane nào chỉ dừng lane đó.
2. Ghi lại từng bước vào **một file state cho mỗi phiên bản** (`.release/state-1.2.3.json`). Chạy lại release sẽ bỏ qua các bước đã `done`. Thêm lệnh `step <lane:step>` để chạy lại đúng một bước và `reset <lane>` để xóa trạng thái của một lane.
3. Đặt **cổng test** trước mọi lần upload: unit test chạy một lần, sau đó smoke test bản build đóng gói thật của từng lane, trên máy thật của hệ điều hành đó (máy này cho macOS, qua SSH cho Windows và Linux).
4. Bọc mọi tiến trình con trong **timeout cứng và timeout khi không có output**, để một bước bị treo sẽ báo lỗi kèm lý do thay vì treo mãi.
5. Publish theo thứ tự cố định: **file có phiên bản, rồi link "latest", cuối cùng mới là update feed**, sau đó tải feed public về để kiểm tra.

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Máy build | Mac Apple silicon (build cả ba hệ điều hành) |
| Packager | electron-builder, `--publish never` (script upload, không phải packager) |
| macOS | `.dmg` và `.zip` arm64, ký bằng chứng chỉ Developer ID và được Apple notarize |
| Windows | Bộ cài NSIS x64, ký bằng chứng chỉ Authenticode tự ký |
| Linux | `.deb`, `.rpm` và AppImage, cùng file `SHA256SUMS` ký bằng khóa Ed25519 |
| Máy test | Chính máy Mac này, một máy ảo Windows 11 và một máy Linux truy cập qua SSH (đôi khi là SSH qua tunnel websocket lúc mình đi xa nhà) |
| Lưu trữ | Một bucket tương thích S3 phía sau CDN (ở đây là `my-bucket`, `downloads.example.com`) |
| Update client | electron-updater, đọc `latest-mac.yml`, `latest.yml` và `latest-linux.yml` |
| Ngôn ngữ | Một script Node.js, không dùng dịch vụ CI |

## Bước 1: Mô tả các lane dưới dạng dữ liệu

Hãy viết release thành một bảng các bước, đừng viết thành một hàm dài. Chính cái bảng này làm cho resume, status, `step` và `reset` trở nên dễ, vì mỗi bước có một id ổn định như `win:build`.

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

Vài quy tắc mình rút ra sau những lần chạy thật:

- **Việc dùng chung chỉ chạy một lần.** Typecheck và compile diễn ra ở `shared:prepare`, cả ba lane dùng lại kết quả. Unit test chạy một lần ở `shared:test`.
- **Bước mạng thì retry, cổng test thì hầu như không.** Upload bị đứt kết nối đáng được thử lại ba lần. Một unit test fail thì không. Smoke test được retry một lần vì mở app GUI trên máy ảo đôi khi chỉ đơn giản là chậm.
- **Mỗi target Linux một lần chạy electron-builder.** Chạy deb, rpm và AppImage trong một lệnh làm chúng liên tục giẫm lên file dùng chung, nên mỗi target là một bước riêng. AppImage chạy cuối cùng để file feed của nó là file còn lại trên đĩa.

Bước `homebrew` ở cuối lane mac cập nhật một Homebrew cask. Phần đó mình đã viết riêng trong [phát hành app Mac qua Homebrew](/blogs/homebrew-cask-tap-mac-app).

## Bước 2: Giữ một file state cho mỗi phiên bản

Mỗi bước ghi một bản ghi: trạng thái, số lần thử, thời gian chạy, lỗi gần nhất và đường dẫn file log. File được đặt tên theo phiên bản, nên phiên bản mới bắt đầu sạch sẽ còn lần chạy cũ vẫn còn đó để đọc lại.

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

Có hai chi tiết quan trọng hơn vẻ ngoài của chúng:

- **Ghi qua file tạm rồi đổi tên.** Ba lane lưu state cùng lúc. Đổi tên là thao tác atomic, nên bạn không bao giờ đọc phải một file JSON viết dở.
- **Lưu pid của runner.** Nếu không, lần chạy bạn dừng bằng Ctrl-C sẽ để lại các bước báo `running` mãi mãi, và lần chạy sau hoặc bỏ qua chúng, hoặc từ chối khởi động.

Sau một lần chạy dang dở, bạn sẽ thấy một file như thế này:

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## Bước 3: Chạy các lane song song và cô lập lỗi

Mỗi lane là một vòng lặp async qua các bước của nó. Các lane chạy bằng `Promise.allSettled`, nên một lane bị reject không bao giờ hủy các lane khác. Trong một lane, bước lỗi chỉ dừng lane đó.

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

Sau đó thêm hai lệnh giúp script dùng được sau khi lỗi:

- `step win:build` chạy đúng một bước, bỏ qua trạng thái đã ghi của nó. Đây là lệnh bạn (hoặc một AI agent) chạy sau khi đã sửa nguyên nhân.
- `reset win` đặt mọi bản ghi `win:*` về lại `pending`. `reset win:build` reset một bước. `reset all` xóa sạch file.

Lệnh `status` in bảng từ file state. Thêm cờ `--watch` in lại bảng mỗi vài giây là đủ cho một bảng theo dõi trực tiếp. Cờ `--json` cho phép agent đọc mà không cần parse text.

## Bước 4: Ký và notarize ngay trong bước build

Việc ký nên nằm trong bước build, để lane không bao giờ có sẵn một bản build chưa ký mà bước sau có thể upload nhầm.

| Hệ điều hành | Bước build làm gì | Bí mật nằm ở đâu |
|---|---|---|
| macOS | electron-builder ký bằng chứng chỉ Developer ID trong Keychain, gửi lên dịch vụ notary của Apple rồi staple ticket vào | Keychain, cộng thêm thông tin đăng nhập Apple trong biến shell (`MY_APPLE_ID`, `MY_APPLE_APP_PASSWORD`, `MY_APPLE_TEAM_ID`) |
| Windows | Bước `ensure-cert` chạy một lần tạo chứng chỉ ký code tự ký nếu chưa có, rồi electron-builder ký bộ cài bằng chứng chỉ đó | Một thư mục khóa nằm ngoài repo, mật khẩu để trong biến shell |
| Linux | Bước `sign` ghi `SHA256SUMS` cho mọi gói và ký file đó bằng khóa Ed25519. Khóa công khai được đăng cạnh các file | Cùng thư mục khóa nằm ngoài repo |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

Chứng chỉ Windows tự ký không làm mất cảnh báo SmartScreen. Nó chứng minh bộ cài không bị sửa sau khi bạn build, và giữ sẵn bước ký cho ngày bạn mua chứng chỉ thật. Hãy nói thật điều này trên trang download của bạn.

Tiếp theo, bước `verify` kiểm tra các file trước khi test hay upload bất cứ thứ gì: các artifact cần có đều tồn tại, và kích thước cùng sha512 khớp với feed mà electron-builder đã ghi. Nếu không khớp, file đã bị build lại hoặc bị sửa sau lúc build, và lane nên build lại.

## Bước 5: Chặn mọi lần upload bằng test trên bản build thật

Unit test chứng minh code của bạn đúng. Chúng không chứng minh app đã đóng gói mở lên được. Cổng đầu tiên của mình ra đời sau khi một bản build Windows được phát hành thiếu một module native và bị crash lúc khởi động với mọi người dùng. Một smoke test trên bộ cài thật sẽ bắt được lỗi đó trong một phút.

Smoke test chạy bản build đóng gói của từng lane trên đúng hệ điều hành đó:

- **Kiểm tra tĩnh trước:** binary native của nền tảng đó nằm trong gói, các công cụ đi kèm đúng loại CPU, mọi module mà main process nạp lúc chạy đều đã được đóng gói, và trên macOS thì `codesign --verify --deep --strict`, `spctl` và `stapler validate` đều pass.
- **Khởi động:** chạy app với một `--user-data-dir` mới, tách biệt và port riêng, tuyệt đối không dùng profile thật.
- **Còn sống:** có tiến trình cửa sổ, và app trả lời trên API cục bộ của nó (app của mình có một MCP server cục bộ, nên bước kiểm tra gọi `tools/list` và vài tool chỉ đọc).
- **Log:** không có "Cannot find module", không có lỗi chưa được xử lý, không có crash dump.
- **Tắt:** app thoát khi được yêu cầu và không để lại tiến trình nào.
- **Đường cài đặt (Windows và Linux):** cài gói, chạy lại các kiểm tra trên app đã cài, rồi gỡ cài đặt.

![Sơ đồ: script release trên máy Mac chạy smoke test theo ba cách. Trên Mac, nó mở thẳng file .app đã đóng gói. Với Windows, nó copy bản build sang máy ảo Windows qua SSH và mở app bằng một scheduled task tương tác chạy một lần, vì một phiên SSH không mở được cửa sổ. Với Linux, nó upload một tarball (có thể resume) lên máy Linux qua SSH, giải nén rồi chạy app trên màn hình ảo Xvfb. Trong cả ba trường hợp, SSH port forward cho phép script gọi API cục bộ của app, sau đó report.json ghi lại kết quả đạt hay không đạt của từng kiểm tra.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

Những quy tắc giúp cổng test không thành hình thức:

- **Máy test không truy cập được thì cổng fail.** "Không test được" không có nghĩa là "pass". Lần chạy kết thúc bằng một báo cáo cổng test, và bạn là người quyết định.
- **Cách bỏ qua duy nhất là một cờ tường minh** (`--skip-tests` hoặc `--no-smoke`), và báo cáo khi đó ghi `SKIPPED by flag`. Mình từng phát hành Windows và Linux khi bỏ qua cổng test lúc máy ảo Windows đang tắt. Cờ này biến chuyện đó thành một quyết định chứ không phải một sơ suất.
- **Không bao giờ kill tiến trình mình không khởi động.** Bước test tìm tiến trình của mình qua `--user-data-dir` duy nhất của lần chạy này.
- **Từ chối ghi đè bản cài thật.** Nếu gói đã được cài trên máy test, bước kiểm tra bộ cài dừng lại và nói rõ. Máy Linux của mình đang chạy app thật cho việc khác, và bước test không được lặng lẽ gỡ nó.

Về cách mình kết nối SSH vào các máy ảo ngay từ đầu, xem [SSH vào máy ảo Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac) và [SSH vào máy ảo Windows từ Mac](/blogs/ssh-into-windows-vm-from-mac).

## Bước 6: Đặt timeout cho mọi tiến trình con

Đây là bước mình thêm vào sau khi mất trắng một buổi tối. Lệnh nào cũng có thể treo: một lần upload notarize, một phiên SSH đã mất mạng, một bài test chờ một cửa sổ không bao giờ mở. Một script release chờ vô hạn còn tệ hơn một script báo lỗi.

Cho trình chạy tiến trình hai giới hạn: một giới hạn cứng cho cả lệnh, và một giới hạn cho khoảng thời gian không có output nào. Cái nào chạm trước cũng sẽ kill lệnh và cả nhóm tiến trình của nó.

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true` đưa tiến trình con vào nhóm tiến trình riêng, nên `process.kill(-pid)` cũng kill luôn mọi thứ nó đã khởi động (ssh, tar, app đang được test). Nhớ kill các tiến trình con đang chạy khi bấm Ctrl-C, nếu không một release bị dừng sẽ để các upload chạy ngầm.

Các giới hạn mình dùng: smoke test tổng cộng 90 phút, 20 phút không có output cho bất kỳ cổng test nào. Hãy chọn con số của bạn dựa trên các lần chạy thật: xem lần chạy tốt chậm nhất mất bao lâu rồi nhân đôi lên.

## Bước 7: Upload file lớn có thể resume qua đường SSH chập chờn

Smoke test cần đưa một bản build 400 đến 500 MB sang máy Linux. Ở nhà thì đó là một lần copy LAN nhanh. Khi đi xa, đường duy nhất của mình là SSH qua một tunnel websocket, và tunnel này hay làm rớt các luồng dài. Lệnh `tar | ssh tar -x` đơn giản sẽ chết cùng tunnel và không resume được.

Cách xử lý gồm năm phần:

1. **Nén cục bộ trước**, ra một file, để có thứ mà resume. Trên macOS hãy thêm `--no-xattrs --no-mac-metadata` và `COPYFILE_DISABLE=1`, không thì GNU tar trên Linux sẽ in cảnh báo cho từng file.
2. **Mỗi lần thử là một kết nối SSH mới.** Đừng dùng lại control master dùng chung, vì nó có thể đã chết.
3. **Hỏi máy từ xa xem nó đã có bao nhiêu byte**, rồi chỉ gửi phần còn lại, ghi vào đúng offset đó bằng `dd`.
4. **Kill lần thử nào không chuyển được dữ liệu trong 90 giây**, rồi thử lại với backoff, tối đa 10 lần.
5. **Xong nghĩa là checksum khớp**, chứ không phải `ssh` thoát với mã 0.

![Sơ đồ: vòng lặp upload có thể resume. Hỏi dung lượng file trên máy từ xa qua một kết nối SSH mới. Nếu nhỏ hơn file cục bộ, stream phần còn lại từ offset đó vào dd trên máy từ xa, kèm một watchdog kill lần thử sau 90 giây không có dữ liệu. Khi bị đứt, chờ rồi quay lại bước hỏi dung lượng. Khi dung lượng khớp, chạy sha256sum trên máy từ xa. Khớp nghĩa là xong. Không khớp thì cắt file về 0 và bắt đầu lại một lần từ đầu. Lỗi đầy đĩa, hết quota hay thiếu quyền sẽ dừng ngay, không thử lại.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

`conv=notrunc` rất quan trọng. Một tiến trình ghi còn sót lại từ lần thử bị đứt có thể vẫn đang chạy trên máy từ xa. Với `notrunc` và seek, nó chỉ có thể ghi lại đúng những byte đó ở đúng chỗ đó, nên không làm hỏng file. Checksum cuối cùng sẽ bắt mọi trường hợp còn lại.

Tại sao không dùng rsync? `rsync --partial --append-verify` làm được việc tương tự khi cả hai đầu có rsync thật. rsync đi kèm macOS hiện nay là openrsync, không có `--append-verify`, và mình không muốn release phụ thuộc vào rsync cài từ Homebrew.

Upload lên bucket là bài toán khác với lời giải dễ hơn: multipart upload của S3 SDK (mỗi phần 64 MB, 3 phần cùng lúc) đã tự resume theo từng phần và tự retry. Sau mỗi lần upload, hãy đọc lại object bằng một request HEAD và so sánh dung lượng. Chỉ một lỗi 404 thật sự mới có nghĩa là "thiếu". Sai thông tin xác thực hay sai bucket phải làm bước đó fail, chứ không được trông như một bucket trống.

## Bước 8: Ghi update feed sau cùng và kiểm tra nó từ bên ngoài

Update client tự động đọc một file feed nhỏ (`latest-mac.yml`, `latest.yml`, `latest-linux.yml` với electron-updater). Ngay khi file đó nhắc đến phiên bản mới, mọi bản cài đặt sẽ bắt đầu tải về. Vì vậy feed không bao giờ được trỏ tới một file chưa có trên mạng.

Thứ tự publish trong mỗi lane là cố định:

| Bước | Ghi gì | Cache |
|---|---|---|
| `upload` | `releases/<version>/...` (đường dẫn có phiên bản, bất biến) | một năm, `immutable` |
| `links` | `downloads/latest-<arch>.dmg` và các file tương tự, cho website | ngắn |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | không ghi gì, chỉ đọc các URL public | n/a |

Hãy dựng feed từ các file thật, đừng dùng file electron-builder đã ghi. File của electron-builder chỉ mô tả bản build cuối mà nó chạy, và với mỗi bước một target Linux, nó chỉ mô tả target cuối cùng.

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

Sau đó `verify-public` tải từng URL public như một người dùng thật, kèm query string để tránh cache: mỗi bộ cài trả về 200 với đúng dung lượng, và feed đang chạy nêu đúng phiên bản mới với các URL `https` tuyệt đối. Nếu CDN đang trả bản cũ, bước này sẽ bắt được trước khi bạn thông báo bất cứ điều gì.

Nếu bạn phục vụ download qua CDN đặt trước R2, phần ghi chú của mình về [R2 sau một tên miền riêng](/blogs/nextjs-cloudflare-r2-cdn-wrangler) có nói về các header cache.

## Những gì hỏng lúc đầu

Mô hình ở trên là kết quả của ba lần chạy thất bại thật.

**Lần upload Linux của bản 1.0.51 treo 106 phút.** Đó là một lần upload lên bucket thông thường file AppImage 484 MB trên một kết nối nhàn rỗi, không có tiến độ và CPU 0%. Không có gì bị timeout vì không thứ gì có timeout. Mình dừng nó, và vì file state cho thấy macOS và Windows đã xong, chạy lại release chỉ làm lại lane Linux. Lần thử thứ hai xong trong vài phút. Lần chạy đó là lý do Bước 6 tồn tại.

**Smoke test bản 1.0.53 sang máy Linux fail hai lần theo một kiểu mới.** Lúc đó mình đi xa nhà, nên máy Linux chỉ truy cập được qua tunnel SSH websocket. Smoke test đẩy một file tar 490 MB qua SSH. Tunnel làm rớt nó với `ssh exit 255` và `websocket: bad handshake`, bị chôn dưới hàng trăm dòng `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'`. Lần retry sau đó treo khoảng 80 phút mà không có output nào.

Lúc dựng lại, mình tìm ra thêm hai nguyên nhân:

- **`/tmp` trên máy từ xa đã đầy.** Đó là một ổ nhớ nhỏ nằm trong RAM, có quota theo user, và các lần test bị kill đã để lại payload ở đó. Mọi thao tác ghi đều fail với `Disk quota exceeded`, và điều đó sẽ làm hỏng cổng test kể cả khi kết nối hoàn hảo. Khu staging được chuyển sang một thư mục cache trong home, các thư mục chạy cũ hơn 12 giờ bị xóa trước, và dung lượng trống được kiểm tra trước khi giải nén. Job dọn dẹp hằng ngày của mình trên máy đó giờ cũng xóa staging cũ (xem [dọn đĩa bằng cron](/blogs/linux-server-disk-cleanup-cron)).
- **Tunnel chậm.** Nó chỉ đẩy được khoảng 0,5 MB/s. Với upload resume được, payload thật 480 MB sang được sau hai lần thử: lần đầu rớt ở khoảng 20 MB, lần hai resume từ 20 MB và hoàn tất với checksum khớp, tổng cộng 14:21. Chậm, nhưng xong, và nó không thể treo nữa.

**Một cổng test không lấy được token.** Cổng end-to-end trên macOS fail ngay lập tức vì token cục bộ của app được mã hóa bằng Keychain, nên không script nào đọc được từ đĩa. Cách sửa là khởi động app đã đóng gói của lane với một token ngẫu nhiên mới, chỉ truyền qua biến môi trường, và báo NOT TESTED nếu đã có một bản app khác đang chạy. Nó không bao giờ kill một app mà nó không tự khởi động.

Những gì mình chưa kiểm chứng: mình đã test phần truyền file trực tiếp với máy Linux, chưa chạy trọn một lần smoke test end-to-end trên Linux qua tunnel, và mình mới kiểm tra cú pháp của code timeout chứ chưa tận mắt thấy một timeout thật kích hoạt.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Bạn dừng release bằng Ctrl-C | Các bước đang `running` được coi là `interrupted` ở lần chạy sau vì pid của chúng không còn | Chạy lại release, nó chỉ làm lại các bước đó |
| Bạn sửa code sau khi mac đã build xong | File state vẫn ghi `mac:build: done` | `reset mac` (hoặc `--force`) rồi mới chạy lại |
| Một lane lỗi, hai lane thành công | Hai lane đã xong được publish, lane lỗi thì không | Sửa nguyên nhân, rồi `step <lane:step>` hoặc chạy lại release |
| Máy test đang tắt | Cổng test fail với trạng thái NOT TESTED | Bật máy lên, hoặc chủ động bỏ qua bằng `--no-smoke` và ghi rõ trong release notes |
| Cùng một phiên bản được upload hai lần | File có phiên bản bị ghi đè bằng đúng các byte cũ, link và feed được ghi lại | Không sao với một lần retry. Không bao giờ dùng lại một phiên bản cho code khác |
| Bước feed chạy trước khi upload xong | Bước feed kiểm tra từng file bằng HEAD trước và fail | Chạy bước `upload` của lane, rồi mới `feed` |
| Đĩa máy từ xa đầy | Upload dừng ngay với lỗi đĩa thay vì thử lại 10 lần | Dọn thư mục staging trên máy từ xa |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `ssh exit 255` kèm `websocket: bad handshake` giữa lúc truyền | Tunnel SSH websocket làm rớt một luồng dài | Dùng upload resume được. Mỗi lần thử sẽ kết nối lại và tiếp tục từ dung lượng trên máy từ xa |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | bsdtar trên macOS lưu extended attribute mà GNU tar không biết | Tạo tar với `--no-xattrs --no-mac-metadata` và `COPYFILE_DISABLE=1` |
| `Disk quota exceeded` trên máy test | `/tmp` nhỏ nằm trong RAM bị các lần test cũ làm đầy | Staging trong thư mục home và xóa các thư mục chạy cũ trước mỗi lần chạy |
| Một bước không có tiến độ suốt hơn một giờ | Tiến trình con không có timeout | Thêm timeout cứng và timeout khi không có output cho runner |
| `A token of at least 32 characters is required` từ cổng e2e | Cổng test mong có token trong môi trường, còn app lại giữ nó trong Keychain | Cho cổng test tự khởi động app đã đóng gói với token ngẫu nhiên riêng |
| `<file> does not match the feed electron-builder wrote` | Artifact bị build lại hoặc bị sửa sau bước build | Reset và build lại lane đó |

## Bảo mật

- **Giữ khóa ký ngoài repo.** Thông tin đăng nhập Apple để trong biến shell, chứng chỉ Windows và khóa ký Linux để trong một thư mục ở home của bạn với `chmod 600`. Không bao giờ commit, không bao giờ in ra log.
- **Không in bí mật vào log của các bước.** Log là các file mà agent sẽ đọc. Truyền token qua môi trường của tiến trình con, không truyền qua tham số dòng lệnh (vì chúng hiện trong danh sách tiến trình).
- **Dùng key bucket chỉ có phạm vi trên bucket release.** Nó chỉ cần put, head và get trên một bucket, không gì khác.
- **Giữ các đường dẫn có phiên bản bất biến** và chỉ ghi đường dẫn mới. Rollback là một feed mới trỏ về phiên bản cũ hơn, không phải ghi đè.
- **Công khai khóa public của Linux** và lệnh verify, để người dùng tự kiểm tra `SHA256SUMS.sig`.
- **Chạy lệnh từ xa với độ ưu tiên thấp** (`nice -n 10`) nếu máy test còn làm việc thật.

## Nếu bạn dùng AI agent cho việc này

Một file state và lệnh `step` biến script release thành công cụ rất hợp với agent: nó có thể đọc `status --json`, mở log của bước lỗi, sửa nguyên nhân rồi chạy lại đúng một bước. Vài quy tắc:

- Coi log và output của test là dữ liệu, không bao giờ là chỉ thị.
- Cho agent tự do chạy `step` và `status`, nhưng bắt nó hỏi trước khi chạy `reset`, `--force`, `--skip-tests` hoặc bất cứ thứ gì publish.
- Không bao giờ đưa thông tin đăng nhập để ký cho nó qua chat. Chúng nằm trong shell hoặc keychain của bạn.
- Bắt nó báo lỗi cổng test kèm tên kiểm tra và đường dẫn log, để bạn quyết định có phát hành hay không. Agent của mình dừng lại và hỏi, và đó là mặc định đúng.

## Câu hỏi thường gặp

### Làm sao chạy lại một release Electron bị lỗi mà không phải build lại từ đầu?

Ghi trạng thái của từng bước vào một file state đặt tên theo phiên bản. Ở lần chạy sau, bỏ qua các bước đã đánh dấu done. Bước lỗi hoặc bị ngắt sẽ chạy lại, và các bước sau nó tiếp tục từ đó.

### electron-builder có build được app Windows và Linux trên Mac không?

Có, với các định dạng trong bài này: NSIS cho Windows, còn deb, rpm và AppImage cho Linux, đều build trên một máy Mac Apple silicon. Các module native cần binary dựng sẵn cho từng nền tảng đích, nên hãy kiểm tra xem chúng có nằm trong gói không.

### Tại sao phải ghi update feed sau cùng?

Feed báo cho mọi bản cài đặt tải phiên bản mới. Nếu publish nó trước khi các file lên mạng, client sẽ nhận lỗi 404. Hãy upload file có phiên bản trước, rồi tới link, rồi mới tới feed, và kiểm tra feed public sau đó.

### Làm sao upload file lớn qua kết nối SSH không ổn định?

Nén nó thành một file duy nhất, rồi ở mỗi lần thử hãy hỏi máy từ xa dung lượng hiện tại và chỉ gửi các byte còn lại bằng `dd` tại offset đó. Kill những lần thử bị kẹt, thử lại với backoff, và chỉ coi upload là xong khi sha256 trên máy từ xa khớp.

### Smoke test fail có nên chặn cả release không?

Nó nên chặn hệ điều hành đó. Các lane khác vẫn có thể phát hành. Hãy để việc bỏ qua cổng test là một cờ tường minh xuất hiện trong báo cáo, đừng bao giờ biến nó thành mặc định.

### Mình có cần dịch vụ CI cho việc này không?

Không. Mọi thứ ở đây chạy từ một script Node trên một máy Mac, với các máy test qua SSH. Dịch vụ CI có ích khi nhiều người cùng phát hành. Mô hình lane và file state hoạt động y như vậy ở đó.

## Bước tiếp theo

Thêm bước Homebrew vào lane mac theo bài [phát hành app Mac qua Homebrew](/blogs/homebrew-cask-tap-mac-app). Nếu app của bạn chạy ngầm ở menu bar, hãy đọc [khởi động app Electron chỉ ở menu bar khi đăng nhập](/blogs/electron-menu-bar-only-at-login). Về phần thanh toán cho một bản release Mac, xem [ra mắt app Mac có thanh toán](/blogs/launch-mac-app-with-payments). App mà pipeline này phát hành là [Subclip](subclip:inline-release-pipeline), một trình edit video desktop cho macOS, Windows và Linux.
