# Sprite Animation Previewer — 구현 계획서 ver2 (Frame Sequence 모드 추가)

> 이 문서는 [구현계획서_ver1.md](./구현계획서_ver1.md)에 추가되는 기능 명세입니다.
> ver1 내용은 그대로 유지하고, 아래 내용만 기존 파일(index.html / style.css / script.js)에 덧붙여 수정합니다.

## 1. 추가 기능 한 줄 소개
한 장의 스프라이트 시트(그리드)뿐 아니라, **개별 프레임 이미지 파일 여러 장**(예: `attack_0.png`, `attack_1.png`, `attack_2.png`...)을
한 번에 업로드해도 애니메이션으로 미리보기 / export 할 수 있게 한다.

## 2. 배경 (왜 필요한가)
- 에셋 스토어에서 받는 애니메이션 리소스는 두 가지 형식이 혼재한다:
  1. `skill.png`처럼 한 장에 프레임이 격자로 합쳐진 **스프라이트 시트**
  2. `0.png, 1.png, 2.png, 3.png...`처럼 **프레임마다 별도 파일**로 나뉜 경우
- 기존 ver1 구현은 1번만 지원하고, 2번 형식(예: 코끼리 공격 모션)은 애초에 업로드조차 할 수 없었음
- ver2는 같은 도구 안에서 두 형식 모두 다룰 수 있게 만든다

## 3. 적용 대상 파일
신규 파일 없음. 기존 3개 파일을 직접 수정한다.
```
sprite-previewer/
├── index.html   ← fileInput에 multiple 추가, Frame Size/Row 섹션에 토글용 class/id 부여
├── style.css    ← 섹션 접힘(collapse) 트랜지션 스타일 추가
└── script.js    ← 모드 판별/분기 로직 추가
```

## 4. 핵심 개념 — 모드 분기
- 전역 상태 `var mode = 'sheet';` 추가 (`'sheet'` | `'sequence'`)
- 업로드된 파일 개수로 자동 판별:
  - 파일 1장 → `mode = 'sheet'` (ver1과 동일하게 그리드 슬라이스)
  - 파일 2장 이상 → `mode = 'sequence'` (각 파일 = 프레임 1개, 크롭 없이 통째로 그림)
- 모드는 **업로드할 때마다 다시 판별**한다 (별도의 "전환" 로직이 따로 있는 게 아니라, 매번 같은 판단을 반복하는 것 — 시퀀스 모드에서 단일 파일을 다시 올리면 자연히 시트 모드로 돌아감)

## 5. 구현 단계 체크리스트

### Step 1. HTML 변경
- [ ] `#fileInput`에 `multiple` 속성 추가
  ```html
  <input type="file" id="fileInput" accept="image/*" multiple hidden>
  ```
- [ ] Frame Size 섹션(`<section>` 전체)과 Animation 섹션 내 Row `.ctrl-row`에 토글용 식별자 부여
  ```html
  <section class="panel-section collapsible" id="frameSizeSection">...</section>
  ...
  <div class="ctrl-row collapsible" id="rowIndexRow">...</div>
  ```

### Step 2. 업로드 분기 로직 (모드 판별)
- [ ] 기존 `loadImageFile(file)`는 `loadSheetFile(file)`로 이름만 변경 (내용은 ver1과 동일)
- [ ] 새 디스패처 함수 작성 — 클릭 업로드/드래그앤드롭 둘 다 이 함수를 거치게 함
  ```js
  function loadFiles(fileList) {
    var files = [];
    for (var i = 0; i < fileList.length; i++) {
      if (fileList[i].type.indexOf('image/') === 0) files.push(fileList[i]);
    }
    if (files.length === 0) return;

    if (files.length === 1) {
      mode = 'sheet';
      loadSheetFile(files[0]);
    } else {
      mode = 'sequence';
      loadSequenceFiles(files);
    }
    updateModeUI();
  }
  ```
- [ ] 기존 이벤트 핸들러 수정
  ```js
  fileInput.addEventListener('change', function(e) {
    loadFiles(e.target.files);
  });
  canvasArea.addEventListener('drop', function(e) {
    e.preventDefault();
    loadFiles(e.dataTransfer.files);
  });
  ```

### Step 3. 다중 파일 로드 + 자연 정렬
- [ ] 파일명에 들어있는 숫자를 기준으로 정렬 (문자열 정렬 시 `"10.png"`가 `"2.png"`보다 먼저 와버리는 버그 방지)
  ```js
  function naturalCompare(nameA, nameB) {
    var numA = parseInt(nameA.match(/\d+/), 10);
    var numB = parseInt(nameB.match(/\d+/), 10);
    if (!isNaN(numA) && !isNaN(numB) && numA !== numB) return numA - numB;
    return nameA.localeCompare(nameB);
  }
  ```
  > **갱신**: 실제로 "코끼리 공격 2.png, 코끼리 사망 2.png, 코끼리 코 휘두르기 2.png"처럼
  > 여러 모션 파일을 한꺼번에 올렸을 때, 위 버전은 파일명에서 첫 숫자만 보고 비교해서
  > 모션 이름과 무관하게 숫자만 같으면 뒤섞이는 문제가 있었다(공격2,사망2,코휘2,공격3,...
  > 순으로 모션이 교차됨). 글자 조각/숫자 조각으로 쪼개서 글자는 문자열로(모션 이름 그룹핑),
  > 숫자는 숫자로(같은 모션 안 순서) 비교하는 방식으로 교체:
  > ```js
  > function naturalCompare(nameA, nameB) {
  >   var chunksA = nameA.match(/\d+|\D+/g) || [];
  >   var chunksB = nameB.match(/\d+|\D+/g) || [];
  >   var len = Math.min(chunksA.length, chunksB.length);
  >   for (var i = 0; i < len; i++) {
  >     var a = chunksA[i], b = chunksB[i];
  >     var isNumA = /^\d+$/.test(a), isNumB = /^\d+$/.test(b);
  >     if (isNumA && isNumB) {
  >       var diff = parseInt(a, 10) - parseInt(b, 10);
  >       if (diff !== 0) return diff;
  >     } else {
  >       var cmp = a.localeCompare(b);
  >       if (cmp !== 0) return cmp;
  >     }
  >   }
  >   return chunksA.length - chunksB.length;
  > }
  > ```
- [ ] 정렬 후 각 파일을 `Image`로 로드, 전부 로드 완료되면 `frames` 배열에 순서대로 저장
  ```js
  var frames = []; // sequence 모드 프레임 배열 (전역 상태에 추가)

  function loadSequenceFiles(files) {
    files.sort(function(a, b) { return naturalCompare(a.name, b.name); });

    var loadedImages = new Array(files.length);
    var loadedCount = 0;

    for (var i = 0; i < files.length; i++) {
      (function(index, file) {
        var reader = new FileReader();
        reader.onload = function(e) {
          var img = new Image();
          img.onload = function() {
            loadedImages[index] = img;
            loadedCount++;
            if (loadedCount === files.length) {
              frames = loadedImages;
              fileNameLabel.textContent = files.length + '개 파일 (' + files[0].name + ' 외)';
              setPair(frameCountRange, frameCountNum, frames.length);
              setPair(startFrameRange, startFrameNum, 0);
              currentFrame = 0;
              updateSheetInfo();
              draw();
            }
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
      })(i, files[i]);
    }
  }
  ```
  - `(function(index, file) {...})(i, files[i])` 즉시실행함수로 클로저를 만들어, `for`문 안 비동기 콜백에서도 각 파일의 `index`가 섞이지 않게 고정한다 (`var`는 블록 스코프가 없어서 클로저 없이 바로 쓰면 전부 마지막 인덱스를 참조하게 되는 흔한 실수 방지)

