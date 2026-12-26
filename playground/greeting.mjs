export function greet(name, now = new Date()) {
  const greeting = now.getHours() < 12 ? 'Good morning' : 'Good evening';
  const who = /^ *$/.test(name) ? 'user' : name;
  return `${greeting}, ${who}!`;
}
