import * as Cesium from 'cesium';
import { CONTINENTS, OCEANS } from './geoData.js';
import { parsePlateSteps, PLATE_COLORS } from './plateData.js';

const DATA_ROOT = new URL('./data/', document.baseURI).href;
const SOURCES = {
  continents: new URL('continents.geojson', DATA_ROOT).href,
  oceans: new URL('oceans.geojson', DATA_ROOT).href,
  plates: new URL('pb2002-steps.csv', DATA_ROOT).href,
};
const CACHE_NAME = 'satellite-view-geography-v1';
const REGION = {
  Asia: { name: '亚洲', color: [0.95, 0.48, 0.34], area: '约 4,450 万 km²', center: [90, 35], features: '喜马拉雅山脉、青藏高原、长江与黄河' },
  Africa: { name: '非洲', color: [0.98, 0.68, 0.28], area: '约 3,037 万 km²', center: [20, 2], features: '撒哈拉沙漠、尼罗河与东非大裂谷' },
  'North America': { name: '北美洲', color: [0.36, 0.68, 0.98], area: '约 2,470 万 km²', center: [-105, 45], features: '落基山脉、大平原与五大湖' },
  'South America': { name: '南美洲', color: [0.35, 0.79, 0.59], area: '约 1,784 万 km²', center: [-60, -15], features: '安第斯山脉、亚马孙河与热带雨林' },
  Antarctica: { name: '南极洲', color: [0.78, 0.86, 0.98], area: '约 1,400 万 km²', center: [0, -82], features: '南极冰盖、极地冰川与科学考察站' },
  Europe: { name: '欧洲', color: [0.74, 0.56, 0.91], area: '约 1,018 万 km²', center: [15, 52], features: '阿尔卑斯山脉、广阔平原与曲折海岸' },
  Oceania: { name: '大洋洲', color: [1, 0.78, 0.4], area: '约 900 万 km²', center: [135, -25], features: '澳大利亚大陆、大堡礁与太平洋岛屿' },
};
const OCEAN = {
  Pacific: { name: '太平洋', color: [0.18, 0.58, 0.96], area: '约 1.65 亿 km²', center: [-155, 0], features: '最大、最深的大洋；马里亚纳海沟位于西太平洋' },
  Atlantic: { name: '大西洋', color: [0.15, 0.78, 0.72], area: '约 1.06 亿 km²', center: [-30, 0], features: '海底有纵贯南北的大西洋中脊' },
  Indian: { name: '印度洋', color: [0.3, 0.8, 0.48], area: '约 7,000 万 km²', center: [78, -15], features: '大部分位于南半球，是亚非欧重要航路' },
  Arctic: { name: '北冰洋', color: [0.58, 0.83, 1], area: '约 1,400 万 km²', center: [0, 83], features: '最小、最浅的大洋，海面季节性结冰' },
};
const jsonCache = new Map();
const REGION_KEYS = Object.keys(REGION);
const OCEAN_KEYS = Object.keys(OCEAN);

function propertyValue(properties, ...keys) {
  for (const key of keys) {
    const value = properties?.[key];
    if (value !== undefined && value !== null && value !== '') {
      return typeof value.getValue === 'function' ? value.getValue(Cesium.JulianDate.now()) : value;
    }
  }
  return '';
}

function cachedJson(url) {
  if (jsonCache.has(url)) return jsonCache.get(url);
  const request = (async () => {
    let cache;
    try { cache = await caches.open(CACHE_NAME); } catch { /* Cache Storage is optional. */ }
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (cache) await cache.put(url, response.clone());
      return response.json();
    } catch (error) {
      const cached = cache ? await cache.match(url) : null;
      if (cached) return cached.json();
      throw new Error(`无法加载地理数据：${error.message}`);
    }
  })();
  jsonCache.set(url, request);
  request.catch(() => jsonCache.delete(url));
  return request;
}

function cachedText(url) {
  if (jsonCache.has(url)) return jsonCache.get(url);
  const request = (async () => {
    let cache;
    try { cache = await caches.open(CACHE_NAME); } catch { /* Cache Storage is optional. */ }
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (cache) await cache.put(url, response.clone());
      return response.text();
    } catch (error) {
      const cached = cache ? await cache.match(url) : null;
      if (cached) return cached.text();
      throw new Error(`无法加载板块数据：${error.message}`);
    }
  })();
  jsonCache.set(url, request);
  request.catch(() => jsonCache.delete(url));
  return request;
}

