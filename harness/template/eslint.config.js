// The house rules that are plain lint (design 7.4). The harness checks the rest itself.
// No comment in the code can turn a rule off.
const expo = require('eslint-config-expo/flat');
const ts = require('typescript-eslint');

const colourAndPress = ['View', 'Text', 'Pressable', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback', 'TouchableNativeFeedback', 'Button'];
const silentOnWeb = ['Alert', 'Linking', 'Share', 'Platform'];

// libraries the owner added by settings: written by the harness when the app was made, never by a worker
const fs = require('node:fs');
const path = require('node:path');
const added = path.join(__dirname, 'shared/libraries.json');
const owned = fs.existsSync(added) ? Object.keys(JSON.parse(fs.readFileSync(added, 'utf8'))).flatMap((name) => [`!${name}`, `!${name}/**`]) : [];

const group = (patterns, message) => ({ group: patterns, message });
const insides = [
  group(['**/runtime/*', '**/runtime/**'], 'HR-03: take it from @runtime, never from inside the runtime.'),
  group(['@server', '@demo', '**/shared/calls/**', '**/shared/demo/**', '**/backend/**'], 'HR-03: server code and demo data never reach the app. Call it through `server` of @runtime.'),
];
const outside = [
  group(['expo-*', 'expo-*/**', '@expo/*', 'expo'], 'HR-03: use `phone`, `go` or a component of @kit instead of an Expo module.'),
  group(['@tanstack/*', 'zustand', 'zustand/*'], 'HR-03: use `useCall` and `useShared` of @runtime.'),
  group(['react-native-reanimated', 'react-native-worklets', 'react-native-gesture-handler', 'lottie-react-native'], 'HR-23: motion comes from the four motion styles in @kit.'),
  group(['@shopify/react-native-skia', 'expo-blur', 'expo-glass-effect', 'expo-mesh-gradient'], 'HR-24: effects come from @kit, which has a fallback.'),
].map((g) => ({ ...g, group: [...g.group, ...owned] }));

const time = [
  { selector: "NewExpression[callee.name='Date']", message: 'HR-12: time comes from `clock` of @runtime.' },
  { selector: "CallExpression[callee.object.name='Date']", message: 'HR-12: time comes from `clock` of @runtime.' },
  { selector: "CallExpression[callee.object.name='performance']", message: 'HR-12: time comes from `clock` of @runtime.' },
  { selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']", message: 'HR-14: use `newMark()` of @runtime.' },
];
const casts = [
  { selector: "TSAsExpression[typeAnnotation.type='TSAnyKeyword']", message: 'HR-15: no `as any`. Fix the type.' },
  { selector: "TSAsExpression > TSAsExpression[typeAnnotation.type='TSUnknownKeyword']", message: 'HR-15: no `as unknown as`. Fix the type.' },
];
const formats = [
  { selector: 'CallExpression[callee.property.name=/^(toFixed|toLocaleString|toLocaleDateString|toLocaleTimeString)$/]', message: 'HR-27: use `format` of @runtime.' },
  { selector: "MemberExpression[object.name='Intl']", message: 'HR-27: use `format` of @runtime.' },
];
const screenOnly = [
  { selector: "CallExpression[callee.object.object.name='shared'][callee.object.property.name='me'][callee.property.name=/^(set|empty)$/]", message: 'HR-29: the runtime handles the sign-in.' },
  { selector: "MemberExpression[object.object.name='process'][object.property.name='env']", message: 'HR-17: a screen never asks how it is being run.' },
  { selector: "JSXAttribute[name.name='href']", message: 'HR-09: move with `go` of @runtime.' },
];

const globals = (names, message) => names.map((name) => ({ name, message }));
const noTimers = globals(['setTimeout', 'setInterval', 'requestAnimationFrame', 'setImmediate'], 'HR-13: use `clock.after` or `clock.every` of @runtime.');
const noNet = globals(['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'], 'HR-10: ask through `server.<call>` of @runtime.');
const noBrowser = globals(['window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'location', '__DEV__'], 'HR-17: a screen never asks how it is being run and keeps nothing itself.');

const strict = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true, 'ts-expect-error': true, 'ts-nocheck': true }],
  'no-empty': ['error', { allowEmptyCatch: false }],
  'no-console': 'error',
};
const typed = {
  languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: __dirname } },
};
const files = (folder) => [`${folder}/**/*.ts`, `${folder}/**/*.tsx`];

