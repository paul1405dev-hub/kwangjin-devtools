// DOM 요소 가져오기
var canvasArea = document.getElementById('canvasArea');
var previewPane = document.getElementById('previewPane');
var previewResizer = document.getElementById('previewResizer');
var frameListPane = document.getElementById('frameListPane');
var frameListGrid = document.getElementById('frameListGrid');
var gridCanvas = document.getElementById('gridCanvas');
var canvasWrap = document.getElementById('canvasWrap');
var spriteCanvas = document.getElementById('spriteCanvas');
var ctx = spriteCanvas.getContext('2d');
var frameCounter = document.getElementById('frameCounter');
var currentFrameVal = document.getElementById('currentFrameVal');

var fileInput = document.getElementById('fileInput');
var uploadBtn = document.getElementById('uploadBtn');
var fileNameLabel = document.getElementById('fileNameLabel');

var infoSheet = document.getElementById('infoSheet');
var infoColumns = document.getElementById('infoColumns');
var infoRows = document.getElementById('infoRows');
var infoTotal = document.getElementById('infoTotal');

var frameSizeSection = document.getElementById('frameSizeSection');
var rowIndexRow = document.getElementById('rowIndexRow');

var frameWidthRange = document.getElementById('frameWidthRange');
var frameWidthNum = document.getElementById('frameWidthNum');
var frameHeightRange = document.getElementById('frameHeightRange');
var frameHeightNum = document.getElementById('frameHeightNum');
var fpsRange = document.getElementById('fpsRange');
var fpsNum = document.getElementById('fpsNum');
var rowIndexRange = document.getElementById('rowIndexRange');
var rowIndexNum = document.getElementById('rowIndexNum');
var startFrameRange = document.getElementById('startFrameRange');
var startFrameNum = document.getElementById('startFrameNum');
var frameCountRange = document.getElementById('frameCountRange');
var frameCountNum = document.getElementById('frameCountNum');
var scaleRange = document.getElementById('scaleRange');
var scaleNum = document.getElementById('scaleNum');
var onionSkinBtn = document.getElementById('onionSkinBtn');

var outlineToggleBtn = document.getElementById('outlineToggleBtn');
var outlineColorInput = document.getElementById('outlineColorInput');
var outlineWidthRange = document.getElementById('outlineWidthRange');
var outlineWidthNum = document.getElementById('outlineWidthNum');
var outlinePrecisionRange = document.getElementById('outlinePrecisionRange');
var outlinePrecisionNum = document.getElementById('outlinePrecisionNum');

var tintToggleBtn = document.getElementById('tintToggleBtn');
var tintColorInput = document.getElementById('tintColorInput');
var tintIntensityRange = document.getElementById('tintIntensityRange');
var tintIntensityNum = document.getElementById('tintIntensityNum');

var blurToggleBtn = document.getElementById('blurToggleBtn');
var blurRadiusRange = document.getElementById('blurRadiusRange');
var blurRadiusNum = document.getElementById('blurRadiusNum');

var exportImageBtn = document.getElementById('exportImageBtn');

var clipTabs = document.getElementById('clipTabs');
var addClipBtn = document.getElementById('addClipBtn');

var prevBtn = document.getElementById('prevBtn');
var playPauseBtn = document.getElementById('playPauseBtn');
var nextBtn = document.getElementById('nextBtn');

var exportJsonBtn = document.getElementById('exportJsonBtn');
var copyCodeBtn = document.getElementById('copyCodeBtn');
var exportHistoryList = document.getElementById('exportHistoryList');
var copyAllExportBtn = document.getElementById('copyAllExportBtn');

var savePresetBtn = document.getElementById('savePresetBtn');
var presetList = document.getElementById('presetList');

// 전역 상태
var image = null;          // 업로드된 스프라이트 시트 Image 객체 (Sheet 모드)
var frames = [];           // 개별 프레임 이미지 배열 (Sequence 모드)
var mode = 'sheet';        // 'sheet' | 'sequence' — 업로드한 파일 개수로 결정
var exportHistory = [];    // export 버튼을 누를 때마다 쌓이는 결과 기록 (메모장 대신 패널 안에서 모아 보기)
var clips = [];            // Idle/Walk/Attack처럼 저장해둔 구간 목록 (rowIndex/startFrame/frameCount/fps)
var activeClipIndex = -1;  // 현재 적용 중인 클립 (탭 강조용, -1이면 클립 미선택 상태)
var currentFrame = 0;      // 현재 그려지는 프레임 인덱스 (절대 인덱스)
var playing = false;
var playInterval = null;
var PRESET_KEY = 'spritePresets';
var hintExpanded = false;  // 다른 모드 프리셋 숨김 목록 펼침 여부
var onionSkinOn = false;   // 이전 프레임 반투명 오버레이 표시 여부

// Effects 상태 - Outline/Tint/Blur는 미리보기와 Export Image 둘 다에 동일하게 적용됨
var outlineOn = false;
var outlineColor = '#ff0000';
var tintOn = false;
var tintColor = '#ff8000';
var blurOn = false;

// 값 읽기 헬퍼
function getFrameWidth() { return parseInt(frameWidthRange.value, 10); }
function getFrameHeight() { return parseInt(frameHeightRange.value, 10); }
function getFps() { return parseInt(fpsRange.value, 10); }
function getRowIndex() { return parseInt(rowIndexRange.value, 10); }
function getStartFrame() { return parseInt(startFrameRange.value, 10); }
function getFrameCount() { return parseInt(frameCountRange.value, 10); }
function getScale() { return parseFloat(scaleRange.value); }
function getOutlineWidth() { return parseInt(outlineWidthRange.value, 10); }
function getOutlinePrecision() { return parseInt(outlinePrecisionRange.value, 10); }
function getTintIntensity() { return parseFloat(tintIntensityRange.value); }
function getBlurRadius() { return parseInt(blurRadiusRange.value, 10); }

