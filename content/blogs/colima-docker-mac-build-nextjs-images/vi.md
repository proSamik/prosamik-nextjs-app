---
title: "Cách build image Docker cho Next.js trên Mac bằng Colima (không cần Docker Desktop)"
seoTitle: "Cách dùng Colima Docker trên Mac để build image Next.js"
description: Cách mình chuyển build Next.js khỏi VPS Coolify sang máy Linux, rồi sang Mac với Docker Desktop và Colima, kèm mọi lỗi đã gặp và thời gian build.
category: Triển khai
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-06T02:00:00+05:30
order: 150
readTime: 19 min
primaryKeyword: colima docker
keywords: [colima docker, docker desktop alternative, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip là trình chỉnh sửa video trên desktop, website chạy bằng Next.js và Coolify trên chính cái VPS từng bị các lần build này làm chậm.
rankizzBlurb: Rankizz theo dõi trang của bạn có lên top Google và được AI search trích dẫn hay không, nên một lần deploy làm sập site sẽ hiện ngay trong số liệu của bạn.
---

Giờ mình build image Docker cho Next.js ngay trên Mac bằng **Colima Docker**, một lựa chọn thay thế Docker Desktop miễn phí chạy bằng dòng lệnh, đẩy image lên GitHub Container Registry (GHCR), và để Coolify chỉ pull rồi chạy. VPS của mình không còn chạy `next build` nữa. Để đến được đây mình đi qua bốn bước: một cái laptop cũ chạy Linux ở nhà, rồi Docker Desktop trên Mac, rồi Colima, và cuối cùng là một thay đổi trong Dockerfile giúp ngừng giả lập build và rút nó xuống còn khoảng 4 phút. Bài này kể trọn câu chuyện, kèm số liệu, những đánh đổi và mọi lỗi mình đã mắc trên đường đi.

Vì sao phải làm vậy? Coolify build app ngay trên server đang chạy app đó. Server của mình có 2 vCPU và 8 GB RAM, chạy nhiều hơn một app. Một lần build Next.js ở đó ngốn khoảng 3,3 GB RAM và gần hết CPU trong hơn 20 phút, và trong lúc đó một app khác trên cùng server hết bộ nhớ và trả 503. Cách sửa nói thì dễ: build ở chỗ khác, rồi đưa cho server một image đã build xong.

![Sơ đồ trước và sau. Trước: git push khiến Coolify chạy next build trên VPS production, tốn khoảng 3,3 GB RAM trong hơn 20 phút; app khác trên cùng VPS bị thiếu tài nguyên và health check trả 503. Sau: npm run deploy trên Mac build image linux/amd64 bằng Colima hoặc trên máy Linux ở nhà, đẩy lên registry GHCR riêng tư với tag là commit và latest, rồi gọi Coolify API; VPS pull image và chỉ thay container khi bản mới khỏe, không có build nào chạy trên VPS.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## Trả lời nhanh

1. Viết Dockerfile nhiều stage cho app Next.js và build bằng `docker build --platform linux/amd64`, vì hầu hết VPS là x86_64.
2. Trên Mac Apple Silicon, cài Colima và khởi động với Rosetta: `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. Nó chạy cùng Docker engine với Docker Desktop, không có app, không có icon trên menu bar.
3. Đừng giả lập cả lần build: dùng `FROM --platform=$BUILDPLATFORM` cho các stage cài đặt và build, để chỉ stage runtime là x86. Trên Mac của mình, việc này giảm build từ khoảng 8 phút xuống 4.
4. Đẩy image lên registry. GHCR miễn phí và có thể để riêng tư; đăng nhập trên server bằng token chỉ có quyền `read:packages`.
5. Trong Coolify, dùng build pack **Docker Image**, tắt deploy khi push, và kích hoạt deploy bằng API (`POST /api/v1/deploy`).
6. Giới hạn số worker build của Next.js (`experimental.cpus`) vừa với bộ nhớ của VM Docker, nếu không build sẽ chết với lỗi "cannot allocate memory".

## Mình đang dùng cấu hình nào

- **Production:** một VPS 2 vCPU và 8 GB RAM, x86_64, chạy Coolify với vài app Next.js.
- **App trong bài này:** chính website này, một app Next.js pre-render khoảng 4.800 trang lúc build (bài blog ở 10 ngôn ngữ).
- **Máy build 1:** một chiếc MacBook Air Intel cũ ở nhà chạy Ubuntu: x86_64, 4 core, 7,3 GB RAM.
- **Máy build 2:** chiếc Mac mình dùng hằng ngày, Apple Silicon (arm64), 24 GB RAM.

Nếu số liệu của bạn khác thì các bước vẫn y như vậy. Phần về bộ nhớ trong [bài về giới hạn bộ nhớ Next.js của mình](/blogs/nextjs-memory-limits-vps-coolify) giải thích vì sao build cần nhiều RAM hơn hẳn app đang chạy.

## Bước 1: build trên máy Linux ở nhà

Máy dễ build nhất là máy có cùng kiến trúc CPU với server. Cái laptop cũ là x86_64 giống VPS của mình, nên image build ở đó chạy thẳng trên server được.

Script deploy trên Mac của mình làm như sau:

1. Gửi working tree sang máy kia qua SSH (`git ls-files` pipe vào `tar`), nên `node_modules`, `.next` và các file `.env` ở lại Mac.
2. Gửi riêng file env dùng lúc build và mount nó như một BuildKit secret, nên nó không bao giờ lọt vào layer của image.
3. Chạy `docker build`, đẩy hai tag (commit và `latest`), rồi gọi Coolify API.

Dockerfile là một setup Docker nhiều stage bình thường cho Next.js. Phần quan trọng là stage build:

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

Và lệnh build:

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` được đưa vào `experimental.cpus` trong `next.config.ts`, quyết định có bao nhiêu worker pre-render trang. Mỗi worker giữ một bản sao riêng của app trong bộ nhớ, nên đây chính là con số quyết định build có vừa hay không:

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

Kết quả: khoảng **25 phút** mỗi lần build (17,5 phút trong đó là pre-render trang với 3 worker), cộng thêm khoảng 4 phút để upload image từ nhà. Chậm, nhưng VPS yên ổn, và đó mới là mục đích.

Cái bẫy: laptop phải bật và truy cập được. Script của mình thử qua mạng LAN trước rồi mới qua Cloudflare Tunnel, vì hostname `.local` chỉ phân giải qua mDNS, mà mDNS không đi qua lại được giữa mạng dây và Wi-Fi nhà mình. Chuyện đó đẩy mình sang nhìn cái máy nhanh hơn đang nằm trên bàn.

## Bước 2: vấn đề của Mac, ARM và x86

Mac của mình là Apple Silicon, tức arm64. VPS của mình là x86_64. Từ đó sinh ra hai vấn đề riêng biệt:

1. **macOS hoàn toàn không chạy được container Linux.** Container dùng chung kernel của máy host, mà macOS không có kernel Linux. Mọi công cụ Docker trên Mac đều chạy một máy ảo Linux nhỏ và chạy container bên trong nó.
2. **Máy ảo đó cũng là arm64.** Một lệnh `docker build` thường trên Mac sẽ tạo image arm64. Chạy nó trên server x86 sẽ lỗi `exec format error`. Bạn phải yêu cầu đúng kiến trúc của server bằng `docker build --platform linux/amd64`.

Vậy máy ảo phải chạy được code x86_64. Có hai cách:

- **Giả lập QEMU** dịch từng lệnh bằng phần mềm. Chạy được ở mọi nơi nhưng chậm hơn nhiều lần, và một lần build Next.js lớn có thể mất hàng giờ hoặc hết bộ nhớ.
- **Rosetta**, trình dịch x86 của Apple, có thể chạy bên trong máy ảo Linux thông qua Virtualization.framework của Apple. Nhanh hơn nhiều. Cả Docker Desktop và Colima đều dùng được.

Còn một lựa chọn thứ ba mà mình tìm ra sau cùng: đừng chạy phần lớn lần build như x86 nữa. Đó là bước 5.

![Sơ đồ cách một Mac Apple Silicon build image Linux x86: macOS arm64 không có kernel Linux, nên Virtualization.framework của Apple chạy một máy ảo Linux arm64 với Docker engine, từ Colima (qua Lima) hoặc Docker Desktop. Các stage build (npm ci, next build) dùng FROM --platform=$BUILDPLATFORM và chạy native trên arm64, không giả lập. Chỉ stage runtime (node_modules production, next start) là linux/amd64 và chạy qua Rosetta. Trước đây cả lần build chạy dưới Rosetta: pre-rendering mất 6,5 phút và việc tải Google Fonts bị timeout ngẫu nhiên. Sau khi đổi: pre-rendering dưới 2 phút, cả lần build khoảng 4 phút, không còn timeout font. Kết quả là một image linux/amd64 chạy nguyên trạng trên VPS x86, vì output của .next chỉ là JavaScript thuần.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205b.svg)

## Bước 3: Docker Desktop

Docker Desktop là lần thử đầu tiên hiển nhiên: `brew install --cask docker-desktop`, mở lên, build. Rosetta được bật sẵn trên Apple Silicon.

Nó chạy được, nhưng trước đó có hai chuyện trục trặc:

1. **Build chết ở trang 625 trên 4.803** với `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`. Thông báo đó không nhắc gì đến bộ nhớ, nhưng đúng là nó: máy ảo chỉ có 3,8 GB (cài đặt cũ từ lần cài trước), các worker Next.js làm đầy nó, và Docker engine bên trong máy ảo bị kill. Sau khi mình tăng bộ nhớ lên 15 GB ở Settings > Resources, chính lần build đó chạy qua.
2. **Mình không script được cài đặt của nó.** Docker Desktop lưu cài đặt trong một file dưới `~/Library/Group Containers/`, thư mục mà macOS bảo vệ. Đọc nó từ terminal sẽ lỗi `Operation not permitted`. Bộ nhớ, Rosetta và "start at login" đều phải bấm trong app.

Với 15 GB và 3 worker, pre-render mất **9,6 phút** và cả lần build khoảng **11 phút**, nhanh hơn laptop hơn gấp đôi, dù mọi lệnh đều đi qua Rosetta.

Điều mình không thích: icon cá voi nằm trên menu bar suốt lúc Docker Desktop chạy, và nó muốn tự khởi động khi đăng nhập. Mình chỉ cần Docker vài phút mỗi lần deploy. Có `docker desktop start` và `docker desktop stop` nên script có thể bật tắt nó, nhưng vẫn là cả một app desktop đầy đủ cho một việc chạy nền.

## Bước 4: Colima, lựa chọn thay Docker Desktop mà mình giữ lại

[Colima](https://github.com/abiosoft/colima) là công cụ dòng lệnh miễn phí, mã nguồn mở, chạy một máy ảo Linux với Docker engine, xây trên [Lima](https://lima-vm.io/) (máy ảo Linux cho macOS). Không có app, không có cửa sổ, không có icon trên menu bar. Bạn dùng cùng lệnh `docker`, cùng Dockerfile và cùng cách đăng nhập registry, và image tạo ra giống hệt, vì engine bên trong chính là engine mà Docker Desktop và server Linux của bạn đang chạy.

Thứ bạn không có: dashboard của Docker Desktop, extension, Docker Scout và nút bật Kubernetes. Một script build không cần cái nào trong số đó.

Cài đặt:

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` dùng Virtualization.framework của Apple, `--vz-rosetta` bật Rosetta cho image x86, và các cài đặt chỉ là flag nên script đặt được. Lần `colima start` đầu tiên tạo máy ảo; các lần sau dùng lại nó.

Trong script deploy của mình, bản build trên Mac bật máy ảo, build rồi tắt nó đi, kể cả khi build lỗi:

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Giải phóng ổ đĩa sau mỗi lần deploy

Tắt máy ảo trả lại bộ nhớ, chứ không trả lại ổ đĩa. Build cache của Docker nằm trong file ổ đĩa của máy ảo, và chỉ trong một buổi tối với ba lần deploy, file đó phình lên 24 GB và Mac của mình chỉ còn 10 GB trống. Sau khi push, image đã nằm trên GHCR, nên không cần giữ gì ở máy nữa. Giờ script dọn dẹp ngay sau khi push:

```bash
free_disk() {
  docker builder prune -af          # the build cache
  docker image prune -af            # local images, already in GHCR
  colima ssh -- sudo fstrim -a      # give the freed blocks back to macOS
}
docker push "$IMAGE:$TAG" && docker push "$IMAGE:latest"
free_disk
stop_vm
```

Dòng cuối rất quan trọng. Xóa file bên trong máy ảo không làm file ổ đĩa trên Mac nhỏ lại: máy ảo phải báo cho macOS biết block nào đang trống. Với `fstrim /`, file vẫn ở mức 21 GB, vì dữ liệu của Docker nằm trên một mount khác bên trong máy ảo. `fstrim -a` trim mọi mount, và file giảm từ 21 GB xuống 2,2 GB.

Đánh đổi là lần deploy sau sẽ build không có cache. Với một app Next.js lớn hơn mà mình deploy theo cùng cách, việc đó mất khoảng 21 phút thay vì 14. Mình chọn ổ đĩa trống. Nếu bạn deploy nhiều lần mỗi ngày, hãy giữ lại một phần cache: `docker builder prune -af --keep-storage 10GB`.

### Thời gian build với Colima

Đây là số liệu khi cả lần build chạy dưới Rosetta. Bước 5 cắt chúng đi một nửa.

| Cấu hình | Worker | Pre-render | Cả lần build |
| --- | --- | --- | --- |
| Colima, 12 GB | 3 | 13,4 phút | khoảng 14 phút |
| Colima, 16 GB | 4 | 6,6 phút | 8 phút 22 giây |
| Colima, 16 GB | 8 | 9,5 phút | khoảng 11 phút |

Nhiều worker hơn không có nghĩa là nhanh hơn: với 8, các worker, tiến trình Next.js chính và Rosetta tranh nhau 8 CPU của máy ảo, và pre-rendering mất 9,5 phút thay vì 6,6. Bốn là điểm cân bằng trên chiếc Mac này.

Với 16 GB và 4 worker, một lần deploy đầy đủ (build, upload lên GHCR, Coolify thay container) mất khoảng **12 phút**. Trên laptop ở nhà mất khoảng 30, còn trên chính VPS thì mất 20+ phút và làm app kia sập. Trong lúc build, máy ảo dùng 16 trên 24 GB của Mac; khi tắt thì nó không dùng gì cả.

## Bước 5: ngừng giả lập build với $BUILDPLATFORM

Colima chạy ổn, nhưng cứ vài lần build lại có một lần chết ngay phút đầu tiên:

```
There was an issue establishing a connection while requesting https://fonts.gstatic.com/s/...woff2
Error: Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'
```

`next/font/google` tải các file font ngay trong lúc build, và site mình dùng năm font chữ viết tay, gồm cả font tiếng Nhật, Trung và Hàn mà Google chia thành hàng trăm file nhỏ. Lúc đầu mình đổ lỗi cho mạng của máy ảo, nhưng nó vượt qua mọi bài kiểm tra: 300 lượt tải song song đúng các file đó đều thành công trong một container thường và trong một bước `docker build`, ba lần liên tiếp. Thứ chậm là chính trình tải. Nó chạy bên trong binary native của Turbopack, và trên Mac binary đó là code x86 chạy qua Rosetta, nên đôi khi hết thời gian chờ.

Cách sửa đúng là đừng chạy build như x86 nữa. Một Dockerfile nhiều stage có thể chạy một số stage trên CPU của chính máy và chỉ stage cuối trên CPU đích. Docker truyền `$BUILDPLATFORM` (máy bạn đang build) cho mọi lần build:

```dockerfile
# Install and build on the build machine's own CPU: native arm64 on a Mac, amd64 on an x86 box.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS deps
# ...npm ci...

FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
# ...COPY, npm run build...

# Production dependencies and the runtime stay on the target platform (linux/amd64).
FROM node:22-bookworm-slim AS prod-deps
# ...npm ci --omit=dev...

FROM node:22-bookworm-slim AS runtime
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build --exclude=node_modules --exclude=.next/cache /app ./
```

Cách này an toàn vì output của `.next` là JavaScript thuần và file tĩnh, chạy được trên mọi CPU. Phần duy nhất của một app Next.js phụ thuộc vào CPU là `node_modules` (các package native như `sharp`), và runtime lấy chúng từ `prod-deps`, được cài cho amd64. Trên máy build x86 thì không có gì thay đổi, vì ở đó `$BUILDPLATFORM` vốn đã là amd64.

Mình kiểm tra kết quả trước khi deploy: `docker image inspect` báo `amd64`, `node -p process.arch` bên trong container in ra `x64`, còn trang chủ, blog và bài này bằng ba ngôn ngữ đều trả về 200.

| Colima, 16 GB, 4 worker | Pre-render | Cả lần build |
| --- | --- | --- |
| Cả lần build dưới Rosetta | 6,6 phút | 8 phút 22 giây |
| Các stage build native (`$BUILDPLATFORM`) | **dưới 2 phút** (116 giây) | **4 phút 6 giây** |

Code compile trong 8 giây thay vì 13 đến 21, và lỗi font biến mất. Một lần deploy đầy đủ từ Mac giờ mất khoảng 7 đến 8 phút, và phần lớn thời gian đó là upload image từ mạng nhà.

## Colima vs Docker Desktop vs máy Linux

| | Máy Linux ở nhà | Docker Desktop | Colima |
| --- | --- | --- | --- |
| Build image x86 | Native | Qua Rosetta (chỉ stage runtime khi dùng `$BUILDPLATFORM`) | Giống Docker Desktop |
| Cả lần build (site này) | ~25 phút | ~11 phút (15 GB, cả lần build dưới Rosetta) | ~4 phút (16 GB, stage build native) |
| GUI hoặc icon menu bar | Không | Có, khi đang chạy | Không |
| Chỉnh cài đặt từ script | Được | Không (file được bảo vệ) | Được (flag) |
| Phải bật và truy cập được | Có | Không | Không |
| Dùng RAM của Mac | Không | Có, khi đang chạy | Có, khi đang chạy |
| Giá | Phần cứng bạn đã có | Miễn phí cho cá nhân và doanh nghiệp nhỏ | Miễn phí, mã nguồn mở |

**OrbStack** là lựa chọn thay thế Docker Desktop phổ biến còn lại (và "orbstack vs docker desktop" là cụm hay được tìm). Đó là một app Mac mượt, nhanh, hỗ trợ Rosetta, miễn phí cho cá nhân. Mình chưa thử, vì mình muốn không có GUI nào cả, và Colima cho đúng điều đó.

## Coolify khớp vào đâu

Coolify có thể chạy một image dựng sẵn thay vì build từ Git. Có bốn thứ cần cài, và mỗi thứ đều khiến mình hỏng một lần.

**1. Image riêng tư cần đăng nhập registry trên server.** Package GHCR của mình là private, nên Coolify pull lỗi cho đến khi server được đăng nhập. Dùng token GitHub chỉ có quyền `read:packages`, và đăng nhập bằng user đang chạy Docker cho Coolify, là root trong bản cài chuẩn:

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

Lần đầu mình thử bằng user thường và lỗi `error saving credentials: ... permission denied`, vì thư mục `~/.docker` của user đó thuộc về root. Máy build cần một token riêng có quyền `write:packages` để push.

**2. Không đổi được build pack của app đang có.** Mình thử đổi app từ Railpack sang Docker Image qua Coolify API và nhận `The selected build pack is invalid`. Tạo một app Docker Image mới rồi chuyển domain sang thì được, đổi lại là mất một phút downtime và phải copy hết env var. Mình đã sửa thẳng trong database của Coolify, sau khi lưu backup dòng đó. Cách này chạy được, nhưng là sửa trực tiếp database production: chỉ làm khi bạn thoải mái với việc hoàn tác nó.

**3. Health check của Coolify cần curl bên trong container.** Nó chạy `curl` (hoặc `wget`) bên trong container của bạn. Các image `node:*-slim` không có cái nào, nên mỗi lần deploy đều bị đánh dấu unhealthy và rollback. Thêm một dòng vào stage runtime:

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. Deploy bằng API và tắt deploy khi push.** Nếu không thì mỗi lần `git push` đều khởi động một lần deploy. Endpoint deploy giờ dùng POST; GET trả về `405` với `This endpoint has changed to a POST request.`:

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

Token chỉ cần quyền **deploy**. Mình để nó trong `.env` của project (đã gitignore), còn `.env.example` ghi biến đó với giá trị giả.

## Thứ tự trong script deploy

`npm run deploy` chọn nơi build, và Coolify không bao giờ build:

![Sơ đồ những việc npm run deploy làm: nếu Colima hoặc Docker Desktop có trên Mac này thì build trên Mac (bật VM, build linux/amd64, thử lại một lần nếu lỗi, push, tắt VM). Nếu không, thử máy Linux ở nhà qua LAN, rồi qua Cloudflare Tunnel, và build ở đó (gửi source, build, push, dọn dẹp). Nếu cả hai đều không được thì dừng với lỗi và site giữ image hiện tại. Cả hai cách build đều kết thúc bằng một lần deploy qua Coolify API: VPS pull latest và thay container khi nó khỏe. Coolify không bao giờ build; git push chỉ để backup code.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` ép dùng máy Linux, mình dùng khi Mac đang bận quay màn hình. Nếu mọi thứ đều lỗi thì cũng không mất gì: site đang chạy giữ nguyên image nó có. Để rollback, đặt image tag của Coolify về một tag commit cũ rồi deploy lại.

## Những lỗi mình đã mắc và cách sửa

| Chuyện gì xảy ra | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| App khác trên VPS trả 503 trong mỗi lần deploy | `next build` trên server 8 GB ngốn khoảng 3,3 GB và gần hết CPU trong 20+ phút | Build ở chỗ khác, pull image |
| Lần build đầu lỗi: "Google OAuth is not configured" | Build cần env var phía server mà chỉ Coolify có | `.env.build` mount như BuildKit secret |
| Image nặng 3 GB trong một layer, nên mỗi lần push upload 3 GB | Dependencies và app nằm chung một `COPY` | Stage production-deps riêng, `COPY --exclude=node_modules --exclude=.next/cache`: hai layer 649 MB và 1,1 GB, tổng 2,7 GB |
| `ssh` tới máy ở nhà lỗi | Tên `.local` chỉ phân giải qua mDNS | Chuyển sang Cloudflare Tunnel |
| Build trên Mac chết với `error reading from server: EOF` | VM Docker hết bộ nhớ (3,8 GB) | Thêm bộ nhớ cho VM; giới hạn worker |
| Không đổi được cài đặt Docker Desktop từ terminal | macOS bảo vệ file cài đặt của nó | Colima: cài đặt là flag |
| Build thử một app lớn hơn chết ở "Collecting page data using 7 workers" với `cannot allocate memory` | Next.js khởi động một worker cho mỗi CPU trừ một; 8 CPU nghĩa là 7 bản sao của một server bundle lớn | Giới hạn `experimental.cpus` (2 worker vừa trong 12 GB) |
| Build trên Mac chết ngẫu nhiên: tải Google Fonts kết thúc bằng "issue establishing a connection" | Cả `next build` chạy như x86 dưới Rosetta, và trình tải font của Turbopack hết thời gian chờ. Mạng của VM vẫn ổn: 300 lượt tải song song chạy được trong container và trong một bước build | `FROM --platform=$BUILDPLATFORM` cho các stage cài đặt và build, để chỉ stage runtime là x86. Container làm nóng và thử lại chỉ giúp được đôi khi |
| `colima delete` gần như không giải phóng ổ đĩa | Colima giữ lại ổ dữ liệu theo mặc định | `colima delete --data` |
| Ổ đĩa Colima vẫn ở mức 21 GB sau khi prune build cache | File ổ đĩa của VM chỉ nhỏ lại khi VM trim nó, và `fstrim /` bỏ qua mount dữ liệu của Docker | `colima ssh -- sudo fstrim -a` sau khi prune: từ 21 GB xuống 2,2 GB |
| Sau khi gỡ Docker Desktop, đăng nhập registry hỏng | `credsStore: desktop` trỏ tới một helper đi kèm Docker Desktop | `brew install docker-credential-helper`, đặt `"credsStore": "osxkeychain"`, đăng nhập lại |
| Bước deploy trả về 405 | Endpoint deploy của Coolify giờ là POST | `curl -X POST` |

## Ưu và nhược điểm của việc build trên Mac

**Ưu điểm**

- Nhanh: khoảng 4 phút cho một lần build từng mất 25 phút trên laptop ở nhà và 20+ phút trên VPS.
- VPS chỉ pull và chạy image, nên một lần deploy không thể làm các app khác thiếu tài nguyên.
- Không tốn phút GitHub Actions, và không cần thêm máy nào phải bật.
- Mỗi bản build có một tag commit, nên rollback chỉ là chọn tag cũ hơn.

**Nhược điểm**

- Mac bận trong những phút đó: quạt chạy, và mất 16 GB RAM.
- Ổ đĩa: ổ của VM và build cache chiếm chỗ. Dung lượng trống của mình tụt từ 46 GB xuống 11 GB sau khi thử app thứ hai lớn hơn. Giờ script xóa cache và image sau mỗi lần push rồi trim VM, nên ổ của VM chỉ quanh mức 2 GB; cái giá là lần sau build không có cache.
- Upload một layer 1 GB từ mạng nhà mất vài phút.
- Pipeline là của bạn: khi Coolify hoặc GHCR đổi gì đó (như endpoint POST), script cần được sửa.

## Thử trước với một app lớn hơn

Trước khi chuyển app thứ hai sang setup này, mình build thử nó một lần trên Colima. Hai bài học:

1. **Để ý số worker.** Next.js dùng một worker cho mỗi CPU trừ một để lấy page data và pre-render. VPS có 2 CPU, nên nó chỉ từng dùng 1 worker. VM trên Mac có 8, khởi động 7, và hết bộ nhớ. Với 2 worker, build mất 14 phút; VPS mất khoảng 40.
2. **Kiểm tra build làm gì ngoài việc build.** App đó chạy database migration và publish static asset lên CDN ngay trong `docker build`. Một bản build thử với cấu hình production sẽ làm thay đổi production. Mình thử bằng `.env` development và tắt upload CDN, rồi chạy image ở máy và kiểm tra endpoint health cùng các trang.

## Câu hỏi thường gặp

### Colima có giống Docker không?
Colima chạy cùng Docker engine (`dockerd`) bên trong một máy ảo Linux, nên lệnh `docker`, Dockerfile, buildx và đăng nhập registry đều hoạt động y hệt, và image giống hệt nhau. Thứ nó bỏ đi là app desktop bao quanh engine: dashboard, extension và icon trên menu bar.

### Colima vs Docker Desktop: nên dùng cái nào?
Nếu bạn muốn GUI, extension hoặc Kubernetes một cú bấm, hãy dùng Docker Desktop. Nếu bạn dùng Docker từ terminal hoặc từ script, Colima nhẹ hơn, không có icon, và cài đặt là flag dòng lệnh. Trong các lần build của mình, Colima với 16 GB và các stage build native là nhanh nhất trong các cấu hình mình đã thử.

### Làm sao build image linux/amd64 trên Mac M1, M2 hoặc M3?
Chạy Docker trong một máy ảo có Rosetta (Colima: `--vz-rosetta`; Docker Desktop: "Use Rosetta for x86_64/amd64 emulation") và build bằng `docker build --platform linux/amd64`. Không có flag platform thì bạn nhận được image arm64, và nó lỗi `exec format error` trên server x86. Còn nhanh hơn nữa: chạy các stage cài đặt và build native bằng `FROM --platform=$BUILDPLATFORM`, khi đó Rosetta chỉ chạy stage runtime nhỏ.

### Vì sao Docker build của mình lỗi "error reading from server: EOF"?
Thường là máy ảo Docker hết bộ nhớ và engine bị kill giữa chừng khi đang build. Hãy cho máy ảo thêm bộ nhớ hoặc giảm độ song song của build. Với Next.js, hạ `experimental.cpus` xuống.

### Làm sao giải phóng dung lượng ổ đĩa mà Colima chiếm?
Xóa build cache và image bằng `docker builder prune -af` và `docker image prune -af`, rồi chạy `colima ssh -- sudo fstrim -a` để máy ảo trả phần dung lượng đã giải phóng lại cho macOS. Không trim thì file ổ đĩa trên Mac không nhỏ lại. Để xóa sạch mọi thứ, `colima delete --data` xóa máy ảo cùng ổ dữ liệu của nó.

### Coolify có pull được image riêng tư từ GHCR không?
Được. Đăng nhập Docker của server vào `ghcr.io` bằng token có `read:packages`, bằng đúng user mà Coolify dùng để chạy Docker (root trong bản cài chuẩn), rồi dùng build pack Docker Image với tên image và tag của bạn.

### Mình có còn cần GitHub Actions không?
Không. Image được build trên máy của bạn và đẩy thẳng lên registry. `git push` chỉ để backup code.

## Bước tiếp theo

Nếu app Next.js của bạn cứ hết bộ nhớ ngay trên VPS, hãy đọc [cách mình đặt giới hạn bộ nhớ cho Next.js trên Coolify](/blogs/nextjs-memory-limits-vps-coolify) và [bài về watchdog cho lỗi heap out of memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog). Nếu một lần deploy Coolify cứ trượt health check, [bài này về health check của Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack) nói về các nguyên nhân hay gặp.
