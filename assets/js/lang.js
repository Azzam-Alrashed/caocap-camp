// مفسّر كوكب الصغير: لغة رسم عربية تعمل كاملة في المتصفح.
// المراحل ثلاث: tokenize (رموز) ثم parse (شجرة) ثم run (تنفيذ يُخرج خطوطاً ونصوصاً).

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g;
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** يوحّد كتابة الكلمة: بلا تشكيل ولا اختلاف في الهمزات. */
export const normalize = (w) =>
  w.replace(TASHKEEL, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');

export class LangError extends Error {
  constructor(message, line) {
    super(message);
    this.name = 'LangError';
    this.line = line;
  }
}

const KEYWORDS = new Map(
  Object.entries({
    تقدم: 'forward', ارجع: 'back', در: 'right', يمين: 'right', يسار: 'left',
    ارفع: 'up', انزل: 'down', لون: 'color', سمك: 'width', المركز: 'home',
    كرر: 'repeat', اذا: 'if', والا: 'else', عرف: 'def', اطبع: 'print',
  })
);

const TAKES_NUMBER = new Set(['forward', 'back', 'right', 'left', 'width', 'repeat', 'print']);

export const COLORS = {
  ابيض: '#ffffff', ازرق: '#5b8cff', سماوي: '#7fd4ff', ذهبي: '#ffd479',
  وردي: '#ff9ec4', اخضر: '#7be3a8', بنفسجي: '#b9a2ff', برتقالي: '#ffb27a',
};

/** المرحلة الأولى: النص إلى رموز. */
export function tokenize(src) {
  const out = [];
  let i = 0, line = 1;
  const isWord = (c) => /[\p{L}\p{M}_]/u.test(c);
  const digit = (c) => (AR_DIGITS.includes(c) ? AR_DIGITS.indexOf(c) : /[0-9]/.test(c) ? +c : -1);

  while (i < src.length) {
    const c = src[i];
    const start = i;
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c) || c === '\u200f' || c === '\u200e') { i++; continue; }
    if (c === '#') { while (i < src.length && src[i] !== '\n') i++; out.push({ type: 'comment', start, end: i, line }); continue; }
    if ('"«“”„'.includes(c)) {
      // لوحات مفاتيح الجوال تستبدل " بعلامات مائلة، فنقبلها كما هي
      const close = c === '«' ? '»' : c === '"' ? '"' : '“”"';
      let j = i + 1;
      while (j < src.length && !close.includes(src[j]) && src[j] !== '\n') j++;
      if (j >= src.length || src[j] === '\n') throw new LangError('النص يحتاج إلى علامة إغلاق', line);
      out.push({ type: 'string', value: src.slice(i + 1, j), start, end: j + 1, line });
      i = j + 1; continue;
    }
    if (digit(c) >= 0) {
      let v = 0;
      while (i < src.length && digit(src[i]) >= 0) v = v * 10 + digit(src[i++]);
      if ((src[i] === '.' || src[i] === '٫') && digit(src[i + 1] ?? '') >= 0) {
        i++;
        for (let p = 0.1; i < src.length && digit(src[i]) >= 0; p /= 10) v += digit(src[i++]) * p;
      }
      out.push({ type: 'number', value: v, start, end: i, line }); continue;
    }
    if (isWord(c)) {
      while (i < src.length && (isWord(src[i]) || digit(src[i]) >= 0)) i++;
      const raw = src.slice(start, i), word = normalize(raw);
      const kw = KEYWORDS.get(word);
      out.push({ type: kw ? 'keyword' : 'name', value: kw ?? word, raw, start, end: i, line }); continue;
    }
    const two = src.slice(i, i + 2);
    const alias = { '×': '*', '÷': '/', '،': ',', '≤': '<=', '≥': '>=', '−': '-', '–': '-', '—': '-' };
    if (['<=', '>=', '==', '!='].includes(two)) { out.push({ type: 'op', value: two, start, end: i += 2, line }); continue; }
    const one = alias[c] ?? c;
    if ('+-*/%<>=(){},'.includes(one) || one === '<=' || one === '>=') { out.push({ type: 'op', value: one, start, end: ++i, line }); continue; }
    throw new LangError(`لا أعرف الرمز «${c}»`, line);
  }
  return out;
}

