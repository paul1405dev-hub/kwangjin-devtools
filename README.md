# kwangjin-devtools

**필요한 도구가 없으면 직접 만든다.** 실제로 겪은 불편에서 출발해, AI(Claude Code)로 만들되 **스펙 문서를 AI에게 넘길 구현 지시서로 작성**한 개인 도구 2종입니다.

---

## `sprite-previewer/` — 시각적 직관을 보조하는 도구

**▶ 지금 바로 써보기: https://paul1405dev-hub.github.io/kwangjin-devtools/sprite-previewer/app/** (스프라이트 시트를 올려 미리보기·export까지 브라우저에서 바로)

Unity 스프라이트 시트를 Animator에 적용하기 전, **브라우저에서** Frame 크기 · 재생 Row · FPS · Scale을 슬라이더로 조절하며 실시간으로 미리보고, 확정한 값을 JSON 또는 Unity C# 코드로 export하는 웹 도구.

- **왜 만들었나** — ① Unity 자동 Slice가 부정확해 프레임 경계가 어긋나고 ② 인스펙터 값 변경 + Play 실행을 반복해야 하는 게 번거로웠다. 눈으로 맞추는 **시각적 판단**을 도구로 더 빠르게 하기 위해.
- **어떻게** — Vanilla JS + Canvas 2D. 실사용하며 불편을 계속 발견해 `ver1 → ver5`로 개선(Onion Skin, Frame Sequence 자동판별, Effects, Export History 등).
- `design_ver1.md`의 "구현 시 주의사항 (Claude Code용)" 섹션 = 스펙을 **AI 구현 지시서**로 쓴 흔적. `구현계획서_ver1~5.md`에 개선 이력이 남아 있습니다.
- `app/index.html`을 브라우저에서 열면 바로 동작합니다(예시 스프라이트 포함).

## `timebox/` — 계획·회고를 AI가 읽게 만든 도구
매일의 **계획 + 회고**를 하루 1개 마크다운 파일로 남기는 타임박싱 앱. 그 데이터를 **AI가 읽어 다음 계획을 돕도록** 설계했습니다.

- **왜 만들었나** — 유행하는 상주형 에이전트(봇)를 검토하다, "봇을 들이는 대신 정작 필요한 계획·회고 도구를 직접 만들자"는 결론에서 출발.
- **어떻게** — Node 서버 + 웹 UI. 계획 데이터를 사람이 읽기 좋으면서 AI가 파싱하기 좋은 마크다운(프론트매터)으로 저장.
- `SPEC.md`(설계) · `server.js` / `public/`(구현).
