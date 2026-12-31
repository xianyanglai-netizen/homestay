import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const seen = new Set();
const walk = (p) => {
  if (seen.has(p)) return;
  seen.add(p);
  for (const m of read(p).matchAll(/^(?:import|export)[^'\n]*?from '(\.[^']+)'/gm)) walk(posix.join(posix.dirname(p), m[1]));
};
walk('js/main.js');

test('打开时要用的每个程序文件，都有预先载入，也有存起来给没网络时用', () => {
  const page = read('index.html'), sw = read('sw.js');
  const pre = [...page.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(pre.toSorted(), [...seen].filter((p) => p !== 'js/main.js').toSorted());
  for (const p of seen) assert.ok(sw.includes(`'${p}'`), `sw.js 少了 ${p}`);
});
