import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, tokenize, normalize, SAMPLES, LangError } from '../assets/js/lang.js';

const fails = (src, re, line) =>
  assert.throws(() => evaluate(src), (e) => e instanceof LangError && re.test(e.message) && (line === undefined || e.line === line));

test('كل الأمثلة المعروضة في الموقع تعمل', () => {
  for (const [k, s] of Object.entries(SAMPLES)) assert.ok(evaluate(s.code).lines.length > 3, k);
});

test('النجمة شكل مغلق من خمسة أضلاع', () => {
  const { lines, output } = evaluate(SAMPLES.star.code);
  assert.equal(lines.length, 5);
  assert.ok(Math.hypot(lines[4].x2, lines[4].y2) < 1e-6);
  assert.deepEqual(output, ['أول برنامج لك!']);
});

test('التشكيل والهمزات والأرقام العربية لا تغيّر المعنى', () => {
  assert.equal(normalize('كرّر'), 'كرر');
  assert.equal(normalize('إذا'), 'اذا');
  assert.deepEqual(evaluate('كرر ٣ { تقدم ١٠ }').lines, evaluate('كرّر 3 { تقدّم 10 }').lines);
  assert.equal(tokenize('٣٫٥')[0].value, 3.5);
});

test('أولوية العمليات والأقواس', () => {
  assert.deepEqual(evaluate('اطبع 2 + 3 × 4').output, ['14']);
  assert.deepEqual(evaluate('اطبع (2 + 3) * 4 - -1').output, ['21']);
  assert.deepEqual(evaluate('اطبع 7 % 4 == 3').output, ['صحيح']);
});

test('الشرط والدوال والتكرار الذاتي', () => {
  assert.deepEqual(evaluate('س = 5\nإذا س > 9 { اطبع "كبير" } وإلا { اطبع "صغير" }').output, ['صغير']);
  assert.deepEqual(evaluate('عرّف عد(ن) { إذا ن > 0 { اطبع ن\nعد(ن - 1) } }\nعد(3)').output, ['3', '2', '1']);
});

test('الأخطاء واضحة وتذكر رقم السطر', () => {
  fails('تقدّم 10\nقفز 5', /قفز/, 2);
  fails('كرّر 5 { تقدّم 10', /لم يُغلق/, 1);
  fails('تقدّم الطول', /ليس له قيمة/, 1);
  fails('لون فسفوري', /اللون/, 1);
  fails('اطبع 1 / 0', /صفر/);
  fails('اطبع "مرحباً', /إغلاق/);
  fails('تقدّم "نص"', /رقم/);
});

test('البرامج التي لا تنتهي تتوقف بأمان', () => {
  fails('كرّر 99999999 { دُر 1 }', /طويل/);
  fails('عرّف ل(ن) { ل(ن) }\nل(1)', /بلا توقف/);
});
