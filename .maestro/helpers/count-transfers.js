// Exactly COUNT transfers to this name have reached the bank.
const all = json(http.get('http://localhost:3111/debug/transfers').body);
const made = (all.items || all).filter((one) => JSON.stringify(one).includes(NAME));
if (made.length !== Number(COUNT)) {
  throw new Error(`${made.length} transfers to ${NAME}, not ${COUNT}: ${JSON.stringify(made)}`);
}
