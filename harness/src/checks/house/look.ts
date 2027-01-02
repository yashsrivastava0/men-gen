/** HR-04, HR-05, HR-06, HR-19, HR-23, HR-25: the look comes from the theme and the kit. */
import ts from 'typescript';
import type { Problem } from '../../contracts/index.ts';
import type { SourceView } from '../source.ts';
import { dotted, isStringy, possibleTexts, walk } from '../source.ts';
import { appTarget, importsOf } from './imports.ts';
import { APP, at, DRAWN, type HouseRule, type RuleContext } from './rule.ts';

const COLOUR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|hsl)a?\(.*\))$/i;
const COLOUR_KEY = /(^|[a-z])(colou?r|tint|fill|stroke)$/i;
const FREE_COLOURS = /^(transparent|none|inherit|currentColor)$/;
const SIZE_KEY = /^(fontSize|lineHeight|letterSpacing|padding\w*|margin\w*|gap|rowGap|columnGap|border\w*Radius|elevation|shadow(Radius|Opacity))$/;
const BOX_KEY = /^((min|max)?(Width|Height)|width|height|top|bottom|start|end|left|right)$/;
const FONT_KEY = /^(fontFamily|fontWeight|boxShadow)$/;

const keyOf = (n: ts.PropertyName | ts.JsxAttributeName): string => (ts.isIdentifier(n) || isStringy(n) ? n.text : '');
function rawNumber(n: ts.Expression): string | null {
  if (ts.isPrefixUnaryExpression(n)) return rawNumber(n.operand as ts.Expression);
  if (ts.isConditionalExpression(n)) return rawNumber(n.whenTrue) ?? rawNumber(n.whenFalse);
  return ts.isNumericLiteral(n) && Number(n.text) !== 0 ? n.text : null;
}
/** is this object a style: under style={…}, StyleSheet.create, or a name that says so? */
function isStyle(n: ts.Node): boolean {
  for (let up: ts.Node | undefined = n.parent; up; up = up.parent) {
    if (ts.isJsxAttribute(up)) return /style$/i.test(keyOf(up.name));
    if (ts.isCallExpression(up)) return dotted(up.expression) === 'StyleSheet.create' || /style$/i.test(dotted(up.expression));
    if (ts.isVariableDeclaration(up)) return ts.isIdentifier(up.name) && /styles?$/i.test(up.name.text);
    if (ts.isStatement(up)) return false;
  }
  return false;
}

function rawLook(file: SourceView): Problem[] {
  const out: Problem[] = [];
  const screen = file.path.startsWith('frontend/screens/');
  const theme = screen ? 'useLook()' : 'useTheme()';
  const way = (key: string) => (/radius/i.test(key) ? `radius.full of useTheme() for something round, radius.s, radius.m or radius.l for a corner` : `space(steps), letters(role) or corner of ${theme}`);
  walk(file.sf, (n) => {
    if (isStringy(n) && COLOUR.test(n.text)) out.push(at(file, 'HR-04', n, `"${n.text}" is not a theme value. Use a colour of ${theme}.`));
    const pair = ts.isPropertyAssignment(n) ? { key: keyOf(n.name), value: n.initializer, style: true }
      : ts.isJsxAttribute(n) && n.initializer ? { key: keyOf(n.name), value: ts.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer, style: false } : null;
    if (!pair?.value) return;
    if (COLOUR_KEY.test(pair.key)) {
      for (const t of possibleTexts(pair.value)) if (t.whole && /^[a-z]+$/i.test(t.text) && CSS_COLOURS.has(t.text.toLowerCase()) && !FREE_COLOURS.test(t.text)) out.push(at(file, 'HR-04', t.node, `"${t.text}" is not a theme value. Use a colour of ${theme}.`));
    }
    if (!pair.style || !isStyle(n)) return;
    const raw = rawNumber(pair.value);
    if (raw && (SIZE_KEY.test(pair.key) || (screen && BOX_KEY.test(pair.key)))) out.push(at(file, 'HR-04', pair.value, `${pair.key}: ${raw} is not a theme value. Use ${way(pair.key)}.`));
    if (FONT_KEY.test(pair.key) && possibleTexts(pair.value).some((t) => t.whole)) out.push(at(file, 'HR-04', pair.value, `${pair.key} is written by hand. Use letters(role) of ${theme}.`));
  });
  return out;
}
const CSS_COLOURS = new Set('black white red green blue yellow orange purple pink gray grey brown cyan magenta lime navy teal olive maroon silver gold beige coral crimson indigo violet turquoise salmon khaki lavender tomato'.split(' '));

