const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const bgVideo = document.getElementById('bgVideo');
const W = canvas.width;
const H = canvas.height;

// 离屏视频缓存（防黑屏闪烁）
const videoCacheCanvas = document.createElement('canvas');
videoCacheCanvas.width = W;
videoCacheCanvas.height = H;
const vCtx = videoCacheCanvas.getContext('2d');

// ==================== 存档与数据 ====================
let saveData = JSON.parse(localStorage.getItem('breakoutSave_v12')) || {
  classic: { unlocked: 1, cleared: [], highScore: 0 },
  card:    { unlocked: 1, cleared: [], highScore: 0 },
  currency: { fragments: 200, badges: 20 },
  cards: [],
  equippedBack: 'default',
  equippedBuff: 'none',
  menuBgCard: 'default',
  stickers: [],
  achievements: [],
  stats: { bricks: 0, clears: 0, gachaCount: 0 },
  equippedTitle: '',
  titles: []
};
function saveProgress() { localStorage.setItem('breakoutSave_v12', JSON.stringify(saveData)); }

// ==================== 全局状态 ====================
let appState = 'menu'; 
let mode = 'classic'; 
let currentLevel = 1;
let isFromPause = false; 
let gachaMessage = "";
let gachaAnim = { active: false, timer: 0, results: [] };
let flashAlpha = 0; 
let isSpecialLevel = false; 
let specialLevelName = "";

let pendingUnlocks = [];
let showcaseIndex = 0;

// 选关网格
const GRID_COLS = 5, GRID_ROWS = 5, CARD_W = 88, CARD_H = 100, GRID_GAP = 12;
const GRID_START_X = (W - (GRID_COLS * CARD_W + (GRID_COLS - 1) * GRID_GAP)) / 2;
const GRID_START_Y = 150;

const SOLAR_TERMS = ['立春','雨水','惊蛰','春分','清明','谷雨','立夏','小满','芒种','夏至','小暑','大暑','立秋','处暑','白露','秋分','寒露','霜降','立冬','小雪','大雪','冬至','小寒','大寒'];
const TOTAL_LEVELS = 25;
const CORE_TERMS = [0, 6, 12, 18, 3, 9, 15, 21];

const TERM_SKIN = Array(24).fill({ hue: 120, ball: '#a5d6a7', paddle: '#81c784', bg: '#0f1f12', particle: '#c8e6c9', style: 'petal' });
const TERM_BG = Array(24).fill({ type: 'petals', c1: '#0f1f12', c2: '#1e3a24' });
const FINAL_SKIN = { hue: 280, ball: '#ffd54f', paddle: '#ff8a65', bg: '#12081f', particle: '#fff59d', style: 'star' };
const FINAL_BG = { type: 'sparkle', c1: '#12081f', c2: '#24103a' };

// ==================== 卡牌数据 ====================
const ALL_CARDS = [];
const TERM_DESCRIPTIONS = [
  "东风解冻，蛰虫始振。\\n“律回岁晚冰霜少，春到人间草木知。”", "降雨开始，雨量渐增。\\n“好雨知时节，当春乃发生。”",
  "春雷乍动，惊醒冬眠。\\n“微雨众卉新，一雷惊蛰始。”", "昼夜平分，寒暑相平。\\n“仲春初四日，春色正中分。”",
  "气清景明，万物皆显。\\n“南北山头多墓田，清明祭扫各纷然。”", "雨生百谷，万物生长。\\n“谷雨春光晓，山川黛色青。”",
  "万物至此皆长大。\\n“却是石榴知立夏，年年此日一花开。”", "麦粒渐渐饱满。\\n“夜莺啼绿柳，皓月醒长空。”",
  "有芒的麦子快收。\\n“时雨及芒种，四野皆插秧。”", "白昼最长的一天。\\n“绿筠尚含粉，圆荷始散芳。”",
  "热气犹小，未到最热。\\n“倏忽温风至，因循小暑来。”", "一年中最热的时期。\\n“何以销烦暑，端居一院中。”",
  "暑去凉来，禾谷成熟。\\n“睡起秋声无觅处，满阶梧桐月明中。”", "暑气至此而止。\\n“处暑无三日，新凉直万金。”",
  "天气转凉，露珠凝结。\\n“蒹葭苍苍，白露为霜。”", "平分秋季。\\n“金气秋分，风清露冷秋期半。”",
  "露水已寒，将要结冰。\\n“袅袅凉风动，凄凄寒露零。”", "天气渐冷，开始降霜。\\n“霜叶红于二月花。”",
  "冬，终也，万物收藏也。\\n“细雨生寒未有霜，庭前木叶半青黄。”", "气寒而将雪矣。\\n“花雪随风不厌看，更多还肯失林峦。”",
  "至此而雪盛也。\\n“六出飞花入户时，坐看青竹变琼枝。”", "阴极之至，阳气始生。\\n“邯郸驿里逢冬至，抱膝灯前影伴身。”",
  "月初寒尚小。\\n“小寒连大吕，欢鹊垒新巢。”", "寒气之逆极。\\n“旧雪未及消，新雪又拥户。”"
];

SOLAR_TERMS.forEach((term, i) => {
  ALL_CARDS.push({ id: `term_${i+1}`, name: term, type: 'term', rarity: CORE_TERMS.includes(i) ? 'R' : 'N', desc: TERM_DESCRIPTIONS[i] });
});
ALL_CARDS.push({ id: 'item_split', name: '春分·分身球', type: 'item', rarity: 'R', desc: '拾取后，场上的单球会立刻分裂为3颗球，持续7秒。' });
ALL_CARDS.push({ id: 'item_wide', name: '立秋·加宽挡板', type: 'item', rarity: 'R', desc: '拾取后，挡板宽度放大1.6倍，持续8秒。' });
ALL_CARDS.push({ id: 'item_pierce', name: '立夏·穿透火球', type: 'item', rarity: 'SR', desc: '拾取后，所有球获得穿透效果，持续5秒。' });
ALL_CARDS.push({ id: 'item_shield', name: '白露·底部护盾', type: 'item', rarity: 'SR', desc: '拾取后，底部生成护盾，持续6秒。' });
ALL_CARDS.push({ id: 'special_ice', name: '霜降·冰冻挑战', type: 'special', rarity: 'SR', desc: '特殊关卡：全场砖块变为需要击打两次的冰冻砖。' });
ALL_CARDS.push({ id: 'special_madness', name: '立夏·疯狂消消', type: 'special', rarity: 'SR', desc: '特殊关卡：难度翻倍，撑过30秒过关。' });
ALL_CARDS.push({ id: 'item_slow', name: '冬至·时间缓流', type: 'item', rarity: 'SSR', desc: '拾取后，全场速度降低40%，持续4.5秒。' });
ALL_CARDS.push({ id: 'card_back_gold', name: '大满贯·鎏金', type: 'back', rarity: 'SSR', desc: '图鉴专属金色流光卡背。' });
ALL_CARDS.push({ id: 'card_back_ice', name: '寒冰·霜纹', type: 'back', rarity: 'SR', desc: '图鉴专属冰晶纹理卡背。' });
ALL_CARDS.push({ id: 'sou_kite', name: '春分·纸鸢', type: 'souvenir', rarity: 'R', desc: '“儿童散学归来早，忙趁东风放纸鸢。”' });
ALL_CARDS.push({ id: 'sou_dumpling', name: '冬至·饺子', type: 'souvenir', rarity: 'R', desc: '“十月一，冬至到，家家户户吃水饺。”' });
ALL_CARDS.push({ id: 'sou_mooncake', name: '秋分·月饼', type: 'souvenir', rarity: 'R', desc: '“小饼如嚼月，中有酥和饴。”' });
ALL_CARDS.push({ id: 'buff_slow', name: '庇护·缓速开局', type: 'buff', rarity: 'SR', desc: '装备后，所有模式开局时球速降低 15%。' });
ALL_CARDS.push({ id: 'buff_energy', name: '充能·先发制人', type: 'buff', rarity: 'SSR', desc: '装备后，卡牌模式开局自带 30 点大招能量。' });

const ACHIEVEMENTS = [
  { id: 'ach_first', name: '初识节气', desc: '通关任意模式第 1 关', target: 1, reward: '50 碎片', type: 'clear' },
  { id: 'ach_gacha_10', name: '小试牛刀', desc: '累计抽卡 10 次', target: 10, reward: '20 徽章', type: 'gacha' },
  { id: 'ach_brick_500', name: '碎砖达人', desc: '累计击碎 500 块砖', target: 500, reward: '100 碎片', type: 'brick' },
  { id: 'ach_brick_2000', name: '破坏之王', desc: '累计击碎 2000 块砖', target: 2000, reward: '50 徽章', type: 'brick', special: 'sym_crown', specialName: '金冠贴纸' },
  { id: 'ach_combo', name: '连击大师', desc: '单局连续接球达到 10 次', target: 1, reward: '50 碎片', type: 'event', special: '无双连击', specialName: '称号【无双连击】' },
  { id: 'ach_gacha_ssr', name: '欧皇附体', desc: '抽到 1 张 SSR 卡牌', target: 1, reward: '100 徽章', type: 'event', special: 'random_ssr', specialName: '随机 SSR 卡' },
  { id: 'ach_explode', name: '爆破专家', desc: '在单局中触发 10 次爆炸', target: 1, reward: '50 碎片', type: 'event' }
];

const cardImages = {};
// ★ 新增：抽卡界面背景图
const gachaBgImg = new Image();
gachaBgImg.src = 'images/gacha_bg.png';
for (let i = 1; i <= 24; i++) { const img = new Image(); img.src = `images/${i}.png`; cardImages[`term_${i}`] = img; }
['item_split', 'item_pierce', 'item_wide', 'item_slow', 'item_shield', 'special_ice', 'special_madness'].forEach(id => {
  const img = new Image(); img.src = `images/${id}.png`; cardImages[id] = img;
});

const SYMBOL_STICKERS = [
  { id: 'sym_rain', name: '雨滴' }, { id: 'sym_dew', name: '露珠' }, { id: 'sym_petal', name: '花瓣' }, 
  { id: 'sym_leaf', name: '落叶' }, { id: 'sym_snow', name: '雪花' }, { id: 'sym_sun', name: '太阳' }, 
  { id: 'sym_sprout', name: '嫩芽' }, { id: 'sym_crown', name: '王冠' }
];

// ==================== 物理与状态参数 ====================
let skin = TERM_SKIN[0], bgConfig = TERM_BG[0], bgDots = [], bgTime = 0;
const BASE_R = 11, POWER_R = 18;
let paddle = { w: 100, h: 14, x: W / 2, y: H - 40, targetX: W / 2 };
let balls = [], SPEED = 5, rates = { penetrate: 0.5, explode: 0.2 }, BRICK = {}, bricks = [];
let particles = [], floaters = [], explosions = [], shakeTime = 0, combo = 0, score = 0, lives = 3;
let energy = 0; const MAX_ENERGY = 90; let ultimateUses = 0;
let cardTimer = 0, cardSpawnedRows = 0, cardTargetRows = 0, cardSpawnInterval = 0, cardDropSpeed = 0;   
let cardExplosiveCount = 0; const DEATH_LINE_Y = H - 160; 
let currentExplodeCount = 0; let maxComboCount = 0;
let selectedCardIndex = 0;
let stickerPage = 0;
let selectedStickerIndex = -1;

