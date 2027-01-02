/** Runs inside the page (design 7.13): the words on the screen, and what code can measure without judging beauty. Self-contained: it is sent to the browser. */
export interface Measured { elements: { id: string; kind: string; text: string }[]; faults: string[]; blank: boolean }

export function measureScreen([rootId, minTarget]: readonly [string, number]): Measured {
  const seen = (e: Element) => {
    // opacity holds for all that lies inside: the small copy of a large title is there and nobody sees it
    let there = 1;
    for (let at: Element | null = e; at; at = at.parentElement) there *= Number(getComputedStyle(at).opacity);
    if (there <= 0.05) return false;
    const b = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const roots = [...document.querySelectorAll(`[data-testid="${CSS.escape(rootId)}"]`)].filter(seen);
  const root = (roots.at(-1) ?? document.body) as HTMLElement;
  const nameOf = (e: Element) => e.closest('[data-testid]')?.getAttribute('data-testid') ?? 'an element without a testID';
  const faults = new Set<string>();
  const pressable = 'button,a[href],input,textarea,select,[role=button],[role=link],[role=switch],[role=checkbox],[role=tab],[role=radio]';
  const kindOf = (e: Element) => (e.matches('input,textarea') ? 'field' : (e.getAttribute('role') ?? (e.matches('button') ? 'button' : e.matches('a[href]') ? 'link' : '')));
  const elements = [...root.querySelectorAll('[data-testid]')].filter(seen).map((e) => ({
    id: e.getAttribute('data-testid') ?? '', kind: kindOf(e),
    // only a field shows its value: a button's is empty and a list item's is a number
    text: String((e.matches('input,textarea,select') ? (e as HTMLInputElement).value : (e as HTMLElement).innerText) ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
  }));

  const texts = [...root.querySelectorAll('*')].filter((e) => seen(e) && [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim()));
  const controls = [...root.querySelectorAll(pressable)].filter(seen);
  for (const e of texts) {
    const s = getComputedStyle(e);
    if ((e.scrollWidth > e.clientWidth + 1 && s.overflowX !== 'visible' && e.clientWidth > 0) || (e.scrollHeight > e.clientHeight + 2 && s.overflowY === 'hidden' && e.clientHeight > 0)) faults.add(`text cut in ${nameOf(e)}`);
  }
  // scripts without spaces may break anywhere; a very long word has to
  const anywhere = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
  for (const e of texts) {
    for (const node of e.childNodes) {
      if (node.nodeType !== 3) continue;
      for (const word of (node.textContent ?? '').matchAll(/[\p{L}\p{M}\p{N}.,']{3,24}/gu)) {
        if (anywhere.test(word[0])) continue;
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        if (new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size > 1) faults.add(`word broken over two lines in ${nameOf(e)}: "${word[0]}" has too little room`);
      }
    }
  }
  /** the part of an element a person sees now: a list that scrolls cuts off what has moved out of it */
  const shown = (e: Element) => {
    const b = e.getBoundingClientRect();
    let [left, top, right, bottom] = [b.left, b.top, b.right, b.bottom];
    for (let at = e.parentElement; at; at = at.parentElement) {
      const s = getComputedStyle(at);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const c = at.getBoundingClientRect();
      [left, top, right, bottom] = [Math.max(left, c.left), Math.max(top, c.top), Math.min(right, c.right), Math.min(bottom, c.bottom)];
    }
    return { left, top, right, bottom };
  };
  /** what lies under a bar is no fault when scrolling brings it out */
  const scrollsFree = (e: Element, over: Element): boolean => {
    let scroller = e.parentElement;
    while (scroller && !(/auto|scroll/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight + 1)) scroller = scroller.parentElement;
    if (!scroller || scroller.contains(over)) return false;
    let bar = over; // the whole bar, not only the word on it
    for (let up = bar.parentElement; up && !up.contains(e) && up.getBoundingClientRect().height < innerHeight / 2; up = up.parentElement) bar = up;
    const [b, c] = [e.getBoundingClientRect(), bar.getBoundingClientRect()];
    return b.bottom - (scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop) <= c.top + 1 || b.top + scroller.scrollTop >= c.bottom - 1;
  };
  for (const e of controls) {
    const b = e.getBoundingClientRect();
    if (b.width < minTarget || b.height < minTarget) faults.add(`small target ${nameOf(e)} (${Math.round(b.width)} by ${Math.round(b.height)})`);
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;
    if (x < 0 || x > innerWidth) faults.add(`${nameOf(e)} is off the side of the screen`);
    else if (y > Math.max(0, shown(e).top) && y < Math.min(innerHeight, shown(e).bottom)) {
      const top = document.elementFromPoint(x, y);
      if (top && !e.contains(top) && !top.contains(e) && !scrollsFree(e, top)) faults.add(`${nameOf(e)} is covered by ${nameOf(top)}`);
    }
  }
  const leaves = [...new Set([...texts, ...controls])].slice(0, 250);
  leaves.forEach((a, i) => {
    for (const b of leaves.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const p = shown(a);
      const q = shown(b);
      const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (w > 3 && h > 3 && !scrollsFree(a, b) && !scrollsFree(b, a)) faults.add(`${nameOf(a)} overlaps ${nameOf(b)}`);
    }
  });

  const numbers = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
  const light = (c: number[]) => {
    const [r = 0, g = 0, b = 0] = c.slice(0, 3).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const e of texts) {
    let behind: number[] | null = null;
    for (let at: Element | null = e; at && !behind; at = at.parentElement) {
      const s = getComputedStyle(at);
      if (s.backgroundImage !== 'none') break; // over a picture or gradient: cannot be measured
      const c = numbers(s.backgroundColor);
      if (c.length === 3 || (c[3] ?? 0) > 0.98) behind = c;
      else if ((c[3] ?? 0) > 0) break;
      else if (!at.parentElement) behind = [255, 255, 255];
    }
    if (!behind) continue;
    const s = getComputedStyle(e);
    const [x, y] = [light(numbers(s.color)), light(behind)];
    const ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    const size = parseFloat(s.fontSize);
    const need = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < need) faults.add(`contrast ${ratio.toFixed(1)} in ${nameOf(e)}, needs ${need}`);
  }
  for (const img of root.querySelectorAll('img')) if (seen(img) && (!img.complete || img.naturalWidth === 0)) faults.add(`broken picture in ${nameOf(img)}`);
  if (document.documentElement.scrollWidth > innerWidth + 1) faults.add('the page is wider than the screen');
  return { elements, faults: [...faults].sort(), blank: !texts.length && !root.querySelector('img,svg,canvas') };
}
