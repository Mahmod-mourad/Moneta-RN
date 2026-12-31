/**
 * The bank of the demo build. A JavaScript file, so that `require` can be conditional: in every
 * other build Metro removes the branch that is never taken, and with it the whole bank.
 * `pnpm bundle:gallery` checks this.
 */
if (process.env.EXPO_PUBLIC_DEMO === '1') {
  module.exports = { createBankInApp: require('./demo/demo-bank').createDemoBank };
} else {
  module.exports = { createBankInApp: null };
}
