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
  let fps = 0;
  let frames = 0;
  let lastFpsAt = performance.now();
  let progressTimer = null;

  aboutToggle.addEventListener('click', () => {
    about.style.display = about.style.display === 'block' ? 'none' : 'block';
  });

  function tick() {
    frames++;
    const now = performance.now();
    if (now - lastFpsAt >= 1000) {
      fps = Math.round((frames * 1000) / (now - lastFpsAt));
      frames = 0; lastFpsAt = now;
      render();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function render() {
    const utc = new Date().toISOString().slice(11, 19);
    const coord = mode === 'earth'
      ? ` lat ${data.lat}°  lon ${data.lon}°\n 高度 ${Number(data.height).toLocaleString()} m`
      : ' 太阳系示意模式';
    hudEl.textContent = ` UTC ${utc}  |  ${fps} FPS\n模式 ${mode === 'earth' ? '地球' : '太阳系'}${coord}`;
    if (customStatus) statusEl.textContent = customStatus;
  }

  setInterval(render, 500);

  return {
    setMode(m) { mode = m; render(); },
    setData(d) { data = d; },
    setStatus(text) { customStatus = text; render(); },
    setProgress(pct) {
      progressEl.style.width = `${pct}%`;
      progressEl.style.opacity = '1';
      clearTimeout(progressTimer);
      progressTimer = setTimeout(() => { progressEl.style.opacity = '0'; progressEl.style.width = '0%'; }, 400);
    },
  };
}