module.exports = [
  { ignores: ['node_modules/**', '.out/**', '.expo/**', 'spec/**', 'dist/**', 'shared/generated/**'] },
  ...expo,
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' } },
  // The compiler resolves imports; this plugin does not know our import names.
  { rules: { 'import/no-unresolved': 'off', 'import/namespace': 'off', 'import/no-duplicates': 'off' } },
  {
    files: files('frontend/screens'),
    ...typed,
    plugins: { '@typescript-eslint': ts.plugin },
    rules: {
      ...strict,
      '@typescript-eslint/no-floating-promises': 'error',
      'no-restricted-imports': ['error', {
        paths: [
          { name: 'react-native', importNames: [...colourAndPress, ...silentOnWeb, 'Animated'], message: 'HR-03, HR-19, HR-20: use a component of @kit, or `phone` and `ask` of @runtime.' },
          { name: 'expo-router', message: 'HR-09: move with `go` of @runtime.' },
        ],
        patterns: [
          ...insides, ...outside,
          group(['**/screens/**', '../SCR-*', '../SCR-*/**', '../../SCR-*/**'], 'HR-03: a screen never imports another screen. Shared parts belong to the kit.'),
        ],
      }],
      'no-restricted-globals': ['error', ...noNet, ...noTimers, ...noBrowser],
      'no-restricted-syntax': ['error', ...time, ...casts, ...formats, ...screenOnly],
    },
  },
  {
    files: files('frontend/kit'),
    ...typed,
    plugins: { '@typescript-eslint': ts.plugin },
    rules: {
      ...strict,
      '@typescript-eslint/no-floating-promises': 'error',
      'no-restricted-imports': ['error', {
        paths: [{ name: 'react-native', importNames: ['Alert', 'Linking', 'Share'], message: 'HR-20: use `phone` and `ask` of @runtime.' }],
        patterns: [...insides, group(['expo-router', 'expo-router/**', '**/screens/**'], 'HR-03: a component knows no screen and no route.')],
      }],
      'no-restricted-globals': ['error', ...noNet, ...noTimers],
      'no-restricted-syntax': ['error', ...time, ...casts],
    },
  },
  {
    files: files('shared/calls'),
    ...typed,
    plugins: { '@typescript-eslint': ts.plugin },
    rules: {
      ...strict,
      '@typescript-eslint/no-floating-promises': 'error',
      'no-restricted-imports': ['error', {
        patterns: [
          group(['@runtime', '@runtime/*', '@kit', '@theme', '**/frontend/**', 'react', 'react-native', 'react-native/**', 'expo*', 'expo-*/**'], 'HR-30: a call handler is server code. It uses @server, @rules and @generated only.'),
          group(['**/runtime/**', '@electric-sql/*', 'drizzle-orm', 'drizzle-orm/**', 'node:*', 'fs', 'path'], 'HR-30: a call handler reaches storage only through the store of @server.'),
        ],
      }],
      'no-restricted-globals': ['error', ...noNet, ...noTimers],
      'no-restricted-syntax': ['error', ...time, ...casts],
    },
  },
  {
    files: files('shared/rules'),
    plugins: { '@typescript-eslint': ts.plugin },
    rules: {
      ...strict,
      'no-restricted-imports': ['error', {
        patterns: [{ regex: '^(?!\\./|\\.\\./generated/|@generated/)', message: 'HR-31: a rule is a plain function. It imports only @generated and its own folder.' }],
      }],
      'no-restricted-globals': ['error', ...noNet, ...noTimers, ...noBrowser],
      'no-restricted-syntax': ['error', ...time, ...casts],
    },
  },
];
