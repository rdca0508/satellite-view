import { CONCEPTS, CATEGORIES, findConcept } from './concepts.js';
import { NARRATIONS } from './narrations.js';
import { CONTINENTS as MAP_CONTINENTS, OCEANS as MAP_OCEANS } from './geoData.js';

export function createTeachingUI({ demos, onStatus = () => {}, onFly = () => {} }) {
  const panel = document.getElementById('teachPanel');
  const search = document.getElementById('teachSearch');
  const info = document.getElementById('teachInfo');
  const list = document.getElementById('teachList');
  const handle = document.getElementById('teachHandle');
  const dialogue = document.getElementById('dialogue');
  const dialogueText = document.getElementById('dialogueText');
  const expandBtn = document.getElementById('dialogueExpand');
  const progress = document.getElementById('teachProgress');
  const step = document.getElementById('teachStep');
  const previous = document.getElementById('teachPrevious');
  const next = document.getElementById('teachNext');
  const pauseButton = document.getElementById('teachPause');
  let current = null;
  let currentIndex = -1;
  let typeTimer = null;
  let delayTimer = null;
  let dialogueFull = '';
  let typedChars = 0;
  let typingDelay = 0;
  let delayStartedAt = 0;
  let paused = false;

  // 渲染分类目录
  CATEGORIES.forEach((cat) => {
    const h = document.createElement('div');
    h.className = 'cat';
    h.textContent = cat;
    list.appendChild(h);
    CONCEPTS.filter((c) => c.cat === cat).forEach((c) => {
      const b = document.createElement('button');
      b.className = 'item';
      b.textContent = c.name;
      b.dataset.id = c.id;
      b.addEventListener('click', () => runConcept(c.id));
      list.appendChild(b);
    });
  });

  function setActiveButton(id) {
    list.querySelectorAll('.item').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
  }

  function updateProgress() {
    progress.max = CONCEPTS.length;
    progress.value = currentIndex < 0 ? 0 : currentIndex + 1;
    step.textContent = currentIndex < 0 ? '未开始' : `${currentIndex + 1} / ${CONCEPTS.length}`;
    previous.disabled = currentIndex <= 0;
    next.disabled = currentIndex < 0 || currentIndex >= CONCEPTS.length - 1;
  }

  function showInfo(c, running) {
    info.innerHTML = `<span class="tag">${c.cat}</span><br><b>${c.name}</b><br><div class="explanation">${c.text}</div>` +
      (running ? '<div style="color:#9fe0b0;margin-top:8px">▶ 演示进行中… 可点"停止演示"返回自由探索</div>' : '');
  }

  function typeNext() {
    typeTimer = setInterval(() => {
      typedChars++;
      dialogueText.textContent = dialogueFull.slice(0, typedChars);
      dialogueText.scrollTop = dialogueText.scrollHeight;
      if (typedChars >= dialogueFull.length) {
        clearInterval(typeTimer);
        typeTimer = null;
      }
    }, 18);
  }

  function startTyping() {
    if (paused || !dialogueFull || typedChars >= dialogueFull.length) return;
    if (typingDelay > 0) {
      delayStartedAt = performance.now();
      delayTimer = setTimeout(() => {
        delayTimer = null;
        typingDelay = 0;
        typeNext();
      }, typingDelay);
    } else typeNext();
  }

  function pauseTyping() {
    if (delayTimer) {
      clearTimeout(delayTimer);
      typingDelay = Math.max(0, typingDelay - (performance.now() - delayStartedAt));
      delayTimer = null;
    }
    if (typeTimer) {
      clearInterval(typeTimer);
      typeTimer = null;
    }
  }

  function clearTyping() {
    clearTimeout(delayTimer);
    clearInterval(typeTimer);
    delayTimer = null;
    typeTimer = null;
    dialogueFull = '';
    typedChars = 0;
    typingDelay = 0;
  }

  // 电影式对白：3秒后开始逐字打字，出完保持显示
  function playDialogue(c) {
    clearTyping();
    dialogueFull = NARRATIONS[c.id] || c.text || '';
    dialogue.style.display = 'block';
    dialogueShow.style.display = 'none';
    dialogue.classList.remove('expanded');
    dialogueText.textContent = '';
    expandBtn.style.display = dialogueFull.length > 110 ? 'inline-block' : 'none';
    expandBtn.textContent = '▼ 展开全文';
    typingDelay = 3000;
    startTyping();
  }

  function showMap(kind) {
    const overlay = document.getElementById('mapOverlay');
    const svg = document.getElementById('mapSvg');
    const title = document.getElementById('mapTitle');
    if (!overlay || !svg) return;
    const data = kind === '洲' ? MAP_CONTINENTS : MAP_OCEANS;
    title.textContent = kind === '洲' ? '七大洲 · 点击地图上的洲查看介绍' : '四大洋 · 点击地图上的洋查看介绍';
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    data.forEach((d) => {
      const rgb = d.color.map((c) => Math.round(c * 255)).join(',');
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', d.poly.map((p) => `${p[0] + 180},${90 - p[1]}`).join(' '));
      poly.setAttribute('fill', `rgba(${rgb},0.55)`);
      poly.setAttribute('stroke', `rgb(${rgb})`);
      poly.addEventListener('click', () => narrate(d.name, d.intro));
      svg.appendChild(poly);
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', d.center[0] + 180);
      t.setAttribute('y', 90 - d.center[1]);
      t.textContent = d.name;
      svg.appendChild(t);
    });
    overlay.style.display = 'block';
  }

  function runConcept(id) {
    const c = CONCEPTS.find((x) => x.id === id);
    if (!c) return;
    current = c;
    currentIndex = CONCEPTS.indexOf(c);
    paused = false;
    pauseButton.textContent = '⏸ 暂停';
    pauseButton.title = '暂停演示';
    window.speechSynthesis?.cancel();
    updateProgress();
    setActiveButton(id);
    document.getElementById('mapOverlay').style.display = 'none';
    playDialogue(c);
    if (c.action === 'demo') {
      showInfo(c, demos.run(c.demo));
    } else if (c.action === 'fly') {
      demos.stop();
      onFly(c);
      showInfo(c, false);
      onStatus(`定位到 ${c.name}`);
    } else {
      demos.stop();
      showInfo(c, false);
      onStatus(`${c.name}：${c.text.slice(0, 30)}…`);
    }
  }

  previous.addEventListener('click', () => {
    if (currentIndex > 0) runConcept(CONCEPTS[currentIndex - 1].id);
  });
  next.addEventListener('click', () => {
    if (currentIndex >= 0 && currentIndex < CONCEPTS.length - 1) runConcept(CONCEPTS[currentIndex + 1].id);
  });
  pauseButton.addEventListener('click', () => {
    if (!current) return;
    paused = !paused;
    if (paused) {
      demos.pause?.();
      window.speechSynthesis?.pause();
      pauseTyping();
    } else {
      demos.resume?.();
      window.speechSynthesis?.resume();
      startTyping();
    }
    pauseButton.textContent = paused ? '▶ 继续' : '⏸ 暂停';
    pauseButton.title = paused ? '继续演示' : '暂停演示';
    onStatus(paused ? '教学演示已暂停' : '教学演示已继续');
  });

  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = search.value.trim();
    if (!q) return;
    const c = findConcept(q);
    if (c) runConcept(c.id);
    else {
      dialogue.style.display = 'block';
      dialogueText.textContent = `没有找到"${q}"这个教学概念。可以试试：经纬线、赤道、四季形成、太阳系大家族。`;
      clearTyping();
    }
  });

  const dialogueShow = document.getElementById('dialogueShow');
  document.getElementById('dialogueHide').addEventListener('click', () => {
    clearTyping();
    dialogue.style.display = 'none';
    dialogueShow.style.display = 'block';
  });
  dialogueShow.addEventListener('click', () => {
    dialogue.style.display = 'block';
    dialogueShow.style.display = 'none';
    if (current) {
      const full = NARRATIONS[current.id] || current.text || '';
      clearTyping();
      dialogueText.textContent = full; // 恢复时直接显示全文，不再打字
      expandBtn.style.display = full.length > 110 ? 'inline-block' : 'none';
    }
  });
  document.getElementById('teachClose').addEventListener('click', close);
  document.getElementById('teachStop').addEventListener('click', () => {
    demos.stop();
    window.speechSynthesis?.cancel();
    clearTyping();
    dialogue.style.display = 'none';
    dialogueShow.style.display = 'none';
    document.getElementById('mapOverlay').style.display = 'none';
    setActiveButton(null);
    paused = false;
    pauseButton.textContent = '⏸ 暂停';
    updateProgress();
    if (current) showInfo(current, false);
    onStatus('演示已停止 · 自由探索模式');
  });
  document.getElementById('teachSpeak').addEventListener('click', () => {
    if (!current) return;
    if (!('speechSynthesis' in window)) { onStatus('当前浏览器不支持语音朗读'); return; }
    clearTyping();
    const text = NARRATIONS[current.id] || current.text;
    dialogue.style.display = 'block';
    dialogue.classList.add('expanded');
    dialogueText.textContent = text;
    const explanation = info.querySelector('.explanation');
    if (explanation) explanation.textContent = text;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 0.92;
    u.onboundary = (event) => {
      if (event.name !== 'word' && event.name !== 'sentence') return;
      const start = event.charIndex || 0;
      const length = event.charLength || 1;
      const marker = document.createElement('mark');
      marker.className = 'speech-highlight';
      marker.textContent = text.slice(start, start + length);
      dialogueText.replaceChildren(
        document.createTextNode(text.slice(0, start)),
        marker,
        document.createTextNode(text.slice(start + length)),
      );
      if (explanation) {
        const infoMarker = document.createElement('mark');
        infoMarker.className = 'speech-highlight';
        infoMarker.textContent = text.slice(start, start + length);
        explanation.replaceChildren(
          document.createTextNode(text.slice(0, start)),
          infoMarker,
          document.createTextNode(text.slice(start + length)),
        );
      }
    };
    u.onend = () => {
      dialogueText.textContent = text;
      if (current) showInfo(current, Boolean(demos.active));
    };
    window.speechSynthesis.speak(u);
  });
  expandBtn.addEventListener('click', () => {
    const expanded = dialogue.classList.toggle('expanded');
    expandBtn.textContent = expanded ? '▲ 收起' : '▼ 展开全文';
  });

  // 点击洲洋等交互后，直接显示新对白（无打字效果）
  function narrate(title, text) {
    clearTimeout(delayTimer); clearInterval(typeTimer);
    dialogue.style.display = 'block';
    dialogue.classList.add('expanded');
    dialogueText.textContent = `${title}：${text}`;
    expandBtn.style.display = 'inline-block';
    expandBtn.textContent = '▲ 收起';
  }

  function open() {
    panel.classList.add('open');
    handle.classList.remove('show');
    if (window.innerWidth <= 640) document.querySelector('.panel')?.classList.add('folded');
    search.focus();
  }
  function close() {
    panel.classList.remove('open');
    handle.classList.add('show');
    window.speechSynthesis?.cancel();
    demos.stop();
    clearTyping();
    paused = false;
    pauseButton.textContent = '⏸ 暂停';
    dialogue.style.display = 'none';
    dialogueShow.style.display = 'none';
    document.getElementById('mapOverlay').style.display = 'none';
    if (current) showInfo(current, false);
  }
  handle.addEventListener('click', open);

  updateProgress();
  return { open, close, runConcept, narrate, get current() { return current; } };
}