### Step 4. 렌더링 분기 (`draw()`)
- [ ] `draw()` 내부에서 `mode`에 따라 분기
  ```js
  function draw() {
    var w, h;

    if (mode === 'sequence' && frames.length > 0) {
      w = frames[0].width * getScale();
      h = frames[0].height * getScale();
      spriteCanvas.width = w;
      spriteCanvas.height = h;
      ctx.clearRect(0, 0, w, h);
      drawCheckerboard(ctx, 0, 0, w, h);
      ctx.drawImage(frames[currentFrame], 0, 0, w, h); // 크롭 없이 통째로 그림

      frameCounter.textContent = 'frame ' + (currentFrame - getStartFrame() + 1) + ' / ' + getFrameCount();
      currentFrameVal.textContent = currentFrame;
    } else if (image) {
      // ver1 sheet 모드 로직 그대로
    } else {
      // 이미지 없음 안내 문구 (ver1 그대로)
    }
  }
  ```
- [ ] `getFrameWidth()` / `getFrameHeight()` / `getRowIndex()`는 sequence 모드에서 호출하지 않음 (의미 없는 값이므로)

### Step 5. 시트 정보 분기 (`updateSheetInfo()`)
- [ ] sequence 모드일 때 Sheet Info 박스 표시 내용을 단순화
  ```
  Sheet: 개별 파일 N장
  Columns: — (시트 모드에서만 의미 있음)
  Rows: —
  Total: N
  ```
- [ ] `frameCountRange`의 max를 `frames.length`로 고정 (sheet 모드처럼 frameWidth로 재계산하지 않음)

### Step 6. Frame Size / Row 섹션 토글 + 트랜지션
- [ ] CSS: 접힘 트랜지션용 클래스 추가 (style.css)
  ```css
  .collapsible {
    max-height: 200px;
    opacity: 1;
    overflow: hidden;
    transition: max-height 0.18s ease, opacity 0.15s ease, margin 0.18s ease;
  }
  .collapsible.collapsed {
    max-height: 0;
    opacity: 0;
    margin: 0;
    pointer-events: none;
  }
  ```
- [ ] JS: 모드가 바뀔 때마다 클래스 토글
  ```js
  function updateModeUI() {
    var isSequence = (mode === 'sequence');
    frameSizeSection.classList.toggle('collapsed', isSequence);
    rowIndexRow.classList.toggle('collapsed', isSequence);
  }
  ```
- [ ] 시퀀스 → 시트로 다시 전환될 때도 같은 함수로 원복되는지 확인 (양방향 모두 `loadFiles()` → `updateModeUI()` 경로를 거치므로 자동으로 보장됨)

### Step 7. Export 분기 (JSON / Copy Code)
- [ ] Export JSON: sequence 모드에서는 frameWidth/frameHeight/rowIndex를 빼고 `mode`, `frameCount`로 대체
  ```js
  var obj = (mode === 'sequence')
    ? { mode: 'sequence', frameCount: getFrameCount(), fps: getFps(), startFrame: getStartFrame(), scale: getScale() }
    : { frameWidth: getFrameWidth(), frameHeight: getFrameHeight(), fps: getFps(), rowIndex: getRowIndex(), startFrame: getStartFrame(), frameCount: getFrameCount(), scale: getScale() };
  ```
- [ ] Copy Code: sequence 모드에서는 `frameWidth`/`frameHeight`/`rowIndex` 줄을 제외한 C# 템플릿 사용

### Step 8. 모드 재전환 시나리오 점검
- [ ] 시트 1장 업로드 → 시퀀스 여러장 업로드 → 다시 시트 1장 업로드 시, 패널이 매번 올바르게 펴지고/접히는지 확인
- [ ] 재생 중(`playing === true`) 상태에서 모드가 바뀌면 기존 `playInterval`이 꼬이지 않는지 확인 (필요 시 업로드 시점에 `clearInterval` 후 정지 상태로 리셋)

### Step 9. 프리셋 모드 분기 + 숨김 프리셋 토글
프리셋은 이미지를 저장하지 않으므로, Sequence 모드에서 저장해도 frameWidth/Height/rowIndex 같은 숨겨진 슬라이더의
값(의미 없는 잔여값)이 그대로 같이 저장돼버리는 문제가 있다. 저장 시점부터 모드를 태그하고, 현재 모드와
다른 프리셋은 기본적으로 목록에서 숨긴다.

- [ ] 프리셋 저장 시 `mode` 태그 + 해당 모드에 의미 있는 필드만 저장
  ```js
  savePresetBtn.addEventListener('click', function() {
    var name = prompt('프리셋 이름을 입력하세요:');
    if (!name) return;

    var preset = { name: name, mode: mode, fps: getFps(), startFrame: getStartFrame(), frameCount: getFrameCount(), scale: getScale() };
    if (mode === 'sheet') {
      preset.frameWidth = getFrameWidth();
      preset.frameHeight = getFrameHeight();
      preset.rowIndex = getRowIndex();
    }

    var presets = loadPresetArray();
    presets.push(preset);
    localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
    renderPresetList();
  });
  ```

- [ ] `renderPresetList()`에서 현재 모드와 일치하는 프리셋만 클릭 가능하게 표시하고, 나머지는 개수만 안내
  (기존 프리셋처럼 `mode` 필드가 없는 레거시 데이터는 `'sheet'`로 간주해서 안전하게 처리)
  ```js
  var hintExpanded = false; // 전역 상태 — 숨김 프리셋 펼침 여부

  function renderPresetList() {
    var presets = loadPresetArray();
    presetList.innerHTML = '';

    var matchedIdx = [];
    var otherIdx = [];
    for (var i = 0; i < presets.length; i++) {
      if ((presets[i].mode || 'sheet') === mode) matchedIdx.push(i);
      else otherIdx.push(i);
    }

    for (var i = 0; i < matchedIdx.length; i++) {
      var idx = matchedIdx[i];
      presetList.appendChild(buildPresetItem(presets[idx], idx, i, matchedIdx.length, true));
    }

    if (otherIdx.length > 0) {
      var hint = document.createElement('li');
      hint.className = 'preset-hidden-hint';
      hint.textContent = (hintExpanded ? '▾ ' : '▸ ') + '다른 모드 프리셋 ' + otherIdx.length + '개 숨김';
      hint.addEventListener('click', function() {
        hintExpanded = !hintExpanded;
        renderPresetList();
      });
      presetList.appendChild(hint);

      if (hintExpanded) {
        for (var i = 0; i < otherIdx.length; i++) {
          var idx = otherIdx[i];
          presetList.appendChild(buildPresetItem(presets[idx], idx, i, otherIdx.length, false));
        }
      }
    }
  }
  ```
  - `matchedIdx`/`otherIdx`는 `preset` 객체가 아니라 **원본 `presets` 배열에서의 절대 인덱스**를 담는다 — `localStorage`에서 매번 새로
    `JSON.parse`하면 객체 참조가 달라지므로, 나중에 삭제/순서변경(Step 11)에서 객체 동일성 비교 대신 인덱스로 다시 찾아갈 수 있게 하기 위함

