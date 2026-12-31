// The next look at the signing key takes the bank four seconds.
http.post('http://localhost:3111/debug/faults', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ kind: 'slow', ms: 4000, count: 1, path: '/signing-keys' }),
});
