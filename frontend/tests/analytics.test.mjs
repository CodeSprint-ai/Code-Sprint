import test from 'node:test';
import assert from 'node:assert/strict';
import { pageLabel, parseSource, composeEvent, sendEvent } from '../src/features/analytics/events.ts';

test('default off and denial never dispatch optional telemetry', async () => {
  let calls = 0;
  const mock = async () => { calls++; return { ok: true }; };
  for (const preference of ['unset', 'denied']) {
    await sendEvent('https://example.invalid', composeEvent(preference, false, '/', 'page', 'home', 'direct', 'small-screen'), mock);
  }
  assert.equal(calls, 0);
});
test('admin, reset token pages, unknown paths, queries and IDs never dispatch', () => {
  assert.equal(composeEvent('granted', true, '/', 'page', 'home','direct','large-screen'),null);
  for (const path of ['/admin/analytics','/auth/reset-password','/auth/verify-email','/profile/someone','/submission/some-id','/auth/signup?token=secret','/__proto__']) {
    assert.equal(pageLabel(path),null);
    assert.equal(composeEvent('granted',false,path,'click','hero-signup','direct','large-screen'),null);
  }
  assert.equal(composeEvent('granted',false,'/','click','unknown','direct','large-screen'),null);
});
test('only fixed source classes are derived without raw query/referrer', () => {
  assert.equal(parseSource('?utm_source=LinkedIn&private=secret','https://example.invalid/?user=x','code-sprint.com'),'linkedin');
  assert.equal(parseSource('?utm_source=secret','https://github.com/any/path?x=token','code-sprint.com'),'github');
  assert.equal(parseSource('','https://github.com.evil.invalid/','code-sprint.com'),'other');
  assert.equal(parseSource('','https://code-sprint.com/','code-sprint.com'),'direct');
});
test('opted in request strips auth, cookies and referrer', async () => {
  let options;
  const event = composeEvent('granted',false,'/','click','hero-signup','linkedin','small-screen');
  await sendEvent('https://example.invalid',event,async (_, init) => { options=init; return {ok:true}; });
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.deepEqual(JSON.parse(options.body),{consent:'analytics-v1',event:'click',target:'hero-signup',source:'linkedin',device:'small-screen'});
  assert.equal(options.headers.Authorization,undefined);
});

const { readChoice, saveChoice } = await import('../src/features/analytics/consent.ts');
test('preference persists refusal and revokes consent immediately', () => {
  const storage = new Map();
  globalThis.window = { localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key,value)=>storage.set(key,value) }, dispatchEvent() {} };
  try {
    assert.equal(readChoice(),'unset');
    saveChoice('granted');
    assert.equal(readChoice(),'granted');
    saveChoice('denied');
    assert.equal(readChoice(),'denied');
    assert.equal(composeEvent(readChoice(), false, '/', 'page', 'home','direct','large-screen'),null);
    globalThis.window.localStorage.getItem = () => { throw new Error('blocked'); };
    assert.equal(readChoice(),'unset');
  } finally { delete globalThis.window; }
});
