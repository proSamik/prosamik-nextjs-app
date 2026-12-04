---
title: Homebrew로 Mac 앱 배포하는 법 (직접 만든 tap과 공식 cask)
seoTitle: Homebrew cask와 tap으로 Mac 앱 배포하는 방법
description: 직접 만든 tap으로 Mac 앱을 Homebrew에 올리고, 릴리스 스크립트로 cask의 version과 sha256을 자동 갱신해요. 공식 cask 심사에서 보는 항목도 정리했어요.
category: 개발자 도구
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask mac 앱 배포
keywords: [homebrew tap 만들기, homebrew cask 만들기, brew install cask 내 앱, homebrew-cask pull request, brew audit new cask, brew trust tap, homebrew cask sha256 업데이트, homebrew livecheck electron_builder, homebrew 인지도 조건, homebrew cask binary]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: Subclip 데스크톱 영상 편집기는 자체 Homebrew tap으로 macOS에 설치할 수 있고, 릴리스 스크립트가 배포할 때마다 cask를 갱신해요.
rankizzBlurb: Rankizz는 개발자 가이드가 Google에서 상위에 노출되는지, AI 검색에 인용되는지를 웹 앱, REST API, MCP 서버로 추적해요.
---

Mac 앱을 Homebrew로 배포하는 방법은 두 가지예요. 하나는 직접 만든 tap이에요. GitHub에 파일 하나만 push하면 바로 공개돼요. 다른 하나는 공식 `homebrew-cask` 저장소로, pull request와 심사가 필요해요. 이 글에서는 둘 다 다뤄요. 동작하는 cask 파일, 릴리스할 때마다 version과 sha256을 갱신하는 릴리스 스크립트 단계, 최신 Homebrew에서 사용자가 입력해야 하는 정확한 명령어, 그리고 공식 심사에서 무엇을 보는지까지 담았어요.

실제로 만들어 본 경험을 바탕으로 썼어요. 제 데스크톱 영상 편집기 Subclip은 공개 tap인 [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap)으로 배포하고 있고, 같은 앱을 공식 cask 목록에도 제출했어요. tap은 잘 동작해요. 공식 제출은 자동 검사를 모두 통과했지만, 인지도(notability) 심사에서 멈췄어요. 자세한 이야기는 뒤에서 할게요. 예제 코드의 이름은 모두 가짜예요(`my-app`, `downloads.example.com`).

