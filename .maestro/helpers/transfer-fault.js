// From now on the bank does not answer when money is sent (KIND: timeout or 500). With METHOD ANY
// it cannot be asked about a transfer either.
const rule = { kind: KIND, count: -1, path: '/transfers' };
if (METHOD !== 'ANY') rule.method = METHOD;
const set = http.post('http://localhost:3111/debug/faults', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(rule),
});
if (!set.ok) throw new Error(set.body);