const BUFF_TYPES = [
  { id: 'split', name: '分身球', color: '#64b5f6', duration: 7.0 }, { id: 'pierce', name: '穿透火球', color: '#ff8a65', duration: 5.0 },
  { id: 'wide', name: '加宽挡板', color: '#81c784', duration: 8.0 }, { id: 'slow', name: '时间缓流', color: '#4dd0e1', duration: 4.5 },
  { id: 'shield', name: '底部护盾', color: '#ba68c8', duration: 6.0 }
];
const DEBUFF_TYPES = [
  { id: 'fast', name: '极速乱弹', color: '#e57373', duration: 4.0 }, { id: 'narrow', name: '缩小挡板', color: '#ffb74d', duration: 6.0 },
  { id: 'reverse', name: '反向操控', color: '#f06292', duration: 3.5 }, { id: 'wobble', name: '飘忽弹道', color: '#a1887f', duration: 5.0 }
];
let fallingItems = [], brickDestroyCount = 0, activeBuffs = {}; 
function resetBuffs() { activeBuffs = { split: 0, pierce: 0, wide: 0, slow: 0, shield: 0, fast: 0, narrow: 0, reverse: 0, wobble: 0 }; fallingItems = []; brickDestroyCount = 0; paddle.w = 100; energy = 0; ultimateUses = 0; currentExplodeCount = 0; maxComboCount = 0; }
function getCardLevelConfig(n) {
  const name = n === 25 ? '二十四节气' : SOLAR_TERMS[n - 1];
  if (n <= 6)  return { initialRows: 2, spawnSec: 8.0, dropSpeed: 0.15, totalRows: 8, name };
  if (n <= 12) return { initialRows: 2, spawnSec: 6.5, dropSpeed: 0.22, totalRows: 10, name };
  if (n <= 18) return { initialRows: 3, spawnSec: 5.0, dropSpeed: 0.30, totalRows: 12, name };
  if (n <= 24) return { initialRows: 3, spawnSec: 4.0, dropSpeed: 0.40, totalRows: 14, name };
  return         { initialRows: 4, spawnSec: 3.0, dropSpeed: 0.50, totalRows: 16, name };
}
function getLevelConfig(n) {
  if (n === TOTAL_LEVELS) return { rows: 6, cols: 9, speed: 12.0, name: '二十四节气', lives: 5 };
  const t = (n - 1) / 23;
  return { rows: Math.round(1 + t * 5), cols: Math.round(5 + t * 4), speed: 5.0 + t * 4.0, name: SOLAR_TERMS[n - 1] };
}
function getLevelRates(n) {
  if (n <= 6)  return { penetrate: 0.50, explode: 0.20 };
  if (n <= 12) return { penetrate: 0.65, explode: 0.40 };
  if (n <= 18) return { penetrate: 0.75, explode: 0.50 };
  if (n <= 24) return { penetrate: 0.80, explode: 0.60 };
  return         { penetrate: 0.90, explode: 0.80 };
}
function getSkinForLevel(n) { return n === TOTAL_LEVELS ? FINAL_SKIN : TERM_SKIN[n - 1]; }
function getBgForLevel(n) { return n === TOTAL_LEVELS ? FINAL_BG : TERM_BG[n - 1]; }

function getRandomBrickType() {
  const r = Math.random();
  if (r < 0.15) return 'ice';
  if (r < 0.25 && cardExplosiveCount < 4) { cardExplosiveCount++; return 'explosive'; }
  if (r < 0.30 && currentLevel >= 3) return 'lock';
  return 'normal';
}

function initBricksClassic() {
  const gap = 4, left = 8, top = 50, w = (W - left * 2 - gap * (BRICK.cols - 1)) / BRICK.cols, h = 22;
  bricks = [];
  for (let r = 0; r < BRICK.rows; r++) for (let c = 0; c < BRICK.cols; c++) bricks.push({ x: left + c * (w + gap), y: top + r * (h + gap), w, h, alive: true, color: `hsl(${skin.hue + r * 12}, 65%, ${55 - r * 3}%)`, type: 'normal', hp: 1 });
}
function initBricksCard(initialRows) {
  bricks = []; cardExplosiveCount = 0;
  const cols = 7, gap = 4, left = 8, top = 30, w = (W - left * 2 - gap * (cols - 1)) / cols, h = 22;
  for (let r = 0; r < initialRows; r++) {
    for (let c = 0; c < cols; c++) {
      const type = getRandomBrickType(); const hp = type === 'ice' ? 2 : 1;
      bricks.push({ x: left + c * (w + gap), y: top + r * (h + gap), w, h, alive: true, color: `hsl(${skin.hue + r * 12}, 65%, ${55 - r * 3}%)`, type, hp });
    }
  }
  cardSpawnedRows = initialRows; cardTimer = 0;
}
function initBgDots() { bgDots = []; for (let i = 0; i < 60; i++) bgDots.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.5, phase: Math.random() * Math.PI * 2, speed: 0.2 + Math.random() * 0.6 }); }
function createBall(x, y, speed, angle, boost = 0) { return { x, y, r: BASE_R, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle), power: false, boost: boost }; }
function resetBalls() { balls = [createBall(W / 2, H / 2, SPEED, (Math.random() * 0.6 - 0.3) + (-Math.PI / 2))]; combo = 0; }

function loadLevel(n) {
  currentLevel = n; resetBuffs(); isSpecialLevel = false;
  if (mode === 'classic') {
    const cfg = getLevelConfig(n); SPEED = cfg.speed; rates = getLevelRates(n); BRICK = { rows: cfg.rows, cols: cfg.cols }; lives = cfg.lives || 3; initBricksClassic();
  } else {
    const cfg = getCardLevelConfig(n); SPEED = 6.0; lives = 3; cardDropSpeed = cfg.dropSpeed; cardSpawnInterval = cfg.spawnSec * 60; cardTargetRows = cfg.totalRows; initBricksCard(cfg.initialRows);
  }
  if (saveData.equippedBuff === 'buff_slow') SPEED *= 0.85;
  if (saveData.equippedBuff === 'buff_energy' && mode === 'card') energy = 30;
  skin = getSkinForLevel(n); bgConfig = getBgForLevel(n); initBgDots(); resetBalls(); explosions = []; shakeTime = 0; score = 0; appState = 'playing'; isFromPause = false;
}
function saveHigh() { const modeData = saveData[mode]; if (score > modeData.highScore) { modeData.highScore = score; saveProgress(); } }

function doGachaDraw(count) {
  let results = [];
  for (let i = 0; i < count; i++) {
    const roll = Math.random() * 100;
    let targetRarity = 'N';
    if (roll >= 60 && roll < 85) targetRarity = 'R';
    else if (roll >= 85 && roll < 97) targetRarity = 'SR';
    else if (roll >= 97) targetRarity = 'SSR';
    let pool = ALL_CARDS.filter(c => c.rarity === targetRarity);
    const resCard = pool[Math.floor(Math.random() * pool.length)];
    const isRepeat = saveData.cards.includes(resCard.id);
    
    if (!isRepeat) { saveData.cards.push(resCard.id); results.push({ card: resCard, isRepeat: false }); } 
    else { saveData.currency.badges += 3; results.push({ card: resCard, isRepeat: true }); }
    if (resCard.rarity === 'SSR' && !saveData.achievements.includes('ach_gacha_ssr')) saveData.achievements.push('ach_gacha_ssr');
  }
  saveData.stats.gachaCount += count;
  saveProgress(); gachaAnim = { active: true, timer: 0, results };
  gachaMessage = count === 1 ? (results[0].isRepeat ? "重复卡返还3徽章" : "抽到了新卡！") : "十连抽完成！";
}

function getPos(e) {
  const rect = canvas.getBoundingClientRect(); let clientX = e.clientX, clientY = e.clientY;
  if (e.touches && e.touches.length > 0) { clientX = e.touches[0].clientX; clientY = e.touches[0].clientY; }
  return { mx: clientX - rect.left, my: clientY - rect.top };
}
let draggingStickerIndex = -1, dragOffsetX = 0, dragOffsetY = 0;
let isDraggingCollection = false, dragStartY = 0, dragStartScroll = 0, collectionScrollY = 0;
let achievementScrollY = 0, isDraggingAchievements = false;
const ACHIEVEMENT_ITEM_H = 95;
let startX = 0, startY = 0;
const COLLECTION_ITEM_H = 140;

function isClicked(mx, my, x, y, w, h) { return mx >= x && mx <= x + w && my >= y && my <= y + h; }

function drawBaseBackground() {
  if (bgVideo && bgVideo.paused) { bgVideo.play().catch(e => {}); }
  if (saveData.menuBgCard !== 'default') { 
    const img = cardImages[saveData.menuBgCard]; 
    if (img && img.complete) { ctx.drawImage(img, 0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H); } 
    else { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); } 
  } else {
    if (bgVideo && bgVideo.videoWidth > 0) {
      const videoRatio = bgVideo.videoWidth / bgVideo.videoHeight; const canvasRatio = W / H; let drawW = W, drawH = H, drawX = 0, drawY = 0;
      if (videoRatio > canvasRatio) { drawW = H * videoRatio; drawX = (W - drawW) / 2; } else { drawH = W / videoRatio; drawY = (H - drawH) / 2; }
      try { vCtx.drawImage(bgVideo, drawX, drawY, drawW, drawH); } catch(e) {}
      ctx.drawImage(videoCacheCanvas, 0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, H);
    } else { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); }
  }
}

function drawAllStickers() {
  for (let i = 0; i < saveData.stickers.length; i++) {
    const s = saveData.stickers[i]; 
    if (s.id.startsWith('sym_')) { drawSymbolSticker(s.id, s.x, s.y, s.scale, s.rotation || 0); } 
    else {
      const card = ALL_CARDS.find(c => c.id === s.id); 
      if (card) {
        const img = cardImages[card.id];
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rotation || 0); ctx.scale(s.scale, s.scale);
        if (img && img.complete && img.naturalWidth > 0) { ctx.drawImage(img, -20, -25, 40, 50); } 
        else { drawStickerIcon(card, 0, 0, 1, 0); }
        ctx.restore();
      }
    }
  }
}

function drawSymbolSticker(id, x, y, scale, rotation = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.scale(scale, scale); ctx.lineWidth = 2;
  if (id === 'sym_rain') { ctx.fillStyle = '#64b5f6'; ctx.beginPath(); ctx.moveTo(0, -15); ctx.quadraticCurveTo(12, 5, 0, 15); ctx.quadraticCurveTo(-12, 5, 0, -15); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-3, 5, 3, 0, Math.PI*2); ctx.fill(); } 
  else if (id === 'sym_dew') { ctx.fillStyle = '#80cbc4'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -5, 4, 0, Math.PI*2); ctx.fill(); } 
  else if (id === 'sym_petal') { ctx.fillStyle = '#f48fb1'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 8, Math.PI/4, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(-4, -4, 6, 3, Math.PI/4, 0, Math.PI*2); ctx.fill(); } 
  else if (id === 'sym_leaf') { ctx.fillStyle = '#ffb74d'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 10, -Math.PI/6, 0, Math.PI*2); ctx.fill(); ctx.strokeStyle = '#5d4037'; ctx.beginPath(); ctx.moveTo(-15, 8); ctx.lineTo(15, -8); ctx.stroke(); for(let i=-1; i<=1; i++) { ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(i*6, -i*4); ctx.stroke(); } } 
  else if (id === 'sym_snow') { ctx.strokeStyle = '#ffffff'; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16); ctx.stroke(); const bx = Math.cos(a) * 10, by = Math.sin(a) * 10; for (const da of [-0.5, 0.5]) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + da) * 6, by + Math.sin(a + da) * 6); ctx.stroke(); } } } 
  else if (id === 'sym_sun') { ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI*2); ctx.fill(); ctx.strokeStyle = '#ffb300'; for(let i=0; i<8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a)*15, Math.sin(a)*15); ctx.lineTo(Math.cos(a)*20, Math.sin(a)*20); ctx.stroke(); } } 
  else if (id === 'sym_sprout') { ctx.strokeStyle = '#81c784'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(0, -5); ctx.stroke(); ctx.fillStyle = '#aed581'; ctx.beginPath(); ctx.ellipse(-8, -5, 8, 4, -Math.PI/4, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.ellipse(8, -10, 8, 4, Math.PI/4, 0, Math.PI*2); ctx.fill(); } 
  else if (id === 'sym_crown') { ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.moveTo(-15, 10); ctx.lineTo(-20, -10); ctx.lineTo(-5, 0); ctx.lineTo(0, -15); ctx.lineTo(5, 0); ctx.lineTo(20, -10); ctx.lineTo(15, 10); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI*2); ctx.fill(); }
  ctx.restore();
}

function drawCardBack(x, y, w, h) {
  const backStyle = saveData.equippedBack || 'default';
  ctx.fillStyle = backStyle === 'card_back_gold' ? '#4a3b1a' : (backStyle === 'card_back_ice' ? '#1a2b4a' : '#2a1b3d'); ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = backStyle === 'card_back_gold' ? '#ffd54f' : (backStyle === 'card_back_ice' ? '#81d4fa' : '#d4af37'); ctx.lineWidth = 2; ctx.strokeRect(x+4, y+4, w-8, h-8);
  ctx.strokeStyle = backStyle === 'card_back_gold' ? 'rgba(255, 213, 79, 0.4)' : (backStyle === 'card_back_ice' ? 'rgba(129, 212, 250, 0.4)' : 'rgba(212, 175, 55, 0.4)');
  ctx.beginPath(); ctx.arc(x+w/2, y+h/2, w*0.3, 0, Math.PI*2); ctx.stroke();
  ctx.fillStyle = backStyle === 'card_back_gold' ? '#ffd54f' : (backStyle === 'card_back_ice' ? '#81d4fa' : '#d4af37'); ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', x+w/2, y+h/2+5); ctx.textAlign = 'left';
}

function drawStickerIcon(card, x, y, scale, rotation = 0) { 
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.scale(scale, scale); 
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI*2); ctx.fill(); 
  ctx.fillStyle = '#d84315'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; 
  const text = card.name.split('·')[1] || '贴纸'; ctx.fillText(text, 0, 0); 
  ctx.textBaseline = 'alphabetic'; ctx.restore(); 
}

