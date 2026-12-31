// Puts the money of `pay.js` back, or the account stays far below zero and every transfer is refused.
http.post('http://localhost:3111/debug/transactions', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ accountId: 'acc_main', category: 'Income', amount: output.euros }),
});
