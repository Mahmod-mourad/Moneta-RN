// Exactly COUNT transfers have reached the bank since `bank-as-new.js`, each with a key of its own.
const made = json(http.get('http://localhost:3111/debug/transfers').body).items.slice(
  output.before,
);
const keys = new Set(made.map(({ key }) => key));
if (made.length !== Number(COUNT) || keys.size !== made.length) {
  throw new Error(`${made.length} transfers and ${keys.size} keys, not ${COUNT}`);
}
