# Sprite Animation Previewer — 구현 계획서 ver5 (Outline 개편 + Tint + Blur + 이미지 시트 내보내기)

> 이 문서는 [구현계획서_ver1.md](./구현계획서_ver1.md) ~ [ver4](./구현계획서_ver4.md)에 추가/대체되는 기능 명세입니다.
> **ver4의 Outline(색상 순환 버튼 + Thickness만 있던 단순 버전)과 Hit Flash는 이 문서로 대체됩니다** (ver4는 실제 코드에 반영되기 전 단계였음). Sequence/Sheet 모드 분기, 프리셋/클립 등 ver1~3 내용은 그대로 유지합니다.

## 1. 추가 기능 한 줄 소개
실제 픽셀아트 이펙트 툴(참고 스크린샷 — Outline/Tint/Blur 패널)을 참고해서, 미리보기에 적용하는 효과 3종(Outline, Tint, Blur)을 만들고, 지금 설정된 효과를 그대로 "구운(baked)" 상태로 시트 이미지 한 장(PNG)으로 내보내는 기능을 추가한다.

## 2. 배경 (왜 필요한가)
- ver4에서 시도했던 Outline+Hit Flash는 미리보기 안에서만 보이는 일회성 연출이었음. 이번엔 실제 이펙트 툴 UI를 참고해서 **상시 적용되는 보정 효과** 3종으로 재설계한다.
- 캔버스 합성 효과는 브라우저 안에서만 보이고 유니티 등 실제 엔진에는 반영되지 않는다는 한계가 있었음 → 효과를 적용한 결과를 **실제 이미지 파일(PNG)로 구워서 내보내면**, 셰이더 없이도 유니티에 그대로 가져다 쓸 수 있다.
- Export 결과물은 Sheet/Sequence 모드와 무관하게 항상 시트 한 장으로 통일한다 (Sequence 모드에서 파일별로 따로 받으면 다운로드 대화상자가 여러 번 뜨는 문제가 있어, 모드에 따라 "소스를 모으는 방식"만 다르고 "결과물 형태"는 통일).

## 3. 적용 대상 파일
신규 파일 없음. 기존 3개 파일을 직접 수정한다. (ver4에서 추가했던 `outlineToggleBtn`의 색상 순환 버튼, Thickness 슬라이더, `hitFlashBtn` 마크업/스타일은 이번 설계로 교체되므로 제거 후 다시 작성)
```
sprite-previewer/
├── index.html   ← Effects 섹션을 Outline/Tint/Blur 3블록으로 재작성, Export 섹션에 "Export Image" 버튼 추가
├── style.css    ← 색상 input 스타일 추가 (기존 .outline-color-btn/.hit-flash-btn 규칙 제거)
└── script.js    ← 효과 3종 렌더 함수 + 시트 굽기/다운로드 함수 추가
```

## 4. 핵심 개념

### 4-1. Outline (개편) — Width / Precision / Color
- **Width**: 외곽선이 몇 px 두께로 보일지 (1~10)
- **Precision**: 외곽선을 그릴 때 몇 방향으로 샘플링할지. 기존 ver4는 8방향(상하좌우+대각선) 고정이었는데, 각도를 균등 분할해서 **방향 개수를 슬라이더로 조절**하게 바꾼다 — 값이 클수록 둥글고 매끈한 외곽선이 됨
  ```js
  function getOutlineOffsets(width, precision) {
    var offsets = [];
    for (var i = 0; i < precision; i++) {
      var angle = (i / precision) * Math.PI * 2;
      offsets.push([Math.round(Math.cos(angle) * width), Math.round(Math.sin(angle) * width)]);
    }
    return offsets;
  }
  ```
- **Color**: 4색 순환 버튼 대신 `<input type="color">`로 자유롭게 선택
- 렌더링 원리는 ver4와 동일(오프셋 그리기 + `source-in` 합성으로 실루엣을 단색으로 덮어쓰기), offsets만 `getOutlineOffsets()`로 생성

