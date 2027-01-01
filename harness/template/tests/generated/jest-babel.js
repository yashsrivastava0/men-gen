// Jest keeps what Babel made of each file, but babel-jest puts the app's own folder into the key. The harness tests the
// same app in many copies, so each copy turned all of React Native into JavaScript again: 60 seconds. This key is the same in every copy.
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { dirname, join, relative } = require('node:path');

const babelJest = require(require.resolve('babel-jest', { paths: [dirname(require.resolve('jest-expo/package.json'))] }));
const read = (file) => { try { return readFileSync(file, 'utf8'); } catch { return ''; } };

module.exports = {
  createTransformer(options) {
    const inner = (babelJest.default ?? babelJest).createTransformer(options);
    let settings;
    return {
      ...inner,
      getCacheKey(source, file, o) {
        const root = o.config.rootDir;
        settings ??= [o.configString.split(root).join(''), read(join(root, 'babel.config.js')), read(join(root, 'package.json')), read(join(root, 'pnpm-lock.yaml')), process.version].join('\0');
        // the router writes the folder itself into its code
        const own = source.includes('EXPO_ROUTER') ? root : '';
        return createHash('sha1').update([settings, own, String(o.instrument), relative(root, file).replace(/^(\.\.\/)+/, '/'), source].join('\0')).digest('hex');
      },
    };
  },
};
