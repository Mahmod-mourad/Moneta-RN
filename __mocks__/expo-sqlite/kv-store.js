/** For tests: the key-value store of expo-sqlite, in memory. */
const map = new Map();

module.exports = {
  __esModule: true,
  default: {
    getItemSync: (key) => map.get(key) ?? null,
    setItemSync: (key, value) => {
      map.set(key, value);
    },
  },
};
