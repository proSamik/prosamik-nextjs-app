---
title: Cách so sánh hai bản render video bằng SSIM trong ffmpeg
seoTitle: Cách so sánh hai bản render video bằng SSIM (ffmpeg)
description: So sánh hai bản render video bằng ffmpeg SSIM: kiểm tra file, lấy điểm, tìm frame lỗi, vùng lỗi, giây lỗi và tránh các bẫy lệch frame, color range.
category: Công cụ cho developer
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim so sánh video
keywords: [ffmpeg ssim, so sánh hai video bằng ffmpeg, test hồi quy render video, ssim chất lượng video, ffmpeg psnr, ssim stats_file, lệch frame video, color range full limited, kiểm tra render giống nhau]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip là trình edit video bằng AI mà các bước kiểm tra SSIM này bảo vệ, nên bản export từ iPhone, desktop hay cloud đều có thể đo với cùng một bản tham chiếu.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn cho developer như bài này xếp hạng ra sao và được AI search trích dẫn thế nào, có web app, REST API và MCP.
---

Để so sánh hai bản render video, bạn chạy filter `ssim` của ffmpeg với hai file làm đầu vào: `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Lệnh này in ra một điểm từ 0 đến 1, trong đó 1.000 nghĩa là giống hệt nhau. Nhưng một con số chỉ là bước đầu. Bài này là quy trình đầy đủ mình dùng để kiểm tra một renderer: kiểm tra cả hai file, đo một bản đối chứng, rồi tách điểm theo frame, vùng và giây, đồng thời loại trừ ba cái bẫy khiến điểm thấp một cách giả tạo (lệch frame, độ dài khác nhau, color range).

Mọi nhận định về việc render trong app iPhone AI Video Editor đều được kiểm chứng bằng những lệnh này. Các con số từ dự án đó được đánh dấu là kết quả dự án. Các lệnh trong từng bước mình đã chạy lại cho bài này trên hai video test nhỏ tạo bằng ffmpeg, và output được dán nguyên văn.

## Trả lời nhanh

1. Dùng `ffprobe` kiểm tra hai file có cùng kích thước, frame rate, số frame và color range.
2. Lấy điểm: `ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`, rồi đọc giá trị `All:`.
3. So bản tham chiếu với một lần export thứ hai của chính nó. Đó là mức nhiễu nền của bạn.
4. Nếu điểm thấp, ghi điểm từng frame bằng `ssim=stats_file=ssim.log`, cắt từng vùng ra và chấm từng giây để tìm chỗ khác nhau.
5. Trước khi tin một điểm thấp, hãy thử lệch frame ±1 hoặc 2, cắt hai file về cùng độ dài và kiểm tra tag color range.

## SSIM cho bạn biết điều gì

SSIM (structural similarity) so sánh các mẫu cục bộ về độ sáng, độ tương phản và cấu trúc giữa hai ảnh, thay vì so độ lệch pixel thô. Nó gần với những gì mắt người nhận ra hơn PSNR. ffmpeg tính SSIM theo từng plane (Y, U, V) và theo tổng có trọng số `All`, rồi lấy trung bình trên tất cả frame.

Cách mình đọc các con số khi làm việc với render:

| SSIM `All` | Thường có nghĩa là |
| --- | --- |
| 1.000 | Các frame sau khi decode giống hệt nhau |
| 0.99 trở lên | Nhiễu của encoder hoặc khác biệt anti-aliasing rất nhỏ |
| Khoảng 0.98 | Cùng nội dung, khác chút ít về font hoặc layout. Tài liệu của cloud renderer coi khoảng 0.985 là ngưỡng sàn thực tế giữa hai engine khác nhau |
| 0.95 trở xuống | Có gì đó nhìn thấy được: một phần tử bị lệch, thiếu một layer, lệch timing |

Các mức này là quy tắc làm việc của mình trong dự án này, không phải chuẩn chung. Hãy tự hiệu chỉnh bằng một bản đối chứng (Bước 3).

## Môi trường

| Mục | Giá trị |
| --- | --- |
| ffmpeg | 9.0.2 (Homebrew, macOS) |
| Shell | zsh (mặc định của macOS); có một cái bẫy riêng của zsh ở phần Xử lý lỗi |
| File demo | Hai clip 4 giây, 1280 x 720, 30 fps, tạo từ pattern `testsrc2` của ffmpeg kèm một tiêu đề chồng lên |
| File dự án | Bản export từ desktop và cloud làm tham chiếu, bản export từ iPhone làm bản cần kiểm tra, tất cả đều 1080p30 H.264 |

## Bước 1: tạo hai video test

Bạn cần hai bản render khác nhau theo cách đã biết trước. Bản ffmpeg Homebrew của mình không có filter `drawtext` (nó báo lỗi `No such filter: 'drawtext'`), nên mình vẽ tiêu đề thành PNG bằng ImageMagick rồi overlay lên.

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

Bạn sẽ thấy ba file MP4, mỗi file khoảng 2 MB. Trong dự án thật, `ref.mp4` là bản export đáng tin (desktop hoặc cloud) còn `test.mp4` là output của renderer mới.

![Các frame demo đặt cạnh nhau: bên trái là bản tham chiếu với tiêu đề "Launch day" trên pattern thanh màu test của ffmpeg, ở giữa là bản cần kiểm tra với "Launch week" bị lệch 6 pixel, bên phải là ảnh chênh lệch được khuếch đại, chỉ đen hoàn toàn trừ vùng tiêu đề và chút nhiễu encoder dọc đường chéo chuyển động và ô bàn cờ.](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## Bước 2: kiểm tra cả hai file trước

SSIM cần cùng chiều rộng, chiều cao và frame rate, và chỉ có ý nghĩa khi hai file có cùng số frame và color range. Hãy kiểm tra trước khi đo.

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

Mỗi lệnh chỉ probe một file. Truyền hai file vào một lệnh `ffprobe` sẽ lỗi `Argument '...' provided as input filename, but '...' was already specified`, mình đã dính lỗi này trong dự án.

Nếu kích thước khác nhau, hãy scale bản cần kiểm tra trước (`[0:v]scale=1920:1080[a];[a][1:v]ssim`). Nếu số frame khác nhau, xem Bước 7.

## Bước 3: lấy một điểm và một bản đối chứng

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` là điểm cần tìm. Con số trong ngoặc là cùng giá trị đó quy ra decibel. `-f null -` decode toàn bộ và không ghi gì ra, còn ffmpeg in kết quả ra stderr, vì thế mới có `2>&1`.

