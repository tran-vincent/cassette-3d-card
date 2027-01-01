import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.HTMLElement = class {};
globalThis.window = {};
let Card;
globalThis.customElements = {
  get() {},
  define(name, type) {
    if (name === 'cassette-3d-card') Card = type;
  },
};
await import(process.argv[2] || '../src/cassette-3d-card.js');

function setup() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  const states = {}, calls = [], messages = [];
  const hass = {
    states,
    async callService(domain, service, data) {
      calls.push([domain, service, data]);
      if (service === 'create') {
        states['scene.' + data.scene_id] = { attributes: { entity_id: data.snapshot_entities } };
      }
      if (service === 'delete') delete states[data.entity_id];
    },
  };
  const card = (lights) => Object.assign(Object.create(Card.prototype), {
    _config: { ambient_lights: lights },
    _hass: hass,
    _lyfBg: 'rgb(1,2,3)',
    _src: () => ({ playing: true }),
    _toast: (message) => messages.push(message),
  });
  return { card, calls, states, hass, messages };
}

test('two rooms restore independently, including after a reload and a change of order', async () => {
  const { card, calls } = setup();
  const a = card(['light.b', 'light.a', 'light.a']), b = card('light.c');
  await Promise.all([a._setAmbient(true), card(['light.a', 'light.b'])._setAmbient(true)]);
  assert.equal(b._ambientOn(), false);
  await b._setAmbient(true);
  const snapshots = calls.filter(([, action]) => action === 'create').map(([, , data]) => data);
  assert.equal(snapshots.length, 2);
  assert.notEqual(snapshots[0].scene_id, snapshots[1].scene_id);
  assert.deepEqual(snapshots[0].snapshot_entities, ['light.a', 'light.b']);
  await card(['light.a', 'light.b'])._setAmbient(false);
  assert.equal(a._ambientOn(), false);
  assert.equal(b._ambientOn(), true);
  await b._setAmbient(false);
  const restored = calls.filter(([domain, action]) => domain === 'scene' && action === 'turn_on');
  assert.deepEqual(restored.map(([, , data]) => data.entity_id), snapshots.map((s) => 'scene.' + s.scene_id));
});

test('failed start stays off and failed restore can be retried', async () => {
  const { card, hass, calls, messages } = setup();
  const a = card('light.a');
  const service = hass.callService;
  hass.callService = async () => { throw Error('Service failed'); };
  await a._setAmbient(true);
  assert.equal(a._ambientOn(), false);
  hass.callService = service;
  await a._setAmbient(true);
  hass.callService = async () => { throw Error('Service failed'); };
  await a._setAmbient(false);
  assert.equal(a._ambientOn(), true);
  hass.callService = service;
  await a._setAmbient(false);
  assert.equal(a._ambientOn(), false);
  assert.equal(messages.length, 2);
  assert.equal(calls.filter(([, action]) => action === 'create').length, 1);
});

test('partial snapshots and lost scenes cannot colour lights', async () => {
  const { card, hass, calls, states } = setup();
  const a = card(['light.a', 'light.b']);
  const service = hass.callService;
  hass.callService = (domain, action, data) => service(domain, action, { ...data, snapshot_entities: ['light.a'] });
  await a._setAmbient(true);
  assert.equal(a._ambientOn(), false);
  assert.equal(calls.some(([domain]) => domain === 'light'), false);
  hass.callService = service;
  await a._setAmbient(true);
  assert.equal(a._ambientOn(), true);
  delete states[Object.keys(states)[0]];
  a._lyfBg = 'rgb(4,5,6)';
  a._paintAmbient();
  assert.equal(a._ambientOn(), false);
  assert.equal(calls.filter(([domain]) => domain === 'light').length, 1);
});

test('only matching lights can use a legacy snapshot', async () => {
  const { card, states, calls } = setup();
  localStorage.setItem('c3d-ambient', '1');
  states['scene.c3d_ambient_restore'] = { attributes: { entity_id: ['light.a'] } };
  assert.equal(card('light.b')._ambientOn(), false);
  await card('light.a')._setAmbient(false);
  assert.equal(calls[0][2].entity_id, 'scene.c3d_ambient_restore');
  assert.equal(localStorage.getItem('c3d-ambient'), null);
});