// 어니언스킨용 - Prev 버튼과 동일한 순환 규칙으로 이전 프레임 인덱스 계산
function getPrevFrameIndex() {
  var sf = getStartFrame();
  var fc = getFrameCount();
  if (currentFrame > sf) return currentFrame - 1;
  return sf + fc - 1;
}

// 슬라이더 ↔ 숫자 input 동기화
function updateFill(rangeEl) {
  // 슬라이더 fill 그래픽을 위한 --val(%) CSS 변수 갱신
  var min = parseFloat(rangeEl.min);
  var max = parseFloat(rangeEl.max);
  var val = parseFloat(rangeEl.value);
  var pct = (max > min) ? ((val - min) / (max - min)) * 100 : 0;
  rangeEl.style.setProperty('--val', pct + '%');
}

function setPair(rangeEl, numEl, value) {
  rangeEl.value = value;
  numEl.value = value;
  updateFill(rangeEl);
}

function bindPair(rangeEl, numEl, onChange) {
  rangeEl.addEventListener('input', function () {
    numEl.value = rangeEl.value;
    updateFill(rangeEl);
    onChange();
  });
  numEl.addEventListener('input', function () {
    var v = parseFloat(numEl.value);
    if (isNaN(v)) return;
    var min = parseFloat(rangeEl.min);
    var max = parseFloat(rangeEl.max);
    if (v < min) v = min;
    if (v > max) v = max;
    rangeEl.value = v;
    updateFill(rangeEl);
    onChange();
  });
}

// 시트 분석 정보
function updateSheetInfo() {
  if (mode === 'sequence') {
    if (frames.length === 0) {
      infoSheet.textContent = '—';
      infoColumns.textContent = '—';
      infoRows.textContent = '—';
      infoTotal.textContent = '—';
      return;
    }

    // sequence 모드는 그리드 계산이 없으므로 파일 개수만 표시
    infoSheet.textContent = frames.length + '개 파일';
    infoColumns.textContent = '—';
    infoRows.textContent = '—';
    infoTotal.textContent = frames.length;

    frameCountRange.max = frames.length;
    frameCountNum.max = frameCountRange.max;
    frameCountNum.value = frameCountRange.value;

    startFrameRange.max = Math.max(frames.length - 1, 0);
    startFrameNum.max = startFrameRange.max;
    startFrameNum.value = startFrameRange.value;

    updateFill(frameCountRange);
    updateFill(startFrameRange);
    return;
  }

  if (!image) {
    infoSheet.textContent = '—';
    infoColumns.textContent = '—';
    infoRows.textContent = '—';
    infoTotal.textContent = '—';
    return;
  }

  var fw = getFrameWidth();
  var fh = getFrameHeight();
  var columns = Math.floor(image.width / fw);
  var rows = Math.floor(image.height / fh);
  var total = columns * rows;

  infoSheet.textContent = image.width + ' x ' + image.height + 'px';
  infoColumns.textContent = columns + ' frames/row';
  infoRows.textContent = rows;
  infoTotal.textContent = total;

  // frameWidth/frameHeight가 바뀌면 row/start/frameCount의 최대값도 다시 계산
  // max를 낮추면 브라우저가 range.value를 자동으로 클램프하므로,
  // 숫자 input은 조건 없이 항상 range.value를 그대로 따라가게 한다
  rowIndexRange.max = Math.max(rows - 1, 0);
  rowIndexNum.max = rowIndexRange.max;
  rowIndexNum.value = rowIndexRange.value;

  startFrameRange.max = Math.max(columns - 1, 0);
  startFrameNum.max = startFrameRange.max;
  startFrameNum.value = startFrameRange.value;

  frameCountRange.max = Math.max(columns, 1);
  frameCountNum.max = frameCountRange.max;
  frameCountNum.value = frameCountRange.value;

  updateFill(rowIndexRange);
  updateFill(startFrameRange);
  updateFill(frameCountRange);
}

// 캔버스 배경 격자 - 위쪽 프리뷰 영역(previewPane) 크기에 맞춤
function resizeGridCanvas() {
  gridCanvas.width = previewPane.clientWidth;
  gridCanvas.height = previewPane.clientHeight;
  drawGridBg();
}

function drawGridBg() {
  var gctx = gridCanvas.getContext('2d');
  gctx.clearRect(0, 0, gridCanvas.width, gridCanvas.height);
  gctx.save();
  gctx.globalAlpha = 0.25;
  gctx.strokeStyle = '#2a3045';
  gctx.lineWidth = 0.5;
  for (var x = 0; x <= gridCanvas.width; x += 20) {
    gctx.beginPath();
    gctx.moveTo(x, 0);
    gctx.lineTo(x, gridCanvas.height);
    gctx.stroke();
  }
  for (var y = 0; y <= gridCanvas.height; y += 20) {
    gctx.beginPath();
    gctx.moveTo(0, y);
    gctx.lineTo(gridCanvas.width, y);
    gctx.stroke();
  }
  gctx.restore();
}

// 체커보드
function drawCheckerboard(targetCtx, x, y, w, h) {
  var cell = 8;
  for (var j = 0; j * cell < h; j++) {
    for (var i = 0; i * cell < w; i++) {
      targetCtx.fillStyle = ((i + j) % 2 === 0) ? '#cccccc' : '#aaaaaa';
      targetCtx.fillRect(x + i * cell, y + j * cell, cell, cell);
    }
  }
}

// 현재 모드에 맞는 frameIndex 프레임을 임의의 좌표에 그리는 공통 헬퍼
// (미리보기 draw()뿐 아니라 외곽선 오프셋 그리기, Export Image의 프레임별 굽기에서도 재사용)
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

