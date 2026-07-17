# Sprite Animation Previewer — 구현 계획서 ver4 (Hit Flash / Outline 효과 추가)

> 이 문서는 [구현계획서_ver1.md](./구현계획서_ver1.md), [ver2](./구현계획서_ver2.md), [ver3](./구현계획서_ver3.md)에 추가되는 기능 명세입니다.
> 이전 내용은 그대로 유지하고, 아래 내용만 기존 파일(index.html / style.css / script.js)에 덧붙여 수정합니다.

## 1. 추가 기능 한 줄 소개
실제 게임 개발용 픽셀/스프라이트 툴 자료조사 중 발견한, 애니메이션에 직접 적용하는 시각 효과 2가지(타격 시 깜빡임, 외곽선 색 변경)를 미리보기 캔버스에 추가한다.

## 2. 배경 (왜 필요한가)
- 결과보고서 작성 중 "다른 픽셀 툴에는 타격 깜빡임/외곽선 같은 효과가 있는데 이번엔 구현 못 했다"고 한계점으로 남겼던 항목.
- 두 효과 모두 캔버스 합성(compositing) 기법만으로 구현 가능 — 별도 라이브러리·백엔드 없이 순수 canvas 2D API로 처리.
- Sheet/Sequence 두 모드 모두에서 동일하게 동작해야 하므로, 기존 모드별 분기 로직과 자연스럽게 맞물리게 설계한다.

## 3. 적용 대상 파일
신규 파일 없음. 기존 3개 파일을 직접 수정한다.
```
sprite-previewer/
├── index.html   ← Playback 섹션 다음에 Effects 섹션 추가
├── style.css    ← 색상 스와치 버튼, 전체폭 버튼 스타일 추가
└── script.js    ← 외곽선/히트플래시 렌더링 함수 + 이벤트 바인딩 추가
```

## 4. 핵심 개념

### 4-1. 공통 헬퍼 — `drawFrameAt(targetCtx, destX, destY, w, h)`
현재 모드(Sheet/Sequence)에 맞는 현재 프레임을 임의의 좌표에 그려주는 함수. 기존 `draw()` 안에 흩어져 있던 "현재 프레임 그리기" 로직을 외곽선/히트플래시에서도 재사용할 수 있게 분리한다.

### 4-2. 외곽선 (Outline)
8방향(상하좌우+대각선)으로 1~4px씩 오프셋한 프레임을 임시 캔버스에 겹쳐 그린 뒤, `globalCompositeOperation = 'source-in'`으로 그 실루엣 전체를 단색으로 덮어쓴다. 이렇게 만든 "윤곽선 캔버스"를 본 캔버스에 먼저 그리고, 그 위에 원본 프레임을 다시 그리면 가운데는 원본 그림, 가장자리 1~4px만 외곽선 색으로 보인다.

### 4-3. 히트 플래시 (Hit Flash)
원본 프레임을 임시 캔버스에 그린 뒤 `globalCompositeOperation = 'source-atop'`으로 흰색을 덮어써서 "흰색 실루엣"을 만든다. 버튼 클릭 시 `setInterval`로 60ms마다 정상 프레임 ↔ 흰색 실루엣을 토글하며 약 300ms간 깜빡인 뒤 정상 상태로 복귀한다.

## 5. 구현 단계 체크리스트

### Step 1. HTML — Effects 섹션 추가
- [ ] Playback 섹션과 Export 섹션 사이에 추가
  ```html
  <section class="panel-section">
    <h3 class="section-label">Effects</h3>

    <div class="ctrl-row">
      <label class="ctrl-label">Outline</label>
      <button class="btn" id="outlineToggleBtn">Off</button>
      <button class="outline-color-btn" id="outlineColorBtn" title="색상 변경"></button>
    </div>

    <div class="ctrl-row">
      <label class="ctrl-label" for="outlineThicknessRange">Thickness</label>
      <input type="range" id="outlineThicknessRange" class="slider" min="1" max="4" step="1" value="2">
      <input type="number" id="outlineThicknessNum" class="ctrl-val" min="1" max="4" step="1" value="2">
    </div>

    <button class="btn hit-flash-btn" id="hitFlashBtn">⚡ Test Hit Flash</button>
  </section>
  ```

### Step 2. CSS 추가
- [ ] 색상 스와치 버튼(고정 정사각형) + 히트플래시 버튼(전체폭)
  ```css
  .outline-color-btn {
    width: 28px;
    height: 28px;
    border-radius: 5px;
    border: 0.5px solid #2a3050;
    background: #ffffff;
    cursor: pointer;
    flex-shrink: 0;
  }
  .outline-color-btn:hover {
    border-color: var(--accent);
  }
  .hit-flash-btn {
    width: 100%;
    margin-top: 4px;
  }
  ```

### Step 3. 공통 프레임 그리기 헬퍼
- [ ] Sheet/Sequence 분기를 한 곳으로 모음
  ```js
  function drawFrameAt(targetCtx, destX, destY, w, h) {
    if (mode === 'sequence' && frames.length > 0) {
      targetCtx.drawImage(frames[currentFrame], destX, destY, w, h);
    } else if (image) {
      var srcX = currentFrame * getFrameWidth();
      var srcY = getRowIndex() * getFrameHeight();
      targetCtx.drawImage(image, srcX, srcY, getFrameWidth(), getFrameHeight(), destX, destY, w, h);
    }
  }
  ```