function drawCardFront(card, x, y, w, h, owned) {
  ctx.fillStyle = card.type === 'term' ? '#0f1f12' : (card.type === 'item' ? '#1f1408' : '#12081f'); 
  ctx.fillRect(x, y, w, h);
  
  let borderColor = '#9e9e9e'; 
  if (card.rarity === 'R') borderColor = '#4fc3f7'; 
  if (card.rarity === 'SR') borderColor = '#ba68c8'; 
  if (card.rarity === 'SSR') borderColor = '#ffd54f';
  
  if (card.rarity === 'SSR' && owned) { 
    const glow = ctx.createRadialGradient(x+w/2, y+h/2, 10, x+w/2, y+h/2, w); 
    glow.addColorStop(0, 'rgba(255, 213, 79, 0.4)'); glow.addColorStop(1, 'rgba(255, 213, 79, 0)'); 
    ctx.fillStyle = glow; ctx.fillRect(x-10, y-10, w+20, h+20); 
  }

  const img = cardImages[card.id];
  const hasImg = img && img.complete && img.naturalWidth > 0;

  if (hasImg) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); 
    const imgRatio = img.width / img.height; const targetRatio = w / h; 
    let drawW = w, drawH = h, drawX = x, drawY = y;
    if (imgRatio > targetRatio) { drawW = h * imgRatio; drawX = x - (drawW - w) / 2; } 
    else { drawH = w / imgRatio; drawY = y - (drawH - h) / 2; }
    ctx.drawImage(img, drawX, drawY, drawW, drawH); 
    ctx.restore(); 
  } else {
    if (!owned) { drawCardBack(x, y, w, h); } 
    else {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#aaa'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('图片未加载', x + w/2, y + h/2);
    }
  }

  ctx.strokeStyle = borderColor; ctx.lineWidth = h > 200 ? 4 : 3; 
  ctx.strokeRect(x+2, y+2, w-4, h-4);
  if (card.rarity === 'SSR' && owned) { 
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]); 
    ctx.strokeRect(x+6, y+6, w-12, h-12); ctx.setLineDash([]); 
  }
  
  if (h <= 200) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y + h - 24, w, 24);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(card.name, x + w/2, y + h - 8);
  }
  ctx.textAlign = 'left';
}
canvas.addEventListener('click', (e) => {
  const { mx, my } = getPos(e);

  // ★ 优先处理结算展示点击
  if (appState === 'unlock_showcase') {
    showcaseIndex++;
    if (showcaseIndex >= pendingUnlocks.length) {
      appState = 'levelclear';
      pendingUnlocks = [];
      sfxLevelClear();
    } else {
      sfxShowcaseAppear(pendingUnlocks[showcaseIndex]);
    }
    return;
  }

  if (Math.abs(mx - startX) > 10 || Math.abs(my - startY) > 10) return;
  if (gachaAnim.active && gachaAnim.timer > 60) { gachaAnim.active = false; gachaMessage = ""; return; }

  if (appState === 'menu') {
    if (isClicked(mx, my, 20, 20, 80, 40)) { appState = 'settings'; return; }
    if (isClicked(mx, my, W/2 - 100, 180, 200, 45)) { mode = 'classic'; appState = 'select'; isFromPause = false; }
    if (isClicked(mx, my, W/2 - 100, 240, 200, 45)) { mode = 'card'; appState = 'select'; isFromPause = false; }
    if (isClicked(mx, my, W/2 - 100, 300, 200, 45)) { appState = 'collection'; collectionScrollY = 0; }
    if (isClicked(mx, my, W/2 - 100, 360, 200, 45)) { appState = 'gacha'; gachaMessage = ""; }
    if (isClicked(mx, my, W/2 - 100, 420, 200, 45)) { appState = 'stickers'; }
    if (isClicked(mx, my, W/2 - 100, 480, 200, 45)) { appState = 'achievements'; achievementScrollY = 0; }
  } 
  else if (appState === 'settings') {
    if (isClicked(mx, my, 20, 20, 80, 40)) { appState = 'menu'; return; }
    if (isClicked(mx, my, W/2 - 100, H - 120, 200, 50)) { if (confirm('确定清空所有数据？')) { localStorage.removeItem('breakoutSave_v12'); location.reload(); } }
  }
  else if (appState === 'gacha') {
    if (isClicked(mx, my, 20, 20, 80, 40)) { appState = 'menu'; return; }
    if (isClicked(mx, my, W/2 - 100, 300, 200, 50)) { if (saveData.currency.badges >= 10) { saveData.currency.badges -= 10; doGachaDraw(1); } else gachaMessage = "徽章不足！"; }
    if (isClicked(mx, my, W/2 - 100, 370, 200, 50)) { if (saveData.currency.badges >= 90) { saveData.currency.badges -= 90; doGachaDraw(10); } else gachaMessage = "徽章不足90！"; }
  }
  else if (appState === 'collection') {
    if (isClicked(mx, my, 20, 20, 80, 40)) { appState = 'menu'; return; }
    const startX = (W - (5 * CARD_W + 4 * GRID_GAP)) / 2; const startY = 120 - collectionScrollY;
    for (let i = 0; i < ALL_CARDS.length; i++) {
      const r = Math.floor(i / 5), c = i % 5; const x = startX + c * (CARD_W + GRID_GAP); const y = startY + r * COLLECTION_ITEM_H; 
      if (isClicked(mx, my, x, y, CARD_W, CARD_H + 20) && y > 100 && y < H) { selectedCardIndex = i; appState = 'card_detail'; return; }
    }
  }
  else if (appState === 'card_detail') {
    if (isClicked(mx, my, 20, 20, 80, 40)) { appState = 'collection'; return; }
    const card = ALL_CARDS[selectedCardIndex]; 
    if (saveData.cards.includes(card.id)) {
      let btnY = H - 70;
      if (card.type === 'back' || card.type === 'buff') {
        if (isClicked(mx, my, W/2 - 100, btnY, 200, 40)) {
          if (card.type === 'back') { saveData.equippedBack = card.id === saveData.equippedBack ? 'default' : card.id; saveProgress(); }
          else if (card.type === 'buff') { saveData.equippedBuff = card.id === saveData.equippedBuff ? 'none' : card.id; saveProgress(); }
          beep(600, 0.1, 'sine', 0.1); return;
        }
        btnY -= 50;
      }
      else if (card.type === 'special') {
        if (isClicked(mx, my, W/2 - 100, btnY, 200, 40)) {
          mode = 'card'; isFromPause = false; resetBuffs(); isSpecialLevel = true;
          if (card.id === 'special_ice') { specialLevelName = "霜降·冰冻挑战"; loadLevel(15); for (let b of bricks) { b.type = 'ice'; b.hp = 2; b.color = '#80deea'; } cardSpawnInterval = 60; appState = 'playing'; }
          else if (card.id === 'special_madness') { specialLevelName = "立夏·疯狂消消"; loadLevel(24); SPEED *= 2; cardDropSpeed *= 2; cardSpawnInterval /= 2; window.madnessTimer = 1800; appState = 'playing'; }
          return;
        }
        btnY -= 50;
      }
      if (isClicked(mx, my, W/2 - 100, btnY, 200, 40)) { saveData.menuBgCard = card.id; saveProgress(); beep(600, 0.1, 'sine', 0.1); return; }
    }
    if (isClicked(mx, my, 30, H/2 - 40, 50, 50)) selectedCardIndex = (selectedCardIndex - 1 + ALL_CARDS.length) % ALL_CARDS.length;
    if (isClicked(mx, my, W - 80, H/2 - 40, 50, 50)) selectedCardIndex = (selectedCardIndex + 1) % ALL_CARDS.length;
  }
  else if (appState === 'stickers') {
    if (isClicked(mx, my, W - 100, 20, 80, 40)) { saveProgress(); appState = 'menu'; return; }
    if (isClicked(mx, my, W - 200, 20, 80, 40)) { if (confirm('确定清空所有贴纸？')) { saveData.stickers = []; saveProgress(); } return; }
    if (isClicked(mx, my, W - 300, 20, 80, 40)) {
      const bgCards = ALL_CARDS.filter(c => saveData.cards.includes(c.id) && c.type !== 'back');
      if (bgCards.length === 0) return;
      let currentIdx = bgCards.findIndex(c => c.id === saveData.menuBgCard);
      currentIdx = (currentIdx + 1) % bgCards.length;
      saveData.menuBgCard = bgCards[currentIdx].id; saveProgress(); return;
    }
    const unlockedCards = ALL_CARDS.filter(c => saveData.cards.includes(c.id) && c.type !== 'back' && c.type !== 'special');
    const availableSymbols = SYMBOL_STICKERS.filter(sym => { if (sym.id === 'sym_crown') return saveData.achievements.includes('ach_brick_2000'); return true; });
    const allStickers = [...availableSymbols, ...unlockedCards];
    const maxPage = Math.ceil(allStickers.length / 8) - 1;
    if (stickerPage > 0 && isClicked(mx, my, 0, H - 70, 30, 50)) { stickerPage--; return; }
    if (stickerPage < maxPage && isClicked(mx, my, W - 30, H - 70, 30, 50)) { stickerPage++; return; }
    const startIndex = stickerPage * 8;
    for (let i = 0; i < 8; i++) {
      const idx = startIndex + i; if (idx >= allStickers.length) break;
      const x = 30 + i * 55, y = H - 50;
      if (isClicked(mx, my, x - 20, y - 20, 40, 40)) { 
        saveData.stickers.push({ id: allStickers[idx].id, x: W/2 + (Math.random()*40-20), y: H/2 + (Math.random()*40-20), scale: 1.0, rotation: 0 }); 
        beep(600, 0.1, 'sine', 0.1); return; 
      }
    }
  }
  else if (appState === 'achievements') { 
    if (isClicked(mx, my, 20, 20, 80, 40)) { appState = 'menu'; return; }
    if (my < 110) return;

    let startY = 120 - achievementScrollY;
    for (const ach of ACHIEVEMENTS) {
      if (startY > 80 && startY < H && isClicked(mx, my, W - 120, startY + 15, 60, 30)) {
        let current = 0;
        if (ach.type === 'brick') current = saveData.stats.bricks;
        else if (ach.type === 'gacha') current = saveData.stats.gachaCount;
        else if (ach.type === 'clear') current = saveData.stats.clears;
        if (current >= ach.target && !saveData.achievements.includes(ach.id)) {
          saveData.achievements.push(ach.id);
          if (ach.reward.includes('碎片')) saveData.currency.fragments += parseInt(ach.reward);
          if (ach.reward.includes('徽章')) saveData.currency.badges += parseInt(ach.reward);
          if (ach.special) {
            if (ach.special === 'sym_crown') { } 
            else if (ach.special === '无双连击') { saveData.titles.push('无双连击'); saveData.equippedTitle = '无双连击'; } 
            else if (ach.special === 'random_ssr') { const ssrPool = ALL_CARDS.filter(c => c.rarity === 'SSR'); const card = ssrPool[Math.floor(Math.random() * ssrPool.length)]; if (!saveData.cards.includes(card.id)) saveData.cards.push(card.id); }
          }
          saveProgress(); beep(800, 0.1, 'sine', 0.1); alert(`领取成功！获得奖励：${ach.reward}${ach.specialName ? ' + ' + ach.specialName : ''}`);
        }
      }
      startY += ACHIEVEMENT_ITEM_H;
    }
  }
  else if (appState === 'select') {
    if (isClicked(mx, my, 20, 20, 80, 40)) { appState = isFromPause ? 'paused' : 'menu'; return; }
    for (let r = 0; r < GRID_ROWS; r++) for (let c = 0; c < GRID_COLS; c++) {
      const n = r * GRID_COLS + c + 1; if (n > TOTAL_LEVELS) continue;
      const x = GRID_START_X + c * (CARD_W + GRID_GAP), y = GRID_START_Y + r * (CARD_H + GRID_GAP);
      if (isClicked(mx, my, x, y, CARD_W, CARD_H)) loadLevel(n); 
    }
  } 
  else if (appState === 'playing') {
    if (isClicked(mx, my, W - 80, 10, 70, 30)) appState = 'paused';
    if (mode === 'card' && isClicked(mx, my, W - 100, H - 80, 80, 40) && energy >= MAX_ENERGY && ultimateUses < 2) {
      energy = 0; ultimateUses++; beep(1200, 0.5, 'sine', 0.15); flashAlpha = 1.0; shakeTime = 30;
      for (const b of bricks) { if (b.alive && Math.random() < 0.5) { b.alive = false; spawnBrickFX(b.x+b.w/2, b.y+b.h/2, '#fff'); } }
    }
  } 
  else if (appState === 'paused') {
    if (isClicked(mx, my, W/2 - 100, H/2 - 60, 200, 45)) appState = 'playing';
    if (isClicked(mx, my, W/2 - 100, H/2 + 0, 200, 45)) { appState = 'select'; isFromPause = true; }
    if (isClicked(mx, my, W/2 - 100, H/2 + 60, 200, 45)) { appState = 'menu'; isFromPause = false; }
  } 
  else if (appState === 'levelclear') {
    if (isClicked(mx, my, W/2 - 110, H/2 + 60, 100, 44)) { if (currentLevel >= TOTAL_LEVELS) appState = 'win'; else loadLevel(currentLevel + 1); }
    if (isClicked(mx, my, W/2 + 10, H/2 + 60, 100, 44)) appState = 'menu';
  } 
  else if (appState === 'over' || appState === 'win') {
    if (isClicked(mx, my, W/2 - 110, H/2 + 120, 100, 44)) loadLevel(currentLevel);
    if (isClicked(mx, my, W/2 + 10, H/2 + 120, 100, 44)) appState = 'menu';
  }
});

