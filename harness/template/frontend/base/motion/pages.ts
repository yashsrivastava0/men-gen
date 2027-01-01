/** How pages change on the phone, by the look (the browser has no page animation; there the content itself arrives). */
import { useTheme, type PageMotion } from '@theme';

const ANIMATION = { slide: 'default', rise: 'fade_from_bottom', fade: 'fade', zoom: 'fade' } as const satisfies Record<PageMotion, string>;

/** For the stack of the app's root layout; the shell spreads it into its screen options. */
export function usePageOptions(): { animation: (typeof ANIMATION)[PageMotion] } {
  const theme = useTheme();
  return { animation: theme.reducedMotion ? 'fade' : ANIMATION[theme.transition] };
}