// ---------------------------------------------------------------- class names

const VARIANT = /^(dark|light|active|pressed|disabled|focus|focus-visible|hover|first|last|odd|even|ios|android|web|native|sm|md|lg|xl|rtl|ltr|selected|checked|data-\[[^\]]+\]|group-\w+)$/;
const WORDS = new Set(('flex flex-1 flex-row flex-col flex-row-reverse flex-col-reverse flex-wrap flex-nowrap flex-auto flex-none flex-initial grow grow-0 shrink shrink-0 hidden absolute relative static '
  + 'items-start items-center items-end items-baseline items-stretch justify-start justify-center justify-end justify-between justify-around justify-evenly self-start self-center self-end self-stretch self-auto self-baseline content-start content-center content-end content-between '
  + 'text-start text-center text-end text-auto uppercase lowercase capitalize normal-case underline line-through no-underline italic not-italic truncate overflow-hidden overflow-visible overflow-scroll overflow-auto '
  + 'w-full h-full w-auto h-auto w-screen h-screen min-w-full min-h-full max-w-full max-h-full size-full border border-t border-b border-s border-e border-x border-y border-solid border-dashed border-dotted border-transparent bg-transparent text-transparent rounded-full rounded-none '
  + 'pointer-events-none pointer-events-auto pointer-events-box-none aspect-square aspect-video aspect-auto shadow-none tabular-nums object-cover object-contain sr-only opacity-0 inset-0 z-auto m-auto mx-auto my-auto ms-auto me-auto mt-auto mb-auto').split(' '));
const NUMBERED = /^-?(p|px|py|ps|pe|pt|pb|m|mx|my|ms|me|mt|mb|gap|gap-x|gap-y|space-x|space-y|w|h|size|min-w|min-h|max-w|max-h|top|bottom|start|end|inset|inset-x|inset-y|basis|translate-x|translate-y)-(\d+(\.5)?|px|\d+\/\d+)$/;
const PLAIN = /^-?(z|opacity|order|scale|rotate|flex|grow|shrink|line-clamp|border|border-[tbsexy]|duration|delay)-\d+$/;

function badClass(name: string, theme: Set<string>): string | null {
  const parts = name.split(/:(?![^[]*\])/);
  const base = parts.pop()!.replace(/^!/, '').replace(/!$/, '');
  if (parts.some((v) => !VARIANT.test(v))) return `"${name}" starts with something that is not a known state.`;
  if (base.includes('[')) return `"${name}" is a made-up size or colour. Use a class of the theme.`;
  if (WORDS.has(base) || NUMBERED.test(base) || PLAIN.test(base)) return null;
  const [main] = base.split('/') as [string];
  const token = /^(bg|text|border|border-[tbsexy]|fill|stroke|tint|accent|caret|outline|from|to|via|shadow|ring|decoration|placeholder)-(.+)$/.exec(main);
  if (token && theme.has(`color-${token[2]}`)) return null;
  const sized = /^(text|font|rounded(?:-[tbse]{1,2})?|shadow|tracking|leading|animate|p[xysetb]?|m[xysetb]?|gap(?:-[xy])?|w|h|size)-(.+)$/.exec(main);
  if (sized) {
    const groups: Record<string, string[]> = { text: ['text'], font: ['font', 'font-weight'], shadow: ['shadow'], tracking: ['tracking'], leading: ['leading'], animate: ['animate'] };
    const kinds = sized[1]!.startsWith('rounded') ? ['radius'] : groups[sized[1]!] ?? ['spacing'];
    if (kinds.some((k) => theme.has(`${k}-${sized[2]}`))) return null;
  }
  if (main === 'rounded' && theme.has('radius')) return null;
  return `"${name}" is not a class of this app's theme, so it would do nothing.`;
}

