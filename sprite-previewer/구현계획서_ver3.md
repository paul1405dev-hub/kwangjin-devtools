# Sprite Animation Previewer — 구현 계획서 ver3 (Auto Detect Grid 추가)

> **갱신 (제거됨)**: 이 기능은 실제로 구현까지 마쳤었으나(+110줄), 사용해보니 효용이 떨어진다고 판단되어 ver5 작업 중 코드 전체를 제거했다. index.html/style.css/script.js에는 더 이상 남아있지 않다. 아래 내용은 시행착오 기록으로만 남겨둔다.

> 이 문서는 [구현계획서_ver1.md](./구현계획서_ver1.md), [구현계획서_ver2.md](./구현계획서_ver2.md)에 추가되는 기능 명세입니다.
> ver1/ver2 내용은 그대로 유지하고, 아래 내용만 기존 파일(index.html / style.css / script.js)에 덧붙여 수정합니다.

## 1. 추가 기능 한 줄 소개
Sheet 모드에서 업로드한 스프라이트 시트의 **투명 경계(픽셀 alpha 값)를 스캔**해서, 사용자가 슬라이더를 일일이 맞추지 않아도 frame width/height를 자동으로 추정해주는 "Auto Detect Grid" 버튼을 추가한다.

## 2. 배경 (왜 필요한가)
- 지금까지는 시트를 올리면 frameWidth/frameHeight를 항상 기본값(48×48)에서 시작해서, 사용자가 눈으로 보며 슬라이더를 맞춰야 했다.
- 실제 에셋(skill.png 등)은 칸 사이에 투명 여백(거터)이 있는 그리드 형태가 많은데, 이 여백 경계를 코드로 읽어내면 frame 크기를 계산으로 바로 찾아낼 수 있다.
- 다만 모든 시트가 투명 거터를 갖진 않으므로(타일을 빈틈없이 붙인 시트 등), 감지가 안 될 때는 실패를 명확히 알리고 기존 수동 조절로 자연스럽게 돌아가게 한다.

## 3. 적용 대상 파일
신규 파일 없음. 기존 3개 파일을 직접 수정한다.
```
sprite-previewer/
├── index.html   ← Source 섹션에 Auto Detect Grid 버튼 + 결과 텍스트 추가
├── style.css    ← 버튼/결과 텍스트 스타일 추가 (collapsible 클래스 재사용)
└── script.js    ← 픽셀 스캔 기반 그리드 감지 로직 추가
```

## 4. 핵심 개념 — 투명 열/행 스캔으로 셀 크기 추정
1. 캔버스에 이미지를 그려서 `getImageData()`로 전체 픽셀의 alpha 값을 읽는다.
2. 가로 방향: 각 x좌표(열)에 대해 "그 열의 모든 픽셀이 투명한가"를 검사해 `colEmpty[]` 배열을 만든다.
3. 세로 방향도 동일하게 `rowEmpty[]`를 만든다.
4. `colEmpty[]`에서 "비어있지 않은" 구간이 시작되는 x좌표들을 모으고, 그 시작점들 사이 간격의 **중간값(median)**을 frameWidth로 추정한다 (한두 칸이 불규칙해도 중간값은 안정적).
5. `rowEmpty[]`로 frameHeight도 동일하게 추정한다.
6. 구간이 1개 이하로 잡히면(=투명 거터가 없는 시트) 감지 실패로 처리하고 안내 문구만 표시, 기존 슬라이더 값은 그대로 둔다.

## 5. 구현 단계 체크리스트

### Step 1. HTML 변경
- [ ] Source 섹션의 `.sheet-info` 박스 바로 아래에 버튼 + 결과 텍스트 블록 추가
  ```html
  <div class="auto-detect-block collapsible" id="autoDetectBlock">
    <button class="btn auto-detect-btn" id="autoDetectBtn">⚡ Auto Detect Grid</button>
    <div class="auto-detect-result" id="autoDetectResult"></div>
  </div>
  ```
  - `collapsible` 클래스를 그대로 재사용 — Sequence 모드에서는 frameSizeSection과 함께 숨겨지도록 함 (frame 그리드 개념이 없는 모드라 의미 없음)

### Step 2. CSS 추가
- [ ] 버튼은 기존 `.btn` 스타일을 그대로 쓰고 폭만 100%로
  ```css
  .auto-detect-block { margin-top: 14px; }
  .auto-detect-btn { width: 100%; }
  .auto-detect-result {
    margin-top: 8px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 12px;
    color: var(--text-info-val);
    min-height: 14px;
  }
  ```

### Step 3. 픽셀 스캔 함수
- [ ] 열/행 단위로 "완전히 투명한가"를 검사하는 함수 2개 작성
  ```js
  var ALPHA_THRESHOLD = 10; // 안티앨리어싱 잔여값을 허용하기 위한 최소 alpha 기준

  function getColumnEmptyFlags(data, width, height) {
    var flags = new Array(width);
    for (var x = 0; x < width; x++) {
      var empty = true;
      for (var y = 0; y < height; y++) {
        if (data[(y * width + x) * 4 + 3] >= ALPHA_THRESHOLD) { empty = false; break; }
      }
      flags[x] = empty;
    }
    return flags;
  }

  function getRowEmptyFlags(data, width, height) {
    var flags = new Array(height);
    for (var y = 0; y < height; y++) {
      var empty = true;
      var rowStart = y * width * 4;
      for (var x = 0; x < width; x++) {
        if (data[rowStart + x * 4 + 3] >= ALPHA_THRESHOLD) { empty = false; break; }
      }
      flags[y] = empty;
    }
    return flags;
  }
  ```

