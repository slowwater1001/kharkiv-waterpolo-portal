// Minimal runtime for the portal pages: {{holes}}, <sc-for>, <sc-if>, events, setState with DOM morphing.
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(u) {
      const next = Object.assign({}, this.state, typeof u === 'function' ? u(this.state) : u);
      let same = false;
      try { same = JSON.stringify(next) === JSON.stringify(this.state); } catch (e) {}
      this.state = next;
      if (!same && this.__render) this.__render();
    }
  }
  window.DCLogic = DCLogic;
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;
  function look(path, scope) {
    const parts = path.split('.');
    let v = scope[parts[0]];
    for (let i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function str(v) { return v == null || v === false ? '' : String(v); }
  const EV = { onclick: 'click', onchange: 'input', onmouseenter: 'mouseenter', onmouseleave: 'mouseleave', onfocus: 'focus', onblur: 'blur' };
  function build(node, scope, out) {
    if (node.nodeType === 3) { out.push(document.createTextNode(node.data.replace(HOLE, (_, p) => str(look(p, scope))))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    const sc = tag === 'template' && node.getAttribute('data-sc');
    const kids = (n) => (n.content || n).childNodes;
    if (sc === 'for') {
      const m = WHOLE.exec(node.getAttribute('list') || ''); const as = node.getAttribute('as');
      const list = (m && look(m[1], scope)) || [];
      list.forEach((item, i) => { const s = Object.create(scope); s[as] = item; s[as + 'Index'] = i; kids(node).forEach((c) => build(c, s, out)); });
      return;
    }
    if (sc === 'if') {
      const m = WHOLE.exec(node.getAttribute('value') || '');
      if (m && look(m[1], scope)) kids(node).forEach((c) => build(c, scope, out));
      return;
    }
    const el = node.namespaceURI === 'http://www.w3.org/2000/svg' ? document.createElementNS(node.namespaceURI, tag) : document.createElement(tag);
    el.__h = {};
    for (const a of node.attributes) {
      if (a.name.startsWith('hint-placeholder')) continue;
      const ev = EV[a.name.toLowerCase()];
      if (ev) { const m = WHOLE.exec(a.value); const fn = m && look(m[1], scope); if (typeof fn === 'function') el.__h[ev] = fn; continue; }
      let v = a.value;
      if (v.indexOf('{{') >= 0) v = v.replace(HOLE, (_, p) => str(look(p, scope)));
      let href = v;
     
      el.setAttribute(a.name, href);
    }
    kids(node).forEach((c) => build(c, scope, { push: (n) => el.appendChild(n) }));
    wire(el);
    out.push(el);
  }
  function wire(el) {
    el.__w = el.__w || {};
    for (const t in el.__h) if (!el.__w[t]) { el.__w[t] = true; el.addEventListener(t, (e) => { const f = el.__h[t]; if (f) f(e); }); }
  }
  function morph(cur, nxt) {
    if (cur.nodeType !== nxt.nodeType || cur.nodeName !== nxt.nodeName) { cur.replaceWith(nxt); return; }
    if (cur.nodeType === 3) { if (cur.data !== nxt.data) cur.data = nxt.data; return; }
    for (const a of [...cur.attributes]) if (!nxt.hasAttribute(a.name)) cur.removeAttribute(a.name);
    for (const a of nxt.attributes) if (cur.getAttribute(a.name) !== a.value) cur.setAttribute(a.name, a.value);
    if (cur.localName === 'input' && cur.value !== (nxt.getAttribute('value') || '')) cur.value = nxt.getAttribute('value') || '';
    cur.__h = nxt.__h; wire(cur);
    morphKids(cur, nxt);
  }
  function morphKids(cur, nxt) {
    const a = [...cur.childNodes], b = [...nxt.childNodes];
    for (let i = 0; i < b.length; i++) { if (i < a.length) morph(a[i], b[i]); else cur.appendChild(b[i]); }
    for (let i = b.length; i < a.length; i++) a[i].remove();
  }
  // Адрес: #home, #tables … или #match-<id>, #player-<id>, #club-<id>. Третье поле — параметр страницы.
  const ROUTES = { home: ['home'], match: ['match'], player: ['player'], clubs: ['clubs'], players: ['players'], sitemap: ['sitemap'], stats: ['players', null, 'stats'], search: ['home', null, 'search'], results: ['home', 'results'], tables: ['home', 'tables'], news: ['home', 'news'] };
  let current = null, currentPage = null;
  function mount(page, param) {
    if (current && current.componentWillUnmount) current.componentWillUnmount();
    const tpl = document.getElementById('tpl-' + page);
    const own = window.PAGES && window.PAGES[page];
    const Component = own || new Function('DCLogic', document.getElementById('js-' + page).textContent + '\nreturn Component;')(DCLogic);
    const comp = new Component({ param });
    document.title = (comp.title ? comp.title + ' — ' : '') + 'Водне поло Харківщини';
    const root = document.getElementById('dc-root');
    root.textContent = '';
    comp.__render = () => {
      if (current !== comp) return;
      const vals = comp.renderVals ? comp.renderVals() : {};
      const frag = document.createElement('div');
      tpl.content.childNodes.forEach((c) => build(c, vals, { push: (n) => frag.appendChild(n) }));
      if (!root.firstChild) { while (frag.firstChild) root.appendChild(frag.firstChild); } else morphKids(root, frag);
    };
    current = comp; currentPage = page + '|' + (param || '');
    comp.__render();
    if (comp.componentDidMount) comp.componentDidMount();
  }
  function route() {
    const key = (location.hash || '').replace('#', '');
    const id = /^(match|player|club)-(.+)$/.exec(key);
    const r = id ? [id[1], null, id[2]] : ROUTES[key] || ROUTES.home;
    if (r[0] + '|' + (r[2] || '') !== currentPage) mount(r[0], r[2]);
    const target = r[1] && document.getElementById(r[1]);
    if (target) { const y = target.getBoundingClientRect().top + window.scrollY - (document.querySelector('header').offsetHeight + 16); window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    else window.scrollTo(0, 0);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const h = a.getAttribute('href');
    if (h === '#') { e.preventDefault(); return; }
    if (h.charAt(0) === '#' && h === location.hash) { e.preventDefault(); route(); }
  });
  window.addEventListener('DOMContentLoaded', () => {
    fetch('data.json?v=2').then((x) => { if (!x.ok) throw new Error('data.json: ' + x.status); return x.json(); }).then((raw) => {
      window.WP = window.createPortal(raw); window.addEventListener('hashchange', route); route();
    }).catch((e) => { console.error(e); document.getElementById('dc-root').textContent = 'Не вдалося завантажити дані. Оновіть сторінку.'; });
  });
})();
