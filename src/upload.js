const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const preview = document.getElementById('preview');
const placeholder = document.getElementById('placeholder');
const processBtn = document.getElementById('processBtn');
const statusEl = document.getElementById('status');

/** @type {string | null} */
let selectedDataUrl = null;

function setStatus(text) {
  statusEl.textContent = text;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Offline / fallback: center-crop to circle on transparent PNG */
async function makeCircleAvatar(dataUrl, size = 512) {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/png');
}

function canvasToDataUrl(canvas) {
  return canvas.toDataURL('image/png');
}

async function removeBackgroundOnline(dataUrl) {
  // 通过 CDN 加载，适配 Electron file://，且符合「联网时去背景」
  const { removeBackground } = await import(
    'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/dist/index.js'
  );
  const blob = await removeBackground(dataUrl, {
    progress: (key, current, total) => {
      if (total) {
        const pct = Math.round((current / total) * 100);
        setStatus(`联网去背景中… ${key} ${pct}%`);
      }
    },
  });
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function fitTransparentSubject(dataUrl, size = 512) {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const scale = Math.min(size / img.width, size / img.height) * 0.92;
  const w = img.width * scale;
  const h = img.height * scale;
  const x = (size - w) / 2;
  const y = size - h;
  ctx.drawImage(img, x, y, w, h);
  return canvasToDataUrl(canvas);
}

function acceptFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    setStatus('请选择图片文件');
    return;
  }
  readFileAsDataUrl(file).then((url) => {
    selectedDataUrl = url;
    preview.src = url;
    preview.hidden = false;
    placeholder.hidden = true;
    processBtn.disabled = false;
    setStatus('已选择图片，点击「生成宠物」');
  });
}

fileInput.addEventListener('change', () => {
  const file = fileInput.files && fileInput.files[0];
  acceptFile(file);
});

['dragenter', 'dragover'].forEach((evt) => {
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach((evt) => {
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
  });
});

dropZone.addEventListener('drop', (e) => {
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  acceptFile(file);
});

processBtn.addEventListener('click', async () => {
  if (!selectedDataUrl) return;
  processBtn.disabled = true;
  setStatus('正在处理图片…');

  let resultUrl;
  const online = typeof navigator !== 'undefined' && navigator.onLine;

  try {
    if (online) {
      setStatus('检测到网络，尝试去背景…');
      const cutout = await removeBackgroundOnline(selectedDataUrl);
      resultUrl = await fitTransparentSubject(cutout);
      setStatus('去背景完成，正在创建宠物…');
    } else {
      setStatus('当前离线，使用圆形头像…');
      resultUrl = await makeCircleAvatar(selectedDataUrl);
    }
  } catch (err) {
    console.error(err);
    setStatus('去背景失败，已降级为圆形头像…');
    resultUrl = await makeCircleAvatar(selectedDataUrl);
  }

  try {
    await window.petAPI.saveImage(resultUrl);
    await window.petAPI.openPet();
  } catch (err) {
    console.error(err);
    setStatus('保存失败，请重试');
    processBtn.disabled = false;
  }
});