function applyBuff(typeObj) {
  beep(800, 0.1, 'sine', 0.1); activeBuffs[typeObj.id] = typeObj.duration;
  if (typeObj.id === 'wide') paddle.w = 160; if (typeObj.id === 'narrow') paddle.w = 55;
  if (typeObj.id === 'split') { const newBalls = []; for (const b of balls) { const a1 = Math.atan2(b.vy, b.vx) + 0.5, a2 = Math.atan2(b.vy, b.vx) - 0.5, spd = Math.hypot(b.vx, b.vy); newBalls.push(createBall(b.x, b.y, spd, a1), createBall(b.x, b.y, spd, a2)); } balls.push(...newBalls); }
}

function update() {
  bgTime += 0.016; 
  if (flashAlpha > 0) flashAlpha -= 0.05;
  if (gachaAnim.active) gachaAnim.timer++;
  if (appState !== 'playing') return;
  
  if (window.madnessTimer !== undefined && window.madnessTimer > 0) {
    window.madnessTimer--;
    if (window.madnessTimer <= 0) {
      appState = 'levelclear'; score += 500; sfxLevelClear(); window.madnessTimer = undefined;
      if (!saveData.cards.includes('special_madness')) saveData.cards.push('special_madness');
      saveHigh(); saveProgress(); return;
    }
  }

  let needRecalcPaddle = false;
  for (let k in activeBuffs) {
    if (activeBuffs[k] > 0) { activeBuffs[k] -= 0.016; if (activeBuffs[k] <= 0) { activeBuffs[k] = 0; if (k === 'wide' || k === 'narrow') needRecalcPaddle = true; } }
  }
  if (needRecalcPaddle || (activeBuffs.wide > 0 && paddle.w !== 160) || (activeBuffs.narrow > 0 && paddle.w !== 55) || (activeBuffs.wide === 0 && activeBuffs.narrow === 0 && paddle.w !== 100)) {
    if (activeBuffs.wide > 0) paddle.w = 160; else if (activeBuffs.narrow > 0) paddle.w = 55; else paddle.w = 100;
  }

  paddle.x += (paddle.targetX - paddle.x) * 0.5;
  const half = paddle.w / 2;
  if (paddle.x - half < 0) paddle.x = half; if (paddle.x + half > W) paddle.x = W - half;

  for (let i = fallingItems.length - 1; i >= 0; i--) {
    const item = fallingItems[i]; item.y += 2.5;
    if (item.y + 15 >= paddle.y && item.y - 15 <= paddle.y + paddle.h && item.x >= paddle.x - half && item.x <= paddle.x + half) { 
      applyBuff(item.type); 
      if (!saveData.cards.includes(`item_${item.type.id}`) && ['split','wide','pierce','slow'].includes(item.type.id)) { 
        saveData.cards.push(`item_${item.type.id}`); 
        const unlockedCard = ALL_CARDS.find(c => c.id === `item_${item.type.id}`);
        if(unlockedCard) pendingUnlocks.push({ type: 'card', data: unlockedCard, title: '解锁新道具' });
        saveProgress(); 
      }
      fallingItems.splice(i, 1); continue; 
    }
    if (item.y > H) fallingItems.splice(i, 1);
  }

  for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life -= 0.03; }
  particles = particles.filter(p => p.life > 0);
  for (const f of floaters) { f.y -= 1; f.life -= 0.02; }
  floaters = floaters.filter(f => f.life > 0);
  for (const e of explosions) { e.r += (e.maxR - e.r) * 0.15; e.life -= 0.05; }
  explosions = explosions.filter(e => e.life > 0);
  if (shakeTime > 0) shakeTime--;

  let timeScale = activeBuffs.slow > 0 ? 0.6 : 1.0;
  if (mode === 'card') {
    cardTimer++;
    for (const b of bricks) if (b.alive) b.y += cardDropSpeed * timeScale;
    if (cardTimer >= cardSpawnInterval && cardSpawnedRows < cardTargetRows) {
      cardTimer = 0; const cols = 7, gap = 4, left = 8, top = -22, w = (W - left * 2 - gap * (cols - 1)) / cols, h = 22;
      for (let c = 0; c < cols; c++) {
        const type = getRandomBrickType(); const hp = type === 'ice' ? 2 : 1;
        bricks.push({ x: left + c * (w + gap), y: top, w, h, alive: true, color: `hsl(${skin.hue + (cardSpawnedRows%6) * 12}, 65%, ${55 - (cardSpawnedRows%6) * 3}%)`, type, hp });
      }
      cardSpawnedRows++;
    }
    for (const b of bricks) if (b.alive && b.y + b.h >= DEATH_LINE_Y) { appState = 'over'; saveHigh(); return; }
  }

  for (let i = balls.length - 1; i >= 0; i--) {
    const ball = balls[i];
    if (ball.boost > 0) { ball.boost--; if (ball.boost === 0) { const cur = Math.hypot(ball.vx, ball.vy), target = ball.power ? SPEED * 2 : SPEED; if (cur > 0) { ball.vx = ball.vx / cur * target; ball.vy = ball.vy / cur * target; } } }
    let speedMul = timeScale; if (activeBuffs.fast > 0) speedMul *= 1.45; if (activeBuffs.pierce > 0) speedMul *= 1.15;
    ball.x += ball.vx * speedMul; ball.y += ball.vy * speedMul;

    if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx = -ball.vx; } else if (ball.x + ball.r > W) { ball.x = W - ball.r; ball.vx = -ball.vx; }
    if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy = -ball.vy; }

    const pLeft = paddle.x - paddle.w / 2, pRight = paddle.x + paddle.w / 2;
    if (ball.vy > 0 && ball.y + ball.r > paddle.y && ball.y - ball.r < paddle.y + paddle.h && ball.x > pLeft && ball.x < pRight) {
      ball.y = paddle.y - ball.r; let hitPos = (ball.x - paddle.x) / (paddle.w / 2);
      if (activeBuffs.fast > 0) hitPos += (Math.random() - 0.5) * 0.4;
      const angle = hitPos * (Math.PI / 3), spd = ball.boost > 0 ? SPEED * 2 : SPEED;
      ball.vx = spd * Math.sin(angle); ball.vy = -spd * Math.cos(angle); beep(440, 0.08);
      combo++; if (combo > maxComboCount) maxComboCount = combo; 
      if (maxComboCount >= 10 && !saveData.achievements.includes('ach_combo')) { 
        saveData.achievements.push('ach_combo'); 
        const ach = ACHIEVEMENTS.find(a => a.id === 'ach_combo');
        pendingUnlocks.push({ type: 'achievement', data: ach, title: '达成成就' });
        saveProgress(); 
      }
      
      if (ball.power) { ball.power = false; ball.r = BASE_R; beep(300, 0.2, 'sine', 0.1); }
      else { if (combo >= 3) { combo = 0; if (Math.random() < rates.penetrate) { ball.power = true; ball.r = POWER_R; const cur = Math.hypot(ball.vx, ball.vy), target = ball.boost > 0 ? SPEED * 4 : SPEED * 2; if (cur > 0) { ball.vx = ball.vx / cur * target; ball.vy = ball.vy / cur * target; } beep(900, 0.15, 'sine', 0.12); } } }
    }
    for (const b of bricks) {
      if (!b.alive) continue;
      if (circleRectCollide(ball.x, ball.y, ball.r, b.x, b.y, b.w, b.h)) {
        if (b.type === 'lock') { const bcx = b.x + b.w / 2, bcy = b.y + b.h / 2; let overlapX = (b.w / 2 + ball.r) - Math.abs(ball.x - bcx), overlapY = (b.h / 2 + ball.r) - Math.abs(ball.y - bcy); if (overlapX < overlapY) ball.vx = -ball.vx; else ball.vy = -ball.vy; beep(200, 0.1, 'square', 0.05); break; }
        if (b.type === 'ice' && b.hp > 1) { b.hp--; beep(400, 0.1, 'sine', 0.1); const bcx = b.x + b.w / 2, bcy = b.y + b.h / 2; let overlapX = (b.w / 2 + ball.r) - Math.abs(ball.x - bcx), overlapY = (b.h / 2 + ball.r) - Math.abs(ball.y - bcy); if (overlapX < overlapY) ball.vx = -ball.vx; else ball.vy = -ball.vy; break; }
        
        b.alive = false; saveData.stats.bricks++; score += activeBuffs.multiply > 0 ? Math.floor(10 * 1.8) : 10;
        if (mode === 'card') {
          energy = Math.min(MAX_ENERGY, energy + 3);
          if (Math.random() < 0.05) saveData.currency.fragments++;
          if (b.type === 'ice' && !saveData.cards.includes('special_ice')) { 
            saveData.cards.push('special_ice'); 
            const spCard = ALL_CARDS.find(c => c.id === 'special_ice');
            if(spCard) pendingUnlocks.push({ type: 'card', data: spCard, title: '解锁特殊挑战' });
            saveProgress(); 
          }
        }
        spawnBrickFX(b.x + b.w / 2, b.y + b.h / 2, skin.particle); beep(660 + Math.random() * 120, 0.1, 'triangle');
        if (b.type === 'explosive') { explodeBricks(b); shakeTime = 15; beep(100, 0.4, 'sawtooth', 0.15); }
        else if (Math.random() < rates.explode) explodeBricks(b);
        
        let isPiercing = ball.power || activeBuffs.pierce > 0;
        if (!isPiercing) { const bcx = b.x + b.w / 2, bcy = b.y + b.h / 2; let overlapX = (b.w / 2 + ball.r) - Math.abs(ball.x - bcx), overlapY = (b.h / 2 + ball.r) - Math.abs(ball.y - bcy); if (activeBuffs.wobble > 0) { const offset = (Math.random() - 0.5) * 0.6; ball.vx += offset; ball.vy += offset; } if (overlapX < overlapY) ball.vx = -ball.vx; else ball.vy = -ball.vy; break; }
      }
    }
    if (ball.y - ball.r > H) { if (activeBuffs.shield > 0) { activeBuffs.shield = 0; ball.y = H - ball.r - 5; ball.vy = -Math.abs(ball.vy); beep(200, 0.2, 'square', 0.15); } else balls.splice(i, 1); }
  }
  if (balls.length === 0) { lives--; beep(150, 0.3, 'sawtooth'); if (lives <= 0) { appState = 'over'; saveHigh(); } else resetBalls(); }
  
  let aliveNormal = bricks.filter(b => b.alive && b.type !== 'lock').length;
  if (aliveNormal === 0 && appState === 'playing') {
    for (let b of bricks) b.alive = false;
    if (mode === 'classic' || cardSpawnedRows >= cardTargetRows) {
      const modeData = saveData[mode];
      if (currentLevel > modeData.unlocked && currentLevel < TOTAL_LEVELS) modeData.unlocked = currentLevel + 1;
      if (!modeData.cleared.includes(currentLevel)) modeData.cleared.push(currentLevel);
      if (mode === 'card') { saveData.currency.fragments += 5; saveData.currency.badges += 1; }
      saveData.stats.clears++;
      
      if (mode === 'card' && currentLevel <= 24 && !saveData.cards.includes(`term_${currentLevel}`)) {
        saveData.cards.push(`term_${currentLevel}`);
        const termCard = ALL_CARDS.find(c => c.id === `term_${currentLevel}`);
        if (termCard) pendingUnlocks.push({ type: 'card', data: termCard, title: '解锁节气图鉴' });
      }
      if (mode === 'card' && currentLevel === 24 && !saveData.cards.includes('special_madness')) {
        saveData.cards.push('special_madness');
        const spCard = ALL_CARDS.find(c => c.id === 'special_madness');
        if (spCard) pendingUnlocks.push({ type: 'card', data: spCard, title: '解锁特殊挑战' });
      }

      if (!saveData.achievements.includes('ach_first')) { saveData.achievements.push('ach_first'); pendingUnlocks.push({ type: 'achievement', data: ACHIEVEMENTS.find(a=>a.id==='ach_first'), title: '达成成就' }); }
      if (saveData.stats.bricks >= 500 && !saveData.achievements.includes('ach_brick_500')) { saveData.achievements.push('ach_brick_500'); pendingUnlocks.push({ type: 'achievement', data: ACHIEVEMENTS.find(a=>a.id==='ach_brick_500'), title: '达成成就' }); }
      if (saveData.stats.bricks >= 2000 && !saveData.achievements.includes('ach_brick_2000')) { saveData.achievements.push('ach_brick_2000'); pendingUnlocks.push({ type: 'achievement', data: ACHIEVEMENTS.find(a=>a.id==='ach_brick_2000'), title: '达成成就' }); }
      
      saveHigh(); saveProgress();

      if (pendingUnlocks.length > 0) {
        const order = { 'item': 1, 'term': 2, 'achievement': 3 };
        pendingUnlocks.sort((a, b) => {
          const typeA = a.type === 'card' ? a.data.type : 'achievement';
          const typeB = b.type === 'card' ? b.data.type : 'achievement';
          return order[typeA] - order[typeB];
        });
        showcaseIndex = 0;
        appState = 'unlock_showcase';
        sfxShowcaseAppear(pendingUnlocks[0]);
      } else {
        appState = 'levelclear';
        sfxLevelClear();
      }
    }
  }
}
function drawMenu() {
  drawBaseBackground(); drawAllStickers(); 
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
  ctx.font = 'bold 48px sans-serif'; ctx.fillText('二十四节气', W/2, 100); ctx.font = '24px sans-serif'; ctx.fillStyle = '#aaa'; ctx.fillText('打砖块', W/2, 140); 
  if (saveData.equippedTitle) { ctx.font = 'bold 16px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText(`【 ${saveData.equippedTitle} 】`, W/2, 170); }
  ctx.font = '20px sans-serif'; ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(20, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('设置', 60, 46); ctx.textAlign = 'left';
  
  const time = Date.now() / 1000; const pulse = (Math.sin(time * 2) + 1) / 2; const grad = ctx.createRadialGradient(W/2, 100, 10, W/2, 100, 300); grad.addColorStop(0, `rgba(255, 213, 79, ${0.15 + pulse * 0.1})`); grad.addColorStop(1, 'rgba(255, 213, 79, 0)'); ctx.fillStyle = grad; ctx.fillRect(0, 0, W, 400);
  
  ctx.textAlign = 'center'; ctx.font = '20px sans-serif';
  ctx.fillStyle = '#4fc3f7'; ctx.fillRect(W/2 - 100, 180, 200, 45); ctx.fillStyle = '#000'; ctx.fillText('普通模式', W/2, 208);
  ctx.fillStyle = '#ffb74d'; ctx.fillRect(W/2 - 100, 240, 200, 45); ctx.fillStyle = '#000'; ctx.fillText('卡牌模式', W/2, 268);
  ctx.fillStyle = '#81c784'; ctx.fillRect(W/2 - 100, 300, 200, 45); ctx.fillStyle = '#000'; ctx.fillText('卡牌图鉴', W/2, 328);
  ctx.fillStyle = '#ba68c8'; ctx.fillRect(W/2 - 100, 360, 200, 45); ctx.fillStyle = '#000'; ctx.fillText('节气抽卡', W/2, 388);
  ctx.fillStyle = '#f06292'; ctx.fillRect(W/2 - 100, 420, 200, 45); ctx.fillStyle = '#000'; ctx.fillText('贴纸工坊', W/2, 448);
  ctx.fillStyle = '#ffd54f'; ctx.fillRect(W/2 - 100, 480, 200, 45); ctx.fillStyle = '#000'; ctx.fillText('成就殿堂', W/2, 508);
  ctx.textAlign = 'left';
}

function drawSettings() {
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#333'; ctx.fillRect(20, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('返回', 60, 46);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 32px sans-serif'; ctx.fillText('设置与说明', W/2, 80); ctx.textAlign = 'left';
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#ddd'; ctx.fillText('【普通模式】', 50, 140); ctx.fillStyle = '#aaa'; ctx.font = '14px sans-serif'; ctx.fillText('· 传统打砖块，连击概率触发穿透。', 50, 170);
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#ffb74d'; ctx.fillText('【卡牌模式】', 50, 240); ctx.fillStyle = '#aaa'; ctx.font = '14px sans-serif'; ctx.fillText('· 砖块下压，触碰红线失败。', 50, 270); ctx.fillText('· 拾取道具可增益或减益。', 50, 295); ctx.fillText('· 攒满能量放大招清场。', 50, 320);
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#ba68c8'; ctx.fillText('【特殊砖块】', 50, 390); ctx.fillStyle = '#aaa'; ctx.font = '14px sans-serif'; ctx.fillText('· 冰冻砖：需击打2次。', 50, 420); ctx.fillText('· 爆炸砖：炸毁周围砖块。', 50, 445); ctx.fillText('· 锁砖：清空其他砖才消失。', 50, 470);
  ctx.fillStyle = '#e53935'; ctx.fillRect(W/2 - 100, H - 120, 200, 50); ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('清空存档数据', W/2, H - 88); ctx.textAlign = 'left';
}

function drawGacha() {
  // ★ 绘制抽卡背景
  if (gachaBgImg && gachaBgImg.complete && gachaBgImg.naturalWidth > 0) {
    const imgRatio = gachaBgImg.width / gachaBgImg.height;
    const canvasRatio = W / H;
    let drawW = W, drawH = H, drawX = 0, drawY = 0;
    if (imgRatio > canvasRatio) {
      drawW = H * imgRatio;
      drawX = (W - drawW) / 2;
    } else {
      drawH = W / imgRatio;
      drawY = (H - drawH) / 2;
    }
    ctx.drawImage(gachaBgImg, drawX, drawY, drawW, drawH);
    // 暗色遮罩，避免背景太花看不清按钮
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, W, H);
  } ctx.fillStyle = '#333'; ctx.fillRect(20, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('返回', 60, 46);
  ctx.fillStyle = '#ba68c8'; ctx.font = 'bold 36px sans-serif'; ctx.fillText('节气抽卡', W/2, 120);
  ctx.font = '18px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(`徽章: ${saveData.currency.badges} | 碎片: ${saveData.currency.fragments}`, W/2, 200);
  ctx.fillStyle = '#ffd54f'; ctx.fillRect(W/2 - 100, 300, 200, 50); ctx.fillStyle = '#000'; ctx.fillText('单抽 (10徽章)', W/2, 332);
  ctx.fillStyle = '#ff9800'; ctx.fillRect(W/2 - 100, 370, 200, 50); ctx.fillStyle = '#000'; ctx.fillText('十连 (90徽章)', W/2, 402);
  if (gachaMessage) { ctx.fillStyle = '#81c784'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(gachaMessage, W/2, 470); }
  ctx.textAlign = 'left';
}

function drawCollection() {
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H);
  const startX = (W - (5 * CARD_W + 4 * GRID_GAP)) / 2; const startY = 120 - collectionScrollY;
  for (let i = 0; i < ALL_CARDS.length; i++) {
    const card = ALL_CARDS[i]; const owned = saveData.cards.includes(card.id); const r = Math.floor(i / 5), c = i % 5;
    const x = startX + c * (CARD_W + GRID_GAP); const y = startY + r * COLLECTION_ITEM_H; 
    if (y > -CARD_H && y < H) { 
      if (owned) drawCardFront(card, x, y, CARD_W, CARD_H, true); 
      else drawCardBack(x, y, CARD_W, CARD_H); 
      ctx.fillStyle = owned ? '#fff' : '#555'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; 
      ctx.fillText(card.name, x + CARD_W/2, y + CARD_H + 16); 
    }
  }
  ctx.textAlign = 'left';
  if (ALL_CARDS.length > 15) { 
    const totalH = Math.ceil(ALL_CARDS.length / 5) * COLLECTION_ITEM_H; 
    const barH = Math.max(20, H * (H / totalH)); const barY = 100 + (H - 100 - barH) * (collectionScrollY / (totalH - H + 100)); 
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(W - 8, 100, 6, H - 100); 
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(W - 8, barY, 6, barH); 
  }
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, 100); ctx.fillStyle = '#333'; ctx.fillRect(20, 20, 80, 40); 
  ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('返回', 60, 46);
  ctx.fillStyle = '#81c784'; ctx.font = 'bold 32px sans-serif'; ctx.fillText('卡牌图鉴', W/2, 70); ctx.textAlign = 'left';
}

