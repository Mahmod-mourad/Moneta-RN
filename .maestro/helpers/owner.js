// The owner looks at the phone or puts a finger on it. `scripts/e2e-phone.mjs` does it.
const shown = http.post('http://localhost:3112/owner', { body: '' });
if (shown.status !== 204) throw new Error(shown.body);
