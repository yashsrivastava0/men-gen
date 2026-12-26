// The Expo settings of the app. Name, link scheme and permission texts come from the app model;
// a folder with no model yet (the bare template) gets safe defaults.
import type { ExpoConfig } from 'expo/config';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function readJson(path: string): Record<string, unknown> {
  const file = join(__dirname, path);
  if (!existsSync(file)) return {};
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

/** A picture the generators drew, or nothing while the folder has none: then Expo's own is used. */
function picture(path: string): string | undefined {
  return existsSync(join(__dirname, path)) ? path : undefined;
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value : fallback;
}

/** The book's own sentence for a phone ability: phone.json is { <ability>: { text, iphone, android, part } }. Books name one ability in several ways. */
function permissionText(abilities: string[], fallback: string): string {
  for (const ability of abilities) {
    const row = phone[ability];
    if (row !== null && typeof row === 'object') {
      const found = text((row as Record<string, unknown>)['text'], '');
      if (found !== '') return found;
    }
  }
  return fallback;
}

// The file holds the whole app model without its screens; the name and the scheme are under `app`.
const facts = readJson('shared/model/app.json')['app'];
const app = (facts !== null && typeof facts === 'object' ? facts : {}) as Record<string, unknown>;
const phone = readJson('shared/generated/phone.json');

const name = text(app['name'], 'App');
const slug = text(app['slug'], 'app').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'app';
const scheme = text(app['scheme'], slug).toLowerCase().replace(/[^a-z0-9]+/g, '') || 'app';
const appId = `app.mobigen.${scheme.replace(/^[0-9]+/, '') || 'app'}`;

const camera = permissionText(['camera'], `${name} uses the camera when you take a picture.`);
const photos = permissionText(['photos', 'photo_library', 'photo_picker'], `${name} opens your photos when you choose a picture.`);
const location = permissionText(['location', 'place'], `${name} uses your location when you ask for places near you.`);

const icon = picture('./shared/generated/brand/icon.png');
const splash = picture('./shared/generated/brand/splash.png');

const config: ExpoConfig = {
  name,
  slug,
  scheme,
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ...(icon ? { icon } : {}),
  platforms: ['ios', 'android', 'web'],
  ios: { bundleIdentifier: appId, supportsTablet: true },
  android: { package: appId },
  // One page for the whole app: no static rendering, so a screen never runs on a server.
  web: { bundler: 'metro', output: 'single', ...(icon ? { favicon: icon } : {}) },
  plugins: [
    ['expo-router', { asyncRoutes: false }],
    'expo-font',
    'expo-localization',
    'expo-secure-store',
    'expo-sqlite',
    splash ? ['expo-splash-screen', { image: splash }] : 'expo-splash-screen',
    'expo-notifications',
    ['expo-camera', { cameraPermission: camera, recordAudioAndroid: false }],
    ['expo-image-picker', { photosPermission: photos, cameraPermission: camera, microphonePermission: false }],
    ['expo-location', { locationWhenInUsePermission: location }],
  ],
  // Our own generated route names are the typed ones; Expo's would write files into the folder.
  experiments: { typedRoutes: false, reactCompiler: true },
};

export default config;