function drawCardDetail() {
  const card = ALL_CARDS[selectedCardIndex]; const owned = saveData.cards.includes(card.id);
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); 
  ctx.fillStyle = '#333'; ctx.fillRect(20, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('返回', 60, 46);
  const cw = 240, ch = 360; const cx = W/2 - cw/2, cy = 70;
  if (owned || card.id === 'card_back_gold' || card.id === 'card_back_ice') drawCardFront(card, cx, cy, cw, ch, true); 
  else { drawCardBack(cx, cy, cw, ch); ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(cx, cy, cw, ch); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.fillText('未解锁', cx + cw/2, cy + ch/2); }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 40px sans-serif'; ctx.fillText('<', 40, H/2 - 40); ctx.fillText('>', W - 40, H/2 - 40); ctx.textAlign = 'left';

  if (owned) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'; ctx.fillRect(30, cy + ch + 10, W - 60, 100);
    ctx.strokeStyle = '#444'; ctx.lineWidth = 1; ctx.strokeRect(30, cy + ch + 10, W - 60, 100);
    ctx.fillStyle = '#ddd'; ctx.font = '14px sans-serif';
    const maxWidth = W - 80; let line = ''; let ty = cy + ch + 35;
    const descStr = card.desc || '这是一张神秘的卡牌...';
    for (let n = 0; n < descStr.length; n++) {
      const char = descStr[n]; if (char === '\\n') { ctx.fillText(line, 40, ty); line = ''; ty += 22; continue; }
      const testLine = line + char; if (ctx.measureText(testLine).width > maxWidth && n > 0) { ctx.fillText(line, 40, ty); line = char; ty += 22; } else { line = testLine; }
    }
    ctx.fillText(line, 40, ty);

    let btnY = H - 70;
    if (card.type === 'back' || card.type === 'buff') {
      const isEquipped = saveData.equippedBack === card.id || saveData.equippedBuff === card.id;
      ctx.fillStyle = isEquipped ? '#4caf50' : '#ba68c8'; ctx.fillRect(W/2 - 100, btnY, 200, 40); 
      ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(isEquipped ? '已装备' : '点击装备', W/2, btnY + 26); btnY -= 50;
    } else if (card.type === 'special') { 
      ctx.fillStyle = '#ba68c8'; ctx.fillRect(W/2 - 100, btnY, 200, 40); 
      ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('进入特殊挑战', W/2, btnY + 26); btnY -= 50;
    }
    const isBg = saveData.menuBgCard === card.id; 
    ctx.fillStyle = isBg ? '#4caf50' : '#4fc3f7'; ctx.fillRect(W/2 - 100, btnY, 200, 40); 
    ctx.fillStyle = isBg ? '#fff' : '#000'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(isBg ? '当前主菜单壁纸' : '设为壁纸', W/2, btnY + 26);
  }
  ctx.textAlign = 'left';
}

