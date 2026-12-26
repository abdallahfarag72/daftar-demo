export function greet(name) {
  return /^ *$/.test(name) ? 'Hello, guest!' : `Hello, ${name}!`;
}