function classNames(file: SourceView, theme: Set<string>): Problem[] {
  if (theme.size === 0) return []; // no theme list yet: the types and the browser judge it
  const out: Problem[] = [];
  const read = (n: ts.Node) => {
    for (const t of possibleTexts(n)) {
      const names = t.text.split(/\s+/).filter(Boolean);
      // the pieces next to a ${…} may be half a name
      const whole = t.whole ? names : names.filter((_, i) => i > 0 && i < names.length - 1);
      for (const name of new Set(whole)) {
        const why = badClass(name, theme);
        if (why) out.push(at(file, 'HR-05', t.node, `${why} Known colours: ${[...theme].filter((k) => k.startsWith('color-')).map((k) => k.slice(6)).sort().slice(0, 8).join(', ')}.`));
      }
    }
  };
  walk(file.sf, (n) => {
    if (ts.isJsxAttribute(n) && /className$/i.test(keyOf(n.name)) && n.initializer) {
      const value = ts.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer;
      if (value && ts.isCallExpression(value)) value.arguments.forEach(read);
      else if (value) read(value);
    }
  });
  return out;
}

// ---------------------------------------------------------------- one look: parts of base in a screen

/** Parts of base a screen may give a look: they lay things out, are words, or draw. Every other part of base brings the app's look with it. */
const MAY_STYLE = new Set(('Screen Column Row Spacer Rule Divider Scroll Txt Section List Appear Swap Confirm Bone Loading Picture Icon Lottie GradientSurface GlassSurface MeshSurface '
  + 'Drawing Path Circle Rect Line G Ellipse Polygon Polyline Defs LinearGradient RadialGradient Stop').split(' '));
const LOOK_PROP = /^(style|className|contentStyle|boxStyle|textStyle|optionStyle|optionClassName|itemClassName|fill|letters|font|veil|option|mark|draw)$/;

/** A screen that restyles a button, or builds its own out of Press, gives the app a second look: that is what the kit is for. */
function ownLooks(file: SourceView, ctx: RuleContext): Problem[] {
  const own = new Set(Object.keys(ctx.model.components));
  const kitParts = [...own].sort().slice(0, 14).join(', ') || 'ask for one with request';
  const out: Problem[] = [];
  /** local name -> the part of base it is; '*' for the whole module under one name */
  const base = new Map<string, string>();
  for (const statement of file.sf.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) || !statement.importClause?.namedBindings) continue;
    const target = appTarget(file.path, statement.moduleSpecifier.text);
    const fromKit = /^shared\/generated\/kit(\/|\.ts|$)/.test(target);
    if (!fromKit && !/^frontend\/base(\/|$)/.test(target)) continue;
    const bindings = statement.importClause.namedBindings;
    if (ts.isNamespaceImport(bindings)) { base.set(bindings.name.text, '*'); continue; }
    for (const one of bindings.elements) {
      const name = (one.propertyName ?? one.name).text;
      if (one.isTypeOnly || (fromKit && own.has(name))) continue;
      base.set(one.name.text, name);
      if (name === 'Press') out.push(at(file, 'HR-32', one, `Press is the bare touch: a screen builds no button or row of its own. Use a part of the kit (${kitParts}).`));
    }
  }
  walk(file.sf, (n) => {
    if (!ts.isJsxOpeningElement(n) && !ts.isJsxSelfClosingElement(n)) return;
    const tag = n.tagName;
    const part = ts.isIdentifier(tag) ? base.get(tag.text)
      : ts.isPropertyAccessExpression(tag) && ts.isIdentifier(tag.expression) && base.get(tag.expression.text) === '*' && !own.has(tag.name.text) ? tag.name.text : undefined;
    if (!part || part === '*' || MAY_STYLE.has(part)) return;
    for (const a of n.attributes.properties) {
      if (ts.isJsxAttribute(a) && LOOK_PROP.test(keyOf(a.name))) out.push(at(file, 'HR-32', a, `${part} brings the app's look with it: a screen may not give it ${keyOf(a.name)}. Use a part of the kit (${kitParts}), or leave ${keyOf(a.name)} out.`));
    }
  });
  return out;
}

