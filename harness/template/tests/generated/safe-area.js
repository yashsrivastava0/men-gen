// Jest has no phone around the app: the safe areas come from the library's own stand-in.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
