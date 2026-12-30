# Dramaturg_AI — Claude Code 작업 메모

연구: 드라마투르기 기반 AI 인터랙티브 시스템을 활용한 배우의 캐릭터 해석 지원 연구 (이화여자대학교, 최윤서). 대화는 한국어로, 짧고 바로 쓸 수 있게.

## 구조
- `phase1/src/act-connect.html` — claude.ai Artifact "Act & Connect"의 소스(문서 골격 없음). 실제 게시본: https://claude.ai/artifact/Tgue3P6eg1U59YScq3atug
- `phase1/data/study-config.json` — `config/script`(『십이야』 3막 4장 ①~⑥, 배경 5줄), `config/settings`, `config/survey`(사후 설문 20문항)
- `phase1/data/capabilities.json` — Artifact에 선언하는 db 규칙·mcp(Google Sheets)
- `phase1/demo/` — 브라우저 데모(localStorage). `cd phase1 && python3 demo/build_demo.py .`로 재생성
- `phase1/web/` — 배포판(GitHub Pages + Firebase `actconnect-p3`). `runtime.js`가 `src/act-connect.html`을 실행 시점에 불러오므로 src 변경이 그대로 반영된다. 설정은 `phase1/web/README.md`
- 문서: `phase1/README.md`(데이터 구조), `phase1/SPEC.md`(기능·이벤트·분석 지표), `phase1/docs/MANUAL.md`(운영), `phase1/CHANGELOG.md`

## 규칙
- `src`를 고치면 같은 커밋에 데모 재생성과 CHANGELOG 항목을 넣는다.
- Artifact에 반영할 때: capabilities가 늘면 먼저 선언, 그다음 페이지 게시. 게시본은 `<!DOCTYPE html>` 골격으로 감싼다.
- 참여자 화면에 과제 설명·조작 안내·녹화 안내 문구를 넣지 않는다(설문 안내문은 설문지 원문).
- 참여자는 코드(P01)로만 구분. 이름·이메일·비밀번호 원문을 어디에도 저장하지 않는다.
- 참여자 기록(JSON·CSV·녹음·전사·시트 내보내기)은 저장소에 커밋하지 않는다.
- Phase 1은 음성 녹음만 IRB 범위. 지우는 것은 요청받은 것만.

## 진행 중 (2026-12-30)
- 배포판(`phase1/web/`): Firebase 프로젝트·인증·Firestore(서울) 생성 완료. 남은 일: 연구자 UID를 `firestore.rules`에 넣어 게시, config·응답 풀 넣기, Apps Script 시트 연결, 실제 주소에서 점검.
- 구글 시트 기록은 연구자 콘솔의 [시트 기록] → [기록 시작]으로 켠다. 오류가 나면 패널에 이유가 보인다. 고친 뒤 [다시 시도].
- SPEC.md 8절 지표 중 비트 메모 수·범위 다시 선택 횟수는 현재 기능에 없음(정리 필요).
- 비트 밖 자유 메모 기능 제안(대사에 붙는 메모, 비트 안이면 비트에 귀속) — 결정 대기.
