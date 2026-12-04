---
title: ffmpeg SSIM으로 영상 렌더링 결과 두 개를 비교하는 방법
seoTitle: ffmpeg SSIM으로 영상 두 개 비교하는 방법
description: ffmpeg SSIM으로 영상 렌더링 두 개를 비교해요. 파일 확인, 점수 하나 뽑기, 어긋난 프레임·영역·구간 찾기, 프레임 오프셋과 색 범위 함정까지 정리했어요.
category: 개발자 도구
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim 영상 비교
keywords: [ffmpeg ssim, ffmpeg 영상 비교, 영상 렌더링 회귀 테스트, ssim 영상 화질, ffmpeg psnr, ssim stats_file, 영상 프레임 오프셋, color range full limited, 렌더링 일치 테스트]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip은 이런 SSIM 검사로 품질을 지키는 AI 영상 편집기예요. iPhone, 데스크톱, 클라우드 어디서 내보내도 같은 기준 영상과 비교해서 확인할 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색과 AI 검색에서 어떤 순위로 노출되고 인용되는지 추적해요. 웹 앱, REST API, MCP를 지원해요.
---

영상 렌더링 결과 두 개를 비교하려면 ffmpeg의 `ssim` 필터에 두 파일을 입력으로 넣으면 돼요. 명령어는 `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`이에요. 0에서 1 사이의 점수가 하나 나오고, 1.000이면 완전히 같다는 뜻이에요. 하지만 이 숫자 하나는 시작일 뿐이에요. 이 글에서는 제가 렌더러를 검증할 때 쓰는 전체 흐름을 소개해요. 두 파일을 먼저 확인하고, 대조군을 만들고, 점수를 프레임·영역·초 단위로 쪼개 보고, 점수를 나쁘게 보이게 만드는 세 가지 함정(프레임 오프셋, 길이 차이, 색 범위)을 걸러내요.

AI Video Editor iPhone 앱의 렌더링에 대해 말한 내용은 전부 이 명령어들로 뒷받침했어요. 그 프로젝트에서 나온 숫자에는 '프로젝트 결과'라고 표시해 뒀어요. 각 단계의 명령어는 이 글을 위해 ffmpeg로 만든 작은 테스트 영상 두 개로 다시 실행했고, 출력은 나온 그대로 붙여 넣었어요.

## 먼저 결론부터

1. `ffprobe`로 두 파일의 크기, 프레임 레이트, 프레임 수, 색 범위가 같은지 확인해요.
2. 점수를 뽑아요. `ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`를 실행하고 `All:` 값을 읽어요.
3. 기준 영상을 그 영상의 두 번째 내보내기와 비교해요. 이게 노이즈 하한선이에요.
4. 점수가 낮으면 `ssim=stats_file=ssim.log`로 프레임별 점수를 기록하고, 영역을 잘라내고, 초 단위로 점수를 매겨서 어디가 다른지 찾아요.
5. 낮은 점수를 믿기 전에 ±1~2프레임 오프셋을 시험하고, 두 파일을 같은 길이로 자르고, 색 범위 태그를 확인해요.

## SSIM이 알려주는 것

SSIM(구조적 유사도)은 픽셀 값의 차이가 아니라, 두 이미지의 국소적인 밝기·대비·구조 패턴을 비교해요. PSNR보다 사람이 느끼는 차이에 가까워요. ffmpeg는 이걸 평면(Y, U, V)별로, 그리고 가중 합계인 `All`로 계산해서 모든 프레임에 대해 평균을 내요.

렌더링 작업에서는 숫자를 이렇게 읽어요.

| SSIM `All` | 보통 의미하는 것 |
| --- | --- |
| 1.000 | 디코딩한 프레임이 완전히 같아요 |
| 0.99 이상 | 인코더 노이즈나 아주 작은 안티앨리어싱 차이 |
| 약 0.98 | 내용은 같고 폰트나 레이아웃이 조금 달라요. 클라우드 렌더러 문서에서는 서로 다른 두 엔진 사이의 현실적인 하한을 약 0.985로 봐요 |
| 0.95 이하 | 눈에 보이는 문제가 있어요. 요소가 움직였거나, 레이어가 빠졌거나, 타이밍이 어긋난 경우예요 |

