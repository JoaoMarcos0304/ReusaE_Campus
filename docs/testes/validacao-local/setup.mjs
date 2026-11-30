// Ambiente mínimo para executar as specs
// usando o executor nativo do Node, sobre a saída compilada pelo ngc.
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
const PROJETO = ${JSON.stringify(new URL('../../../package.json', import.meta.url).href)};
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith('./') || spec.startsWith('../')) && !/\\.[cm]?js$/.test(spec)) {
    try { return await next(spec + '.js', ctx); } catch {}
  }
  if (!spec.startsWith('.') && !spec.includes(':') && !spec.startsWith('/')) {
    try { return await next(spec, ctx); } catch { return next(spec, { ...ctx, parentURL: PROJETO }); }
  }
  return next(spec, ctx);
}`),
);

await import('@angular/compiler');

class ArmazenamentoMemoria {
  #dados = new Map();
  get length() { return this.#dados.size; }
  key(i) { return [...this.#dados.keys()][i] ?? null; }
  getItem(k) { return this.#dados.has(k) ? this.#dados.get(k) : null; }
  setItem(k, v) { this.#dados.set(k, String(v)); }
  removeItem(k) { this.#dados.delete(k); }
  clear() { this.#dados.clear(); }
}
globalThis.localStorage = new ArmazenamentoMemoria();
globalThis.window = globalThis;
globalThis.addEventListener ??= () => {};

const semUndefined = (v) => JSON.parse(JSON.stringify(v));
function expect(atual) {
  const m = {
    toBe: (esperado) => assert.ok(Object.is(atual, esperado), `esperado ${JSON.stringify(esperado)}, obtido ${JSON.stringify(atual)}`),
    toEqual: (esperado) => assert.deepStrictEqual(semUndefined(atual), semUndefined(esperado)),
    toBeTruthy: () => assert.ok(atual, `esperado valor verdadeiro, obtido ${JSON.stringify(atual)}`),
    toBeFalsy: () => assert.ok(!atual),
    toContain: (parte) => assert.ok(atual?.includes(parte), `"${atual}" não contém "${parte}"`),
    toHaveLength: (n) => assert.equal(atual?.length, n, `tamanho esperado ${n}, obtido ${atual?.length}`),
    toBeCloseTo: (n, casas = 2) => assert.ok(Math.abs(atual - n) < 10 ** -casas / 2, `${atual} ≉ ${n}`),
  };
  m.not = { toBe: (esperado) => assert.ok(!Object.is(atual, esperado), `não esperado ${JSON.stringify(esperado)}`) };
  return m;
}

Object.assign(globalThis, { describe, it, beforeEach, afterEach, expect });