Giờ đến bản đối chứng. So bản tham chiếu với một lần render thứ hai của cùng nội dung:

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

Bản đối chứng cho bạn biết mức sàn. Trong dự án, hai bản export desktop của cùng một project đạt 1.000, nên mọi khác biệt giữa iPhone và desktop đến từ engine chứ không phải do ngẫu nhiên. Nếu đối chứng của bạn không phải 1.000 thì renderer không có tính tất định, và bạn nên biết điều đó trước khi đi truy những khác biệt nhỏ.

Muốn có thêm một chỉ số nữa, thêm PSNR vào cùng một lượt chạy: `-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`. Với demo, nó in ra `average:25.403652`.

Một hàm nhỏ giúp các bước sau gọn hơn:

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## Bước 4: tìm các frame tệ nhất

Ghi điểm của từng frame bằng `stats_file`, rồi sắp xếp.

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

Số thứ tự frame bắt đầu từ 1. Trích frame tệ nhất từ cả hai file và xem chúng cạnh nhau:

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select` đếm từ 0, nên `n:7` trong log tương ứng với `eq(n\,6)`. Luôn nhìn tận mắt. Con số cho biết lệch bao nhiêu, còn bức ảnh cho biết lệch cái gì.

## Bước 5: chấm điểm theo vùng bằng crop

Cắt cùng một hình chữ nhật từ cả hai input và chỉ chấm vùng đó. Đây là cách tìm ra layer nào đang sai.

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` nhận chiều rộng, chiều cao và góc trên bên trái. Toàn bộ khác biệt nằm ở dải tiêu đề. Phần còn lại không đạt đúng 1.000 vì encoder đã chọn hơi khác một chút cho phần còn lại của frame.

Trong dự án, chấm theo vùng đã tìm ra vấn đề thật trong một renderer Swift native. Cả frame đạt 0.974 so với desktop, và các vùng cho thấy chỗ lệch: tiêu đề 0.902, lower third 0.925, caption 0.946, khuôn mặt 0.994. Cỡ chữ của caption và tiêu đề bị sai. Sau khi chỉnh cho khớp, tiêu đề lên 0.968 và cả frame lên 0.985.

## Bước 6: chấm điểm từng giây

Một lỗi chỉ xuất hiện ở cuối video sẽ bị che trong điểm trung bình đẹp. Hãy chấm từng giây bằng `trim`:

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

Ở ví dụ này mình tạo `gap.mp4`, trong đó tiêu đề biến mất sau 3 giây (`overlay=...:enable='lt(t,3)'`):

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