### 4-2. Tint — Intensity / Color
- 스프라이트 전체에 색을 한 겹 입혀서 톤을 바꾸는 효과 (예: 주황색 Tint를 0.4 강도로 주면 전체적으로 주황빛이 도는 느낌)
- 원본을 그린 다음, `globalCompositeOperation = 'source-atop'`(스프라이트의 불투명한 영역에만 칠해짐) + `globalAlpha = intensity`로 색을 한 번 덮어씀
  ```js
  function drawSpriteTint(targetCtx, destX, destY, w, h) {
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'source-atop';
    targetCtx.globalAlpha = tintIntensity;
    targetCtx.fillStyle = tintColor;
    targetCtx.fillRect(destX, destY, w, h);
    targetCtx.restore();
  }
  ```

### 4-3. Blur — Radius
- Canvas 2D 표준 필터 API인 `ctx.filter = 'blur(Npx)'`를 사용 (별도 블러 알고리즘 구현 없이 브라우저 표준 기능을 그대로 사용)
- 메인 스프라이트를 그리는 순간에만 적용하고 그리고 나서 즉시 `filter = 'none'`으로 복원 (체커보드/외곽선까지 같이 블러되지 않도록)

### 4-4. 효과 적용 순서 (미리보기와 Export 둘 다 동일하게)
1. Outline (맨 아래, 스프라이트 뒤에 깔림)
2. 메인 스프라이트 — Blur 필터는 이 단계에만 적용
3. Tint (맨 위에 덮어씀)

### 4-5. 시트 내보내기 — "구워서" 한 장으로
- 기존 `drawFrameAt(targetCtx, frameIndex, destX, destY, w, h)`처럼 frameIndex를 직접 받는 형태로 일반화 (현재 재생 프레임뿐 아니라 클립 구간의 모든 프레임을 그릴 수 있어야 함)
- 프레임 1개를 효과까지 입혀서 그리는 `renderEffectedFrame(frameIndex, w, h)` 함수로 통합 (미리보기의 `draw()`와 Export가 같은 로직 재사용)
- Start Frame ~ Frame Count 구간의 모든 프레임을 `renderEffectedFrame()`으로 그린 뒤, 정사각형에 가깝게(`cols = ceil(sqrt(count))`) 격자로 배치해서 하나의 PNG로 합치고 다운로드
- Sheet 모드든 Sequence 모드든 **결과 파일은 항상 시트 PNG 한 장** (소스를 모으는 방식만 내부적으로 분기, 출력 형태는 통일)

## 5. 구현 단계 체크리스트

### Step 1. 기존 ver4 마크업/스타일 제거
- [ ] index.html: `outlineColorBtn`(색상 순환 버튼), `outlineThicknessRange/Num`, `hitFlashBtn` 마크업 삭제
- [ ] style.css: `.outline-color-btn`, `.hit-flash-btn` 규칙 삭제

### Step 2. HTML — Effects 섹션 재작성
- [ ] Outline / Tint / Blur 3블록 + 각 블록 토글 버튼과 파라미터 입력
  ```html
  <section class="panel-section">
    <h3 class="section-label">Effects</h3>

    <div class="ctrl-row">
      <label class="ctrl-label">Outline</label>
      <button class="btn" id="outlineToggleBtn">Off</button>
      <input type="color" id="outlineColorInput" class="color-input" value="#ff0000">
    </div>
    <div class="ctrl-row">
      <label class="ctrl-label" for="outlineWidthRange">Width</label>
      <input type="range" id="outlineWidthRange" class="slider" min="1" max="10" step="1" value="5">
      <input type="number" id="outlineWidthNum" class="ctrl-val" min="1" max="10" step="1" value="5">
    </div>
    <div class="ctrl-row">
      <label class="ctrl-label" for="outlinePrecisionRange">Precision</label>
      <input type="range" id="outlinePrecisionRange" class="slider" min="4" max="32" step="4" value="16">
      <input type="number" id="outlinePrecisionNum" class="ctrl-val" min="4" max="32" step="4" value="16">
    </div>

    <div class="ctrl-row">
      <label class="ctrl-label">Tint</label>
      <button class="btn" id="tintToggleBtn">Off</button>
      <input type="color" id="tintColorInput" class="color-input" value="#ff8000">
    </div>
    <div class="ctrl-row">
      <label class="ctrl-label" for="tintIntensityRange">Intensity</label>
      <input type="range" id="tintIntensityRange" class="slider" min="0" max="1" step="0.05" value="0.4">
      <input type="number" id="tintIntensityNum" class="ctrl-val" min="0" max="1" step="0.05" value="0.4">
    </div>

    <div class="ctrl-row">
      <label class="ctrl-label">Blur</label>
      <button class="btn" id="blurToggleBtn">Off</button>
    </div>
    <div class="ctrl-row">
      <label class="ctrl-label" for="blurRadiusRange">Radius</label>
      <input type="range" id="blurRadiusRange" class="slider" min="0" max="10" step="1" value="4">
      <input type="number" id="blurRadiusNum" class="ctrl-val" min="0" max="10" step="1" value="4">
    </div>
  </section>
  ```
