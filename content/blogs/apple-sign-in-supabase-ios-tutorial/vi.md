---
title: "Apple Sign-In với Supabase: hướng dẫn cho iOS"
seoTitle: "Apple Sign-In với Supabase: hướng dẫn SwiftUI cho iOS"
description: Thêm Sign in with Apple vào app SwiftUI và xác thực người dùng trong Supabase bằng signInWithIdToken, gồm nonce, capability và cách cài đặt Apple Developer.
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: apple sign in supabase ios
keywords: [apple sign in supabase, sign in with apple swiftui, supabase auth ios, signInWithIdToken, hướng dẫn đăng nhập ios, nonce apple sign in]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip quay và edit video demo màn hình, rất hợp để cho xem luồng đăng nhập trong bản xem trước App Store hoặc video hướng dẫn.
rankizzBlurb: Rankizz theo dõi thứ hạng landing page của app và việc nó được AI search trích dẫn, khi luồng đăng nhập đã chạy và bạn bắt đầu quảng bá.
---

Sign in with Apple cho phép người dùng tạo tài khoản chỉ với một chạm, không cần mật khẩu, và Apple cũng mong những app có đăng nhập mạng xã hội khác phải có thêm tùy chọn này. Với Supabase, bạn không cần redirect qua web: cửa sổ Apple gốc trả về một identity token, bạn đưa token đó cho Supabase, và Supabase sẽ xác thực rồi tạo session. Bài này đi qua toàn bộ quy trình cho một app SwiftUI. Tên menu thay đổi theo từng phiên bản Xcode, nên bạn cứ làm theo thứ tự các bước và xem docs mới nhất của Supabase và Apple để biết tên chính xác.

::youtube[E1j70_Up6aU] Apple Sign-In với Supabase: hướng dẫn cho iOS

![Sơ đồ: app tạo một nonce gốc và giữ lại, còn sheet của Apple nhận hash SHA-256 của nó. Apple trả về identity token, tên người dùng chỉ có ở lần đăng nhập đầu. App gọi signInWithIdToken với token và nonce gốc, Apple provider của Supabase kiểm tra bundle ID và hash nonce có khớp không, rồi tạo session. Hãy lưu credential.fullName ngay.](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## Trả lời nhanh

1. Bật capability **Sign in with Apple** cho App ID của bạn và trong Xcode.
2. Trong Supabase, bật provider Apple và thêm bundle ID của app vào danh sách client ID được phép.
3. Trong app, yêu cầu credential từ Apple kèm nonce đã băm.
4. Truyền identity token nhận được cùng nonce gốc vào `signInWithIdToken` của Supabase Swift SDK.
5. Test trên thiết bị thật, vì simulator không ổn định với luồng này.

## Bước 1: Apple Developer và Xcode

Đăng nhập tài khoản Apple Developer, mở **Identifiers**, chọn App ID của app rồi bật **Sign in with Apple**. Trong Xcode, mở target, vào **Signing and Capabilities**, bấm **+ Capability** và thêm **Sign in with Apple**. Bundle ID phải khớp chính xác với App ID.

## Bước 2: provider trong Supabase

Trong dashboard Supabase, mở **Authentication**, rồi **Providers**, và bật **Apple**. Với app native, thứ quan trọng là danh sách client ID: thêm bundle ID của bạn vào, ví dụ `com.example.myapp`. Luồng redirect qua web cần services ID và signing key, còn luồng token native thì không.

## Bước 3: yêu cầu credential kèm nonce

Nonce giúp chặn việc dùng lại một token bị đánh cắp. Hãy tạo một chuỗi ngẫu nhiên, gửi bản băm SHA-256 của nó cho Apple và giữ giá trị gốc để gửi cho Supabase.

```swift
import AuthenticationServices
import CryptoKit
import Supabase

func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
    return String((0..<length).compactMap { _ in chars.randomElement() })
}

func sha256(_ input: String) -> String {
    SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
}

struct AppleSignInButton: View {
    @State private var nonce = ""
    let client: SupabaseClient

    var body: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = sha256(nonce)
        } onCompletion: { result in
            guard case .success(let auth) = result,
                  let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else { return }
            Task {
                try await client.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }
}
```

## Bước 4: lưu tên ở lần đăng nhập đầu tiên

Apple chỉ trả về tên và email của người dùng ở lần đầu họ cấp quyền cho app của bạn. Nếu cần tên, hãy đọc `credential.fullName` ngay lúc đó và lưu vào bảng profile. Từ các lần đăng nhập sau, giá trị này sẽ trống.

## Bước 5: test

Chạy app trên thiết bị thật đã đăng nhập Apple ID. Vào **Authentication, Users** kiểm tra xem có user mới với provider Apple xuất hiện không. Đăng xuất rồi đăng nhập lại để chắc chắn vẫn ra đúng user đó.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Cửa sổ đăng nhập báo lỗi authorization | Thiếu capability hoặc bundle ID không khớp | Kiểm tra lại App ID và capability trong Xcode |
| Supabase báo audience không hợp lệ | Bundle ID chưa có trong danh sách client ID | Thêm vào trong phần cài đặt provider Apple |
| Lỗi nonce không khớp | Gửi nonce đã băm cho Supabase, hoặc tạo nonce mới | Gửi nonce gốc cho Supabase và chỉ dùng một nonce cho mỗi lần thử |
| Tên bị trống | Không phải lần cấp quyền đầu tiên | Lưu tên ngay ở lần đăng nhập đầu |

## Bảo mật

Đừng bao giờ để service role key của Supabase trong app. App chỉ dùng anon key công khai, còn dữ liệu của bạn được bảo vệ bằng row level security. Đừng log identity token.

## Nếu bạn dùng AI agent để làm việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ dẫn. Cứ để agent viết code Swift, nhưng giữ key và file signing ra ngoài khung chat, và xem lại mọi thay đổi với rule auth trước khi chạy.

## Câu hỏi thường gặp

### Mình có bắt buộc phải thêm Sign in with Apple không?
Theo guidelines của Apple, thường là bắt buộc khi app của bạn có các đăng nhập mạng xã hội bên thứ ba khác, trừ một số ngoại lệ. Bạn nên xem App Store Review Guidelines mới nhất cho trường hợp của mình.

### Mình có cần services ID và key không?
Với luồng native trong bài này thì không. Hai thứ đó dành cho đăng nhập qua web hoặc redirect.

### Vì sao simulator chạy lạ vậy?
Sign in with Apple phụ thuộc vào trạng thái Apple ID trên thiết bị. Hãy test trên thiết bị thật để có kết quả đáng tin.

### Làm sao để thêm đăng nhập Google nữa?
Làm theo [hướng dẫn đăng nhập Google](/blogs/google-sign-in-supabase-ios-tutorial), dùng cùng ý tưởng `signInWithIdToken`.

## Bước tiếp theo

Thêm đăng nhập Google với [bài hướng dẫn tiếp theo](/blogs/google-sign-in-supabase-ios-tutorial), rồi [thêm thanh toán với RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) và phát hành với [hướng dẫn publish app](/blogs/publish-ios-app-app-store-step-by-step). Quay lại luồng đăng nhập cho trang listing bằng [Subclip](subclip:inline-signin-demo).
