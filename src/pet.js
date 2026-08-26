const pet = document.getElementById('pet');
const petImg = document.getElementById('petImg');
const bubble = document.getElementById('bubble');
const food = document.getElementById('food');

const SAYINGS = [
  '你好呀～',
  '摸摸我！',
  '今天也要加油',
  '陪你一起办公',
  '想吃点东西…',
  '汪？喵？随便啦',
  '点我我会跳！',
];

const FEED_SAYINGS = ['好吃！', '再来一口～', '幸福…', '谢谢投喂！'];

const BEG_SAYINGS = [
  '别打啦别打啦～',
  '疼疼疼！求饶！',
  '我错了还不行吗！',
  '打人不打脸！',
  '再打就罢工了！',
  '老板我是无辜的！',
  '轻点，我还要搬砖…',
  '饶命！小鱼干收买你！',
  '呜呜，人家怕怕…',
  '下手这么重？差评！',
];

const HOVER_ARM_MS = 2000;
const HIT_INTERVAL_MS = 900;

let bubbleTimer = null;
let dragging = false;
let dragOffsetX = 0;
let dragOffsetY = 0;
let moved = false;
let hoverArmTimer = null;
let autoHitTimer = null;
let autoHitting = false;
let bruiseTimer = null;

async function loadPetImage() {
  const dataUrl = await window.petAPI.getImage();
  if (dataUrl) {
    petImg.src = dataUrl;
  }
}

function showBubble(text, ms = 1800) {
  bubble.hidden = false;
  bubble.textContent = text;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => {
    bubble.hidden = true;
  }, ms);
}

function showBruise(temporaryMs = 0) {
  pet.classList.add('bruised');
  clearTimeout(bruiseTimer);
  bruiseTimer = null;
  if (temporaryMs > 0) {
    bruiseTimer = setTimeout(() => {
      if (!autoHitting) pet.classList.remove('bruised');
      bruiseTimer = null;
    }, temporaryMs);
  }
}

function hideBruise() {
  clearTimeout(bruiseTimer);
  bruiseTimer = null;
  pet.classList.remove('bruised');
}

function clearHoverArm() {
  clearTimeout(hoverArmTimer);
  hoverArmTimer = null;
}

function stopAutoHit() {
  clearHoverArm();
  clearInterval(autoHitTimer);
  autoHitTimer = null;
  if (autoHitting) {
    autoHitting = false;
    window.petAPI.hitSessionEnd();
  }
  hideBruise();
}

function startAutoHit() {
  if (autoHitting || dragging) return;
  autoHitting = true;
  showBruise();
  window.petAPI.hitSessionStart();
  hit({ fromAuto: true });
  autoHitTimer = setInterval(() => {
    hit({ fromAuto: true });
  }, HIT_INTERVAL_MS);
}

function armAutoHit() {
  clearHoverArm();
  if (dragging || autoHitting) return;
  hoverArmTimer = setTimeout(() => {
    hoverArmTimer = null;
    startAutoHit();
  }, HOVER_ARM_MS);
}

function bounceAndSpeak(lines = SAYINGS) {
  pet.classList.remove('bounce');
  void pet.offsetWidth;
  pet.classList.add('bounce');
  window.petAPI.bounce();
  showBubble(lines[Math.floor(Math.random() * lines.length)]);
  setTimeout(() => pet.classList.remove('bounce'), 700);
}

function feed() {
  food.hidden = false;
  food.style.animation = 'none';
  void food.offsetWidth;
  food.style.animation = '';
  setTimeout(() => {
    food.hidden = true;
  }, 900);
  bounceAndSpeak(FEED_SAYINGS);
}

function hit({ fromAuto = false } = {}) {
  pet.classList.remove('hit', 'bounce');
  void pet.offsetWidth;
  pet.classList.add('hit');
  if (!fromAuto) showBruise(900);
  showBubble(BEG_SAYINGS[Math.floor(Math.random() * BEG_SAYINGS.length)], 2200);
  setTimeout(() => pet.classList.remove('hit'), 850);
}

function isPointerOverPet() {
  return pet.matches(':hover');
}

pet.addEventListener('mouseenter', () => {
  armAutoHit();
});

pet.addEventListener('mouseleave', () => {
  stopAutoHit();
});

pet.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  clearHoverArm();
  stopAutoHit();
  dragging = true;
  moved = false;
  dragOffsetX = e.clientX;
  dragOffsetY = e.clientY;
  window.petAPI.dragStart();
  e.preventDefault();
});

window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  moved = true;
  window.petAPI.dragMove({
    screenX: e.screenX,
    screenY: e.screenY,
    offsetX: dragOffsetX,
    offsetY: dragOffsetY,
  });
});

window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false;
  window.petAPI.dragEnd();
  if (!moved) {
    bounceAndSpeak();
  }
  if (isPointerOverPet()) {
    armAutoHit();
  }
});

pet.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  clearHoverArm();
  stopAutoHit();
  window.petAPI.contextMenu();
});

window.petAPI.onFacing((left) => {
  pet.classList.toggle('face-left', !!left);
});

window.petAPI.onWalking((walking) => {
  pet.classList.toggle('walking', !!walking && !dragging && !autoHitting);
});

window.petAPI.onFeed(() => {
  feed();
});

window.petAPI.onHit(() => {
  hit();
});

window.petAPI.onReloadImage(() => {
  loadPetImage();
});

loadPetImage();
