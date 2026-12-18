import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const TEX = (name) => `./textures/${name}.jpg`;

// 示意比例：天体半径与轨道距离均经压缩/放大，保证可见（非真实比例）
// 约20个真实天体：太阳+8行星+月球+冥王星+主要卫星，全部使用公开真实纹理
const BODIES = [
  { key: 'Sun',     name: '太阳',   radius: 6,   orbit: 0,    period: 0,   spin: 0.002, tilt: 0,     tex: TEX('2k_sun'),          emissive: true },
  { key: 'Mercury', name: '水星',   radius: 0.8, orbit: 16,   period: 8,   spin: 0.004, tilt: 0.03,  tex: TEX('2k_mercury') },
  { key: 'Venus',   name: '金星',   radius: 1.5, orbit: 22,   period: 13,  spin: -0.002, tilt: 3.09, tex: TEX('2k_venus_surface') },
  { key: 'Earth',   name: '地球',   radius: 1.6, orbit: 30,   period: 18,  spin: 0.02,  tilt: 0.41,  tex: TEX('2k_earth_daymap') },
  { key: 'Moon',    name: '月球',   radius: 0.45,orbit: 3.2,  period: 4,   spin: 0.005, tilt: 0.1,   tex: TEX('2k_moon'), parent: 'Earth' },
  { key: 'Mars',    name: '火星',   radius: 1.0, orbit: 42,   period: 26,  spin: 0.018, tilt: 0.44,  tex: TEX('2k_mars') },
  { key: 'Phobos',  name: '火卫一', radius: 0.20,orbit: 1.9,  period: 2,   spin: 0.01,  tilt: 0.02,  tex: TEX('phobos'), parent: 'Mars' },
  { key: 'Deimos',  name: '火卫二', radius: 0.16,orbit: 2.8,  period: 3,   spin: 0.01,  tilt: 0.02,  tex: TEX('deimos'), parent: 'Mars' },
  { key: 'Jupiter', name: '木星',   radius: 4.5, orbit: 62,   period: 46,  spin: 0.04,  tilt: 0.05,  tex: TEX('2k_jupiter') },
  { key: 'Io',      name: '木卫一', radius: 0.38,orbit: 6.3,  period: 3,   spin: 0.006, tilt: 0.01,  tex: TEX('io'), parent: 'Jupiter' },
  { key: 'Europa',  name: '木卫二', radius: 0.32,orbit: 7.6,  period: 4,   spin: 0.006, tilt: 0.01,  tex: TEX('europa'), parent: 'Jupiter' },
  { key: 'Ganymede',name: '木卫三', radius: 0.52,orbit: 9.1,  period: 6,   spin: 0.006, tilt: 0.01,  tex: TEX('ganymede'), parent: 'Jupiter' },
  { key: 'Callisto',name: '木卫四', radius: 0.48,orbit: 10.6, period: 8,   spin: 0.006, tilt: 0.01,  tex: TEX('callisto'), parent: 'Jupiter' },
  { key: 'Saturn',  name: '土星',   radius: 3.8, orbit: 82,   period: 62,  spin: 0.038, tilt: 0.47,  tex: TEX('2k_saturn'), ring: true },
  { key: 'Titan',   name: '土卫六', radius: 0.46,orbit: 8.4,  period: 7,   spin: 0.006, tilt: 0.02,  tex: TEX('titan'), parent: 'Saturn' },
  { key: 'Uranus',  name: '天王星', radius: 2.4, orbit: 100,  period: 80,  spin: 0.03,  tilt: 1.71,  tex: TEX('2k_uranus') },
  { key: 'Neptune', name: '海王星', radius: 2.3, orbit: 116,  period: 96,  spin: 0.032, tilt: 0.49,  tex: TEX('2k_neptune') },
  { key: 'Triton',  name: '海卫一', radius: 0.34,orbit: 5.0,  period: 5,   spin: 0.006, tilt: 0.02,  tex: TEX('triton'), parent: 'Neptune' },
  { key: 'Pluto',   name: '冥王星', radius: 0.5, orbit: 132,  period: 110, spin: 0.008, tilt: 3.4,   tex: TEX('pluto') },
];

// 供 UI 下拉使用
export const SOLAR_BODIES = BODIES.map((b) => ({ key: b.key, name: b.name }));

function makeLabelSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = '28px sans-serif';
  ctx.fillStyle = '#dceaff';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
  ctx.fillText(text, 128, 40);
  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, sizeAttenuation: false }));
  sprite.scale.set(0.16, 0.04, 1);
  return sprite;
}

export function createSolar({ onStatus = () => {}, onSelect = () => {}, onProgress = () => {} } = {}) {
  let renderer, scene, camera, controls, raf, clock;
  let ready = false;
  const objects = new Map();
  const focusState = { key: null, targetPos: new THREE.Vector3(), active: false };
  let simTime = 0;
  let seasonDemo = false;
  let seasonPauseUntil = 0;
  let seasonStage = -1;
  let tourTimer = null;
  let orderDemo = false;

  function buildScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02040a);
    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.01, 2000);
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const container = document.getElementById('solarContainer');
    container.appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 0.8;
    controls.maxDistance = 400;

    // 星空背景
    const starGeo = new THREE.SphereGeometry(900, 32, 16);
    const starMat = new THREE.MeshBasicMaterial({ color: 0x0a1020, side: THREE.BackSide });
    const starSphere = new THREE.Mesh(starGeo, starMat);
    scene.add(starSphere);
    const loader = new THREE.TextureLoader();
    loader.load(TEX('2k_stars_milky_way'), (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      starMat.map = t; starMat.color.set(0xffffff); starMat.needsUpdate = true;
    }, undefined, () => {});

    // 灯光：太阳点光源 + 微弱环境光
    scene.add(new THREE.PointLight(0xffffff, 3, 0, 0.6));
    scene.add(new THREE.AmbientLight(0x404050, 0.35));

    // 天体
    BODIES.forEach((def) => {
      const group = new THREE.Group();
      const geo = new THREE.SphereGeometry(def.radius, 48, 32);
      const mat = def.emissive
        ? new THREE.MeshBasicMaterial({ color: 0xffffff })
        : new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.z = def.tilt;
      mesh.userData.key = def.key;
      group.add(mesh);
      loader.load(def.tex, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        mat.map = t;
        if (!def.emissive) mat.emissive = new THREE.Color(0x111111), mat.emissiveMap = t, mat.emissiveIntensity = 0.06;
        mat.needsUpdate = true;
        onProgress(Math.round((loadedCount++ / BODIES.length) * 100));
      }, undefined, () => { mat.color.set(colorFor(def.key)); onProgress(Math.round((loadedCount++ / BODIES.length) * 100)); });

      // 土星环
      if (def.ring) {
        const ringGeo = new THREE.RingGeometry(def.radius * 1.3, def.radius * 2.3, 96);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xd8c9a8, side: THREE.DoubleSide, transparent: true, opacity: 0.7 });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      }

      const label = makeLabelSprite(def.name);
      label.position.set(0, def.radius + 1.6, 0);
      group.add(label);

      scene.add(group);
      objects.set(def.key, { def, group, mesh, label });
    });

    // 轨道线
    BODIES.filter((b) => b.orbit > 0 && !b.parent).forEach((b) => {
      const pts = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * b.orbit, 0, Math.sin(a) * b.orbit));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      scene.add(new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: 0x2a4a70, transparent: true, opacity: 0.45 })));
    });

    // 默认：太阳视角（看向太阳，周围行星可见）
    const sunDist = 6 * 6 + 2; // 半径6 × 观察系数 + 余量
    camera.position.set(sunDist * 0.5, sunDist * 0.3, sunDist * 0.8);
    controls.target.set(0, 0, 0);
    controls.update();
    focusState.key = 'Sun';
    onSelect('太阳');
  }

  let loadedCount = 0;

  function colorFor(key) {
    const map = {
      Sun: 0xffcc33, Mercury: 0x9a9a9a, Venus: 0xd9b06b, Earth: 0x3a86ff, Moon: 0xcfd8e3,
      Mars: 0xd9603b, Phobos: 0x8a7a6a, Deimos: 0x9a8a7a,
      Jupiter: 0xd9b48f, Io: 0xe8d060, Europa: 0xd8cfc0, Ganymede: 0x9a9088, Callisto: 0x7a7068,
      Saturn: 0xe0c98a, Titan: 0xd8a060, Uranus: 0x9fd8e0, Neptune: 0x4a6fd6,
      Triton: 0xc8b8d8, Pluto: 0xb0a89a,
    };
    return map[key] ?? 0xffffff;
  }

  function getPosition(def, time) {
    if (def.orbit === 0) return new THREE.Vector3(0, 0, 0); // 太阳固定在原点
    const a = (time / def.period) * Math.PI * 2 + BODIES.indexOf(def) * 0.6;
    if (def.parent) {
      const parent = BODIES.find((b) => b.key === def.parent);
      const pp = getPosition(parent, time);
      return new THREE.Vector3(pp.x + Math.cos(a) * def.orbit, pp.y, pp.z + Math.sin(a) * def.orbit);
    }
    return new THREE.Vector3(Math.cos(a) * def.orbit, 0, Math.sin(a) * def.orbit);
  }

  function focusBody(key, immediate = false) {
    const obj = objects.get(key);
    if (!obj) return false;
    focusState.key = key;
    onSelect(obj.def.name);
    onStatus(`太阳系 · 聚焦 ${obj.def.name}`);
    if (immediate) {
      const pos = getPosition(obj.def, simTime);
      const dir = key === 'Moon' ? new THREE.Vector3(0.6, 0.35, 0.9).normalize() : new THREE.Vector3(1, 0.5, 1).normalize();
      const dist = obj.def.radius * (key === 'Sun' ? 6 : 4) + 2;
      camera.position.copy(pos.clone().add(dir.multiplyScalar(dist)));
      controls.target.copy(pos);
      controls.update();
    } else {
      focusState.targetPos.copy(getPosition(obj.def, simTime));
      focusState.active = true;
    }
    return true;
  }

  function animate() {
    raf = requestAnimationFrame(animate);
    if (!ready) return;
    const dt = clock.getDelta();
    if (seasonDemo) {
      // 平滑公转，不卡顿定格；节气切换只更新提示文字
      simTime += dt * 1.6;
      const earthDef = BODIES.find((b) => b.key === 'Earth');
      const stage = Math.floor((simTime % earthDef.period) / (earthDef.period / 4));
      if (stage !== seasonStage) {
        seasonStage = stage;
        const names = ['春分 · 太阳直射赤道', '夏至 · 太阳直射北回归线', '秋分 · 太阳直射赤道', '冬至 · 太阳直射南回归线'];
        onStatus(`四季形成：${names[stage]}`);
      }
    } else {
      simTime += dt * 1.2;
    }
    objects.forEach(({ def, group, mesh }) => {
      const p = getPosition(def, simTime);
      group.position.copy(p);
      mesh.rotation.y += def.spin;
    });
    if (focusState.active && focusState.key) {
      const obj = objects.get(focusState.key);
      const tp = getPosition(obj.def, simTime);
      const dist = obj.def.radius * (focusState.key === 'Sun' ? 6 : 4) + 2;
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 1e-6) dir.set(1, 0.5, 1);
      dir.normalize();
      const desired = tp.clone().add(dir.multiplyScalar(dist));
      camera.position.lerp(desired, 0.06);
      controls.target.lerp(tp, 0.08);
      if (camera.position.distanceTo(desired) < 0.4) focusState.active = false;
    } else if (focusState.key) {
      // 跟随选中天体平移相机
      const obj = objects.get(focusState.key);
      const tp = getPosition(obj.def, simTime);
      const delta = tp.clone().sub(controls.target);
      camera.position.add(delta);
      controls.target.copy(tp);
    }
    controls.update();
    renderer.render(scene, camera);
  }

  function onResize() {
    if (!renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);

  function onPointer() {
    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    renderer.domElement.addEventListener('click', (e) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
      ray.setFromCamera(mouse, camera);
      const hits = ray.intersectObjects([...objects.values()].map((o) => o.mesh), false);
      if (hits.length) {
        const key = hits[0].object.userData.key;
        focusBody(key);
        if (orderDemo) {
          const def = BODIES.find((b) => b.key === key);
          const facts = { Mercury: '离太阳0.39天文单位，公转88天', Venus: '0.72天文单位，225天', Earth: '1天文单位，365天', Mars: '1.52天文单位，687天', Jupiter: '5.2天文单位，11.9年', Saturn: '9.6天文单位，29.5年', Uranus: '19.2天文单位，84年', Neptune: '30.1天文单位，165年' };
          if (facts[key]) onStatus(`${def.name}：${facts[key]}`);
        }
      }
    });
    // 双击空白处返回太阳系全景
    renderer.domElement.addEventListener('dblclick', (e) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
      ray.setFromCamera(mouse, camera);
      const hits = ray.intersectObjects([...objects.values()].map((o) => o.mesh), false);
      if (!hits.length) {
        focusState.key = null;
        camera.position.set(0, 90, 210);
        controls.target.set(0, 0, 0);
        controls.update();
        onStatus('已返回太阳系全景');
      }
    });
  }

  return {
    init() {
      if (ready) return;
      buildScene();
      onPointer();
      clock = new THREE.Clock();
      ready = true;
      animate();
    },
    dispose() {
      ready = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      objects.forEach(({ mesh, label }) => {
        mesh.geometry.dispose();
        if (mesh.material.map) mesh.material.map.dispose();
        mesh.material.dispose();
        label.material.map.dispose(); label.material.dispose();
      });
      objects.clear();
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      renderer = null;
    },
    focusBody,
    setSeasonDemo(on) {
      if (!ready) return;
      seasonDemo = !!on;
      seasonStage = -1;
      seasonPauseUntil = 0;
      if (on) {
        focusState.key = null;
        focusState.active = false;
        camera.position.set(0, 60, 150);
        controls.target.set(0, 0, 0);
        controls.update();
      } else {
        // 停止演示：清除焦点跟随，恢复默认太阳视角
        focusState.key = null;
        focusState.active = false;
        camera.position.set(38, 18, 48);
        controls.target.set(0, 0, 0);
        controls.update();
      }
    },
    showOverview() {
      focusState.key = null;
      camera.position.set(0, 90, 210);
      controls.target.set(0, 0, 0);
      controls.update();
    },
    setRevolveDemo(on) {
      if (!ready) return;
      clearInterval(tourTimer);
      if (!on) { seasonDemo = false; return; }
      seasonDemo = false;
      focusState.key = null;
      camera.position.set(0, 95, 230);
      controls.target.set(0, 0, 0);
      controls.update();
      // 相机跟随地球公转
      tourTimer = setInterval(() => {
        const earthObj = objects.get('Earth');
        if (earthObj) controls.target.copy(earthObj.group.position);
      }, 100);
    },
    setPlanetTour(on) {
      if (!ready) return;
      clearInterval(tourTimer);
      if (!on) return;
      const keys = ['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
      let i = 0;
      const step = () => { if (i < keys.length) focusBody(keys[i++]); };
      step();
      tourTimer = setInterval(() => {
        if (i < keys.length) step();
        else { clearInterval(tourTimer); showOverview(); onStatus('八大行星巡览结束，已返回太阳系全景'); }
      }, 5000);
    },
    setOrderDemo(on) {
      if (!ready) return;
      clearInterval(tourTimer);
      orderDemo = !!on;
      if (on) {
        focusState.key = null;
        camera.position.set(0, 80, 260);
        controls.target.set(0, 0, 0);
        controls.update();
      }
    },
    setRealScale(on) {
      if (!ready) return;
      // 示意比例 → 真实感：行星缩到接近真实视觉大小（小点），体会太空空旷
      objects.forEach(({ def, mesh }) => {
        if (def.key === 'Sun') return;
        mesh.scale.setScalar(on ? 0.08 : 1);
      });
      focusState.key = null;
      camera.position.set(0, 140, 320);
      controls.target.set(0, 0, 0);
      controls.update();
    },
    zoom(factor) {
      if (!ready || !controls) return;
      const offset = camera.position.clone().sub(controls.target);
      const dist = offset.length() * factor;
      camera.position.copy(controls.target.clone().add(offset.normalize().multiplyScalar(Math.max(0.5, Math.min(500, dist)))));
      controls.update();
    },
    hasBody: (key) => objects.has(key),
    pause() { if (clock) clock.stop(); },
    resume() { if (clock) clock.start(); },
    get ready() { return ready; },
  };
}
