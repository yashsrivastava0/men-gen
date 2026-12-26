// Component tests with React Native's own test tools. Rules and calls run in Vitest, screens in Playwright.
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/**/*.unit.test.ts?(x)', '<rootDir>/frontend/**/*.test.ts?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '/.out/', '/.expo/'],
  modulePathIgnorePatterns: ['<rootDir>/.out/'],
  passWithNoTests: true,
  maxWorkers: 1,
  moduleNameMapper: {
    '^@runtime$': '<rootDir>/runtime/app/index',
    '^@runtime/shell$': '<rootDir>/runtime/shell/index',
    '^@kit$': '<rootDir>/shared/generated/kit',
    '^@theme$': '<rootDir>/frontend/theme/index',
    '^@rules$': '<rootDir>/shared/rules/index',
    '^@generated/(.*)$': '<rootDir>/shared/generated/$1',
    '\\.css$': '<rootDir>/tests/generated/empty-style.js',
  },
};
