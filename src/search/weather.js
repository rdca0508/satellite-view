// Open-Meteo 免 key 天气查询（非商业，<10000次/天）
// 文档：https://open-meteo.com/en/docs
const CACHE_MS = 10 * 60 * 1000; // 缓存10分钟
const cache = new Map();

const WMO = {
  0: '晴', 1: '大部晴朗', 2: '局部多云', 3: '阴', 45: '雾', 48: '雾凇',
  51: '小毛毛雨', 53: '毛毛雨', 55: '强毛毛雨', 56: '冻毛毛雨', 57: '强冻毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '强冻雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '米雪', 80: '小阵雨', 81: '中阵雨', 82: '强阵雨',
  85: '小阵雪', 86: '大阵雪', 95: '雷阵雨', 96: '雷暴伴冰雹', 99: '强雷暴伴冰雹',
};

export async function getWeather(lat, lon, signal) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: lat.toFixed(3), longitude: lon.toFixed(3),
    current: 'temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m',
    timezone: 'auto', forecast_days: '1',
  });
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`天气服务 HTTP ${res.status}`);
  const j = await res.json();
  const c = j.current;
  const data = {
    temp: Math.round(c.temperature_2m),
    code: c.weather_code,
    desc: WMO[c.weather_code] || '未知',
    wind: Math.round(c.wind_speed_10m),
    humidity: c.relative_humidity_2m,
    time: c.time, // 当地 ISO 时间（含时区）
    tz: j.timezone,
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}
