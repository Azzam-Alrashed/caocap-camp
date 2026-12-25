// الرحلة: مسار يصعد أسبوعاً بعد أسبوع، وموضع كل كوكب عليه محسوب من مدة المستويات.
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, parent) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); parent?.append(e); return e; };

export function startJourney(section, { still = false } = {}) {
  const svg = section.querySelector('.orbit'), items = [...section.querySelectorAll('.level')];
  const label = section.querySelector('.week-now'), map = section.querySelector('.map');
  const last = items[items.length - 1];
  const weeks = items.map((i) => +i.dataset.weeks), total = weeks.reduce((a, b) => a + b, 0);
  const W = 460, H = 640;
  const at = (t) => [W / 2 + Math.cos(t * Math.PI * 3.25 - 0.3) * (185 - t * 30), H - 40 - t * (H - 92)];
  const pts = Array.from({ length: 241 }, (_, i) => at(i / 240));
  const d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  el('path', { d, class: 'track' }, svg);
  const done = el('path', { d, class: 'done' }, svg);
  const len = done.getTotalLength();
  done.style.strokeDasharray = len; done.style.strokeDashoffset = len;

  let sum = 0;
  const nodes = items.map((it, i) => {
    sum += weeks[i];
    const t = sum / total, [x, y] = at(t), r = 11 + weeks[i] * 1.15;
    const g = el('g', { class: 'planet', transform: `translate(${x} ${y})` }, svg);
    el('circle', { r: r + 7, class: 'halo' }, g);
    el('circle', { r, class: 'ball' }, g);
    el('text', { 'text-anchor': 'middle', dy: '.36em' }, g).textContent = i + 1;
    g.addEventListener('click', () => it.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }));
    return { g, t };
  });
  const rider = el('g', { class: 'rider' }, svg);
  el('circle', { r: 21, class: 'ring' }, rider);
  el('image', { href: 'assets/img/mascot.webp', x: -19, y: -19, width: 38, height: 38 }, rider);

  let now = -1, goal = 0, raf = 0;
  const measure = () => {
    const mid = innerHeight * 0.52;
    // الخريطة مثبتة، وتصعد مع آخر مستوى قبل أن يبلغ منتصف الشاشة. فننزل خط القراءة قرب النهاية ليكتمل المسار وهي ظاهرة
    const end = last.getBoundingClientRect(), pinned = map.offsetHeight + (parseFloat(getComputedStyle(map).top) || 0);
    const near = Math.min(1, Math.max(0, 1 - (end.bottom - pinned) / end.height));
    const line = mid + Math.max(0, pinned - mid) * near * near;
    let t = 0;
    items.forEach((it, i) => {
      const b = it.getBoundingClientRect(), start = i ? nodes[i - 1].t : 0;
      const p = Math.min(1, Math.max(0, (line - b.top) / b.height));
      if (p > 0) t = start + (nodes[i].t - start) * p;
      it.classList.toggle('on', p > 0 && (p < 1 || (it === last && b.bottom > mid)));
    });
    goal = t;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const tick = () => {
    raf = 0;
    const next = still || now < 0 ? goal : now + (goal - now) * 0.14;
    now = Math.abs(goal - next) < 0.0006 ? goal : next;
    const p = pts[Math.round(now * 240)];
    let l = 0; const i = Math.round(now * 240);
    for (let k = 1; k <= i; k++) l += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    done.style.strokeDashoffset = Math.max(0, len - l);
    rider.setAttribute('transform', `translate(${p[0]} ${p[1]})`);
    nodes.forEach((n) => n.g.classList.toggle('reached', now >= n.t - 0.004));
    const w = Math.min(total, Math.max(1, Math.ceil(now * total)));
    label.textContent = `الأسبوع ${w} من ${total}`;
    section.style.setProperty('--trip', now);
    if (now !== goal) raf = requestAnimationFrame(tick);
  };
  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', measure);
  measure();
}
