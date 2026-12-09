import test from 'node:test';
import assert from 'node:assert/strict';
import { registerLearningTools } from '../docs/.vitepress/ai/registration.ts';

const tools = ['get_page_markdown', 'read_quiz_results'].map(name => ({ name, description: name, execute: () => ({}) }));

test('browser readiness covers the entire asynchronous tool registration', async () => {
  const registered = [];
  let readiness;
  let release;
  const firstRegistration = new Promise(resolve => { release = resolve; });
  const context = {
    waitForToolsUntil(promise) { readiness = promise; },
    async registerTool(tool) {
      registered.push(tool.name);
      if (registered.length === 1) await firstRegistration;
    },
  };
  const ready = registerLearningTools(context, tools, new AbortController().signal);
  assert.equal(readiness, ready);
  assert.deepEqual(registered, [], 'Readiness must be announced before registering tools');
  await Promise.resolve();
  assert.deepEqual(registered, ['get_page_markdown']);
  release();
  await readiness;
  assert.deepEqual(registered, tools.map(t => t.name));
});

test('older native contexts register tools and clean them up with the lifetime signal', async () => {
  const registered = new Map();
  const lifetime = new AbortController();
  const context = { async registerTool(tool, { signal }) {
    registered.set(tool.name, tool);
    signal.addEventListener('abort', () => registered.delete(tool.name), { once: true });
  } };
  await registerLearningTools(context, tools, lifetime.signal);
  assert.equal(registered.size, 2);
  lifetime.abort();
  assert.equal(registered.size, 0);
});

test('unmounted layouts do not register tools after asynchronous setup resumes', async () => {
  const lifetime = new AbortController();
  const ready = registerLearningTools({ registerTool() { assert.fail('An unmounted layout must not register tools'); } }, tools, lifetime.signal);
  lifetime.abort();
  await assert.rejects(ready, { name: 'AbortError' });
});

test('readiness rejects when a registration fails instead of advertising a complete list', async () => {
  let readiness;
  const context = {
    waitForToolsUntil(promise) { readiness = promise; },
    async registerTool(tool) { if (tool.name === 'read_quiz_results') throw new Error('Registration failed'); },
  };
  const ready = registerLearningTools(context, tools, new AbortController().signal);
  assert.equal(ready, readiness);
  await assert.rejects(readiness, /Registration failed/);
});
