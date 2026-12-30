import { createEarth } from './cesium/earth.js';
import { createSolar, SOLAR_BODIES } from './solar/solar.js';
import { createHud } from './ui/hud.js';
import { resolvePlace } from './search/geocoder.js';
import { getWeather } from './search/weather.js';
import { lookupLocal, CAPITALS, PLACES } from './data/placeDict.js';
import { findNearbyLandmark } from './data/landmarks.js';
import { createDemos } from './teaching/demos.js';
import { createTeachingUI } from './teaching/ui.js';
import { CONCEPTS } from './teaching/concepts.js';
import { createGeoLayers } from './teaching/geoLayers.js';

const $ = (id) => document.getElementById(id);
const hud = createHud();
let mode = 'earth';
let solarReady = false;
let searchController = null;
let geoLayers = null;

const earth = createEarth({
  onStatus: (t) => hud.setStatus(t),
  onProgress: (p) => hud.setProgress(p),
  onData: (d) => hud.setData(d),
});
const PLANET_FACTS = {
  '太阳': '太阳系唯一的恒星，自己发光发热，直径约140万公里，能装下130万个地球。',
  '水星': '离太阳最近的行星，个头最小，表面布满陨石坑，昼夜温差极大，公转一圈只要88天。',
  '金星': '离地球最近的行星，大小接近地球，但表面温度高达四百多度，是最热的行星。',
  '地球': '我们的家园，适宜的温度、液态水和大气孕育了生命，是目前已知唯一有生命的星球。',
  '火星': '红色星球，有沙丘和极地冰盖，人类正在探索它，未来可能成为第二个家园。',
  '木星': '太阳系最大的行星，气态巨行星，有著名的大红斑风暴，还有九十多颗卫星。',
  '土星': '有美丽光环的行星，光环主要由冰块和碎石组成，宽而薄，非常壮观。',
  '天王星': '冰巨星，颜色偏蓝，地轴几乎躺着旋转，离太阳很远，非常寒冷。',
  '海王星': '离太阳最远的行星，深蓝色，风速极快，公转一圈需要165年。',
};
const GEOGRAPHIC_LOCATIONS = {
  亚洲: { lon: 90, lat: 35, h: 8e6, name: '亚洲', kind: 'place' },
  非洲: { lon: 20, lat: 2, h: 8e6, name: '非洲', kind: 'place' },
  北美洲: { lon: -105, lat: 45, h: 8e6, name: '北美洲', kind: 'place' },
  南美洲: { lon: -60, lat: -15, h: 8e6, name: '南美洲', kind: 'place' },
  南极洲: { lon: 0, lat: -82, h: 8e6, name: '南极洲', kind: 'place' },
  欧洲: { lon: 15, lat: 52, h: 8e6, name: '欧洲', kind: 'place' },
  大洋洲: { lon: 135, lat: -25, h: 8e6, name: '大洋洲', kind: 'place' },
  太平洋: { lon: -155, lat: 0, h: 9e6, name: '太平洋', kind: 'place' },
  大西洋: { lon: -30, lat: 0, h: 9e6, name: '大西洋', kind: 'place' },
  印度洋: { lon: 78, lat: -15, h: 9e6, name: '印度洋', kind: 'place' },
  北冰洋: { lon: 0, lat: 83, h: 9e6, name: '北冰洋', kind: 'place' },
};
const solar = createSolar({
  onStatus: (t) => hud.setStatus(t),
  onSelect: (name) => {
    if (typeof demos !== 'undefined' && demos?.active === 'eightplanets' && typeof narrateFn === 'function') {
      narrateFn(name, PLANET_FACTS[name] || '');
    }
  },
  onProgress: (p) => hud.setProgress(p),
});

