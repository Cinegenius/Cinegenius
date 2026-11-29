import { resolveLocale } from '../locale.js';
import { ANALYSIS_LOCALES, projectList, personFacts, boundResult } from './model.mjs';
import { decodeOriginal, openPDF, extractPages } from './documents.mjs';

const $ = id => document.getElementById(id);
const pending = new Map(), drafts = new Map(), saving = new Map(), scrolls = new Map();
let copy = {}, locale = resolveLocale(null, navigator.languages.join(',')), account = null;
let state = { projects: [], revision: 0 }, route = { type: 'home' }, history = [], query = '', archived = false;
let locked = true, generation = 0, loadingGeneration = 0, noteTimer, busy = false, analysisRunning = false;
let currentDocument = null, pdf = null, pdfPage = 1, renderTask, blobURL, documentAbort;
let analysisEpoch = 0;
let modalBusy = false;
const paths = {
  projects: 'M3 6h7l2 2h9v12H3z M3 6V4h7l2 2',
  files: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6',
  dispos: 'M5 4h14v17H5z M9 2v4m6-4v4 M8 10h8m-8 4h8m-8 4h5',
  notes: 'M4 4h16v16H4z M8 8h8m-8 4h8m-8 4h5',
  shots: 'M3 5h18v14H3z M3 9h18 M7 5v4m5-4v4m5-4v4',
  news: 'M5 3h14v18H5z M8 7h8m-8 4h8m-8 4h8',
  smart: 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  work: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',
  messages: 'M4 4h16v13H9l-5 4z',
  profile: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21v-2a8 7 0 0 1 16 0v2',
};
const t = key => copy[key] ?? key;
function el(tag, text, className) { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node; }
function icon(key) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'symbol'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', paths[key] ?? paths.files); svg.append(path); return svg;
}
function button(text, action, className) { const node = el('button', text, className); node.type = 'button'; node.addEventListener('click', () => void action()); return node; }
function message(method, args = {}) {
  if (!window.CineGeniusWork) return Promise.reject(new Error('unsupported'));
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error('unavailable')); }, method === 'analyze' ? 570_000 : method === 'import' ? 900_000 : 40_000);
    pending.set(id, { resolve, reject, timeout, method });
    try { window.CineGeniusWork.postMessage(JSON.stringify({ id, method, args, account })); }
    catch { clearTimeout(timeout); pending.delete(id); reject(new Error('unavailable')); }
  });
}
function tell(method, args = {}) {
  window.CineGeniusWork?.postMessage(JSON.stringify({ id: crypto.randomUUID(), method, args, account }));
}
if (window.CineGeniusWork) window.CineGeniusWork.onmessage = event => {
  let response; try { response = JSON.parse(event.data); } catch { return; }
  const item = pending.get(response.id); if (!item) return;
  pending.delete(response.id); clearTimeout(item.timeout);
  if (response.error) item.reject(new Error(response.error)); else item.resolve(response.value);
};
function errorText(error) {
  if (['unauthorized', 'session_changed'].includes(error.message)) return t('sessionError');
  if (['forbidden', 'conflict', 'rate_limited'].includes(error.message)) return t('analysisAccess');
  if (error.message === 'too_large') return t('limits');
  if (['no_text', 'no_source_structure'].includes(error.message)) return t('noText');
  if (error.message === 'cancelled') return t('cancelled');
  if (error.message === 'unsupported') return t('unsupported');
  return t('error');
}
function notice(error) {
  const node = $('notice'); node.replaceChildren(button('×', () => { node.hidden = true; }, 'icon'), el('span', typeof error === 'string' ? error : errorText(error)));
  node.firstChild.setAttribute('aria-label', t('cancel')); node.hidden = false;
}
async function catalog(language) {
  const selected = resolveLocale(language, navigator.languages.join(','));
  const response = await fetch(`locales/${selected}.json`); if (!response.ok) throw new Error('unavailable');
  copy = await response.json(); locale = selected; document.documentElement.lang = locale;
  $('back').setAttribute('aria-label', t('back')); $('theme').setAttribute('aria-label', t(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'));
}
function syncState(next) { if (next && next.revision >= state.revision) state = next; }
function currentProject() { return state.projects.find(p => p.id === route.projectID); }
function rowKey() { return JSON.stringify(route); }
function destroyDocument() {
  documentAbort?.abort(); documentAbort = null; renderTask?.cancel(); renderTask = null;
  if (pdf) void pdf.destroy().catch(() => {}); pdf = null; if (blobURL) URL.revokeObjectURL(blobURL); blobURL = null; currentDocument = null;
}
function remember() { if (!locked) void message('preferences', { view: route }).then(syncState).catch(() => {}); }
async function go(next, backwards = false) {
  if (locked) return;
  if (JSON.stringify(next) === rowKey()) return;
  if (!await canLeave()) return;
  scrolls.set(rowKey(), $('content').scrollTop);
  if (analysisRunning) { tell('cancelAnalysis'); analysisRunning = false; ++analysisEpoch; }
  if (!backwards) history.push(route);
  destroyDocument(); route = next; query = ''; busy = false;
  render(); remember();
}
async function back() {
  if ($('dialog').open) { if (!modalBusy) $('dialog').close(); return; }
  if (locked) { tell('leave'); return; }
  const next = history.at(-1) ?? (route.type === 'document' ? { type: 'project', projectID: route.projectID } : { type: 'home' });
  if (route.type === 'home' && !history.length) { await leave('back'); return; }
  if (!await canLeave()) return;
  if (history.length) history.pop(); await go(next, true);
}
async function leave(destination) { if (await canLeave()) { if (analysisRunning) tell('cancelAnalysis'); tell('leave', { destination }); } }
async function canLeave() {
  try { await flushNotes(); return true; }
  catch {
    const result = await confirm(t('discardQuestion'), t('discard'));
    if (result) { drafts.clear(); return true; } return false;
  }
}
function modal(title, fill, accept = t('save'), commit = async value => value) {
  const dialog = $('dialog'); if (dialog.open) dialog.close();
  $('dialog-title').textContent = title; $('dialog-body').replaceChildren(); $('dialog-actions').replaceChildren();
  const read = fill($('dialog-body'));
  return new Promise(resolve => {
    let finished = false;
    const finish = value => { if (finished) return; finished = true; modalBusy = false; $('dialog-form').onsubmit = null; dialog.oncancel = null; dialog.removeEventListener('close', closed); dialog.close(); resolve(value); };
    const closed = () => finish(null);
    const cancel = button(t('cancel'), () => finish(null));
    const submit = el('button', accept, 'primary'); submit.type = 'submit';
    $('dialog-actions').append(cancel, submit);
    $('dialog-form').onsubmit = async event => {
      event.preventDefault(); if (modalBusy || !$('dialog-form').reportValidity()) return;
      modalBusy = true; submit.disabled = cancel.disabled = true; submit.textContent = t('saving');
      try { const value = await commit(read()); if (!finished) finish(value); }
      catch (error) {
        if (!finished) {
          let problem = $('dialog-body').querySelector('[role=alert]');
          if (!problem) { problem = el('p'); problem.setAttribute('role', 'alert'); $('dialog-body').append(problem); }
          problem.textContent = errorText(error);
        }
      } finally { if (!finished) { modalBusy = false; submit.disabled = cancel.disabled = false; submit.textContent = accept; } }
    };
    dialog.oncancel = event => { if (modalBusy) event.preventDefault(); };
    dialog.addEventListener('close', closed); dialog.showModal();
    const first = dialog.querySelector('input,select,textarea'); if (first) first.focus(); else cancel.focus();
  });
}
function confirm(text, accept) { return modal(text, () => () => true, accept); }
async function createProject() {
  const creationID = crypto.randomUUID();
  const result = await modal(t('create'), body => {
    const input = el('input'); input.required = true; input.maxLength = 120; input.id = 'project-title';
    const label = el('label', t('name')); label.htmlFor = input.id; body.append(label, input); return () => input.value.trim();
  }, t('create'), title => { if (!title) throw new Error('invalid_request'); return message('createProject', { title, creationID }); });
  if (!result || locked) return;
  syncState(result.state); await go({ type: 'project', projectID: result.projectID });
}
async function renameProject(project) {
  const updated = await modal(t('edit'), body => {
    const input = el('input'); input.value = project.title; input.required = true; input.maxLength = 120; input.setAttribute('aria-label', t('name')); body.append(input); return () => input.value.trim();
  }, t('save'), title => { if (!title) throw new Error('invalid_request'); return message('updateProject', { projectID: project.id, title }); });
  if (!updated || locked) return;
  syncState(updated); render();
}
async function saveNote(id) {
  if (saving.has(id)) { await saving.get(id); if (drafts.has(id)) return saveNote(id); return; }
  const draft = drafts.get(id); if (!draft) return;
  const own = account;
  const operation = message('updateProject', { projectID: id, notes: draft.text }).then(next => {
    if (account !== own) return;
    syncState(next); if (drafts.get(id) === draft) drafts.delete(id);
    if ($('save-status')) $('save-status').textContent = t(drafts.has(id) ? 'saving' : 'saved');
  }).finally(() => { if (saving.get(id) === operation) saving.delete(id); });
  saving.set(id, operation); return operation;
}
async function flushNotes() { clearTimeout(noteTimer); for (const id of drafts.keys()) await saveNote(id); }
function notesEditor(project, target) {
  const label = el('label', t('notes')); label.htmlFor = 'project-notes';
  const input = el('textarea'); input.id = 'project-notes'; input.maxLength = 50000;
  input.value = drafts.get(project.id)?.text ?? project.notes; input.placeholder = t('notes');
  const status = el('small', t(drafts.has(project.id) ? 'saving' : 'saved')); status.id = 'save-status'; status.setAttribute('role', 'status');
  input.addEventListener('input', () => {
    drafts.set(project.id, { text: input.value }); status.textContent = t('saving'); clearTimeout(noteTimer);
    noteTimer = setTimeout(() => void saveNote(project.id).catch(error => { status.textContent = t('error'); notice(error); }), 500);
  });
  target.append(label, input, el('div', undefined, 'row'));
  target.lastChild.append(status, button(t('save'), () => flushNotes().catch(notice)));
}
function formatDate(value) { return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value)); }
function fileRow(project, file) {
  const row = button('', () => go({ type: 'document', projectID: project.id, documentID: file.id }), 'card');
  const info = el('div'); info.append(el('strong', file.title), el('small', `${project.title} · ${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(file.size / 1024)} KB`));
  row.append(icon(file.analyzed ? 'dispos' : 'files'), info, el('span', '›')); return row;
}
function projectRow(project) {
  const row = button('', () => go({ type: 'project', projectID: project.id }), 'card');
  const info = el('div'); info.append(el('strong', project.title), el('small', `${formatDate(project.updatedAt)} · ${t('files')}: ${project.documents.length}`));
  row.append(icon('projects'), info, el('span', '›')); return row;
}
function showList(target, items, build = value => value) {
  target.replaceChildren(); let count = 0;
  const more = button(t('showMore'), append);
  function append() {
    more.remove(); target.append(...items.slice(count, count + 40).map(build)); count += 40;
    if (count < items.length) target.append(more);
  }
  if (!items.length) target.append(el('p', t(query ? 'noMatch' : 'empty'), 'empty')); else append();
}
function search(target, callback) {
  const input = el('input'); input.type = 'search'; input.placeholder = t('search'); input.setAttribute('aria-label', t('search')); input.value = query;
  input.addEventListener('input', () => { query = input.value; callback(); }); target.append(input);
}
function drawHome(main) {
  const heading = el('div', undefined, 'section-head'); heading.append(el('h1', t('work')), button('+', createProject, 'icon')); heading.lastChild.setAttribute('aria-label', t('create')); main.append(heading);
  main.append(el('p', t('localHint'), 'muted'));
  const tiles = el('div', undefined, 'tiles');
  for (const section of ['projects', 'dispos', 'files', 'notes']) {
    const tile = button('', () => go({ type: section }), 'tile'); tile.append(icon(section), el('strong', t(section))); tiles.append(tile);
  }
  main.append(tiles);
  const head = el('div', undefined, 'section-head'); head.append(el('h2', t('projects')), button(t('create'), createProject)); main.append(head);
  const list = el('div', undefined, 'list'); main.append(list); showList(list, projectList(state).slice(0, 12).map(projectRow));
}
function drawSection(main) {
  main.append(el('h1', t(route.type)));
  const list = el('div', undefined, 'list');
  const populate = () => {
    const projects = projectList(state, { archived, query });
    if (route.type === 'projects') showList(list, projects, projectRow);
    else if (route.type === 'notes') showList(list, projects.filter(p => p.notes || drafts.has(p.id)), p => {
      const card = projectRow(p); card.querySelector('div').append(el('p', drafts.get(p.id)?.text ?? p.notes, 'note-preview')); return card;
    });
    else showList(list, projects.flatMap(p => p.documents.filter(d => (route.type !== 'dispos' || d.analyzed) && (!query || `${p.title} ${d.title}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))).map(d => ({ project: p, file: d }))), item => fileRow(item.project, item.file));
  };
  search(main, populate);
  const controls = el('div', undefined, 'row wrap'); const check = el('input'); check.type = 'checkbox'; check.checked = archived;
  const label = el('label', undefined, 'check'); label.append(check, document.createTextNode(t('archived')));
  check.addEventListener('change', () => { archived = check.checked; populate(); }); controls.append(label, button(t('create'), createProject)); main.append(controls, list); populate();
}
function drawProject(main, project) {
  main.append(el('h1', project.title));
  const controls = el('div', undefined, 'toolbar'); controls.append(button(t('edit'), () => renameProject(project)), button(t(project.archived ? 'restore' : 'archive'), async () => {
    if (!await canLeave()) return;
    if (!project.archived && !await confirm(t('archive'), t('archive'))) return;
    try { syncState(await message('updateProject', { projectID: project.id, archived: !project.archived })); render(); } catch (error) { notice(error); }
  })); main.append(controls);
  if (project.archived) main.append(el('p', t('archived'), 'badge'));
  const section = el('div', undefined, 'section-head'); section.append(el('h2', t('documents')));
  if (!project.archived) section.append(button(t('import'), () => importFile(project), 'primary')); main.append(section);
  main.append(el('p', t('importHint'), 'muted'));
  const list = el('div', undefined, 'list'); list.append(...project.documents.map(d => fileRow(project, d))); main.append(list);
  const note = el('section', undefined, 'card'); notesEditor(project, note); main.append(note);
}
async function importFile(project) {
  if (busy || !await canLeave()) return; busy = true;
  const own = account;
  try {
    const value = await message('import', { projectID: project.id });
    if (own !== account) return; syncState(value.state); busy = false;
    // Picker and bootstrap can resolve in either order. Wait until the foreground has been reauthorized.
    if (!locked) await go({ type: 'document', projectID: project.id, documentID: value.documentID });
    else pendingImport = { account: own, projectID: project.id, documentID: value.documentID };
  } catch (error) { if (error.message !== 'cancelled') notice(error); } finally { busy = false; }
}
let pendingImport;
function proof(row, parent) {
  const details = el('details', undefined, 'proof'); details.append(el('summary', t('source')));
  for (const e of row.evidence ?? []) { details.append(el('small', `${t('page')} ${e.page}`), el('blockquote', e.quote)); }
  parent.append(details);
}
function showAnalysis(value, target) {
  if (!boundResult(value, currentDocument.metadata)) return;
  target.append(el('p', t('review'), 'badge'));
  const days = el('select'); days.setAttribute('aria-label', t('dispos'));
  for (const [i, day] of value.days.entries()) { const option = el('option', day.dateLiteral ?? day.dateISO ?? `${t('dispos')} ${i + 1}`); option.value = String(i); days.append(option); }
  if (value.days.length > 1) target.append(days);
  const activeDay = el('div'); target.append(activeDay);
  const showDay = () => {
    activeDay.replaceChildren(); const day = value.days[Number(days.value) || 0]; if (!day) { activeDay.append(el('p', t('emptyResult'))); return; }
    const section = el('section'); section.append(el('h2', day.dateLiteral ?? day.dateISO ?? t('dispos')));
    const label = el('label', t('person')), select = el('select'); label.append(select); section.append(label);
    const all = el('option', t('everyone')); all.value = ''; select.append(all);
    for (const person of day.people) { const option = el('option', [person.name, person.role, person.department].filter(Boolean).join(' · ')); option.value = person.id; select.append(option); }
    const rows = el('div'); section.append(rows);
    const show = () => {
      const facts = personFacts(day, select.value);
      showList(rows, facts, fact => {
        const card = el('div', undefined, 'card');
        card.append(el('strong', fact.literal ?? fact.label ?? fact.text ?? fact.name ?? ''));
        const names = fact.audience.personIDs.map(id => day.people.find(p => p.id === id)?.name).filter(Boolean);
        const scope = [...names, ...fact.audience.departments, ...(fact.audience.units ?? [])].join(' · ');
        if (scope) card.append(el('p', scope, 'muted'));
        for (const key of ['address', 'role', 'phone', 'email']) if (fact[key]) card.append(el('p', fact[key]));
        proof(fact, card); return card;
      });
      if (!facts.length) rows.replaceChildren(el('p', t('emptyResult'), 'muted'));
    };
    select.addEventListener('change', show); show(); activeDay.append(section);
  };
  days.addEventListener('change', showDay); showDay();
}
async function drawDocument(main) {
  const token = ++loadingGeneration, own = generation, selected = { ...route };
  const meta = currentProject()?.documents.find(d => d.id === route.documentID);
  if (!meta) { route = { type: 'home' }; render(); return; }
  main.append(el('h1', meta.title)); const body = el('div'); main.append(body); body.append(el('p', t('loading'), 'muted'));
  try {
    const loaded = currentDocument ?? await message('openDocument', { projectID: selected.projectID, documentID: selected.documentID });
    if (token !== loadingGeneration || own !== generation || locked) return;
    currentDocument = loaded;
    const bytes = decodeOriginal(currentDocument.base64);
    if (meta.mime === 'application/pdf' && !pdf) {
      const loadedPDF = await openPDF(bytes);
      if (token !== loadingGeneration || own !== generation || locked) { await loadedPDF.destroy(); return; }
      pdf = loadedPDF;
    }
    if (token !== loadingGeneration || own !== generation || locked) return;
    body.replaceChildren();
    const tools = el('div', undefined, 'toolbar'); const analysisButton = button(t('analyze'), analyzeDocument, 'primary');
    if (meta.mime.startsWith('image/')) body.append(el('p', t('noImageAnalysis'), 'muted')); else tools.append(analysisButton);
    const original = el('details'); original.open = !currentDocument.analysis; original.append(el('summary', t('viewOriginal')));
    const preview = el('div'); original.append(preview); body.append(tools, original);
    if (pdf) {
      const controls = el('div', undefined, 'row pager'); const canvas = el('canvas'); canvas.className = 'source-canvas'; canvas.setAttribute('aria-label', t('viewOriginal'));
      const label = el('span'); const previous = button('‹', () => showPage(-1)), next = button('›', () => showPage(1)); previous.setAttribute('aria-label', t('previous')); next.setAttribute('aria-label', t('next'));
      controls.append(previous, label, next); preview.append(controls, canvas);
      async function showPage(delta = 0) {
        pdfPage = Math.min(pdf.numPages, Math.max(1, pdfPage + delta)); const currentPage = pdfPage;
        previous.disabled = pdfPage === 1; next.disabled = pdfPage === pdf.numPages; label.textContent = `${pdfPage} / ${pdf.numPages}`;
        renderTask?.cancel();
        try {
          const page = await pdf.getPage(pdfPage);
          if (!canvas.isConnected || currentPage !== pdfPage || own !== generation) return;
          const width = Math.min(1400, Math.max(320, main.clientWidth * Math.min(devicePixelRatio, 2)));
          const natural = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: Math.min(width / natural.width, 4000 / natural.height) });
          canvas.width = viewport.width; canvas.height = viewport.height;
          renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport }); await renderTask.promise;
        } catch (error) { if (error.name !== 'RenderingCancelledException' && own === generation && !locked) notice(error); }
      }
      await showPage();
    } else if (meta.mime.startsWith('image/')) {
      if (blobURL) URL.revokeObjectURL(blobURL); blobURL = URL.createObjectURL(new Blob([bytes], { type: meta.mime }));
      const image = el('img'); image.src = blobURL; image.alt = meta.title; image.className = 'photo'; preview.append(image);
    } else preview.append(el('pre', new TextDecoder().decode(bytes), 'source-text'));
    if (currentDocument.analysis) showAnalysis(currentDocument.analysis, body);
  } catch (error) {
    if (own !== generation || token !== loadingGeneration) return;
    body.replaceChildren(el('p', errorText(error)), button(t('retry'), () => { destroyDocument(); render(); }));
  }
}
async function analyzeDocument() {
  if (analysisRunning || !currentDocument || locked) return;
  const choice = await modal(t('confirmSend'), body => {
    const label = el('label', t('language')), select = el('select'); select.required = true;
    const blank = el('option', t('language')); blank.value = ''; select.append(blank);
    const display = new Intl.DisplayNames([locale], { type: 'language' });
    for (const language of ANALYSIS_LOCALES) { const option = el('option', display.of(language)); option.value = language; select.append(option); }
    select.value = ANALYSIS_LOCALES.includes(locale) ? locale : ''; label.append(select); body.append(label); return () => select.value;
  }, t('analyze'));
  if (!choice || locked || !currentDocument) return;
  const own = generation, selected = { ...route }, doc = currentDocument, operation = ++analysisEpoch; analysisRunning = true;
  const active = () => own === generation && analysisRunning && operation === analysisEpoch;
  const progress = el('div', undefined, 'analysis-bar'); progress.append(el('p', t('analyzing')), el('div', undefined, 'progress'), button(t('cancel'), () => {
    analysisRunning = false; ++analysisEpoch; documentAbort?.abort(); tell('cancelAnalysis'); progress.remove(); notice(t('cancelled'));
  })); $('content').prepend(progress);
  try {
    if (!doc.pages) {
      documentAbort = new AbortController();
      const parsingPDF = pdf, controller = documentAbort;
      const timer = setTimeout(() => { controller.abort(); if (parsingPDF) void parsingPDF.destroy().catch(() => {}); }, 60_000);
      let pages;
      try { pages = await extractPages(decodeOriginal(doc.base64), doc.metadata.mime, pdf, documentAbort.signal); }
      finally { clearTimeout(timer); }
      if (!active()) return;
      await message('savePages', { projectID: selected.projectID, documentID: selected.documentID, sha256: doc.metadata.sha256, pages }); doc.pages = pages;
    }
    if (!active()) return;
    const result = await message('analyze', { projectID: selected.projectID, documentID: selected.documentID, locale: choice });
    if (!active() || route.documentID !== selected.documentID) return;
    if (!boundResult(result.document.analysis, doc.metadata)) throw new Error('invalid_result');
    syncState(result.state); currentDocument = { ...result.document, base64: doc.base64 }; render();
  } catch (error) { if (active()) notice(error); }
  finally { if (operation === analysisEpoch) analysisRunning = false; progress.remove(); }
}
function render() {
  if (locked) return;
  const main = $('content'); main.replaceChildren();
  if (route.type === 'home') drawHome(main);
  else if (['projects', 'files', 'dispos', 'notes'].includes(route.type)) drawSection(main);
  else if (route.type === 'project' && currentProject()) drawProject(main, currentProject());
  else if (route.type === 'document' && currentProject()) void drawDocument(main);
  else { route = { type: 'home' }; drawHome(main); }
  $('utilities').replaceChildren(...['search', 'messages', 'profile'].map(name => {
    const node = button('', () => leave(name), 'icon'); node.setAttribute('aria-label', t(name === 'search' ? 'searchAction' : name)); node.append(icon(name)); return node;
  }));
  $('navigation').replaceChildren(...['shots', 'news', 'smart', 'projects', 'work'].map(name => {
    const node = button('', () => name === 'work' ? go({ type: 'home' }) : leave(name)); node.append(icon(name), el('span', t(name)));
    if (name === 'work') node.setAttribute('aria-current', 'page'); return node;
  }));
  main.scrollTop = scrolls.get(rowKey()) ?? 0;
}
async function bootstrap() {
  const attempt = ++generation; locked = true; $('lock').hidden = false; $('lock-label').textContent = t('checking'); $('lock-actions').replaceChildren();
  try {
    const result = await message('bootstrap'); if (attempt !== generation) return;
    const changed = account !== result.account;
    if (changed) { drafts.clear(); saving.clear(); scrolls.clear(); history = []; destroyDocument(); $('dialog').close(); $('notice').hidden = true; route = result.state.view ?? { type: 'home' }; query = ''; }
    account = result.account; state = result.state;
    await catalog(result.locale); if (attempt !== generation) return;
    document.documentElement.dataset.theme = state.theme ?? 'dark';
    locked = false; analysisRunning = false; busy = false;
    if (pendingImport?.account === account) {
      if (route.type !== 'document' || route.documentID !== pendingImport.documentID) history.push({ type: 'project', projectID: pendingImport.projectID });
      route = { type: 'document', projectID: pendingImport.projectID, documentID: pendingImport.documentID }; pendingImport = null;
    }
    render(); $('lock').hidden = true; tell('painted');
  } catch (error) {
    if (attempt !== generation) return;
    $('lock-label').textContent = errorText(error);
    $('lock-actions').replaceChildren(button(t('retry'), bootstrap, 'primary'), button(t('back'), () => tell('leave'))); tell('painted');
  }
}
window.workLock = () => {
  ++generation; ++loadingGeneration; locked = true; $('lock').hidden = false; $('lock-label').textContent = t('checking'); $('lock-actions').replaceChildren();
  clearTimeout(noteTimer); destroyDocument(); analysisRunning = false;
  for (const [id, item] of pending) if (item.method !== 'import') { clearTimeout(item.timeout); item.reject(new Error('session_changed')); pending.delete(id); }
};
window.workResume = () => { void bootstrap(); };
window.workBack = () => { void back(); };
window.workUnsupported = () => { $('lock').hidden = false; $('lock-label').textContent = t('unsupported'); };
$('back').addEventListener('click', () => void back());
$('theme').addEventListener('click', async () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = theme;
  $('theme').setAttribute('aria-label', t(theme === 'light' ? 'dark' : 'light'));
  try { syncState(await message('preferences', { theme })); } catch (error) { notice(error); }
});
await catalog(locale);
if (window.CineGeniusWork) await bootstrap(); else window.workUnsupported();
