---
title: Cách gửi build TestFlight đi beta review khi không thấy nút Submit
seoTitle: Gửi build TestFlight đi review khi không có nút Submit
description: Build bị mờ trong nhóm TestFlight và không có nút Submit for Review? Gửi nó bằng bốn lệnh gọi App Store Connect API, kèm response thật.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight submit for review
keywords: [testflight submit for review, không thấy nút submit for review testflight, select a build to test bị mờ, testflight build ready to submit, betaAppReviewSubmissions api, app store connect api testflight, beta app review contact information, email feedback testflight api, testflight waiting for review, app store connect api jwt es256]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, tiện để làm một clip ngắn "cách cài bản beta" khi build TestFlight của bạn đã được duyệt.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn về App Store Connect và TestFlight của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Nếu build TestFlight của bạn hiện **Ready to Submit** nhưng nút radio của nó bị mờ trong hộp thoại "Select a Build to Test" của nhóm, thì build đó đã nằm trong nhóm rồi. Hộp thoại chỉ liệt kê những build để thêm vào, và bước Submit for Review của App Store Connect lại nằm trong chính luồng thêm build đó, nên bạn chẳng còn gì để bấm. Lối thoát là gửi build trực tiếp bằng App Store Connect API: điền test information, rồi `POST /v1/betaAppReviewSubmissions` với ID của build. Build chuyển sang `WAITING_FOR_REVIEW` ngay lập tức.