// ---------- 模式切换 ----------
function setMode(next) {
  if (next === mode) return;
  mode = next;
  hud.setMode(mode);
  $('btnEarth').classList.toggle('active', mode === 'earth');
  $('btnSolar').classList.toggle('active', mode === 'solar');
  $('capitalSelect').style.display = mode === 'earth' ? 'block' : 'none';
  $('solarSelectWrap').style.display = mode === 'solar' ? 'block' : 'none';
  hideHover();

  if (mode === 'solar') {
    $('geoLesson').hidden = true;
    earth.pause();
    $('cesiumContainer').style.display = 'none';
    $('solarContainer').style.display = 'block';
    if (!solarReady) { solar.init(); solarReady = true; }
    else solar.resume();
    hud.setStatus('太阳系模式 · 拖动旋转 · 滚轮缩放 · 点击天体聚焦 · 搜索定位');
  } else {
    solar.pause();
    $('solarContainer').style.display = 'none';
    $('cesiumContainer').style.display = 'block';
    earth.resume();
    hud.setStatus('地球模式 · 拖动旋转 · 滚轮缩放 · 悬停查看地标/天气');
  }
  writeHash();
}

$('btnEarth').addEventListener('click', () => { demos.stop(); setMode('earth'); });
$('btnSolar').addEventListener('click', () => { demos.stop(); setMode('solar'); });

// ---------- 教学演示系统 ----------
let narrateFn = () => {};
const demos = createDemos({
  earth, solar, setMode,
  onStatus: (t) => hud.setStatus(t),
  onNarrate: (title, text) => narrateFn(title, text),
});
const teaching = createTeachingUI({
  demos,
  onStatus: (t) => hud.setStatus(t),
  onFly: (c) => { setMode('earth'); earth.flyTo({ lon: c.lon, lat: c.lat, h: c.h ?? 1500, name: c.name }); },
});
narrateFn = teaching.narrate;
$('btnTeach').addEventListener('click', () => teaching.open());

// ---------- 地理图层 ----------
const layerInputs = {
  natural: $('layerNatural'),
  boundaries: $('layerBoundaries'),
  plates: $('layerPlates'),
  annotations: $('layerAnnotations'),
};
Object.entries(layerInputs).forEach(([name, input]) => {
  input.addEventListener('change', () => geoLayers?.setLayer(name, input.checked));
});
$('geoLessonClose').addEventListener('click', () => geoLayers?.clearSelection());

function showGeoLesson(selection) {
  const panel = $('geoLesson');
  if (!selection || !['洲', '洋'].includes(selection.kind)) {
    panel.hidden = true;
    if (selection) narrateFn(selection.name, `${selection.area}。${selection.features}`);
    return;
  }
  $('geoRegionTitle').textContent = selection.name;
  $('geoRegionArea').textContent = `面积 ${selection.area}`;
  $('geoRegionIntro').textContent = selection.features;
  $('onboarding').hidden = true;
  panel.hidden = false;
}

// ---------- 折叠菜单 ----------
$('foldBtn').addEventListener('click', () => {
  const panel = document.querySelector('.panel');
  const folded = panel.classList.toggle('folded');
  $('foldBtn').textContent = folded ? '▸' : '▾';
});

// ---------- 首都下拉 ----------
const capitalSel = $('capitalSelect');
const capitalPlaceholder = document.createElement('option');
capitalPlaceholder.value = '';
capitalPlaceholder.textContent = '选择首都进行快速定位';
capitalPlaceholder.disabled = true;
capitalPlaceholder.selected = true;
capitalSel.appendChild(capitalPlaceholder);
CAPITALS.forEach((c, i) => {
  const o = document.createElement('option');
  o.value = String(i); o.textContent = c.name;
  capitalSel.appendChild(o);
});
capitalSel.addEventListener('change', () => {
  const c = CAPITALS[+capitalSel.value];
  if (!c) return;
  setMode('earth');
  earth.flyTo({ lon: c.lon, lat: c.lat, h: c.h, name: c.name });
});

// ---------- 太阳系天体下拉 ----------
const bodySel = $('bodySelect');
SOLAR_BODIES.forEach((b) => {
  const o = document.createElement('option');
  o.value = b.key; o.textContent = b.name;
  bodySel.appendChild(o);
});
bodySel.addEventListener('change', () => {
  if (!solarReady) { solar.init(); solarReady = true; }
  solar.focusBody(bodySel.value);
});

// ---------- +/- 缩放 ----------
$('zoomIn').addEventListener('click', () => {
  if (mode === 'earth') {
    const c = earth.getCamera();
    earth.setCamera({ ...c, height: Math.max(200, c.height * 0.6) });
  } else solar.zoom(0.7);
});
$('zoomOut').addEventListener('click', () => {
  if (mode === 'earth') {
    const c = earth.getCamera();
    earth.setCamera({ ...c, height: Math.min(3e7, c.height * 1.7) });
  } else solar.zoom(1.4);
});