/** المرحلة الثانية: الرموز إلى شجرة. */
export function parse(tokens) {
  const t = tokens.filter((x) => x.type !== 'comment');
  let p = 0;
  const last = t.at(-1)?.line ?? 1;
  const peek = () => t[p];
  const is = (v) => t[p]?.type === 'op' && t[p].value === v;
  const lineNow = () => t[p]?.line ?? last;
  const show = () => (t[p] ? `«${t[p].raw ?? t[p].value}»` : 'نهاية البرنامج');
  // ما ينقص في آخر السطر يُنسب إلى سطره، لا إلى السطر الذي بعده
  const lineEnded = () => !t[p] || t[p].line > t[p - 1].line;
  const expect = (v, why) => {
    if (is(v)) return t[p++];
    if (t[p] && lineEnded()) throw new LangError(why, t[p - 1].line);
    throw new LangError(`${why}، ووجدت ${show()}`, lineNow());
  };

  const block = () => {
    const open = lineNow();
    expect('{', 'أتوقع القوس { هنا');
    const body = [];
    while (!is('}')) {
      if (!peek()) throw new LangError('القوس { لم يُغلق', open);
      body.push(statement());
    }
    p++;
    return body;
  };
  const args = () => {
    const list = [];
    expect('(', 'أتوقع القوس ( هنا');
    while (!is(')')) {
      list.push(expr());
      if (!is(')')) expect(',', 'أتوقع فاصلة أو قوس إغلاق');
    }
    p++;
    return list;
  };

  function statement() {
    const k = t[p], line = lineNow();
    if (!k) throw new LangError('انتهى البرنامج قبل أن يكتمل', line);
    if (k.type === 'keyword') {
      p++;
      switch (k.value) {
        case 'forward': case 'back': case 'right': case 'left': case 'width':
          return { type: k.value, word: k.raw, arg: expr(), line };
        case 'up': case 'down': case 'home':
          return { type: k.value, word: k.raw, line };
        case 'color': {
          const c = t[p++];
          if (c?.type !== 'name' || !COLORS[c.value])
            throw new LangError(`لا أعرف هذا اللون. جرّب: ${['أبيض', 'أزرق', 'سماوي', 'ذهبي', 'وردي', 'أخضر'].join('، ')}`, line);
          return { type: 'color', word: k.raw, name: c.raw, value: COLORS[c.value], line };
        }
        case 'print': return { type: 'print', word: k.raw, arg: expr(), line };
        case 'repeat': {
          const count = expr();
          if (t[p]?.type === 'name' && ['مرات', 'مره', 'مرة'].includes(t[p].value)) p++;
          return { type: 'repeat', word: k.raw, count, body: block(), line };
        }
        case 'if': {
          const test = expr(), then = block();
          let other = null;
          if (t[p]?.type === 'keyword' && t[p].value === 'else') { p++; other = block(); }
          return { type: 'if', word: k.raw, test, then, other, line };
        }
        case 'def': {
          const name = t[p++];
          if (name?.type !== 'name') throw new LangError('اكتب اسماً بعد «عرّف»', line);
          const params = [];
          expect('(', 'أتوقع القوس ( بعد الاسم');
          while (!is(')')) {
            const q = t[p++];
            if (q?.type !== 'name') throw new LangError('أتوقع اسم مدخل هنا', line);
            params.push(q.value);
            if (!is(')')) expect(',', 'أتوقع فاصلة بين المدخلات');
          }
          p++;
          return { type: 'def', word: k.raw, name: name.value, raw: name.raw, params, body: block(), line };
        }
        default: throw new LangError(`لا يمكن أن تبدأ الجملة بكلمة «${k.raw}»`, line);
      }
    }
    if (k.type === 'name') {
      p++;
      if (is('=')) { p++; return { type: 'assign', name: k.value, raw: k.raw, value: expr(), line }; }
      if (is('(')) return { type: 'call', name: k.value, raw: k.raw, args: args(), line };
      const glued = k.raw.match(/^(\D+?)[0-9٠-٩]+$/)?.[1];
      if (glued && TAKES_NUMBER.has(KEYWORDS.get(normalize(glued)))) throw new LangError(`ضع مسافة بين «${glued}» والرقم`, line);
      throw new LangError(`لا أعرف الأمر «${k.raw}»`, line);
    }
    throw new LangError(`لم أفهم ${show()}`, line);
  }

  const binary = (next, ops) => () => {
    let left = next();
    while (t[p]?.type === 'op' && ops.includes(t[p].value)) {
      const op = t[p++].value;
      left = { type: 'binary', op, left, right: next() };
    }
    return left;
  };
  const unary = () => {
    if (is('-')) { p++; return { type: 'negate', arg: unary() }; }
    const k = t[p], line = lineNow();
    if (!k || (lineEnded() && !['number', 'string', 'name'].includes(k.type) && !is('('))) throw new LangError(`أتوقع رقماً أو اسماً بعد «${t[p - 1].raw ?? t[p - 1].value}»`, t[p - 1].line);
    p++;
    if (k.type === 'number' || k.type === 'string') return { type: k.type, value: k.value };
    if (k.type === 'name') return { type: 'name', name: k.value, raw: k.raw, line };
    if (k.type === 'op' && k.value === '(') { const e = expr(); expect(')', 'أتوقع قوس الإغلاق )'); return e; }
    p--;
    throw new LangError(`أتوقع رقماً أو اسماً، ووجدت ${show()}`, line);
  };
  const product = binary(unary, ['*', '/', '%']);
  const sum = binary(product, ['+', '-']);
  const expr = binary(sum, ['<', '>', '<=', '>=', '==', '!=']);

  const body = [];
  while (p < t.length) body.push(statement());
  return { type: 'program', body };
}

