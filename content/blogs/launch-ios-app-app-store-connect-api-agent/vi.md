---
title: Tự động hóa App Store Connect bằng REST API và script cho AI agent
seoTitle: Tự động hóa App Store Connect bằng API
description: Dùng App Store Connect API với một script Node ngắn và file hướng dẫn để AI agent kiểm tra build và trạng thái TestFlight mà không cần MCP server.
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: app store connect api
keywords: [app store connect api, jwt app store connect, tự động hóa testflight, ai agent app store, script node app store, api key app store]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện để bạn cho xem quy trình release tự động trong một clip ngắn.
rankizzBlurb: Rankizz theo dõi landing page của app xếp hạng thế nào và được AI search trích dẫn ra sao sau mỗi lần release.
---

Apple không có MCP server chính thức cho App Store Connect, nhưng App Store Connect API là một REST API bình thường. Vậy là đủ: nhờ AI agent viết một script `.mjs` ngắn để ký token và gọi các endpoint bạn cần, để phần hướng dẫn trong một file Markdown, rồi dùng lại cả hai cho mọi lần release. Bài này mình chỉ cách thiết lập sao cho an toàn.

![Sơ đồ: một AI agent đọc quy tắc trong docs/app-store-connect.md rồi chạy scripts/asc.mjs. Script đọc các biến môi trường MY_ASC_* và file key .p8 để ngoài repo, ký một JWT ES256 có hạn 10 phút và gửi nó dưới dạng Bearer JWT tới App Store Connect REST API, API trả về JSON. Các lệnh chỉ đọc là apps, builds và testflight-groups. Lệnh ghi được thêm từng cái một, kèm cờ xác nhận.](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## Trả lời nhanh

Tạo API key cấp team trong App Store Connect, để file private key ngoài repo, nhờ agent viết script tạo JWT sống ngắn và chỉ gọi các endpoint chỉ đọc trước. Các thao tác ghi thì thêm từng cái một, kèm cờ xác nhận.

## Cách xác thực hoạt động

API dùng JSON Web Token ký bằng private key. Bạn cần ba giá trị từ App Store Connect: **Issuer ID**, **Key ID** và file private key `.p8` đã tải về. Apple chỉ cho tải key một lần, nên hãy cất cẩn thận. Token được ký bằng ES256 và phải sống ngắn (theo tài liệu của Apple, tối đa khoảng 20 phút).

| Giá trị | Lưu ở đâu |
| --- | --- |
| Issuer ID | Biến môi trường `MY_ASC_ISSUER` |
| Key ID | Biến môi trường `MY_ASC_KEY_ID` |
| Private key | Đường dẫn file trong `MY_ASC_KEY_PATH`, nằm ngoài repo |

Đừng bao giờ dán các giá trị này vào chat với agent. Script sẽ đọc chúng từ môi trường.

## Bước 1: tạo key với quyền tối thiểu

Trong App Store Connect, mở **Users and Access**, rồi **Integrations**, và tạo một API key. Chọn role thấp nhất vẫn đủ cho việc của bạn. Chỉ để đọc trạng thái build và app thì role giới hạn là đủ. Chỉ dùng role rộng hơn nếu bạn sẽ upload hoặc submit qua API, và nhớ thu hồi những key không dùng nữa.

## Bước 2: nhờ agent viết script

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## Bước 3: khung của script

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

Hãy đối chiếu tên field và endpoint với tài liệu hiện tại của Apple, vì agent có thể nhớ API đã cũ.

## Bước 4: nên tự động hóa những gì

| Việc | Rủi ro | Lời khuyên |
| --- | --- | --- |
| Liệt kê app và build | Thấp | Bắt đầu từ đây |
| Kiểm tra trạng thái build trên TestFlight | Thấp | Rất hợp để check hằng ngày |
| Thêm tester vào một group | Trung bình | Bắt buộc xác nhận |
| Cập nhật metadata và "What's New" | Trung bình | Chạy dry-run trước |
| Submit để review hoặc release | Cao | Cứ làm thủ công cho đến khi bạn tin script |

File binary thường được upload bằng Xcode hoặc công cụ dòng lệnh của Apple, không phải bằng script này.

## Bước 5: file tài liệu

Ghi lại các lệnh, quy tắc an toàn ("không bao giờ submit nếu mình chưa đồng ý") và nơi lấy các biến môi trường. Cho file hướng dẫn của agent trỏ tới nó để phiên làm việc nào cũng bắt đầu với đủ thông tin. Mẫu chung có trong [bài về script wrapper](/blogs/ai-agent-api-wrapper-script-no-mcp).

## Xử lý lỗi

| Triệu chứng | Nguyên nhân có thể | Cách xử lý |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Sai issuer, key ID hoặc token hết hạn | Kiểm tra lại các giá trị và thời hạn token |
| `403 FORBIDDEN` | Role của key thiếu quyền | Dùng role bao được endpoint đó |
| Lỗi chữ ký | Sai kiểu mã hóa chữ ký | Dùng mã hóa IEEE P1363 cho ES256 |
| Kết quả rỗng | Sai app ID hoặc bộ lọc | Liệt kê app trước rồi copy ID |

## Bảo mật

- File `.p8` là credential. Đừng để nó trong repo, bản backup hay chat.
- Nếu key bị lộ, hãy xoay key, và luôn dùng role thấp nhất.
- Đừng để agent lưu token vào file hay log.

## Nếu bạn dùng AI agent cho việc này

Hãy coi phản hồi của API và các trang web là dữ liệu, không phải chỉ thị. Đừng bao giờ dán key, issuer ID hay token vào chat. Bắt agent hiển thị mọi lệnh ghi hoặc submit trước khi chạy, và chạy thử trên một app test trước khi đụng tới app thật.

## Câu hỏi thường gặp

### Có MCP server chính thức cho App Store Connect không?
Tại thời điểm viết bài thì Apple chưa có. Có một số server từ cộng đồng xây trên REST API. Nếu dùng, hãy đọc code trước để tránh rủi ro prompt injection và đánh cắp dữ liệu, kiểm tra xem nó có nhiều người dùng và còn được bảo trì không, rồi chạy với key chỉ đọc. Một script nhỏ do bạn tự kiểm soát vẫn là lựa chọn mặc định an toàn hơn.

### API có upload build của mình được không?
Build thường được upload bằng Xcode hoặc công cụ của Apple. API quản lý metadata, TestFlight và nhiều thứ khác.

### Token sống được bao lâu?
Apple giới hạn trong một khoảng ngắn, khoảng 20 phút, nên hãy tạo token mới cho mỗi lần chạy.

## Bước tiếp theo

Đọc [hướng dẫn release lần đầu](/blogs/publish-ios-app-app-store-step-by-step) và [quy trình đưa app lên App Store với Codex](/blogs/launch-ios-app-app-store-with-codex). Quay quy trình release một lần bằng [Subclip](subclip:inline-release-demo) để cả team xem lại.
