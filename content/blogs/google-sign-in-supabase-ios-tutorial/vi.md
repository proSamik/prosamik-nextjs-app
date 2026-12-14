---
title: "Đăng nhập Google với Supabase: hướng dẫn cho iOS"
seoTitle: "Google Sign-In với Supabase trong SwiftUI: hướng dẫn iOS"
description: Thêm đăng nhập Google vào app SwiftUI bằng GoogleSignIn SDK và signInWithIdToken của Supabase, kèm client ID trên Google Cloud và URL scheme.
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: đăng nhập google supabase ios
keywords: [google sign in supabase, google sign in swiftui, supabase auth ios, oauth client id ios google cloud, signInWithIdToken google, hướng dẫn đăng nhập ios]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip quay và edit video demo màn hình, hợp để quay luồng đăng nhập Google thành một clip ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng của website app và việc nó được AI search trích dẫn, sau khi bạn thêm đăng nhập và bắt đầu quảng bá.
---

Đăng nhập Google là lựa chọn thứ hai mà hầu hết app đều có, bên cạnh Sign in with Apple. Trong app iOS native, bạn dùng SDK của Google để hiện màn hình chọn tài khoản, lấy ID token rồi đưa token đó cho Supabase. Supabase sẽ xác minh token và tạo session. Phần cấu hình chủ yếu nằm ở Google Cloud, nên lỗi cũng hay xảy ra ở đó. Tên các mục trong console thay đổi theo thời gian, nên bạn cứ xem bài này như thứ tự các bước cần làm, còn tên chính xác thì đối chiếu với tài liệu mới nhất của Google và Supabase.

::youtube[8QGghYtaX04] Đăng nhập Google với Supabase: hướng dẫn cho iOS

![Sơ đồ: app iOS dùng GoogleSignIn SDK để mở màn hình chọn tài khoản Google, nhận ID token rồi gửi cho Supabase Auth bằng signInWithIdToken, Supabase xác minh và trả về session. Bên dưới, một project Google Cloud có màn hình đồng ý OAuth tạo iOS client ID, cấu hình trong Xcode cùng URL scheme đảo ngược, và web client ID kèm secret cho Google provider của Supabase.](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## Trả lời nhanh

1. Trên Google Cloud, cấu hình màn hình đồng ý OAuth rồi tạo một client ID **iOS** và một client ID **Web**.
2. Thêm package GoogleSignIn trong Xcode, rồi đặt client ID và URL scheme là client ID đảo ngược.
3. Trong Supabase, bật provider Google với client ID **web** và secret.
4. Trong app, đăng nhập bằng SDK và truyền ID token vào `signInWithIdToken`.
5. Test trên thiết bị thật và xử lý luôn việc đăng xuất.

## Bước 1: Google Cloud

Tạo một project, thiết lập **màn hình đồng ý OAuth** (tên app, email hỗ trợ, domain của bạn) và tạo hai OAuth client:

| Client | Dùng để làm gì |
| --- | --- |
| iOS | SDK trong app, gắn với bundle ID của bạn |
| Web | Audience mà Supabase dùng để xác minh token |

Hãy điền màn hình đồng ý thật trung thực và đầy đủ. Nếu bạn chỉ xin các scope đăng nhập cơ bản thì việc xác minh khá đơn giản, nhưng app chưa xác minh sẽ hiện màn hình cảnh báo và bị giới hạn số người dùng.

## Bước 2: thêm SDK và cài đặt trong Xcode

Thêm Swift package GoogleSignIn-iOS. Ở tab **Info** của target, thêm một URL type có scheme là iOS client ID đảo ngược, đồng thời thêm iOS client ID và web (server) client ID vào phần Info như tài liệu của SDK hướng dẫn.

## Bước 3: provider trong Supabase

Vào **Authentication, Providers**, bật **Google** và nhập client ID web cùng secret. Supabase cần client web vì audience của ID token được lấy từ đó.

## Bước 4: đăng nhập và đổi token

```swift
import GoogleSignIn
import Supabase

func signInWithGoogle(client: SupabaseClient, presenting: UIViewController) async throws {
    let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
    guard let idToken = result.user.idToken?.tokenString else { return }
    let accessToken = result.user.accessToken.tokenString
    try await client.auth.signInWithIdToken(
        credentials: .init(provider: .google, idToken: idToken, accessToken: accessToken)
    )
}
```

Cách xử lý nonce khác nhau giữa các phiên bản SDK. Nếu Supabase báo lỗi nonce, hãy làm theo hướng dẫn mới nhất của Supabase cho đăng nhập Google native, đừng vội tắt các bước kiểm tra.

## Bước 5: đăng xuất

Gọi cả `GIDSignIn.sharedInstance.signOut()` lẫn `client.auth.signOut()` để lần đăng nhập sau lại hiện màn hình chọn tài khoản.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| App crash khi đăng nhập | Thiếu URL scheme | Thêm iOS client ID đảo ngược làm URL type |
| Supabase từ chối token | Sai web client ID trong Supabase | Dùng web client ID và secret |
| Không hiện màn hình chọn tài khoản | Presenting controller là nil | Present từ window scene đang active |
| Người dùng thấy màn hình cảnh báo | Màn hình đồng ý chưa được xác minh | Hoàn tất màn hình đồng ý và quy trình xác minh |

## Bảo mật

Chỉ để Google client secret trong Supabase, tuyệt đối không để trong app. App chỉ chứa các client ID công khai. Đừng log token.

## Nếu bạn dùng AI agent cho việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ thị. Cứ để agent viết code Swift, nhưng đừng bao giờ dán client secret hay key vào chat.

## Câu hỏi thường gặp

### Mình có cần cả client ID iOS và Web không?
Có, với luồng này thì cần: client iOS dùng cho SDK, còn client web là audience mà Supabase dùng để xác minh.

### Dùng đăng nhập Google và Apple cùng lúc được không?
Được, và theo quy định của Apple thì thường bạn bắt buộc có Sign in with Apple khi đã cung cấp Google. Xem thêm [bài hướng dẫn về Apple](/blogs/apple-sign-in-supabase-ios-tutorial).

### Simulator có chạy được không?
Với Google thì thường là được, nhưng hãy test trên thiết bị thật trước khi phát hành.

## Bước tiếp theo

Kết hợp bài này với [Sign in with Apple](/blogs/apple-sign-in-supabase-ios-tutorial) và làm theo [hướng dẫn đưa app lên App Store](/blogs/publish-ios-app-app-store-step-by-step). Dùng [Rankizz](rankizz:inline-signin-site) để theo dõi thứ hạng website của app sau khi app lên sóng.
