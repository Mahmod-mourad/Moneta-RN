// From now on the assistant of the mock bank answers with an error of its own.
const set = http.post('http://localhost:3111/debug/faults', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ kind: '500', count: -1, path: '/assistant/questions' }),
});
if (!set.ok) throw new Error(set.body);
