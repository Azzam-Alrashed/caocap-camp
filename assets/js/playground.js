import { tokenize, evaluate, SAMPLES, LangError } from './lang.js';

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const $ = (s, r = document) => r.querySelector(s);
const fmt = (n) => String(+(+n).toFixed(2));

/** يلوّن النص دون أن يغيّر حرفاً منه، حتى يطابق مربع الكتابة تماماً. */
function highlight(src) {
  let tokens;
  try { tokens = tokenize(src); } catch { return esc(src); }
  let at = 0, html = '';
  for (const t of tokens) {
    html += esc(src.slice(at, t.start)) + `<span class="t-${t.type}">${esc(src.slice(t.start, t.end))}</span>`;
    at = t.end;
  }
  return html + esc(src.slice(at));
}

/** العدد مع معدوده كما تقتضيه العربية: خط واحد، خطان، 3 خطوط، 20 خطاً، 100 خط. */
const counted = (n, [one, two, few, many, hundred]) => {
  const r = n % 100;
  return n === 1 ? one : n === 2 ? two : `${n} ${r > 10 ? many : r > 2 ? few : hundred}`;
};
export const summary = (lines, steps) =>
  `تم. رسم برنامجك ${counted(lines, ['خطاً واحداً', 'خطين', 'خطوط', 'خطاً', 'خط'])} في ${counted(steps, ['خطوة واحدة', 'خطوتين', 'خطوات', 'خطوة', 'خطوة'])}.`;

const OPS = { '*': '×', '/': '÷' };
function tree(n) {
  const li = (label, kids = [], kind = '') =>
    `<li><span class="node ${kind}">${label}</span>${kids.length ? `<ul>${kids.join('')}</ul>` : ''}</li>`;
  const group = (label, body) => li(label, body.map(tree), 'soft');
  switch (n.type) {
    case 'program': return li('البرنامج', n.body.map(tree), 'root');
    case 'number': return li(fmt(n.value), [], 'num');
    case 'string': return li(`«${esc(n.value)}»`, [], 'str');
    case 'name': return li(esc(n.raw), [], 'name');
    case 'negate': return li('−', [tree(n.arg)], 'op');
    case 'binary': return li(OPS[n.op] ?? esc(n.op), [tree(n.left), tree(n.right)], 'op');
    case 'assign': return li(`${esc(n.raw)} =`, [tree(n.value)], 'name');
    case 'repeat': return li(n.word, [tree(n.count), ...n.body.map(tree)], 'key');
    case 'if': return li(n.word, [tree(n.test), group('إذا صحّ', n.then), ...(n.other ? [group('وإلا', n.other)] : [])], 'key');
    case 'def': return li(`${n.word} ${esc(n.raw)}(${n.params.map(esc).join('، ')})`, n.body.map(tree), 'key');
    case 'call': return li(`${esc(n.raw)}( )`, n.args.map(tree), 'name');
    case 'color': return li(`${n.word} ${esc(n.name)}`, [], 'key');
    default: return li(n.word, n.arg ? [tree(n.arg)] : [], 'key');
  }
}