### Step 4. 셀 크기 추정 (구간 시작점 간격의 중간값)
- [ ] "비어있지 않은" 구간이 시작되는 위치들을 모아서 간격의 median을 구하는 함수
  ```js
  function estimateCellSize(emptyFlags) {
    var blockStarts = [];
    var inBlock = false;
    for (var i = 0; i < emptyFlags.length; i++) {
      if (!emptyFlags[i] && !inBlock) {
        blockStarts.push(i);
        inBlock = true;
      } else if (emptyFlags[i]) {
        inBlock = false;
      }
    }
    if (blockStarts.length < 2) return null; // 구간이 1개 이하면 격자 간격을 알 수 없음

    var gaps = [];
    for (var j = 1; j < blockStarts.length; j++) {
      gaps.push(blockStarts[j] - blockStarts[j - 1]);
    }
    gaps.sort(function(a, b) { return a - b; });
    return gaps[Math.floor(gaps.length / 2)];
  }
  ```

### Step 5. 감지 실행 + 결과 적용
- [ ] 버튼 클릭 시 현재 `image`를 임시 캔버스에 그려서 픽셀을 읽고, 성공하면 frameWidth/frameHeight 슬라이더에 바로 반영
  ```js
  function detectGrid() {
    if (mode !== 'sheet' || !image) return;

    var tempCanvas = document.createElement('canvas');
    tempCanvas.width = image.width;
    tempCanvas.height = image.height;
    var tempCtx = tempCanvas.getContext('2d');
    tempCtx.drawImage(image, 0, 0);

    var data = tempCtx.getImageData(0, 0, image.width, image.height).data;

    var cellWidth = estimateCellSize(getColumnEmptyFlags(data, image.width, image.height));
    var cellHeight = estimateCellSize(getRowEmptyFlags(data, image.width, image.height));

    if (!cellWidth || !cellHeight) {
      autoDetectResult.textContent = '감지 실패 — 투명 여백이 없는 시트는 직접 조절하세요';
      return;
    }

    setPair(frameWidthRange, frameWidthNum, cellWidth);
    setPair(frameHeightRange, frameHeightNum, cellHeight);
    updateSheetInfo();
    currentFrame = getStartFrame();
    draw();
    renderFrameList();

    var cols = Math.floor(image.width / cellWidth);
    var rows = Math.floor(image.height / cellHeight);
    autoDetectResult.textContent = '감지됨: ' + cellWidth + '×' + cellHeight + ' (' + cols + '열 × ' + rows + '행)';
  }

  autoDetectBtn.addEventListener('click', detectGrid);
  ```
- [ ] `updateModeUI()`에 `autoDetectBlock.classList.toggle('collapsed', isSequence);` 한 줄 추가 (frameSizeSection과 동일하게 Sequence 모드에서 숨김)
- [ ] `loadFiles()` 안, 새 파일을 불러올 때 `autoDetectResult.textContent = '';`로 이전 감지 결과 문구를 지움 (다른 이미지의 감지 결과가 새 이미지에 남아있으면 혼동되므로)

## 6. 코드 작성 가이드
ver1/ver2와 동일 — `function` 선언, `var` 사용, 핵심 로직마다 한글 주석 1줄, ES6 class/모듈/빌드도구 사용하지 않음.
`estimateCellSize()`의 median 계산은 "통계 기법"이 아니라 배열 정렬 후 가운데 값을 꺼내는 수준의 단순 처리 — 과도한 추상화 없이 그대로 유지.

## 7. 최종 점검용 완료 조건 (ver3 추가분)
1. [ ] Sheet 모드에서 투명 거터가 있는 격자형 시트를 올리고 Auto Detect Grid 클릭 → frameWidth/frameHeight가 올바른 값으로 자동 설정됨
2. [ ] 감지 후 Sheet Info(Columns/Rows/Total)와 캔버스 미리보기, Frame List가 새 값으로 즉시 갱신됨
3. [ ] 투명 거터가 없는(타일이 빈틈없이 붙은) 시트에서 클릭 시 "감지 실패" 문구가 표시되고 기존 슬라이더 값은 바뀌지 않음
4. [ ] Sequence 모드에서는 Auto Detect Grid 버튼 자체가 frameSizeSection과 함께 숨겨짐
5. [ ] 새 시트를 다시 업로드하면 이전 감지 결과 문구가 사라짐
6. [ ] frameWidth/Height 슬라이더를 감지 후 수동으로 다시 조절해도 정상 동작 (감지는 "초기값 추천"일 뿐, 그 이후는 기존 로직 그대로)