// Outline의 Precision(샘플링 방향 개수)만큼 원 둘레를 균등 분할해서 오프셋 좌표를 만듦
// (Precision이 클수록 더 많은 방향에서 겹쳐 그려서 외곽선이 둥글고 매끈해짐)
function getOutlineOffsets(width, precision) {
  var offsets = [];
  for (var i = 0; i < precision; i++) {
    var angle = (i / precision) * Math.PI * 2;
    offsets.push([Math.round(Math.cos(angle) * width), Math.round(Math.sin(angle) * width)]);
  }
  return offsets;
}

// 외곽선 효과 - frameIndex 프레임을 사방으로 오프셋해서 그린 뒤 source-in으로 단색을 덮어써서
// 윤곽선 실루엣을 만듦 (실제 스프라이트는 이 위에 따로 그려짐)
function drawSpriteOutlineForFrame(targetCtx, frameIndex, w, h) {
  var outlineCanvas = document.createElement('canvas');
  outlineCanvas.width = w;
  outlineCanvas.height = h;
  var octx = outlineCanvas.getContext('2d');

  var offsets = getOutlineOffsets(getOutlineWidth(), getOutlinePrecision());
  for (var i = 0; i < offsets.length; i++) {
    drawFrameAt(octx, frameIndex, offsets[i][0], offsets[i][1], w, h);
  }
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = outlineColor;
  octx.fillRect(0, 0, w, h);

  targetCtx.drawImage(outlineCanvas, 0, 0);
}

// Tint 효과 - source-atop으로 스프라이트의 불투명한 영역에만 색을 intensity만큼 덮어씀
function drawSpriteTint(targetCtx, destX, destY, w, h) {
  targetCtx.save();
  targetCtx.globalCompositeOperation = 'source-atop';
  targetCtx.globalAlpha = getTintIntensity();
  targetCtx.fillStyle = tintColor;
  targetCtx.fillRect(destX, destY, w, h);
  targetCtx.restore();
}