// ---------- 搜索路由 ----------
async function doSearch(q) {
  if (!q) return;
  if (searchController) searchController.abort();
  searchController = new AbortController();
  hud.setStatus(`正在搜索「${q}」…`);
  const local = lookupLocal(q) || GEOGRAPHIC_LOCATIONS[q];
  try {
    const result = local ? { ...local, source: '本地词典' } : await resolvePlace(q, searchController.signal);
    if (!result) {
      hud.setStatus(`未找到「${q}」。可试：北京/上海/纽约；天体：太阳/月球/木星`);
      return;
    }
    if (result.kind === 'body') {
      setMode('solar');
      if (!solarReady) { solar.init(); solarReady = true; }
      bodySel.value = result.body;
      setTimeout(() => solar.focusBody(result.body), solarReady ? 30 : 300);
    } else {
      setMode('earth');
      earth.flyTo({ lon: result.lon, lat: result.lat, h: result.h ?? 1500, name: result.name });
    }
    saveSearch(q);
    hud.setStatus(`定位到 ${result.name}（来源：${result.source}）`);
  } catch (err) {
    if (err.name !== 'AbortError') hud.setStatus(`搜索失败：${err.message}。可试内置地名或稍后重试`);
  }
}

$('search').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doSearch($('search').value.trim());
});

// 本地补全与最近搜索不调用地理编码服务，避免后台请求和服务端限流。
const searchSuggestions = $('searchSuggestions');
const SEARCH_HISTORY_KEY = 'satellite-view-search-history';
function getSearchHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '[]');
    return Array.isArray(history) ? history.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}
function updateSearchSuggestions() {
  const common = ['北京', '上海', '纽约', '伦敦', '东京', '巴黎', '珠穆朗玛峰', '大峡谷', ...Object.keys(GEOGRAPHIC_LOCATIONS), ...CAPITALS.map((capital) => capital.name.split(' · ')[0]), '太阳', '月球', '木星', '土星'];
  const places = Object.entries(PLACES)
    .filter(([, place]) => place.kind === 'place')
    .map(([name]) => name);
  const options = [...new Set([...getSearchHistory(), ...common, ...places])];
  searchSuggestions.replaceChildren(...options.map((name) => {
    const option = document.createElement('option');
    option.value = name;
    return option;
  }));
}
function saveSearch(query) {
  const history = [query, ...getSearchHistory().filter((item) => item !== query)].slice(0, 8);
  try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(history)); } catch { /* Storage is optional. */ }
  updateSearchSuggestions();
}
updateSearchSuggestions();

// ---------- 悬停：地标简介 + 天气 ----------
const hoverCard = $('hoverCard');
let hoverController = null;
let hoverTimer = null;
let lastHoverKey = '';

function hideHover() {
  hoverCard.style.display = 'none';
  if (hoverController) hoverController.abort();
  clearTimeout(hoverTimer);
  lastHoverKey = '';
}

async function showHoverAt(x, y) {
  if (mode !== 'earth') return;
  const cam = earth.getCamera();
  const lm = findNearbyLandmark(cam.lat, cam.lon, 30);
  // 有地标显示地名+简介；无地标（如居民区）只显示日期时间天气
  const key = `${lm?.name || '当前位置'}/${cam.lat.toFixed(2)}/${cam.lon.toFixed(2)}`;
  if (key === lastHoverKey) {
    positionCard(x, y);
    return;
  }
  lastHoverKey = key;
  const head = lm
    ? `<b>${lm.name}</b><div>${lm.intro}</div>`
    : `<b style="font-size:12px">当前位置</b><div style="color:#8fb4e0">${cam.lat.toFixed(3)}°, ${cam.lon.toFixed(3)}°</div>`;
  hoverCard.innerHTML = `${head}<div class="weather">天气加载中…</div>`;
  hoverCard.style.display = 'block';
  positionCard(x, y);

  if (hoverController) hoverController.abort();
  hoverController = new AbortController();
  try {
    const w = await getWeather(cam.lat, cam.lon, hoverController.signal);
    if (hoverCard.style.display === 'none' || lastHoverKey !== key) return;
    const wdiv = hoverCard.querySelector('.weather');
    if (wdiv) wdiv.textContent = `${w.time.slice(0,16).replace('T',' ')} · ${w.desc} ${w.temp}°C · 风 ${w.wind}km/h · 湿度 ${w.humidity}%`;
  } catch (err) {
    if (err.name !== 'AbortError') {
      const wdiv = hoverCard.querySelector('.weather');
      if (wdiv) wdiv.textContent = '天气暂不可用';
    }
  }
}

