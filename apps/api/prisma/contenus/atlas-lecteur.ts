/** Présentation du manuel Atlas adaptée aux commandes du lecteur « La magie des mots ». */
export const styleAtlasLecteur = `
#atlas-livre {
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  color: #374151;
}
#atlas-livre #atl-stage {
  --barre: 94px;
  height: 100vh !important;
  height: 100dvh !important;
  background: #fff !important;
}
#atlas-livre #atl-scaler { top: calc((100% - var(--barre)) / 2) !important; }
#atlas-livre #atl-book::before { background: rgba(38, 21, 65, .28); }
#atlas-livre #atl-single .sp {
  box-shadow: 0 10px 28px rgba(38, 21, 65, .22);
}
#atlas-livre #atl-eL, #atlas-livre #atl-eR {
  inset: auto;
  top: calc((100% - var(--barre)) / 2);
  width: 46px;
  height: 46px;
  display: grid !important;
  place-items: center;
  padding: 0 0 3px;
  transform: translateY(-50%);
  border: 1px solid #e9e5f5;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 4px 14px rgba(0, 0, 0, .12);
  color: #454053;
  font: 500 32px/1 system-ui, sans-serif;
  opacity: 1;
}
#atlas-livre #atl-eL { left: 8px; }
#atlas-livre #atl-eR { right: 8px; }
#atlas-livre #atl-eL:hover, #atlas-livre #atl-eR:hover {
  background: #faf5ff;
  color: #6d28d9;
}
#atlas-livre #atl-eL[disabled], #atlas-livre #atl-eR[disabled] { opacity: .35; }
#atlas-livre .atlas-footer {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 55;
  display: grid;
  justify-items: center;
  gap: 7px;
  padding: 7px 8px 13px;
  background: #fff;
}
#atlas-livre #atl-section {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #6d28d9;
  font: 650 13px/1.25 system-ui, sans-serif;
  text-align: center;
}
#atlas-livre .atlas-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  max-width: 100%;
  padding: 6px 8px;
  border: 1px solid #e9e5f5;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 8px 28px rgba(17, 24, 39, .12);
}
#atlas-livre .atlas-tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 36px;
  min-height: 36px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: #f3f4f6;
  color: #292435;
  font: 650 13px/1 system-ui, sans-serif;
  white-space: nowrap;
  cursor: pointer;
}
#atlas-livre .atlas-tool:hover { background: #f3e8ff; color: #6d28d9; }
#atlas-livre .atlas-tool:focus-visible, #atlas-livre .atlas-page:focus-visible,
#atlas-livre .atlas-entry:focus-visible, #atlas-livre .atlas-search:focus-visible {
  outline: 2px solid #8b5cf6;
  outline-offset: 2px;
}
#atlas-livre .atlas-tool[disabled] { opacity: .35; }
#atlas-livre .atlas-primary { background: linear-gradient(135deg, #8b3cec, #6d28d9); color: #fff; }
#atlas-livre .atlas-primary:hover { background: #6d28d9; color: #fff; }
#atlas-livre .atlas-jump { display: flex; align-items: center; gap: 5px; }
#atlas-livre .atlas-page {
  width: 46px;
  height: 36px;
  border: 1px solid #ddd6fe;
  border-radius: 99px;
  background: #faf9ff;
  color: #372460;
  text-align: center;
  font: 650 13px system-ui, sans-serif;
  appearance: textfield;
}
#atlas-livre .atlas-page::-webkit-inner-spin-button { appearance: none; }
#atlas-livre #atl-lbl {
  min-width: 0;
  width: auto;
  color: #374151;
  font: 650 13px/1 system-ui, sans-serif;
  white-space: nowrap;
}
#atlas-livre .atlas-stars { color: #744610; background: #fff5d8; }
#atlas-livre .atlas-dialog {
  width: min(680px, calc(100% - 24px));
  max-height: calc(100% - 26px);
  margin: auto;
  padding: clamp(14px, 3vw, 26px);
  border: 1px solid #ddd6fe;
  border-radius: 20px;
  background: linear-gradient(152deg, #f5f3ff, #fdf4ff 65%, #ecfeff);
  color: #302044;
  font: 500 15px/1.4 system-ui, sans-serif;
}
#atlas-livre .atlas-dialog::backdrop { background: #21133680; }
#atlas-livre .atlas-dialog-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
#atlas-livre .atlas-dialog h2 { color: #4c1d95; font-size: 24px; }
#atlas-livre .atlas-dialog h2::after {
  content: "";
  display: block;
  width: 54px;
  height: 4px;
  margin-top: 5px;
  border-radius: 999px;
  background: linear-gradient(90deg, #7c3aed, #14b8a6);
}
#atlas-livre .atlas-search {
  width: 100%;
  min-height: 42px;
  margin: 14px 0 10px;
  padding: 0 14px;
  border: 1px solid #c4b5fd;
  border-radius: 999px;
  background: #fff;
  color: #302044;
  font: inherit;
}
#atlas-livre .atlas-toc-label {
  margin: 2px 0 9px;
  padding: 8px 12px;
  border-radius: 12px;
  background: linear-gradient(90deg, #752bd7, #7034c8);
  color: white;
  font-weight: 700;
}
#atlas-livre .atlas-entries { display: grid; gap: 6px; }
#atlas-livre .atlas-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 10px;
  border: 1px solid #e9e5f5;
  border-radius: 12px;
  background: #fff;
  color: #302044;
  font: 650 14px/1.25 system-ui, sans-serif;
  text-align: start;
  cursor: pointer;
}
#atlas-livre .atlas-entry:hover, #atlas-livre .atlas-entry[aria-current="page"] {
  border-color: #b99cea;
  background: #faf5ff;
}
#atlas-livre .atlas-entry-number {
  flex: none;
  min-width: 34px;
  padding: 5px;
  border-radius: 999px;
  background: #ede9fe;
  color: #5b21b6;
  text-align: center;
}
#atlas-livre .atlas-no-result { color: #5e4174; }
#atlas-livre [hidden] { display: none !important; }
@media (max-width: 620px) {
  #atlas-livre #atl-stage { --barre: 124px; }
  #atlas-livre .atlas-toolbar { border-radius: 22px; gap: 5px; }
  #atlas-livre #atl-eL, #atlas-livre #atl-eR { width: 31px; height: 38px; font-size: 26px; }
  #atlas-livre #atl-eL { left: 3px; }
  #atlas-livre #atl-eR { right: 3px; }
}
@media (prefers-reduced-motion: reduce) {
  #atlas-livre .leaf, #atlas-livre .sp { transition-duration: 0s !important; }
}
`;