// 스프라이트 프레임 렌더링
function draw() {
  var w, h;

  if (mode === 'sequence' && frames.length > 0) {
    // Sequence 모드: 파일 하나가 이미 프레임 1개이므로 크롭 없이 통째로 그림
    w = frames[0].width * getScale();
    h = frames[0].height * getScale();
    spriteCanvas.width = w;
    spriteCanvas.height = h;
    ctx.clearRect(0, 0, w, h);
    drawCheckerboard(ctx, 0, 0, w, h);

    if (onionSkinOn) {
      // 이전 프레임을 옅게 겹쳐서 움직임의 흐름을 보여줌
      ctx.globalAlpha = 0.35;
      ctx.drawImage(frames[getPrevFrameIndex()], 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    // Outline/Blur/Tint는 체커보드가 없는 별도 캔버스(renderEffectedFrame)에서 합성한 뒤
    // 결과만 가져와 그림 - 그래야 Tint의 source-atop이 체커보드까지 칠하는 걸 막을 수 있음
    ctx.drawImage(renderEffectedFrame(currentFrame, w, h), 0, 0);

    frameCounter.textContent = 'frame ' + (currentFrame - getStartFrame() + 1) + ' / ' + getFrameCount();
    currentFrameVal.textContent = currentFrame;
    updateFrameListHighlight();
    return;
  }

  if (image) {
    w = getFrameWidth() * getScale();
    h = getFrameHeight() * getScale();
  } else {
    w = 192;
    h = 192;
  }

  spriteCanvas.width = w;
  spriteCanvas.height = h;
  ctx.clearRect(0, 0, w, h);

  if (image) {
    // 프레임 전체 영역에 체커보드를 먼저 깔아 투명 영역을 표시
    drawCheckerboard(ctx, 0, 0, w, h);

    if (onionSkinOn) {
      // 이전 프레임을 옅게 겹쳐서 움직임의 흐름을 보여줌
      var prevIdx = getPrevFrameIndex();
      var prevSrcX = prevIdx * getFrameWidth();
      var prevSrcY = getRowIndex() * getFrameHeight();
      ctx.globalAlpha = 0.35;
      ctx.drawImage(image, prevSrcX, prevSrcY, getFrameWidth(), getFrameHeight(), 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // Outline/Blur/Tint는 체커보드가 없는 별도 캔버스(renderEffectedFrame)에서 합성한 뒤
    // 결과만 가져와 그림 - 그래야 Tint의 source-atop이 체커보드까지 칠하는 걸 막을 수 있음
    ctx.drawImage(renderEffectedFrame(currentFrame, w, h), 0, 0);

    frameCounter.textContent = 'frame ' + (currentFrame - getStartFrame() + 1) + ' / ' + getFrameCount();
    currentFrameVal.textContent = currentFrame;
  } else {
    // 이미지 없음: 96x96 체커보드 프리뷰 + 안내 텍스트
    drawCheckerboard(ctx, (w - 96) / 2, (h - 96) / 2, 96, 96);
    ctx.fillStyle = '#5878b8';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('이미지를 업로드하세요', w / 2, h / 2 + 60);
    frameCounter.textContent = 'frame 0 / 0';
    currentFrameVal.textContent = '—';
  }
  updateFrameListHighlight();
}

// 프레임 1개에 현재 켜진 Effects(Outline/Blur/Tint)를 그대로 입혀서 그림 (체커보드 없이 투명 배경)
// Export Image에서 시트를 구성하는 각 칸을 만들 때 사용 - 미리보기 draw()와 같은 순서를 그대로 재사용
function renderEffectedFrame(frameIndex, w, h) {
  var canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  var fctx = canvas.getContext('2d');

  if (outlineOn) drawSpriteOutlineForFrame(fctx, frameIndex, w, h);
  fctx.filter = blurOn ? 'blur(' + getBlurRadius() + 'px)' : 'none';
  drawFrameAt(fctx, frameIndex, 0, 0, w, h);
  fctx.filter = 'none';
  if (tintOn) drawSpriteTint(fctx, 0, 0, w, h);

  return canvas;
}

// 현재 클립 구간(Start Frame ~ Frame Count)을 Effects까지 입혀서 시트 한 장(PNG)으로 합쳐 다운로드
// Sheet/Sequence 모드 둘 다 결과물은 항상 시트 한 장으로 통일 (소스를 모으는 방식만 모드별로 다름)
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

  // 한 행(row)으로만 길게 배치
  var sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = count * fw;
  sheetCanvas.height = fh;
  var sctx = sheetCanvas.getContext('2d');

  for (var i = 0; i < count; i++) {
    var frameCanvas = renderEffectedFrame(sf + i, fw, fh);
    sctx.drawImage(frameCanvas, i * fw, 0);
  }

  sheetCanvas.toBlob(function (blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'sprite_sheet_export.png';
    a.click();
    URL.revokeObjectURL(url);
  });
}

// Frame List - 현재 재생 구간 프레임을 썸네일 그리드로 한 번에 보여줌
function renderFrameList() {
  frameListGrid.innerHTML = '';
  if (mode === 'sequence' && frames.length === 0) return;
  if (mode === 'sheet' && !image) return;

  var sf = getStartFrame();
  var fc = getFrameCount();
  var thumbSize = computeThumbSize(fc);

  for (var i = 0; i < fc; i++) {
    var idx = sf + i;
    var thumb = document.createElement('canvas');
    thumb.className = 'frame-thumb';
    thumb.dataset.frameIndex = idx;
    drawThumbnail(thumb, idx, thumbSize);
    thumb.addEventListener('click', function () {
      currentFrame = parseInt(this.dataset.frameIndex, 10);
      draw();
    });
    frameListGrid.appendChild(thumb);
  }
  updateFrameListHighlight();
}

// Frame List 영역에 빈 공간이 남지 않도록, 프레임 개수에 맞춰 썸네일 한 칸의 크기를 계산
// (열 개수를 1~count까지 다 시도해서, 가로/세로 둘 다 영역에 맞으면서 가장 커지는 경우를 선택)
function computeThumbSize(count) {
  if (count <= 0) return 56;
  var gap = 6;
  var containerW = frameListGrid.clientWidth || 200;
  var titleEl = frameListPane.querySelector('.section-label');
  var titleH = titleEl ? titleEl.offsetHeight + 10 : 24; // 제목 줄 높이 + margin-bottom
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

// 썸네일 1개를 실제 이미지에서 잘라서(또는 통째로) 그림 (크기는 computeThumbSize 결과를 따름)
function drawThumbnail(canvasEl, idx, thumbSize) {
  var fw, fh;

  if (mode === 'sequence') {
    if (!frames[idx]) return;
    fw = frames[idx].width;
    fh = frames[idx].height;
  } else {
    fw = getFrameWidth();
    fh = getFrameHeight();
  }

  var ratio = fw / fh;
  var tw = ratio >= 1 ? thumbSize : thumbSize * ratio;
  var th = ratio >= 1 ? thumbSize / ratio : thumbSize;
  canvasEl.width = tw;
  canvasEl.height = th;

  var tctx = canvasEl.getContext('2d');
  drawCheckerboard(tctx, 0, 0, tw, th);

  if (mode === 'sequence') {
    tctx.drawImage(frames[idx], 0, 0, tw, th);
  } else {
    tctx.drawImage(image, idx * fw, getRowIndex() * fh, fw, fh, 0, 0, tw, th);
  }
}

// 현재 프레임에 해당하는 썸네일에만 강조 테두리 표시 (재생 중 매번 호출되므로 가볍게 유지)
function updateFrameListHighlight() {
  var thumbs = frameListGrid.querySelectorAll('.frame-thumb');
  for (var i = 0; i < thumbs.length; i++) {
    var idx = parseInt(thumbs[i].dataset.frameIndex, 10);
    thumbs[i].classList.toggle('frame-thumb-active', idx === currentFrame);
  }
}

// 이미지 업로드 — Sheet 모드 (파일 1장, 그리드로 잘라서 사용)
function loadSheetFile(file) {
  var reader = new FileReader();
  reader.onload = function (e) {
    var img = new Image();
    img.onload = function () {
      image = img;
      fileNameLabel.textContent = file.name;

      updateSheetInfo();

      // 새 이미지를 불러오면 row/start/frameCount를 처음 상태로 초기화
      var columns = Math.floor(image.width / getFrameWidth());
      setPair(frameCountRange, frameCountNum, Math.max(columns, 1));
      setPair(startFrameRange, startFrameNum, 0);
      setPair(rowIndexRange, rowIndexNum, 0);
      currentFrame = 0;

      draw();
      renderFrameList();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// 파일명 자연 정렬 — "10.png"가 "2.png"보다 먼저 오는 문자열 정렬 버그 방지
function naturalCompare(nameA, nameB) {
  // 파일명을 숫자 조각/글자 조각으로 쪼개서, 글자 조각은 문자열로(모션 이름 그룹핑),
  // 숫자 조각은 숫자로(같은 모션 안에서 순서) 비교 — "공격 2, 사망 2, 코휘 2, 공격 3..."처럼
  // 모션이 다른데 숫자만 같아서 섞여버리는 걸 막기 위함
  var chunksA = nameA.match(/\d+|\D+/g) || [];
  var chunksB = nameB.match(/\d+|\D+/g) || [];
  var len = Math.min(chunksA.length, chunksB.length);

  for (var i = 0; i < len; i++) {
    var a = chunksA[i];
    var b = chunksB[i];
    var isNumA = /^\d+$/.test(a);
    var isNumB = /^\d+$/.test(b);

    if (isNumA && isNumB) {
      var diff = parseInt(a, 10) - parseInt(b, 10);
      if (diff !== 0) return diff;
    } else {
      var cmp = a.localeCompare(b);
      if (cmp !== 0) return cmp;
    }
  }
  return chunksA.length - chunksB.length;
}

// 이미지 업로드 — Sequence 모드 (파일 여러 장, 각 파일 = 프레임 1개)
function loadSequenceFiles(files) {
  files.sort(function (a, b) { return naturalCompare(a.name, b.name); });

  var loadedImages = new Array(files.length);
  var loadedCount = 0;

  for (var i = 0; i < files.length; i++) {
    (function (index, file) {
      var reader = new FileReader();
      reader.onload = function (e) {
        var img = new Image();
        img.onload = function () {
          loadedImages[index] = img;
          loadedCount++;
          if (loadedCount === files.length) {
            frames = loadedImages;
            fileNameLabel.textContent = files.length + '개 파일 (' + files[0].name + ' 외)';

            updateSheetInfo(); // frameCount/startFrame의 max를 먼저 갱신
            setPair(frameCountRange, frameCountNum, frames.length);
            setPair(startFrameRange, startFrameNum, 0);
            currentFrame = 0;

            draw();
            renderFrameList();
          }
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    })(i, files[i]);
    // 즉시실행함수로 클로저를 만들어, for문 안 비동기 콜백에서도 index가 섞이지 않게 고정
  }
}

// 업로드된 파일 개수로 모드를 판별하는 디스패처 (클릭 업로드/드래그앤드롭 공용)
function loadFiles(fileList) {
  var files = [];
  for (var i = 0; i < fileList.length; i++) {
    if (fileList[i].type.indexOf('image/') === 0) files.push(fileList[i]);
  }
  if (files.length === 0) return;

  if (playing) togglePlay(); // 새로 업로드하면 재생 중이던 interval은 정지

  if (files.length === 1) {
    mode = 'sheet';
    loadSheetFile(files[0]);
  } else {
    mode = 'sequence';
    loadSequenceFiles(files);
  }
  updateModeUI();
  renderPresetList(); // 모드가 바뀌면 보여줄 프리셋 목록도 다시 필터링

  // 클립은 "지금 불러온 이 이미지/시퀀스"의 행·구간을 가리키는 거라, 새 파일을 올리면 의미가 없어짐
  clips = [];
  activeClipIndex = -1;
  renderClipTabs();
}

// 모드에 따라 Frame Size / Row 컨트롤을 숨기거나 보여줌
function updateModeUI() {
  var isSequence = (mode === 'sequence');
  frameSizeSection.classList.toggle('collapsed', isSequence);
  rowIndexRow.classList.toggle('collapsed', isSequence);
}

// 클립 — Idle/Walk/Attack처럼 자주 전환하는 구간(rowIndex/startFrame/frameCount/fps)을
// 저장해두고 탭 클릭으로 바로 전환. 슬라이더를 매번 다시 맞추는 번거로움을 줄여줌
function getClipData() {
  var data = { startFrame: getStartFrame(), frameCount: getFrameCount(), fps: getFps() };
  if (mode === 'sheet') data.rowIndex = getRowIndex();
  return data;
}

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

function renderClipTabs() {
  clipTabs.innerHTML = '';
  for (var i = 0; i < clips.length; i++) {
    clipTabs.appendChild(buildClipTab(i));
  }
}

function buildClipTab(index) {
  var clip = clips[index];
  var tab = document.createElement('span');
  tab.className = 'clip-tab' + (index === activeClipIndex ? ' clip-tab-active' : '');

  var nameSpan = document.createElement('span');
  nameSpan.textContent = clip.name;
  tab.appendChild(nameSpan);

  var delBtn = document.createElement('span');
  delBtn.className = 'clip-tab-delete';
  delBtn.textContent = '×';
  delBtn.addEventListener('click', function (e) {
    e.stopPropagation(); // tab 자체의 클릭(적용)으로 전파되지 않게
    clips.splice(index, 1);
    if (activeClipIndex === index) activeClipIndex = -1;
    else if (activeClipIndex > index) activeClipIndex--;
    renderClipTabs();
  });
  tab.appendChild(delBtn);

  tab.addEventListener('click', function () {
    activeClipIndex = index;
    applyClip(clip);
    renderClipTabs();
  });

  return tab;
}

addClipBtn.addEventListener('click', function () {
  var name = prompt('클립 이름을 입력하세요 (예: Idle, Walk, Attack):');
  if (!name) return;

  var data = getClipData();
  data.name = name;
  clips.push(data);
  activeClipIndex = clips.length - 1;
  renderClipTabs();
});

uploadBtn.addEventListener('click', function () {
  fileInput.click();
});

fileInput.addEventListener('change', function (e) {
  loadFiles(e.target.files);
});

// 드래그앤드롭 업로드 (캔버스 영역 전체 - 위/아래 어디에 드롭해도 동작)
canvasArea.addEventListener('dragover', function (e) {
  e.preventDefault();
});
canvasArea.addEventListener('drop', function (e) {
  e.preventDefault();
  loadFiles(e.dataTransfer.files);
});

// 컨트롤 7종 바인딩
bindPair(frameWidthRange, frameWidthNum, function () {
  updateSheetInfo();
  currentFrame = getStartFrame();
  draw();
  renderFrameList();
});
bindPair(frameHeightRange, frameHeightNum, function () {
  updateSheetInfo();
  currentFrame = getStartFrame();
  draw();
  renderFrameList();
});
bindPair(fpsRange, fpsNum, function () {
  // fps가 바뀌면 재생 중인 interval을 다시 등록
  if (playing) {
    clearInterval(playInterval);
    playInterval = setInterval(tick, 1000 / getFps());
  }
});
bindPair(rowIndexRange, rowIndexNum, function () {
  draw();
  renderFrameList();
});
bindPair(startFrameRange, startFrameNum, function () {
  currentFrame = getStartFrame();
  draw();
  renderFrameList();
});
bindPair(frameCountRange, frameCountNum, function () {
  var sf = getStartFrame();
  var fc = getFrameCount();
  if (currentFrame < sf || currentFrame >= sf + fc) currentFrame = sf;
  draw();
  renderFrameList();
});
bindPair(scaleRange, scaleNum, function () {
  draw();
});

onionSkinBtn.addEventListener('click', function () {
  onionSkinOn = !onionSkinOn;
  onionSkinBtn.textContent = onionSkinOn ? 'On' : 'Off';
  onionSkinBtn.classList.toggle('btn-primary', onionSkinOn);
  draw();
});

// Effects - Outline / Tint / Blur 토글 + 색상/슬라이더 바인딩
outlineToggleBtn.addEventListener('click', function () {
  outlineOn = !outlineOn;
  outlineToggleBtn.textContent = outlineOn ? 'On' : 'Off';
  outlineToggleBtn.classList.toggle('btn-primary', outlineOn);
  draw();
});
outlineColorInput.addEventListener('input', function () {
  outlineColor = outlineColorInput.value;
  if (outlineOn) draw();
});
bindPair(outlineWidthRange, outlineWidthNum, function () {
  if (outlineOn) draw();
});
bindPair(outlinePrecisionRange, outlinePrecisionNum, function () {
  if (outlineOn) draw();
});

tintToggleBtn.addEventListener('click', function () {
  tintOn = !tintOn;
  tintToggleBtn.textContent = tintOn ? 'On' : 'Off';
  tintToggleBtn.classList.toggle('btn-primary', tintOn);
  draw();
});
tintColorInput.addEventListener('input', function () {
  tintColor = tintColorInput.value;
  if (tintOn) draw();
});
bindPair(tintIntensityRange, tintIntensityNum, function () {
  if (tintOn) draw();
});

blurToggleBtn.addEventListener('click', function () {
  blurOn = !blurOn;
  blurToggleBtn.textContent = blurOn ? 'On' : 'Off';
  blurToggleBtn.classList.toggle('btn-primary', blurOn);
  draw();
});
bindPair(blurRadiusRange, blurRadiusNum, function () {
  if (blurOn) draw();
});

exportImageBtn.addEventListener('click', exportImageSheet);

// 애니메이션 재생 루프
function tick() {
  var sf = getStartFrame();
  var fc = getFrameCount();
  currentFrame++;
  if (currentFrame >= sf + fc) currentFrame = sf;
  draw();
}

function togglePlay() {
  playing = !playing;
  if (playing) {
    playPauseBtn.textContent = '⏸ Pause';
    playInterval = setInterval(tick, 1000 / getFps());
  } else {
    playPauseBtn.textContent = '▶ Play';
    clearInterval(playInterval);
  }
}

playPauseBtn.addEventListener('click', togglePlay);

function goToPrevFrame() {
  var sf = getStartFrame();
  var fc = getFrameCount();
  if (currentFrame > sf) currentFrame--;
  else currentFrame = sf + fc - 1; // 처음에서 Prev → 마지막으로 순환
  draw();
}

function goToNextFrame() {
  var sf = getStartFrame();
  var fc = getFrameCount();
  if (currentFrame < sf + fc - 1) currentFrame++;
  else currentFrame = sf; // 마지막에서 Next → 처음으로 순환
  draw();
}

prevBtn.addEventListener('click', goToPrevFrame);
nextBtn.addEventListener('click', goToNextFrame);

// 키보드 단축키 - Space는 항상 재생/정지, 좌우 화살표는 항상 이전/다음 프레임
// (포커스가 어느 버튼에 가있든 무조건 이 동작으로 고정. 숫자 입력칸 포커스 중엔 기본 동작 유지)
document.addEventListener('keydown', function (e) {
  var tag = document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault();
    goToPrevFrame();
  } else if (e.code === 'ArrowRight') {
    e.preventDefault();
    goToNextFrame();
  }
});

// export 기능
function showCopied(btn, originalText) {
  btn.textContent = 'Copied!';
  setTimeout(function () {
    btn.textContent = originalText;
  }, 1000);
}

exportJsonBtn.addEventListener('click', function () {
  // sequence 모드는 frameWidth/Height/rowIndex가 의미 없으므로 제외하고 mode를 표시
  var obj = (mode === 'sequence')
    ? { mode: 'sequence', frameCount: getFrameCount(), fps: getFps(), startFrame: getStartFrame(), scale: getScale() }
    : { frameWidth: getFrameWidth(), frameHeight: getFrameHeight(), fps: getFps(), rowIndex: getRowIndex(), startFrame: getStartFrame(), frameCount: getFrameCount(), scale: getScale() };
  var json = JSON.stringify(obj, null, 2);
  navigator.clipboard.writeText(json).then(function () {
    showCopied(exportJsonBtn, 'Export JSON');
  });
  addExportHistory('JSON', json);
});

// "#rrggbb" 색상을 0~1 범위의 r/g/b 실수로 변환 (유니티 Color 값/셰이더 Properties 양쪽에서 재사용)
function hexToRgb01(hex) {
  return {
    r: parseInt(hex.substr(1, 2), 16) / 255,
    g: parseInt(hex.substr(3, 2), 16) / 255,
    b: parseInt(hex.substr(5, 2), 16) / 255
  };
}

// Outline을 유니티에서 런타임에 동적으로 켜고 끄거나 색을 바꿀 수 있게 해주는 셰이더 코드 생성
// (PNG 굽기는 고정된 결과만 남지만, 이 셰이더는 Material에 연결해두면 매 프레임 알아서 외곽선을 계산함)
function buildOutlineShaderCode() {
  var c = hexToRgb01(outlineColor);
  var colorTuple = c.r.toFixed(3) + ', ' + c.g.toFixed(3) + ', ' + c.b.toFixed(3) + ', 1';
  return 'Shader "Custom/SpriteOutline"\n' +
    '{\n' +
    '    Properties\n' +
    '    {\n' +
    '        _MainTex ("Sprite Texture", 2D) = "white" {}\n' +
    '        _OutlineColor ("Outline Color", Color) = (' + colorTuple + ')\n' +
    '        _OutlineWidth ("Outline Width", Range(0, 10)) = ' + getOutlineWidth() + '\n' +
    '    }\n' +
    '    SubShader\n' +
    '    {\n' +
    '        Tags { "Queue"="Transparent" "RenderType"="Transparent" }\n' +
    '        Cull Off\n' +
    '        Lighting Off\n' +
    '        ZWrite Off\n' +
    '        Blend SrcAlpha OneMinusSrcAlpha\n' +
    '\n' +
    '        Pass\n' +
    '        {\n' +
    '            CGPROGRAM\n' +
    '            #pragma vertex vert\n' +
    '            #pragma fragment frag\n' +
    '            #include "UnityCG.cginc"\n' +
    '\n' +
    '            sampler2D _MainTex;\n' +
    '            float4 _MainTex_TexelSize;\n' +
    '            fixed4 _OutlineColor;\n' +
    '            float _OutlineWidth;\n' +
    '\n' +
    '            struct appdata { float4 vertex : POSITION; float2 uv : TEXCOORD0; };\n' +
    '            struct v2f { float2 uv : TEXCOORD0; float4 vertex : SV_POSITION; };\n' +
    '\n' +
    '            v2f vert (appdata v)\n' +
    '            {\n' +
    '                v2f o;\n' +
    '                o.vertex = UnityObjectToClipPos(v.vertex);\n' +
    '                o.uv = v.uv;\n' +
    '                return o;\n' +
    '            }\n' +
    '\n' +
    '            fixed4 frag (v2f i) : SV_Target\n' +
    '            {\n' +
    '                fixed4 col = tex2D(_MainTex, i.uv);\n' +
    '                if (col.a > 0.1) return col;\n' +
    '\n' +
    '                float2 texel = _MainTex_TexelSize.xy * _OutlineWidth;\n' +
    '                float alpha = 0;\n' +
    '                alpha += tex2D(_MainTex, i.uv + float2(texel.x, 0)).a;\n' +
    '                alpha += tex2D(_MainTex, i.uv - float2(texel.x, 0)).a;\n' +
    '                alpha += tex2D(_MainTex, i.uv + float2(0, texel.y)).a;\n' +
    '                alpha += tex2D(_MainTex, i.uv - float2(0, texel.y)).a;\n' +
    '\n' +
    '                if (alpha > 0) return _OutlineColor;\n' +
    '                return fixed4(0, 0, 0, 0);\n' +
    '            }\n' +
    '            ENDCG\n' +
    '        }\n' +
    '    }\n' +
    '}\n';
}

copyCodeBtn.addEventListener('click', function () {
  var code;
  if (mode === 'sequence') {
    code = '// Auto-generated by Sprite Previewer\n' +
      '[SerializeField] private float fps = ' + getFps() + 'f;\n' +
      '[SerializeField] private int startFrame = ' + getStartFrame() + ';\n' +
      '[SerializeField] private int frameCount = ' + getFrameCount() + ';\n';
  } else {
    code = '// Auto-generated by Sprite Previewer\n' +
      '[SerializeField] private int frameWidth = ' + getFrameWidth() + ';\n' +
      '[SerializeField] private int frameHeight = ' + getFrameHeight() + ';\n' +
      '[SerializeField] private float fps = ' + getFps() + 'f;\n' +
      '[SerializeField] private int rowIndex = ' + getRowIndex() + ';\n' +
      '[SerializeField] private int startFrame = ' + getStartFrame() + ';\n' +
      '[SerializeField] private int frameCount = ' + getFrameCount() + ';\n';
  }

  // Effects가 켜져 있으면, 유니티에서 그대로 쓸 수 있는 코드/안내를 같이 붙여줌
  if (tintOn) {
    var tc = hexToRgb01(tintColor);
    code += '\n// Tint 적용 - 아래 줄을 SpriteRenderer가 있는 스크립트에 그대로 사용하면 적용됨\n' +
      'spriteRenderer.color = Color.Lerp(Color.white, new Color(' +
      tc.r.toFixed(3) + 'f, ' + tc.g.toFixed(3) + 'f, ' + tc.b.toFixed(3) + 'f), ' +
      getTintIntensity().toFixed(2) + 'f);\n';
  }
  if (outlineOn) {
    code += '\n/* Outline 적용 - 아래 코드를 "OutlineShader.shader" 파일로 저장하고,\n' +
      '   Material을 만들어 이 셰이더를 연결한 뒤 SpriteRenderer의 Material에 꽂으면 적용됨 */\n' +
      buildOutlineShaderCode();
  }
  if (blurOn) {
    code += '\n// Blur는 유니티에 대응하는 기본 기능이 없어 PNG export(Export Image)로만 반영됩니다.\n';
  }

  navigator.clipboard.writeText(code).then(function () {
    showCopied(copyCodeBtn, 'Copy Code');
  });
  addExportHistory('Code', code);
});

// Export 기록 — 여러 동작(Idle/Walk/Attack 등)을 차례로 export해도 외부 메모장 없이
// 패널 안에서 모아볼 수 있게 함
function getExportLabel() {
  if (mode === 'sequence') return getFrameCount() + ' frames (seq)';
  return 'row ' + getRowIndex() + ', ' + getStartFrame() + '-' + (getStartFrame() + getFrameCount() - 1);
}

function addExportHistory(type, content) {
  exportHistory.push({ type: type, label: getExportLabel(), content: content });
  renderExportHistory();
}

function renderExportHistory() {
  exportHistoryList.innerHTML = '';
  for (var i = 0; i < exportHistory.length; i++) {
    exportHistoryList.appendChild(buildExportHistoryItem(i));
  }
  copyAllExportBtn.hidden = exportHistory.length === 0;
}

function buildExportHistoryItem(index) {
  var entry = exportHistory[index];
  var li = document.createElement('li');
  li.className = 'export-history-item';

  var labelSpan = document.createElement('span');
  labelSpan.className = 'export-history-label';
  labelSpan.textContent = '[' + entry.type + '] ' + entry.label;
  li.appendChild(labelSpan);

  var actions = document.createElement('span');
  actions.className = 'export-history-actions';

  var copyBtn = document.createElement('span');
  copyBtn.className = 'export-history-copy-btn';
  copyBtn.textContent = '⧉';
  copyBtn.addEventListener('click', function () {
    navigator.clipboard.writeText(entry.content);
    copyBtn.textContent = '✓';
    setTimeout(function () { copyBtn.textContent = '⧉'; }, 800);
  });
  actions.appendChild(copyBtn);

  var delBtn = document.createElement('span');
  delBtn.className = 'export-history-delete-btn';
  delBtn.textContent = '×';
  delBtn.addEventListener('click', function () {
    exportHistory.splice(index, 1);
    renderExportHistory();
  });
  actions.appendChild(delBtn);

  li.appendChild(actions);
  return li;
}

copyAllExportBtn.addEventListener('click', function () {
  var combined = exportHistory.map(function (entry) {
    return '// ' + entry.label + '\n' + entry.content;
  }).join('\n\n');
  navigator.clipboard.writeText(combined).then(function () {
    showCopied(copyAllExportBtn, 'Copy All');
  });
});

// 프리셋 저장/불러오기
function loadPresetArray() {
  var raw = localStorage.getItem(PRESET_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function renderPresetList() {
  var presets = loadPresetArray();
  presetList.innerHTML = '';

  // 현재 모드와 일치하는 프리셋만 기본 표시 (mode가 없는 옛 데이터는 'sheet'로 간주)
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
    hint.addEventListener('click', function () {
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

// 프리셋 한 줄 생성 — clickable=false면 흐리게 표시하고 로드/순서변경/삭제를 막음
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
    li.addEventListener('click', function () { applyPreset(preset); });

    var upBtn = document.createElement('span');
    upBtn.className = 'preset-move-btn' + (posInGroup === 0 ? ' preset-move-disabled' : '');
    upBtn.textContent = '▲';
    upBtn.addEventListener('click', function (e) {
      e.stopPropagation(); // li 자체의 load 클릭으로 전파되지 않게
      if (posInGroup === 0) return;
      movePreset(absoluteIndex, -1);
    });
    actions.appendChild(upBtn);

    var downBtn = document.createElement('span');
    downBtn.className = 'preset-move-btn' + (posInGroup === groupLength - 1 ? ' preset-move-disabled' : '');
    downBtn.textContent = '▼';
    downBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (posInGroup === groupLength - 1) return;
      movePreset(absoluteIndex, 1);
    });
    actions.appendChild(downBtn);

    var delBtn = document.createElement('span');
    delBtn.className = 'preset-delete-btn';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!confirm('"' + preset.name + '" 프리셋을 삭제하시겠습니까?')) return;
      deletePreset(absoluteIndex);
    });
    actions.appendChild(delBtn);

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

// 같은 모드 그룹 안에서만 프리셋 순서를 위/아래로 한 칸 이동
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

function deletePreset(index) {
  var presets = loadPresetArray();
  if (index < 0 || index >= presets.length) return;
  presets.splice(index, 1);
  localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
  renderPresetList();
}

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
  renderFrameList();
}

savePresetBtn.addEventListener('click', function () {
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

// 프리뷰:Frame List 크기조절 (구분선을 드래그해서 위/아래 높이 변경 + localStorage에 기억)
var PREVIEW_HEIGHT_KEY = 'spritePreviewHeight';
var resizingPreview = false;

function setPreviewHeight(px) {
  var totalH = canvasArea.clientHeight;
  var minH = 150;
  var maxH = Math.max(totalH - 150, minH); // Frame List도 최소 공간 보장
  if (px < minH) px = minH;
  if (px > maxH) px = maxH;
  previewPane.style.flex = '0 0 ' + px + 'px';
  localStorage.setItem(PREVIEW_HEIGHT_KEY, px);
  resizeGridCanvas();
  renderFrameList(); // Frame List 영역 높이가 바뀌므로 썸네일 크기도 다시 계산
}

previewResizer.addEventListener('mousedown', function (e) {
  resizingPreview = true;
  e.preventDefault();
});
window.addEventListener('mousemove', function (e) {
  if (!resizingPreview) return;
  var rect = canvasArea.getBoundingClientRect();
  setPreviewHeight(e.clientY - rect.top);
});
window.addEventListener('mouseup', function () {
  resizingPreview = false;
});

// 초기화
window.addEventListener('resize', function () {
  resizeGridCanvas();
  renderFrameList();
});

var savedPreviewHeight = localStorage.getItem(PREVIEW_HEIGHT_KEY);
if (savedPreviewHeight) {
  setPreviewHeight(parseInt(savedPreviewHeight, 10));
} else {
  setPreviewHeight((canvasArea.clientHeight - 4) / 2); // 저장된 값 없으면 (리사이저 4px 제외) 정확히 50:50으로 시작
}

updateModeUI();
resizeGridCanvas();
renderPresetList();
[frameWidthRange, frameHeightRange, fpsRange, rowIndexRange, startFrameRange, frameCountRange, scaleRange].forEach(updateFill);
draw();