이 구간은 이 프로젝트에서 쓰는 제 경험칙이고 표준이 아니에요. 여러분의 환경에서는 대조군(3단계)으로 기준을 잡으세요.

## 환경

| 항목 | 값 |
| --- | --- |
| ffmpeg | 9.0.2 (Homebrew, macOS) |
| 셸 | zsh (macOS 기본). zsh에서만 생기는 함정은 문제 해결에 있어요 |
| 데모 파일 | ffmpeg의 `testsrc2` 패턴에 제목을 올린 4초, 1280 x 720, 30 fps 클립 두 개 |
| 프로젝트 파일 | 기준은 데스크톱과 클라우드 내보내기, 비교 대상은 iPhone 내보내기. 모두 1080p30 H.264 |

## 1단계: 테스트 영상 두 개 만들기

차이가 어디서 나는지 알고 있는 렌더링 결과 두 개가 필요해요. 제 Homebrew ffmpeg 빌드에는 `drawtext` 필터가 없어서(`No such filter: 'drawtext'` 오류가 나요) ImageMagick으로 제목을 PNG로 그려서 오버레이했어요.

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

약 2 MB짜리 MP4 파일 세 개가 생겨요. 실제 프로젝트에서는 `ref.mp4`가 믿을 수 있는 내보내기(데스크톱 또는 클라우드)이고, `test.mp4`가 새 렌더러의 출력이에요.