function drawStickers() {
  drawBaseBackground(); drawAllStickers(); 
  if (selectedStickerIndex !== -1 && selectedStickerIndex < saveData.stickers.length) {
    const s = saveData.stickers[selectedStickerIndex];
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rotation || 0); ctx.scale(s.scale, s.scale);
    ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.strokeRect(-25, -30, 50, 60); ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, H - 120, W, 120);
  const unlockedCards = ALL_CARDS.filter(c => saveData.cards.includes(c.id) && c.type !== 'back' && c.type !== 'special');
  const availableSymbols = SYMBOL_STICKERS.filter(sym => { if (sym.id === 'sym_crown') return saveData.achievements.includes('ach_brick_2000'); return true; });
  const allStickers = [...availableSymbols, ...unlockedCards];
  ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('点击添加 | 拖拽移动 | 滚轮缩放 | Shift滚轮旋转 | Delete删除', 10, H - 105);
  const maxPage = Math.ceil(allStickers.length / 8) - 1;
  if (stickerPage > maxPage) stickerPage = Math.max(0, maxPage);
  if (stickerPage < 0) stickerPage = 0;
  const startIndex = stickerPage * 8;
  for (let i = 0; i < 8; i++) {
    const idx = startIndex + i; if (idx >= allStickers.length) break;
    const item = allStickers[idx]; const x = 30 + i * 55; const y = H - 50; 
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x - 20, y - 20, 40, 40); 
    if (item.id.startsWith('sym_')) drawSymbolSticker(item.id, x, y, 0.8);
    else drawStickerIcon(item, x, y, 0.6); 
  }
  if (stickerPage > 0) { ctx.fillStyle = '#fff'; ctx.font = 'bold 24px sans-serif'; ctx.fillText('<', 5, H - 40); }
  if (stickerPage < maxPage) { ctx.fillStyle = '#fff'; ctx.font = 'bold 24px sans-serif'; ctx.fillText('>', W - 20, H - 40); }
  ctx.fillStyle = '#4caf50'; ctx.fillRect(W - 100, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('保存', W - 60, 46); 
  ctx.fillStyle = '#e53935'; ctx.fillRect(W - 200, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.fillText('清空', W - 160, 46);
  ctx.fillStyle = '#2196f3'; ctx.fillRect(W - 300, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.fillText('换背景', W - 260, 46); 
  ctx.textAlign = 'left';
}

function drawAchievements() {
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H);
  
  const totalH = ACHIEVEMENTS.length * ACHIEVEMENT_ITEM_H + 60;
  const maxScroll = Math.max(0, totalH - (H - 120));
  if (achievementScrollY < 0) achievementScrollY = 0;
  if (achievementScrollY > maxScroll) achievementScrollY = maxScroll;

  let startY = 120 - achievementScrollY;
  for (const ach of ACHIEVEMENTS) {
    if (startY > 80 && startY < H) {
      const isClaimed = saveData.achievements.includes(ach.id);
      let current = 0;
      if (ach.type === 'brick') current = saveData.stats.bricks;
      else if (ach.type === 'gacha') current = saveData.stats.gachaCount;
      else if (ach.type === 'clear') current = saveData.stats.clears;
      else if (ach.type === 'event') current = isClaimed ? 1 : 0;
      
      const isCompleted = (current >= ach.target);
      ctx.fillStyle = isClaimed ? 'rgba(255, 213, 79, 0.1)' : (isCompleted ? 'rgba(76, 175, 80, 0.2)' : '#222'); 
      ctx.fillRect(50, startY, W - 100, 80);
      ctx.strokeStyle = isClaimed ? '#ffd54f' : (isCompleted ? '#4caf50' : '#444'); ctx.lineWidth = 2; ctx.strokeRect(50, startY, W - 100, 80);
      
      ctx.textAlign = 'left';
      ctx.fillStyle = isClaimed ? '#aaa' : '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(ach.name, 70, startY + 25);
      
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd54f'; ctx.font = '12px sans-serif'; 
      let rewardText = `奖励: ${ach.reward}`; 
      if (ach.specialName) rewardText += ` + ${ach.specialName}`; 
      ctx.fillText(rewardText, W - 65, startY + 25);
      ctx.textAlign = 'left';

      if (ach.type !== 'event') {
        ctx.fillStyle = '#555'; ctx.fillRect(70, startY + 40, 200, 10);
        ctx.fillStyle = isCompleted ? '#4caf50' : '#4fc3f7'; ctx.fillRect(70, startY + 40, 200 * Math.min(1, current / ach.target), 10);
        ctx.fillStyle = '#aaa'; ctx.font = '12px sans-serif'; ctx.fillText(`${current} / ${ach.target}`, 280, startY + 50);
      } else {
        ctx.fillStyle = '#aaa'; ctx.font = '14px sans-serif'; ctx.fillText(ach.desc, 70, startY + 50);
      }
      if (!isClaimed && isCompleted) {
        ctx.fillStyle = '#4caf50'; ctx.fillRect(W - 120, startY + 15, 60, 30);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('领取', W - 90, startY + 35); ctx.textAlign = 'left';
      } else if (isClaimed) {
        ctx.fillStyle = '#555'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'right'; ctx.fillText('✔', W - 70, startY + 45); ctx.textAlign = 'left';
      }
    }
    startY += ACHIEVEMENT_ITEM_H;
  }

  if (maxScroll > 0) {
    const viewH = H - 120;
    const barH = Math.max(30, viewH * (viewH / totalH));
    const barY = 120 + (viewH - barH) * (achievementScrollY / maxScroll);
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(W - 8, 120, 6, viewH);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(W - 8, barY, 6, barH);
  }

  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, 110); 
  ctx.fillStyle = '#333'; ctx.fillRect(20, 20, 80, 40); 
  ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('返回', 60, 46);
  ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 32px sans-serif'; ctx.fillText('成就殿堂', W/2, 80); 
  ctx.textAlign = 'left';
}

function drawSelect() {
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); 
  ctx.fillStyle = mode === 'classic' ? '#4fc3f7' : '#ffb74d'; ctx.textAlign = 'center'; ctx.font = 'bold 28px sans-serif'; 
  ctx.fillText(mode === 'classic' ? '普通模式 · 选择关卡' : '卡牌模式 · 选择关卡', W/2, 80);
  ctx.fillStyle = '#333'; ctx.fillRect(20, 20, 80, 40); ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.fillText(isFromPause ? '回暂停' : '返回', 60, 46);
  
  for (let r = 0; r < GRID_ROWS; r++) for (let c = 0; c < GRID_COLS; c++) {
    const n = r * GRID_COLS + c + 1; if (n > TOTAL_LEVELS) continue;
    const x = GRID_START_X + c * (CARD_W + GRID_GAP), y = GRID_START_Y + r * (CARD_H + GRID_GAP);
    ctx.fillStyle = mode === 'classic' ? '#4fc3f7' : '#ffb74d'; ctx.fillRect(x, y, CARD_W, CARD_H);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x, y, CARD_W, CARD_H);
    ctx.fillStyle = '#000'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(n, x + CARD_W/2, y + 35); 
    ctx.font = '12px sans-serif'; 
    if (mode === 'classic') ctx.fillText(`第 ${n} 关`, x + CARD_W/2, y + 75);
    else ctx.fillText(getLevelConfig(n).name, x + CARD_W/2, y + 75);
  }
  ctx.textAlign = 'left';
}

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, bgConfig.c2); g.addColorStop(1, bgConfig.c1); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const t = bgTime, type = bgConfig.type;
  if (type === 'stars' || type === 'sparkle') { for (const d of bgDots) { ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * d.speed + d.phase)); ctx.fillStyle = type === 'sparkle' ? '#fff59d' : '#ffffff'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
  else if (type === 'snow') { for (const d of bgDots) { const y = (d.y + t * 20 * d.speed) % H; ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(d.x, y, d.r, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
  else if (type === 'rain') { for (const d of bgDots) { const y = (d.y + t * 80 * d.speed) % H; ctx.globalAlpha = 0.35; ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(d.x, y); ctx.lineTo(d.x - 2, y + 10); ctx.stroke(); } ctx.globalAlpha = 1; }
  else if (type === 'petals') { for (const d of bgDots) { const x = (d.x + Math.sin(t * d.speed + d.phase) * 20 + W) % W; const y = (d.y + t * 15 * d.speed) % H; ctx.globalAlpha = 0.4; ctx.fillStyle = skin.particle; ctx.beginPath(); ctx.ellipse(x, y, d.r * 1.5, d.r * 0.8, d.phase, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
  else if (type === 'sun') { const cx = W / 2, cy = H * 0.3; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * 0.1; ctx.globalAlpha = 0.06; ctx.fillStyle = skin.ball; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, Math.max(W, H), a, a + 0.15); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = 1; }
}

function drawBall(ball) {
  const { x, y, r } = ball; ctx.save(); ctx.translate(x, y);
  if (ball.power || activeBuffs.pierce > 0) { const glowColor = activeBuffs.pierce > 0 ? '#ff8a65' : skin.ball; const glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.4); glow.addColorStop(0, glowColor + 'cc'); glow.addColorStop(0.45, glowColor + '66'); glow.addColorStop(1, glowColor + '00'); ctx.beginPath(); ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill(); }
  const style = skin.style;
  if (style === 'petal') { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = skin.ball; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.38, r * 0.22, a, 0, Math.PI * 2); ctx.fill(); } ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fillStyle = '#ffeb3b'; ctx.fill(); }
  else if (style === 'sun') { const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, skin.ball); g.addColorStop(1, '#ff8f00'); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = skin.ball; ctx.lineWidth = 1.5; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6); ctx.stroke(); } }
  else if (style === 'leaf') { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = skin.ball; ctx.fill(); ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.7); ctx.lineTo(r * 0.7, -r * 0.7); ctx.stroke(); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(i * r * 0.6, -r * 0.4 + i * r * 0.2); ctx.stroke(); } }
  else if (style === 'drop') { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = skin.ball; ctx.fill(); ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.3, r * 0.3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill(); }
  else if (style === 'snow') { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = skin.ball; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); ctx.stroke(); const bx = Math.cos(a) * r * 0.6, by = Math.sin(a) * r * 0.6; for (const da of [-0.5, 0.5]) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + da) * r * 0.3, by + Math.sin(a + da) * r * 0.3); ctx.stroke(); } } }
  else { const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(1, skin.ball); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const rr = i % 2 === 0 ? r * 1.5 : r * 0.7; const px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); ctx.stroke(); }
  ctx.restore();
}

function drawPaddle() {
  const px = paddle.x - paddle.w / 2, py = paddle.y, style = skin.style;
  if (activeBuffs.shield > 0) { ctx.fillStyle = 'rgba(186, 104, 200, 0.4)'; ctx.beginPath(); ctx.roundRect(px - 5, py - 5, paddle.w + 10, paddle.h + 10, 8); ctx.fill(); }
  if (style === 'petal') { ctx.fillStyle = skin.paddle; ctx.fillRect(px, py, paddle.w, paddle.h); ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 1.5; for (let i = 1; i < 4; i++) { const x = px + (paddle.w / 4) * i; ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x, py + paddle.h); ctx.stroke(); } }
  else if (style === 'sun') { const g = ctx.createLinearGradient(px, 0, px + paddle.w, 0); g.addColorStop(0, '#ff7043'); g.addColorStop(0.5, skin.paddle); g.addColorStop(1, '#ff7043'); ctx.fillStyle = g; ctx.fillRect(px, py, paddle.w, paddle.h); }
  else if (style === 'leaf') { ctx.fillStyle = skin.paddle; ctx.fillRect(px, py, paddle.w, paddle.h); ctx.strokeStyle = 'rgba(93,64,55,0.5)'; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { const y = py + (paddle.h / 6) * i; ctx.beginPath(); ctx.moveTo(px + 4, y); ctx.lineTo(px + paddle.w - 4, y); ctx.stroke(); } }
  else if (style === 'drop') { ctx.fillStyle = skin.paddle; ctx.fillRect(px, py, paddle.w, paddle.h); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(px + paddle.w * 0.3, py + paddle.h * 0.4, paddle.w * 0.15, paddle.h * 0.25, 0, 0, Math.PI * 2); ctx.fill(); }
  else if (style === 'snow') { ctx.fillStyle = skin.paddle; ctx.fillRect(px, py, paddle.w, paddle.h); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(px, py, paddle.w, paddle.h / 3); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; for (let i = 0; i < 5; i++) { const x = px + 10 + i * ((paddle.w - 20) / 4); ctx.beginPath(); ctx.moveTo(x - 4, py + paddle.h * 0.6); ctx.lineTo(x, py + paddle.h * 0.3); ctx.lineTo(x + 4, py + paddle.h * 0.6); ctx.stroke(); } }
  else { const g = ctx.createLinearGradient(px, 0, px + paddle.w, 0); g.addColorStop(0, '#7e57c2'); g.addColorStop(0.5, skin.paddle); g.addColorStop(1, '#7e57c2'); ctx.fillStyle = g; ctx.fillRect(px, py, paddle.w, paddle.h); ctx.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * (paddle.w - 16) / 4, py + 3, 3, paddle.h - 6); }
}

