import test from 'node:test';
import assert from 'node:assert/strict';
import { greet } from './greeting.mjs';

test('greets a person by name', () => {
  assert.equal(greet('Mona'), 'Hello, Mona!');
});

test('greets a guest when the name is empty or only spaces', () => {
  assert.equal(greet(''), 'Hello, guest!');
  assert.equal(greet('   '), 'Hello, guest!');
});

test('ignores spaces around the name', () => {
  assert.equal(greet(' Mona '), 'Hello, Mona!');
});