export function startPlayground(root, { still = false } = {}) {
  const area = $('textarea', root), paint = $('.paint', root), canvas = $('canvas', root);
  const status = $('.status', root), hint = $('.hint', root), outBox = $('.printed', root);
  const ctx = canvas.getContext('2d');
  let result = null, shown = 0, raf = 0;

  const sync = () => { paint.innerHTML = highlight(area.value) + '\n'; paint.parentElement.style.minHeight = ''; };

  const draw = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!result?.lines.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const l of result.lines) {
      x0 = Math.min(x0, l.x1, l.x2); x1 = Math.max(x1, l.x1, l.x2);
      y0 = Math.min(y0, l.y1, l.y2); y1 = Math.max(y1, l.y1, l.y2);
    }
    const pad = 34, foot = outBox.hidden ? 0 : outBox.offsetHeight + 8; // مكان للنص المطبوع
    const k = Math.min((w - pad * 2) / Math.max(x1 - x0, 1), (h - foot - pad * 2) / Math.max(y1 - y0, 1), 2.4);
    const ox = w / 2 - ((x0 + x1) / 2) * k, oy = (h - foot) / 2 - ((y0 + y1) / 2) * k;
    const X = (v) => ox + v * k, Y = (v) => oy + v * k;
    const total = result.lines.length, upto = shown * total, full = Math.floor(upto);
    ctx.lineCap = 'round';
    for (const pass of [0, 1]) {
      ctx.globalAlpha = pass ? 1 : 0.16;
      for (let i = 0; i < Math.min(full + 1, total); i++) {
        const l = result.lines[i], f = i < full ? 1 : upto - full;
        if (!f) continue;
        ctx.strokeStyle = l.color; ctx.lineWidth = pass ? Math.max(1, l.width * Math.min(k, 1.2)) : l.width + 7;
        ctx.beginPath(); ctx.moveTo(X(l.x1), Y(l.y1));
        ctx.lineTo(X(l.x1 + (l.x2 - l.x1) * f), Y(l.y1 + (l.y2 - l.y1) * f)); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (shown < 1) { // رأس القلم
      const l = result.lines[Math.min(full, total - 1)], f = upto - full;
      const px = X(l.x1 + (l.x2 - l.x1) * f), py = Y(l.y1 + (l.y2 - l.y1) * f);
      ctx.fillStyle = '#fff'; ctx.shadowColor = '#7fd4ff'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    }
  };

  const animate = () => {
    cancelAnimationFrame(raf);
    if (still) { shown = 1; draw(); return; }
    const t0 = performance.now(), ms = Math.min(2600, 900 + result.lines.length * 14);
    const step = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      shown = p < 1 ? 1 - Math.pow(1 - p, 1.8) : 1;
      draw();
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };

  const execute = () => {
    root.classList.remove('has-error');
    try {
      result = evaluate(area.value);
      const n = result.lines.length;
      status.textContent = n ? summary(n, result.steps) : 'تم. برنامجك لم يرسم شيئاً. جرّب «تقدّم 100».';
      outBox.textContent = result.output.join('\n'); outBox.hidden = !result.output.length;
      $('[data-view="tokens"]', root).innerHTML = result.tokens.filter((t) => t.type !== 'comment')
        .map((t) => `<span class="chip t-${t.type}">${esc(area.value.slice(t.start, t.end))}</span>`).join('');
      $('[data-view="tree"]', root).innerHTML = `<ul class="ast">${tree(result.ast)}</ul>`;
      animate();
      return true;
    } catch (e) {
      if (!(e instanceof LangError)) throw e;
      root.classList.add('has-error');
      status.textContent = `السطر ${e.line}: ${e.message}.`;
      return false;
    }
  };

  const load = (id) => {
    area.value = SAMPLES[id].code; hint.textContent = SAMPLES[id].hint;
    root.querySelectorAll('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sample === id));
    sync(); execute();
  };

  area.addEventListener('input', sync);
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); execute(); }
  });
  // على الجوال تقع النتيجة تحت الزر، فنقرّبها بأقل تمرير. وعند الخطأ نبقى عند الكود ورسالته
  $('.run', root).addEventListener('click', () => { if (execute()) $('.stage', root).scrollIntoView({ block: 'nearest' }); });
  root.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => load(b.dataset.sample)));

  const tabs = [...root.querySelectorAll('[role=tab]')];
  const show = (id) => {
    tabs.forEach((x) => { const on = x.dataset.tab === id; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; });
    root.querySelectorAll('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== id; });
    if (id === 'draw') draw();
  };
  tabs.forEach((x, i) => {
    x.addEventListener('click', () => show(x.dataset.tab));
    x.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
      if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; show(n.dataset.tab); n.focus(); }
    });
  });

  new ResizeObserver(draw).observe(canvas);
  area.value = SAMPLES.star.code; hint.textContent = SAMPLES.star.hint; sync();
  // يبدأ الرسم حين يصل إليه الزائر، لا قبل ذلك
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); load('star'); } }, { threshold: 0.35 });
  io.observe(canvas);
  // من كتب أو اختار مثالاً أو شغّل قبل ذلك، لا نستبدل كوده بالمثال الأول
  for (const type of ['input', 'click']) $('.side', root).addEventListener(type, (e) => { if (type === 'input' || e.target.closest('button')) io.disconnect(); });
}
