import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptToken, decryptToken, hashVisitor } from '../src/utils/crypto.js';
import { cleanReadme, isLowConfidenceSource } from '../src/services/ai.service.js';

test('AES-256-GCM encrypts and decrypts GitHub OAuth tokens symmetrically', () => {
  const secret = 'gho_example_secret_token_123456';
  const cipher = encryptToken(secret);
  assert.notEqual(cipher, secret);
  assert.equal(cipher.split(':').length, 3);
  assert.equal(decryptToken(cipher), secret);
});

test('hashVisitor is deterministic per day and hides raw IP', () => {
  const h1 = hashVisitor('192.168.1.5', 'Mozilla/5.0');
  const h2 = hashVisitor('192.168.1.5', 'Mozilla/5.0');
  const h3 = hashVisitor('192.168.1.9', 'Mozilla/5.0');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.includes('192.168'), false);
});

test('cleanReadme strips HTML/badges and detects non-English/empty READMEs', () => {
  const dirty =
    '[![Build](https://img.shields.io/badge/build-passing-green)](https://ci.dev)\n<script>alert(1)</script>\n# Hello World\nA clean TypeScript CLI tool for developers.';
  const cleaned = cleanReadme(dirty);
  assert.equal(cleaned.includes('<script>'), false);
  assert.equal(cleaned.includes('shields.io'), false);
  assert.equal(isLowConfidenceSource(cleaned), false);
  assert.equal(isLowConfidenceSource('यह एक हिंदी प्रोजेक्ट है।'), true);
  assert.equal(isLowConfidenceSource(''), true);
});
