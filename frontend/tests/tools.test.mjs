import test from 'node:test';
import assert from 'node:assert/strict';
import { safeEvalArithmetic as f, toolExecutors as t } from '../src/tools.ts';
import { estimateCost, parseModelPrices } from '../src/services/models.ts';

test('kalkulator', () => {
  const cases = { '1,000*2': 2000, '1,000,000+1': 1000001, '1,5+1': 2.5, '0,125*8': 1, '2^-1': 0.5, '.5+1': 1.5, '2^3^2': 512, '-2^2': -4, '10-1,234': -1224 };
  for (const [expr, want] of Object.entries(cases)) assert.equal(f(expr), want, expr);
  for (const bad of ['2+', '(1', '1/0', 'alert(1)', '.']) assert.throws(() => f(bad), undefined, bad);
});

test('tool cuaca menerima skema contoh maupun registry', () => {
  const a = t.get_current_weather({ location: 'Tokyo', unit: 'fahrenheit' });
  assert.deepEqual([a.location, a.unit], ['Tokyo', 'F']);
  assert.equal(t.get_current_weather({ city: 'Jakarta', country: 'Indonesia' }).location, 'Jakarta, Indonesia');
  assert.equal(t.get_weather_forecast({ location: 'x', days: 1e9 }).forecast.length, 14);
});

test('biaya hanya bila harga dan token diketahui', () => {
  const p = parseModelPrices('{"data":[{"id":"a","pricing":{"prompt":"0.001","completion":"0.002"}},{"id":"b"},{"id":"auto","pricing":{"prompt":"-1","completion":"-1"}}]}');
  assert.deepEqual(Object.keys(p), ['a']);
  assert.equal(estimateCost(p.a, 1, 1), 0.003);
  assert.equal(estimateCost(p.a, 0, 0), null);
  assert.equal(estimateCost(p.b, 5, 5), null);
});
