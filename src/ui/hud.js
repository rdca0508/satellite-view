// HUD：UTC 时钟、FPS、实时经纬度/高度、加载进度、说明面板
export function createHud() {
  const statusEl = document.getElementById('status');
  const hudEl = document.getElementById('hud');
  const progressEl = document.getElementById('progress');
  const aboutToggle = document.getElementById('aboutToggle');
  const about = document.getElementById('about');

  let mode = 'earth';
  let data = { lon: '--', lat: '--', height: 0, level: '' };
  let customStatus = '';
  let progressTimer = null;

  aboutToggle.addEventListener('click', () => {
    about.style.display = about.style.display === 'block' ? 'none' : 'block';
  });

  function render() {
    const coord = mode === 'earth'
      ? `地球 · ${data.lat}°, ${data.lon}° · ${Number(data.height).toLocaleString()} m`
      : '太阳系 · 示意比例';
    hudEl.textContent = coord;
    if (customStatus) statusEl.textContent = customStatus;
  }

  return {
    setMode(m) { mode = m; render(); },
    setData(d) { data = d; render(); },
    setStatus(text) { customStatus = text; render(); },
    setProgress(pct) {
      progressEl.style.width = `${pct}%`;
      progressEl.style.opacity = '1';
      clearTimeout(progressTimer);
      progressTimer = setTimeout(() => { progressEl.style.opacity = '0'; progressEl.style.width = '0%'; }, 400);
    },
  };
}
