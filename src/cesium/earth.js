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
  let layerMode = 'satellite';
  let terrainProvider;
  let terrainEnabled = true;
  let teachingLabelsVisible = true;
  let imageryFallbackActive = false;
  let terrainStatus = '正在加载地形…';

  function buildLayers() {
    const layers = viewer.imageryLayers;
    layers.removeAll();
    if (layerMode === 'satellite' || layerMode === 'mixed') addImagery(ESRI_URL, 'Esri, Maxar, Earthstar Geographics', layerMode === 'mixed' ? 0.75 : 1);
    if (layerMode === 'street' || layerMode === 'mixed') addImagery(OSM_URL, 'OpenStreetMap contributors', layerMode === 'mixed' ? 0.4 : 1);
  }

  function addImagery(url, credit, alpha) {
    const provider = makeProvider(url, credit);
    const layer = viewer.imageryLayers.addImageryProvider(provider);
    layer.alpha = alpha;
    provider.errorEvent.addEventListener((error) => {
      console.warn('[earth] imagery tile failed:', error);
      if (viewer.imageryLayers.indexOf(layer) < 0) return;
      if (error.timesRetried < 2) {
        error.retry = true;
        return;
      }
      if (url === ESRI_URL && !imageryFallbackActive) {
        imageryFallbackActive = true;
        viewer.imageryLayers.removeAll();
        addImagery(OSM_URL, 'OpenStreetMap contributors', 1);
        onStatus('卫星影像暂不可用，已切换到 OpenStreetMap；基础地球仍可使用');
      } else if (viewer && !viewer.isDestroyed()) {
        viewer.imageryLayers.remove(layer);
        onStatus('底图影像暂不可用；基础地球仍可使用，可稍后重试');
      }
    });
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
    imageryFallbackActive = false;
    buildLayers();
    onStatus(`图层切换为 ${mode === 'satellite' ? '卫星' : mode === 'street' ? '街道' : '混合'}`);
  }

  function setTerrainEnabled(enabled) {
    if (terrainEnabled === enabled) return;
    terrainEnabled = enabled;
    if (viewer && !viewer.isDestroyed()) {
      viewer.terrainProvider = enabled ? terrainProvider : new Cesium.EllipsoidTerrainProvider();
      viewer.scene.requestRender();
    }
    onStatus(enabled ? `自然地理地形已开启 · ${terrainStatus}` : '自然地理地形已关闭 · 显示基础地球');
  }

  function setTeachingLabelsVisible(visible) {
    teachingLabelsVisible = visible;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.entities.values.forEach((entity) => {
      if (entity._teachingAnnotation && entity.label) entity.show = visible;
    });
    viewer.scene.requestRender();
  }

  return {
    async init() {
      terrainProvider = makeTerrain();
      viewer = new Cesium.Viewer('cesiumContainer', {
        animation: false, timeline: false, baseLayerPicker: false, geocoder: false,
        homeButton: false, sceneModePicker: false, navigationHelpButton: false,
        fullscreenButton: false, infoBox: false, selectionIndicator: false,
        shouldAnimate: true, baseLayer: false,
        requestRenderMode: !IS_MOBILE, // 移动端关闭，避免渲染停滞
        terrainProvider,
      });
      viewer.imageryLayers.removeAll();
      const scene = viewer.scene;
      scene.globe.enableLighting = !IS_MOBILE; // 移动端关闭光照，降低 GPU 负担
      scene.skyAtmosphere.show = true;
      scene.fog.enabled = !IS_MOBILE;
      buildLayers();
      scene.camera.changed.addEventListener(() => updateData());
      viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(0, 15, 2.2e7),
        orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
      });
      // 地形瓦片加载进度
      scene.globe.tileLoadProgressEvent.addEventListener((remaining) => {
        onProgress(remaining === 0 ? 100 : Math.max(10, 100 - Math.min(90, remaining)));
      });
      updateData(true);
      return viewer;
    },
    pause() {
      if (viewer) viewer.useDefaultRenderLoop = false;
    },
    resume() {
      if (viewer) {
        viewer.useDefaultRenderLoop = true;
        viewer.scene.requestRender();
      }
    },
    dispose() {
      if (viewer && !viewer.isDestroyed()) viewer.destroy();
      viewer = null;
    },
    flyTo, getCamera, setCamera, setLayer, setTerrainEnabled, setTeachingLabelsVisible,
    cancelFlight() { if (viewer && !viewer.isDestroyed()) viewer.camera.cancelFlight(); },
    getTeachingLabelsVisible() { return teachingLabelsVisible; },
    getViewer() { return viewer; },
    get layerMode() { return layerMode; },
    get terrainStatus() { return terrainStatus; },
  };
}
