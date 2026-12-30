import * as Cesium from 'cesium';
import { CONTINENTS, OCEANS } from './geoData.js';

// 教学演示引擎：把概念名翻译为预置演示动作
export function createDemos({ earth, solar, setMode, onStatus = () => {}, onNarrate = () => {} }) {
  let activeDemo = null;
  let raf = null;
  let nextFrame = null;
  let paused = false;
  let cleanupFns = [];
  let entities = [];
  let clickHandler = null;

  const mat = (r, g, b, a) => new Cesium.ColorMaterialProperty(new Cesium.Color(r, g, b, a));
  function addEntity(e) { entities.push(e); return e; }
  function scheduleFrame(callback) {
    nextFrame = callback;
    if (!paused) raf = requestAnimationFrame(callback);
  }
  function addLabel(lon, lat, text, color = [0.85, 0.92, 1], height = 2e6) {
    const entity = addEntity(earth.getViewer().entities.add({
      position: Cesium.Cartesian3.fromDegrees(lon, lat, height),
      label: {
        text, font: '600 14px "Microsoft YaHei", sans-serif', fillColor: new Cesium.Color(...color, 1),
        showBackground: true, backgroundColor: new Cesium.Color(0.03, 0.08, 0.16, 0.75),
        verticalOrigin: Cesium.VerticalOrigin.CENTER, disableDepthTestDistance: Number.POSITIVE_INFINITY,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 1.8e7),
      },
    }));
    entity._teachingAnnotation = true;
    entity.show = earth.getTeachingLabelsVisible?.() ?? true;
    return entity;
  }
  function addPolyline(positions, color, width = 2, arcType = Cesium.ArcType.GEODESIC) {
    return addEntity(earth.getViewer().entities.add({
      polyline: { positions, width, material: mat(...color), arcType },
    }));
  }
  function linePositionsByLat(lat) {
    const p = [];
    for (let lon = -180; lon <= 180; lon += 3) p.push(Cesium.Cartesian3.fromDegrees(lon, lat, 1000));
    return p;
  }
  function linePositionsByLon(lon) {
    const p = [];
    for (let lat = -90; lat <= 90; lat += 3) p.push(Cesium.Cartesian3.fromDegrees(lon, lat, 1000));
    return p;
  }

  function addCleanup(fn) { cleanupFns.push(fn); }

  function clear() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    nextFrame = null;
    paused = false;
    cleanupFns.forEach((fn) => { try { fn(); } catch (_) {} });
    cleanupFns = [];
    if (clickHandler) { clickHandler.destroy(); clickHandler = null; }
    earth.cancelFlight?.(); // 取消启动时的飞行动画，避免覆盖演示定位
    const v = earth.getViewer();
    if (v && !v.isDestroyed()) {
      entities.forEach((e) => v.entities.remove(e));
      v.scene.terrainExaggeration = 1;
      v.scene.requestRender();
    }
    entities = [];
    solar.setSeasonDemo?.(false);
    solar.setRealScale?.(false);
    solar.setRevolveDemo?.(false);
    solar.setPlanetTour?.(false);
    solar.setOrderDemo?.(false);
    activeDemo = null;
  }

  // ===== 地球与地图 =====
  function graticule() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    earth.setCamera({ lon: 105, lat: 20, height: 2.4e7, });
    for (let lon = -180; lon < 180; lon += 30) {
      addPolyline(linePositionsByLon(lon), lon === 0 ? [1, 0.3, 0.3, 0.95] : [0.35, 0.66, 1, 0.8], lon === 0 ? 3 : 1.5);
      if (lon % 60 === 0 && lon !== -180) addLabel(lon, 0, `经线 ${lon}°`, [0.6, 0.8, 1], 3e6);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      addPolyline(linePositionsByLat(lat), lat === 0 ? [1, 0.3, 0.3, 0.95] : [1, 0.83, 0.35, 0.8], lat === 0 ? 4 : 1.5);
      addLabel(100, lat, `纬线 ${lat}°`, [1, 0.9, 0.5], 3e6);
    }
    addLabel(20, 2, '赤道 0°', [1, 0.4, 0.4], 4e6);
    onStatus('经纬网：蓝色竖线是经线，黄色横线是纬线，红色是赤道和本初子午线');
  }
  function equator() {
    setMode('earth');
    earth.setCamera({ lon: 20, lat: 10, height: 2.2e7, });
    addPolyline(linePositionsByLat(0), [1, 0.25, 0.25, 1], 6);
    addLabel(40, 0, '赤道 · 纬度 0° · 最长纬线', [1, 0.45, 0.45], 5e6);
    addLabel(120, 0, '赤道横穿地球中部', [1, 0.45, 0.45], 5e6);
    onStatus('赤道：0°纬线，最长，分南北半球');
  }
  function prime() {
    setMode('earth');
    earth.setCamera({ lon: 0, lat: 20, height: 2.2e7, });
    addPolyline(linePositionsByLon(0), [0.3, 1, 0.6, 1], 6);
    addLabel(0, 30, '本初子午线 · 经度 0°', [0.4, 1, 0.7], 5e6);
    addLabel(-0.128, 51.5, '格林尼治天文台', [1, 0.85, 0.4], 3e6);
    onStatus('本初子午线：全球高亮的0°经线，经度的起点，通过格林尼治');
  }
  function tropics() {
    setMode('earth');
    earth.setCamera({ lon: 60, lat: 0, height: 2.2e7, });
    addPolyline(linePositionsByLat(23.5), [1, 0.65, 0.15, 1], 5);
    addPolyline(linePositionsByLat(-23.5), [1, 0.65, 0.15, 1], 5);
    addLabel(80, 23.5, '北回归线 23.5°N', [1, 0.75, 0.3], 4e6);
    addLabel(80, -23.5, '南回归线 23.5°S', [1, 0.75, 0.3], 4e6);
    onStatus('南北回归线：太阳直射的最北和最南边界');
  }
  function polar() {
    setMode('earth');
    earth.setCamera({ lon: 60, lat: 10, height: 2.2e7, });
    addPolyline(linePositionsByLat(66.5), [0.3, 0.9, 1, 1], 5);
    addPolyline(linePositionsByLat(-66.5), [0.3, 0.9, 1, 1], 5);
    addLabel(60, 66.5, '北极圈 66.5°N', [0.5, 0.95, 1], 4e6);
    addLabel(60, -66.5, '南极圈 66.5°S', [0.5, 0.95, 1], 4e6);
    onStatus('南北极圈：极昼极夜的边界');
  }
  function global() {
    setMode('earth');
    earth.setCamera({ lon: 105, lat: 20, height: 2.4e7, });
    onStatus('地球的形状：两极稍扁、赤道略鼓的球体');
  }
  function drawMapOverlay(kind) {
    const overlay = document.getElementById('mapOverlay');
    const svg = document.getElementById('mapSvg');
    const title = document.getElementById('mapTitle');
    const data = kind === '洲' ? CONTINENTS : OCEANS;
    title.textContent = kind === '洲' ? '七大洲 · 点击地图上的洲查看介绍' : '四大洋 · 点击地图上的洋查看介绍';
    svg.innerHTML = '';
    data.forEach((d) => {
      const rgb = d.color.map((c) => Math.round(c * 255)).join(',');
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', d.poly.map((p) => `${p[0] + 180},${90 - p[1]}`).join(' '));
      poly.setAttribute('fill', `rgba(${rgb},0.5)`);
      poly.setAttribute('stroke', `rgb(${rgb})`);
      poly.addEventListener('click', () => onNarrate(d.name, d.intro));
      svg.appendChild(poly);
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', d.center[0] + 180);
      t.setAttribute('y', 90 - d.center[1]);
      t.textContent = d.name;
      svg.appendChild(t);
    });
    overlay.style.display = 'block';
    addCleanup(() => { overlay.style.display = 'none'; overlay.classList.remove('show'); });
  }
  function drawGeoOnEarth(data, kind) {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    data.forEach((d) => {
      const pts = d.poly.map((p) => Cesium.Cartesian3.fromDegrees(p[0], p[1], 1000));
      pts.push(pts[0].clone());
      const e = addPolyline(pts, [...d.color, 1], 3);
      e.name = d.name; e._intro = d.intro; e._kind = kind;
      addLabel(d.center[0], d.center[1], d.name, [...d.color, 1], 2e6);
    });
    bindClick(v);
    v.scene.requestRender();
  }
  function continents() {
    setMode('earth');
    earth.setCamera({ lon: 30, lat: 15, height: 2.2e7 });
    drawGeoOnEarth(CONTINENTS, '洲');
    onStatus('七大洲：在地球上点击任意一个洲的轮廓，下方显示介绍');
  }
  function oceans() {
    setMode('earth');
    earth.setCamera({ lon: 0, lat: 15, height: 2.2e7 });
    drawGeoOnEarth(OCEANS, '洋');
    onStatus('四大洋：在地球上点击任意一个洋的轮廓，下方显示介绍');
  }
  function bindClick(v) {
    clickHandler = new Cesium.ScreenSpaceEventHandler(v.scene.canvas);
    clickHandler.setInputAction((movement) => {
      const picked = v.scene.pick(movement.position);
      if (picked && picked.id && picked.id._intro) {
        const e = picked.id;
        onNarrate(`${e.name}（${e._kind}）`, e._intro);
        onStatus(`你点击了${e.name}：${e._intro.slice(0, 40)}…`);
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    addCleanup(() => clickHandler?.destroy());
  }

  // ===== 地形、海拔、比例尺 =====
  function mountain() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    v.scene.terrainExaggeration = 3;
    earth.setCamera({ lon: 86.925, lat: 27.988, height: 12000, pitch: Cesium.Math.toRadians(-25), });
    addLabel(86.925, 27.988, '珠穆朗玛峰 8849 m', [1, 0.9, 0.5], 9000);
    onStatus('山地：地形夸张3倍，侧视看山地起伏和坡度');
  }
  function plain() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    v.scene.terrainExaggeration = 1;
    earth.setCamera({ lon: 116.4, lat: 39.9, height: 30000, pitch: Cesium.Math.toRadians(-20), });
    addLabel(116.4, 39.9, '华北平原 · 海拔多在50米以下', [0.6, 0.9, 1], 1000);
    onStatus('平原：和山地对比，地面平坦、起伏很小');
  }
  function altitude() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    v.scene.terrainExaggeration = 2;
    earth.setCamera({ lon: 86.925, lat: 27.988, height: 15000, pitch: Cesium.Math.toRadians(-20), });
    addLabel(86.925, 27.988, '珠峰顶 · 海拔 8849 m', [1, 0.85, 0.4], 9000);
    addLabel(86.925, 27.9, '海平面 · 海拔 0 m', [0.5, 0.85, 1], 100);
    for (let h = 0; h <= 8000; h += 2000) addLabel(87.2, 27.99, `${h} m`, [0.8, 0.9, 1], h + 100);
    onStatus('海拔：从海平面0米到珠峰8849米的垂直高度');
  }
  function scaleDemo() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    const heights = [2.4e7, 5e6, 1e6, 2e5];
    const names = ['全球视角（小比例尺）', '洲际视角', '城市视角', '街道视角（大比例尺）'];
    let i = 0;
    earth.setCamera({ lon: 116.397, lat: 39.907, height: heights[0] });
    const tick = () => {
      scheduleFrame(tick);
      // 每3秒切换一个尺度
      const t = performance.now();
      if (!tick.last) tick.last = t;
      if (t - tick.last > 3000 && i < heights.length - 1) {
        tick.last = t; i++;
        earth.setCamera({ lon: 116.397, lat: 39.907, height: heights[i] });
        onStatus(`${names[i]}：高度 ${Math.round(heights[i]).toLocaleString()} m，比例尺逐渐变大`);
      }
    };
    tick();
    onStatus('比例尺演示：从全球逐步放大到街道，观察比例尺如何变化');
  }

  // ===== 地球运动 =====
  function timeAnimation(h = 1.5e7, label = '昼夜交替') {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    v.scene.globe.enableLighting = true;
    earth.setCamera({ lon: 116, lat: 30, height: h });
    const start = Cesium.JulianDate.now();
    const speed = 24 * 3600 / 20;
    let last = performance.now();
    const tick = () => {
      scheduleFrame(tick);
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      let sec = Cesium.JulianDate.secondsDifference(v.clock.currentTime, start) + dt * speed;
      if (sec > 24 * 3600) sec -= 24 * 3600;
      v.clock.currentTime = Cesium.JulianDate.addSeconds(start, sec, new Cesium.JulianDate());
      v.scene.requestRender();
    };
    tick();
    addCleanup(() => { v.clock.currentTime = Cesium.JulianDate.now(); v.scene.requestRender(); });
  }
  function rotate() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    v.scene.globe.enableLighting = true;
    // 相机固定看向地球，恒星标签作为不动的参照物
    earth.setCamera({ lon: 120, lat: 25, height: 1.8e7 });
    addLabel(160, 60, '★ 恒星参考点（不动）', [1, 0.85, 0.4], 2e7);
    addLabel(-60, -60, '★ 另一恒星（不动）', [1, 0.85, 0.4], 2e7);
    const start = Cesium.JulianDate.now();
    const speed = 24 * 3600 / 18;
    let last = performance.now();
    const tick = () => {
      scheduleFrame(tick);
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      let sec = Cesium.JulianDate.secondsDifference(v.clock.currentTime, start) + dt * speed;
      if (sec > 24 * 3600) sec -= 24 * 3600;
      v.clock.currentTime = Cesium.JulianDate.addSeconds(start, sec, new Cesium.JulianDate());
      v.scene.requestRender();
    };
    tick();
    addCleanup(() => { v.clock.currentTime = Cesium.JulianDate.now(); v.scene.requestRender(); });
    onStatus('地球自转：以不动的恒星为参照，看地球自西向东转一圈约24小时');
  }
  function daynight() {
    timeAnimation(1.5e7, '昼夜交替');
    onStatus('昼夜交替：盯住明暗分界线——晨昏线，向阳为昼、背阳为夜');
  }
  function sunrise() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    v.scene.globe.enableLighting = true;
    // 显示太阳并增强光晕，让日出日落可见
    v.scene.sun.show = true;
    v.scene.sun.glowFactor = 8;
    v.scene.skyAtmosphere.show = true;
    // 平行海平面视角：低高度 + 接近水平的俯仰角
    earth.setCamera({ lon: 116.397, lat: 39.907, height: 3000, pitch: Cesium.Math.toRadians(-4) });
    addLabel(116.397, 39.907, '北京 · 海平面视角', [1, 0.9, 0.5], 800);
    const start = Cesium.JulianDate.now();
    const speed = 24 * 3600 / 24; // 24秒演示一天
    let last = performance.now();
    const tick = () => {
      scheduleFrame(tick);
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      let sec = Cesium.JulianDate.secondsDifference(v.clock.currentTime, start) + dt * speed;
      if (sec > 24 * 3600) sec -= 24 * 3600;
      v.clock.currentTime = Cesium.JulianDate.addSeconds(start, sec, new Cesium.JulianDate());
      v.scene.requestRender();
    };
    tick();
    addCleanup(() => { v.clock.currentTime = Cesium.JulianDate.now(); v.scene.requestRender(); });
    onStatus('日出日落：平行海平面看太阳从东方升起、西方落下');
  }
  function polarDay() {
    setMode('earth');
    earth.setCamera({ lon: 0, lat: 85, height: 6e6, });
    timeAnimation(6e6, '北极上空');
    onStatus('极昼极夜：北极上空看24小时太阳不落或不升');
  }
  function timezone() {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    earth.setCamera({ lon: 30, lat: 30, height: 2.4e7, });
    const cities = [{ n: '北京 东八区', lon: 116, lat: 40, off: 8 }, { n: '伦敦 零时区', lon: 0, lat: 51, off: 0 }, { n: '纽约 西五区', lon: -74, lat: 41, off: -5 }];
    cities.forEach((c) => {
      addLabel(c.lon, c.lat, c.n, [1, 0.9, 0.5], 5e6);
      addPolyline([Cesium.Cartesian3.fromDegrees(c.lon, 30, 1e6), Cesium.Cartesian3.fromDegrees(c.lon, 31, 1e6)], [1, 0.6, 0.3, 1], 3);
    });
    const tick = () => {
      const now = new Date();
      const utc = now.getUTCHours();
      cities.forEach((c, i) => {
        const h = (utc + c.off + 24) % 24;
        const lbl = entities[i + 1];
        if (lbl && lbl.label) lbl.label.text = `${c.n} · 当地 ${String(h).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;
      });
    };
    tick();
    scheduleFrame(function t() { tick(); scheduleFrame(t); });
    onStatus('时差：东边时间早，北京比纽约早13小时');
  }
  function daylength() {
    setMode('earth');
    earth.setCamera({ lon: 100, lat: 30, height: 2.4e7, });
    addLabel(120, 60, '夏季：北半球昼长夜短', [1, 0.8, 0.4], 5e6);
    addLabel(120, -30, '冬季：南半球昼长夜短', [0.5, 0.8, 1], 5e6);
    addLabel(-60, 0, '赤道：全年昼夜平分', [0.6, 1, 0.7], 5e6);
    onStatus('昼夜长短：夏季昼长夜短，冬季相反，赤道全年平分');
  }
  function seasons() {
    setMode('solar');
    if (!solar.ready) solar.init();
    solar.setSeasonDemo(true);
    addCleanup(() => solar.setSeasonDemo(false));
    onStatus('四季形成：地轴倾斜+公转，节气平滑变化，无卡顿定格');
  }
  function revolve() {
    setMode('solar');
    if (!solar.ready) solar.init();
    solar.setRevolveDemo(true);
    addCleanup(() => solar.setRevolveDemo(false));
    onStatus('地球公转：地球绕太阳一圈是一年，方向自西向东');
  }

  // ===== 太阳系 =====
  function solarOverview() {
    setMode('solar');
    if (!solar.ready) solar.init();
    solar.showOverview();
    onStatus('太阳系大家族：太阳居中，八大行星与众多小天体绕它运行');
  }
  function eightPlanets() {
    setMode('solar');
    if (!solar.ready) solar.init();
    solar.setPlanetTour(true);
    addCleanup(() => solar.setPlanetTour(false));
    onStatus('八大行星：依次聚焦，认识每颗行星的特点');
  }
  function order() {
    setMode('solar');
    if (!solar.ready) solar.init();
    solar.setOrderDemo(true);
    addCleanup(() => solar.setOrderDemo(false));
    onStatus('行星顺序：由近到远，点击行星查看距离与公转周期');
  }
  function focusBody(key, msg) {
    setMode('solar');
    if (!solar.ready) solar.init();
    solar.focusBody(key);
    onStatus(msg || `聚焦天体：${key}`);
  }
  function realscale() {
    setMode('solar');
    if (!solar.ready) solar.init();
    solar.setRealScale(true);
    addCleanup(() => solar.setRealScale(false));
    onStatus('真实比例：行星缩小成小点，感受太空的空旷');
  }

  // ===== 天气 =====
  function weatherDemo(city) {
    const v = earth.getViewer();
    if (!v || v.isDestroyed()) return;
    setMode('earth');
    earth.setCamera({ lon: city.lon, lat: city.lat, height: city.h ?? 300000 });
    addLabel(city.lon, city.lat, city.name, [1, 0.9, 0.5], 15000);
    onStatus(`${city.name}：鼠标悬停可查看实时天气`);
  }

  const runners = {
    graticule, equator, prime, tropics, polar, shape: global, global,
    continents, oceans,
    mountain, plain, altitude, scale: scaleDemo,
    rotate, daynight, sunrise, polar_day: polarDay, timezone, daylength,
    seasons, revolve,
    solar_overview: solarOverview, eightplanets: eightPlanets, order,
    earth_focus: () => focusBody('Earth', '地球：我们生活的行星，有液态水和生命'),
    moon_focus: () => focusBody('Moon', '月球：地球唯一的天然卫星'),
    jupiter_focus: () => focusBody('Jupiter', '木星：卫星最多的行星，最大的四颗是伽利略卫星'),
    saturn_focus: () => focusBody('Saturn', '土星：有美丽的光环'),
    sun_focus: () => focusBody('Sun', '太阳：太阳系唯一的恒星'),
    realscale,
    weather: () => weatherDemo({ name: '北京', lon: 116.397, lat: 39.907 }),
    temp: () => weatherDemo({ name: '珠峰', lon: 86.925, lat: 27.988, h: 8000 }),
    wind: () => weatherDemo({ name: '北京', lon: 116.397, lat: 39.907 }),
    rain: () => weatherDemo({ name: '上海', lon: 121.47, lat: 31.23 }),
  };

  return {
    run(id) {
      clear();
      const fn = runners[id];
      if (!fn) return false;
      activeDemo = id;
      fn();
      const v = earth.getViewer();
      if (v && !v.isDestroyed()) v.scene.requestRender();
      return true;
    },
    stop() { clear(); },
    pause() {
      if (paused) return;
      paused = true;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    },
    resume() {
      if (!paused) return;
      paused = false;
      if (nextFrame) raf = requestAnimationFrame(nextFrame);
    },
    get active() { return activeDemo; },
  };
}
