// From now on the mock bank answers every question about accounts with an error of its own.
http.post('http://localhost:3111/debug/faults', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ kind: '500', count: -1, path: '/accounts*' }),
});
