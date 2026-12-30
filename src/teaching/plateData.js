export const BOUNDARY_TYPES = {
  SUB: { name: '汇聚边界 · 俯冲', movement: '板块相向运动，边界处发生俯冲' },
  OCB: { name: '汇聚边界 · 大洋', movement: '板块相向运动，形成大洋汇聚边界' },
  CCB: { name: '汇聚边界 · 大陆', movement: '板块相向运动，形成大陆碰撞边界' },
  OSR: { name: '离散边界 · 大洋扩张脊', movement: '两侧板块背向运动，岩浆上涌并形成新洋壳' },
  CRB: { name: '离散边界 · 大陆裂谷', movement: '大陆地壳受拉张而分离，形成裂谷' },
  OTF: { name: '转换边界 · 大洋断层', movement: '两侧板块沿边界水平错动' },
  CTF: { name: '转换边界 · 大陆断层', movement: '两侧板块沿边界水平错动' },
};

export const PLATE_COLORS = {
  SUB: [1, 0.42, 0.34], OCB: [1, 0.42, 0.34], CCB: [1, 0.42, 0.34],
  OSR: [0.3, 0.9, 0.67], CRB: [0.3, 0.9, 0.67],
  OTF: [1, 0.75, 0.32], CTF: [1, 0.75, 0.32],
};

export function parsePlateSteps(csv) {
  const rows = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const header = rows.shift()?.split(',') || [];
  const column = (name) => header.indexOf(name);
  const required = ['PlateBoundIdentifer', 'StartLong', 'StartLat', 'FinalLong', 'FinalLat', 'StepClass'];
  const missing = required.filter((name) => column(name) < 0);
  if (missing.length) throw new Error(`板块数据缺少字段：${missing.join(', ')}`);

  const features = [];
  for (const row of rows) {
    const values = row.split(',');
    const get = (name) => {
      const index = column(name);
      return index < 0 ? '' : values[index]?.trim() || '';
    };
    const pair = get('PlateBoundIdentifer');
    const type = get('StepClass').toUpperCase();
    const coordinates = [get('StartLong'), get('StartLat'), get('FinalLong'), get('FinalLat')];
    if (coordinates.some((value) => !value)) continue;
    const [startLon, startLat, endLon, endLat] = coordinates.map(Number);
    if (!pair || !BOUNDARY_TYPES[type] || ![startLon, startLat, endLon, endLat].every(Number.isFinite)) continue;

    const previous = features[features.length - 1];
    const isContinuation = get('PlateBoundContinuity') === 'TRUE'
      && get('StepContinuity') === 'TRUE'
      && previous?.properties.__platePair === pair
      && previous?.properties.__plateType === type;
    const normalizeLongitude = (longitude) => ((longitude + 180) % 360 + 360) % 360 - 180;
    const start = [normalizeLongitude(startLon), startLat];
    const end = [normalizeLongitude(endLon), endLat];
    const movement = BOUNDARY_TYPES[type];
    const [plateA, plateB] = pair.replace(/[\\/]/g, '-').split('-');
    const speed = Number(get('VelocityLeft'));
    const azimuth = Number(get('VelocityAzimuth'));
    const direction = Number.isFinite(azimuth)
      ? `${azimuth}°（从正北顺时针）`
      : '方向数据不可用';
    const speedText = Number.isFinite(speed) ? `速度约 ${speed} mm/年` : '速度数据不可用';
    const movementText = `${movement.movement}；${plateA} 相对 ${plateB} 的${speedText}，方位角 ${direction}`;

    if (isContinuation) {
      previous.geometry.coordinates.push(end);
    } else {
      features.push({
        type: 'Feature',
        properties: {
          __platePair: pair,
          __plateType: type,
          __geoKind: '板块边界',
          __geoName: `${plateA}–${plateB} 板块边界`,
          __geoArea: movement.name,
          __geoFeatures: movementText,
          __geoColor: type,
        },
        geometry: { type: 'LineString', coordinates: [start, end] },
      });
    }
  }
  if (!features.length) throw new Error('板块边界数据没有可用的分类线段');
  return {
    type: 'FeatureCollection',
    features: features.map(({ properties, ...feature }) => {
      const { __platePair, __plateType, ...displayProperties } = properties;
      return { ...feature, properties: displayProperties };
    }),
  };
}
