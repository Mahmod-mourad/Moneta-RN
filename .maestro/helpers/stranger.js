// Somebody else tries, with a face or finger that the phone does not know.
const shown = http.post('http://localhost:3112/stranger', { body: '' });
if (shown.status !== 204) throw new Error(shown.body);
