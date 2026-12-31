// The bundler. Three things differ from Expo's default: Uniwind, libraries behind a link, and
// folders that must never reach the app (server, tests, backend).
const fs = require('node:fs');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { FileStore } = require('metro-cache');
const { withUniwindConfig } = require('uniwind/metro');

const root = fs.realpathSync(__dirname);
// In a build folder node_modules is a link to one shared install (design 4.9).
const libraries = fs.realpathSync(path.join(root, 'node_modules'));

const config = getDefaultConfig(root);

if (path.dirname(libraries) !== root) {
  config.watchFolders = [...new Set([...(config.watchFolders ?? []), libraries])];
}
config.resolver.nodeModulesPaths = [libraries];

const escape = (text) => text.replace(/[/\\^$*+?.()|[\]{}]/g, '\\$&');
const inRoot = (folder) => new RegExp(`^${escape(path.join(root, folder))}(/.*)?$`);
const notForTheApp = ['runtime/server', 'runtime/testing', 'tests', 'backend', 'spec', '.out', 'shared/calls', 'shared/demo'].map(inRoot);
const before = config.resolver.blockList;
config.resolver.blockList = [...(Array.isArray(before) ? before : before ? [before] : []), ...notForTheApp];

// One cache for each app folder, always. The libraries are one shared install and Expo Router writes the app's own
// place into one of its files, so Metro's machine-wide cache can put another folder's screens into this export.
const cache = process.env.MDE_METRO_CACHE ?? path.join(root, '.expo', 'metro-cache');
config.cacheStores = [new FileStore({ root: path.resolve(cache) })];

// The import names of tsconfig.json. `@server` and `@demo` are left out on purpose: they are server code.
const names = {
  '@runtime': 'runtime/app/index',
  '@runtime/shell': 'runtime/shell/index',
  '@kit': 'shared/generated/kit',
  '@theme': 'frontend/theme/index',
  '@rules': 'shared/rules/index',
};
// Lottie's web player: see lottie-web.js.
const lottieWeb = path.join(root, 'lottie-web.js');
const lottieEngine = path.join(libraries, '@lottiefiles/dotlottie-web/dist/dotlottie-player.wasm');
// `ogg` so that a book with such a sound still builds; an iPhone cannot play that format.
config.resolver.assetExts = [...new Set([...config.resolver.assetExts, 'wasm', 'ogg'])];

config.resolver.resolveRequest = (context, name, platform) => {
  if (name === 'mobigen-lottie-engine') return { type: 'assetFiles', filePaths: [lottieEngine] };
  if (platform === 'web' && name === '@lottiefiles/dotlottie-react' && context.originModulePath !== lottieWeb) {
    return { type: 'sourceFile', filePath: lottieWeb };
  }
  if (name === '@server' || name === '@demo') {
    throw new Error(`error server-code-in-app: ${name} is server code and was imported by ${path.relative(root, context.originModulePath)}. Call it through \`server\` of @runtime.`);
  }
  const target = names[name] ?? (name.startsWith('@generated/') ? `shared/generated/${name.slice('@generated/'.length)}` : null);
  return context.resolveRequest(context, target ? path.join(root, target) : name, platform);
};

// Uniwind writes its type file here and does not make the folder itself.
fs.mkdirSync(path.join(root, '.expo'), { recursive: true });

module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
  dtsFile: './.expo/uniwind-types.d.ts',
});