- [ ] 프리셋 한 줄을 만드는 부분을 `buildPresetItem(...)`로 분리 — `clickable=false`면 흐리게 표시하고 클릭 핸들러를 달지 않음
  ```js
  function buildPresetItem(preset, absoluteIndex, posInGroup, groupLength, clickable) {
    var li = document.createElement('li');
    li.className = clickable ? 'preset-item' : 'preset-item preset-item-disabled';

    var nameSpan = document.createElement('span');
    nameSpan.className = 'preset-name';
    nameSpan.textContent = preset.name;
    li.appendChild(nameSpan);

    var actions = document.createElement('span');
    actions.className = 'preset-actions';

    if (clickable) {
      li.addEventListener('click', function() { applyPreset(preset); });

      var loadTag = document.createElement('span');
      loadTag.className = 'preset-load-tag';
      loadTag.textContent = 'load';
      actions.appendChild(loadTag);
    } else {
      var disabledTag = document.createElement('span');
      disabledTag.className = 'preset-load-tag';
      disabledTag.textContent = (preset.mode || 'sheet') === 'sheet' ? 'Sheet 모드 전용' : 'Sequence 모드 전용';
      actions.appendChild(disabledTag);
    }

    li.appendChild(actions);
    return li;
  }
  ```
  - 삭제/순서변경 버튼(▲▼×)은 Step 11에서 `clickable === true`인 경우에 한해 `actions`에 추가로 덧붙인다

- [ ] CSS: 안내 문구 / 비활성 프리셋 스타일 추가 (style.css)
  ```css
  .preset-hidden-hint {
    font-size: 10px;
    color: var(--text-muted);
    cursor: pointer;
    padding: 4px 8px;
  }
  .preset-hidden-hint:hover {
    color: var(--text-label);
  }
  .preset-item-disabled {
    opacity: 0.4;
    cursor: default;
  }
  ```

- [ ] `applyPreset()`에서 `preset.mode === 'sheet'`일 때만 frameWidth/Height/rowIndex 적용 (필터링으로 어차피 모드 불일치 클릭은 막혀 있지만, 명확성을 위해 분기 유지)
  ```js
  function applyPreset(preset) {
    if ((preset.mode || 'sheet') === 'sheet') {
      setPair(frameWidthRange, frameWidthNum, preset.frameWidth);
      setPair(frameHeightRange, frameHeightNum, preset.frameHeight);
      updateSheetInfo();
      setPair(rowIndexRange, rowIndexNum, preset.rowIndex);
    }
    setPair(fpsRange, fpsNum, preset.fps);
    setPair(startFrameRange, startFrameNum, preset.startFrame);
    setPair(frameCountRange, frameCountNum, preset.frameCount);
    setPair(scaleRange, scaleNum, preset.scale);

    currentFrame = getStartFrame();
    draw();
  }
  ```

### Step 10. 패널 크기조절 (드래그 리사이즈) — 이미 구현됨 → Step 14에서 제거됨
캔버스 영역과 패널 사이의 비율이 고정 px(290px 등)라 화면마다 좁다/넓다는 피드백이 반복돼서,
사용자가 직접 끌어서 조절할 수 있게 만들었다. ver2 작업과 별개로 먼저 구현 완료된 부분이라 기록만 남긴다.

> **갱신**: Step 14에서 캔버스:패널 비율을 50:50 고정으로 바꾸면서 이 드래그 기능 자체는
> 제거되었다. 대신 같은 드래그 패턴이 캔버스 영역 내부(프리뷰:Frame List 상하 비율)로 옮겨졌다.
> 아래 내용은 그 변경 전 구현 기록으로만 남겨둔다.

- [x] 캔버스 영역과 패널 사이에 드래그 가능한 구분선 추가
  ```html
  <div class="panel-resizer" id="panelResizer"></div>
  <div class="panel" id="panel">...</div>
  ```
- [x] CSS: 구분선 스타일 (4px, hover 시 강조색)
  ```css
  .panel-resizer {
    width: 4px;
    flex-shrink: 0;
    cursor: col-resize;
    background: var(--border-outer);
  }
  .panel-resizer:hover {
    background: var(--accent);
  }
  ```
- [x] JS: 마우스 드래그로 폭 조절, 260px~480px로 클램프, localStorage에 기억
  ```js
  var PANEL_WIDTH_KEY = 'spritePanelWidth';
  var MIN_PANEL_WIDTH = 260;
  var MAX_PANEL_WIDTH = 480;
  var resizingPanel = false;

  function setPanelWidth(px) {
    if (px < MIN_PANEL_WIDTH) px = MIN_PANEL_WIDTH;
    if (px > MAX_PANEL_WIDTH) px = MAX_PANEL_WIDTH;
    panelEl.style.width = px + 'px';
    localStorage.setItem(PANEL_WIDTH_KEY, px);
    resizeGridCanvas(); // 패널 폭이 바뀌면 캔버스 영역 크기도 바뀌므로 격자 배경 다시 그림
  }

  panelResizer.addEventListener('mousedown', function(e) {
    resizingPanel = true;
    e.preventDefault();
  });
  window.addEventListener('mousemove', function(e) {
    if (!resizingPanel) return;
    setPanelWidth(window.innerWidth - e.clientX);
  });
  window.addEventListener('mouseup', function() {
    resizingPanel = false;
  });
  ```
- [x] 페이지 로드 시 저장된 폭 복원 (없으면 기본값 350px 유지)
- [x] Playwright로 드래그→폭 변경→새로고침 후 유지→최대치(480px) 클램프까지 검증 완료

### Step 11. 프리셋 관리 — 삭제 / 순서 변경
지금까지는 프리셋을 추가만 할 수 있고 지우거나 순서를 바꿀 수 없어서, Sheet/Sequence 두 그룹으로
나뉘기 시작하면 더 빨리 정리가 안 되는 상태가 된다. 같은 모드 그룹 안에서만 순서를 옮길 수 있게 하고,
삭제는 실수 방지를 위해 확인창을 거친다.

- [ ] `buildPresetItem()`의 `actions`에 ▲(위로) / ▼(아래로) / ×(삭제) 버튼 추가 (clickable한 항목에만)
  ```js
  if (clickable) {
    li.addEventListener('click', function() { applyPreset(preset); });

    var upBtn = document.createElement('span');
    upBtn.className = 'preset-move-btn' + (posInGroup === 0 ? ' preset-move-disabled' : '');
    upBtn.textContent = '▲';
    upBtn.addEventListener('click', function(e) {
      e.stopPropagation(); // li 자체의 click(load)으로 전파되지 않게
      if (posInGroup === 0) return;
      movePreset(absoluteIndex, -1);
    });
    actions.appendChild(upBtn);

    var downBtn = document.createElement('span');
    downBtn.className = 'preset-move-btn' + (posInGroup === groupLength - 1 ? ' preset-move-disabled' : '');
    downBtn.textContent = '▼';
    downBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      if (posInGroup === groupLength - 1) return;
      movePreset(absoluteIndex, 1);
    });
    actions.appendChild(downBtn);

    var delBtn = document.createElement('span');
    delBtn.className = 'preset-delete-btn';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      if (!confirm('"' + preset.name + '" 프리셋을 삭제하시겠습니까?')) return;
      deletePreset(absoluteIndex);
    });
    actions.appendChild(delBtn);

    var loadTag = document.createElement('span');
    loadTag.className = 'preset-load-tag';
    loadTag.textContent = 'load';
    actions.appendChild(loadTag);
  }
  ```