const MAX_STEPS = 60000, MAX_DEPTH = 200, MAX_TEXT = 10000;

/** المرحلة الثالثة: تنفيذ الشجرة. يُعيد الخطوط المرسومة والنصوص المطبوعة. */
export function run(ast) {
  const lines = [], output = [], functions = new Map();
  const pen = { x: 0, y: 0, angle: -90, down: true, color: '#ffffff', width: 2 };
  let steps = 0;

  const tick = (line) => { if (++steps > MAX_STEPS) throw new LangError('البرنامج طويل جداً. جرّب رقماً أصغر', line); };
  const num = (v, line) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new LangError('هذا الأمر يحتاج إلى رقم', line); return v; };

  // القيمة كما يقرؤها الزائر: 242 لا 241.9999999999994، و«صحيح» لا true، وحدها أو موصولة بنص
  const show = (v) => (typeof v === 'boolean' ? (v ? 'صحيح' : 'خطأ') : typeof v === 'number' ? String(+v.toFixed(4)) : v);

  const value = (e, env, line) => {
    switch (e.type) {
      case 'number': case 'string': return e.value;
      case 'negate': return -num(value(e.arg, env, line), line);
      case 'name':
        if (!env.has(e.name)) throw new LangError(`الاسم «${e.raw}» ليس له قيمة بعد`, line);
        return env.get(e.name);
      case 'binary': {
        const a = value(e.left, env, line), b = value(e.right, env, line);
        if (e.op === '+' && (typeof a === 'string' || typeof b === 'string')) {
          const text = show(a) + show(b);
          if (text.length > MAX_TEXT) throw new LangError('النص طويل جداً. جرّب نصاً أقصر أو تكراراً أقل', line);
          return text;
        }
        if (e.op === '==') return a === b;
        if (e.op === '!=') return a !== b;
        num(a, line); num(b, line);
        if ((e.op === '/' || e.op === '%') && b === 0) throw new LangError('لا يمكن القسمة على صفر', line);
        return { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '%': a % b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[e.op];
      }
    }
  };

  const move = (d) => {
    const r = (pen.angle * Math.PI) / 180;
    const x = pen.x + Math.cos(r) * d, y = pen.y + Math.sin(r) * d;
    if (pen.down) lines.push({ x1: pen.x, y1: pen.y, x2: x, y2: y, color: pen.color, width: pen.width });
    pen.x = x; pen.y = y;
  };

  const exec = (body, env, depth) => {
    for (const s of body) {
      tick(s.line);
      switch (s.type) {
        case 'forward': move(num(value(s.arg, env, s.line), s.line)); break;
        case 'back': move(-num(value(s.arg, env, s.line), s.line)); break;
        case 'right': pen.angle += num(value(s.arg, env, s.line), s.line); break;
        case 'left': pen.angle -= num(value(s.arg, env, s.line), s.line); break;
        case 'width': pen.width = Math.min(12, Math.max(0.5, num(value(s.arg, env, s.line), s.line))); break;
        case 'up': pen.down = false; break;
        case 'down': pen.down = true; break;
        case 'home': pen.x = 0; pen.y = 0; pen.angle = -90; break;
        case 'color': pen.color = s.value; break;
        case 'print': {
          const v = value(s.arg, env, s.line);
          if (output.length < 100) output.push(show(v));
          break;
        }
        case 'assign': env.set(s.name, value(s.value, env, s.line)); break;
        case 'repeat': {
          const n = Math.floor(num(value(s.count, env, s.line), s.line));
          for (let i = 0; i < n; i++) { tick(s.line); exec(s.body, env, depth); }
          break;
        }
        case 'if': exec(value(s.test, env, s.line) ? s.then : s.other ?? [], env, depth); break;
        case 'def': functions.set(s.name, s); break;
        case 'call': {
          const f = functions.get(s.name);
          if (!f) throw new LangError(`لم تعرّف «${s.raw}» بعد`, s.line);
          if (f.params.length !== s.args.length) throw new LangError(`«${s.raw}» تحتاج إلى ${f.params.length} من المدخلات، وأعطيتها ${s.args.length}`, s.line);
          if (depth >= MAX_DEPTH) throw new LangError(`«${s.raw}» تستدعي نفسها بلا توقف`, s.line);
          const inner = new Map(env);
          f.params.forEach((q, i) => inner.set(q, value(s.args[i], env, s.line)));
          exec(f.body, inner, depth + 1);
        }
      }
    }
  };

  exec(ast.body, new Map(), 0);
  return { lines, output, steps };
}

