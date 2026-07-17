# Sprite Previewer — Design Spec

## 1. 디자인 컨셉
게임 에디터 툴 느낌. Unity Editor / 커스텀 슬라이더 툴처럼
어둡고 기능적인 UI. 화려함보다 **"도구답게"** 를 우선한다.

---

## 2. 색상 팔레트

| 역할 | 변수명 | 값 |
|---|---|---|
| 앱 전체 배경 | `--bg-app` | `#1a1e2a` |
| 패널 / 헤더 배경 | `--bg-panel` | `#141720` |
| 인셋 (sheet-info, preset item) | `--bg-inset` | `#0e1018` |
| 구분선 | `--border` | `#1e2230` |
| 패널 외곽 테두리 | `--border-outer` | `#2a2e3a` |
| 섹션 레이블 | `--text-muted` | `#354060` |
| 컨트롤 레이블 | `--text-label` | `#6070a0` |
| 컨트롤 값 (숫자) | `--text-value` | `#90a8d0` |
| info-key | `--text-info-key` | `#354060` |
| info-val | `--text-info-val` | `#5070a0` |
| 헤더 타이틀 | `--text-title` | `#c0c8d8` |
| 헤더 서브 | `--text-sub` | `#40485a` |
| 강조색 (슬라이더 fill, 버튼) | `--accent` | `#2d6be4` |
| 강조색 밝음 (thumb, 텍스트) | `--accent-light` | `#4d8af4` |
| 강조 배경 (primary 버튼 bg) | `--accent-bg` | `#1a3880` |
| 강조 버튼 텍스트 | `--accent-text` | `#90b8f8` |
| 강조 버튼 테두리 | `--accent-border` | `#2d5ab0` |
| 캔버스 격자선 | `--grid-line` | `#2a3045` |
| 체커보드 밝음 | `--checker-light` | `#cccccc` |
| 체커보드 어두움 | `--checker-dark` | `#aaaaaa` |

---

## 3. 타이포그래피

- **UI 전반**: `var(--font-sans)` (시스템 산세리프)
- **숫자값 / 코드 Export 영역**: `'JetBrains Mono', monospace`
  - Google Fonts CDN으로 로드
  - 적용 대상: `.ctrl-val`, `.info-val`, `.frame-counter`, Export 코드 출력 영역

| 용도 | 크기 | 색상 |
|---|---|---|
| 헤더 타이틀 | 13px, weight 500 | `--text-title` |
| 섹션 레이블 | 10px, weight 500, uppercase, letter-spacing 0.08em | `--text-muted` |
| 컨트롤 레이블 | 11px | `--text-label` |
| 컨트롤 값 | 11px, mono | `--text-value` |
| info-key / val | 11px | 각각 `--text-info-key` / `--text-info-val` |
| 버튼 텍스트 | 11~12px | 상황별 |
| 프레임 카운터 | 10px, mono | `--text-muted` |

---

## 4. 레이아웃

```
┌─────────────────────────────────────────────────────────┐
│  HEADER  (height: 38px)                                  │
├──────────────────────────┬──────────────────────────────┤
│                          │  PANEL  (width: 290px)        │
│   CANVAS AREA            │                               │
│   flex: 1                │  스크롤 가능 (overflow-y: auto)│
│   background: --bg-app   │  background: --bg-panel       │
│   격자 배경 (opacity 0.25)│                               │
│                          │                               │
└──────────────────────────┴──────────────────────────────┘
```

- 전체: `display: flex; flex-direction: column`
- `.main`: `display: flex; height: calc(100vh - 38px)`
- `min-width: 960px` + `overflow-x: auto` — 창 축소 시 가로 스크롤
- 패널 내 각 섹션은 `border-bottom: 0.5px solid --border`로 구분

---

## 5. 캔버스 영역

- 배경: `--bg-app` 위에 격자(grid) 오버레이
  - 격자: 20px 간격, `--grid-line` 색상, lineWidth 0.5, opacity 0.25
  - 이미지 없을 때: 중앙에 체커보드 96×96px 프리뷰 + 안내 텍스트