- [ ] 같은 모드 그룹 내에서만 위/아래로 swap (다른 모드 프리셋과는 순서가 섞이지 않음)
  ```js
  function movePreset(index, direction) {
    var presets = loadPresetArray();
    if (index < 0 || index >= presets.length) return;
    var groupMode = presets[index].mode || 'sheet';

    var groupIndexes = [];
    for (var i = 0; i < presets.length; i++) {
      if ((presets[i].mode || 'sheet') === groupMode) groupIndexes.push(i);
    }
    var posInGroup = groupIndexes.indexOf(index);
    var targetPos = posInGroup + direction;
    if (targetPos < 0 || targetPos >= groupIndexes.length) return; // 맨 위/맨 아래에서는 더 이동 불가

    var indexA = groupIndexes[posInGroup];
    var indexB = groupIndexes[targetPos];
    var temp = presets[indexA];
    presets[indexA] = presets[indexB];
    presets[indexB] = temp;

    localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
    renderPresetList();
  }
  ```
- [ ] 삭제는 확인창(`confirm`) 통과 후 배열에서 제거
  ```js
  function deletePreset(index) {
    var presets = loadPresetArray();
    if (index < 0 || index >= presets.length) return;
    presets.splice(index, 1);
    localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
    renderPresetList();
  }
  ```
- [ ] CSS: 버튼 스타일 + 맨 위/아래 비활성 표시 (style.css)
  ```css
  .preset-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .preset-move-btn,
  .preset-delete-btn {
    font-size: 10px;
    color: #2d4878;
    cursor: pointer;
  }
  .preset-move-btn:hover,
  .preset-delete-btn:hover {
    color: var(--accent-light);
  }
  .preset-move-disabled {
    opacity: 0.3;
    pointer-events: none;
  }
  .preset-delete-btn {
    font-size: 13px;
    line-height: 1;
  }
  ```

### Step 12. 어니언스킨 (이전 프레임 반투명 오버레이) — 토글 가능
캔버스에 현재 프레임만 보이면 움직임의 흐름이 잘 안 보여서, 이전 프레임을 옅게 겹쳐 그려
모션의 잔상을 보여주는 기능을 추가한다. 기본은 꺼진 상태이고 버튼으로 켜고 끈다.

- [ ] Display 섹션에 토글 버튼 추가
  ```html
  <div class="ctrl-row">
    <label class="ctrl-label">Onion Skin</label>
    <button class="btn" id="onionSkinBtn">Off</button>
  </div>
  ```
- [ ] Prev 버튼과 동일한 순환 규칙으로 "이전 프레임 인덱스"를 구하는 헬퍼 추가
  ```js
  function getPrevFrameIndex() {
    var sf = getStartFrame();
    var fc = getFrameCount();
    if (currentFrame > sf) return currentFrame - 1;
    return sf + fc - 1;
  }
  ```
- [ ] `draw()`에서 체커보드 다음, 현재 프레임을 그리기 *전에* `globalAlpha`를 낮춰서 이전
      프레임을 한 번 더 그림 (Sheet/Sequence 모드 둘 다 동일한 패턴)
  ```js
  if (onionSkinOn) {
    ctx.globalAlpha = 0.35;
    ctx.drawImage(frames[getPrevFrameIndex()], 0, 0, w, h); // Sequence 모드 예시
    ctx.globalAlpha = 1;
  }
  ```
- [ ] 버튼 클릭 시 on/off 토글 + 텍스트("On"/"Off") + `.btn-primary` 클래스로 활성 표시
  ```js
  onionSkinBtn.addEventListener('click', function() {
    onionSkinOn = !onionSkinOn;
    onionSkinBtn.textContent = onionSkinOn ? 'On' : 'Off';
    onionSkinBtn.classList.toggle('btn-primary', onionSkinOn);
    draw();
  });
  ```
- [ ] 새로고침 시 기본값은 항상 Off (localStorage에 저장하지 않음 — 프리셋/패널폭과 달리
      "지금 보면서 켜고 끄는" 일시적 보기 옵션이라 영속화할 필요 없다고 판단)

### Step 13. 키보드 단축키 (Space / ←→ 고정 동작)
다른 스프라이트 뷰어 툴을 써보면서, Space·화살표 키가 포커스 상태와 무관하게 항상 같은
동작(재생/정지, 이전/다음 프레임)으로 고정되어 있는 게 편하다는 걸 발견함. 기존엔 키보드
리스너가 전혀 없어서, `<button>`에 포커스가 남아있으면 Space를 눌렀을 때 브라우저 기본 동작으로
그 버튼이 다시 클릭되는 부작용이 있었음(예: Onion Skin 버튼 클릭 직후 Space → 의도와 다르게
Onion Skin이 다시 토글됨). 이를 명시적인 전역 키보드 핸들러로 교체한다.

- [ ] Prev/Next 버튼의 클릭 핸들러를 이름 있는 함수로 분리 (버튼과 키보드 둘 다 재사용)
  ```js
  function goToPrevFrame() {
    var sf = getStartFrame();
    var fc = getFrameCount();
    if (currentFrame > sf) currentFrame--;
    else currentFrame = sf + fc - 1;
    draw();
  }
  function goToNextFrame() {
    var sf = getStartFrame();
    var fc = getFrameCount();
    if (currentFrame < sf + fc - 1) currentFrame++;
    else currentFrame = sf;
    draw();
  }
  prevBtn.addEventListener('click', goToPrevFrame);
  nextBtn.addEventListener('click', goToNextFrame);
  ```
- [ ] 전역 `keydown` 리스너 추가 — Space=재생/정지, ←/→=이전/다음 프레임, 어떤 버튼에
      포커스가 있어도 무조건 이 동작으로 고정. 단, 숫자 입력칸(`<input>`)에 포커스가 있을 때는
      가로채지 않고 기본 동작(커서 이동, 값 증감)을 그대로 둠
  ```js
  document.addEventListener('keydown', function(e) {
    var tag = document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Space') {
      e.preventDefault(); // 포커스된 버튼이 다시 클릭되는 것도 같이 막아줌
      togglePlay();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      goToPrevFrame();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      goToNextFrame();
    }
  });
  ```

### Step 14. 레이아웃 재설계 (캔버스 위/아래 분할 + Frame List + 패널 좌/우 분할)
다른 스프라이트 뷰어 툴을 보고 두 가지를 느낌:
1. 캔버스 영역이 쓸데없이 넓어서 패널(수치 조절/프리셋 관리)이 비좁게 느껴짐
2. 그 툴은 잘린 프레임 전체를 썸네일 그리드로 한 번에 보여줘서, 슬라이스가 제대로 됐는지
   한눈에 검증할 수 있음 — 우리는 한 번에 1개 프레임만 보여줘서 이게 안 됨

