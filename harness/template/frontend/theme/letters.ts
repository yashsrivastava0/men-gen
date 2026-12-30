/** Turns a font role of the look into a text style, at the text size that is asked for (design 3.2: no cap, nothing cut). */
import type { TextStyle } from 'react-native';
import type { LookSpec } from '../../runtime/contract';

export type LetterStyle = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'fontWeight'>;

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
};

export function fontRole(fonts: LookSpec['fonts'], role: string): string {
  if (fonts[role]) return role;
  for (const other of INSTEAD[role] ?? []) if (fonts[other]) return other;
  return fonts.body ? 'body' : (Object.keys(fonts)[0] ?? role);
}

export function lettersOf(fonts: LookSpec['fonts'], role: string, textScale: number): LetterStyle {
  const font = fonts[fontRole(fonts, role)];
  if (!font) return {};
  const size = font.size * textScale;
  // The look may give the line height as a share of the size (1.2) or in points (24).
  const line = font.lineHeight > 4 ? font.lineHeight * textScale : size * font.lineHeight;
  return {
    fontFamily: font.family,
    fontSize: size,
    lineHeight: Math.ceil(Math.max(line, size)),
    fontWeight: String(font.weight) as TextStyle['fontWeight'],
  };
}
