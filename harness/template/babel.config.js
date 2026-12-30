// babel-preset-expo adds the React Compiler (see app.config.ts) and, last of all, the worklets plugin
// that Reanimated needs. Adding that plugin here a second time would break it.
module.exports = function (api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};