/** The groups of a page closer than one step run into each other: a form whose cards, stepper and fields stood 4 points apart. */
function crowded(file: SourceView): Problem[] {
  const out: Problem[] = [];
  walk(file.sf, (n) => {
    if (!(ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) || !ts.isIdentifier(n.tagName) || n.tagName.text !== 'Screen') return;
    for (const a of n.attributes.properties) {
      if (!ts.isJsxAttribute(a) || keyOf(a.name) !== 'gap' || !a.initializer || !ts.isJsxExpression(a.initializer) || !a.initializer.expression) continue;
      const gap = a.initializer.expression;
      if (ts.isNumericLiteral(gap) && Number(gap.text) < 1) out.push(at(file, 'HR-36', a, `gap={${gap.text}} sets the groups of the page on top of each other. Give Screen gap={2}, or gap={1} above a list, and put what belongs together into a Column with gap={0.5}.`));
    }
  });
  return out;
}

const OWN_BAR = /^(App|Screen|Top|Page|Custom|My)?(Header|HeaderBar|AppBar|NavBar|NavigationBar|TopBar|TabBar|BottomBar|BottomTabs|Navigator)$/;

export const lookRules: HouseRule[] = [
  { id: 'HR-36', covers: ['screen'], what: 'groups of a page that stand on top of each other', find: crowded },
  { id: 'HR-04', covers: DRAWN, what: 'a raw colour, size, font, radius or shadow', find: rawLook },
  { id: 'HR-05', covers: DRAWN, what: 'a class name the theme has not', find: (f, c) => classNames(f, c.classes) },
  {
    id: 'HR-06', covers: DRAWN, what: 'an own header, tab bar or navigator',
    find: (f) => {
      const out = importsOf(f).filter((i) => /^@react-navigation\//.test(i.module) || (/^expo-router/.test(i.module) && i.names.some((n) => /^(Stack|Tabs|Drawer|Slot|NativeTabs|\*)$/.test(n)))).map((i) => at(f, 'HR-06', i.node, `"${i.module}" builds navigation. The header and the bar are made by the app; remove it.`));
      if (!f.path.startsWith('frontend/screens/')) return out;
      const drawn = new Set<string>();
      walk(f.sf, (n) => { if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName)) drawn.add(n.tagName.text); });
      walk(f.sf, (n) => {
        const name = ts.isFunctionDeclaration(n) ? n.name : ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isArrowFunction(n.initializer) ? n.name : undefined;
        if (name && ts.isIdentifier(name) && OWN_BAR.test(name.text) && drawn.has(name.text)) out.push(at(f, 'HR-06', name, `${name.text} is a header or bar of its own. The screen frame of "@kit" already draws it; remove yours.`));
      });
      return out;
    },
  },
  {
    id: 'HR-19', covers: ['screen'], what: 'other code on phone and web',
    find: (f) => {
      const out: Problem[] = [];
      if (/\.(web|ios|android|native)\.[jt]sx?$/.test(f.path)) out.push({ check: 'HR-19', file: f.path, line: 1, symbol: null, message: 'A file for one platform only: the preview would show other code than the phone. Use one file.' });
      for (const i of importsOf(f)) if (i.module === 'react-native' && i.names.includes('Platform')) out.push(at(f, 'HR-19', i.node, 'Platform splits the screen by phone. Write one screen for all; the kit handles differences.'));
      return out;
    },
  },
  { id: 'HR-32', covers: ['screen'], what: 'a part with a second look', find: ownLooks },
  {
    // one worker took the coloured top off its main place, and every screen after it copied that
    id: 'HR-34', covers: ['screen'], what: 'a main place without the top of the look',
    find: (f, c) => {
      const main = Object.values(c.model.roles).some((r) => r.main_places.includes(c.screen?.id ?? ''));
      if (!main || c.model.look.top?.style !== 'band') return [];
      const out: Problem[] = [];
      walk(f.sf, (n) => {
        if (!ts.isJsxAttribute(n) || !n.initializer || !ts.isJsxExpression(n.initializer) || !n.initializer.expression) return;
        const given = n.initializer.expression;
        const of = n.parent.parent;
        if (!(ts.isJsxOpeningElement(of) || ts.isJsxSelfClosingElement(of)) || !ts.isIdentifier(of.tagName) || of.tagName.text !== 'Screen') return;
        if (keyOf(n.name) === 'band' && given.kind === ts.SyntaxKind.FalseKeyword) out.push(at(f, 'HR-34', n, 'Every main place has the coloured top of the look, so the places belong together. Remove band={false}: the top, its drawing and its pattern stand there by themselves.'));
        if (keyOf(n.name) === 'header' && ts.isObjectLiteralExpression(given) && !given.properties.some((x) => ts.isSpreadAssignment(x) || (x.name && keyOf(x.name) === 'large'))) out.push(at(f, 'HR-34', n, 'This is a main place, and its title stands in the coloured top of the look like that of the others: add large: true to header.'));
      });
      return out;
    },
  },
  {
    id: 'HR-35', covers: ['kit'], what: 'a part that does not carry its test ID',
    find: (f) => {
      if (!f.path.startsWith('frontend/kit/')) return [];
      const out: Problem[] = [];
      walk(f.sf, (n) => {
        if (!ts.isFunctionDeclaration(n) || !n.name || !n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return;
        const given = n.parameters[0]?.name;
        if (!given || !ts.isObjectBindingPattern(given)) return;
        const own = given.elements.find((e) => ts.isIdentifier(e.name) && e.name.text === 'testID');
        if (!own) return;
        let carried = false; // on an element as it is, or handed on (to a function, in an object, with a name of its own)
        walk(n, (x) => {
          if (ts.isIdentifier(x) && x.text === 'testID' && x.parent !== own && !ts.isTemplateSpan(x.parent) && !(ts.isJsxAttribute(x.parent) && x.parent.name === x) && !ts.isPropertySignature(x.parent)) carried = true;
        });
        if (!carried) out.push(at(f, 'HR-35', own, `${n.name.text} takes a testID and puts it on nothing, so no test finds the part. Give the outermost element testID={testID}; its inner parts keep names like \`\${testID}.text\`.`));
      });
      return out;
    },
  },
  {
    id: 'HR-23', covers: DRAWN, what: 'motion outside the app\'s motion styles',
    find: (f) => {
      const screen = f.path.startsWith('frontend/screens/');
      const out: Problem[] = [];
      for (const i of importsOf(f)) {
        if (screen && !i.typeOnly && (/^(react-native-reanimated|moti)/.test(i.module) || (i.module === 'react-native' && i.names.some((n) => /^(Animated|LayoutAnimation|Easing)$/.test(n))))) out.push(at(f, 'HR-23', i.node, 'A screen has no motion of its own. The parts of "@kit" move in the app\'s motion styles.'));
      }
      if (!screen) walk(f.sf, (n) => {
        const timed = ts.isPropertyAssignment(n) && /^(duration|stiffness|damping|mass)$/.test(keyOf(n.name)) ? n.initializer : ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && /^(duration|delay)$/.test(n.expression.name.text) ? n.arguments[0] : undefined;
        if (timed && ts.isNumericLiteral(timed) && importsOf(f).some((i) => /reanimated|moti/.test(i.module) || i.names.includes('Animated'))) out.push(at(f, 'HR-23', timed, `${timed.text} is a speed of its own. Use a style of useLook().motion.`));
      });
      return out;
    },
  },
  {
    id: 'HR-25', covers: APP, what: 'a picture from the web, or not through the kit',
    find: (f) => {
      const out: Problem[] = [];
      walk(f.sf, (n) => {
        if (!isStringy(n) || !/^https?:\/\//i.test(n.text)) return;
        const p = n.parent;
        const key = ts.isPropertyAssignment(p) || ts.isJsxAttribute(p) ? keyOf(p.name) : '';
        if (/\.(png|jpe?g|webp|gif|svg|avif)(\?|$)/i.test(n.text) || /^(uri|src|source|image|picture|photo|avatar|cover)$/i.test(key)) out.push(at(f, 'HR-25', n, 'A picture address on the web may not be used. Use asset(id), or get one with find_image.'));
      });
      if (f.path.startsWith('frontend/screens/')) for (const i of importsOf(f)) if (i.module === 'expo-image' || (i.module === 'react-native' && i.names.some((n) => /^Image(Background)?$/.test(n)))) out.push(at(f, 'HR-25', i.node, 'Show pictures with the picture part of "@kit".'));
      return out;
    },
  },
];
export { appTarget };
