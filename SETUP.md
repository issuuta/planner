# 구글 로그인용 ID 만들기

먼저 본인만 로그인할 수 있는 시험 상태로 만듭니다. 여러 사람이 쓰는 단계는 맨 아래에 있습니다. 메뉴 이름은 영어 화면 기준입니다.

**어디서 하나:** 1~6번은 컴퓨터를 추천합니다. 폰 브라우저에서도 같은 주소가 열리지만 화면이 좁고, 폰에서 끝까지 되는지는 확인하지 못했습니다. 7번 시험은 폰에서 하면 됩니다.

1. **프로젝트:** https://console.cloud.google.com/projectcreate 에서 앱을 관리할 구글 계정으로 로그인하고 새 프로젝트를 만듭니다. 이름은 `issuuta-planner`.
2. **API 켜기:** 그 프로젝트를 고른 채로 두 곳에서 **Enable**을 누릅니다.
   - https://console.cloud.google.com/apis/library/calendar-json.googleapis.com
   - https://console.cloud.google.com/apis/library/tasks.googleapis.com
3. **앱 정보:** https://console.cloud.google.com/auth/overview 에서 **Get started**를 누릅니다.
   - App name은 `이슈타 고플래너 2027`. 괄호 속 "구글 캘린더 스킨"은 넣지 않습니다. 구글은 로그인 화면의 앱 이름에 구글 제품 이름을 쓰지 못하게 합니다.
   - Audience는 **External**.
   - **User support email은 로그인 화면에서 다른 사람에게 보입니다.** 개인 메일을 보이고 싶지 않으면 앱용 메일을 따로 만들어 쓰세요.
   - 정책 동의는 직접 읽고 체크합니다.
4. **시험 사용자:** **Audience**에서 상태가 **Testing**인지 보고, **Test users** > **Add users**에 플래너를 시험할 본인 구글 계정을 넣습니다. 여기 넣은 계정만 로그인할 수 있습니다.
5. **권한:** **Data Access** > **Add or remove scopes**에 아래 네 개를 넣고 저장합니다. 2.8까지 쓰던 `calendar.events.readonly`가 들어 있으면 그대로 두어도 되고 빼도 됩니다. 전에 연결한 사람은 다음에 연결할 때 구글이 수정 권한을 새로 묻고, 허용하지 않으면 다른 캘린더의 일정은 보기만 합니다.
   ```
   https://www.googleapis.com/auth/calendar.app.created
   https://www.googleapis.com/auth/calendar.calendarlist.readonly
   https://www.googleapis.com/auth/calendar.events
   https://www.googleapis.com/auth/tasks
   ```
6. **ID 만들기:** **Clients** > **Create client** > **Web application**. **Authorized JavaScript origins**에 아래 한 줄만 넣습니다. 뒤에 `/`나 폴더 이름을 붙이지 않습니다. Redirect URI는 비워 둡니다.
   ```
   https://issuuta.github.io
   ```
   만들어진 **Client ID**(`...apps.googleusercontent.com`)를 `config.js`의 `googleClientId`에 넣습니다. 이 값은 공개돼도 됩니다. **Client secret은 쓰지 않으니 어디에도 붙이거나 보내지 마세요.**
7. **시험:** 플래너 주소를 사파리나 크롬에서 열고 "구글 캘린더 연결하기"를 누릅니다. 카카오톡이나 인스타그램 안에서 열면 구글이 로그인을 막습니다.
   - 시험 중인 앱이라는 경고가 나오면, 본인이 만든 앱이 맞는지 이름을 보고 계속합니다.
   - 권한 네 칸을 모두 체크합니다.
   - 시험 상태에서는 7일마다 다시 허용해야 합니다.

구글 쪽 설정은 적용되는 데 5분에서 몇 시간까지 걸릴 수 있습니다.

## 다른 사람도 쓰게 하기

| 단계 | 누가 쓸 수 있나 | 제한 |
| --- | --- | --- |
| Testing | Test users에 넣은 사람 100명까지 | 동의가 7일마다 끝나 다시 허용해야 함 |
| In production, 심사 전 | 누구나 | "확인되지 않은 앱" 경고가 뜨고 모두 합해 새 사용자 100명까지 |
| In production, 심사 뒤 | 누구나 | 경고와 인원 제한 없음 |

- 할 일과 캘린더 일정 권한은 구글이 민감한 권한으로 다루는 것으로 알려져 있어 심사가 필요합니다. 권한별 등급은 5번 화면에서 확인하세요.
- 심사에는 공개된 홈페이지(`about.html`), 개인정보 안내(`privacy.html`), 도메인 소유 확인, 권한마다 쓰는 까닭, 사용 모습을 담은 유튜브 영상이 필요합니다. 구글은 최대 10일이 걸릴 수 있다고 안내합니다.
- 구글은 로그인 화면의 이름과 홈페이지의 이름이 맞는지 봅니다. 홈페이지 제목의 괄호 "(구글 캘린더 스킨)"를 문제 삼으면, 제목에서 빼고 설명 문장으로만 두면 됩니다.
- `github.io` 주소로 도메인 소유 확인이 통과되는지는 확인하지 못했습니다. 안 되면 가진 도메인을 GitHub Pages에 연결하면 됩니다.
- 6개월 동안 쓰지 않은 Client ID는 구글이 지웁니다.

## 브랜드 주소 더하기

`https://issuuta.github.io/planner/주소이름/`을 열면 같은 플래너의 오른쪽 위와 첫 화면에 그 브랜드의 로고가 보입니다. 화면 코드는 하나라서, 기능을 고치면 모든 브랜드에 함께 반영됩니다.

1. 로고 파일을 `brands/`에 넣습니다. SVG나 배경이 투명한 PNG가 좋습니다. 가로형은 폭 900px 안팎이면 충분합니다.
2. `brands.js`에 한 줄을 더합니다: 주소이름(영어 소문자, 숫자, `-`), 보이는 이름, 로고 파일 이름, 그림의 가로와 세로.
3. 새 버전으로 올립니다. 화면에는 종이에 찍힌 듯한 한 가지 색으로 바꾼 로고(`-ink.png`)가 보이고, 원본 파일은 그대로 남습니다. 주소마다 필요한 파일(`주소이름/index.html`)은 올릴 때 저절로 만들어집니다.

- 모두에게 보여 줄 일정이 있으면 `calendar: { id, name, tag }`를 함께 적습니다. 구글에서 공개로 설정한 캘린더의 ID만 쓸 수 있고, 플래너는 그 일정을 겹쳐 보여 주기만 합니다. `tag`는 일간 목록에 붙는 짧은 이름표입니다.
- 로고는 그 브랜드의 허락을 받은 것만 넣습니다.
- 브랜드 주소도 같은 사이트라서 구글 로그인용 ID는 그대로 씁니다. 같은 사람이 어느 주소로 열어도 기록은 같습니다.
- 없는 주소로 오면 기본 플래너가 열립니다.
