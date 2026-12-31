// The Expo settings of the app. Name, link scheme and permission texts come from the app model;
// a folder with no model yet (the bare template) gets safe defaults.
import type { ExpoConfig } from 'expo/config';
import { withAndroidManifest } from 'expo/config-plugins';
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
// Asked of a phone only by an app whose book names them, or every app would ask for calendar rights.
const calendar = 'calendar' in phone ? [['expo-calendar', { calendarPermission: permissionText(['calendar'], `${name} adds events to your calendar.`) }] as [string, object]] : [];
const face = 'biometrics' in phone ? [['expo-local-authentication', { faceIDPermission: permissionText(['biometrics'], `${name} checks that it is you.`) }] as [string, object]] : [];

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
    // only playing: no microphone, no recording, nothing that goes on with the app closed
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
    ['expo-camera', { cameraPermission: camera, recordAudioAndroid: false }],
    ['expo-image-picker', { photosPermission: photos, cameraPermission: camera, microphonePermission: false }],
    ['expo-location', { locationWhenInUsePermission: location }],
    ...calendar,
    ...face,
  ],
  // Our own generated route names are the typed ones; Expo's would write files into the folder.
  experiments: { typedRoutes: false, reactCompiler: true },
};

/**
 * A preview or test build talks to the harness's server on the home network, over plain http (design 3.10, rule 3).
 * A finished app gets none of this.
 */
function onHomeNetwork(built: ExpoConfig): ExpoConfig {
  const ios = {
    ...built.ios,
    infoPlist: { NSAppTransportSecurity: { NSAllowsLocalNetworking: true }, NSLocalNetworkUsageDescription: `${name} shows the preview from your computer.` },
  };
  return withAndroidManifest({ ...built, ios }, (c) => {
    const application = c.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return c;
  });
}

const mode = process.env.EXPO_PUBLIC_MDE_MODE;
export default mode === 'preview' || mode === 'test' ? onHomeNetwork(config) : config;