- [ ] Export 섹션에 버튼 추가
  ```html
  <button class="btn btn-primary export-image-btn" id="exportImageBtn">Export Image (Sheet)</button>
  ```

### Step 3. CSS — 색상 input 스타일
- [ ] 네이티브 `<input type="color">`를 패널 톤에 맞춰 정사각형 스와치로
  ```css
  .color-input {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0.5px solid #2a3050;
    border-radius: 5px;
    background: transparent;
    cursor: pointer;
    flex-shrink: 0;
  }
  .export-image-btn {
    width: 100%;
    margin-top: 8px;
  }
  ```

### Step 4. JS — `drawFrameAt`을 frameIndex 인자 방식으로 일반화
- [ ] 기존(ver4 계획에서 `currentFrame`만 그리던) 버전을 임의의 frameIndex를 받게 수정 — Export 단계에서 클립 구간의 다른 프레임들도 그릴 수 있어야 하기 때문
  ```js
  function drawFrameAt(targetCtx, frameIndex, destX, destY, w, h) {
    if (mode === 'sequence' && frames.length > 0) {
      if (!frames[frameIndex]) return;
      targetCtx.drawImage(frames[frameIndex], destX, destY, w, h);
    } else if (image) {
      var srcX = frameIndex * getFrameWidth();
      var srcY = getRowIndex() * getFrameHeight();
      targetCtx.drawImage(image, srcX, srcY, getFrameWidth(), getFrameHeight(), destX, destY, w, h);
    }
  }
  ```

### Step 5. JS — Outline 렌더 (frameIndex 기반)
- [ ] `getOutlineOffsets()` + 실루엣 합성, ver4와 동일한 `source-in` 방식이지만 offsets를 Width/Precision으로 계산
  ```js
  function drawSpriteOutlineForFrame(targetCtx, frameIndex, w, h) {
    var outlineCanvas = document.createElement('canvas');
    outlineCanvas.width = w;
    outlineCanvas.height = h;
    var octx = outlineCanvas.getContext('2d');

    var offsets = getOutlineOffsets(outlineWidth, outlinePrecision);
    for (var i = 0; i < offsets.length; i++) {
      drawFrameAt(octx, frameIndex, offsets[i][0], offsets[i][1], w, h);
    }
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = outlineColor;
    octx.fillRect(0, 0, w, h);

    targetCtx.drawImage(outlineCanvas, 0, 0);
  }
  ```

### Step 6. JS — Tint 렌더
- [ ] 4-2의 `drawSpriteTint()` 그대로 적용

### Step 7. JS — `draw()`에 3종 효과 연결
- [ ] Sequence/Sheet 두 분기 모두에서, 기존 `ctx.drawImage(...)` 직접 호출을 아래 순서로 교체
  ```js
  if (outlineOn) drawSpriteOutlineForFrame(ctx, currentFrame, w, h);
  ctx.filter = blurOn ? 'blur(' + blurRadius + 'px)' : 'none';
  drawFrameAt(ctx, currentFrame, 0, 0, w, h);
  ctx.filter = 'none';
  if (tintOn) drawSpriteTint(ctx, 0, 0, w, h);
  ```

### Step 8. JS — 효과 입혀서 프레임 1개 굽기 (Export용)
- [ ] 미리보기와 같은 순서를 그대로 재사용, 체커보드 없이 투명 배경으로
  ```js
  function renderEffectedFrame(frameIndex, w, h) {
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var fctx = canvas.getContext('2d');

    if (outlineOn) drawSpriteOutlineForFrame(fctx, frameIndex, w, h);
    fctx.filter = blurOn ? 'blur(' + blurRadius + 'px)' : 'none';
    drawFrameAt(fctx, frameIndex, 0, 0, w, h);
    fctx.filter = 'none';
    if (tintOn) drawSpriteTint(fctx, 0, 0, w, h);

    return canvas;
  }
  ```

