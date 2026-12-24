import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
const pages = ['index.html', 'faq.html', '404.html'];

test('الصفحات المنشورة مطابقة لملف المحتوى', () => {
  const before = pages.map(read);
  execFileSync('node', ['src/build.mjs'], { cwd: root });
  assert.deepEqual(pages.map(read), before, 'شغّل npm run build ثم احفظ الصفحات');
});

test('كل ملف وكل قسم له رابط موجود فعلاً، ولا معرّف مكرر', () => {
  for (const f of pages) {
    const s = read(f), ids = [...s.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, f);
    for (const [, h] of s.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto|data)/.test(h)) continue;
      const [p, a] = h.replace('/caocap-camp/', '').split('#');
      if (p) assert.ok(existsSync(new URL(p, root)), `${f}: ${h}`);
      if (a) assert.ok(read(p || f).includes(`id="${a}"`), `${f}: ${h}`);
    }
  }
});
