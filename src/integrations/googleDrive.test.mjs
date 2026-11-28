import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { GOOGLE_DRIVE_FOLDER_ID_KEY } from '../data/storageKeys.ts';

const driveModule = new URL('./googleDrive.ts', import.meta.url);
const hook = registerHooks({
  load(url, context, nextLoad) {
    if (url !== driveModule.href) return nextLoad(url, context);
    return {
      shortCircuit: true,
      format: 'module-typescript',
      source: readFileSync(driveModule, 'utf8').replace('import.meta.env.VITE_GOOGLE_CLIENT_ID', '"test-client"'),
    };
  },
});
const { exportAppDataToGoogleDrive } = await import(driveModule.href);
hook.deregister();

const key = GOOGLE_DRIVE_FOLDER_ID_KEY;
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  },
});
globalThis.window = {
  google: { accounts: { oauth2: {
    initTokenClient: ({ callback }) => ({
      requestAccessToken: () => callback({ access_token: 'test-token' }),
    }),
  } } },
};
const request = (result) => {
  const pending = { result };
  queueMicrotask(() => pending.onsuccess());
  return pending;
};
globalThis.indexedDB = {
  open: () => request({
    transaction: () => ({
      objectStore: () => ({ get: () => request({ entries: [], height: '', age: '' }) }),
    }),
  }),
};

test('Drive recovers only from a 404 uploading to a saved folder', async (t) => {
  const networkError = new TypeError('network unavailable');
  const cases = [
    { name: 'transient server error', statuses: [503], error: /\(503\)/ },
    { name: 'rate limit', statuses: [429], error: /\(429\)/ },
    { name: 'network failure', statuses: [networkError], error: networkError },
    { name: 'replacement creation fails', statuses: [404, 503], error: /\(503\)/ },
    { name: 'replacement succeeds', statuses: [404, 200, 200] },
    { name: 'new folder upload fails', statuses: [200, 404], fresh: true, error: /\(404\)/ },
  ];

  for (const { name, statuses, error, fresh } of cases) {
    await t.test(name, async (t) => {
      store.clear();
      if (!fresh) store.set(key, 'saved');
      const calls = [];
      t.mock.method(globalThis, 'fetch', async (url, { body }) => {
        const status = statuses[calls.length];
        if (url.includes('/upload/')) {
          calls.push(JSON.parse(body.split('\r\n')[3]).parents[0]);
        } else {
          calls.push('create');
          assert.equal(store.get(key), fresh ? undefined : 'saved');
        }
        if (status instanceof Error) throw status;
        return new Response('{"id":"replacement"}', { status });
      });
      if (error) await assert.rejects(exportAppDataToGoogleDrive(), error);
      else await exportAppDataToGoogleDrive();
      assert.deepEqual(calls, fresh ? ['create', 'replacement']
        : ['saved', ...(statuses.length > 1 ? ['create'] : []), ...(error ? [] : ['replacement'])]);
      assert.equal(store.get(key), fresh || !error ? 'replacement' : 'saved');
    });
  }
});