### Step 9. JS — 시트로 합쳐서 다운로드
- [ ] 클립 구간(Start Frame ~ Frame Count) 전체를 정사각형에 가깝게 배치
  ```js
  function exportImageSheet() {
    var fw, fh;
    if (mode === 'sequence') {
      if (frames.length === 0) return;
      fw = frames[0].width;
      fh = frames[0].height;
    } else {
      if (!image) return;
      fw = getFrameWidth();
      fh = getFrameHeight();
    }

    var sf = getStartFrame();
    var count = getFrameCount();
    var cols = Math.ceil(Math.sqrt(count));
    var rows = Math.ceil(count / cols);

    var sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = cols * fw;
    sheetCanvas.height = rows * fh;
    var sctx = sheetCanvas.getContext('2d');

    for (var i = 0; i < count; i++) {
      var frameCanvas = renderEffectedFrame(sf + i, fw, fh);
      sctx.drawImage(frameCanvas, (i % cols) * fw, Math.floor(i / cols) * fh);
    }

    sheetCanvas.toBlob(function(blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'sprite_sheet_export.png';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  exportImageBtn.addEventListener('click', exportImageSheet);
  ```

### Step 10. JS — 토글/입력 이벤트 바인딩
- [ ] 3개 On/Off 토글 (Onion Skin과 동일한 패턴)
  ```js
  outlineToggleBtn.addEventListener('click', function() {
    outlineOn = !outlineOn;
    outlineToggleBtn.textContent = outlineOn ? 'On' : 'Off';
    outlineToggleBtn.classList.toggle('btn-primary', outlineOn);
    draw();
  });
  // tintToggleBtn, blurToggleBtn도 동일한 패턴 반복
  ```
- [ ] 색상 input 2개 (`input` 이벤트로 즉시 반영)
  ```js
  outlineColorInput.addEventListener('input', function() {
    outlineColor = outlineColorInput.value;
    if (outlineOn) draw();
  });
  // tintColorInput도 동일
  ```
- [ ] 슬라이더 4개(Width/Precision/Intensity/Radius)는 기존 `bindPair()` 재사용
  ```js
  bindPair(outlineWidthRange, outlineWidthNum, function() { outlineWidth = getOutlineWidth(); if (outlineOn) draw(); });
  bindPair(outlinePrecisionRange, outlinePrecisionNum, function() { outlinePrecision = getOutlinePrecision(); if (outlineOn) draw(); });
  bindPair(tintIntensityRange, tintIntensityNum, function() { tintIntensity = getTintIntensity(); if (tintOn) draw(); });
  bindPair(blurRadiusRange, blurRadiusNum, function() { blurRadius = getBlurRadius(); if (blurOn) draw(); });
  ```

## 6. 코드 작성 가이드
ver1~4와 동일 — `function` 선언, `var` 사용, 핵심 로직마다 한글 주석 1줄. `Math.cos`/`Math.sin`으로 각도 기반 오프셋을 구하는 것과 `ctx.filter`(표준 Canvas 2D API)는 추가 라이브러리 없이 브라우저 내장 기능만 쓰는 것이라 가이드 위반 아님.

## 7. 최종 점검용 완료 조건 (ver5 추가분)
1. [ ] Outline On + Width/Precision/Color 조절 시 미리보기에 즉시 반영, Precision이 높을수록 외곽선이 둥글어짐
2. [ ] Tint On + Intensity/Color 조절 시 스프라이트 전체 색조가 즉시 바뀜
3. [ ] Blur On + Radius 조절 시 스프라이트만 흐려지고 체커보드/외곽선은 그대로 선명함
4. [ ] 3개 효과를 동시에 켜도 Outline(아래) → 스프라이트+Blur → Tint(위) 순서로 자연스럽게 겹쳐 보임
5. [ ] Export Image 클릭 시, 켜진 효과가 그대로 적용된 시트 PNG 1장이 다운로드됨 (Sheet/Sequence 모드 둘 다)
6. [ ] 내보낸 시트는 체커보드 없이 투명 배경으로 저장됨
7. [ ] 효과를 전부 Off 상태에서 Export하면 원본 프레임 그대로 시트로 내려받아짐
8. [ ] 이미지/시퀀스가 로드되지 않은 상태에서 Export Image를 눌러도 에러 없이 무시됨
