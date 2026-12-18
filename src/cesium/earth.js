import * as Cesium from 'cesium';
import { MapterhornTerrainProvider } from '@bertt/cesium-mapterhorn-provider';

// 移动端/微信浏览器检测：WebGL 能力有限，需降级渲染配置
const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(navigator.userAgent);

const ESRI_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function makeProvider(url, credit) {
  return new Cesium.UrlTemplateImageryProvider({ url, maximumLevel: 19, credit });
}

function describeLevel(height) {
  if (height > 2_000_000) return '全球视角 · 可见地球全貌';
  if (height > 300_000) return '洲际视角 · 国家/大区轮廓';
  if (height > 30_000) return '城市群视角 · 城市与道路网';
  if (height > 3_000) return '城市视角 · 街区与建筑';
  if (height > 400) return '街道视角 · 建筑级（免费源限制，路牌文字不清）';
  return '近地视角';
}

export function createEarth({ onStatus = () => {}, onProgress = () => {}, onData = () => {} } = {}) {
  let viewer;
  let refreshTimer = null;
  let refreshCount = 0;
  let layerMode = 'satellite';
  let terrainStatus = '正在加载地形…';
  const orbitRate = 0;

  function buildLayers() {
    const layers = viewer.imageryLayers;
    layers.removeAll();
    if (layerMode === 'satellite' || layerMode === 'mixed') {
      const esri = makeProvider(ESRI_URL, 'Esri, Maxar, Earthstar Geographics');
      const l = layers.addImageryProvider(esri);
      l.alpha = 1.0;
    }
    if (layerMode === 'street' || layerMode === 'mixed') {
      const osm = makeProvider(OSM_URL, 'OpenStreetMap contributors');
      const l = layers.addImageryProvider(osm);
      l.alpha = layerMode === 'mixed' ? 0.4 : 1.0;
    }
  }

  let lastDataAt = 0;
  function updateData(force = false) {
    const now = performance.now();
    if (!force && now - lastDataAt < 250) return; // 节流：相机动画时每帧触发，限制到4次/秒
    lastDataAt = now;
    const c = viewer.camera.positionCartographic;
    const lon = Cesium.Math.toDegrees(c.longitude).toFixed(3);
    const lat = Cesium.Math.toDegrees(c.latitude).toFixed(3);
    onData({ lon, lat, height: Math.round(c.height), level: describeLevel(c.height) });
    onStatus(`${describeLevel(c.height)} ｜ ${lat}°, ${lon}° ｜ 高度 ${Math.round(c.height).toLocaleString()} m ｜ ${terrainStatus}`);
  }

  function makeTerrain() {
    if (IS_MOBILE) {
      terrainStatus = '移动端 · 椭球地形';
      return new Cesium.EllipsoidTerrainProvider();
    }
    try {
      const provider = new MapterhornTerrainProvider({
        url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
        maxLevel: 14,
        heightmapResolution: 33,
        credit: 'Mapterhorn',
      });
      terrainStatus = '真实地形已启用（Mapterhorn）';
      return provider;
    } catch (err) {
      terrainStatus = '地形不可用，已用椭球';
      console.warn('[earth] terrain provider failed:', err);
      return new Cesium.EllipsoidTerrainProvider();
    }
  }

  function flyTo(p, duration = 2.2) {
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(p.lon, p.lat, p.h ?? 1500),
      orientation: { heading: p.heading ?? 0, pitch: Cesium.Math.toRadians(p.pitch ?? -90), roll: 0 },
      duration,
    });
    onStatus(`定位到 ${p.name} ｜ 目标高度 ${(p.h ?? 1500).toLocaleString()} m`);
  }

  function getCamera() {
    const c = viewer.camera.positionCartographic;
    return { lon: Cesium.Math.toDegrees(c.longitude), lat: Cesium.Math.toDegrees(c.latitude), height: c.height, heading: viewer.camera.heading, pitch: viewer.camera.pitch };
  }

  function setCamera(s) {
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(s.lon, s.lat, s.height),
      orientation: { heading: s.heading ?? 0, pitch: s.pitch ?? Cesium.Math.toRadians(-90), roll: 0 },
    });
  }

  function setLayer(mode) {
    layerMode = mode;
    buildLayers();
    onStatus(`图层切换为 ${mode === 'satellite' ? '卫星' : mode === 'street' ? '街道' : '混合'}`);
  }

  return {
    async init() {
      viewer = new Cesium.Viewer('cesiumContainer', {
        animation: false, timeline: false, baseLayerPicker: false, geocoder: false,
        homeButton: false, sceneModePicker: false, navigationHelpButton: false,
        fullscreenButton: false, infoBox: false, selectionIndicator: false,
        shouldAnimate: true, baseLayer: false,
        requestRenderMode: !IS_MOBILE, // 移动端关闭，避免渲染停滞
        terrainProvider: makeTerrain(),
      });
      viewer.imageryLayers.removeAll();
      const scene = viewer.scene;
      scene.globe.enableLighting = !IS_MOBILE; // 移动端关闭光照，降低 GPU 负担
      scene.skyAtmosphere.show = true;
      scene.fog.enabled = !IS_MOBILE;
      buildLayers();
      scene.camera.changed.addEventListener(() => updateData());
      viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(105, 30, 2.0e7),
        orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
      });
      // 地形瓦片加载进度
      scene.globe.tileLoadProgressEvent.addEventListener((remaining) => {
        onProgress(remaining === 0 ? 100 : Math.max(10, 100 - Math.min(90, remaining)));
      });
      refreshTimer = setInterval(() => {
        refreshCount += 1;
        buildLayers();
        scene.requestRender();
        onStatus(`影像已刷新 #${refreshCount} ｜ ${new Date().toLocaleTimeString()}`);
      }, 30_000);
      updateData();
      return viewer;
    },
    pause() {
      if (viewer) viewer.useDefaultRenderLoop = false;
    },
    resume() {
      if (viewer) {
        viewer.useDefaultRenderLoop = true;
        if (!refreshTimer) refreshTimer = setInterval(() => {
          refreshCount += 1;
          buildLayers();
          viewer.scene.requestRender();
        }, 30_000);
      }
    },
    dispose() {
      if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
      if (viewer && !viewer.isDestroyed()) viewer.destroy();
      viewer = null;
    },
    flyTo, getCamera, setCamera, setLayer,
    cancelFlight() { if (viewer && !viewer.isDestroyed()) viewer.camera.cancelFlight(); },
    getViewer() { return viewer; },
    get layerMode() { return layerMode; },
    get terrainStatus() { return terrainStatus; },
  };
}
