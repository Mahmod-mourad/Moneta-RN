// Asks the bank itself, not the app: does it have the note NOTE on a payment (HAS true or false)?
const bank = 'http://localhost:3111';
const signIn = { email: 'demo@moneta.test', password: 'moneta-demo-pass' };
const session = http.post(`${bank}/auth/login`, {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(signIn),
});
const { accessToken } = json(session.body);
let since = '';
let found = 0;
for (let hasMore = true; hasMore;) {
  const answer = http.get(`${bank}/changes${since}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!answer.ok) throw new Error(answer.body);
  const page = json(answer.body);
  found += page.items.filter(({ note }) => note.includes(NOTE)).length;
  since = `?since=${encodeURIComponent(page.cursor)}`;
  hasMore = page.hasMore;
}
if (found !== (HAS === 'true' ? 1 : 0)) throw new Error(`The bank has the note ${found} times`);