이를 반영해 전체 레이아웃을 다음과 같이 바꾼다:
```
┌──────────────────────────────┬───────────────────────────┐
│  CANVAS-AREA (50%, 고정)       │  PANEL (50%, 고정)          │
│  ┌──────────────────────────┐ │ ┌───────────┬───────────┐ │
│  │ 위: 기존 단일 프레임 미리보기  │ │ │ 조절(수치)  │ 토글/관리   │ │
│  ├──────────────────────────┤ │ │           │           │ │
│  │(드래그 가능, 기본 50:50)      │ │ │(드래그 불필요, 고정 50:50)│ │
│  ├──────────────────────────┤ │ │           │           │ │
│  │ 아래: Frame List(썸네일그리드)│ │ │           │           │ │
│  └──────────────────────────┘ │ └───────────┴───────────┘ │
└──────────────────────────────┴───────────────────────────┘
```
- 캔버스:패널(좌우) 비율은 50:50 고정 — 기존 `.panel-resizer` 드래그 기능은 제거
- 캔버스 영역 내부(위/아래)는 새 드래그 핸들로 조절 가능, 기본 50:50, localStorage로 기억
  (기존 패널 리사이저와 똑같은 패턴을 그대로 재사용 — 가로 드래그 → 세로 드래그로 축만 바뀜)
- 패널 내부(좌/우)는 고정 50:50, 드래그 불필요

**HTML 구조 변경**
- [ ] `.canvas-area`를 `display:flex; flex-direction:column`으로 바꾸고, 내부를
      `#previewPane`(기존 gridCanvas/canvas-wrap/frame-counter를 그대로 옮김) +
      `#previewResizer`(새 드래그 핸들) + `#frameListPane`(새 Frame List 섹션) 3단 구조로 재구성
  ```html
  <div class="canvas-area" id="canvasArea">
    <div class="preview-pane" id="previewPane">
      <canvas id="gridCanvas" class="grid-canvas"></canvas>
      <div class="canvas-wrap" id="canvasWrap">
        <canvas id="spriteCanvas" width="192" height="192"></canvas>
      </div>
      <div class="frame-counter" id="frameCounter">frame 0 / 0</div>
    </div>
    <div class="preview-resizer" id="previewResizer"></div>
    <div class="frame-list-pane" id="frameListPane">
      <h3 class="section-label">Frame List</h3>
      <div class="frame-list-grid" id="frameListGrid"></div>
    </div>
  </div>
  ```
  - 드래그앤드롭 업로드 리스너는 바깥쪽 `#canvasArea`에 그대로 유지 (위/아래 어디에 드롭해도 동작)
- [ ] 기존 `.panel-resizer`(좌우 캔버스:패널 구분선) 엘리먼트는 HTML에서 제거
- [ ] `.panel` 내부를 `#panelAdjustCol`(조절) / `#panelActionsCol`(토글·관리) 두 컬럼으로 재구성
  - 조절 컬럼: Source(업로드+Sheet Info) / Frame Size(Width·Height) / Animation(FPS·Row·Start Frame·Frame Count 슬라이더만) / Display(Scale)
  - 토글·관리 컬럼: Playback(Frame Index 읽기전용 표시 + Play·Pause·Prev·Next 버튼 + Onion Skin 토글) / Export / Presets
  - 기존엔 Animation 섹션에 슬라이더와 버튼이 같이 있었고 Onion Skin은 Display 섹션에 있었는데,
    "수치 슬라이더류"와 "버튼/토글류"라는 기준으로 재배치하면서 분리됨

**CSS 변경**
- [ ] 캔버스:패널 50:50 고정
  ```css
  .canvas-area { flex: 1; display: flex; flex-direction: column; }
  .panel { flex: 1; display: flex; }
  ```
  (기존 `.panel { width: 350px; flex-shrink: 0; }`와 `.panel-resizer` 관련 스타일은 삭제)
- [ ] `.preview-pane`은 기존 `.canvas-area`가 갖고 있던 `position: relative` 등 스타일을 그대로 이어받음
  (내부 absolute 레이어들의 기준점이 바뀌므로)
- [ ] `.preview-resizer` — 기존 `.panel-resizer`와 같은 톤, 가로selector 대신 세로 막대
  ```css
  .preview-resizer {
    height: 4px;
    flex-shrink: 0;
    cursor: row-resize;
    background: var(--border-outer);
  }
  .preview-resizer:hover { background: var(--accent); }
  ```
- [ ] `.frame-list-pane { flex: 1; overflow-y: auto; padding: 10px 14px; min-height: 0; }`,
      `.preview-pane { flex: 1; min-height: 0; }` (기본 50:50은 flex:1 동률로 자연히 만들어짐,
      드래그하면 JS에서 `previewPane.style.flex`를 px 고정값으로 바꿔서 override)
- [ ] `.panel-col { flex: 1; overflow-y: auto; min-width: 0; }`,
      `.panel-col-adjust { border-right: 0.5px solid var(--border-outer); }`
- [ ] `.frame-list-grid { display: flex; flex-wrap: wrap; gap: 6px; }`,
      `.frame-thumb { border-radius: 4px; cursor: pointer; border: 1px solid transparent; }`,
      `.frame-thumb-active { border-color: var(--accent-light); }`

**JS 변경 — 기존 패널 리사이저 제거**
- [ ] `panelResizer`/`panelEl` 관련 변수, `setPanelWidth()`, `PANEL_WIDTH_KEY`/`MIN_PANEL_WIDTH`/
      `MAX_PANEL_WIDTH`/`resizingPanel`, 관련 mousedown/mousemove/mouseup 리스너, 초기화 시
      저장된 폭 복원 코드를 전부 삭제 (50:50 고정이라 더 이상 필요 없음)

**JS 변경 — 새 preview 리사이저**
- [ ] 기존 패널 리사이저와 동일한 패턴, 가로 대신 세로(`clientY` 기준)로 적용
  ```js
  var PREVIEW_HEIGHT_KEY = 'spritePreviewHeight';
  var resizingPreview = false;

  function setPreviewHeight(px) {
    var totalH = canvasArea.clientHeight;
    var minH = 150;
    var maxH = totalH - 150; // Frame List도 최소 공간 보장
    if (px < minH) px = minH;
    if (px > maxH) px = maxH;
    previewPane.style.flex = '0 0 ' + px + 'px';
    localStorage.setItem(PREVIEW_HEIGHT_KEY, px);
    resizeGridCanvas();
  }

  previewResizer.addEventListener('mousedown', function(e) {
    resizingPreview = true;
    e.preventDefault();
  });
  window.addEventListener('mousemove', function(e) {
    if (!resizingPreview) return;
    var rect = canvasArea.getBoundingClientRect();
    setPreviewHeight(e.clientY - rect.top);
  });
  window.addEventListener('mouseup', function() {
    resizingPreview = false;
  });
  ```
- [ ] `resizeGridCanvas()`가 `canvasArea.clientWidth/clientHeight` 대신
      `previewPane.clientWidth/clientHeight`를 쓰도록 수정 (격자 배경이 위쪽 프리뷰 영역에만
      깔리도록)
- [ ] 초기화 시 저장된 높이가 있으면 `setPreviewHeight()`로 복원. 없을 때는 CSS `flex:1` 기본값에만
      맡기지 않고 `setPreviewHeight((canvasArea.clientHeight - 4) / 2)`로 명시적으로 50:50을 맞춘다
      (`flex:1` 두 개만으로는 Frame List 쪽 padding/제목 텍스트 때문에 실제 렌더링이 정확히
      반반으로 안 나뉘는 경우가 있어서, 리사이저 4px를 뺀 나머지를 직접 절반씩 계산해 고정)

