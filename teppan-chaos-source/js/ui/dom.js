// Minimal DOM helpers.
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'testid') el.setAttribute('data-testid', v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return el;
}

export const btn = (attrs, ...children) => h('button', { type: 'button', ...attrs }, ...children);

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

/** set textContent only when changed (cheap per-frame HUD updates) */
export function setText(el, s) { if (el._t !== s) { el._t = s; el.textContent = s; } }
export function setStyle(el, k, v) { const key = '_s_' + k; if (el[key] !== v) { el[key] = v; el.style.setProperty(k, v); } }
export function toggleClass(el, c, on) { const key = '_c_' + c; if (el[key] !== on) { el[key] = on; el.classList.toggle(c, on); } }