- 이미지 로드 후: canvas 크기 = `frameWidth × scale` × `frameHeight × scale`
  - canvas 컨테이너에 `overflow: auto` — scale 크게 키워도 스크롤로 접근
- 체커보드 배경 (투명 영역 표시용): 8px 격자, `--checker-light` / `--checker-dark`
- 프레임 카운터: 캔버스 영역 하단 중앙, `frame 3 / 8` 형식

---

## 6. 컨트롤 패널 구성

섹션 순서:
1. **Source** — 업로드 버튼 + Sheet Info
2. **Frame Size** — width / height 슬라이더
3. **Animation** — fps / row / start frame / frame count 슬라이더 + 재생 버튼 + 현재 프레임 인덱스 표시
4. **Display** — scale 슬라이더
5. **Export** — JSON / C# 버튼
6. **Presets** — 목록 + save 버튼

---

## 7. 컴포넌트 상세

### 업로드 버튼
```
border: 0.5px solid #2a3050
border-radius: 5px
color: #5068a0
background: transparent
hover: border-color --accent, color --accent-light
```

### Sheet Info 박스
```
background: --bg-inset
border-radius: 5px
padding: 8px 10px
key: --text-info-key  /  val: --text-info-val (mono)
```

### 슬라이더 (커스텀 스타일)
```
track:  height 3px, background --border, border-radius 2px
fill:   background --accent
thumb:  13×13px 원, background --accent-light
        box-shadow: 0 0 0 2px --bg-panel  (테두리 분리감)
슬라이더 + 숫자 input 양방향 동기화
```

### 재생 버튼 3개 (Prev / Play·Pause / Next)
```
기본: border 0.5px solid #2a3050, color #5068a0, background transparent
Play·Pause (primary): background --accent-bg, color --accent-text, border --accent-border
border-radius: 5px
```

### Export 버튼
```
export JSON:   기본 스타일 (border #2a3050, color #5878b8)
copy C# code:  강조 스타일 (background --accent-bg, color --accent-text, border --accent-border)
```

### 프리셋 아이템
```
background: --bg-inset
border-radius: 4px
이름: mono, --text-info-val
"load" 태그: 10px, #2d4878
```

---

## 8. 헤더

```
background: --bg-panel
border-bottom: 0.5px solid --border-outer
height: 38px
padding: 0 16px

좌측: 트래픽 라이트 도트 3개 (●빨강 #c04444 / ●주황 #c08030 / ●초록 #40aa66)
      + 타이틀 "Sprite Previewer"
우측: 현재 파일명 or "no file loaded" (mono, --text-sub)
```

---

## 9. 상태별 UI 변화

| 상태 | 캔버스 영역 | 패널 |
|---|---|---|
| 파일 없음 | 체커 프리뷰 + 안내 텍스트 | Sheet Info 전부 `—` 표시 |
| 파일 로드됨 | 첫 프레임 렌더링, 격자 유지 | Sheet Info 자동 계산값 표시 |
| 재생 중 | 프레임 카운터 갱신 | Play 버튼 → Pause 아이콘으로 전환 |
| Pause 상태 | 현재 프레임 고정 | Pause 버튼 → Play 아이콘으로 전환 |
| 복사 성공 | — | 버튼 텍스트 "Copied!" → 1초 후 원복 |

---

## 10. 구현 시 주의사항 (Claude Code용)

- CSS 변수 `--font-mono`가 없을 수 있으므로 `font-family: 'JetBrains Mono', monospace` 직접 명시
- `input[type=range]` 기본 스타일은 브라우저마다 달라 `-webkit-appearance: none` 후 커스텀
- 슬라이더 thumb의 `box-shadow: 0 0 0 2px #141720`은 패널 배경색과 맞춰야 분리감이 생김
- 캔버스 격자는 `<canvas>` 별도 레이어로 깔고 `position: absolute; pointer-events: none`
- 체커보드는 canvas 투명 배경 표시용이므로 스프라이트 canvas 아래에 CSS로 깔거나 `drawImage` 전에 먼저 그릴 것