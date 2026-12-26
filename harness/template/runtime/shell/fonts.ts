/** Loads the app's own font files before anything is drawn. A font asset's title is the family name the look uses. */
import { asset } from '@generated/assets';
import type { AssetId } from '@generated/assets';
import catalogue from '@generated/assets/catalogue.json';
import * as Font from 'expo-font';
import { host } from '../app/moving/host';

export async function loadFonts(): Promise<void> {
  const fonts = (catalogue as { id: string; kind: string; title: string }[]).filter((a) => a.kind === 'font');
  await Promise.all(fonts.map(async ({ id, title }) => {
    try {
      await Font.loadAsync({ [title]: asset(id as AssetId) as Font.FontSource });
    } catch (error) {
      host.log('font_failed', { id, family: title, error: String(error) }); // the phone's own letters stand in
    }
  }));
}