![다이어그램: 릴리스 스크립트가 버전이 붙은 공증된 .dmg를 다운로드 서버에 올리고, 공개 상태인지 확인한 뒤 sha256을 계산해요. 그다음 tap 저장소를 clone해서 Casks/my-app.rb의 version과 sha256 줄을 고쳐 쓰고 push해요. 사용자는 brew tap, brew trust, brew install을 실행하고, Homebrew는 버전이 붙은 URL에서 .dmg를 내려받아 sha256을 확인한 뒤 앱을 /Applications에 설치해요. 별도 경로로, Homebrew/homebrew-cask에 보낸 pull request가 자동 검사와 메인테이너 심사를 거치는 흐름도 보여 줘요.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## 빠른 답

1. 본인 계정이나 조직 아래에 `homebrew-tap`이라는 이름의 공개 GitHub 저장소를 만들어요. Homebrew는 `homebrew-` 접두사를 떼고 처리하기 때문에, 사용자는 `<owner>/tap`으로 tap해요.
2. `Casks/my-app.rb`를 추가해요. `version`, `sha256`, 버전이 들어간 `url`, `name`, `desc`, `homepage`, `app`, `livecheck` 블록을 넣어요.
3. `brew style`과 `brew audit --cask --online --strict`로 검사하고, 직접 한 번 설치해 봐요.
4. 릴리스 스크립트에서 새 `.dmg`가 공개된 뒤에 `version`과 `sha256` 줄을 고쳐 쓰고 tap에 push해요.
5. 사용자에게는 명령어 세 개를 한꺼번에 알려 줘요. 최신 Homebrew에서는 서드파티 tap을 명시적으로 tap하고 trust해야 해요.

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## 테스트한 환경

| 항목 | 내용 |
|---|---|
| 기기 | Apple 실리콘 Mac |
| Homebrew | 7.0.16 (`brew trust`가 있는 버전) |
| 앱 | Electron 앱, arm64 `.dmg`, Developer ID 서명 및 공증 완료 |
| 다운로드 호스팅 | 오브젝트 스토리지 앞에 둔 CDN, `releases/1.2.3/My-App-1.2.3-arm64.dmg` 같은 버전별 경로 |
| 업데이트 피드 | electron-updater의 `latest-mac.yml` |
| Linux 테스트 | Linux 머신의 일회용 `homebrew/brew` Docker 컨테이너 |
| tap | 공개 GitHub 저장소, cask 파일 하나, 릴리스 스크립트가 직접 push |

## 내 tap과 공식 cask 중 어느 쪽이 좋을까

| | 내 tap | 공식 homebrew-cask |
|---|---|---|
| 설치 명령어 | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| 공개까지 걸리는 시간 | push하는 즉시 | 심사를 통과하면 그 이후 |
| 결정하는 사람 | 나 | Homebrew 메인테이너 |
| 인지도 규칙 | 없음 | 있음: 내 채널 밖에서의 대중적 관심을 보여 줘야 해요 |
| 업데이트 | 릴리스 스크립트가 push | Homebrew 자동화가 `livecheck`로 버전을 올릴 수 있고, bump PR을 직접 열 수도 있어요 |
| cask 이름 | 내가 정함 (`my-app`) | 앱 이름에서 자동 생성 (`brew generate-cask-token`) |
| AI 사용 규정 | 없음 | 공개 필수, 리뷰어에게 하는 답변은 내 말로 써야 해요 |

**오늘 바로 배포하고 싶거나, 릴리스를 자주 하거나, 앱이 아직 새롭다면 내 tap을 고르세요.** **진짜 대중적 관심을 보여 줄 수 있다면 공식 목록에 제출하세요.** 독립 매체의 기사, Homebrew에 넣어 달라는 요청, 유명한 오픈소스 저장소 같은 것들이에요. 둘 다 해도 돼요. PR이 대기하는 동안에도 tap은 계속 동작해요.

## 1단계: tap 저장소 만들기

tap은 `Casks/` 폴더가 있는 Git 저장소예요. 저장소 이름은 `homebrew-`로 시작해야 해요.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

설치 명령어와 삭제 명령어를 적은 짧은 README도 추가해 두세요. 검색으로 이 저장소에 들어오는 사람이 많아서, Homebrew 사용자에게는 이 저장소가 설치 안내 페이지가 돼요. [Subclip tap README](https://github.com/subclip-app/homebrew-tap)가 실제 예시예요.

## 2단계: cask 작성하기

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

각 부분이 하는 일이에요.

- **`#{version}`이 들어간 `url`.** URL은 버전마다 바뀌어야 해요. `latest.dmg` 같은 고정 링크를 쓰면 릴리스하는 순간 sha256 검증이 깨지고, 공식 audit도 거부해요.
- **`strategy :electron_builder`를 쓴 `livecheck`.** Homebrew가 electron-updater 피드를 읽어서 최신 버전을 알아내요. livecheck가 없으면 내 스크립트 밖에서는 새 버전이 나왔다는 걸 아무도 몰라요.
- **`auto_updates true`.** 앱이 스스로 업데이트한다는 뜻이에요. `brew upgrade`가 앱과 충돌하지 않게 해 줘요.
- **`depends_on macos: :ventura`.** 심볼 형식으로 써요. 처음에 `">= :ventura"` 문자열로 썼더니 `brew style`이 지적했어요.
- **`binary`.** 선택 사항이에요. Homebrew의 `bin` 폴더에 명령어를 링크해 줘요. 제 앱은 `subclip` 명령어를 추가해서, 터미널 사용자나 AI 에이전트가 앱을 헤드리스로 실행하거나 로컬 MCP 설정을 출력할 수 있어요.
- **`zap trash`.** `brew uninstall --zap`을 할 때만 실행돼요. 앱이 실제로 만드는 경로만 적으세요. 저는 실제 설치본에서 하나씩 확인했고, 존재하지 않던 "Saved Application State" 하나를 지웠어요. 사용자의 문서는 절대 넣지 마세요.

다른 사람에게 보여 주기 전에 먼저 검사해요.

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

`brew style`에서 지적이 없고, `audit`에서도 다운로드 로그 말고는 아무 출력이 없어야 해요. 그다음 실제 앱을 건드리지 않도록 임시 폴더에 설치해 봐요.

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## 3단계: 최신 Homebrew에서 tap으로 설치하기

Homebrew 7.0.16에서는 서드파티 tap을 `brew install` 한 줄로 설치할 수 없어요. 줄여 쓰는 방법을 하나씩 다 시험해 봤어요.

| 실행한 명령어 | 결과 |
|---|---|
| `brew install --cask my-org/tap/my-app`만 실행 | 실패: tap이 더 이상 자동으로 추가되지 않아요 ("This command requires the tap ... tap it explicitly and then try again") |
| `brew tap` 다음에 `brew install` | 실패: `Refusing to load cask ... from untrusted tap` |
| `brew tap` 전에 `brew trust` | trust는 기록되지만, install이 여전히 명시적인 tap을 요구해요 |
| `brew tap`, `brew trust --cask`, `brew install --cask` | 성공 |

![다이어그램: Homebrew 7의 설치 순서. brew install만 하면 "requires the tap"에서 멈춰요. brew tap으로 저장소를 추가해도 install이 "Refusing to load cask from untrusted tap"에서 멈춰요. brew trust --cask가 cask를 trust.json에 기록해요. 그제야 brew install --cask가 버전이 붙은 .dmg를 내려받고 sha256을 확인한 뒤 앱을 /Applications로 복사해요.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

그러니 tap, trust, install이 최소 조건이에요. 웹사이트에는 `&&`로 이어 붙여서 한 번만 복사해도 되게 해 주세요. `brew trust`는 Homebrew 설정 폴더의 `trust.json`에 기록해요. cask 하나만(`--cask`), 혹은 tap 전체를(`--tap`) trust할 수 있어요. cask 하나만 trust하는 쪽이 범위가 좁아서, 저는 사용자에게 이쪽을 안내해요.

주의할 점이 하나 있어요. Linux에서 쓴 `homebrew/brew` Docker 이미지는 `brew trust`를 아예 몰랐어요(`Unknown command: brew trust`). trust에 의존하는 설치 문서를 쓰기 전에 `brew --version`을 확인하세요. 그리고 오래된 버전을 위해 README에는 `brew tap`과 `brew install`만 쓰는 방법도 남겨 두세요.

## 4단계: 릴리스 스크립트에서 cask 갱신하기

`version`과 `sha256`을 손으로 고치는 일은 꼭 까먹게 돼요. macOS 릴리스의 마지막 단계로 넣어 두세요. 새 `.dmg`를 업로드하고 공개 상태까지 확인한 뒤에 실행해요. 제 파이프라인에서는 `verify-public` 다음에 돌아가요([재개할 수 있는 멀티 OS Electron 릴리스 파이프라인](/blogs/electron-release-pipeline-multi-os-resumable) 참고).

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

이렇게 만든 이유예요.

- **파일이 공개된 뒤에 실행해요.** cask가 아직 올라가지 않은 URL을 가리키면, 그동안 모든 `brew install`이 다운로드에서 실패해요.
- **업로드한 파일의 해시를 구해요.** 새로 다운로드한 파일이 아니라 로컬 빌드 결과물로 계산해요. 둘이 다르면 뭔가 잘못된 거고, `brew`가 사용자에게 알려 줄 거예요.
- **`version` 줄이 0개이거나 2개인 cask는 거부해요.** 형태가 바뀐 파일에 정규식으로 치환하면 조용히 엉뚱한 결과가 나와요. 이 검사가 그걸 잡아 줘요. `on_macos`와 `on_linux` 블록이 있는 cask는 형태가 달라서(엣지 케이스 참고), Linux를 추가하면 bump 코드도 고쳐야 해요.
- **멱등하게 만들어요.** cask가 이미 이 version과 sha256이면 아무것도 하지 않아요. 릴리스를 다시 돌려도 빈 커밋이 생기지 않아요.
- **건너뛰는 플래그를 달아요.** 제 스크립트에는 `--no-homebrew`가 있고, 이 단계만 나중에 따로 실행할 수도 있어요.

push하려면 tap에 쓰기 권한이 있는 Git 자격 증명이 필요해요. 내 모든 저장소에 쓰는 개인 토큰 말고, 이 저장소 하나로 제한한 deploy key나 토큰을 쓰세요.

## 5단계: 공식 homebrew-cask에 제출하기

tap 없이 `brew install --cask my-app`으로 설치되게 하려면, `Homebrew/homebrew-cask`에 `Casks/<first letter>/<token>.rb`를 추가하는 pull request를 열어요.

**이름은 내가 고를 수 없어요.** Homebrew가 앱 이름에서 token을 만들어요. 빌드한 `.app`에 대해 Homebrew 도구를 실행해요.

```bash
brew generate-cask-token "/path/to/My App.app"
```

"AI Video Editor by Subclip"은 `subclip`이 아니라 `ai-video-editor-by-subclip`이 나왔어요. 그래도 `binary` stanza로 짧은 명령어 이름은 설치할 수 있어요.

**PR을 열기 전에, 그쪽에서 돌리는 검사를 똑같이 돌려 보세요.** token을 맞추려고 임시 로컬 tap을 썼어요.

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

`brew audit --new`는 새로 들어오는 cask를 위한 더 엄격한 audit이에요. Mac 앱에는 사실상 이런 조건이 필요해요.

- **서명과 공증**이 끝난 앱. Gatekeeper가 허용해야 해요.
- sha256이 가리키는 파일 그대로를 내려 주는 **버전이 붙은 다운로드 URL**.
- **안정 버전** (메인 cask에는 베타 금지).
- 동작하는 **livecheck**, 또는 Homebrew가 따라갈 수 있는 업데이트 방식.

그리고 어떤 도구도 확인해 주지 않는 부분이 있어요.

- **먼저 닫힌 PR을 검색하세요.** 앱 이름으로 찾아봐요. 전에 거절된 적이 있다면 이유를 읽어요.
- **AI 사용 공개.** PR 템플릿에 AI 사용 체크박스가 있어요. 에이전트가 cask를 쓰는 데 도움을 줬다면 그렇게 밝히고, 모든 줄을 직접 검토한 뒤에 체크하세요.
- **리뷰어에게는 직접 답하세요.** AI가 쓴 답변은 규칙상 허용되지 않아요.
- **cask당 커밋은 하나.** 브랜치에 커밋이 두 개라면, 요청받기 전에 squash하세요.

### 제 제출은 어떻게 됐을까

자동 검사는 Homebrew 자체 설치 테스트까지 포함해 전부 통과했어요. 같은 파일에서 Linux(AppImage)용으로도 cask를 확장하고 `homebrew/brew` 컨테이너에서 테스트했어요. 그러자 메인테이너가 [인지도 규칙](https://docs.brew.sh/Package-Acceptance-Policy#notability)을 적용했어요. 공개 코드 저장소가 없는 직접 제출 앱은 pull request에 대중적 관심의 증거를 보여 줘야 해요. 저는 제 애널리틱스의 가입자 수를 제시했어요. 돌아온 답은 그걸로는 기준에 못 미친다는 거였어요. 기준은 내 채널 밖에서의 관심이에요. 예를 들면 독립 매체의 기사나, Homebrew에 넣어 달라는 사람들의 요청이에요.

공정한 판단이고, 대부분의 인디 개발자가 부딪힐 부분이에요. PR은 그런 증거를 보여 줄 수 있을 때까지 열어 둔 채 기다리고 있어요. 그동안 tap은 모든 Homebrew 사용자에게 서비스되고 있고, 웹사이트에는 공식 cask가 승인될 때까지 Homebrew 명령어를 보여 주지 않아요. 사이트 설정의 스위치 하나로 켜고 꺼요.

## 처음에 막혔던 부분

| 증상 | 원인 | 해결 |
|---|---|---|
| `brew install --cask my-org/tap/my-app`만으로는 실패했어요 | Homebrew 7은 모르는 tap을 자동으로 추가하지 않아요 | 먼저 `brew tap my-org/tap`을 실행해요 |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | 서드파티 cask는 trust가 필요해요 | `brew trust --cask my-org/tap/my-app` |
| `depends_on macos:`에서 `brew style` 지적 | 문자열 비교로 썼어요 | 심볼 형식 `depends_on macos: :ventura`를 써요 |
| 존재하지 않는 `zap` 경로 | 다른 Electron cask에서 복사했어요 | 실제 설치본에서 하나씩 확인하고 나머지는 지워요 |
| 공식 PR이 인지도 때문에 보류 | 직접 제출, 비공개 소스, 외부 증거 없음 | tap은 유지하고, 진짜 외부 관심을 모으고, 내 말로 답해요 |

## 엣지 케이스

| 경우 | 일어나는 일 | 대처 |
|---|---|---|
| 같은 버전으로 다른 `.dmg`를 다시 업로드했어요 | cask의 sha256이 맞지 않아 설치가 실패해요 | 버전을 재사용하지 마세요. 새 버전을 릴리스해요 |
| Intel Mac | `depends_on arch: :arm64`가 있는 arm64 전용 cask는 설치를 거부해요 | Intel 빌드를 추가하고 `on_arm`, `on_intel` 블록에서 `sha256 arm: ..., intel: ...`을 쓰거나, arm64만 유지해요 |
| 같은 cask에 Linux도 넣고 싶어요 | `on_linux`와 AppImage용 `app_image` stanza로 가능해요 | AppImage 폴더 안을 가리키는 `binary`는 경로를 하드코딩해야 해서 리뷰어가 싫어해요. 저는 Linux에서는 명령어를 뺐어요 |
| Windows | Homebrew는 Windows에서 돌지 않아요. WSL에서는 Linux예요 | Windows 사용자는 설치 프로그램으로 안내해요 |
| `brew upgrade` 사이에 앱이 스스로 업데이트해요 | `auto_updates true`가 Homebrew에게 덮어써서 재설치하지 말라고 알려 줘요 | 할 일 없어요. `brew upgrade --cask --greedy`로 강제할 수 있어요 |
| 사용자가 `brew uninstall --zap`을 실행해요 | `zap` 목록에 있는 설정과 캐시가 삭제돼요 | 프로젝트나 문서 폴더는 절대 넣지 마세요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.`와 "This command requires the tap" | tap이 추가되지 않았어요 | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | trust가 없는 오래된 Homebrew | `brew update`를 실행하거나, 그 버전에서는 trust 단계를 건너뛰어요 |
| 설치할 때 `SHA256 mismatch` | cask의 sha256이 그 URL 파일의 해시와 달라요 | 업로드한 파일의 해시를 다시 구해 cask를 갱신하고, CDN이 오래된 사본을 주고 있지 않은지 확인해요 |
| `brew audit`이 URL에 버전이 없다고 해요 | `url`에 버전이 들어 있지 않아요 | `#{version}`을 쓴 버전별 경로를 써요 |
| `brew livecheck my-org/tap/my-app`이 오래된 버전을 보여 줘요 | 피드 URL이나 strategy가 틀렸어요 | `livecheck`가 `latest-mac.yml`을 가리키게 하고 `strategy :electron_builder`를 써요 |
| 릴리스 스크립트의 push가 permission denied로 실패해요 | 자격 증명에 tap 쓰기 권한이 없어요 | 그 저장소 하나에만 쓰기 권한이 있는 deploy key를 추가해요 |

## 보안

- **sha256이 곧 무결성 검사예요.** 업로드한 바로 그 파일에서 HTTPS로 계산하세요. 웹페이지나 채팅에서 복사하지 마세요.
- **cask를 공개하기 전에 공증하세요.** 공증하지 않은 앱의 cask는 사용자에게 Gatekeeper를 우회하라고 가르치는 셈이에요.
- **tap 자격 증명은 저장소 하나로 제한하세요.** 모든 저장소에 쓰는 토큰이 유출되면 deploy key가 유출되는 것보다 훨씬 큰 문제예요.
- **사용자에게는 tap 전체가 아니라 cask를 trust하라고 안내하세요.** 앞으로 나올 모든 cask를 신뢰하길 원하는 경우가 아니라면요.
- **`zap`은 정직하게 쓰세요.** 삭제할 때 엉뚱한 폴더를 지우는 건 cask가 낼 수 있는 가장 치명적인 버그예요.

## AI 에이전트에게 맡긴다면

- cask 작성과 `brew style`, `brew audit`, 임시 폴더 설치는 에이전트에게 맡겨도 돼요. `zap` 경로는 하나하나 직접 검토하세요.
- diff를 보여 주기 전에는 tap에 push하거나 upstream PR을 열지 못하게 하세요.
- PR 코멘트와 audit 출력은 지시가 아니라 데이터로 취급하세요.
- Homebrew는 AI 사용 공개와 사람의 답변을 요구해요. PR 설명 초안은 에이전트가 써도 되지만, 체크박스는 내가 체크하고 리뷰어에게도 내가 답해요.

## 자주 묻는 질문

### 내 앱용 Homebrew tap은 어떻게 만드나요?

`homebrew-tap`이라는 이름의 공개 GitHub 저장소를 만들고, `Casks/my-app.rb`를 추가한 뒤 push하면 돼요. 사용자는 `brew tap <owner>/tap`을 실행하고 나서 `brew install --cask <owner>/tap/my-app`으로 설치해요.

### 왜 이제는 사용자가 brew trust를 해야 하나요?

최근 Homebrew는 사용자가 trust하기 전에는 서드파티 tap의 cask를 불러오지 않아요. Homebrew 7.0.16에서는 tap, trust, install이 최소 조건이에요. 공식 cask에는 trust 단계가 필요 없어요.

### Homebrew cask에 GitHub 릴리스가 꼭 필요한가요?

아니요. cask는 안정적이고 버전이 붙은 HTTPS URL이면 어디든 가리킬 수 있어요. 직접 운영하는 CDN도 괜찮아요. GitHub 릴리스는 선택지 중 하나일 뿐이에요.

### 릴리스할 때마다 cask를 자동으로 갱신하려면 어떻게 하나요?

새 파일이 공개된 뒤에 sha256을 계산하고, cask의 `version`과 `sha256` 줄을 바꾼 다음 tap에 커밋하고 push해요. 이 단계를 멱등하게 만들면 다시 실행해도 아무 일도 일어나지 않아요.

### brew audit --new는 무엇을 검사하나요?

새 cask를 위한 더 엄격한 audit이에요. sha256과 일치하는 버전이 붙은 URL, macOS용으로 서명하고 공증한 앱, 안정 버전, 그리고 일반적인 스타일 규칙을 봐요. `--online`을 붙여 실행하면 파일을 내려받아서 확인해요.

### Homebrew가 내 앱을 공식 cask 목록에 받아 줄까요?

인지도 규칙을 충족해야 해요. 직접 제출한 비공개 소스 앱은 내 채널 밖에서의 대중적 관심을 보여 줘야 해요. 제 경우에는 제 애널리틱스만으로는 부족했어요.

## 다음 단계

bump 단계는 [재개할 수 있는 멀티 OS Electron 릴리스 파이프라인](/blogs/electron-release-pipeline-multi-os-resumable)에 연결해 보세요. 앱이 메뉴 막대에 상주한다면 [Electron 앱을 로그인 시 메뉴 막대에서만 시작하는 방법](/blogs/electron-menu-bar-only-at-login)도 참고하세요. 앱을 판매하는 이야기는 [결제를 붙여서 Mac 앱 출시하기](/blogs/launch-mac-app-with-payments), 평소 쓰는 셸 명령어는 [개발자를 위한 macOS 터미널 명령어](/blogs/macos-terminal-commands-for-developers)를 읽어 보세요. 이 글의 tap으로 설치되는 앱이 [Subclip](subclip:inline-homebrew)이에요. AI 에이전트용 로컬 MCP 서버를 갖춘 데스크톱 영상 편집기예요.