function drawBrick(b) {
  ctx.fillStyle = b.color; ctx.fillRect(b.x, b.y, b.w, b.h); const style = skin.style, x = b.x, y = b.y, w = b.w, h = b.h; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (b.type === 'ice') { ctx.fillStyle = b.hp === 2 ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.8)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x+2, y+2, w-4, h-4); } 
  else if (b.type === 'explosive') { ctx.fillStyle = '#ff5252'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('爆', x+w/2, y+16); } 
  else if (b.type === 'lock') { ctx.fillStyle = '#757575'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#bdbdbd'; ctx.lineWidth = 2; ctx.strokeRect(x+4, y+4, w-8, h-8); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('锁', x+w/2, y+15); } 
  else { if (style === 'petal') { ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 3; i++) { const px = x + 10 + i * (w - 20) / 2, py = y + h / 2; ctx.beginPath(); ctx.ellipse(px, py, 4, 2.5, 0.6, 0, Math.PI * 2); ctx.fill(); } }
  else if (style === 'sun') { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const px = x + 8 + i * (w - 16) / 3; ctx.beginPath(); ctx.moveTo(px, y + h - 3); ctx.lineTo(px, y + 5); ctx.stroke(); } }
  else if (style === 'leaf') { ctx.strokeStyle = 'rgba(93,64,55,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 4, y + h - 4); ctx.lineTo(x + w - 4, y + 4); ctx.stroke(); for (let i = 1; i < 4; i++) { const t = i / 4, px = x + 4 + (w - 8) * t, py = y + h - 4 - (h - 8) * t; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 6, py - 2); ctx.moveTo(px, py); ctx.lineTo(px + 2, py - 6); ctx.stroke(); } }
  else if (style === 'drop') { ctx.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 2; i++) { const px = x + 10 + i * (w - 20), py = y + h / 2; ctx.beginPath(); ctx.ellipse(px, py, 2.5, 4, 0, 0, Math.PI * 2); ctx.fill(); } }
  else if (style === 'snow') { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; for (let i = 0; i < 2; i++) { const px = x + 12 + i * (w - 24), py = y + h / 2; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * 4, py - Math.sin(a) * 4); ctx.lineTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4); ctx.stroke(); } } }
  else { ctx.fillStyle = 'rgba(255,255,255,0.4)'; const px = x + w / 2, py = y + h / 2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const rr = i % 2 === 0 ? 6 : 3; const sx = px + Math.cos(a) * rr, sy = py + Math.sin(a) * rr; if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); } ctx.closePath(); ctx.fill(); } }
  ctx.restore(); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, w, 4);
}

function drawShowcase() {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'; ctx.fillRect(0, 0, W, H);
  if (pendingUnlocks.length === 0) return;
  const current = pendingUnlocks[showcaseIndex];
  if (!current || !current.data) return;

  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 24px sans-serif';
  ctx.fillText(current.title, W/2, 80);

  const time = Date.now() / 1000; 
  const pulse = (Math.sin(time * 4) + 1) / 2; 

  ctx.save();
  ctx.translate(W/2, 330);
  ctx.rotate(time * 0.6);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    const grad = ctx.createLinearGradient(0, 0, 0, 350);
    grad.addColorStop(0, `rgba(255, 215, 0, ${0.1 + pulse * 0.15})`);
    grad.addColorStop(1, 'rgba(255, 215, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, 350); ctx.lineTo(30, 350); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over'; 

  if (current.type === 'card') {
    const cw = 240, ch = 360; const cx = W/2 - cw/2, cy = 120;
    const glow = ctx.createRadialGradient(W/2, cy + ch/2, 10, W/2, cy + ch/2, 200);
    glow.addColorStop(0, `rgba(255, 235, 59, ${0.4 + pulse * 0.3})`); glow.addColorStop(1, 'rgba(255, 235, 59, 0)');
    ctx.fillStyle = glow; ctx.fillRect(W/2 - 250, cy - 150, 500, 700);

    drawCardFront(current.data, cx, cy, cw, ch, true);
    
    const card = current.data;
    const textY = cy + ch + 35;
    ctx.textAlign = 'center';
    let rarityColor = '#9e9e9e';
    if (card.rarity === 'R') rarityColor = '#4fc3f7';
    if (card.rarity === 'SR') rarityColor = '#ba68c8';
    if (card.rarity === 'SSR') rarityColor = '#ffd54f';

    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.fillText(card.name, W/2, textY);
    ctx.fillStyle = rarityColor; ctx.font = 'bold 14px sans-serif'; ctx.fillText(`【${card.rarity}】`, W/2, textY + 22);

    ctx.fillStyle = '#ccc'; ctx.font = '14px sans-serif';
    const descStr = card.desc || '';
    const maxWidth = W - 100; let line = ''; let ty = textY + 48;
    for (let n = 0; n < descStr.length; n++) {
      const char = descStr[n];
      if (char === '\\n') { ctx.fillText(line, W/2, ty); line = ''; ty += 20; continue; }
      const testLine = line + char;
      if (ctx.measureText(testLine).width > maxWidth && n > 0) {
        ctx.fillText(line, W/2, ty); line = char; ty += 20;
        if (ty > H - 80) break;
      } else { line = testLine; }
    }
    if (line && ty <= H - 80) ctx.fillText(line, W/2, ty);

    ctx.fillStyle = '#aaa'; ctx.font = '16px sans-serif';
    ctx.fillText(`点击屏幕继续 (${showcaseIndex + 1}/${pendingUnlocks.length})`, W/2, H - 35);
  } 
  else if (current.type === 'achievement') {
    const bw = 300, bh = 200; const bx = W/2 - bw/2, by = 200;
    ctx.fillStyle = 'rgba(255, 213, 79, 0.15)'; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4; ctx.strokeRect(bx, by, bw, bh);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]); ctx.strokeRect(bx + 6, by + 6, bw - 12, bh - 12); ctx.setLineDash([]);

    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(W/2, by + 55, 28, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.font = 'bold 24px sans-serif'; ctx.fillText('🏆', W/2, by + 63);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.fillText(current.data.name, W/2, by + 115);
    ctx.fillStyle = '#aaa'; ctx.font = '16px sans-serif'; ctx.fillText(current.data.desc, W/2, by + 150);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 16px sans-serif'; ctx.fillText(`奖励: ${current.data.reward}`, W/2, by + 180);
    ctx.fillStyle = '#aaa'; ctx.font = '16px sans-serif'; ctx.fillText(`点击屏幕继续 (${showcaseIndex + 1}/${pendingUnlocks.length})`, W/2, H - 35);
  }
  ctx.textAlign = 'left';
}
function draw() {
  if (appState === 'menu') { drawMenu(); return; }
  if (appState === 'settings') { drawSettings(); return; }
  if (appState === 'select') { drawSelect(); return; }
  if (appState === 'gacha') { 
    drawGacha(); 
    if (gachaAnim.active) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, W, H); const t = gachaAnim.timer;
      if (t < 30) { ctx.fillStyle = `rgba(255, 215, 0, ${Math.random() * 0.5})`; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('召唤中...', W/2, H/2); } 
      else {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(gachaMessage, W/2, 60);
        const scale = Math.min(1, (t - 30) / 15); ctx.save(); ctx.translate(W/2, H/2); ctx.scale(scale, scale);
        if (gachaAnim.results.length === 1) { const res = gachaAnim.results[0]; if (!res.isRepeat) drawCardFront(res.card, -100, -140, 200, 280, true); else { ctx.fillStyle = '#555'; ctx.fillRect(-100, -140, 200, 280); ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('重复卡牌', 0, 0); } } 
        else { for (let i = 0; i < gachaAnim.results.length; i++) { const res = gachaAnim.results[i]; const row = Math.floor(i / 5), col = i % 5; const x = -220 + col * 90; const y = -110 + row * 130; if (!res.isRepeat) drawCardFront(res.card, x, y, 80, 110, true); else { ctx.fillStyle = '#333'; ctx.fillRect(x, y, 80, 110); ctx.fillStyle = '#777'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('重复', x+40, y+55); } ctx.fillStyle = res.card.rarity === 'SSR' ? '#ffd54f' : (res.card.rarity === 'SR' ? '#ba68c8' : '#fff'); ctx.font = '12px sans-serif'; ctx.fillText(res.card.rarity, x+40, y+125); } }
        ctx.restore(); if (gachaAnim.timer > 60) { ctx.fillStyle = '#aaa'; ctx.font = '16px sans-serif'; ctx.fillText('点击任意处继续', W/2, H - 60); }
      }
      ctx.textAlign = 'left'; return;
    }
    return; 
  }
  if (appState === 'collection') { drawCollection(); return; }
  if (appState === 'card_detail') { drawCardDetail(); return; }
  if (appState === 'stickers') { drawStickers(); return; }
  if (appState === 'achievements') { drawAchievements(); return; }

  ctx.save(); if (shakeTime > 0) { const s = shakeTime * 0.6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
  drawBackground();
  if (mode === 'card') { ctx.strokeStyle = 'rgba(255, 82, 82, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(0, DEATH_LINE_Y); ctx.lineTo(W, DEATH_LINE_Y); ctx.stroke(); ctx.setLineDash([]); }
  for (const b of bricks) { if (b.alive) drawBrick(b); }
  for (const ball of balls) drawBall(ball);
  drawPaddle();
  for (const item of fallingItems) { ctx.fillStyle = item.color; ctx.beginPath(); ctx.arc(item.x, item.y, 12, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.type.id[0].toUpperCase(), item.x, item.y); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; }
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); } ctx.globalAlpha = 1;
  for (const e of explosions) { ctx.globalAlpha = Math.max(0, e.life) * 0.8; ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = Math.max(0, e.life) * 0.4; ctx.strokeStyle = '#ff7043'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.7, 0, Math.PI * 2); ctx.stroke(); } ctx.globalAlpha = 1;
  for (const f of floaters) { ctx.globalAlpha = Math.max(0, f.life); ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y); } ctx.globalAlpha = 1; 
  
  ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('分数: ' + score, 10, 24); ctx.textAlign = 'center'; ctx.fillText('最高: ' + saveData[mode].highScore, W / 2, 24); ctx.textAlign = 'right'; ctx.fillText('生命: ' + lives, W - 100, 24);
  if (appState === 'playing') { ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(W - 80, 10, 70, 30); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '14px sans-serif'; ctx.fillText('暂停', W - 45, 30); }
  if (mode === 'card') { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(W - 100, H - 80, 80, 40); ctx.fillStyle = energy >= MAX_ENERGY ? '#ffeb3b' : '#555'; ctx.fillRect(W - 100, H - 80, 80 * (energy/MAX_ENERGY), 40); ctx.fillStyle = energy >= MAX_ENERGY ? '#000' : '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`万象清场`, W - 60, H - 60); ctx.fillText(`${ultimateUses}/2`, W - 60, H - 48); }
  if (window.madnessTimer !== undefined && window.madnessTimer > 0) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W/2 - 80, 40, 160, 40); ctx.fillStyle = '#ff5252'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${(window.madnessTimer / 60).toFixed(1)}s`, W/2, 68); }
  let buffY = 44; ctx.textAlign = 'left'; ctx.font = '12px sans-serif';
  if (saveData.equippedBuff !== 'none') { const buffCard = ALL_CARDS.find(c => c.id === saveData.equippedBuff); if (buffCard) { ctx.fillStyle = '#81c784'; ctx.fillText(`装备: ${buffCard.name}`, 10, 44); buffY += 16; } }
  for (let k in activeBuffs) { if (activeBuffs[k] > 0) { let found = BUFF_TYPES.find(b => b.id === k) || DEBUFF_TYPES.find(b => b.id === k); if (found) { ctx.fillStyle = found.color; ctx.fillText(`${found.name}: ${activeBuffs[k].toFixed(1)}s`, 10, buffY); buffY += 16; } } }
  ctx.textAlign = 'center'; ctx.font = '14px sans-serif'; ctx.fillStyle = '#ddd';
  if (isSpecialLevel) { ctx.fillStyle = '#ff5252'; ctx.font = 'bold 16px sans-serif'; ctx.fillText(specialLevelName, W / 2, H - 12); } else { ctx.fillText(`第 ${currentLevel} 关 · ${getLevelConfig(currentLevel).name}`, W / 2, H - 12); }
  ctx.textAlign = 'left'; ctx.restore();

  if (appState === 'paused') { ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 36px sans-serif'; ctx.fillText('游戏暂停', W/2, H/2 - 120); ctx.fillStyle = '#4fc3f7'; ctx.fillRect(W/2 - 100, H/2 - 60, 200, 45); ctx.fillStyle = '#000'; ctx.font = '18px sans-serif'; ctx.fillText('继续游戏', W/2, H/2 - 30); ctx.fillStyle = '#333'; ctx.fillRect(W/2 - 100, H/2 + 0, 200, 45); ctx.fillStyle = '#fff'; ctx.fillText('重新选关', W/2, H/2 + 30); ctx.fillStyle = '#333'; ctx.fillRect(W/2 - 100, H/2 + 60, 200, 45); ctx.fillStyle = '#fff'; ctx.fillText('返回主菜单', W/2, H/2 + 90); ctx.textAlign = 'left'; }
  else if (appState === 'levelclear' || appState === 'unlock_showcase') { 
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, W, H); 
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 36px sans-serif'; ctx.fillStyle = '#4fc3f7'; ctx.fillText('过关！', W / 2, H / 2 - 40); 
    ctx.font = '20px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('本关得分: ' + score, W / 2, H / 2 + 10); 
    if (mode === 'card') { ctx.font = '16px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText('获得 5 碎片, 1 徽章', W / 2, H / 2 + 40); } 
    if (currentLevel < TOTAL_LEVELS) { ctx.fillStyle = '#4fc3f7'; ctx.fillRect(W/2 - 110, H/2 + 60, 100, 44); ctx.fillStyle = '#000'; ctx.font = '16px sans-serif'; ctx.fillText('下一关', W/2 - 60, H/2 + 88); } 
    else { ctx.fillStyle = '#aaa'; ctx.fillRect(W/2 - 110, H/2 + 60, 100, 44); ctx.fillStyle = '#fff'; ctx.fillText('查看结局', W/2 - 60, H/2 + 88); } 
    ctx.fillStyle = '#333'; ctx.fillRect(W/2 + 10, H/2 + 60, 100, 44); ctx.fillStyle = '#fff'; ctx.fillText('主菜单', W/2 + 60, H/2 + 88); 
    ctx.textAlign = 'left'; 
  }
  else if (appState === 'over' || appState === 'win') { ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 40px sans-serif'; ctx.fillStyle = '#ef5350'; ctx.fillText(appState === 'win' ? '全通关！' : '游戏结束', W / 2, H / 2 - 40); ctx.font = '20px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('最终分数: ' + score, W / 2, H / 2 + 10); ctx.fillStyle = '#4fc3f7'; ctx.fillRect(W/2 - 110, H/2 + 120, 100, 44); ctx.fillStyle = '#000'; ctx.font = '16px sans-serif'; ctx.fillText('重新挑战', W/2 - 60, H/2 + 148); ctx.fillStyle = '#333'; ctx.fillRect(W/2 + 10, H/2 + 120, 100, 44); ctx.fillStyle = '#fff'; ctx.fillText('主菜单', W/2 + 60, H/2 + 148); ctx.textAlign = 'left'; }

  if (flashAlpha > 0) { ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`; ctx.fillRect(0, 0, W, H); }

  if (appState === 'unlock_showcase') { drawShowcase(); }
}

