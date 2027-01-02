# Act & Connect — 배포판 (Claude 계정 없이 참여)

claude.ai Artifact와 같은 화면(`../src/act-connect.html`)을 GitHub Pages에서 열고, 기록은 Firebase(Firestore)에 실시간으로 남긴다. 참여자는 Claude·구글 계정 없이 참가 번호와 비밀번호만으로 들어온다.

| 누구 | 주소 | 로그인 |
| --- | --- | --- |
| 참여자 | `https://vivi827.github.io/Dramaturg_AI/phase1/web/` | 없음 (익명 인증이 자동으로 됨) → 코드 + 비밀번호 |
| 연구자 | `https://vivi827.github.io/Dramaturg_AI/phase1/web/?console` | 구글 로그인 (보안 규칙에 등록된 계정만) |

비용: Firebase Spark(무료) 한도 안에서 0원. 하루 쓰기 2만·읽기 5만 회, 저장 1 GiB. 참여자 수십 명 규모에서는 넘지 않는다.

## 파일

- `index.html` — 페이지 껍데기. Firebase SDK(10.14.1, gstatic) → `firebase-config.js` → `runtime.js` 순서로 읽는다.
- `firebase-config.js` — Firebase 웹 앱 공개 설정값(비밀 아님. 접근은 보안 규칙이 막는다).
- `runtime.js` — `window.claude`(db·user·downloads·mcp)를 Firebase로 흉내 낸 뒤 `../src/act-connect.html`을 불러와 실행한다. 그래서 **src를 main에 반영하면 배포판도 바로 바뀐다**(Pages 캐시로 최대 10분).
- `firestore.rules` — Firestore 보안 규칙. Firebase 콘솔 › Firestore › 규칙에 붙여 넣고 게시한다.
- `apps-script/Code.gs` — 구글 시트에 붙이는 Apps Script(시트 기록용).

## 데이터 위치 (Firestore)

Artifact db와 경로가 같다. 각 문서는 전체 JSON을 `_j` 필드에 담고, 맨 위의 단순 값(문자열·숫자 등)을 옆에 복사해 둔다(검색·정렬용).

- `config/*` 누구나 읽기, 연구자만 쓰기
- `access/{code}` 비밀번호 해시. 로그인한 사람(익명 포함)이 코드 하나씩만 읽기, 목록 불가
- `gruns/{r…}` 참여자 기록. id가 코드+비밀번호의 해시라 id를 아는 사람만 열 수 있고, 목록은 연구자만
- `pool`·`sync`·`wizardlog`·`sessions` 연구자만
- `sync/endpoint` 시트 연결 주소와 비밀값(연구자만)

## 처음 설정 (한 번)

1. **Firebase 프로젝트** `actconnect-p3`(Spark). 웹 앱 등록 → 설정값을 `firebase-config.js`에.
2. **Authentication** › 로그인 방법: 익명, Google 사용 설정. 설정 › 승인된 도메인에 `vivi827.github.io` 추가.
3. **Firestore** 데이터베이스(Standard, `asia-northeast3` 서울).
4. **연구자 등록**: `?console` 주소에서 구글 로그인 → "등록되지 않은 계정" 화면의 UID를 `firestore.rules`의 `["RESEARCHER_UID"]` 자리에 넣고(여러 명이면 쉼표로), 콘솔 › Firestore › 규칙에 붙여 넣어 게시 → 새로고침. 아직 로그인한 적 없는 사람은 규칙의 `owner()`에 `request.auth.token.email_verified == true && request.auth.token.email in ["주소"]`를 더해 구글 계정 주소로 등록할 수 있다. 실제 UID·주소는 이 공개 저장소에 적지 않고 Firebase 콘솔에만 둔다.
5. **데이터 넣기**: 콘솔이 열리면 `config/script`·`config/settings`·`config/survey`(`../data/study-config.json`)와 응답 풀을 넣는다. Artifact에서 쓰던 값을 옮길 때는 연구자 콘솔 페이지의 개발자 도구에서 `claude.use('db')`로 `set`한다.
6. **참여자 코드·비밀번호**는 콘솔 [코드·비밀번호]에서 새로 발급한다(Artifact와 같은 방식).

### 배포판 시트 연결

배포판에서는 Claude의 Google Sheets 커넥터를 쓸 수 없어, 시트에 붙인 Apps Script가 같은 일을 한다. 기록은 연구자 콘솔이 열려 있는 동안 진행된다(Artifact와 같음).

1. "사용자 실험 기록" 시트 › 확장 프로그램 › Apps Script. `Code.gs` 내용을 붙여 넣고 저장.
2. 함수 `setup` 실행 → 권한 허용 → 실행 로그의 `SECRET = …` 값을 복사.
3. 배포 › 새 배포 › 유형 "웹 앱", 실행 사용자 "나", 액세스 권한 "모든 사용자" → 배포 → 웹 앱 URL 복사.
4. 연구자 콘솔 페이지의 개발자 도구 콘솔에서 `ActConnectWeb.setSheetEndpoint('웹 앱 URL', 'SECRET 값')` 실행.
5. 콘솔 [시트 기록]에서 시트 링크 저장 → [기록 시작].

Apps Script는 이 시트에만 접근하고(`@OnlyCurrentDoc`), 비밀값이 맞는 요청만 처리한다. 문자열은 모두 텍스트로 쓴다(수식·날짜로 바뀌지 않음).

## 운영 메모

- 참여자 화면: 브라우저를 닫았다 열어도 같은 브라우저면 이어서 열리고, 다른 기기에서는 같은 코드·비밀번호를 넣으면 같은 기록이 열린다.
- 연구자 미리보기: 콘솔의 [참여자 화면 미리보기]는 연구자 계정 기록으로 남는다(시트로는 보내지 않음).
- 연구자 로그인과 참여자 화면은 같은 브라우저에서도 따로 로그인된다(콘솔 탭과 참여자 탭을 나란히 열어 점검 가능).
- 참여자 기록(JSON·CSV·시트 내보내기)은 GitHub에 올리지 않는다.