export const scriptAtlasLecteur = String.raw`
(function () {
  const byId = (id) => document.getElementById(id);
  const root = byId('atlas-livre');
  const label = byId('atl-lbl');
  const toolbarSource = byId('atl-prev').parentElement;
  const entries = Array.from(byId('atl-toc').querySelectorAll('button3')).map((source) => ({
    page: Number(source.querySelector('span').textContent.replace('p.', '')),
    title: source.lastChild.textContent.trim(),
    source,
  }));
  if (!entries.length) return;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }
  function tool(text, title, action, variant) {
    const button = node('button', 'atlas-tool' + (variant ? ' ' + variant : ''), text);
    button.type = 'button';
    button.setAttribute('aria-label', title);
    button.addEventListener('click', action);
    return button;
  }
  function go(page) {
    entries.find((entry) => entry.page === page)?.source.click();
  }

  const nav = node('nav', 'atlas-footer');
  nav.setAttribute('aria-label', 'Navigation dans le livre');
  const section = node('p');
  section.id = 'atl-section';
  const toolbar = node('div', 'atlas-toolbar');
  const prev = byId('atl-prev');
  const next = byId('atl-next');
  for (const button of [prev, next]) button.className = 'atlas-tool';
  prev.textContent = '‹';
  next.textContent = '›';
  label.setAttribute('aria-live', 'polite');
  const pageInput = node('input', 'atlas-page');
  pageInput.type = 'number';
  pageInput.min = entries[0].page;
  pageInput.max = entries.at(-1).page;
  pageInput.placeholder = 'N°';
  pageInput.setAttribute('aria-label', 'Numéro de page');
  function sauter() {
    if (!entries.some((entry) => entry.page === Number(pageInput.value))) {
      pageInput.setCustomValidity('Choisis une page de ' + pageInput.min + ' à ' + pageInput.max + '.');
      pageInput.reportValidity();
      return;
    }
    go(Number(pageInput.value));
  }
  pageInput.addEventListener('input', () => pageInput.setCustomValidity(''));
  pageInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') sauter(); });
  const jump = node('div', 'atlas-jump');
  jump.append(pageInput, tool('Aller', 'Aller à la page', sauter, 'atlas-primary'));

  const dialog = node('dialog', 'atlas-dialog');
  const heading = node('h2', '', 'Sommaire');
  heading.id = 'atlas-toc-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    dialog.close();
  });
  const head = node('div', 'atlas-dialog-head');
  head.append(heading, tool('Fermer', 'Fermer le sommaire', () => dialog.close()));
  const search = node('input', 'atlas-search');
  search.type = 'search';
  search.placeholder = 'Chercher une activité ou une page';
  search.setAttribute('aria-label', 'Chercher dans le sommaire');
  const group = node('p', 'atlas-toc-label', 'Unité 2 · Excel, mon assistant calcul');
  const list = node('div', 'atlas-entries');
  const empty = node('p', 'atlas-no-result', 'Aucune page ne correspond à cette recherche.');
  empty.hidden = true;
  empty.setAttribute('role', 'status');
  const rows = entries.map((entry) => {
    const button = node('button', 'atlas-entry');
    button.type = 'button';
    button.append(node('span', 'atlas-entry-number', String(entry.page)), node('span', '', entry.title));
    button.addEventListener('click', () => { dialog.close(); go(entry.page); });
    list.append(button);
    return { ...entry, button };
  });
  function normaliser(value) {
    return value.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }
  function filtrer() {
    const query = normaliser(search.value);
    for (const entry of rows) entry.button.hidden = !normaliser(entry.title + ' ' + entry.page).includes(query);
    empty.hidden = rows.some((entry) => !entry.button.hidden);
  }
  search.addEventListener('input', filtrer);
  dialog.append(head, search, group, list, empty);
  const toc = tool('☰ Sommaire', 'Ouvrir le sommaire', () => {
    search.value = '';
    filtrer();
    dialog.showModal();
    search.focus();
  });
  toc.setAttribute('aria-haspopup', 'dialog');
  const soundSource = byId('atl-sndBtn');
  const sound = tool(soundSource.textContent, 'Activer ou couper le son', () => {
    soundSource.click();
    sound.textContent = soundSource.textContent;
    sound.setAttribute('aria-pressed', String(!AtlasInteractive.isMuted()));
  });
  sound.setAttribute('aria-pressed', String(!AtlasInteractive.isMuted()));
  const starValue = byId('atl-starCount');
  const stars = node('span', 'atlas-tool atlas-stars', '★');
  stars.setAttribute('aria-label', 'Étoiles gagnées');
  stars.append(starValue);
  const fullscreen = tool('⛶', 'Plein écran', () => byId('atl-fsBtn').click());
  toolbar.append(prev, label, next, jump, toc, stars, sound, fullscreen);
  nav.append(section, toolbar);
  toolbarSource.hidden = true;
  byId('atl-stage').append(nav);
  root.append(dialog);

  function updateTitle() {
    const pages = (label.textContent.match(/\d+/g) || []).slice(
      0, label.textContent.startsWith('Pages ') ? 2 : 1,
    );
    const titles = rows.filter((entry) => pages.includes(String(entry.page))).map((entry) => entry.title);
    section.textContent = [...new Set(titles)].join(' · ');
    for (const entry of rows) {
      if (pages[0] === String(entry.page)) entry.button.setAttribute('aria-current', 'page');
      else entry.button.removeAttribute('aria-current');
    }
  }
  new MutationObserver(updateTitle).observe(label, { childList: true, subtree: true });
  updateTitle();
})();
`;
