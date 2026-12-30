// Stands in for expo-sqlite/kv-store in Jest: the values stay in memory.
const kept = new Map();
module.exports = { __esModule: true, default: {
  getItemSync: (key) => (kept.has(key) ? kept.get(key) : null),
  setItemSync: (key, value) => { kept.set(key, value); },
  removeItemSync: (key) => kept.delete(key),
  getAllKeysSync: () => [...kept.keys()],
} };
