import test from 'node:test';
import assert from 'node:assert/strict';
import { greet } from './greeting.mjs';

test('greets a person by name', () => {
  assert.equal(greet('Mona'), 'Hello, Mona!');
});

test('greets a guest when the name is empty', () => {
  assert.equal(greet(''), 'Hello, guest!');
});

test('greets a guest when the name is only spaces', () => {
  assert.equal(greet('   '), 'Hello, guest!');
});