### Step 4. 외곽선 렌더링
- [ ] 8방향 오프셋 + `source-in` 합성으로 윤곽선 캔버스 생성
  ```js
  var OUTLINE_COLORS = ['#ffffff', '#ff3b3b', '#ffe34d', '#4dd2ff'];
  var outlineOn = false;
  var outlineColorIndex = 0;

  function getOutlineThickness() { return parseInt(outlineThicknessRange.value, 10); }

  function drawSpriteOutline(targetCtx, w, h) {
    var outlineCanvas = document.createElement('canvas');
    outlineCanvas.width = w;
    outlineCanvas.height = h;
    var octx = outlineCanvas.getContext('2d');

    var t = getOutlineThickness();
    var offsets = [[-t,0],[t,0],[0,-t],[0,t],[-t,-t],[t,-t],[-t,t],[t,t]];
    for (var i = 0; i < offsets.length; i++) {
      drawFrameAt(octx, offsets[i][0], offsets[i][1], w, h);
    }
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = OUTLINE_COLORS[outlineColorIndex];
    octx.fillRect(0, 0, w, h);

    targetCtx.drawImage(outlineCanvas, 0, 0);
  }
  ```
- [ ] `draw()`의 두 분기(Sequence/Sheet) 모두에서, 본 프레임을 그리기 **직전에** `if (outlineOn) drawSpriteOutline(ctx, w, h);` 호출

### Step 5. 히트 플래시 렌더링
- [ ] `source-atop` 합성으로 흰색 실루엣 생성 + 깜빡임 타이머
  ```js
  var flashActive = false;
  var flashVisible = false;
  var FLASH_DURATION = 300;
  var FLASH_INTERVAL = 60;

  function drawFlashOverlay(targetCtx, w, h) {
    var flashCanvas = document.createElement('canvas');
    flashCanvas.width = w;
    flashCanvas.height = h;
    var fctx = flashCanvas.getContext('2d');
    drawFrameAt(fctx, 0, 0, w, h);
    fctx.globalCompositeOperation = 'source-atop';
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, w, h);
    targetCtx.drawImage(flashCanvas, 0, 0);
  }

  function triggerHitFlash() {
    if (flashActive) return; // 중복 실행 방지
    if ((mode === 'sequence' && frames.length === 0) || (mode === 'sheet' && !image)) return;

    flashActive = true;
    var elapsed = 0;
    var flashTimer = setInterval(function() {
      flashVisible = !flashVisible;
      draw();
      elapsed += FLASH_INTERVAL;
      if (elapsed >= FLASH_DURATION) {
        clearInterval(flashTimer);
        flashActive = false;
        flashVisible = false;
        draw();
      }
    }, FLASH_INTERVAL);
  }
  ```
- [ ] `draw()`의 두 분기 모두에서, 본 프레임을 그린 **직후에** `if (flashActive && flashVisible) drawFlashOverlay(ctx, w, h);` 호출

### Step 6. 이벤트 바인딩
- [ ] 토글/색상/두께/트리거 버튼 연결
  ```js
  outlineToggleBtn.addEventListener('click', function() {
    outlineOn = !outlineOn;
    outlineToggleBtn.textContent = outlineOn ? 'On' : 'Off';
    outlineToggleBtn.classList.toggle('btn-primary', outlineOn);
    draw();
  });

  outlineColorBtn.addEventListener('click', function() {
    outlineColorIndex = (outlineColorIndex + 1) % OUTLINE_COLORS.length;
    outlineColorBtn.style.backgroundColor = OUTLINE_COLORS[outlineColorIndex];
    if (outlineOn) draw();
  });

  bindPair(outlineThicknessRange, outlineThicknessNum, function() {
    if (outlineOn) draw();
  });

  hitFlashBtn.addEventListener('click', triggerHitFlash);
  ```
- [ ] 초기화 시 스와치 버튼 배경색을 `OUTLINE_COLORS[0]`으로 맞춤 (`outlineColorBtn.style.backgroundColor = OUTLINE_COLORS[outlineColorIndex];`)

## 6. 코드 작성 가이드
ver1~3과 동일 — `function` 선언, `var` 사용, 핵심 로직마다 한글 주석 1줄. `globalCompositeOperation`은 표준 canvas 2D API 옵션값을 그대로 쓰는 것이라 별도 추상화/래퍼 없이 직접 사용.

## 7. 최종 점검용 완료 조건 (ver4 추가분)
1. [ ] Outline 토글 On → 캔버스의 스프라이트 가장자리에 지정한 색의 윤곽선이 보임 (Sheet/Sequence 모드 둘 다)
2. [ ] 색상 스와치 클릭 시 4가지 색이 순환하며 즉시 반영됨
3. [ ] Thickness 슬라이더 조절 시 윤곽선 두께가 즉시 바뀜
4. [ ] Outline Off 상태에서는 기존과 동일하게 윤곽선 없이 보임
5. [ ] Test Hit Flash 클릭 시 약 0.3초간 스프라이트가 흰색으로 깜빡인 뒤 정상 프레임으로 돌아옴
6. [ ] 히트 플래시가 재생 중에도 동작하고, 중복 클릭해도 타이머가 겹치지 않음
7. [ ] 이미지/시퀀스가 로드되지 않은 상태에서 Test Hit Flash를 눌러도 에러 없이 무시됨
8. [ ] Outline과 Hit Flash를 동시에 켜도 서로 충돌 없이 같이 보임