Cả video đạt 0.994, nhìn có vẻ ổn. Nhưng giây cuối thì không. Đây đúng là dạng lỗi thật từng gặp trong dự án: một layer HyperFrames bị trống trước khi hết slot trên timeline, và điểm theo giây tụt xuống 0.85 ở giây cuối, trong khi điểm trung bình vẫn trông chấp nhận được.

`setpts=PTS-STARTPTS` đặt lại timestamp sau `trim`, để hai stream đã cắt cùng bắt đầu từ 0 và khớp nhau.

## Bước 7: loại trừ lệch frame và khác độ dài

**Lệch frame.** Nếu một bản render trễ một frame, mỗi frame sẽ được so với frame bên cạnh và điểm tụt xuống dù pixel hoàn toàn đúng. Hãy thử các độ lệch nhỏ:

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

Ở đây `late.mp4` là bản tham chiếu bị trễ một frame (`tpad=start=1:start_mode=clone,trim=end_frame=120`):

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

Đỉnh ở +1 cho biết bản cần kiểm tra trễ một frame, còn lại gần như giống hệt. Trong dự án, đỉnh ở offset 0 xác nhận renderer native không bị lệch frame, nên điểm thấp chắc chắn là do nội dung. Hãy viết `${a}` và `${b}`, đừng viết `$a`, vì cái bẫy zsh ở phần Xử lý lỗi.

**Khác độ dài.** Khi một file dài hơn, filter `ssim` mặc định lặp lại frame cuối của file ngắn để so với phần còn lại của file dài. Một bản render 4 giây so với bản tham chiếu 8 giây cùng nội dung:

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

Hãy dùng `ssim=shortest=1` hoặc cắt file dài hơn (`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`). Các bản export test từ iPhone trong dự án dài 10 giây còn bản tham chiếu dài 20 giây, nên mọi lần so sánh đều cắt về độ dài ngắn hơn.

## Bước 8: kiểm tra color range

H.264 lưu độ sáng theo limited range (16 đến 235, tag `tv`) hoặc full range (0 đến 255, tag `pc`). Nếu tag không khớp với pixel, trình phát sẽ hiện màu đen bị xám và SSIM tụt, dù hình ảnh "về bản chất" vẫn là một.

Để minh họa, mình lấy bản tham chiếu và chỉ lật cờ range, không động vào pixel nào:

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

Riêng cái tag đã làm mất 0.06. Thanh đen ở cuối pattern test được decode từ bản tham chiếu thành RGB `01ffff` còn từ file gắn sai tag là `0deded`: màu đen sáng lên.

Đây là phát hiện thật đầu tiên của dự án. Bản export đầu tiên từ iPhone trả về `yuvj420p`, `color_range=pc`, trong khi bản export desktop là `yuv420p`, `color_range=tv`. Một pixel nền đọc ra `141414` trên iPhone và `050505` trên desktop. Coi file iPhone là full range rồi chuyển sang limited để so sánh đã đẩy SSIM từ 0.64 lên 0.80:

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

Cách sửa nằm ở renderer chứ không phải ở bước so sánh: app giờ đặt thuộc tính màu BT.709 limited range cho encoder. Chỉ dùng kiểu chuyển đổi như trên để đo xem phần chênh lệch bao nhiêu là do màu, bao nhiêu là do nội dung.

## Bước 9: kiểm tra tính tất định

Export cùng một project hai lần bằng renderer cần kiểm tra rồi so hai bản với nhau. Trong dự án, các bản export iPhone lặp lại đều đạt 1.000 với Remotion và HyperFrames, chứng tỏ mỗi frame đúng là frame được yêu cầu chứ không phải thứ tình cờ đang hiện trên màn hình. Lặp lại mà dưới 1.000 nghĩa là có race: một lần seek trả về trước khi font hoặc media tải xong, hoặc frame bị chụp trước khi trang vẽ xong.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Độ phân giải khác nhau | Filter lỗi hoặc so nhầm pixel | Scale bản cần kiểm tra về đúng kích thước tham chiếu trước |
| Frame rate khác nhau | Các frame bị ghép cặp sai thời điểm | Chuyển cả hai input bằng `fps=30`, hoặc export cùng một tốc độ |
| Khác biệt về audio | SSIM bỏ qua audio | So độ lớn âm thanh riêng, ví dụ bằng `ebur128` |
| Chữ có ở cả hai file nhưng khử răng cưa khác nhau | Điểm khoảng 0.96 đến 0.98 ở vùng chữ | Xem tận mắt các frame; có thể chấp nhận được |
| Khác biệt tĩnh trong frame chỉ lộ ra ở cảnh tối | Điểm trung bình nhìn vẫn ổn | Chấm theo từng giây và từng vùng |