function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) { const nearestX = Math.max(rx, Math.min(cx, rx + rw)), nearestY = Math.max(ry, Math.min(cy, ry + rh)); const dx = cx - nearestX, dy = cy - nearestY; return dx * dx + dy * dy <= cr * cr; }
let audioCtx = null;
function beep(freq, duration, type = 'square', volume = 0.08) { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(); osc.type = type; osc.frequency.value = freq; gain.gain.value = volume; osc.connect(gain); gain.connect(audioCtx.destination); const now = audioCtx.currentTime; osc.start(now); gain.gain.exponentialRampToValueAtTime(0.0001, now + duration); osc.stop(now + duration); }

function sfxShowcaseAppear(item) {
  if (!item || !item.data) return;
  if (item.type === 'achievement') {
    beep(523, 0.12, 'triangle', 0.12);
    setTimeout(() => beep(659, 0.12, 'triangle', 0.12), 100);
    setTimeout(() => beep(784, 0.15, 'triangle', 0.12), 200);
    setTimeout(() => beep(1046, 0.35, 'sine', 0.15), 320);
  } else {
    const rarity = item.data.rarity;
    if (rarity === 'SSR') {
      beep(523, 0.1, 'sine', 0.12);
      setTimeout(() => beep(659, 0.1, 'sine', 0.12), 80);
      setTimeout(() => beep(784, 0.1, 'sine', 0.12), 160);
      setTimeout(() => beep(1046, 0.1, 'sine', 0.12), 240);
      setTimeout(() => beep(1318, 0.4, 'triangle', 0.15), 320);
    } else if (rarity === 'SR') {
      beep(587, 0.1, 'sine', 0.1);
      setTimeout(() => beep(880, 0.25, 'triangle', 0.12), 90);
    } else {
      beep(660, 0.1, 'sine', 0.1);
      setTimeout(() => beep(880, 0.2, 'sine', 0.1), 80);
    }
  }
}

function sfxLevelClear() {
  beep(523.25, 0.12, 'square', 0.08);
  setTimeout(() => beep(659.25, 0.12, 'square', 0.08), 110);
  setTimeout(() => beep(783.99, 0.12, 'square', 0.08), 220);
  setTimeout(() => beep(1046.50, 0.35, 'sine', 0.12), 330);
  setTimeout(() => beep(783.99, 0.2, 'sine', 0.08), 380);
}

const oldSpawnFX = spawnBrickFX;
spawnBrickFX = function(x, y, color) { oldSpawnFX(x, y, color); if (mode === 'card') { brickDestroyCount++; if (brickDestroyCount >= 8) { brickDestroyCount = 0; let isBuff = Math.random() < 0.7; if (currentLevel <= 6) isBuff = true; if (isBuff) fallingItems.push({ x: x, y: y, type: BUFF_TYPES[Math.floor(Math.random() * BUFF_TYPES.length)] }); else fallingItems.push({ x: x, y: y, type: DEBUFF_TYPES[Math.floor(Math.random() * DEBUFF_TYPES.length)] }); } } }
function spawnBrickFX(x, y, color) { for (let i = 0; i < 8; i++) { const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3; particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color, size: 2 + Math.random() * 3 }); } floaters.push({ x, y, text: '+10', life: 1 }); }
function explodeBricks(sourceBrick) { currentExplodeCount++; if (currentExplodeCount >= 10 && !saveData.achievements.includes('ach_explode')) { saveData.achievements.push('ach_explode'); const ach = ACHIEVEMENTS.find(a=>a.id==='ach_explode'); if(ach) pendingUnlocks.push({ type: 'achievement', data: ach, title: '达成成就' }); saveProgress(); } const cx = sourceBrick.x + sourceBrick.w / 2, cy = sourceBrick.y + sourceBrick.h / 2; explosions.push({ x: cx, y: cy, r: 10, maxR: 90, life: 1 }); shakeTime = 12; for (let i = 0; i < 24; i++) { const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5; particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: Math.random() < 0.5 ? '#ffeb3b' : '#ff7043', size: 3 + Math.random() * 4 }); } const neighbors = []; for (const b of bricks) { if (!b.alive || b === sourceBrick) continue; const bcx = b.x + b.w / 2, bcy = b.y + b.h / 2, dx = Math.abs(bcx - cx), dy = Math.abs(bcy - cy); const isUpDown = dy < sourceBrick.h / 2 && dx < sourceBrick.w + 6, isLeftRight = dx < sourceBrick.w / 2 && dy < sourceBrick.h + 6, isDiagonal = dx < sourceBrick.w + 6 && dy < sourceBrick.h + 6 && dx > sourceBrick.w / 2 && dy > sourceBrick.h / 2; if (isUpDown || isLeftRight) neighbors.push(b); else if (isDiagonal && Math.random() < 0.5) neighbors.push(b); } for (const b of neighbors) { b.alive = false; saveData.stats.bricks++; score += 10; spawnBrickFX(b.x + b.w / 2, b.y + b.h / 2, skin.particle); } beep(200, 0.3, 'sawtooth', 0.1); const r = Math.random(); let count = 0; if (r < 0.5) count = 1; else if (r < 0.7) count = 2; for (let k = 0; k < count; k++) { const angle = (Math.random() * 0.8 - 0.4) + (-Math.PI / 2); balls.push(createBall(cx, cy, SPEED, angle, 120)); } }

const handleMove = (e) => { 
  const { mx, my } = getPos(e); 
  if (appState === 'stickers' && draggingStickerIndex !== -1) { 
    saveData.stickers[draggingStickerIndex].x = mx - dragOffsetX; saveData.stickers[draggingStickerIndex].y = my - dragOffsetY; 
  } else if (appState === 'playing') { 
    let targetX = mx; if (activeBuffs.reverse > 0) targetX = W - targetX; paddle.targetX = targetX; 
  } else if (appState === 'collection' && isDraggingCollection) {
    collectionScrollY = dragStartScroll + (dragStartY - my);
    const maxScroll = Math.max(0, Math.ceil(ALL_CARDS.length / 5) * COLLECTION_ITEM_H - H + 150);
    if (collectionScrollY < 0) collectionScrollY = 0;
    if (collectionScrollY > maxScroll) collectionScrollY = maxScroll;
  } else if (appState === 'achievements' && isDraggingAchievements) {
    achievementScrollY = dragStartScroll + (dragStartY - my);
    const totalH = ACHIEVEMENTS.length * ACHIEVEMENT_ITEM_H + 60;
    const maxScroll = Math.max(0, totalH - (H - 120));
    if (achievementScrollY < 0) achievementScrollY = 0;
    if (achievementScrollY > maxScroll) achievementScrollY = maxScroll;
  }
};
const handleDown = (e) => { 
  const { mx, my } = getPos(e); startX = mx; startY = my; 
  if (appState === 'stickers') { 
    let found = false;
    for (let i = saveData.stickers.length - 1; i >= 0; i--) { 
      const s = saveData.stickers[i]; 
      if (Math.hypot(mx - s.x, my - s.y) < 30 * s.scale) { 
        draggingStickerIndex = i; selectedStickerIndex = i; dragOffsetX = mx - s.x; dragOffsetY = my - s.y; 
        const item = saveData.stickers.splice(i, 1)[0]; saveData.stickers.push(item); draggingStickerIndex = saveData.stickers.length - 1; selectedStickerIndex = draggingStickerIndex;
        found = true; break; 
      } 
    } 
    if (!found) selectedStickerIndex = -1;
  } else if (appState === 'collection') { 
    isDraggingCollection = true; dragStartY = my; dragStartScroll = collectionScrollY; 
  } else if (appState === 'achievements') {
    isDraggingAchievements = true; dragStartY = my; dragStartScroll = achievementScrollY;
  }
};
const handleUp = () => { draggingStickerIndex = -1; isDraggingCollection = false; isDraggingAchievements = false; };

canvas.addEventListener('mousemove', handleMove); canvas.addEventListener('mousedown', handleDown); canvas.addEventListener('mouseup', handleUp);
canvas.addEventListener('touchmove', (e) => { e.preventDefault(); handleMove(e); }, { passive: false });
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); handleDown(e); }, { passive: false });
canvas.addEventListener('touchend', (e) => { e.preventDefault(); handleUp(); }, { passive: false });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (appState === 'collection') { collectionScrollY += e.deltaY; const maxScroll = Math.max(0, Math.ceil(ALL_CARDS.length / 5) * COLLECTION_ITEM_H - H + 150); if (collectionScrollY < 0) collectionScrollY = 0; if (collectionScrollY > maxScroll) collectionScrollY = maxScroll; } else if (appState === 'achievements') { achievementScrollY += e.deltaY; const totalH = ACHIEVEMENTS.length * ACHIEVEMENT_ITEM_H + 60; const maxScroll = Math.max(0, totalH - (H - 120)); if (achievementScrollY < 0) achievementScrollY = 0; if (achievementScrollY > maxScroll) achievementScrollY = maxScroll; } else if (appState === 'stickers') { const rect = canvas.getBoundingClientRect(); const mx = e.clientX - rect.left, my = e.clientY - rect.top; for (let i = saveData.stickers.length - 1; i >= 0; i--) { const s = saveData.stickers[i]; if (Math.hypot(mx - s.x, my - s.y) < 30 * s.scale) { if (e.shiftKey) { s.rotation = (s.rotation || 0) + (e.deltaY > 0 ? 0.1 : -0.1); } else { s.scale += e.deltaY > 0 ? -0.1 : 0.1; s.scale = Math.max(0.5, Math.min(3.0, s.scale)); } break; } } } }, { passive: false });
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (appState !== 'stickers') return; const { mx, my } = getPos(e); for (let i = saveData.stickers.length - 1; i >= 0; i--) { const s = saveData.stickers[i]; if (Math.hypot(mx - s.x, my - s.y) < 30 * s.scale) { saveData.stickers.splice(i, 1); beep(300, 0.1, 'square', 0.1); return; } } });
window.addEventListener('keydown', (e) => {
  if (appState === 'stickers' && selectedStickerIndex !== -1) {
    const s = saveData.stickers[selectedStickerIndex];
    if (e.key === 'Delete' || e.key === 'Backspace') { saveData.stickers.splice(selectedStickerIndex, 1); selectedStickerIndex = -1; }
    else if (e.key === 'ArrowUp') s.y -= 2; else if (e.key === 'ArrowDown') s.y += 2; else if (e.key === 'ArrowLeft') s.x -= 2; else if (e.key === 'ArrowRight') s.x += 2;
  }
});

function loop() { update(); draw(); requestAnimationFrame(loop); }
loop();