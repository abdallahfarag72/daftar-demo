import test from 'node:test';
import assert from 'node:assert/strict';
import { greet } from './greeting.mjs';

const at = (hours, minutes = 0) => new Date(2026, 0, 15, hours, minutes);

test('greets a person by name in the morning', () => {
  assert.equal(greet('Mona', at(9)), 'Good morning, Mona!');
});

test('greets a person by name in the evening', () => {
  assert.equal(greet('Mona', at(19)), 'Good evening, Mona!');
});

for (const [hours, minutes, greeting] of [
  [0, 0, 'Good morning'],
  [11, 59, 'Good morning'],
  [12, 0, 'Good evening'],
  [23, 59, 'Good evening'],
]) {
  const time = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  test(`says "${greeting}" at ${time}`, () => {
    assert.equal(greet('Mona', at(hours, minutes)), `${greeting}, Mona!`);
  });
}

test('uses the current time when no time is given', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: at(9).getTime() });
  assert.equal(greet('Mona'), 'Good morning, Mona!');
});

test('greets a user when the name is empty', () => {
  assert.equal(greet('', at(9)), 'Good morning, user!');
});

test('greets a user when the name is only spaces', () => {
  assert.equal(greet('   ', at(19)), 'Good evening, user!');
});
