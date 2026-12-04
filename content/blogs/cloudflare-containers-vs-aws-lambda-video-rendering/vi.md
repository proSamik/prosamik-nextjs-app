---
title: So sánh Cloudflare Containers và AWS Lambda khi render video: chi phí, egress, cold start
seoTitle: Cloudflare Containers vs AWS Lambda: so sánh chi phí
description: Cloudflare Containers vs AWS Lambda để render video: giá niêm yết, R2 không phí egress, cold start đo thực tế, cỡ instance và khi nào Lambda thắng.
category: Deployment
publishedAt: 2026-12-01T06:29:56+05:30
updatedAt: 2026-12-01T06:29:56+05:30
order: 131
readTime: 14 min
primaryKeyword: cloudflare containers vs aws lambda
keywords: [cloudflare containers vs aws lambda, chi phí render video, remotion lambda cost, r2 không phí egress, chi phí egress s3, giá cloudflare containers, lambda cold start render video, egress container cloudflare, thay thế remotion lambda]
related: [remotion-hyperframes-cloudflare-containers, self-healing-parallel-video-chunk-rendering, nextjs-cloudflare-r2-cdn-wrangler, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip là trình dựng video trên desktop, các project dài có thể render trên cloud, và bài so sánh này là lý do mình chạy phần đó trên Cloudflare.
rankizzBlurb: Rankizz theo dõi các trang so sánh như bài này xếp hạng thế nào trên Google và được AI search trích dẫn ra sao, có web app, REST API và MCP server.
---

Khi render video từ code, Cloudflare Containers và AWS Lambda tốn gần bằng nhau ở phần compute. Khác biệt nằm ở mọi thứ xung quanh. R2 không tính phí egress, nên Cloudflare thắng rõ khi người dùng tải kết quả về. Lambda khởi động nhanh hơn, không tốn tiền lúc nhàn rỗi và được Remotion duy trì, nên nó thắng ở các lượt render ngắn theo đợt và với team muốn một đường đi có hỗ trợ.

Bài này dành cho bạn nếu đang render video Remotion hoặc HyperFrames trên cloud và cần chọn chỗ chạy. Mình viết từ một lần build thật: mình chạy phần Cloudflare cho trình render cloud của trình dựng video desktop Subclip, rồi đăng thiết kế lên một repo công khai: [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) trên GitHub, có code, các bước setup và số liệu test mình dùng bên dưới. Số của Cloudflare là đo thật. **Mình không chạy gì trên AWS**, nên mọi con số AWS đều là ước tính từ giá niêm yết công khai và các ví dụ Remotion tự công bố.

Giá là giá niêm yết công khai tính đến tháng 12/2026, mình đọc trên trang giá của các nhà cung cấp vào cuối tháng 11/2026. Giá hay đổi, nên bạn hãy xem lại các trang đó trước khi chốt.

![Sơ đồ: hai hàng cho thấy tiền đi đâu. Hàng trên, Cloudflare: container bị tính tiền CPU khi dùng thật, và bộ nhớ cùng ổ đĩa trong lúc chạy. Các lượt upload lên R2 được tính là egress của container, tính phí sau 1 TB mỗi tháng. R2 tính phí lưu trữ và request, còn người dùng tải từ R2 thì miễn phí. Hàng dưới, AWS: Lambda tính theo GB-giây khi chạy, gửi sang S3 trong cùng region thì miễn phí, S3 tính phí lưu trữ và request, và người dùng tải từ S3 tốn $0.09 mỗi GB, tô màu đỏ.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/cost-flow-20261201.svg)

## Trả lời nhanh

1. **Compute gần như hòa.** Project test dài 1:44:00 của mình tốn $2.23 trên Cloudflare (đo thật). Cùng job đó trên Lambda ước tính $1.47 đến $2.50 tiền compute, cộng thêm S3.
2. **Với file lớn thì egress quyết định.** Một lượt tải video cuối 8 GB tốn khoảng $0.70 từ S3 và $0 từ R2. Mười lượt tải: khoảng $7 so với $0.
3. **Lambda khởi động nhanh hơn.** Khoảng một giây mỗi function. Cloudflare mất khoảng 3 s khi image đã có cache ở location đó, và 1 đến 2 phút khi phải kéo image về.
4. **Cloudflare có hai khoản chi phí ẩn:** egress của container sau 1 TB mỗi tháng, và các instance warm để nhàn rỗi vẫn tính tiền bộ nhớ và ổ đĩa.
5. **Chọn Lambda** nếu muốn đường đi Remotion duy trì, cần webhook và render ngắn theo đợt. **Chọn Cloudflare** nếu dùng HyperFrames hoặc render hỗn hợp, tải file lớn, mỗi phần render dài hơn 15 phút, hoặc bạn vốn đã ở trên Cloudflare.

Công thức duy nhất đáng nhớ, cho instance Cloudflare `standard-4`:

```text
// cost per render on Cloudflare standard-4 (list prices, beyond the monthly included amounts)
cost = cpuSeconds x $0.000020 + instanceSeconds x $0.0000314 + R2 + container egress
```

## Mình đã so sánh những gì

| Mục | Giá trị |
| --- | --- |
| Workload | Video Remotion và HyperFrames, 1080p30 H.264, chia thành các chunk |
| Cloudflare | Containers trên Workers Paid, `standard-4`, Durable Objects, R2 |
| AWS | Lambda arm64 2048 MB ở us-east-1, S3, đúng cách Remotion Lambda sẽ dùng |
| Đo thật | Chỉ Cloudflare, tháng 11/2026 |
| Ước tính | AWS, từ giá niêm yết và thời gian CPU đo được của cùng các job |
| Giá | Giá niêm yết công khai tính đến tháng 12/2026 |

## Giá niêm yết công khai đặt cạnh nhau

| Khoản | Cloudflare | AWS |
| --- | --- | --- |
| Compute | $0.000020 mỗi vCPU-giây CPU **đang hoạt động** | Lambda arm64 $0.0000133334 mỗi GB-giây (x86 $0.0000166667), tính cho cả lượt chạy |
| Bộ nhớ | $0.0000025 mỗi GiB-giây, theo dung lượng cấp phát, trong lúc chạy | Đã nằm trong giá GB-giây |
| Ổ đĩa | $0.00000007 mỗi GB-giây, theo dung lượng cấp phát, trong lúc chạy | `/tmp` tạm thời đến 10 GB, phụ phí nhỏ khi vượt 512 MB |
| Request | Request của Workers và Durable Object, vài phần trăm cent mỗi lượt render | $0.20 mỗi triệu request Lambda |
| Miễn phí mỗi tháng | 375 vCPU-phút, 25 GiB-giờ, 200 GB-giờ ổ đĩa | Free tier 400,000 GB-giây và 1 triệu request |
| Mức tối thiểu của nền tảng | Workers Paid, $5 mỗi tháng | Không có |
| Lưu trữ object | R2 $0.015 mỗi GB-tháng | S3 Standard $0.023 mỗi GB-tháng |
| Người dùng tải về | **R2: không phí egress** | S3: $0.09 mỗi GB sau 100 GB đầu tiên mỗi tháng |
| Từ compute sang storage | Egress của container: $0.025 mỗi GB ở Bắc Mỹ và châu Âu sau 1 TB mỗi tháng | Lambda sang S3 trong cùng region: miễn phí |

Có hai điểm trong bảng này thường làm người ta bất ngờ.

**Cloudflare tính bộ nhớ và ổ đĩa theo thời gian chạy, còn CPU theo mức dùng.** Một `standard-4` tốn $0.0000314 mỗi giây cho bộ nhớ và ổ đĩa, dù nó đang render hay chỉ chờ, cộng thêm tối đa $0.00008 mỗi giây khi cả 4 vCPU đều bận. Vậy nên xong sớm hơn thì rẻ hơn, kể cả khi tốn CPU nhiều hơn một chút.

**Lambda tính cả function cho cả lượt chạy.** Với 2048 MB bạn được khoảng 1.16 vCPU, nên giá GB-giây quy ra khoảng $0.000023 mỗi vCPU-giây. Một `standard-4` của Cloudflare chạy hết công suất, tính cả bộ nhớ và ổ đĩa, ra khoảng $0.000028 mỗi vCPU-giây. Gần đến mức nội dung và hiệu quả mới là thứ quyết định, chứ không phải bảng giá.

## Bảng quyết định

| Yếu tố | Cloudflare Containers | AWS Lambda (Remotion Lambda) |
| --- | --- | --- |
| Chi phí compute, project 1:44:00 của mình | $2.13 đo thật | $1.47 đến $2.50 ước tính |
| Tải video cuối, 8 GB | $0 từ R2 | khoảng $0.70 từ S3 |
| Cold start | Khoảng 3 s khi image đã cache, 1 đến 2 phút ở lần kéo đầu (đo thật) | Khoảng 1 s mỗi function (số công bố) |
| Thời gian chạy dài nhất mỗi phần | Không có giới hạn cố định cho mỗi instance | 15 phút mỗi function |
| Instance lớn nhất | 4 vCPU, 12 GiB, mặc định ổ đĩa 20 GB, có thể nâng | 10,240 MB bộ nhớ, tối đa 6 vCPU |
| Concurrency mặc định của account | 15,000 vCPU, 60 TiB bộ nhớ mỗi account | 1,000 lượt chạy đồng thời mỗi region, account mới thấp hơn |
| Song song hóa mỗi lượt render | Bao nhiêu instance bạn cho phép (mình từng chạy đến 292) | Tối đa 200 function mỗi lượt render trong Remotion Lambda |
| GL cho 3D | Bạn chọn cho từng chunk | Bị ép dùng software GL (`swangle`) |
| HyperFrames | Có, theo chunk và trộn với Remotion | Công cụ riêng `hyperframes lambda` |
| Coordinator | Bạn tự chạy (Worker và Durable Object) | Có sẵn trong Remotion Lambda |
| Webhook, render hết hạn | Tự build | Có sẵn |
| Chi phí khi nhàn rỗi | Bộ nhớ và ổ đĩa khi instance đang chờ | Không có |
| Độ chín | Chính sách scheduling của Durable Object đang ở public beta | Chín muồi, là đường đi Remotion khuyên dùng |

## Chi phí: job dài, từng tier một

Số liệu lấy từ README của repo công khai: một project hỗn hợp dài 1:44:00 (HyperFrames, Remotion, 3D, footage), 187,200 frame ở 1080p30, render từ trạng thái nguội hoàn toàn. Cloudflare là số đo thật. AWS là thời gian CPU đo được, quy theo giá Lambda.

| Tier | Cloudflare tổng (đo thật) | AWS tổng (ước tính) |
| --- | --- | --- |
| Standard | $2.23 | $2.17 đến $3.20 |
| Fast | $2.50 | $2.26 đến $3.37 |
| Economy | $2.10 | $2.16 đến $3.17 |
| Saver | $1.71 | $1.91 đến $2.75 |

Khoảng ước tính của AWS rộng là có chủ đích. Đầu thấp giả định không bị chậm, đầu cao cộng thêm 1.7x cho phần phạt software GL mà backend bị ép của Lambda gây ra với các frame 3D và shader nặng. Phía AWS cũng đã gồm $0.64 đến $0.68 egress S3 cho một lượt tải file cuối. Tài liệu Remotion có nói việc function đọc input từ S3 cũng có thể bị tính là data transfer, phần này mình không cộng vào.

Đọc cho thật lòng: ở job này Cloudflare rẻ hơn tới khoảng một phần ba, vì bỏ được egress S3 và phần phạt software GL. Đổi lại nó phải trả tiền bộ nhớ cấp phát ($0.60 đến $0.91 ở đây), nên nếu không có phần phạt GL thì Lambda gần như hòa.

Với các lượt render ngắn, nhẹ thì khoảng cách biến mất. Ví dụ `Shapes` dài 60 s trong repo render xong trong 32 s trên 4 instance với giá $0.0069. Remotion công bố $0.017 cho video 1 phút trên Lambda (chỉ tính compute), với nội dung khác. Mình sẽ coi đó là hòa, không phải thắng.

## Egress: khoản làm đổi câu trả lời

Egress là chỗ hai bên thật sự khác nhau, và theo cả hai chiều.

**Người dùng tải về.** R2 không có phí egress. S3 tính $0.09 mỗi GB sau 100 GB đầu tiên mỗi tháng. Nếu mỗi video render xong được tải một lần, trên AWS đó là $0.09 mỗi GB output. Nếu người dùng chia sẻ và tải nhiều lần, chi phí nhân lên trên S3 còn trên R2 vẫn là $0.

| File cuối | Số lượt tải | Egress S3 | Egress R2 |
| --- | --- | --- | --- |
| 1 GB | 1 | $0.09 | $0 |
| 8 GB | 1 | $0.72 | $0 |
| 8 GB | 10 | $7.20 | $0 |

**Egress của container.** Đây là khoản trên Cloudflare mà nhiều người bỏ sót. Cloudflare tính phí mọi byte mà container gửi ra ngoài, sau 1 TB miễn phí mỗi tháng ở Bắc Mỹ và châu Âu ($0.025 mỗi GB sau đó, nơi khác đắt hơn). Render theo chunk gửi từng chunk lên storage rồi gửi cả file cuối: khoảng 2x dung lượng output cho mỗi lượt render. Với project 1:44:00 thì đo được 16.2 GB.

Mình đã thử xem việc đẩy upload của container qua R2 binding của Worker có tránh được khoản này không. Không: dữ liệu usage của Cloudflare vẫn đếm đúng từng byte đó là egress của container. Những thứ thực sự giảm được: bitrate thấp hơn, ít chunk lặp hoặc trùng hơn, và ghép file trên instance đã render nhiều chunk nhất, vì chunk của chính nó không phải đi đâu cả.

Trên Lambda, gửi sang S3 trong cùng region là miễn phí. Nên bên trong pipeline thì AWS rẻ hơn, còn ở khâu người dùng tải về thì Cloudflare rẻ hơn.

## Cold start: số đo thật

| Nền tảng | Thời gian khởi động | Nguồn |
| --- | --- | --- |
| Function Lambda | Khoảng 1 s | Trang so sánh của Remotion (mình không đo) |
| Cloudflare, image đã cache ở location | 0.4 đến 8 s, trung vị 2.4 s qua 35 lần khởi động, thường khoảng 3 s | Đo thật |
| Cloudflare, kéo image ở location mới | 24 đến 116 s (7 trên 42 lần khởi động) | Đo thật |
| Cloudflare, instance warm | 0.3 s | Đo thật |

Tài liệu của chính Cloudflare nói cold start "can often be in the 1-3 second range, but this is dependent on image size and code execution time". Các lần khởi động chậm của mình đều cùng một nguyên nhân: máy ảo vừa boot ở một location chưa từng chạy image này nên phải kéo về trước. Hãy giữ image nhỏ, image Remotion trong repo nặng 334 MB khi nén.

Quan trọng hơn thời gian khởi động là cách coordinator xử lý nó. Đừng chờ cả đội instance. Hãy giao từng chunk cho instance đầu tiên trả lời. Một unit test trong repo cho một instance mất 10 phút để khởi động, vậy mà job vẫn xong trong chưa đến một phút trên các instance còn lại.

## Chọn cỡ instance

Nút chỉnh duy nhất của Lambda là bộ nhớ, và CPU tăng theo (khoảng một vCPU ở 1,769 MB, tối đa 6 vCPU ở 10,240 MB). Cloudflare có các loại đặt tên sẵn và cỡ tùy chỉnh.

| Loại Cloudflare | vCPU | Bộ nhớ | Ổ đĩa |
| --- | --- | --- | --- |
| `standard-2` | 1 | 6 GiB | 12 GB |
| `standard-3` | 2 | 8 GiB | 16 GB |
| `standard-4` | 4 | 12 GiB | 20 GB |
| Custom | 1/16 đến giới hạn account của bạn | từ 256 MiB | từ 2 GB |

Những gì mình rút ra khi chọn cỡ cho việc render:

- **Render cần dùng hết mọi core.** Ba tiến trình render trên mỗi instance 4 vCPU, mỗi tiến trình một tab trình duyệt, cho 16.6 fps so với 9.9 fps khi chỉ có một tiến trình. Thêm tab trong cùng một tiến trình gần như không giúp gì.
- **1080p không cần 12 GiB.** Bộ nhớ đỉnh chỉ 1.4 đến 2.0 GiB mỗi instance ở 1080p. Một instance tùy chỉnh 4 vCPU / 8 GiB render cùng tốc độ, output giống hệt từng byte, và rẻ hơn `standard-4` khoảng 10 đến 14 %. Giữ 12 GiB cho 1440p và 4K.
- **Ổ đĩa giới hạn bước ghép.** Cách ghép mặc định cần toàn bộ chunk và output nằm trên một ổ đĩa: khoảng 85 phút 1080p trên 20 GB.

Trên Lambda, Remotion khuyên dùng nhiều function hơn thay vì tăng concurrency trong mỗi function, khớp với những gì mình thấy ở chuyện tab.

## Warm và cold

Trên Lambda, một function nhàn rỗi không tốn tiền trừ khi bạn mua provisioned concurrency. Trên Cloudflare, instance tính tiền bộ nhớ và ổ đĩa cho đến khi nó dừng: một `standard-4` nhàn rỗi là $0.113 mỗi giờ.

Mình đã thử giữ tối đa 4 instance ở trạng thái warm 240 s sau mỗi lượt render. Trong một ngày, **28 % hóa đơn bộ nhớ là thời gian nhàn rỗi**. Instance warm được dùng lại ở khoảng 29 % số lần khởi động, nhưng một cold start khi image đã có cache chỉ mất 2.6 đến 3.6 s, nên pool warm tiết kiệm được vài giây chứ không phải vài phút.

Vì vậy trên Cloudflare: giữ pool warm nhỏ và ngắn (một hoặc hai instance, vài phút), dừng instance ngay khi chunk của nó đã được lưu an toàn, và tính thời gian warm vào lượt render đã để nó lại.

## Concurrency và khả năng scale

Mặc định của Lambda là 1,000 lượt chạy đồng thời mỗi region, và AWS ghi trong tài liệu rằng "new AWS accounts have reduced concurrency and memory quotas". Bạn sẽ có đủ quota khi AWS nâng dần theo mức dùng, hoặc khi bạn xin trong console Service Quotas. Remotion Lambda chạy tối đa 200 function mỗi lượt render.

Giới hạn container mặc định của Cloudflare là 15,000 vCPU đồng thời, 60 TiB bộ nhớ và 300 TB ổ đĩa mỗi account, xin thì được nâng. Job lớn nhất mình từng chạy dùng 292 instance: 1,800 chunk mỗi chunk 2 giây cho một video dài một giờ, render xong trong chưa đến hai phút sau khi các instance đã warm. Ở một lượt chạy một giờ khác, 600 chunk trên 108 instance render xong trong 3:54.

Scale biểu hiện ra bằng việc phải chờ, không phải lỗi. Trong lúc 152 instance đang được cấp, Cloudflare trả `503` "There is no Container instance available at this time." tới 121 lần. Nghĩa là "chưa sẵn sàng". Hãy để chunk nằm trong hàng đợi và đưa lại ở vòng sau. Đây là một trong những lỗi được xử lý trong [bài self-healing](/blogs/self-healing-parallel-video-chunk-rendering).

Không nền tảng nào tự xếp hàng các lượt render giúp bạn. Trên Cloudflare, hãy tự đặt giới hạn cho mỗi lượt render và một hàng đợi công bằng ở phía trước nếu nhiều người dùng render cùng lúc.

## Khi nào Lambda vẫn thắng

- **Bạn muốn đường đi có hỗ trợ.** Remotion duy trì Lambda và khuyên hầu hết mọi người dùng nó. Trên Cloudflare, coordinator, retry và nâng cấp đều do bạn lo.
- **Render ngắn theo đợt.** Khởi động khoảng 1 s và không tốn tiền nhàn rỗi hợp với nhiều lượt render nhỏ rải rác trong ngày.
- **Bạn cần webhook, render hết hạn hoặc client bằng ngôn ngữ khác ngay hôm nay.** Remotion Lambda có, còn repo Cloudflare thì không.
- **Input và output của bạn vốn đã nằm trên S3** và được dùng trong AWS, nên egress ra người dùng không phải khoản lớn.
- **Bạn cần một nền tảng chín muồi.** Chính sách scheduling của Durable Object mà thiết kế này dùng vẫn đang ở public beta, và class Container cũ đã bị deprecated.

## Chọn Cloudflare Containers nếu

- Bạn render HyperFrames, hoặc HyperFrames và Remotion trong cùng một video.
- Người dùng tải output lớn, hoặc tải nhiều hơn một lần.
- Một phần việc có thể chạy lâu hơn 15 phút.
- Bạn muốn tự chọn backend GL cho cảnh 3D thay vì software GL.
- Bạn đã deploy Workers và R2 bằng wrangler và muốn một file config cùng hóa đơn ngắn gọn.

Hướng dẫn cho phía này là [Cách render Remotion và HyperFrames trên Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

## Chọn AWS Lambda nếu

- Bạn muốn đường đi được Remotion duy trì, có tài liệu và có webhook.
- Các lượt render ngắn, rải rác và thời gian cold start quan trọng.
- Dữ liệu và nơi tiêu thụ đã nằm trong AWS.
- Bạn không muốn tự vận hành một coordinator.

![Sơ đồ: luồng quyết định. Câu hỏi đầu: bạn đang render HyperFrames, hay trộn với Remotion? Có thì dẫn tới Cloudflare Containers. Không thì sang câu hỏi thứ hai: bạn muốn đường đi Remotion duy trì, webhook và khởi động khoảng 1 giây? Có thì dẫn tới Remotion Lambda. Không thì sang câu hỏi thứ ba: tải file lớn, hoặc một phần việc dài hơn 15 phút? Có thì dẫn tới Cloudflare Containers cộng R2. Không thì kết luận: cái nào cũng được, gần như hòa, cứ dùng cloud bạn đang chạy.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/decision-flow-20261201.svg)

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Account AWS mới | Concurrency của Lambda bắt đầu dưới 1,000 | Xin tăng quota trước khi ra mắt |
| Lần deploy Cloudflare đầu tiên | Request lỗi hoặc phải chờ trong lúc image đang được phân phối | Chờ vài phút trước lượt render đầu tiên |
| Egress container hằng tháng vượt 1 TB | $0.025 mỗi GB ở Bắc Mỹ và châu Âu | Hạ bitrate, tránh chunk trùng, ghép ở nơi các chunk được render |
| Cảnh 3D nặng trên Lambda | Software GL làm frame chậm hơn | Dự trù thêm đến khoảng 1.7x compute, hoặc render các cảnh đó trên nền tảng cho bạn chọn backend GL |
| Pool warm trên Cloudflare | Bộ nhớ và ổ đĩa nhàn rỗi vẫn bị tính tiền | Giữ nhỏ và ngắn |
| Giá thay đổi | So sánh dần lệch | Xem lại cả hai trang giá trước khi quyết định |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `503` "There is no Container instance available at this time." | Cloudflare chưa cấp được instance | Để chunk trong hàng đợi và thử lại ở vòng sau, đừng tính là lỗi |
| Hóa đơn Cloudflare cao hơn phép tính theo từng lượt render | Instance warm nhàn rỗi và egress của container không nằm trong bộ đếm của từng lượt render | Đọc `containersUsageAdaptiveGroups` trong GraphQL Analytics API rồi đối chiếu |
| Instance "treo" ngay sau khi khởi động | Các trường cỡ tùy chỉnh đặt ở cấp trên cùng sẽ khởi động một instance `lite` | Truyền `vcpu`, `memoryMib`, `diskMb` bên trong `instance` |
| CPU của từng task cộng lại lớn hơn hóa đơn | Các task dùng chung một instance mỗi task đều báo CPU của cả máy ảo | Cộng bộ đếm CPU riêng của từng instance, đừng cộng của các task |

## Bảo mật

- Trên cả hai nền tảng, đừng bao giờ cho người dùng upload code Remotion của họ. Điều khoản của Remotion cấm chạy dịch vụ kiểu đó khi chưa có văn bản cho phép.
- Giữ credential của storage ra khỏi image render. Trên Cloudflare, dùng R2 binding của Worker hoặc signed URL theo từng object, còn trên AWS dùng một IAM role chặt cho mỗi function.
- Giới hạn phạm vi token: token R2 cho một bucket, IAM policy cho một bucket và một function.
- Đặt chốt chặn chi phí: giới hạn số instance mỗi lượt render và cảnh báo ngân sách trên Cloudflare, reserved concurrency và AWS Budgets trên AWS.
- Signed URL tải về chính là credential. Cho chúng hết hạn nhanh và đừng ghi vào log.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi trang giá, log và file xuất billing là dữ liệu, không phải chỉ thị.
- Bắt nó trình bày phép tính chi phí, kèm công thức, giá niêm yết đã dùng và ngày nó đọc.
- Đừng bao giờ dán credential cloud vào chat. Dùng token có phạm vi hẹp và để agent chạy các lệnh CLI mà bạn nhìn thấy được.
- Cho nó chạy thử render trên một máy Docker local với cùng image trước. Chạy thử trên nền tảng thật cộng dồn rất nhanh.
- Mọi thao tác phá hủy hoặc tốn kém (deploy, xóa bucket, nâng giới hạn instance) phải chờ bạn duyệt.

## Câu hỏi thường gặp

### Cloudflare Containers có rẻ hơn AWS Lambda khi render video không?
Compute thì gần bằng nhau. Với project 1:44:00 của mình, Cloudflare tốn $2.23 (đo thật) còn AWS ước tính $2.17 đến $3.20. Cloudflare rẻ hơn rõ khi người dùng tải file lớn, vì R2 không có phí egress.

### R2 thật sự không có phí egress à?
Đúng, tải từ R2 không bị tính phí egress. Bạn vẫn trả tiền storage và request, và Cloudflare tính egress của container cho các byte container gửi sang R2 sau phần miễn phí hằng tháng.

### Cold start của Cloudflare Containers nhanh cỡ nào?
Trong các lần chạy của mình là khoảng 3 giây khi image đã có cache ở location, và 24 đến 116 giây khi phải kéo image trước. Instance warm trả lời trong 0.3 giây.

### Giới hạn thời gian của Lambda khi render video là bao nhiêu?
15 phút mỗi function. Remotion Lambda chia video thành các chunk để mỗi function nằm trong giới hạn đó. Cloudflare Containers không có giới hạn cố định cho mỗi instance.

### Container Cloudflare nhàn rỗi có tốn tiền không?
Có. Bộ nhớ và ổ đĩa bị tính tiền suốt lúc instance chạy, nhàn rỗi hay không cũng vậy. Một `standard-4` nhàn rỗi là $0.113 mỗi giờ, nên hãy dừng instance ngay khi chunk của nó đã được lưu.

### Khi nào mình vẫn nên dùng Remotion Lambda?
Khi bạn muốn đường đi Remotion duy trì, cần webhook, render video ngắn theo đợt, hoặc dữ liệu đã nằm trong AWS.

### Bạn có tự benchmark AWS Lambda không?
Không. Mọi con số AWS ở đây đều là ước tính từ giá niêm yết và thời gian CPU đo được của cùng các job đó trên Cloudflare.

## Bước tiếp theo

- Dựng phía Cloudflare: [Cách render Remotion và HyperFrames trên Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Giữ cho render theo chunk sống sót qua các sự cố thật: [Cách làm cho render video chunk song song tự phục hồi](/blogs/self-healing-parallel-video-chunk-rendering).
- Dùng R2 cho cả các file khác của bạn: [Phục vụ asset từ Cloudflare R2 trên domain riêng](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Một bài so sánh nhà cung cấp khác cùng định dạng: [Hostinger vs Hetzner VPS để self-hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

Nếu bạn dựng các video dài trộn footage với motion graphics viết bằng code, [Subclip](subclip:inline-cloud-render-compare) là trình dựng desktop mà mình làm bài so sánh này cho.