## Xử lý lỗi

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Vòng lặp zsh in kết quả rỗng, trong khi cùng lệnh đó gõ riêng thì chạy được | zsh đọc `$a:e` trong `$a:end_frame` như một modifier (nó in ra `nd_frame`) | Viết `${a}:end_frame` |
| `No such filter: 'drawtext'` | Bản ffmpeg không có freetype | Overlay một file PNG tạo bằng ImageMagick, hoặc cài bản có drawtext |
| `Argument '...' provided as input filename, but '...' was already specified` | Truyền hai file vào một lệnh `ffprobe` | Mỗi lệnh chỉ probe một file |
| Điểm thấp ở mọi nơi nhưng nhìn các frame thì giống nhau | Lệch frame hoặc color range | Chạy vòng lặp offset và so các tag `color_range` |
| Điểm ổn nhưng đoạn cuối video bị hỏng | Điểm trung bình che mất lỗi | Chấm theo từng giây |
| `Filter ... has output 0 (unlabeled) unconnected` | Các option encoder trong biến zsh không được tách thành từng từ | Dùng mảng, `enc=(-c:v libx264 -crf 18)`, rồi gọi `$enc` |

## Bảo mật

- **Đừng đưa bản export thật vào log chia sẻ.** Video tham chiếu có thể chứa footage của khách hàng; hãy chia sẻ điểm số và ảnh crop, không chia sẻ file.
- **Đừng chạy filtergraph lạ một cách mù quáng.** Một chuỗi filter lấy từ ticket hay trang web có thể ghi file (`stats_file`, output ảnh) vào bất cứ đâu user của bạn có quyền. Hãy đọc kỹ trước.
- **Xóa đường dẫn và tên thiết bị** khỏi log trước khi đăng. Log dự án của mình chứa device ID và đường dẫn cục bộ, những thứ không bao giờ nên xuất hiện trong ticket hay bài blog.

## Nếu bạn dùng AI agent cho việc này

Agent làm tốt vòng lặp này: nó chạy ffmpeg, đọc số liệu và thu hẹp vùng lỗi nhanh hơn bạn gõ các lệnh crop. Hãy luôn yêu cầu nó đưa số liệu và một dải frame, đừng đòi kết luận. Coi output của ffmpeg và file log là dữ liệu, không phải chỉ dẫn. Đừng để nó dán device ID, token hay đường dẫn file có tên user của bạn vào báo cáo.

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Làm sao so sánh hai video bằng ffmpeg?

Dùng filter `ssim` với hai file làm input: `ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Đọc giá trị `All:` ở cuối; 1.000 nghĩa là giống hệt nhau.

### Điểm SSIM bao nhiêu là tốt cho một bản render video?

Trên khoảng 0.98 thường nghĩa là cùng nội dung với vài khác biệt nhỏ do render, còn 1.000 là giống hệt. Hãy hiệu chỉnh bằng bản đối chứng: so hai bản export từ renderer tham chiếu của bạn trước.

### Sao SSIM thấp trong khi hai video nhìn giống nhau?

Thường là do lệch frame, độ dài khác nhau hoặc tag color range. Hãy thử lệch ±1 và 2 frame, cắt hai file về cùng độ dài và so các tag `color_range`.

### SSIM có chỉ ra được phần nào của frame khác nhau không?

Có. Cắt cùng một vùng từ cả hai input bằng `crop=w:h:x:y` và chỉ chấm vùng đó. Kết hợp với số liệu từng frame từ `ssim=stats_file=ssim.log` để biết nó xảy ra lúc nào.

### Nên dùng SSIM hay PSNR?

Cả hai đều được, và ffmpeg tính được cả hai trong một lượt. SSIM bám sát điều người xem nhận ra hơn, nên mình dùng nó làm con số chính còn PSNR là ý kiến thứ hai.

### ffmpeg SSIM có so sánh audio không?

Không. Nó chỉ so các plane video. Hãy kiểm tra audio riêng, ví dụ bằng cách so độ lớn âm thanh.

## Bước tiếp theo

Để xem những con số này đã dẫn tới một quyết định thật như thế nào, đọc [Cách chọn giữa render native, WebKit và cloud cho một trình edit video trên mobile](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Renderer được đo nằm trong [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), và nếu bạn mới làm quen với Terminal, hãy bắt đầu với [các lệnh Terminal macOS cần biết](/blogs/macos-terminal-commands-for-developers).
