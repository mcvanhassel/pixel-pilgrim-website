import { forecast, walk } from './engine.mjs';

const one = (selector, parent = document) => parent.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const locale = document.documentElement.lang;
const number = value => value.toLocaleString(locale, { maximumFractionDigits: 3 });
const popups = all('.popup');
document.addEventListener('click', event => {
  for (const popup of popups) {
    if (!popup.contains(event.target) || event.target.closest('a')) popup.open = false;
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  for (const popup of popups) {
    if (popup.open) {
      popup.open = false;
      one('summary', popup).focus();
    }
  }
});

function scenery() {
  const scene = one('[data-scene]');
  const light = one('[data-light]');
  const motion = one('[data-motion]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function setLight(night) {
    scene.classList.toggle('night', night);
    light.setAttribute('aria-pressed', String(night));
  }
  function setMotion(enabled) {
    document.body.classList.toggle('moving', enabled);
    motion.setAttribute('aria-pressed', String(enabled));
  }
  const hour = new Date().getHours();
  setLight(hour < 6 || hour >= 20);
  setMotion(!reduced.matches);
  light.onclick = () => setLight(!scene.classList.contains('night'));
  motion.onclick = () => setMotion(!document.body.classList.contains('moving'));
  reduced.addEventListener('change', () => setMotion(!reduced.matches));
}

function tour() {
  const slides = all('.slide');
  const shot = one('.preview img');
  function show(index) {
    slides.forEach((link,i) => {
      link.setAttribute('aria-expanded', String(i === index));
      link.nextElementSibling.hidden = i !== index;
    });
    shot.src = slides[index].href;
    shot.alt = slides[index].children[1].textContent;
  }
  slides.forEach((link,i) => {
    link.setAttribute('role','button');
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      show(i);
    };
    link.onkeydown = event => {
      if (event.key === ' ') {
        event.preventDefault();
        show(i);
      }
    };
  });
  show(1);
  for (const opener of all('[data-open]')) {
    const dialog = document.getElementById(opener.dataset.open);
    const video = one('video', dialog);
    opener.onclick = event => {
      event.preventDefault();
      dialog.showModal();
      if (video) video.play().catch(() => {}); // Native controls remain available.
    };
    one('[data-close]',dialog).onclick = () => dialog.close();
    dialog.onclose = () => video?.pause();
  }
}

function demo(data) {
  const stage = data.stages[0];
  const panel = one('#demo');
  const walker = one('.walker');
  const next = one('[data-walk]');
  const looks = all('.looks button');
  looks.forEach((button,i) => {
    button.onclick = () => {
      looks.forEach(el => el.setAttribute('aria-pressed',String(el===button)));
      panel.style.setProperty('--look',i);
    };
  });
  let turn = 0;
  function render() {
    const state = walk(turn,stage);
    walker.classList.toggle('advancing', turn > 0);
    walker.style.left = `${10 + state.progress * 77}%`;
    one('.stamp').hidden = !state.arrived;
    one('[data-distance]').textContent = `${number(state.km)} / ${number(stage.km)} km`;
    one('[data-feedback]').textContent = state.arrived ? data.arrival :
      state.passed ? data.landmark : data.demoIntro;
    next.textContent = state.arrived ? data.restart : data.step;
  }
  next.onclick = () => {
    turn = turn === 6 ? 0 : turn + 1;
    render();
  };
  walker.ontransitionend = () => walker.classList.remove('advancing');
  panel.onclose = () => walker.classList.remove('advancing');
  render();
}

function map(data) {
  const board = one('.board');
  const stops = all('.stop');
  const card = one('.selected');
  // Keep stage order and keyboard navigation independent of the winding layout.
  function layout() {
    const w = board.clientWidth;
    const cols = Math.max(3,Math.min(11,Math.floor((w - 12)/48)));
    const rows = Math.ceil(stops.length/cols);
    const h = Math.max(335,rows*64 + 32);
    board.style.height = `${h}px`;
    const points = stops.map((stop,i) => {
      const row = Math.floor(i/cols);
      const col = row%2 ? i%cols : cols - 1 - i%cols;
      const x = 32 + col*(w-64)/(cols-1);
      const y = 45 + row*(h-90)/(rows-1) + Math.sin(col*0.98)*Math.min(20,60/rows);
      stop.style.left = `${x}px`;
      stop.style.top = `${y}px`;
      return `${x},${y}`;
    });
    one('polyline', board).setAttribute('points',points.join(' '));
  }
  const observer = new ResizeObserver(layout);
  observer.observe(board);
  function select(i) {
    const stage = data.stages[i];
    stops.forEach((node,n) => node.setAttribute('aria-pressed',String(i===n)));
    one('img',card).src = `/assets/stages/${stage.id}.webp`;
    one('small',card).textContent = `${data.stage} ${stage.id} · ${number(stage.km)} km`;
    one('h3',card).textContent = stage.to;
    one('p',card).textContent = stage.highlight;
    one('a',card).href = stage.path;
  }
  stops.forEach((stop,index) => {
    stop.setAttribute('role','button');
    stop.onclick = e => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      select(index);
    };
    stop.onkeydown = e => {
      if (e.key === ' ') {
        e.preventDefault();
        select(index);
      }
    };
  });
  select(0);
}

function calculator(stages) {
  const [steps, cm] = all('.fields input');
  const error = one('[data-error]');
  const outputs = all('.results dd');
  const fmt = new Intl.DateTimeFormat(locale, {dateStyle:'long'});
  function update() {
    const result = forecast(steps.valueAsNumber,cm.valueAsNumber,stages.at(-1).cumulativeKm,stages[3].cumulativeKm);
    error.hidden = Boolean(result);
    for (const input of [steps,cm]) input.setAttribute('aria-invalid',String(!input.validity.valid));
    const values = result && [fmt.format(result.arrival),number(result.days),number(result.dailyKm),number(result.freeDays)];
    outputs.forEach((out,i) => out.textContent = values ? values[i] : '—');
  }
  steps.form.onsubmit = e => e.preventDefault();
  steps.form.oninput = update;
  update();
}

function openAnswer() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('#faq details')) target.open = true;
}
const journey = one('#journey');
if (journey) {
  const data = JSON.parse(journey.textContent);
  scenery();
  tour();
  demo(data);
  calculator(data.stages);
  openAnswer();
  window.addEventListener('hashchange',openAnswer);
  document.body.classList.add('enhanced');
  map(data);
}
