/** Makes elements. Every text goes in as text, never as HTML: names from the book and the app are data. */

/**
 * @param {string} tag
 * @param {Record<string, any>} [props] `on…` functions are listeners, the rest are attributes
 * @param {...(Node | string | number | null | undefined | false)} children
 * @returns {HTMLElement}
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (name === 'value') /** @type {any} */ (node).value = value;
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false).map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  return node;
}

/** @param {string} id @returns {HTMLElement} */
export const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Draws only when what it shows has changed, so nothing moves and no focus is lost without a reason.
 * @param {HTMLElement} box @param {unknown} key @param {() => Node[]} make */
export function draw(box, key, make) {
  const print = JSON.stringify(key);
  if (box.dataset.print === print) return;
  box.dataset.print = print;
  const focus = box.contains(document.activeElement) ? document.activeElement?.getAttribute('data-key') : null;
  box.replaceChildren(...make());
  if (focus) /** @type {HTMLElement | null} */ (box.querySelector(`[data-key="${CSS.escape(focus)}"]`))?.focus();
}

/** @param {string} say */
export function toast(say) {
  const box = byId('toast');
  box.textContent = say;
  box.classList.add('shown');
  clearTimeout(/** @type {any} */ (toast).timer);
  /** @type {any} */ (toast).timer = setTimeout(() => box.classList.remove('shown'), Math.max(6000, say.length * 80)); // a long reason takes longer to read
}
