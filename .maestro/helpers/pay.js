// Somebody pays with the card of the main account. More each time, because the mock bank keeps the
// payments until it is stopped, and this one has to be the largest.
const cents = Math.floor(Date.now() / 1000) - 1_780_000_000;
const euros = (cents / 100).toFixed(2);
http.post('http://localhost:3111/debug/transactions', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ accountId: 'acc_main', category: 'Dining', amount: `-${euros}` }),
});
output.euros = euros;
output.paid = `Test shop, paid €${euros.replace(/\B(?=(\d{3})+\.)/g, ',')}, .*`;
