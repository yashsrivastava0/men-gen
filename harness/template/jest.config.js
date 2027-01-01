// Component tests with React Native's own test tools. Rules and calls run in Vitest, screens in Playwright.
const BABEL = '\\.[jt]sx?$';
const [, babelOptions] = require('jest-expo/jest-preset').transform[BABEL];

module.exports = {
  preset: 'jest-expo',
  // one store of transformed files for every copy of an app (see jest-babel.js)
  id: 'app',
  transform: { [BABEL]: ['<rootDir>/tests/generated/jest-babel.js', babelOptions] },
  testMatch: ['<rootDir>/tests/**/*.unit.test.ts?(x)', '<rootDir>/frontend/**/*.test.ts?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '/.out/', '/.expo/'],
  modulePathIgnorePatterns: ['<rootDir>/.out/'],
  passWithNoTests: true,
  maxWorkers: 1,
  // what the native libraries need to load in Node: their own test set-ups, and the packages Babel must still turn into JavaScript
  setupFiles: ['react-native-gesture-handler/jestSetup', '<rootDir>/tests/generated/safe-area.js'],
  resolver: 'react-native-reanimated/jest/resolver.js',
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|uniwind|heroui-native|lucide-react-native|@shopify|@lodev09|sonner-native|@lottiefiles|victory-native|standard-navigation|react-navigation|@react-navigation))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
  moduleNameMapper: {
    '^react-native-worklets$': '<rootDir>/node_modules/react-native-worklets/lib/module/mock.js',
    '^react-native-keyboard-controller$': 'react-native-keyboard-controller/jest',
    '^@lodev09/react-native-true-sheet$': '@lodev09/react-native-true-sheet/mock',
    '^expo-sqlite/kv-store$': '<rootDir>/tests/generated/kv-store.js',
    '^expo-audio$': '<rootDir>/tests/generated/expo-audio.js',
    '^lucide-react-native/icons$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/index.js',
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
    '^@runtime$': '<rootDir>/runtime/app/index',
    '^@runtime/shell$': '<rootDir>/runtime/shell/index',
    '^@kit$': '<rootDir>/shared/generated/kit',
    '^@theme$': '<rootDir>/frontend/theme/index',
    '^@rules$': '<rootDir>/shared/rules/index',
    '^@generated/(.*)$': '<rootDir>/shared/generated/$1',
    '\\.css$': '<rootDir>/tests/generated/empty-style.js',
  },
};
