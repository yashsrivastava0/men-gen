import { tags as t, tagHighlighter } from "@lezer/highlight";

/**
 * What gets which colour, for the code and for the overview beside it. The colours themselves are the
 * --code-* tokens (app.css, styles/code.css).
 */
export const INK = tagHighlighter([
  { tag: [t.keyword, t.self, t.modifier], class: "ink-keyword" },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue, t.monospace], class: "ink-string" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], class: "ink-number" },
  {
    tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.function(t.propertyName)],
    class: "ink-name",
  },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName)], class: "ink-type" },
  { tag: [t.tagName, t.heading], class: "ink-tag" },
  { tag: [t.attributeName, t.definition(t.propertyName), t.link, t.url], class: "ink-attribute" },
  { tag: [t.comment, t.meta, t.processingInstruction], class: "ink-comment" },
  { tag: [t.punctuation, t.operator, t.bracket, t.angleBracket, t.separator, t.quote], class: "ink-quiet" },
  { tag: t.strong, class: "ink-strong" },
  { tag: t.emphasis, class: "ink-emphasis" },
]);

/** Colour tokens of the overview, by class. */
export const INK_TOKEN: Record<string, string> = {
  "ink-keyword": "--code-keyword",
  "ink-string": "--code-string",
  "ink-number": "--code-number",
  "ink-name": "--code-name",
  "ink-type": "--code-type",
  "ink-tag": "--code-tag",
  "ink-attribute": "--code-attribute",
  "ink-comment": "--code-faint",
  "ink-quiet": "--code-soft",
};
