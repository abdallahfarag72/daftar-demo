export function greet(name) {
  const trimmed = `${name}`.replace(/^ +| +$/g, '');
  return `Hello, ${trimmed || 'guest'}!`;
}
