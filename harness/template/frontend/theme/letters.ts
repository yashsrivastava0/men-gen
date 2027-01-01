/** Turns a font role of the look into a text style, at the text size that is asked for (design 3.2: no cap, nothing cut). */
import type { TextStyle } from 'react-native';
import type { AppLook } from './kinds';

export type LetterStyle = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing' | 'textTransform'>;

/** Roles the ready parts ask for, and which role of the look stands in when it has no such name. */
const INSTEAD: Record<string, string[]> = {
  display: ['title', 'heading'],
  title: ['heading', 'display'],
  heading: ['title', 'strong', 'body'],
  body: ['text', 'normal', 'reading'],
  button: ['label', 'strong', 'body'],
  label: ['button', 'strong', 'body'],
  note: ['small', 'caption', 'quiet', 'body'],
  small: ['note', 'caption', 'body'],
  number: ['display', 'title', 'body'],
  eyebrow: ['overline', 'label', 'note', 'small', 'body'],
};

/** Large letters are pulled together and small ones opened, where the look says nothing. */
function trackingOf(size: number, caps: boolean): number {
  if (caps) return 0.08;
  if (size >= 30) return -0.022;
  if (size >= 22) return -0.014;
  if (size <= 13) return 0.012;
  return 0;
}

export function fontRole(fonts: AppLook['fonts'], role: string): string {
  if (fonts[role]) return role;
  for (const other of INSTEAD[role] ?? []) if (fonts[other]) return other;
  return fonts.body ? 'body' : (Object.keys(fonts)[0] ?? role);
}

/** A look that names only display and body text still gets section headings that read as headings. */
function headingFrom(fonts: AppLook['fonts'], role: string): AppLook['fonts'][string] | undefined {
  if ((role !== 'heading' && role !== 'title') || fonts.heading || fonts.title || !fonts.display) return undefined;
  const body = fonts.body?.size ?? 16;
  return { ...fonts.display, size: Math.round(body * 1.25), lineHeight: 1.25, tracking: undefined, caps: undefined };
}

export function lettersOf(fonts: AppLook['fonts'], role: string, textScale: number): LetterStyle {
  const font = headingFrom(fonts, role) ?? fonts[fontRole(fonts, role)];
  if (!font) return {};
  const size = font.size * textScale;
  // The look may give the line height as a share of the size (1.2) or in points (24).
  const line = font.lineHeight > 4 ? font.lineHeight * textScale : size * font.lineHeight;
  return {
    fontFamily: font.family,
    fontSize: size,
    lineHeight: Math.ceil(Math.max(line, size)),
    fontWeight: String(font.weight) as TextStyle['fontWeight'],
    letterSpacing: Math.round(size * (font.tracking ?? trackingOf(font.size, !!font.caps)) * 100) / 100,
    ...(font.caps ? { textTransform: 'uppercase' as const } : null),
  };
}