**JS 변경 — Frame List (썸네일 그리드)**
- [ ] 현재 재생 구간(Start Frame ~ Start Frame+Frame Count-1)에 해당하는 프레임만 썸네일로 그림
      (시트 전체가 아니라 "지금 실제로 재생에 쓰는 프레임들"만 — 시트가 커도 가볍게 유지)
  ```js
  function renderFrameList() {
    frameListGrid.innerHTML = '';
    var sf = getStartFrame();
    var fc = getFrameCount();
    for (var i = 0; i < fc; i++) {
      var idx = sf + i;
      var thumb = document.createElement('canvas');
      thumb.className = 'frame-thumb';
      thumb.dataset.frameIndex = idx;
      drawThumbnail(thumb, idx);
      thumb.addEventListener('click', function() {
        currentFrame = parseInt(this.dataset.frameIndex, 10);
        draw();
      });
      frameListGrid.appendChild(thumb);
    }
    updateFrameListHighlight();
  }

  function drawThumbnail(canvasEl, idx) {
    var thumbSize = 56;
    var fw, fh;
    if (mode === 'sequence' && frames.length > 0) {
      fw = frames[idx].width;
      fh = frames[idx].height;
    } else if (image) {
      fw = getFrameWidth();
      fh = getFrameHeight();
    } else {
      return;
    }
    var ratio = fw / fh;
    var tw = ratio >= 1 ? thumbSize : thumbSize * ratio;
    var th = ratio >= 1 ? thumbSize / ratio : thumbSize;
    canvasEl.width = tw;
    canvasEl.height = th;
    var tctx = canvasEl.getContext('2d');
    drawCheckerboard(tctx, 0, 0, tw, th);
    if (mode === 'sequence' && frames.length > 0) {
      tctx.drawImage(frames[idx], 0, 0, tw, th);
    } else {
      tctx.drawImage(image, idx * fw, getRowIndex() * fh, fw, fh, 0, 0, tw, th);
    }
  }

  function updateFrameListHighlight() {
    var thumbs = frameListGrid.querySelectorAll('.frame-thumb');
    for (var i = 0; i < thumbs.length; i++) {
      var idx = parseInt(thumbs[i].dataset.frameIndex, 10);
      thumbs[i].classList.toggle('frame-thumb-active', idx === currentFrame);
    }
  }
  ```
  - `renderFrameList()`(썸네일 전체 다시 그리기, 무거움)는 이미지/시퀀스 로드 시, frameWidth·
    frameHeight·rowIndex·startFrame·frameCount 변경 시, 프리셋 적용 시에만 호출
  - `updateFrameListHighlight()`(테두리만 갱신, 가벼움)는 `draw()` 안에서 매번 호출 — 재생 중
    매 프레임마다 썸네일을 다시 그리는 비용을 피하기 위해 두 함수를 분리함

### Step 15. 레이아웃 재설계 직후 발견한 다듬기 3건
실제로 써보면서 드러난 디테일 — 모두 시각적 안정성/명확성/공간 활용 문제라 별도 Step으로 기록.

- [ ] **Play/Pause·Onion Skin 버튼 텍스트가 바뀔 때 아래 요소가 같이 흔들리는 문제**
  버튼 텍스트 길이가 바뀌어도(`▶ Play` ↔ `⏸ Pause`, `Off` ↔ `On`) 행 높이가 절대 변하지 않도록
  `.btn`에 `white-space: nowrap`을 주고, `.playback-controls`와 그 안의 `.btn`에 고정 `height`를 줌
  ```css
  .btn { white-space: nowrap; box-sizing: border-box; }
  .playback-controls { height: 26px; }
  .playback-controls .btn { flex: 1; height: 100%; padding: 0 8px; }
  ```
- [ ] **Frame List 강조 테두리가 잘 안 보이는 문제**
  테두리를 1px→2px로 키우고, 같은 색의 `box-shadow`로 옅은 글로우를 추가해 어두운 배경에서도
  눈에 띄게 함 (썸네일 자체 크기는 안 키움)
  ```css
  .frame-thumb { border: 2px solid transparent; }
  .frame-thumb-active { border-color: var(--accent-light); box-shadow: 0 0 6px var(--accent-light); }
  ```
- [ ] **Frame List가 프레임 개수와 무관하게 항상 작게 고정되어 공간이 비는 문제**
  (다른 스프라이트 뷰어 툴에서 행을 늘리면 Frame List 자체가 같이 커지는 걸 보고 참고)
  썸네일 크기를 고정 56px로 박아두지 않고, 매번 "프레임 개수 + Frame List 영역의 실제 가로/세로
  크기"를 보고 가장 크게 채울 수 있는 칸 크기를 계산
  ```js
  function computeThumbSize(count) {
    if (count <= 0) return 56;
    var gap = 6;
    var containerW = frameListGrid.clientWidth || 200;
    var titleEl = frameListPane.querySelector('.section-label');
    var titleH = titleEl ? titleEl.offsetHeight + 10 : 24;
    var containerH = frameListPane.clientHeight - titleH;

    var best = 32;
    for (var cols = 1; cols <= count; cols++) {
      var rows = Math.ceil(count / cols);
      var sizeByWidth = (containerW - gap * (cols - 1)) / cols;
      var sizeByHeight = (containerH - gap * (rows - 1)) / rows;
      var size = Math.min(sizeByWidth, sizeByHeight);
      if (size > best) best = size;
    }
    return Math.max(24, Math.min(best, 220));
  }
  ```
  - 열 개수(1~count)를 전부 시도해서 가로/세로 둘 다 영역에 맞는 한도 내에서 가장 큰 칸 크기를
    찾는 방식 — 프레임이 적으면 칸이 커지고, 많으면 자동으로 작아져서 항상 공간을 가득 채움
  - `renderFrameList()` 호출 시점마다 다시 계산 + `setPreviewHeight()`(프리뷰:Frame List
    리사이즈)와 `window resize`에도 다시 계산하도록 호출 추가
- [ ] **Frame Width/Height 슬라이더 최대값 조정 (512 → 256)**
  ver1 컨트롤 표(6. 컨트롤 상세)는 8~512로 정의했었는데, 실사용해보니 512는 근거 없이 여유
  있게 잡은 숫자였고, 실제 예시 에셋(skill.png 48px, 코끼리 파일들)도 전부 100px 이하라
  근거가 약했다. 256(2의 거듭제곱이라 의미 있는 상한)으로 줄여서 슬라이더 트랙 길이는
  그대로인데 1px 단위 조절이 더 정밀해지는 효과를 얻음. ver1 표는 그대로 두고 이 문서에만
  변경 사항을 기록한다 (range/기본값 표: frameWidth/frameHeight `8 ~ 512` → `8 ~ 256`).

### Step 16. Export History — export 결과를 패널 안에 모아보기
이 툴의 본질은 "Unity에 쓸 값을 찾아서 Export하는 것"인데, 여러 동작(Idle/Walk/Attack 등)을
차례로 export하면 매번 클립보드 내용이 덮어써져서 사라지고, 결국 외부 메모장을 따로 켜서
손으로 모아둬야 하는 문제가 있었다. Export 섹션 안에 결과를 쌓아서 보여주는 목록을 추가해
외부 메모장 없이도 여러 export 결과를 한 화면에서 관리할 수 있게 한다.