function areaGroup(properties) {
  const value = String(propertyValue(properties, 'CONTINENT', 'continent'));
  return REGION[value] ? value : null;
}

function oceanGroup(properties) {
  const value = String(propertyValue(properties, 'name', 'NAME', 'name_en', 'Name'));
  const match = OCEAN_KEYS.find((key) => new RegExp(`\\b${key} Ocean\\b`, 'i').test(value));
  return match || null;
}

function geometryPolygons(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') return [geometry.coordinates];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates;
  return [];
}

function toHierarchy(rings) {
  const positions = (ring) => {
    const coordinates = ring.filter((point, index) =>
      index === 0 || point[0] !== ring[index - 1][0] || point[1] !== ring[index - 1][1]);
    if (coordinates.length > 1
      && coordinates[0][0] === coordinates[coordinates.length - 1][0]
      && coordinates[0][1] === coordinates[coordinates.length - 1][1]) coordinates.pop();
    return coordinates.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat));
  };
  const outer = positions(rings[0]);
  return new Cesium.PolygonHierarchy(
    outer,
    rings.slice(1).map((ring) => new Cesium.PolygonHierarchy(positions(ring))).filter((ring) => ring.positions.length >= 3),
  );
}

function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i++) {
    let xi = ring[i][0];
    let xj = ring[j][0];
    while (xi - lon > 180) xi -= 360;
    while (xi - lon < -180) xi += 360;
    while (xj - lon > 180) xj -= 360;
    while (xj - lon < -180) xj += 360;
    const yi = ring[i][1];
    const yj = ring[j][1];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function geometryContains(lon, lat, geometry) {
  return geometryPolygons(geometry).some((rings) =>
    pointInRing(lon, lat, rings[0]) && !rings.slice(1).some((ring) => pointInRing(lon, lat, ring)));
}

export function createGeoLayers({ earth, onInfo = () => {}, onStatus = () => {} }) {
  const viewer = earth.getViewer();
  const states = { boundaries: false, plates: false };
  const sources = new Map();
  const loading = new Map();
  const extraEntities = [];
  const boundaryEntities = [];
  const regionShapes = new Map();
  const regionHitTests = [];
  let fallbackAdded = false;
  let selectedRegion = null;
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

  function addLabel(meta, kind) {
    const label = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(...meta.center, kind === '洲' ? 180000 : 220000),
      label: {
        text: meta.name,
        font: '700 19px "Microsoft YaHei", sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: new Cesium.Color(0.01, 0.04, 0.09, 0.98),
        outlineWidth: 5,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        showBackground: true,
        backgroundColor: new Cesium.Color(0.02, 0.08, 0.16, 0.88),
        disableDepthTestDistance: 0,
        scaleByDistance: new Cesium.NearFarScalar(3e6, 1.25, 3.2e7, 0.75),
      },
    });
    label._geoLayerLabel = true;
    label.show = states.boundaries;
    boundaryEntities.push(label);
  }

  async function addDataSource(name, collection, colorFor) {
    const source = await Cesium.GeoJsonDataSource.load(collection, { clampToGround: false });
    const added = await viewer.dataSources.add(source);
    added.show = states[name];
    added.entities.values.forEach((entity) => {
      const properties = entity.properties;
      const kindValue = propertyValue(properties, '__geoKind');
      const geoName = String(propertyValue(properties, '__geoName'));
      const color = colorFor(String(propertyValue(properties, '__geoColor')));
      entity._geoSelection = {
        kind: kindValue,
        name: geoName,
        area: String(propertyValue(properties, '__geoArea')),
        features: String(propertyValue(properties, '__geoFeatures')),
      };
      if (entity.polygon) {
        entity.polygon.material = new Cesium.ColorMaterialProperty(new Cesium.Color(...color, 0.16));
        entity.polygon.outline = false;
        entity.polygon.height = 15000;
      }
      if (entity.polyline) {
        entity.polyline.material = new Cesium.ColorMaterialProperty(new Cesium.Color(...color, 0.9));
        entity.polyline.width = 2.5;
        entity.polyline.clampToGround = true;
      }
    });
    sources.set(name, added);
    return added;
  }

  function addRegionShape(key, kind, meta, geometry, color) {
    const shapes = regionShapes.get(key) || [];
    geometryPolygons(geometry).forEach((rings) => {
      if (!rings[0]?.length) return;
      const entity = viewer.entities.add({
        polygon: {
          hierarchy: toHierarchy(rings),
          material: new Cesium.ColorMaterialProperty(new Cesium.Color(...color, kind === '洋' ? 0.08 : 0.015)),
          outline: false,
          height: 0,
          closeTop: true,
          closeBottom: true,
        },
      });
      entity._geoRegion = key;
      entity.show = states.boundaries;
      boundaryEntities.push(entity);
      shapes.push(entity);
    });
    regionShapes.set(key, shapes);
    regionHitTests.push({ key, kind, meta, geometry });
  }

  function addAntarcticShapes(meta) {
    const key = `洲:${meta.name}`;
    for (let west = -180; west < 180; west += 45) {
      const east = west + 45;
      const midpoint = west + 22.5;
      const ring = [
        [west, -70], [west + 11.25, -71], [midpoint, -72], [east - 11.25, -71], [east, -70],
        [east, -84], [midpoint, -89], [west, -84],
      ];
      addRegionShape(key, '洲', meta, { type: 'Polygon', coordinates: [ring] }, meta.color);
    }
  }

  function addArcticShapes(meta) {
    const key = `洋:${meta.name}`;
    for (let west = -180; west < 180; west += 45) {
      const east = west + 45;
      const midpoint = west + 22.5;
      const ring = [
        [west, 66], [west + 11.25, 68], [midpoint, 69], [east - 11.25, 68], [east, 66],
        [east, 84], [midpoint, 89], [west, 84],
      ];
      addRegionShape(key, '洋', meta, { type: 'Polygon', coordinates: [ring] }, meta.color);
    }
  }

  function addOutline(meta, kind, points, color) {
    const positions = points.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat, 28000));
    if (positions.length < 3) return;
    positions.push(positions[0].clone());
    const entity = viewer.entities.add({
      polyline: {
        positions,
        width: 2.8,
        material: new Cesium.ColorMaterialProperty(new Cesium.Color(...color, 0.86)),
        arcType: Cesium.ArcType.GEODESIC,
        clampToGround: false,
      },
    });
    entity._geoSelection = {
      kind,
      name: meta.name,
      area: meta.area,
      features: meta.features,
      key: `${kind}:${meta.name}`,
      center: meta.center,
    };
    entity.show = states.boundaries;
    boundaryEntities.push(entity);
  }

  function addCountryEdges(geometry, color) {
    geometryPolygons(geometry).forEach((rings) => {
      if (!rings[0]?.length) return;
      const positions = rings[0]
        .filter((point, index) => index === 0 || point[0] !== rings[0][index - 1][0] || point[1] !== rings[0][index - 1][1])
        .map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat, 36000));
      if (positions.length < 3) return;
      const entity = viewer.entities.add({
        polyline: {
          positions,
          width: 0.8,
          material: new Cesium.ColorMaterialProperty(new Cesium.Color(...color, 0.22)),
          arcType: Cesium.ArcType.GEODESIC,
          clampToGround: false,
        },
      });
      entity.show = states.boundaries;
      boundaryEntities.push(entity);
    });
  }

  function addOceanEdges(geometry, color) {
    geometryPolygons(geometry).forEach((rings) => {
      rings.forEach((ring) => {
        const positions = ring
          .filter((point, index) => index === 0 || point[0] !== ring[index - 1][0] || point[1] !== ring[index - 1][1])
          .map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat, 30000));
        if (positions.length < 3) return;
        const entity = viewer.entities.add({
          polyline: {
            positions,
            width: 1.7,
            material: new Cesium.ColorMaterialProperty(new Cesium.Color(...color, 0.78)),
            arcType: Cesium.ArcType.GEODESIC,
            clampToGround: false,
          },
        });
        entity.show = states.boundaries;
        boundaryEntities.push(entity);
      });
    });
  }

  async function loadBoundaries() {
    const [allContinents, oceans] = await Promise.all([
      cachedJson(SOURCES.continents),
      cachedJson(SOURCES.oceans),
    ]);
    onStatus('洲洋数据已到达，正在建立可点击区域…');
    const continentFeatures = allContinents.features.filter((feature) => areaGroup(feature.properties));
    const oceanFeatures = (oceans.features || []).filter((feature) => oceanGroup(feature.properties));
    const oceanGroups = new Set(oceanFeatures.map((feature) => oceanGroup(feature.properties)));
    if (!continentFeatures.length) throw new Error('公开洲级数据为空');
    if (OCEAN_KEYS.some((key) => !oceanGroups.has(key))) throw new Error('公开海洋数据未包含完整的四大洋边界');
    let continentCount = 0;
    continentFeatures.forEach((feature) => {
      const group = areaGroup(feature.properties);
      const meta = REGION[group];
      if (meta.name === '南极洲') {
        addAntarcticShapes(meta);
        return;
      }
      addRegionShape(`洲:${meta.name}`, '洲', meta, feature.geometry, meta.color);
      addCountryEdges(feature.geometry, meta.color);
      continentCount++;
      if (continentCount % 25 === 0) onStatus(`正在生成洲边界 ${continentCount}/${continentFeatures.length}…`);
    });
    onStatus('七大洲轮廓已生成，正在绘制四大洋…');
    oceanFeatures.forEach((feature) => {
      const group = oceanGroup(feature.properties);
      const meta = OCEAN[group];
      if (group === 'Arctic') {
        addArcticShapes(meta);
        const arctic = OCEANS.find((item) => item.name === meta.name);
        addOutline(meta, '洋', arctic.poly, meta.color);
        return;
      }
      addRegionShape(`洋:${meta.name}`, '洋', meta, feature.geometry, meta.color);
      addOceanEdges(feature.geometry, meta.color);
    });
    CONTINENTS.forEach((item) => {
      const group = REGION_KEYS.find((key) => REGION[key].name === item.name);
      const meta = REGION[group];
      addOutline(meta, '洲', item.poly, meta.color);
    });
    REGION_KEYS.forEach((key) => addLabel(REGION[key], '洲'));
    OCEAN_KEYS.forEach((key) => addLabel(OCEAN[key], '洋'));
    onStatus(`边界图层绘制完成：${regionShapes.size} 个区域，${boundaryEntities.length} 个可见元素`);
  }

  function addFallback(kind, data) {
    data.forEach((item) => {
      const points = item.poly.map((point) => Cesium.Cartesian3.fromDegrees(point[0], point[1], 12000));
      points.push(points[0].clone());
      const entity = viewer.entities.add({
        polyline: {
          positions: points,
          width: 3,
          material: new Cesium.ColorMaterialProperty(new Cesium.Color(...item.color, 0.9)),
          arcType: Cesium.ArcType.GEODESIC,
        },
      });
      entity.name = item.name;
      entity._geoSelection = {
        kind,
        name: item.name,
        area: item.area || '约数',
        features: item.features || item.intro,
      };
      extraEntities.push(entity);
      addLabel(item, kind);
    });
  }

  async function loadPlates() {
    const filtered = parsePlateSteps(await cachedText(SOURCES.plates));
    const source = await addDataSource('plates', filtered, (type) => PLATE_COLORS[type] || [0.8, 0.85, 0.95]);
    return source;
  }

  function selectionAt(lon, lat) {
    const region = regionHitTests.find((item) => item.kind === '洲' && geometryContains(lon, lat, item.geometry))
      || regionHitTests.find((item) => geometryContains(lon, lat, item.geometry));
    if (!region) return null;
    return {
      kind: region.kind,
      name: region.meta.name,
      area: region.meta.area,
      features: region.meta.features,
      key: region.key,
      center: region.meta.center,
    };
  }

  function applyRegionSelection(selection) {
    selectedRegion = selection;
    regionShapes.forEach((entities, key) => {
      const selected = selection?.key === key;
      const meta = key.startsWith('洲:')
        ? REGION[REGION_KEYS.find((item) => REGION[item].name === key.slice(2))]
        : OCEAN[OCEAN_KEYS.find((item) => OCEAN[item].name === key.slice(2))];
      entities.forEach((entity) => {
        entity.polygon.material = new Cesium.ColorMaterialProperty(
          new Cesium.Color(...meta.color, selected ? 0.48 : key.startsWith('洋:') ? 0.08 : 0.015),
        );
        entity.polygon.extrudedHeight = selected ? 320000 : undefined;
      });
    });
    viewer.scene.requestRender();
    onInfo(selection);
    if (selection) {
      earth.flyTo({
        lon: selection.center[0],
        lat: selection.center[1],
        h: selection.kind === '洋' ? 1.25e7 : 8.5e6,
        name: selection.name,
      });
      onStatus(`已突出显示${selection.kind}：${selection.name} · 抬升示意 320 km`);
    }
  }

  function applyVisibility(name) {
    const visible = states[name];
    const source = sources.get(name);
    if (source) source.show = visible;
    if (name === 'boundaries') {
      boundaryEntities.forEach((entity) => { entity.show = visible; });
      extraEntities.forEach((entity) => { entity.show = visible; });
      if (!visible && selectedRegion) applyRegionSelection(null);
    }
    if (name === 'plates') {
      const plateSource = sources.get('plates');
      if (plateSource) plateSource.show = visible;
    }
    viewer.scene.requestRender();
  }

  handler.setInputAction((movement) => {
    const picked = viewer.scene.pick(movement.position);
    const entity = picked?.id;
    const position = viewer.camera.pickEllipsoid(movement.position, viewer.scene.globe.ellipsoid);
    const plateSelection = entity?._geoSelection?.kind === '板块边界' ? entity._geoSelection : null;
    if (plateSelection) {
      onInfo(plateSelection);
      if (position) {
        const cartographic = Cesium.Cartographic.fromCartesian(position);
        earth.flyTo({
          lon: Cesium.Math.toDegrees(cartographic.longitude),
          lat: Cesium.Math.toDegrees(cartographic.latitude),
          h: 1.8e6,
          name: plateSelection.name,
        });
      }
      onStatus(`已选中板块边界：${plateSelection.name}`);
      return;
    }
    if (states.boundaries && position) {
      const cartographic = Cesium.Cartographic.fromCartesian(position);
      const lon = Cesium.Math.toDegrees(cartographic.longitude);
      const lat = Cesium.Math.toDegrees(cartographic.latitude);
      const selection = selectionAt(lon, lat);
      if (selection) applyRegionSelection(selection);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  async function setLayer(name, visible) {
    if (name === 'natural') {
      earth.setTerrainEnabled(visible);
      return;
    }
    if (name === 'annotations') {
      earth.setTeachingLabelsVisible(visible);
      return;
    }
    if (name === 'boundaries') {
      document.getElementById('regionLegend').hidden = !visible;
      onStatus(!visible
        ? '洲洋边界已隐藏'
        : regionShapes.size
          ? '七大洲、四大洋边界已显示 · 点击区域可抬升并查看地球内部结构'
          : '正在绘制洲洋边界…');
    }
    if (name === 'plates') document.getElementById('plateLegend').hidden = !visible;
    states[name] = visible;
    applyVisibility(name);
    if (!visible || (name === 'boundaries' ? regionShapes.size > 0 : sources.has(name))) return;
    if (loading.has(name)) {
      await loading.get(name).catch(() => {});
      applyVisibility(name);
      return;
    }
    const request = name === 'boundaries' ? loadBoundaries() : loadPlates();
    loading.set(name, request);
    try {
      await request;
      applyVisibility(name);
      onStatus(name === 'plates'
        ? '板块边界已加载 · 点击边界查看类型与运动方式'
        : '七大洲、四大洋边界已显示 · 点击区域可抬升并查看地球内部结构');
    } catch (error) {
      onStatus(`洲洋边界绘制出错：${error.message}`);
      if (name === 'boundaries') {
        if (!fallbackAdded) {
          const continents = CONTINENTS.map((item) => ({ ...item, area: REGION[REGION_KEYS.find((key) => REGION[key].name === item.name)]?.area, features: item.intro }));
          const oceans = OCEANS.map((item) => ({ ...item, area: OCEAN[OCEAN_KEYS.find((key) => OCEAN[key].name === item.name)]?.area, features: item.intro }));
          addFallback('洲', continents);
          addFallback('洋', oceans);
          fallbackAdded = true;
        }
        onStatus(`公开洲洋边界加载失败，已切换为简化示意边界：${error.message}`);
      } else {
        states[name] = false;
        document.getElementById('layerPlates').checked = false;
        document.getElementById('plateLegend').hidden = true;
        onStatus(`板块边界加载失败：${error.message}`);
      }
      applyVisibility(name);
    } finally {
      loading.delete(name);
    }
  }

  return {
    setLayer,
    clearSelection() { applyRegionSelection(null); },
    dispose() {
      handler.destroy();
      extraEntities.forEach((entity) => viewer.entities.remove(entity));
      boundaryEntities.forEach((entity) => viewer.entities.remove(entity));
      sources.forEach((source) => viewer.dataSources.remove(source, true));
      sources.clear();
    },
  };
}
