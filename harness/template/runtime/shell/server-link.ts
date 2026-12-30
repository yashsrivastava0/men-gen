/** The link of the harness's QR code tells a phone where the app's server is (design 3.10). The web needs none. */
import * as Linking from 'expo-linking';
import { keepServer } from '../app/state/device';

export const takeLink = (link: string): boolean => keepServer(link);

/** The app was opened by a link: read it before anything asks the server. */
export async function takeStartLink(): Promise<void> {
  const link = await Linking.getInitialURL().catch(() => null);
  if (link) keepServer(link);
}