- [ ] Export 버튼 클릭 시 클립보드 복사는 그대로 유지하면서, 별도 배열에도 기록을 쌓음
  ```js
  var exportHistory = [];

  function getExportLabel() {
    if (mode === 'sequence') return getFrameCount() + ' frames (seq)';
    return 'row ' + getRowIndex() + ', ' + getStartFrame() + '-' + (getStartFrame() + getFrameCount() - 1);
  }

  function addExportHistory(type, content) {
    exportHistory.push({ type: type, label: getExportLabel(), content: content });
    renderExportHistory();
  }
  ```
  `exportJsonBtn`/`copyCodeBtn` 클릭 핸들러 마지막에 각각 `addExportHistory('JSON', json)` /
  `addExportHistory('Code', code)` 추가
- [ ] 기록 목록 렌더링 — 각 항목에 라벨 + 개별 복사(⧉) + 삭제(×) 버튼 (Presets 리스트와 같은
      패턴 재사용)
  ```js
  function renderExportHistory() {
    exportHistoryList.innerHTML = '';
    for (var i = 0; i < exportHistory.length; i++) {
      exportHistoryList.appendChild(buildExportHistoryItem(i));
    }
    copyAllExportBtn.hidden = exportHistory.length === 0;
  }
  ```
  - 개별 복사 버튼은 클릭 시 아이콘을 `⧉` → `✓`로 0.8초간 바꿔서 피드백 (텍스트를 넣을 자리가
    없는 작은 아이콘 버튼이라 `showCopied()`와는 별도의 가벼운 피드백 방식을 씀)
- [ ] "Copy All" 버튼 — 기록이 1개 이상일 때만 보이고, 모든 기록을 라벨 주석과 함께 합쳐서
      한 번에 클립보드로 복사 (여러 동작을 한 번에 Unity 스크립트에 붙여넣을 때 사용)
  ```js
  copyAllExportBtn.addEventListener('click', function() {
    var combined = exportHistory.map(function(entry) {
      return '// ' + entry.label + '\n' + entry.content;
    }).join('\n\n');
    navigator.clipboard.writeText(combined).then(function() {
      showCopied(copyAllExportBtn, 'Copy All');
    });
  });
  ```
- [ ] Export History는 localStorage에 저장하지 않음 — 한 번의 작업 세션 동안 모아서 Unity에
      붙여넣고 나면 더 이상 필요 없는 일회성 데이터라, 프리셋과 달리 영속화하지 않기로 결정

### Step 17. Clips — 한 시트/시퀀스 안의 여러 동작을 탭으로 빠르게 전환
프리셋과 Export History만으로는 못 푸는 문제가 있었다: 한 시트(예: skill.png — 행마다 색이
다른 스킬 변형이 들어있음) 안에 여러 동작이 섞여 있을 때, 동작을 바꿔보려면 Row/Start
Frame/Frame Count/FPS 슬라이더 4개를 매번 다시 맞춰야 했다. Clips는 "지금 불러온 이
시트/시퀀스 안에서" 자주 보는 구간을 이름 붙여 저장해두고, 탭 클릭 한 번으로 전환하게
한다. (프리셋은 "다른 이미지에도 재사용할 설정값", 클립은 "이 이미지 안에서 행/구간이
뭘 의미하는지"라서 이미지가 저장되지 않는 한계와 같이 묶여 새 업로드 시 초기화됨 —
프리셋보다 코드가 더 간단함, localStorage 불필요)

- [ ] Playback 섹션 위에 Clips 섹션 추가
  ```html
  <section class="panel-section">
    <h3 class="section-label">Clips</h3>
    <div class="clip-tabs" id="clipTabs"></div>
    <button class="btn" id="addClipBtn">+ Add Clip</button>
  </section>
  ```
- [ ] 클립 데이터 — Sheet 모드만 `rowIndex` 포함 (프리셋의 모드별 필드 분기와 같은 패턴)
  ```js
  function getClipData() {
    var data = { startFrame: getStartFrame(), frameCount: getFrameCount(), fps: getFps() };
    if (mode === 'sheet') data.rowIndex = getRowIndex();
    return data;
  }
  ```
- [ ] 탭 클릭 시 적용 + 강조, × 클릭 시 삭제 (Presets 리스트와 같은 패턴 재사용)
  ```js
  function applyClip(clip) {
    if (mode === 'sheet' && clip.rowIndex !== undefined) {
      setPair(rowIndexRange, rowIndexNum, clip.rowIndex);
    }
    setPair(startFrameRange, startFrameNum, clip.startFrame);
    setPair(frameCountRange, frameCountNum, clip.frameCount);
    setPair(fpsRange, fpsNum, clip.fps);
    currentFrame = getStartFrame();
    draw();
    renderFrameList();
  }
  ```
  - 탭 자체 클릭 = 적용, 탭 안의 `×`는 `e.stopPropagation()`으로 막아서 클릭이 적용 핸들러로
    전파되지 않게 함 (Presets의 ▲▼×에서 쓴 것과 동일한 처리)
  - 삭제 시 `activeClipIndex`가 삭제된 인덱스보다 뒤에 있으면 한 칸씩 당겨주는 보정 필요
- [ ] 새 파일을 업로드하면(`loadFiles()`) `clips = []`로 초기화 — 이전 이미지의 행/구간을
      가리키던 클립이 새 이미지에는 의미가 없어지기 때문
- [ ] 클립은 localStorage에 저장하지 않음 (Export History와 같은 이유 — 이미지 자체가 저장
      안 되므로 어차피 새로고침하면 다시 의미가 없어짐)

### Step 18. 패널 밀도 조정 (폰트/간격 확대)
패널이 캔버스:패널 50:50 레이아웃(Step 14)으로 넓어지면서, 기존 248px 기준으로 잡았던
10~11px 글자/좁은 패딩이 넓은 공간에 듬성듬성 떠 있는 느낌이 들었다. 패널 전체에
일관되게 폰트 +2px, 패딩/간격을 비례해서 키웠다.

- [ ] `.panel-section` padding `12px 14px` → `18px 20px`
- [ ] `.section-label` `10px` → `12px`, margin-bottom `10px` → `14px`
- [ ] `.btn`, `.ctrl-label`, `.ctrl-val`, `.preset-name`, `.clip-tab`, `.export-history-label`
      등 패널 내 주요 텍스트를 `11px` → `13px`로 통일 (정보 텍스트류는 `10px` → `12px`)
- [ ] `.ctrl-row` gap `6px`→`8px`, margin-bottom `10px`→`14px`, `.ctrl-label` 너비
      `64px`→`74px`, `.ctrl-val` 너비 `56px`→`66px` + padding 확대
- [ ] 버튼류(`.btn`, `.preset-move-btn` 등) padding/높이를 전반적으로 키워 클릭 영역도 같이 확대
- [ ] 슬라이더 thumb `13px`→`15px`
- [ ] 완전히 "빈 공간의 절반"까지 채우는 정도는 아님 — 더 키우면 버튼/글자가 과해 보일 수 있어
      적당한 선에서 멈춤 (사용자 확인 후 이 선에서 마무리)

## 6. 코드 작성 가이드
ver1과 동일 — `function` 선언, `var` 사용, 핵심 로직마다 한글 주석 1줄, ES6 class/모듈/빌드도구 사용하지 않음.
(즉시실행함수로 클로저를 만드는 Step 3의 패턴은 "설계 패턴"이 아니라 `for`문 + 비동기 콜백을 같이 쓸 때 생기는 흔한 버그를 막는 최소한의 처리)

