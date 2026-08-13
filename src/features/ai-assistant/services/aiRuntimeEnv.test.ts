import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAiRuntimeEnv, resolveApiBaseUrl } from './aiRuntimeEnv';

test('resolveAiRuntimeEnv reads Vite-prefixed browser env first', () => {
  const runtimeEnv = resolveAiRuntimeEnv(
    {
      VITE_OPENAI_API_KEY: ' vite-openai-key ',
      VITE_OPENAI_BASE_URL: ' https://example.test/v1 ',
      VITE_OPENAI_MODEL: ' deepseek-v4-pro ',
    },
    {
      API_KEY: 'process-key',
      OPENAI_BASE_URL: 'https://process.example/v1',
      OPENAI_MODEL: 'process-model',
    },
  );

  assert.deepEqual(runtimeEnv, {
    apiKey: 'vite-openai-key',
    baseUrl: 'https://example.test/v1',
    model: 'deepseek-v4-pro',
    backendUrl: '',
  });
});

test('resolveAiRuntimeEnv prefers the Vite backend URL and strips trailing slashes', () => {
  const runtimeEnv = resolveAiRuntimeEnv(
    { VITE_AI_BACKEND_URL: ' /api/ai/urdf-studio/ ' },
    { AI_BACKEND_URL: 'https://process.example/ai' },
  );

  assert.equal(runtimeEnv.backendUrl, '/api/ai/urdf-studio');
});

test('resolveAiRuntimeEnv falls back to the process backend URL', () => {
  const runtimeEnv = resolveAiRuntimeEnv({}, { AI_BACKEND_URL: 'https://process.example/ai' });

  assert.equal(runtimeEnv.backendUrl, 'https://process.example/ai');
});

test('resolveAiRuntimeEnv falls back to legacy process env names', () => {
  const runtimeEnv = resolveAiRuntimeEnv(
    {},
    {
      OPENAI_API_KEY: 'process-openai-key',
    },
  );

  assert.equal(runtimeEnv.apiKey, 'process-openai-key');
  assert.equal(runtimeEnv.baseUrl, 'https://api.openai.com/v1');
  assert.equal(runtimeEnv.model, 'bce/deepseek-v3.2');
});

test('resolveApiBaseUrl resolves a relative path against the page origin', () => {
  assert.equal(
    resolveApiBaseUrl('/ai-proxy', 'http://127.0.0.1:8080'),
    'http://127.0.0.1:8080/ai-proxy',
  );
});

test('resolveApiBaseUrl passes absolute URLs through unchanged', () => {
  assert.equal(resolveApiBaseUrl('https://api.deepseek.com'), 'https://api.deepseek.com');
});

test('resolveApiBaseUrl leaves a relative path untouched when no origin is available', () => {
  assert.equal(resolveApiBaseUrl('/ai-proxy', ''), '/ai-proxy');
});