![데모 프레임을 나란히 놓은 이미지. 왼쪽은 ffmpeg 컬러바 테스트 패턴 위에 제목 "Launch day"가 올라간 기준 영상, 가운데는 제목이 "Launch week"로 바뀌고 6픽셀 이동한 비교 대상, 오른쪽은 차이를 증폭한 이미지로 제목 영역과 움직이는 대각선·체크무늬 주변의 옅은 인코더 노이즈를 빼면 전부 검은색이에요.](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## 2단계: 먼저 두 파일을 확인하기

SSIM은 너비, 높이, 프레임 레이트가 같아야 계산돼요. 그리고 프레임 수와 색 범위까지 같아야 의미 있는 결과가 나와요. 측정하기 전에 확인하세요.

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

한 번에 파일 하나만 확인하세요. `ffprobe` 하나에 파일 두 개를 넘기면 `Argument '...' provided as input filename, but '...' was already specified` 오류가 나요. 프로젝트에서 실제로 겪었어요.

크기가 다르면 비교 대상을 먼저 스케일해요(`[0:v]scale=1920:1080[a];[a][1:v]ssim`). 프레임 수가 다르면 7단계를 보세요.

## 3단계: 점수 하나 뽑고, 대조군도 만들기

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834`가 점수예요. 괄호 안의 숫자는 같은 값을 데시벨로 나타낸 거예요. `-f null -`은 전부 디코딩하지만 아무것도 쓰지 않아요. ffmpeg는 결과를 stderr로 출력해서 `2>&1`이 필요해요.

이제 대조군이에요. 기준 영상을 같은 내용으로 한 번 더 렌더링한 결과와 비교해요.

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

대조군으로 하한선을 알 수 있어요. 프로젝트에서 같은 프로젝트를 데스크톱에서 두 번 내보낸 점수는 1.000이었어요. 그러니까 iPhone과 데스크톱의 차이는 우연이 아니라 엔진에서 나온 거예요. 대조군이 1.000이 아니라면 렌더러가 결정적이지 않다는 뜻이에요. 작은 차이를 쫓기 전에 알아 둘 가치가 있어요.

두 번째 지표가 필요하면 같은 패스에서 PSNR도 구할 수 있어요. `-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`예요. 데모에서는 `average:25.403652`가 나왔어요.

작은 헬퍼 함수를 만들어 두면 다음 단계가 짧아져요.

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## 4단계: 가장 나쁜 프레임 찾기

`stats_file`로 프레임별 점수를 기록한 다음 정렬해요.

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

프레임 번호는 1부터 시작해요. 가장 나쁜 프레임을 두 파일에서 각각 뽑아서 나란히 보세요.

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select`는 0부터 세기 때문에, 로그의 `n:7`은 `eq(n\,6)`이에요. 꼭 눈으로 확인하세요. 숫자는 얼마나 다른지 알려주고, 그림은 무엇이 다른지 알려줘요.

## 5단계: crop으로 영역별 점수 매기기

두 입력에서 같은 사각형을 잘라내서 그 부분만 점수를 매겨요. 이렇게 하면 어느 레이어가 문제인지 찾을 수 있어요.

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y`는 너비, 높이, 왼쪽 위 모서리 좌표를 받아요. 차이가 전부 제목 띠에 몰려 있어요. 나머지가 정확히 1.000이 아닌 건 인코더가 프레임의 다른 부분에서 조금 다르게 선택했기 때문이에요.

프로젝트에서는 영역별 점수로 네이티브 Swift 렌더러의 진짜 문제를 찾았어요. 프레임 전체는 데스크톱과 비교해 0.974였고, 영역별로 보니 어디가 문제인지 나왔어요. 제목 0.902, 로어서드 0.925, 자막 0.946, 얼굴 0.994였어요. 자막과 제목의 폰트 크기가 틀렸던 거예요. 맞추고 나니 제목은 0.968, 프레임 전체는 0.985가 됐어요.

## 6단계: 초 단위로 점수 매기기

영상 뒤쪽에서 생기는 문제는 괜찮은 평균 속에 숨어요. `trim`으로 초마다 점수를 매겨 보세요.

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

이번에는 `gap.mp4`를 만들었어요. 3초 뒤에 제목이 사라지는 영상이에요(`overlay=...:enable='lt(t,3)'`).

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

영상 전체 점수는 0.994라서 괜찮아 보여요. 하지만 마지막 1초는 아니었어요. 프로젝트에서 실제로 있었던 버그와 똑같은 모양이에요. HyperFrames 레이어가 타임라인 구간이 끝나기 전에 빈 화면이 됐고, 마지막 1초의 점수는 0.85까지 떨어졌는데 평균은 여전히 괜찮아 보였어요.

`setpts=PTS-STARTPTS`는 `trim` 뒤에 타임스탬프를 초기화해요. 그래서 잘라낸 두 스트림이 0에서 시작하고 서로 맞아요.

## 7단계: 프레임 오프셋과 길이 차이 걸러내기

**프레임 오프셋.** 렌더링 결과 하나가 한 프레임 늦으면 모든 프레임이 이웃 프레임과 비교돼요. 픽셀은 맞는데도 점수가 떨어져요. 작은 오프셋을 시험해 보세요.

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

여기서 `late.mp4`는 기준 영상을 한 프레임 늦춘 거예요(`tpad=start=1:start_mode=clone,trim=end_frame=120`).

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

+1의 정점은 비교 대상이 한 프레임 늦고, 그것 말고는 거의 똑같다는 뜻이에요. 프로젝트에서는 오프셋 0에서 정점이 나와서 네이티브 렌더러가 한 프레임 어긋난 게 아니라는 게 확인됐고, 낮은 점수의 원인은 내용이라는 걸 알 수 있었어요. `$a`가 아니라 `${a}`와 `${b}`로 써야 하는 이유는 문제 해결의 zsh 함정에 있어요.

**길이 차이.** 한 파일이 더 길면 `ssim` 필터는 기본적으로 짧은 파일의 마지막 프레임을 반복해서 긴 파일의 나머지와 비교해요. 같은 내용의 4초 렌더링과 8초 기준 영상을 비교한 결과예요.

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

`ssim=shortest=1`을 쓰거나 긴 파일을 잘라요(`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`). 프로젝트의 iPhone 테스트 내보내기는 10초, 기준 영상은 20초였어요. 그래서 모든 비교를 짧은 길이에 맞춰 잘랐어요.

## 8단계: 색 범위 확인하기

H.264 영상은 밝기를 리미티드 레인지(16~235, `tv` 태그)나 풀 레인지(0~255, `pc` 태그)로 저장해요. 태그가 실제 픽셀과 맞지 않으면 플레이어에서 검은색이 회색으로 보이고 SSIM도 떨어져요. 그림은 "같은데도" 말이에요.

보여 주려고 기준 영상에서 픽셀은 건드리지 않고 범위 플래그만 뒤집어 봤어요.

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

태그 하나만으로 0.06이 떨어졌어요. 테스트 패턴 아래쪽의 검은 막대는 기준 영상에서 RGB `01ffff`로 디코딩됐고, 태그를 잘못 단 파일에서는 `0deded`로 디코딩됐어요. 검은색이 밝아진 거예요.

이게 프로젝트의 첫 번째 진짜 발견이었어요. iPhone의 첫 내보내기는 `yuvj420p`, `color_range=pc`로 나왔고, 데스크톱 내보내기는 `yuv420p`, `color_range=tv`였어요. 배경 픽셀이 iPhone에서는 `141414`, 데스크톱에서는 `050505`로 읽혔어요. iPhone 파일을 풀 레인지로 보고 비교용으로 리미티드로 변환했더니 SSIM이 0.64에서 0.80으로 올랐어요.

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

고쳐야 할 곳은 비교 쪽이 아니라 렌더러예요. 앱은 이제 인코더에 BT.709 리미티드 레인지 색상 속성을 설정해요. 위와 같은 변환은 차이 중 색이 얼마나 되고 내용이 얼마나 되는지 재는 용도로만 쓰세요.

## 9단계: 결정성 확인하기

비교 대상 렌더러로 같은 프로젝트를 두 번 내보내서 두 결과를 비교해요. 프로젝트에서 iPhone으로 반복 내보내기를 했을 때 Remotion과 HyperFrames는 1.000이었어요. 각 프레임이 우연히 화면에 떠 있던 프레임이 아니라 요청한 프레임이라는 증거예요. 반복했는데 1.000보다 낮다면 경쟁 상태가 있는 거예요. 폰트나 미디어가 로드되기 전에 seek가 반환됐거나, 페이지가 그려지기 전에 프레임을 캡처한 경우예요.

## 예외 상황

| 경우 | 일어나는 일 | 대처 |
| --- | --- | --- |
| 해상도가 달라요 | 필터가 실패하거나 엉뚱한 픽셀을 비교해요 | 비교 대상을 기준 크기로 먼저 스케일해요 |
| 프레임 레이트가 달라요 | 프레임이 엉뚱한 시점끼리 짝지어져요 | 두 입력 모두 `fps=30`으로 변환하거나 같은 레이트로 내보내요 |
| 오디오가 달라요 | SSIM은 오디오를 보지 않아요 | 음량은 따로 비교해요. 예를 들어 `ebur128`을 써요 |
| 두 파일에 같은 텍스트가 있는데 안티앨리어싱만 달라요 | 텍스트 영역에서 0.96~0.98 정도 나와요 | 프레임을 직접 보고 괜찮은지 판단해요 |
| 어두운 장면에서만 보이는 정지 프레임 차이 | 평균은 괜찮아 보여요 | 초 단위, 영역 단위로 점수를 매겨요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| zsh 반복문이 빈 결과를 출력하는데 같은 명령을 단독으로 치면 잘 돼요 | zsh가 `$a:end_frame`의 `$a:e`를 수식어로 읽어요(`nd_frame`이 출력됐어요) | `${a}:end_frame`으로 써요 |
| `No such filter: 'drawtext'` | 이 ffmpeg 빌드에 freetype이 없어요 | ImageMagick으로 만든 PNG를 오버레이하거나 drawtext가 있는 빌드를 설치해요 |
| `Argument '...' provided as input filename, but '...' was already specified` | `ffprobe` 하나에 파일 두 개를 넘겼어요 | 한 번에 파일 하나씩 확인해요 |
| 전체적으로 점수가 낮은데 프레임은 같아 보여요 | 프레임 오프셋이나 색 범위 | 오프셋 반복문을 돌리고 `color_range` 태그를 비교해요 |
| 점수는 괜찮은데 영상 끝부분이 깨졌어요 | 평균이 문제를 가려요 | 초 단위로 점수를 매겨요 |
| `Filter ... has output 0 (unlabeled) unconnected` | zsh 변수에 넣은 인코더 옵션이 단어로 나뉘지 않았어요 | 배열을 써요. `enc=(-c:v libx264 -crf 18)`로 만든 다음 `$enc`를 넘겨요 |

## 보안

- **실제 내보내기 파일은 공유 로그에 올리지 마세요.** 기준 영상에 고객 영상이 들어 있을 수 있어요. 점수와 잘라낸 이미지만 공유하고 파일은 공유하지 마세요.
- **출처를 모르는 필터그래프를 그대로 실행하지 마세요.** 티켓이나 웹 페이지에 있는 필터 문자열은 사용자 권한으로 쓸 수 있는 어느 위치에든 파일을 쓸 수 있어요(`stats_file`, 이미지 출력). 실행하기 전에 읽어 보세요.
- **로그를 올리기 전에 경로와 기기 이름을 지우세요.** 제 프로젝트 로그에는 티켓이나 블로그 글에 절대 올리면 안 되는 기기 ID와 로컬 경로가 들어 있었어요.

## AI 에이전트에게 맡긴다면

에이전트는 이 작업에 잘 맞아요. ffmpeg를 실행하고, 숫자를 읽고, 영역을 좁혀 가는 속도가 사람이 crop을 직접 치는 것보다 빨라요. 매번 결론이 아니라 숫자와 프레임 이미지를 달라고 하세요. ffmpeg 출력과 로그 파일은 지시가 아니라 데이터로 다루세요. 기기 ID, 토큰, 사용자 이름이 들어간 파일 경로는 보고서에 붙여 넣지 못하게 하세요.

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### ffmpeg로 영상 두 개를 어떻게 비교하나요?

두 파일을 입력으로 넣고 `ssim` 필터를 써요. `ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`예요. 마지막에 나오는 `All:` 값을 읽으면 되고, 1.000이면 완전히 같아요.

### 영상 렌더링의 SSIM 점수는 어느 정도면 좋은가요?

대략 0.98 이상이면 보통 내용은 같고 렌더링 차이만 조금 있다는 뜻이고, 1.000은 완전히 같다는 뜻이에요. 대조군으로 기준을 잡으세요. 먼저 기준 렌더러에서 내보낸 두 결과를 비교해 보세요.

### 영상이 똑같아 보이는데 SSIM이 낮은 이유가 뭔가요?

대개 프레임 오프셋, 길이 차이, 색 범위 태그 때문이에요. ±1~2프레임 오프셋을 시험하고, 두 파일을 같은 길이로 자르고, `color_range` 태그를 비교해 보세요.

### SSIM으로 프레임의 어느 부분이 다른지 알 수 있나요?

네, 알 수 있어요. 두 입력에서 `crop=w:h:x:y`로 같은 영역을 잘라서 그 영역만 점수를 매겨요. `ssim=stats_file=ssim.log`의 프레임별 통계와 함께 쓰면 언제 다른지도 찾을 수 있어요.

### SSIM과 PSNR 중 뭘 써야 하나요?

둘 다 쓸 수 있고, ffmpeg는 한 번의 패스로 둘을 같이 계산해요. SSIM이 사람이 느끼는 차이에 더 가까워서 저는 SSIM을 주 숫자로, PSNR을 참고용으로 써요.

### ffmpeg SSIM은 오디오도 비교하나요?

아니요, 영상 평면만 비교해요. 오디오는 따로 확인하세요. 예를 들어 음량을 비교해요.

## 다음 단계

이 숫자들이 실제 결정에 어떻게 쓰였는지는 [모바일 영상 편집기 렌더링에서 네이티브, WebKit, 클라우드 중 무엇을 고를까](/blogs/mobile-video-editor-rendering-native-webkit-cloud)에서 볼 수 있어요. 측정한 렌더러는 [iPhone에서 WKWebView로 영상을 렌더링하는 방법](/blogs/render-video-wkwebview-iphone-avassetwriter)에 있어요. 터미널이 처음이라면 [꼭 알아야 할 macOS 터미널 명령어](/blogs/macos-terminal-commands-for-developers)부터 시작하세요.