## 7. 모드별 컨트롤 활성 상태 요약
| 컨트롤 | Sheet 모드 | Sequence 모드 |
|---|---|---|
| Frame Width / Height | 활성 (그리드 크기 지정) | 숨김 (각 파일이 이미 1프레임) |
| Row | 활성 (재생할 행 선택) | 숨김 (행 개념 없음) |
| Start Frame / Frame Count | 활성 | 활성 (파일 순서 기준) |
| FPS / Scale / Play·Pause / Prev·Next | 활성 | 활성 (동일하게 동작) |
| Export JSON / Copy Code | frameWidth/Height/rowIndex 포함 | 해당 항목 제외, `mode` 표시 |
| Presets 목록 | Sheet 모드 프리셋만 클릭 가능 표시 | Sequence 모드 프리셋만 클릭 가능 표시 (반대 모드는 안내 문구 클릭 시 비활성 상태로 펼쳐짐) |
| 캔버스:패널(좌우) 비율 | 50:50 고정, 조절 불가 | 동일 |
| 프리뷰:Frame List(상하) 비율 | `.preview-resizer` 드래그로 자유 조절, 기본 50:50, localStorage로 기억 | 동일 |
| 패널 좌/우 컬럼 | 조절(수치) / 토글·관리, 고정 50:50 | 동일 |
| Frame List 썸네일 | 현재 재생 구간 프레임을 그리드 단위로 잘라서 표시 | 현재 재생 구간 파일들을 그대로 표시 |
| 프리셋 ▲▼× | 같은 모드(Sheet) 그룹 안에서만 순서 변경 / 삭제 가능 | 같은 모드(Sequence) 그룹 안에서만 순서 변경 / 삭제 가능 |
| Onion Skin 토글 | 이전 프레임(같은 row)을 옅게 겹쳐서 표시 | 이전 프레임(파일 순서상 이전 파일)을 옅게 겹쳐서 표시 |
| 키보드 단축키 | Space/←/→ 전역 고정 동작 (포커스 무관, 숫자 입력칸 제외) | 동일 |
| Frame List 썸네일 크기 | 프레임 개수 + 영역 크기에 맞춰 동적 계산 (공간을 최대한 채움) | 동일 |
| Export History | 라벨에 row/구간 표시, 개별 복사/삭제 + Copy All | 라벨에 "N frames (seq)" 표시, 동일하게 개별 복사/삭제 + Copy All |
| Clips | rowIndex 포함해서 저장, 탭 클릭으로 행+구간 한 번에 전환 | rowIndex 없이 구간(startFrame/frameCount/fps)만 저장 |

## 8. 최종 점검용 완료 조건 (ver2 추가분)
1. [ ] 이미지 1장 업로드 → 기존과 동일하게 Sheet 모드로 동작
2. [ ] 이미지 2장 이상 동시 업로드(클릭 업로드) → Sequence 모드로 전환, Frame Size/Row 섹션이 트랜지션과 함께 숨겨짐
3. [ ] 드래그앤드롭으로도 다중 파일 업로드 시 Sequence 모드 정상 진입
4. [ ] 파일명이 `0,1,2...10,11` 처럼 두 자리 숫자를 포함해도 순서가 올바르게 정렬됨
5. [ ] Sequence 모드에서 FPS/Play·Pause/Prev·Next/Scale 정상 동작
6. [ ] Sequence 모드 상태에서 단일 파일을 다시 업로드하면 Sheet 모드로 자연스럽게 복귀
7. [ ] Sequence 모드의 Export JSON/Copy Code에 frameWidth/Height/rowIndex가 빠지고 mode 정보가 포함됨
8. [ ] 프리셋 저장 시 현재 `mode`가 자동으로 태그되고, 모드에 맞는 필드만 저장됨
9. [ ] 프리셋 목록에 현재 모드와 일치하는 것만 기본 표시되고, "다른 모드 프리셋 N개 숨김" 클릭 시 비활성 스타일로 펼쳐지며 클릭은 되지 않음
10. [ ] (Step 14에서 대체됨 — 캔버스:패널 비율은 이제 50:50 고정, 드래그 불가)
11. [ ] 프리셋 ▲/▼ 클릭 시 같은 모드 그룹 안에서만 순서가 바뀌고, 그룹의 맨 위/아래에서는 버튼이 비활성 표시됨
12. [ ] 프리셋 × 클릭 시 확인창을 거쳐 삭제되고, 목록에서 즉시 사라짐
13. [ ] Onion Skin 버튼 클릭 시 이전 프레임이 반투명하게 겹쳐 보이고, 다시 클릭하면 사라짐 (Sheet/Sequence 모드 둘 다)
14. [ ] Space로 재생/정지, ←/→로 이전/다음 프레임 — 어떤 버튼에 포커스가 있어도 동일하게 동작
15. [ ] 숫자 입력칸에 포커스가 있을 때는 ←/→가 프레임 이동이 아니라 입력칸 커서 이동으로 그대로 동작
16. [ ] 캔버스:패널이 50:50으로 고정되어 있고, 별도 드래그 핸들이 없음
17. [ ] 프리뷰:Frame List 구분선을 드래그하면 상하 비율이 조절되고, 새로고침 후에도 유지됨
18. [ ] 패널이 조절(좌)/토글·관리(우) 두 컬럼으로 나뉘어 보임
19. [ ] Frame List에 현재 재생 구간의 프레임이 썸네일로 전부 보이고, 현재 프레임에 강조 테두리가 표시됨
20. [ ] Frame List 썸네일을 클릭하면 해당 프레임으로 즉시 이동함
21. [ ] Frame Size/Start Frame/Frame Count 등을 바꾸면 Frame List도 같이 갱신됨
22. [ ] Play/Pause·Onion Skin 버튼 텍스트가 바뀌어도 Playback 섹션 내 다른 요소들이 흔들리지 않음
23. [ ] Frame List 강조 테두리가 어두운 배경에서도 또렷하게 보임 (2px + 글로우)
24. [ ] 프레임 개수가 적을 때 Frame List 썸네일이 커지고, 많을 때 작아지며 영역을 가득 채움
25. [ ] 프리뷰:Frame List 비율을 드래그로 바꾸면 썸네일 크기도 새 영역에 맞춰 재계산됨
26. [ ] Export JSON/Copy Code를 누를 때마다 Export History에 라벨과 함께 기록이 쌓임
27. [ ] Export History 항목의 개별 복사(⧉)/삭제(×)와 Copy All(전체 합쳐 복사)이 정상 동작함
28. [ ] Clips에서 "+ Add Clip"으로 현재 row/구간/fps를 이름 붙여 저장하고, 탭 클릭 시 그 값들이 그대로 복원됨
29. [ ] 클립 탭의 × 클릭 시 삭제되고, 삭제된 탭이 활성 탭보다 앞에 있어도 활성 표시가 엉키지 않음
30. [ ] 새 파일을 업로드하면 이전 클립 탭이 전부 사라짐
31. [ ] Sequence 모드에서 추가한 클립은 rowIndex 없이 구간(startFrame/frameCount/fps)만으로 정상 적용됨
32. [ ] 여러 모션이 섞인 파일들(예: 코끼리 공격/사망/코 휘두르기)을 한꺼번에 업로드해도 모션별로 그룹핑되어 순서가 섞이지 않음
33. [ ] 패널 폰트/간격이 전체적으로 커져 있고, 캔버스:패널 50:50 레이아웃에서 덜 듬성듬성해 보임
