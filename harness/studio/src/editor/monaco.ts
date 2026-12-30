/**
 * Monaco for looking, not writing: only the grammars the app uses, one worker, and the website's code
 * colours. Imported only by CodeView and DiffView, which load lazily.
 */
import * as monaco from 'monaco-editor/editor';
import 'monaco-editor/features/register.all';
import 'monaco-editor/languages/definitions/typescript/register';
import 'monaco-editor/languages/definitions/javascript/register';
import 'monaco-editor/languages/definitions/css/register';
import 'monaco-editor/languages/definitions/markdown/register';
import 'monaco-editor/languages/definitions/yaml/register';
import 'monaco-editor/languages/definitions/shell/register';
import 'monaco-editor/languages/definitions/html/register';
import 'monaco-editor/languages/definitions/sql/register';
import { jsonDefaults } from 'monaco-editor/languages/features/json/register';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
// colours only: no checking, so no JSON worker
jsonDefaults.setModeConfiguration({ tokens: true });

// git's patch text, for the comparison of two versions
monaco.languages.register({ id: 'patch' });
monaco.languages.setMonarchTokensProvider('patch', {
  tokenizer: {
    root: [
      [/^(diff --git |index |--- |\+\+\+ |new file |deleted file |rename |similarity |old mode |new mode |Binary ).*$/, 'meta.patch'],
      [/^@@.*$/, 'hunk.patch'],
      [/^\+.*$/, 'added.patch'],
      [/^-.*$/, 'removed.patch'],
      [/^.+$/, 'same.patch'],
    ],
  },
});

// the website's code view (app.css --code-*): ink navy by day and at night
export const INK = { bg: '#0c1b2a', raised: '#122536', ink: '#dce8f2', soft: '#a9bfd1', faint: '#7f98ad', keyword: '#8ecbff', string: '#a6dfae', number: '#f3cf7a', name: '#e6d6ff', type: '#7fd8d0', tag: '#ffb199', attribute: '#cfe3a1' };
const rule = (token: string, colour: string, fontStyle?: string) => ({ token, foreground: colour.slice(1), ...(fontStyle ? { fontStyle } : {}) });

monaco.editor.defineTheme('mobigen', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    rule('', INK.ink),
    rule('comment', INK.faint, 'italic'),
    rule('keyword', INK.keyword),
    rule('string', INK.string),
    rule('string.key', INK.name),
    rule('string.value', INK.string),
    rule('regexp', INK.string),
    rule('number', INK.number),
    rule('type', INK.type),
    rule('tag', INK.tag),
    rule('metatag', INK.tag),
    rule('attribute.name', INK.attribute),
    rule('attribute.value', INK.string),
    rule('identifier', INK.ink),
    rule('delimiter', INK.soft),
    rule('invalid', INK.ink),
    rule('meta.patch', INK.faint),
    rule('hunk.patch', INK.keyword),
    rule('added.patch', INK.string),
    rule('removed.patch', INK.tag),
    rule('same.patch', INK.soft),
  ],
  colors: {
    'editor.background': INK.bg,
    'editor.foreground': INK.ink,
    'editorLineNumber.foreground': '#6b859b',
    'editorLineNumber.activeForeground': INK.ink,
    'editor.lineHighlightBackground': INK.raised,
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': '#8ecbff44',
    'editor.inactiveSelectionBackground': '#8ecbff22',
    'editorCursor.foreground': INK.soft,
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`editorBracketHighlight.foreground${n}`, INK.soft])),
    'editorIndentGuide.background1': '#d6e8fa18',
    'editorIndentGuide.activeBackground1': '#d6e8fa40',
    'editorWidget.background': INK.raised,
    'editorWidget.border': '#d6e8fa26',
    'editorStickyScroll.background': INK.bg,
    'editorStickyScrollHover.background': INK.raised,
    'minimap.background': INK.bg,
    'scrollbar.shadow': '#00000000',
    'scrollbarSlider.background': '#d6e8fa1f',
    'scrollbarSlider.hoverBackground': '#d6e8fa33',
    'scrollbarSlider.activeBackground': '#d6e8fa4d',
    'editorOverviewRuler.border': '#00000000',
  },
});

const mono = (): string => getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'ui-monospace, Menlo, Consolas, monospace';

/** an editor that shows and never changes */
export function createViewer(host: HTMLElement, o: monaco.editor.IStandaloneEditorConstructionOptions = {}): monaco.editor.IStandaloneCodeEditor {
  return monaco.editor.create(host, {
    model: null,
    theme: 'mobigen',
    readOnly: true,
    domReadOnly: true,
    readOnlyMessage: { value: 'Studio only shows the code. Ask for a change in the chat.' },
    automaticLayout: true,
    fontFamily: mono(),
    fontSize: 13,
    lineHeight: 20,
    minimap: { enabled: true },
    // brackets keep the code view's own colours
    bracketPairColorization: { enabled: false },
    renderWhitespace: 'none',
    scrollBeyondLastLine: false,
    // no menu of editing commands; the browser's own menu still copies
    contextmenu: false,
    // Tab leaves the editor, so that the keyboard is never caught in it
    tabFocusMode: true,
    lineNumbersMinChars: 4,
    padding: { top: 8, bottom: 8 },
    smoothScrolling: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    cursorBlinking: 'solid',
    unicodeHighlight: { ambiguousCharacters: false },
    fixedOverflowWidgets: true,
    ...o,
  });
}

export { monaco };