export function evaluate(src) {
  const tokens = tokenize(src);
  const ast = parse(tokens);
  return { tokens, ast, ...run(ast) };
}

export const SAMPLES = {
  star: {
    title: 'نجمة',
    code: `# نجمة خماسية
لون ذهبي
سُمك 3
دُر 18

كرّر 5 {
  تقدّم 180
  دُر 144
}

اطبع "أول برنامج لك!"`,
    hint: 'غيّر 144 إلى 160 و5 إلى 9، ثم شغّل البرنامج مرة أخرى.',
  },
  galaxy: {
    title: 'مجرة',
    code: `# كل خط أطول قليلاً مما قبله
الطول = 2
لون سماوي

كرّر 150 {
  تقدّم الطول
  دُر 89
  الطول = الطول + 1.6
}

اطبع "آخر طول: " + الطول`,
    hint: 'غيّر 89 إلى 119. لماذا تغيّر الشكل كله؟',
  },
  tree: {
    title: 'شجرة',
    code: `# الشجرة تستدعي نفسها: هذا هو التكرار الذاتي
عرّف شجرة(الطول) {
  إذا الطول > 8 {
    تقدّم الطول
    دُر 28
    شجرة(الطول × 0.74)
    يسار 56
    شجرة(الطول × 0.74)
    دُر 28
    ارجع الطول
  }
}

لون أخضر
شجرة(78)`,
    hint: 'غيّر الزاوية 28 إلى 20، والزاوية 56 إلى 40.',
  },
  flower: {
    title: 'وردة',
    code: `# دالة ترسم مربعاً، ثم ندوّرها
عرّف مربع(الضلع) {
  كرّر 4 {
    تقدّم الضلع
    دُر 90
  }
}

لون وردي
كرّر 24 {
  مربع(105)
  دُر 15
}`,
    hint: 'أضف «لون بنفسجي» بعد سطر «دُر 15» وراقب ما يحدث.',
  },
};