function positionCard(x, y) {
  const w = hoverCard.offsetWidth || 300;
  const h = hoverCard.offsetHeight || 100;
  hoverCard.style.left = `${Math.min(x + 16, window.innerWidth - w - 8)}px`;
  hoverCard.style.top = `${Math.min(y + 16, window.innerHeight - h - 8)}px`;
}

const cesiumEl = $('cesiumContainer');
cesiumEl.addEventListener('mousemove', (e) => {
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => showHoverAt(e.clientX, e.clientY), 220);
});
cesiumEl.addEventListener('mouseleave', hideHover);

// ---------- 键盘快捷键 ----------
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === 'e' || e.key === 'E') setMode('earth');
  if (e.key === 's' || e.key === 'S') setMode('solar');
  if (e.key === '/') { e.preventDefault(); $('search').focus(); }
  if (e.key === '+' || e.key === '=') $('zoomIn').click();
  if (e.key === '-') $('zoomOut').click();
});

// ---------- URL hash 视角复现 ----------
function writeHash() {
  try {
    if (mode === 'earth') {
      const c = earth.getCamera();
      history.replaceState(null, '', `#e/${c.lon.toFixed(3)}/${c.lat.toFixed(3)}/${Math.round(c.height)}`);
    } else {
      history.replaceState(null, '', '#s');
    }
  } catch (_) {}
}

function applyHash() {
  const hash = location.hash.slice(1);
  if (!hash) return;
  const [m, lon, lat, h] = hash.split('/');
  if (m === 's') { setMode('solar'); return; }
  if (m === 'e' && lon && lat && h) {
    const lonValue = +lon;
    const latValue = +lat;
    const heightValue = +h;
    const isOldBeijingGlobalDefault =
      Math.abs(lonValue - 105) < 0.5 &&
      Math.abs(latValue - 30) < 0.5 &&
      heightValue >= 18_000_000;
    if (isOldBeijingGlobalDefault) {
      history.replaceState(null, '', `${location.pathname}${location.search}`);
      earth.setCamera({ lon: 0, lat: 15, height: 22_000_000 });
      hud.setStatus('全球视角 · 可见地球全貌 ｜ 15.000°, 0.000° ｜ 高度 22,000,000 m');
      return;
    }
    setMode('earth');
    earth.setCamera({ lon: lonValue, lat: latValue, height: heightValue });
  }
}
window.addEventListener('hashchange', applyHash);

// ---------- 启动 ----------
(async () => {
  await earth.init();
  geoLayers = createGeoLayers({
    earth,
    onInfo: showGeoLesson,
    onStatus: (text) => {
      hud.setStatus(text);
      $('geoLayerStatus').textContent = text;
    },
  });
  $('regionLegend').hidden = !$('layerBoundaries').checked;
  geoLayers.setLayer('boundaries', $('layerBoundaries').checked);
  if (window.innerWidth <= 640) {
    document.querySelector('.panel').classList.add('folded');
    $('foldBtn').textContent = '▸';
  }
  try {
    if (!localStorage.getItem('satellite-view-onboarding-seen')) $('onboarding').hidden = false;
  } catch { $('onboarding').hidden = false; }
  $('onboardingDismiss').addEventListener('click', () => {
    $('onboarding').hidden = true;
    try { localStorage.setItem('satellite-view-onboarding-seen', '1'); } catch { /* Storage is optional. */ }
  });
  $('loading').style.display = 'none';
  applyHash();
  // URL 参数 ?demo=概念id 可直接播放教学演示（便于分享链接）
  const demoId = new URLSearchParams(location.search).get('demo');
  if (demoId && CONCEPTS.some((c) => c.id === demoId)) {
    teaching.open();
    teaching.runConcept(demoId);
  }
})();
