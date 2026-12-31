// What the mock bank does with the next transfer: OUTCOME, and CODE when it refuses.
const body = { outcome: OUTCOME };
if (typeof CODE !== 'undefined' && CODE !== 'none') body.code = CODE;
// Longer than the app waits. When the line is cut before that, Android asks again by itself.
if (OUTCOME === 'lost_response') body.holdMs = 20000;
const set = http.post('http://localhost:3111/debug/transfers/next', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
if (!set.ok) throw new Error(set.body);
