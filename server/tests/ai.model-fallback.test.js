import test from 'node:test';
import assert from 'node:assert/strict';
import { aiService, MODEL_CHAIN } from '../src/services/ai.service.js';

/** Fake Groq client: models listed in `missing` answer 404 model_not_found. */
function fakeClient(missing = [], fail = null) {
  const calls = [];
  return {
    calls,
    chat: {
      completions: {
        create: async ({ model }) => {
          calls.push(model);
          if (fail) throw fail;
          if (missing.includes(model)) {
            throw Object.assign(new Error(`The model \`${model}\` does not exist`), { status: 404 });
          }
          return { model, choices: [{ message: { content: '{}' } }] };
        },
      },
    },
  };
}

test('MODEL_CHAIN starts with the configured model and has no duplicates', () => {
  assert.ok(MODEL_CHAIN.length >= 2);
  assert.equal(new Set(MODEL_CHAIN).size, MODEL_CHAIN.length);
});

test('a retired model is skipped and the working one is remembered', async () => {
  aiService.workingModel = null;
  const client = fakeClient([MODEL_CHAIN[0]]);
  const res = await aiService.complete(client, { messages: [] });
  assert.equal(res.model, MODEL_CHAIN[1]);
  assert.equal(aiService.workingModel, MODEL_CHAIN[1]);

  // next call goes straight to the remembered model
  const again = fakeClient([MODEL_CHAIN[0]]);
  await aiService.complete(again, { messages: [] });
  assert.deepEqual(again.calls, [MODEL_CHAIN[1]]);
  aiService.workingModel = null;
});

test('non-model errors (e.g. rate limits) are not retried on other models', async () => {
  aiService.workingModel = null;
  const rateLimited = Object.assign(new Error('Rate limit reached'), { status: 429 });
  const client = fakeClient([], rateLimited);
  await assert.rejects(() => aiService.complete(client, { messages: [] }), /Rate limit/);
  assert.equal(client.calls.length, 1);
});

test('when every model is gone the last error is thrown (caller falls back)', async () => {
  aiService.workingModel = null;
  const client = fakeClient(MODEL_CHAIN);
  await assert.rejects(() => aiService.complete(client, { messages: [] }), /does not exist/);
  assert.equal(client.calls.length, MODEL_CHAIN.length);
});
