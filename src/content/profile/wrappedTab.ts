// The profile's way into Crater Wrapped (decisions §44): a blue pill after our tabs that opens the
// story in a new browser tab. It isn't a route, so Bandcamp's selected tab stays as it is.

import { FAN_PAGE_DOM } from '../../bandcamp';
import { EXTERNAL_ICON_PATH } from '../../ui/icons';
import tokens from '../../ui/tokens.css?inline';

const ITEM_CLASS = 'crater-wrapped-tab';
const STYLE_ID = 'crater-wrapped-tab';

function pageCss(): string {
  const item = `${FAN_PAGE_DOM.tabList} li.${ITEM_CLASS}`;
  const button = `${item} button`;
  // The label is a Bandcamp .tab-title, so it takes the other tabs' font, weight and spacing;
  // only its colour is ours. Bandcamp's hover underline and 2px border would resize the row.
  return `${tokens}
${item}, ${item}:hover, ${item}:focus-within { border-bottom: 0; }
${button} {
  display: inline-flex; align-items: center; gap: 0.35em; padding: 0.4em 0.85em;
  border: 0; border-radius: 999px; font: inherit; letter-spacing: inherit; cursor: pointer;
  background: var(--dh-color-accent); color: var(--dh-color-on-accent);
  /* Bandcamp's tab titles sit above the middle of their row; the pill lines up with them. */
  translate: 0 -0.45em;
}
${button}, ${button} .tab-title { text-decoration: none; }
${button} .tab-title { color: inherit; }
${button}:hover { background: var(--dh-color-accent-hover); }
${button}:focus-visible { outline: 2px solid var(--dh-color-focus); outline-offset: 2px; }
${button} svg { width: 0.85em; height: 0.85em; }`;
}

function externalIcon(doc: Document): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  for (const [name, value] of Object.entries({
    viewBox: '0 0 16 16',
    'aria-hidden': 'true',
    focusable: 'false',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.75',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  }))
    svg.setAttribute(name, value);
  const path = doc.createElementNS(ns, 'path');
  path.setAttribute('d', EXTERNAL_ICON_PATH);
  svg.append(path);
  return svg;
}

/** Adds the Wrapped pill to the end of Bandcamp's tab bar; `onOpen` opens the story. */
export function injectWrappedTab(doc: Document, onOpen: () => void): void {
  const list = doc.querySelector(`${FAN_PAGE_DOM.grids} ${FAN_PAGE_DOM.tabList}`);
  if (!list) return;
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = pageCss();
    doc.head.append(style);
  }
  const item = doc.createElement('li');
  item.className = ITEM_CLASS;
  const button = doc.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Open Crater Wrapped in a new tab');
  const label = doc.createElement('span');
  label.className = 'tab-title';
  label.textContent = 'wrapped';
  button.append(label, externalIcon(doc));
  item.append(button);
  item.addEventListener('click', (event) => {
    // Bandcamp's own tab switching must never see this click.
    event.stopImmediatePropagation();
    onOpen();
  });
  list.append(item);
}