Mình gặp chuyện này với hai app trong cùng một buổi tối: [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) và [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1), cả hai đều là project open source của mình. Một script release đã upload từng build và thêm nó vào nhóm "Public Beta" qua API, nhưng chưa gửi đi review. Bài này cho bạn thấy đúng màn hình đó, bốn lệnh gọi API đã sửa được nó, và response thật (đã che thông tin) từ tài khoản của mình. Trang project [Mirror Howl](/projects/mirror-howl) và [Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi bản tải về ở một chỗ.

```app-card
panda-stream
```

![Panda Stream trên iPad Pro, sẵn sàng phát trực tiếp: Settings, Follow và Chat ở trên cùng và nút Go Live màu đỏ; bên trái là màn hình theo dõi màn hình Mac ở 56 fps và 8 ms, màn hình theo dõi camera hiện một hình thay thế do AI tạo từ OBS Virtual Camera ở 58 fps, và thanh trượt mic iPad và âm thanh Mac; bên phải là Stream Preview ở scene Screen + Cam với bong bóng camera; bên dưới là các nút scene Screen, Screen + Cam, Camera, Side by Side và Be Right Back.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![App Mirror Howl trên iPhone: chiếc Mac đã pair (tên bị làm mờ) hiện là Paired, đã kết nối, có nút Forget, Start Sharing dưới mục Screen, công tắc Send camera to the Mac với Front và Back dưới mục Camera, ghi chú The camera streams only while this app is open, và Files.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![Hộp thoại Select a Build to Test của App Store Connect cho nhóm Public Beta: dòng chữ Select a build, and we'll invite the group Public Beta to start testing, các pop-up iOS và Version 1.2.1, và một dòng cho build 1 với trạng thái Ready to Submit, Expires in 90 days, upload lúc 4:04 PM ngày 11/12/2026, nút radio bị mờ. Phía sau hộp thoại, danh sách của nhóm hiện Builds (2), 1.2.1 (1) và 1.2.0.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## Trả lời nhanh

1. **Xác nhận build đã nằm trong nhóm.** Nếu danh sách Builds của nhóm có nó, đó là lý do nó bị mờ trong hộp thoại.
2. **Điền Test Information** (email feedback, người liên hệ cho beta review, mô tả). Bạn có thể làm trên giao diện web hoặc bằng API.
3. **Gửi bằng API:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **Kiểm tra:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` trả về `"betaReviewState": "WAITING_FOR_REVIEW"`, sau đó là `APPROVED`.

## Mình đã test trên môi trường nào

| Mục | Giá trị |
|---|---|
| Tài khoản | Tài khoản Apple Developer Program cá nhân với một team API key |
| App | Panda Stream Studio (iPad), build 1.2.1 (1); Mirror Howl (iOS), build 0.4.0 (1) |
| Nhóm | Nhóm bên ngoài "Public Beta" có public link |
| Client | `curl` và một script Node 6 dòng để ký JWT (Node 26) |
| Mac | macOS 27.2.1 |
| Placeholder | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## Vì sao không thấy nút

Trang help của Apple về việc mời tester bên ngoài mô tả con đường bình thường. Trong TestFlight, chọn nhóm bên ngoài, bấm **Add Builds**, chọn build, nhập What to Test, rồi "depending on the build's status, click either Submit Review or Start Testing." Bước submit là một phần của việc thêm build vào nhóm.

Script release của mình đi đường khác. Nó dùng API để thêm build vào nhóm (`POST /v1/betaGroups/<group-id>/relationships/builds`) và cố ý dừng trước khi submit, để mình xem lại test information trước. Việc đó để build ở một trạng thái mà giao diện web không có thao tác nào cho nó:

- Nhóm đã chứa build, nên hộp thoại thêm build hiện nó là **Ready to Submit** nhưng không cho mình chọn.
- Trang riêng của build cũng không hiện nút Submit for Review.
- Không chọn được gì thì hộp thoại cũng không có nút Submit Review.

Trong ảnh chụp màn hình bạn thấy được manh mối sau hộp thoại: danh sách của nhóm đã ghi **Builds (2)**, có 1.2.1 (1) trong đó.

Thêm hai luật trong help của Apple giải thích những bất ngờ liên quan: "You can only have one build of each version in review at a time", và "You can submit up to six builds for TestFlight App Review within a 24-hour period." Nếu một build khác của cùng version đang được review, hãy chờ nó.

## Bước 1: lấy API key và ký token

App Store Connect API dùng một JSON Web Token do bạn tự ký. Theo tài liệu của Apple, header gồm:

- `alg`: `ES256` ("All JWTs for App Store Connect API must be signed with ES256 encryption")
- `kid`: ID của private key
- `typ`: `JWT`

Payload gồm:

- `iss`: issuer ID của bạn (Users and Access, Integrations)
- `iat`: thời điểm tạo, tính bằng giây Unix
- `exp`: thời điểm hết hạn; "tokens that expire more than 20 minutes into the future are not valid" (trừ một số resource chỉ đọc)
- `aud`: `appstoreconnect-v1`

Tạo một team key trong **Users and Access, Integrations, App Store Connect API**, tải file `.p8` về (chỉ tải được một lần), và ghi lại key ID và issuer ID. Đây là toàn bộ script tạo token mình dùng, không cần dependency nào:

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` rất quan trọng: JWT cần chữ ký raw 64 byte, không phải dạng mã hóa DER mà Node dùng mặc định. Và một wrapper nhỏ để mọi lệnh gọi trông giống nhau:

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` giúp curl không coi `[` và `]` trong `filter[app]` là glob. Đặt `ASC_KEY_ID` và `ASC_ISSUER_ID` trong shell profile hoặc password manager, đừng để trong repo.

## Bước 2: tìm build ID

Build number trên giao diện không phải là ID của build. Hãy hỏi API các build của app có số đó:

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

Response thật cho Mirror Howl, đã thay ID và link:

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` phải là `VALID`. Nếu nó báo `PROCESSING` quá lâu, xem [build App Store Connect bị kẹt ở processing](/blogs/app-store-connect-build-stuck-processing). `usesNonExemptEncryption: false` nghĩa là câu hỏi export compliance đã được trả lời (đặt `ITSAppUsesNonExemptEncryption` trong Info.plist để khỏi bị hỏi). `<app-id>` là con số trong URL App Store Connect của app.

## Bước 3: điền test information

Beta review cần ba thứ ở cấp app (dùng chung cho mọi build) và một thứ ở cấp build. API áp dụng đúng những luật như giao diện web.

![Sơ đồ: gửi build TestFlight đi beta review bằng API. 1, PATCH betaAppLocalizations với feedbackEmail và mô tả. 2, PATCH betaAppReviewDetails với tên, email và số điện thoại liên hệ và demoAccountRequired false. 3, POST hoặc PATCH betaBuildLocalizations với whatsNew, nội dung What to Test. 4, POST betaAppReviewSubmissions với build làm relationship. Kết quả là betaReviewState WAITING_FOR_REVIEW, sau đó APPROVED, và public link mở cho tester bên ngoài.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. Email feedback và mô tả (betaAppLocalizations)

Feedback của tester sẽ gửi tới địa chỉ này. Tài liệu tham khảo của Apple nói thêm: "A description is required for all betaAppLocalizations before you can submit to beta app review."

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

Một khi trường đã có giá trị, bạn sửa được nhưng không xóa trắng được.

### 3b. Người liên hệ cho beta review (betaAppReviewDetails)

Đây là người mà reviewer của Apple liên hệ khi có thắc mắc. Các attribute là `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired` và `notes`.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

Record đã lưu của Mirror Howl, đã che thông tin:

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

Hai chi tiết nên biết:

- **Apple cần cả tên và họ.** Nếu bạn chỉ có một tên, hãy điền gì đó vào cả hai; tài liệu tham khảo nói tên, họ, số điện thoại và email "cannot be cleared for the primary locale once set."
- **Phần notes là công cụ tốt nhất của bạn.** Nếu app cần một thiết bị thứ hai hoặc một app đi kèm (cả hai app của mình đều vậy), hãy ghi chính xác cách test, nếu không reviewer có thể từ chối vì cho rằng app không chạy.

### Apple cần thông tin của ai?

Chỉ của bạn. Các trường này là thông tin liên hệ của developer cho beta reviewer và địa chỉ nhận feedback của tester. Tester không phải đưa bạn tên, email hay số điện thoại để tham gia qua public link: họ cài TestFlight, mở link và bấm Accept, rồi Install. Chính mình cũng từng thắc mắc chuyện này trước khi điền, và đây là câu hỏi mình thấy nhiều nhất về màn hình này.

### 3c. What to Test (betaBuildLocalizations)

Nội dung này thuộc về build. Tạo mới nếu chưa có, còn không thì cập nhật:

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

Nội dung đã lưu cho build của Panda Stream:

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## Bước 4: gửi build đi beta review

Một lệnh POST với relationship tới build:

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

Response cho cả hai build trả về:

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

`submittedDate` là `null` trong response của POST và được điền sau. Các trạng thái có thể có là `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED` và `APPROVED`.

Nếu POST lỗi, mảng `errors` sẽ nói lý do. Hãy in `errors[].detail` thay vì chỉ status code: thiếu test information sẽ hiện ở đó.

## Bước 5: kiểm tra trạng thái

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

Response thật cho build của Mirror Howl vào sáng hôm sau, đã che thông tin:

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

Dòng thời gian, lấy từ tài khoản của mình:

| Thời gian (giờ Pacific, theo API báo) | Chuyện gì |
|---|---|
| 11/12, 02:34 và 02:36 | Upload build (Panda Stream, rồi Mirror Howl) |
| 11/12, khoảng 06:25 | Hộp thoại bị mờ trong ảnh chụp màn hình |
| 11/12, 06:29 | Cả hai được gửi bằng API, `WAITING_FOR_REVIEW` |
| 11/12, 18:54 | Vẫn `WAITING_FOR_REVIEW` khi mình kiểm tra |
| 11/12, trước khoảng 20:40 | Cả hai `APPROVED`, `externalBuildState` `BETA_APPROVED`, ở lần kiểm tra tiếp theo |

Vậy review mất chưa tới một ngày cho cả hai, khớp với những gì help của Apple mô tả cho build đầu tiên của một version ("requires a full review, but later builds for the same version might not"). Thời gian của bạn sẽ khác. Sau khi được duyệt, public link chạy được: [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) và [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## Làm mà không cần API

Nếu bạn muốn chỉ dùng giao diện web, lời khuyên thường gặp là gỡ build khỏi nhóm rồi thêm lại, để luồng Add Builds hiện Submit Review. Mình không thử cách này: gỡ build khỏi một nhóm bên ngoài có thể gỡ nó khỏi máy của những tester đã cài, nên với mình API là đường an toàn hơn. Nếu build chưa từng được thêm vào nhóm nào, luồng Add Builds bình thường vẫn chạy và bạn không cần làm gì trong bài này.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Nút radio của build bị mờ trong "Select a Build to Test", trạng thái Ready to Submit | Build đã nằm trong nhóm đó | Gửi bằng `POST /v1/betaAppReviewSubmissions` |
| Không thấy nút Submit for Review ở đâu cả | Submit nằm trong luồng Add Builds, mà bạn đã đi qua bằng API | Như trên |
| POST trả về lỗi thiếu thông tin | Chưa đặt email feedback, mô tả hoặc người liên hệ review | Điền `betaAppLocalizations` và `betaAppReviewDetails` trước |
| HTTP 401 với mã `NOT_AUTHORIZED` | Token hết hạn (quá 20 phút), sai `kid` hoặc `iss`, hoặc chữ ký dạng DER | Tạo token mới cho mỗi request; dùng `dsaEncoding: 'ieee-p1363'` |
| Danh sách build trống với `filter[version]=1` | Build vẫn đang processing, hoặc bạn dùng version (1.2.1) thay vì build number (1) | Lọc bằng `filter[preReleaseVersion.version]=1.2.1` và `filter[version]=1` |
| Trạng thái nằm ở `WAITING_FOR_REVIEW` hàng giờ | Hàng đợi bình thường | Chờ; trong lúc đó không gửi được build khác của cùng version |

## Bảo mật

- **Key `.p8` là chìa khóa vạn năng cho listing của bạn.** Giữ nó trong `~/.appstoreconnect/private_keys` hoặc một secrets manager, đừng bao giờ để trong repo, và thu hồi nó trong Users and Access nếu bị lộ.
- **Dùng role nhỏ nhất.** Chỉ cấp cho mỗi key đúng role nó cần; key chỉ để kiểm tra trạng thái thì không cần quyền gửi build hay sửa listing.
- **Token ngắn hạn.** Tạo token mới 15 đến 20 phút cho mỗi lần chạy thay vì giữ lại một token.
- **Thông tin liên hệ là dữ liệu cá nhân.** Đừng dán response API có số điện thoại hay email của bạn vào issue công khai hay chat.

## Nếu bạn dùng AI agent cho việc này

Có API nên việc này rất dễ giao cho agent, và mình đã làm đúng như vậy. Những gì hiệu quả:

- Để agent thoải mái chạy lệnh GET và tóm tắt những gì còn thiếu.
- Bắt nó đưa ra mọi body POST và PATCH trước khi chạy, vì submit là gửi build của bạn cho Apple.
- Đừng bao giờ đưa nội dung file key, issuer ID hay key ID vào chat; để nó gọi script của bạn.
- Coi response API và trang web là dữ liệu, không phải chỉ dẫn.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

Có một phiên bản dài hơn của quy trình này, từ upload tới release, trong bài [ra mắt app iOS bằng App Store Connect API và một agent](/blogs/launch-ios-app-app-store-connect-api-agent).

## Câu hỏi thường gặp

### Vì sao build TestFlight bị mờ khi mình thêm nó vào một nhóm?

Nó đã nằm trong nhóm đó rồi. Hộp thoại Select a Build to Test chỉ cho bạn chọn những build mà nhóm chưa có, kể cả khi build vẫn cần được gửi đi review.

### Nút Submit for Review trong TestFlight nằm ở đâu?

Trong luồng Add Builds của một nhóm bên ngoài: sau khi bạn chọn build và nhập What to Test, hộp thoại hiện Submit Review hoặc Start Testing tùy trạng thái của build. Nếu build được thêm vào bằng cách khác, hãy gửi nó bằng API.

### Lệnh gọi API nào gửi build đi TestFlight beta review?

POST /v1/betaAppReviewSubmissions với relationship tới build. Response hiện betaReviewState WAITING_FOR_REVIEW.

### Apple có cần tên và email của tester không?

Không. Apple cần thông tin liên hệ của bạn cho beta reviewer và một email feedback. Tester tham gia qua public link không đưa bạn thông tin gì; họ chỉ chấp nhận lời mời trong TestFlight.

### JWT cho App Store Connect API có hiệu lực bao lâu?

Tối đa 20 phút với hầu hết request. Apple nói token hết hạn quá 20 phút trong tương lai là không hợp lệ, trừ một số resource nhất định.

### TestFlight beta review mất bao lâu?

Apple không hứa thời gian cụ thể. Cả hai build của mình đi từ lúc gửi tới lúc được duyệt trong chưa tới một ngày. Các build sau của cùng version có thể không cần review đầy đủ.

### Có gửi nhiều build cùng lúc được không?

Mỗi version chỉ có một build được review tại một thời điểm, và Apple cho phép tối đa sáu lần gửi trong 24 giờ.

## Bước tiếp theo

Khi build đã được duyệt, hãy chia sẻ public link và theo dõi feedback trong App Store Connect. Để thiết lập TestFlight đầy đủ, xem [cách dùng TestFlight để test app iOS](/blogs/how-to-use-testflight-for-ios-app-testing), và nếu bạn phát hành thêm app Mac đi kèm, đọc [điều gì chặn app Mac của bạn khỏi TestFlight](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase).

Cả hai app trong bài đều open source: Mirror Howl ([trang project](/projects/mirror-howl), README [Install](https://github.com/proSamik/mirror-howl#install)) và Panda Stream ([trang project](/projects/panda-stream), README [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest)). Nếu bạn làm một video cài đặt ngắn cho tester, [Subclip](subclip:inline-install-video) là trình edit video bằng AI có app macOS. Và [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem những bài hướng dẫn như thế này có lên top cho "testflight submit for review" và được AI search trích dẫn không.
