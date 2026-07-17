# TimeBox

노션 캘린더를 대체하는 자기 소유 타임박싱 도구. 계획·회고를 SecondBrain에 마크다운으로 저장한다.
자세한 배경·범위는 [`SPEC.md`](./SPEC.md).

## 실행

```bash
npm install     # 최초 1회
npm start
```

브라우저에서 <http://localhost:4179> 열기.

## 쓰는 법

- **왼쪽 패널** — 선택한 날짜의 브레인덤프. `+`로 할 일 추가, `★`로 Big3 표시. 맨 아래는 그날의 회고 메모.
- **오른쪽 캘린더** — 주간 뷰. 날짜 헤더를 클릭하면 그 날이 활성화되고 왼쪽 패널이 바뀐다.
- **배치** — 왼쪽 할 일을 활성일 컬럼으로 드래그하면 시간 블록이 생긴다.
- **조정** — 블록 본문을 세로로 드래그해 이동, 위/아래 모서리를 잡아 확장·축소(15분 스냅).
- **회고** — 블록 우상단 체크로 done, 왼쪽 하단 텍스트로 하루 메모.

## 데이터

하루 = 파일 하나로 저장된다:

```
C:\Users\KwangJin\Programming\SecondBrain\Life\03_Daily\YYYY-MM-DD.md
```

프론트매터(YAML) = 계획(tasks/blocks), 본문 = 회고 텍스트. 둘은 독립적으로 갱신된다.

## 스택

Node + Express, 프론트는 빌드 없는 순수 HTML/CSS/JS. 저장 위치는 `server.js`의 `DATA_DIR`.
