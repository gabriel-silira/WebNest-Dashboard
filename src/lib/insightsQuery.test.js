import assert from 'node:assert/strict';
import test from 'node:test';
import { createInsightsQuery } from './insightsQuery.js';

function result(days, followers = 10) {
  return { data: { profile: { followers_count: followers }, insightsPeriodDays: days } };
}

const notify = () => {};

test('compartilha a requisição em andamento e a resposta por 60 segundos', async (t) => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const invoke = t.mock.fn(async () => result(30));
  const query = createInsightsQuery(invoke, 30);
  const leave = query.subscribe(notify);
  leave();
  const leaveNextPage = query.subscribe(notify);
  await Promise.resolve();
  assert.equal(query.getSnapshot().data.profile.followers_count, 10);
  leaveNextPage();

  now += 59_999;
  query.subscribe(notify)();
  assert.equal(invoke.mock.callCount(), 1);
  now++;
  query.subscribe(notify);
  assert.equal(invoke.mock.callCount(), 2);
  assert.equal(query.getSnapshot().loading, true);
});

test('atualização manual ignora o cache e preserva o período', async () => {
  let calls = 0;
  const query = createInsightsQuery(async ({ body }) => result(body.periodDays, ++calls), 7);
  query.subscribe(notify);
  await Promise.resolve();
  await query.refresh();
  assert.deepEqual(query.getSnapshot().data, result(7, 2).data);
});

test('uma sessão nova e outro período não herdam a resposta anterior', async () => {
  const invoke = async ({ body }) => result(body.periodDays);
  const first = createInsightsQuery(invoke, 30);
  first.subscribe(notify);
  await Promise.resolve();
  assert.equal(first.getSnapshot().data.insightsPeriodDays, 30);
  for (const days of [90, 30]) {
    const next = createInsightsQuery(invoke, days);
    assert.equal(next.getSnapshot().data, null);
    next.subscribe(notify);
    await Promise.resolve();
    assert.equal(next.getSnapshot().data.insightsPeriodDays, days);
  }
});

test('falhas, dados parciais e respostas de período incorreto permitem nova tentativa', async () => {
  const partial = { data: { ...result(30).data, insightsErrors: { reach: 'Falha' } } };
  for (const failure of [{ error: true }, { data: { error: 'Falha' } }, {}, partial, result(7)]) {
    let calls = 0;
    const query = createInsightsQuery(async () => ++calls === 1 ? failure : result(30), 30);
    const leave = query.subscribe(notify);
    await Promise.resolve();
    leave();
    query.subscribe(notify);
    await Promise.resolve();
    assert.deepEqual(query.getSnapshot().data, result(30).data);
    assert.equal(query.getSnapshot().error, '');
  }
});

test('descarta resposta atrasada quando a última página cancela a assinatura', async () => {
  const pending = Promise.withResolvers();
  let signal;
  const query = createInsightsQuery((options) => {
    if (signal) return result(30, 20);
    signal = options.signal;
    return pending.promise;
  }, 30);
  query.subscribe(notify)();
  await Promise.resolve();
  assert.equal(signal.aborted, true);
  query.subscribe(notify);
  pending.resolve(result(30, 10));
  await Promise.resolve();
  assert.deepEqual(query.getSnapshot().data, result(30, 20).data);
});
