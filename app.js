import {
  watchAuth, login, logout, watchPrompts, newPromptId,
  savePrompt, updateChildrenAfterSave, reorderSubPrompts,
  toggleFavPrompt, deletePromptWithChildren,
  authMessage, saveMessage, loadMessage, deleteMessage
} from "./firebase.js?v=4";
import {
  detectMarkdown, classifyHtmlPaste, htmlToMarkdown,
  renderMarkdown, highlightMarkdownBackdrop
} from "./markdown.js?v=4";

const I = {
  plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  play:'<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  bolt:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/></svg>',
  edit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>',
  trash:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  copy:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  field:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10v4M10 12h7"/></svg>',
  save:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg>',
  x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  star:'<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  branch:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v12"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>',
  sub:'<svg class="sub-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v10a4 4 0 0 0 4 4h8"/><path d="m15 15 3 3-3 3"/></svg>',
  doc:'<svg class="ic-doc" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>',
  layers:'<svg class="sub-layers" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 4.5-9 4.5-9-4.5L12 2Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 17.5 9 4.5 9-4.5"/></svg>',
  chevDown:'<svg class="sub-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  expandAll:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 15 5 5 5-5M7 9l5-5 5 5"/></svg>',
  collapseAll:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 20 5-5 5 5M7 4l5 5 5-5"/></svg>'
};

const FIELD_RE = /\{\{\s*([^{}]+?)\s*\}\}/g;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fieldsOf = body => { const out=[]; for (const m of body.matchAll(FIELD_RE)) if(!out.includes(m[1])) out.push(m[1]); return out; };
const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/* ---------- Helper Puramente Visual de Iconografia Vetorial (Zero Mutação de Dados) ---------- */
const MODEL_ICONS = {
  puzzle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4a2 2 0 0 1 2 2v2h1.5a2 2 0 1 1 0 4H17v4a2 2 0 0 1-2 2h-3.5a2 2 0 1 0-4 0H5a2 2 0 0 1-2-2v-3.5a2 2 0 1 1 0-4V6a2 2 0 0 1 2-2h3.5a2 2 0 1 1 4 0H15Z"/></svg>',
  graduationCap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/><path d="M22 10v6"/></svg>',
  bookOpen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2V4Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7V4Z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v5M8 22h8"/></svg>',
  code2: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/></svg>',
  scale: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M8 21h8M4 7h16"/><path d="m5 7-2.5 6a3 3 0 0 0 5 0L5 7Z"/><path d="m19 7-2.5 6a3 3 0 0 0 5 0L19 7Z"/></svg>',
  penLine: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  searchCheck: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="m8.5 11 1.7 1.7 3.3-3.4"/></svg>',
  barChart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-3"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/></svg>',
  listChecks: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 2 2 4-4"/><path d="m3 17 2 2 4-4"/><path d="M13 7h8M13 17h8"/></svg>',
  lightbulb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z"/></svg>',
  languages: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>',
  bot: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01"/></svg>',
  sparkles: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/><path d="M5 3v4M3 5h4"/></svg>'
};

const EMOJI_ICON_MAP = new Map([
  ['🧩', { icon: 'puzzle', tone: 'indigo' }], ['🎲', { icon: 'puzzle', tone: 'indigo' }], ['🎮', { icon: 'puzzle', tone: 'indigo' }],
  ['🎓', { icon: 'graduationCap', tone: 'sky' }], ['🏫', { icon: 'graduationCap', tone: 'sky' }],
  ['👩\u200D🏫', { icon: 'graduationCap', tone: 'sky' }], ['👨\u200D🏫', { icon: 'graduationCap', tone: 'sky' }], ['🧑\u200D🏫', { icon: 'graduationCap', tone: 'sky' }],
  ['📖', { icon: 'bookOpen', tone: 'teal' }], ['📚', { icon: 'bookOpen', tone: 'teal' }], ['📕', { icon: 'bookOpen', tone: 'teal' }],
  ['📗', { icon: 'bookOpen', tone: 'teal' }], ['📘', { icon: 'bookOpen', tone: 'teal' }], ['📓', { icon: 'bookOpen', tone: 'teal' }],
  ['🗣', { icon: 'mic', tone: 'violet' }], ['🎙', { icon: 'mic', tone: 'violet' }], ['🎤', { icon: 'mic', tone: 'violet' }],
  ['🎧', { icon: 'mic', tone: 'violet' }], ['🔊', { icon: 'mic', tone: 'violet' }],
  ['💻', { icon: 'code2', tone: 'slate' }], ['🖥', { icon: 'code2', tone: 'slate' }], ['⌨', { icon: 'code2', tone: 'slate' }],
  ['🛠', { icon: 'code2', tone: 'slate' }], ['⚙', { icon: 'code2', tone: 'slate' }], ['🌐', { icon: 'code2', tone: 'slate' }],
  ['👨\u200D💻', { icon: 'code2', tone: 'slate' }], ['👩\u200D💻', { icon: 'code2', tone: 'slate' }], ['🧑\u200D💻', { icon: 'code2', tone: 'slate' }],
  ['⚖', { icon: 'scale', tone: 'indigo' }], ['🏛', { icon: 'scale', tone: 'indigo' }], ['📜', { icon: 'scale', tone: 'indigo' }],
  ['👩\u200D⚖', { icon: 'scale', tone: 'indigo' }], ['👨\u200D⚖', { icon: 'scale', tone: 'indigo' }],
  ['✍', { icon: 'penLine', tone: 'sky' }], ['✏', { icon: 'penLine', tone: 'sky' }], ['🖊', { icon: 'penLine', tone: 'sky' }], ['📝', { icon: 'penLine', tone: 'sky' }],
  ['🔍', { icon: 'searchCheck', tone: 'teal' }], ['🔎', { icon: 'searchCheck', tone: 'teal' }], ['🧪', { icon: 'searchCheck', tone: 'teal' }], ['🩺', { icon: 'searchCheck', tone: 'teal' }],
  ['📊', { icon: 'barChart', tone: 'mint' }], ['📈', { icon: 'barChart', tone: 'mint' }], ['📉', { icon: 'barChart', tone: 'mint' }], ['💰', { icon: 'barChart', tone: 'mint' }],
  ['📧', { icon: 'mail', tone: 'sky' }], ['✉', { icon: 'mail', tone: 'sky' }], ['📩', { icon: 'mail', tone: 'sky' }], ['💬', { icon: 'mail', tone: 'sky' }], ['🗨', { icon: 'mail', tone: 'sky' }],
  ['📋', { icon: 'listChecks', tone: 'mint' }], ['✅', { icon: 'listChecks', tone: 'mint' }], ['☑', { icon: 'listChecks', tone: 'mint' }], ['📅', { icon: 'listChecks', tone: 'mint' }], ['🗓', { icon: 'listChecks', tone: 'mint' }],
  ['💡', { icon: 'lightbulb', tone: 'violet' }], ['🧠', { icon: 'lightbulb', tone: 'violet' }], ['🎯', { icon: 'lightbulb', tone: 'violet' }], ['🚀', { icon: 'lightbulb', tone: 'violet' }], ['🔥', { icon: 'lightbulb', tone: 'violet' }],
  ['🌍', { icon: 'languages', tone: 'indigo' }], ['🌎', { icon: 'languages', tone: 'indigo' }], ['🇺🇸', { icon: 'languages', tone: 'indigo' }],
  ['🇬🇧', { icon: 'languages', tone: 'indigo' }], ['🇧🇷', { icon: 'languages', tone: 'indigo' }], ['🇪🇸', { icon: 'languages', tone: 'indigo' }],
  ['🤖', { icon: 'bot', tone: 'violet' }], ['⚡', { icon: 'bot', tone: 'violet' }]
]);

const KEYWORD_ICON_RULES = [
  [/\b(exercicio|quiz|treino|pratica|desafio|simulado)\b/, 'puzzle', 'indigo'],
  [/\b(aula|curso|estudo|ensino|aluno|prova|didatic|professor|aprend)\b/, 'graduationCap', 'sky'],
  [/\b(livro|leitura|resumo|artigo|capitulo|fichamento|biblio)\b/, 'bookOpen', 'teal'],
  [/\b(fala|voz|audio|pronuncia|conversacao|dialogo|oratoria|entrevista|podcast)\b/, 'mic', 'violet'],
  [/\b(html|css|js|javascript|typescript|codigo|code|pagina|site|web|sql|python|script|bug|api|dev)\b/, 'code2', 'slate'],
  [/\b(acordao|sentenca|peticao|juridic|direito|processo|lei|contrato|parecer|tese|recurso|pje|decisao)\b/, 'scale', 'indigo'],
  [/\b(redacao|escrever|texto|reescrever|revisao|copy|post|oficio)\b/, 'penLine', 'sky'],
  [/\b(avaliar|melhorar|analise|auditoria|critica|pesquisa|diagnostico|verificar)\b/, 'searchCheck', 'teal'],
  [/\b(dados|tabela|planilha|grafico|relatorio|metrica|financeir|orcamento)\b/, 'barChart', 'mint'],
  [/\b(email|e-mail|mensagem|carta|whatsapp|resposta|comunicado)\b/, 'mail', 'sky'],
  [/\b(plano|planejamento|roteiro|checklist|lista|tarefa|rotina|cronograma|etapa)\b/, 'listChecks', 'mint'],
  [/\b(ideia|criativ|brainstorm|estrategia|objetivo|marketing|titulo)\b/, 'lightbulb', 'violet'],
  [/\b(traduz|traducao|ingles|english|espanhol|idioma|translate)\b/, 'languages', 'indigo'],
  [/\b(prompt|agente|ia|ai|gpt|claude|gemini|sistema)\b/, 'bot', 'violet']
];

const EMOJI_ATOM =
  '(?:[0-9#*]\\uFE0F?\\u20E3' +
  '|[\\u{1F1E6}-\\u{1F1FF}]{2}' +
  '|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?' +
  '(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?)*)';
const LEADING_EMOJIS_RE = new RegExp(`^\\s*((?:${EMOJI_ATOM}\\s*)+)`, 'u');
const EMOJI_TOKEN_RE = new RegExp(EMOJI_ATOM, 'gu');

function stripVisualEmojiPrefix(rawName) {
  const name = String(rawName || '');
  const match = name.match(LEADING_EMOJIS_RE);
  if (!match) return { tokens: [], cleanName: name };
  const tokens = (match[1].match(EMOJI_TOKEN_RE) || [])
    .map(t => t.replace(/[\uFE0E\uFE0F\p{Emoji_Modifier}]/gu, ''));
  const stripped = name.slice(match[0].length).trim();
  return { tokens, cleanName: stripped || name };
}

function resolveModelVisual(rawName) {
  const { tokens, cleanName } = stripVisualEmojiPrefix(rawName);
  for (const tk of tokens) {
    const hit = EMOJI_ICON_MAP.get(tk);
    if (hit) return { icon: hit.icon, tone: hit.tone, cleanName };
  }
  const n = norm(cleanName);
  for (const [re, icon, tone] of KEYWORD_ICON_RULES) {
    if (re.test(n)) return { icon, tone, cleanName };
  }
  return { icon: 'sparkles', tone: 'neutral', cleanName };
}

const state = {
  user: null, authReady: false, models: [], current: null, mode: 'list', // 'list' | 'use' | 'edit'
  values: {}, query: '', confirmKey: null, loaded: false,
  execParentId: null, activeRoutineParentId: null
};

const ui = {
  peekOpenById: {},
  routineProgress: new Map(), // Map<parentId, Set<subId | 'ROOT'>>
  flashIds: new Set(),
  expandedIds: new Set(),     // Set<parentId> persistido na sessão
  organizeMode: false,
  filter: 'all',
  returnFocusEl: null,
  returnFocusMeta: null
};

const reducedMotionMQ = matchMedia('(prefers-reduced-motion: reduce)');

// Feedback háptico leve no Android (respeita prefers-reduced-motion e falha silenciosamente onde não há suporte)
function haptic(ms = 10) {
  if (reducedMotionMQ.matches) return;
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch (_) {}
}

/* ---------- Helpers Visuais (Motion, Validação Inline, FLIP, Tema, Filtros e Flash Cirúrgico) ---------- */
function animateHide(el, cls = 'is-closing', fallbackMs = 220) {
  if (!el || el.hidden) return;
  const finish = () => {
    if (el.dataset.closing !== '1') return;
    delete el.dataset.closing;
    el.classList.remove(cls, 'is-dragging');
    el.style.removeProperty('--sheet-from-y');
    el.style.transform = '';
    el.style.transition = '';
    el.hidden = true;
  };
  if (reducedMotionMQ.matches) {
    delete el.dataset.closing;
    el.classList.remove(cls, 'is-dragging');
    el.style.removeProperty('--sheet-from-y');
    el.style.transform = '';
    el.style.transition = '';
    el.hidden = true;
    return;
  }
  el.dataset.closing = '1';
  el.classList.add(cls);
  el.addEventListener('animationend', finish, { once: true });
  setTimeout(finish, fallbackMs);
}

function cancelHide(el, cls = 'is-closing') {
  if (!el) return;
  delete el.dataset.closing;
  el.classList.remove(cls, 'is-dragging');
  el.style.removeProperty('--sheet-from-y');
  el.style.transform = '';
  el.style.transition = '';
  el.hidden = false;
}

function markInvalid(el, focusEl = el) {
  if (!el) return;
  el.classList.add('is-invalid');
  (focusEl || el).setAttribute('aria-invalid', 'true');
  (focusEl || el).focus();
}

function clearInvalid(el, targetEl = el) {
  if (!el) return;
  el.classList.remove('is-invalid');
  (targetEl || el).removeAttribute('aria-invalid');
}

function syncClearSearchBtn() {
  const clearBtn = $('#clearQ');
  const qEl = $('#q');
  if (clearBtn && qEl) clearBtn.hidden = !qEl.value;
}

function renderSkeletonList(count = 5) {
  return Array.from({ length: count }, (_, i) => {
    const w = 52 + ((i * 13) % 28);
    return `<li class="item-skel" aria-hidden="true">
      <span class="skel-bar skel-dot"></span>
      <span class="skel-bar skel-title" style="max-width:${w}%"></span>
      <span class="skel-bar skel-play"></span>
    </li>`;
  }).join('');
}

function renderEmptyState({ icon, title, desc, ctaAct = '', ctaLabel = '' }) {
  const cta = ctaAct && ctaLabel
    ? `<button class="empty-cta" type="button" data-empty-act="${ctaAct}">${esc(ctaLabel)}</button>`
    : '';
  return `<li class="empty-state">
    <span class="empty-ic" aria-hidden="true">${icon}</span>
    <p class="empty-title">${esc(title)}</p>
    <p class="empty-desc">${esc(desc)}</p>
    ${cta}
  </li>`;
}

// 1-Clique Morph: troca ícone do .play-btn para I.check + pulso na linha (sem forced reflow em loop)
const flashTimers = new Map();
function triggerOneClickFlash(id) {
  ui.flashIds.add(id);
  const ul = $('#list');
  const escId = CSS.escape(id);
  const reduce = reducedMotionMQ.matches;
  const applyDom = (on) => {
    const btns = ul ? Array.from(ul.querySelectorAll(`.play-btn[data-id="${escId}"]`)) : [];
    if (!btns.length) return;
    if (on) {
      if (reduce) {
        btns.forEach(btn => {
          btn.classList.add('is-copied');
          btn.innerHTML = I.check;
        });
        return;
      }
      btns.forEach(btn => {
        btn.closest('.item')?.classList.remove('just-copied-flash');
        btn.classList.remove('is-copied');
      });
      void ul.offsetWidth;
      btns.forEach(btn => {
        btn.closest('.item')?.classList.add('just-copied-flash');
        btn.classList.add('is-copied');
        btn.innerHTML = I.check;
      });
    } else {
      btns.forEach(btn => {
        btn.closest('.item')?.classList.remove('just-copied-flash');
        btn.classList.remove('is-copied');
        btn.innerHTML = btn.dataset.direct === '1' ? I.bolt : I.play;
      });
    }
  };
  applyDom(true);
  clearTimeout(flashTimers.get(id));
  flashTimers.set(id, setTimeout(() => {
    flashTimers.delete(id);
    ui.flashIds.delete(id);
    applyDom(false);
  }, 1100));
}

// FLIP Smooth Glide para reordenação e fixação nos favoritos (100% GPU: transform)
function animateListFlip(fn) {
  const ul = $('#list');
  if (!ul || reducedMotionMQ.matches) {
    fn();
    return;
  }
  const listRect = ul.getBoundingClientRect();
  const inView = (rect) => rect.bottom >= listRect.top - 80 && rect.top <= listRect.bottom + 80;
  const beforeByFlip = new Map();
  const beforeById = new Map();

  ul.querySelectorAll('[data-flip-id]').forEach(el => {
    const rect = el.getBoundingClientRect();
    const entry = { top: rect.top, visible: inView(rect) };
    beforeByFlip.set(el.dataset.flipId, entry);
    if (el.dataset.itemId && !beforeById.has(el.dataset.itemId)) {
      beforeById.set(el.dataset.itemId, entry);
    }
  });

  fn();

  const moved = [];
  ul.querySelectorAll('[data-flip-id]').forEach(el => {
    const prev = beforeByFlip.get(el.dataset.flipId) || (el.dataset.itemId ? beforeById.get(el.dataset.itemId) : null);
    if (!prev) return;
    const nextRect = el.getBoundingClientRect();
    const dy = prev.top - nextRect.top;
    if (Math.abs(dy) < 1) return;
    if (!prev.visible && !inView(nextRect)) return;
    moved.push({ el, dy });
  });

  if (!moved.length) return;

  moved.forEach(({ el, dy }) => {
    el.style.transition = 'none';
    el.style.transform = `translateY(${dy}px)`;
  });

  void ul.offsetHeight;

  moved.forEach(({ el }) => {
    el.style.transition = 'transform 260ms cubic-bezier(.22, 1, .36, 1)';
    el.style.transform = 'translateY(0)';
    const clean = () => {
      el.style.transition = '';
      el.style.transform = '';
    };
    el.addEventListener('transitionend', clean, { once: true });
    setTimeout(clean, 300);
  });
}

/* ---------- Controle de Tema (#themeSeg) ---------- */
const THEME_KEY = 'prompteca_theme';
const darkSchemeMQ = matchMedia('(prefers-color-scheme: dark)');

function cacheThemeMetaDefaults() {
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
    if (!meta.dataset.defaultColor) {
      meta.dataset.defaultColor = meta.getAttribute('data-theme-orig') || meta.getAttribute('content') || '';
    }
  });
}

function normalizeThemePref(v) {
  return (v === 'light' || v === 'dark') ? v : 'auto';
}

function readSavedTheme() {
  try { return normalizeThemePref(localStorage.getItem(THEME_KEY)); }
  catch (_) { return 'auto'; }
}

function syncThemeMeta(pref) {
  cacheThemeMetaDefaults();
  const root = document.documentElement;
  const splashActive = root.classList.contains('splash-active');
  const computedBg = getComputedStyle(root).getPropertyValue('--bg').trim();
  const fallbackBg = (pref === 'dark' || (pref === 'auto' && darkSchemeMQ.matches)) ? '#111317' : '#f1efea';
  const resolvedColor = computedBg || fallbackBg;

  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
    const targetColor = pref === 'auto'
      ? (meta.dataset.defaultColor || resolvedColor)
      : resolvedColor;
    if (splashActive && meta.hasAttribute('data-theme-orig')) {
      meta.setAttribute('data-theme-orig', targetColor);
    } else {
      meta.setAttribute('content', targetColor);
    }
  });
}

function applyTheme(pref, { persist = true } = {}) {
  const normalized = normalizeThemePref(pref);
  const root = document.documentElement;
  if (normalized === 'light' || normalized === 'dark') root.dataset.theme = normalized;
  else delete root.dataset.theme;
  if (persist) {
    try {
      if (normalized === 'auto') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, normalized);
    } catch (_) {}
  }
  $('#themeSeg')?.querySelectorAll('[data-theme-opt]').forEach(btn => {
    const active = normalizeThemePref(btn.dataset.themeOpt) === normalized;
    btn.setAttribute('aria-pressed', String(active));
  });
  syncThemeMeta(normalized);
}

$('#themeSeg')?.addEventListener('click', e => {
  const btn = e.target.closest('[data-theme-opt]');
  if (!btn) return;
  applyTheme(btn.dataset.themeOpt, { persist: true });
  haptic(8);
});

darkSchemeMQ.addEventListener('change', () => {
  if (readSavedTheme() === 'auto') syncThemeMeta('auto');
});

applyTheme(readSavedTheme(), { persist: false });

/* ---------- Barra de Filtros (#filterBar) ---------- */
let filterAnimTimer = null;
function triggerListFilterMotion() {
  const ul = $('#list');
  if (!ul || reducedMotionMQ.matches) return;
  ul.classList.remove('is-filtering');
  void ul.offsetWidth;
  ul.classList.add('is-filtering');
  clearTimeout(filterAnimTimer);
  filterAnimTimer = setTimeout(() => ul.classList.remove('is-filtering'), 240);
}

function syncFilterBar() {
  const bar = $('#filterBar');
  if (!bar) return;
  bar.hidden = !state.user;
  bar.querySelectorAll('[data-filter]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === ui.filter));
  });
}

$('#filterBar')?.addEventListener('click', e => {
  const btn = e.target.closest('[data-filter]');
  if (!btn) return;
  const next = btn.dataset.filter;
  const normalized = (next === 'fav' || next === 'subs') ? next : 'all';
  if (normalized === ui.filter) return;
  ui.filter = normalized;
  syncFilterBar();
  renderList();
  triggerListFilterMotion();
  haptic(8);
});

let unsubPrompts = null;
let loadWarnTimer = null;
let draft = null;
let savedRange = { s: 0, e: 0 };
let searchTimer = null;

function clearLoadWarnTimer() {
  if (loadWarnTimer) {
    clearTimeout(loadWarnTimer);
    loadWarnTimer = null;
  }
}

const EDITOR_VIEW_KEY = 'prompteca_editor_view';
const splitMQ = matchMedia('(min-width: 860px)');
const canSplitEditor = () => splitMQ.matches;

let previewTimer = null;
let syncRaf = 0;
let scrollRaf = 0;
let lastChipsSig = null;
let plainPasteUntil = 0;
let pasteActionSnapshot = null;
let updatePending = false; // Aviso de nova versão adiado porque havia um painel aberto

function readSavedEditorView() {
  try {
    const v = localStorage.getItem(EDITOR_VIEW_KEY);
    return (v === 'edit' || v === 'split' || v === 'preview') ? v : null;
  } catch (_) { return null; }
}

function saveEditorView(view) {
  try { localStorage.setItem(EDITOR_VIEW_KEY, view); } catch (_) {}
}

// Rebaixa automaticamente o modo Dividido se a janela cair abaixo de 860px (preservando preferência salva)
splitMQ.addEventListener('change', () => {
  if (state.mode === 'edit' && draft?.view === 'split' && !splitMQ.matches) {
    setEditorView('edit', { focus: false, remember: false });
  }
});

/* ---------- Modo "Organizar" (Especialmente útil em Mobile/Toque) ---------- */
const orgBtn = $('#orgBtn');
function syncOrganizeMode() {
  $('#side')?.classList.toggle('organize-mode', ui.organizeMode);
  if (orgBtn) {
    orgBtn.setAttribute('aria-pressed', String(ui.organizeMode));
    orgBtn.textContent = ui.organizeMode ? 'Concluir' : 'Organizar';
    orgBtn.title = ui.organizeMode
      ? 'Concluir organização'
      : 'Editar modelos, criar e reordenar subprompts e excluir';
  }
}
orgBtn?.addEventListener('click', () => {
  ui.organizeMode = !ui.organizeMode;
  syncOrganizeMode();
});

/* ---------- Persistência de Sessão da Rotina ---------- */
function saveRoutineSession() {
  if (!state.user) return;
  try {
    const obj = {};
    ui.routineProgress.forEach((set, pid) => { obj[pid] = Array.from(set); });
    sessionStorage.setItem(`prompteca_routine_${state.user.uid}`, JSON.stringify({
      activeParentId: state.activeRoutineParentId,
      map: obj
    }));
  } catch (_) {}
}

function loadRoutineSession(uid) {
  ui.routineProgress.clear();
  state.activeRoutineParentId = null;
  if (!uid) return;
  try {
    const raw = sessionStorage.getItem(`prompteca_routine_${uid}`);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state.activeRoutineParentId = parsed.activeParentId || null;
    if (parsed.map && typeof parsed.map === 'object') {
      Object.entries(parsed.map).forEach(([pid, arr]) => {
        if (Array.isArray(arr) && arr.length) ui.routineProgress.set(pid, new Set(arr));
      });
    }
  } catch (_) {}
}

function saveExpandedSession() {
  if (!state.user) return;
  try {
    sessionStorage.setItem(
      `prompteca_expanded_${state.user.uid}`,
      JSON.stringify(Array.from(ui.expandedIds))
    );
  } catch (_) {}
}

function loadExpandedSession(uid) {
  ui.expandedIds.clear();
  if (!uid) return;
  try {
    const raw = sessionStorage.getItem(`prompteca_expanded_${uid}`);
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      arr.forEach(id => { if (typeof id === 'string') ui.expandedIds.add(id); });
    }
  } catch (_) {}
}

/* ---------- Histórico de Camadas (Botão Voltar Android), Modal e Swipe-Down Bottom Sheet ---------- */
let closingFromPop = false;
let pendingBackCount = 0;

if (history.state?.promptecaLayer) {
  try { history.replaceState(null, ''); } catch (_) {}
}

function pushLayerHistory(layer) {
  try { history.pushState({ promptecaLayer: layer }, ''); } catch (_) {}
}

function popLayerHistory(layer) {
  if (closingFromPop) return;
  try {
    if (history.state?.promptecaLayer === layer) {
      pendingBackCount++;
      history.back();
    }
  } catch (_) {}
}

function syncPanelVisibility() {
  const isOpen = state.mode === 'edit' || state.mode === 'use';
  const panel = $('#panel');
  const side = $('#side');
  const scrim = $('#scrim');
  const root = $('#appRoot');
  const wasOpen = Boolean(panel && !panel.hidden && panel.dataset.closing !== '1');

  if (panel) {
    if (isOpen) {
      cancelHide(panel, 'is-closing');
      if (!wasOpen) pushLayerHistory('panel');
    } else {
      animateHide(panel, 'is-closing', 220);
      if (wasOpen) popLayerHistory('panel');
    }
    if (state.mode !== 'edit') {
      panel.classList.remove('panel-wide');
      clearTimeout(previewTimer);
      cancelAnimationFrame(syncRaf);
      cancelAnimationFrame(scrollRaf);
      pasteActionSnapshot = null;
    }
  }
  if (side) side.toggleAttribute('inert', isOpen);
  if (scrim) {
    scrim.style.transition = '';
    scrim.style.opacity = '';
    scrim.classList.toggle('on', isOpen);
  }
  if (root) root.dataset.panelOpen = String(isOpen);
}

function rememberFocus(el) {
  const src = (el && el instanceof HTMLElement)
    ? el
    : (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  ui.returnFocusEl = src;
  if (!src) { ui.returnFocusMeta = null; return; }
  if (src.id) ui.returnFocusMeta = { id: src.id };
  else if (src.dataset?.dk) ui.returnFocusMeta = { dk: src.dataset.dk };
  else if (src.dataset?.act && src.dataset?.id) {
    ui.returnFocusMeta = { act: src.dataset.act, itemId: src.dataset.id, parentId: src.dataset.parent || '' };
  } else {
    ui.returnFocusMeta = null;
  }
}

function restoreFocus() {
  const direct = ui.returnFocusEl;
  const meta = ui.returnFocusMeta;
  ui.returnFocusEl = null;
  ui.returnFocusMeta = null;
  setTimeout(() => {
    let target = (direct && document.body.contains(direct)) ? direct : null;
    if (!target && meta) {
      if (meta.id) target = document.getElementById(meta.id);
      else if (meta.dk) target = document.querySelector(`#dock [data-dk="${CSS.escape(meta.dk)}"]`);
      else if (meta.itemId) {
        const escId = CSS.escape(meta.itemId);
        const escAct = CSS.escape(meta.act);
        target = document.querySelector(`#list [data-act="${escAct}"][data-id="${escId}"]`)
          || document.querySelector(`#list .open[data-id="${escId}"]`);
      }
    }
    if (target && !target.hidden && !target.closest('[inert]')) {
      target.focus({ preventScroll: true });
    }
  }, 0);
}

function finishClosePanel() {
  draft = null;
  state.mode = 'list';
  state.current = null;
  renderList();
  renderMain();
  restoreFocus();
}

function closePanel() {
  if (state.mode === 'edit' && !leaveEdit(finishClosePanel)) return;
  finishClosePanel();
}

$('#closePanelBtn')?.addEventListener('click', closePanel);
$('#scrim')?.addEventListener('click', closePanel);

// Gesto touch passivo de arrastar para baixo no Bottom Sheet (#sheetHandle e .panel-head)
function initSheetSwipeDismiss() {
  const panel = $('#panel');
  const scrim = $('#scrim');
  if (!panel) return;
  const targets = [$('#sheetHandle'), panel.querySelector('.panel-head')].filter(Boolean);
  if (!targets.length) return;

  let active = false, dragging = false, startY = 0, startX = 0, dy = 0, panelH = 400, centeredX = false;

  const setPanelY = (y) => {
    panel.style.transform = centeredX ? `translate(-50%, ${y}px)` : `translateY(${y}px)`;
  };

  const springBack = () => {
    panel.classList.remove('is-dragging');
    panel.style.removeProperty('--sheet-from-y');
    if (scrim) { scrim.style.transition = ''; scrim.style.opacity = ''; }
    if (reducedMotionMQ.matches) { panel.style.transition = ''; panel.style.transform = ''; return; }
    panel.style.transition = 'transform 280ms cubic-bezier(.22, 1, .36, 1)';
    setPanelY(0);
    const cleanup = () => { panel.style.transition = ''; panel.style.transform = ''; };
    panel.addEventListener('transitionend', cleanup, { once: true });
    setTimeout(cleanup, 300);
  };

  const onStart = (e) => {
    if (e.touches.length !== 1 || panel.hidden || panel.dataset.closing === '1') return;
    if (e.target.closest('button, a, input, select, textarea')) return;
    active = true; dragging = false; dy = 0;
    startY = e.touches[0].clientY; startX = e.touches[0].clientX;
    const rect = panel.getBoundingClientRect();
    panelH = rect.height || 400;
    centeredX = rect.left > 12 && getComputedStyle(panel).transform !== 'none';
  };

  const onMove = (e) => {
    if (!active || e.touches.length !== 1) return;
    const rawDy = e.touches[0].clientY - startY;
    const rawDx = Math.abs(e.touches[0].clientX - startX);
    if (!dragging) {
      if (rawDy <= 4) return;
      if (rawDx > rawDy) { active = false; return; }
      dragging = true;
      panel.classList.add('is-dragging');
      if (scrim) scrim.style.transition = 'none';
    }
    dy = Math.max(0, rawDy);
    setPanelY(dy);
    if (scrim) {
      const ratio = Math.min(1, dy / Math.max(panelH * 0.8, 280));
      scrim.style.opacity = String(Math.max(0, 1 - ratio * 0.85));
    }
  };

  const onEnd = (e) => {
    if (!active) return;
    active = false;
    if (!dragging) return;
    dragging = false;
    if (e.type === 'touchend' && dy > 90) {
      panel.classList.remove('is-dragging');
      panel.style.setProperty('--sheet-from-y', `${dy}px`);
      panel.style.transform = '';
      if (scrim) { scrim.style.transition = ''; scrim.style.opacity = ''; }
      closePanel();
      if (state.mode === 'edit' || state.mode === 'use') {
        setPanelY(dy);
        void panel.offsetHeight;
        springBack();
      }
      return;
    }
    springBack();
  };

  targets.forEach(el => {
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
  });
}
initSheetSwipeDismiss();

document.addEventListener('selectionchange', () => {
  if (state.mode !== 'edit') return;
  const ta = $('#ta');
  if (ta && document.activeElement === ta) {
    savedRange = { s: ta.selectionStart, e: ta.selectionEnd };
  }
});

/* ---------- Conta ---------- */
const userBtn = $('#userBtn'), pop = $('#authPop');
function openPop() {
  const wasClosed = pop.hidden || pop.dataset.closing === '1';
  cancelHide(pop, 'is-closing');
  userBtn.setAttribute('aria-expanded', 'true');
  if (wasClosed) pushLayerHistory('pop');
  if (!state.user) setTimeout(() => $('#email')?.focus(), 0);
}
function closePop() {
  const wasOpen = !pop.hidden && pop.dataset.closing !== '1';
  animateHide(pop, 'is-closing', 170);
  userBtn.setAttribute('aria-expanded', 'false');
  if (wasOpen) popLayerHistory('pop');
}
userBtn.addEventListener('click', () => (pop.hidden || pop.dataset.closing === '1') ? openPop() : closePop());
document.addEventListener('mousedown', e => {
  if (!pop.hidden && !e.target.closest('.auth')) closePop();
  if (state.confirmKey && !e.target.closest('.confirm') && !e.target.closest('[data-act="del"]')) {
    clearTimeout(state._ct);
    state.confirmKey = null;
    renderList();
  }
});

window.addEventListener('popstate', () => {
  if (pendingBackCount > 0) { pendingBackCount--; return; }
  closingFromPop = true;
  try {
    if (!pop.hidden && pop.dataset.closing !== '1') { closePop(); return; }
    if (state.mode === 'edit' || state.mode === 'use') {
      closePanel();
      if (state.mode === 'edit' || state.mode === 'use') pushLayerHistory('panel');
    }
  } finally {
    closingFromPop = false;
  }
});

$('#email')?.addEventListener('input', e => clearInvalid(e.target));
$('#senha')?.addEventListener('input', e => clearInvalid(e.target));

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const emailEl = $('#email'), senhaEl = $('#senha'), err = $('#authErr'), btn = $('#entrar');
  const email = emailEl.value, senha = senhaEl.value;
  clearInvalid(emailEl);
  clearInvalid(senhaEl);
  if (!email.trim() || !senha) {
    err.textContent = 'Preencha e-mail e senha.';
    if (!email.trim()) markInvalid(emailEl);
    else markInvalid(senhaEl);
    return;
  }
  err.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Entrando…';
  try {
    await login(email, senha);
    senhaEl.value = '';
    closePop();
  } catch (ex) {
    err.textContent = authMessage(ex);
    markInvalid(senhaEl);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar';
  }
});

$('#sair').addEventListener('click', async () => {
  const outBtn = $('#sair');
  if (draft?.saving) { toast('Aguarde o salvamento terminar.'); return; }
  const performLogout = async () => {
    clearTimeout(state._lt);
    state._leaveOk = false;
    draft = null;
    if (outBtn) outBtn.disabled = true;
    try {
      await logout();
      closePop();
      toast('Você saiu');
    } catch (e) {
      toast('Não foi possível sair. Tente de novo.', '', { tone: 'error' });
    } finally {
      if (outBtn) outBtn.disabled = false;
    }
  };
  if (state.mode === 'edit' && dirty() && !state._leaveOk) {
    state._leaveOk = true;
    toast('Há alterações não salvas.', '', {
      duration: 5000,
      action: { label: 'Descartar e sair', onClick: performLogout }
    });
    clearTimeout(state._lt);
    state._lt = setTimeout(() => { state._leaveOk = false; }, 5000);
    return;
  }
  await performLogout();
});

window.addEventListener('online', () => {
  if (state.user) showStatus('');
});
window.addEventListener('offline', () => {
  if (state.user) showStatus('Modo offline — alterações serão sincronizadas ao reconectar.', 'info');
});

watchAuth(user=>{
  clearLoadWarnTimer();
  clearTimeout(state._ct);
  if(unsubPrompts){ unsubPrompts(); unsubPrompts=null; }
  state.user=user; state.authReady=true;
  state.models=[]; state.values={}; state.current=null; state.mode='list'; state.confirmKey=null; draft=null;
  ui.peekOpenById={}; ui.organizeMode=false; ui.filter='all'; syncOrganizeMode(); syncFilterBar();
  loadRoutineSession(user?.uid);
  loadExpandedSession(user?.uid);
  userBtn.classList.toggle('on',!!user);
  userBtn.setAttribute('aria-label', user?`Conta: ${user.email}`:'Entrar');
  $('#loginForm').hidden=!!user; $('#acct').hidden=!user;
  if(user){
    $('#whoEmail').textContent=user.email||'';
    $('#av').textContent=(user.email||'?')[0];
    state.loaded=false;
    loadWarnTimer = setTimeout(() => {
      if (state.loaded || !state.user) return;
      if (navigator.onLine) {
        showStatus('A conexão está demorando mais que o normal. Tentando sincronizar…', 'error');
      } else {
        showStatus('Modo offline — nenhum dado salvo em cache neste dispositivo.', 'info');
      }
    }, 10000);
    unsubPrompts=watchPrompts(user.uid,(arr,meta)=>{
      clearLoadWarnTimer();
      if (!meta.fromCache) {
        showStatus('');
      } else if (!navigator.onLine) {
        showStatus('Modo offline — alterações serão sincronizadas ao reconectar.', 'info');
      } else {
        showStatus('');
      }
      setModels(arr);
    },err=>{
      clearLoadWarnTimer();
      const msg = loadMessage(err);
      showStatus(msg, 'error'); toast(msg, '', { tone: 'error' });
      state.loaded=true; renderList(); renderMain();
      window.PromptecaSplash?.dismiss();
    });
  } else {
    state.loaded=true; showStatus('');
    window.PromptecaSplash?.dismiss();
  }
  renderList(); renderMain();
});

function showStatus(t, tone = 'error') {
  const el = $('#status');
  if (!el) return;
  el.textContent = t;
  el.hidden = !t;
  el.classList.toggle('is-info', tone === 'info');
  el.setAttribute('role', tone === 'info' ? 'status' : 'alert');
  el.setAttribute('aria-live', tone === 'info' ? 'polite' : 'assertive');
}

/* ---------- Modelos, Assinatura de Painel (panelSig) e Hierarquia ---------- */
const panelSig = m => m ? `${m.name}\u0000${m.body}\u0000${m.parentId || ''}` : '';

function enrichModel(m) {
  const name = m.name || 'Sem nome';
  const body = m.body || '';
  return {
    id: m.id,
    name,
    body,
    fav: !!m.fav,
    parentId: m.parentId || null,
    order: typeof m.order === 'number' ? m.order : null,
    pending: !!m.pending,
    _normName: norm(name),
    _normAll: norm(name + '\n' + body),
    _fields: fieldsOf(body)
  };
}

function resolveHierarchy(models) {
  const byId = new Map(models.map(m => [m.id, m]));
  const effParentId = m => {
    if (!m.parentId || m.parentId === m.id) return null;
    const p = byId.get(m.parentId);
    if (!p) return null;
    if (p.parentId && p.parentId !== p.id && byId.has(p.parentId)) return null;
    return p.id;
  };

  const mains = [];
  const childrenMap = new Map();
  models.forEach(m => {
    const pid = effParentId(m);
    if (pid) {
      if (!childrenMap.has(pid)) childrenMap.set(pid, []);
      childrenMap.get(pid).push(m);
    } else {
      mains.push(m);
    }
  });

  mains.sort((a, b) => collator.compare(a.name, b.name));
  childrenMap.forEach(list =>
    list.sort((a, b) => ((a.order ?? Infinity) - (b.order ?? Infinity)) || collator.compare(a.name, b.name))
  );

  return { byId, effParentId, mains, childrenMap };
}

function setModels(arr){
  const before = panelSig(state.models.find(m => m.id === state.current));
  state.models = arr.map(enrichModel);
  const wasLoaded = state.loaded;
  state.loaded = true;
  window.PromptecaSplash?.dismiss();

  if(state.current && !state.models.find(m => m.id === state.current) && state.mode !== 'edit'){
    state.current = null;
    state.mode = 'list';
  }
  renderList();
  const after = panelSig(state.models.find(m => m.id === state.current));
  // Proteção panelSig: evita recriar o DOM do painel durante a digitação
  if(state.mode !== 'edit' && (!wasLoaded || before !== after || state.mode === 'list')) {
    renderMain();
  } else {
    renderDock();
  }
}

/* ---------- Motor de Sequência de Rotina ---------- */
function getRoutineSet(parentId) {
  return ui.routineProgress.get(parentId) || null;
}

function isRoutineActive(parentId) {
  const set = getRoutineSet(parentId);
  return Boolean(set && set.size > 0);
}

function getNextSubPrompt(parentId, subs) {
  const set = getRoutineSet(parentId);
  if (!set || !set.size || !subs || !subs.length) return null;
  for (let idx = 0; idx < subs.length; idx++) {
    if (!set.has(subs[idx].id)) {
      return { sub: subs[idx], idx };
    }
  }
  return null;
}

function getActiveRoutineNextStep() {
  const { byId, childrenMap } = resolveHierarchy(state.models);
  const checkParent = pid => {
    if (!pid || !byId.has(pid)) return null;
    const subs = childrenMap.get(pid) || [];
    const next = getNextSubPrompt(pid, subs);
    return next ? { parentId: pid, sub: next.sub, idx: next.idx } : null;
  };

  if (state.activeRoutineParentId) {
    const res = checkParent(state.activeRoutineParentId);
    if (res) return res;
  }
  for (const pid of ui.routineProgress.keys()) {
    const res = checkParent(pid);
    if (res) return res;
  }
  return null;
}

function resetRoutineProgress(parentId, silent = false) {
  ui.routineProgress.delete(parentId);
  if (state.activeRoutineParentId === parentId) state.activeRoutineParentId = null;
  saveRoutineSession();
  renderList();
  renderDock();
  if (!silent) toast('Sequência reiniciada');
}

function markStepExecuted(targetId, parentId = null) {
  const effParentId = parentId || targetId;
  const { childrenMap } = resolveHierarchy(state.models);
  const subs = childrenMap.get(effParentId) || [];

  if (targetId === effParentId) {
    if (!subs.length) {
      triggerOneClickFlash(effParentId);
      return;
    }
    ui.routineProgress.set(effParentId, new Set(['ROOT']));
    state.activeRoutineParentId = effParentId;
    ui.expandedIds.add(effParentId);
    saveExpandedSession();
  } else {
    let set = ui.routineProgress.get(effParentId);
    if (!set) {
      set = new Set();
      ui.routineProgress.set(effParentId, set);
    }
    set.add(targetId);
    state.activeRoutineParentId = effParentId;
  }

  saveRoutineSession();
  renderList();
  renderDock();
  triggerOneClickFlash(targetId);
}

function autoInheritParentFields(subModel, parentId) {
  if (!parentId || subModel.id === parentId) return;
  const parentVals = state.values[parentId];
  if (!parentVals) return;
  const vals = state.values[subModel.id] || (state.values[subModel.id] = {});
  const fields = subModel._fields || fieldsOf(subModel.body);
  fields.forEach(f => {
    if (!(vals[f] || '').trim() && (parentVals[f] || '').trim()) {
      vals[f] = parentVals[f];
    }
  });
}

function openModelPanel(id, parentId = null, triggerEl = null) {
  const m = state.models.find(x => x.id === id);
  if (!m) return;
  rememberFocus(triggerEl);

  const { effParentId } = resolveHierarchy(state.models);
  const resolvedParentId = parentId || effParentId(m) || m.id;
  state.execParentId = resolvedParentId;

  // Herança automática de campos ocorre quando a rotina do principal está ativa
  if (resolvedParentId !== m.id && isRoutineActive(resolvedParentId)) {
    autoInheritParentFields(m, resolvedParentId);
  }

  state.current = m.id;
  state.mode = 'use';
  state.confirmKey = null;
  renderList();
  renderMain();
}

async function handlePlay(id, event = null, parentId = null, triggerEl = null) {
  const m = state.models.find(x => x.id === id);
  if (!m) return;

  const { effParentId } = resolveHierarchy(state.models);
  const resolvedParentId = parentId || effParentId(m) || m.id;
  state.execParentId = resolvedParentId;

  const fields = m._fields || fieldsOf(m.body);
  const forcePanel = Boolean(event && event.shiftKey);

  // Sem campos variáveis (e sem Shift): Cópia direta em 1-Clique
  if (fields.length === 0 && !forcePanel) {
    const ok = await writeClipboard(m.body.trim());
    if (!ok) return;
    markStepExecuted(m.id, resolvedParentId);
    haptic(12);
    toast(`“${m.name}” copiado em 1 clique!`, I.check, { tone: 'ok' });
    return;
  }

  // Com campos variáveis (ou Shift+Clique): Abre o modal focado
  openModelPanel(m.id, resolvedParentId, triggerEl);
}

async function moveSubOrder(parentId, subId, dir) {
  if (!state.user) return;
  const { childrenMap } = resolveHierarchy(state.models);
  const subs = [...(childrenMap.get(parentId) || [])];
  const idx = subs.findIndex(s => s.id === subId);
  const targetIdx = idx + dir;
  if (idx === -1 || targetIdx < 0 || targetIdx >= subs.length) return;

  const actName = dir < 0 ? 'sub-up' : 'sub-down';
  const fallbackAct = dir < 0 ? 'sub-down' : 'sub-up';
  const [moved] = subs.splice(idx, 1);
  subs.splice(targetIdx, 0, moved);
  subs.forEach((s, i) => { s.order = i; });

  animateListFlip(() => { renderList(); });

  // Devolve o foco ao botão clicado ou ao botão irmão caso tenha atingido o topo/base
  const ul = $('#list');
  const escapedId = CSS.escape(subId);
  const btnToFocus =
    ul?.querySelector(`[data-act="${actName}"][data-id="${escapedId}"]:not([disabled])`) ||
    ul?.querySelector(`[data-act="${fallbackAct}"][data-id="${escapedId}"]:not([disabled])`);
  btnToFocus?.focus({ preventScroll: true });

  try {
    await reorderSubPrompts(state.user.uid, subs.map(s => s.id));
  } catch (err) {
    toast(saveMessage(err));
  }
}

/* ---------- Expansão de Ramificações (Mutação Cirúrgica no DOM) ---------- */
function getParentIdsWithSubs(childrenMap) {
  const ids = [];
  childrenMap.forEach((subs, pid) => {
    if (subs.length > 0) ids.push(pid);
  });
  return ids;
}

function getVisibleParentIdsWithSubs(mains, childrenMap) {
  const ids = [];
  mains.forEach(m => {
    const subs = childrenMap.get(m.id) || [];
    if (!subs.length) return;
    if (ui.filter === 'fav' && !m.fav) return;
    ids.push(m.id);
  });
  return ids;
}

function getRoutineStats(parentId, subs) {
  const rSet = getRoutineSet(parentId);
  const active = Boolean(subs.length > 0 && rSet && rSet.size > 0);
  const doneCount = active ? subs.filter(s => rSet.has(s.id)).length : 0;
  const nextInfo = active ? getNextSubPrompt(parentId, subs) : null;
  const isDone = active && !nextInfo && doneCount === subs.length;
  return { rSet, active, doneCount, nextInfo, isDone };
}

function syncToggleAllBtn(parentIdsWithSubs) {
  const btn = $('#toggleAllSubsBtn');
  if (!btn) return;
  const hasSearch = Boolean(state.query.trim());
  if (!state.user || !state.loaded || !parentIdsWithSubs.length || hasSearch) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  const allExpanded = parentIdsWithSubs.every(id => ui.expandedIds.has(id));
  const label = allExpanded ? 'Recolher tudo' : 'Expandir tudo';
  const aria = allExpanded ? 'Recolher todos os subprompts' : 'Expandir todos os subprompts';
  btn.setAttribute('aria-pressed', String(allExpanded));
  btn.setAttribute('aria-label', aria);
  btn.title = aria;
  btn.innerHTML = `${allExpanded ? I.collapseAll : I.expandAll}<span class="toggle-all-lbl">${label}</span>`;
}

function applyBranchDomState(parentId, expanded) {
  const ul = $('#list');
  if (!ul) return;
  const { byId, childrenMap } = resolveHierarchy(state.models);
  const main = byId.get(parentId);
  const subs = childrenMap.get(parentId) || [];
  const { active, doneCount, nextInfo, isDone } = getRoutineStats(parentId, subs);
  const count = subs.length;
  const word = count === 1 ? 'subprompt' : 'subprompts';
  const name = main?.name || 'modelo';

  ul.querySelectorAll(`.branch-group[data-parent-id="${CSS.escape(parentId)}"]`).forEach(group => {
    group.classList.toggle('is-expanded', expanded);
    const childrenWrap = group.querySelector(':scope > .branch-children');
    if (childrenWrap) childrenWrap.toggleAttribute('inert', !expanded);

    const btn = group.querySelector(`[data-act="toggle-sub"][data-id="${CSS.escape(parentId)}"]`);
    if (btn) {
      btn.setAttribute('aria-expanded', String(expanded));
      btn.classList.toggle('has-next', !expanded && Boolean(nextInfo));
      btn.classList.toggle('is-done', !expanded && isDone);
      const actionLabel = expanded ? 'Recolher' : 'Expandir';
      const statusSuffix = active ? ` (${doneCount} de ${count} concluídos)` : '';
      btn.setAttribute('aria-label', `${actionLabel} ${count} ${word} de ${name}${statusSuffix}`);
      btn.title = expanded ? 'Recolher subprompts' : `Expandir ${count} ${word}${statusSuffix}`;
    }
  });
}

function toggleBranch(parentId) {
  if (!parentId || state.query.trim()) return;
  const willExpand = !ui.expandedIds.has(parentId);
  if (willExpand) ui.expandedIds.add(parentId);
  else ui.expandedIds.delete(parentId);

  applyBranchDomState(parentId, willExpand);
  saveExpandedSession();

  const { mains, childrenMap } = resolveHierarchy(state.models);
  syncToggleAllBtn(getVisibleParentIdsWithSubs(mains, childrenMap));
  haptic(10);
}

$('#toggleAllSubsBtn')?.addEventListener('click', () => {
  if (state.query.trim()) return;
  const { mains, childrenMap } = resolveHierarchy(state.models);
  const parentIds = getVisibleParentIdsWithSubs(mains, childrenMap);
  if (!parentIds.length) return;

  const willExpandAll = !parentIds.every(id => ui.expandedIds.has(id));
  if (willExpandAll) parentIds.forEach(id => ui.expandedIds.add(id));
  else parentIds.forEach(id => ui.expandedIds.delete(id));

  parentIds.forEach(id => applyBranchDomState(id, willExpandAll));
  saveExpandedSession();
  syncToggleAllBtn(parentIds);
  haptic(10);
});

/* ---------- Renderização da Lista Principal ---------- */
function renderItemHtml(m, opts = {}) {
  const {
    tag = 'li',
    isSub = false, parentId = null, parentName = '', stepIdx = null, stepTotal = 0,
    isNextStep = false, wasCopied = false,
    ctxOnly = false, keyPrefix = 'tree', childCount = 0, canReorder = false,
    isExpanded = false, toggleDisabled = false,
    hasNextHidden = false, isDoneHidden = false, subPillText = ''
  } = opts;

  const n = m._fields ? m._fields.length : fieldsOf(m.body).length;
  const syncDot = m.pending ? `<span class="sync-dot" title="Sincronizando com a nuvem…"></span>` : '';
  const badge = n > 0
    ? `<span class="meta-tag" title="${n} ${n === 1 ? 'campo variável' : 'campos variáveis'}">${n} ${n === 1 ? 'campo' : 'campos'}</span>`
    : '';
  const originTag = parentName ? `<span class="sub-origin">↳ ${esc(parentName)}</span>` : '';
  const nextBadge = isNextStep ? `<span class="next-pill">Próximo passo</span>` : '';
  const stepIndicator = isSub && stepIdx !== null
    ? `<span class="step-num" title="Etapa ${stepIdx + 1} da sequência">${stepIdx + 1}</span>`
    : (isSub ? I.sub : '');

  const metaParts = [nextBadge, badge, originTag].filter(Boolean);
  const metaRowHtml = metaParts.length
    ? `<span class="item-meta-row">${metaParts.join('')}</span>`
    : '';

  const rowKey = `${keyPrefix}:${m.id}`;
  const isFlash = ui.flashIds.has(m.id);
  const isDirect = n === 0;
  const visual = !isSub ? resolveModelVisual(m.name) : null;
  const displayName = visual ? visual.cleanName : m.name;
  const modelIconHtml = visual
    ? `<span class="model-ic tone-${visual.tone}" aria-hidden="true">${MODEL_ICONS[visual.icon]}</span>`
    : '';

  const favBtn = `<button class="fav-btn ${m.fav ? 'on' : ''}" type="button" data-act="fav" data-id="${m.id}" aria-label="${m.fav ? 'Remover dos favoritos' : 'Favoritar'} ${esc(m.name)}" title="${m.fav ? 'Favorito (clique para remover)' : 'Fixar nos favoritos'}">${I.star}</button>`;

  const word = childCount === 1 ? 'subprompt' : 'subprompts';
  const pillLabel = subPillText || String(childCount);
  const subToggleBtn = (!isSub && childCount > 0)
    ? `<button class="sub-toggle ${hasNextHidden ? 'has-next' : ''} ${isDoneHidden ? 'is-done' : ''}" type="button" data-act="toggle-sub" data-id="${m.id}" aria-expanded="${isExpanded}" aria-controls="subs-${m.id}" ${toggleDisabled ? 'disabled aria-disabled="true"' : ''} aria-label="${toggleDisabled ? `${childCount} ${word} exibidos na busca` : `${isExpanded ? 'Recolher' : 'Expandir'} ${childCount} ${word} de ${esc(m.name)}`}" title="${toggleDisabled ? 'Subprompts exibidos automaticamente na busca' : (isExpanded ? 'Recolher subprompts' : `Expandir ${childCount} ${word}`)}">${I.layers}<span class="sub-count">${esc(pillLabel)}</span>${I.chevDown}</button>`
    : '';

  const playAria = isDirect
    ? `Executar diretamente: ${esc(m.name)}`
    : `Abrir campos de: ${esc(m.name)}`;
  const playTitle = isDirect
    ? (childCount > 0
        ? 'Copiar em 1-Clique e iniciar sequência (Shift+Clique para abrir painel)'
        : 'Copiar em 1-Clique (Shift+Clique para abrir painel)')
    : `Preencher ${n} ${n === 1 ? 'campo' : 'campos'} e copiar`;
  const playIcon = isFlash ? I.check : (isDirect ? I.bolt : I.play);
  const playBtn = `<button class="play-btn ${isDirect ? 'direct' : ''} ${isFlash ? 'is-copied' : ''}" type="button" data-act="play" data-id="${m.id}" data-direct="${isDirect ? '1' : '0'}" ${parentId ? `data-parent="${parentId}"` : ''} aria-label="${playAria}" title="${playTitle}">${playIcon}</button>`;

  const orderBtns = (isSub && canReorder && stepTotal > 1)
    ? `<span class="ord-grp">
        <button class="ib ord" type="button" data-act="sub-up" data-parent="${parentId}" data-id="${m.id}" ${stepIdx === 0 ? 'disabled' : ''} aria-label="Mover ${esc(m.name)} para cima" title="Mover para cima">↑</button>
        <button class="ib ord" type="button" data-act="sub-down" data-parent="${parentId}" data-id="${m.id}" ${stepIdx === stepTotal - 1 ? 'disabled' : ''} aria-label="Mover ${esc(m.name)} para baixo" title="Mover para baixo">↓</button>
      </span>`
    : '';

  const branchBtn = !isSub
    ? `<button class="ib branch" type="button" data-act="sub-new" data-id="${m.id}" aria-label="Criar subprompt para ${esc(m.name)}" title="Criar subprompt vinculado">${I.branch}</button>`
    : '';

  const warnText = childCount > 0 ? `<span class="warn-sub">${childCount} sub${childCount > 1 ? 's' : ''} virar${childCount > 1 ? 'ão' : 'á'} principal</span>` : '';
  const acts = state.confirmKey === rowKey
    ? `<div class="confirm">${warnText}<button class="yes" type="button" data-act="del-yes" data-id="${m.id}">Excluir</button><button class="no" type="button" data-act="del-no">Não</button></div>`
    : `<div class="acts">${orderBtns}${branchBtn}<button class="ib" type="button" data-act="edit" data-id="${m.id}" aria-label="Editar ${esc(m.name)}" title="Editar">${I.edit}</button><button class="ib del" type="button" data-act="del" data-id="${m.id}" data-key="${rowKey}" aria-label="Excluir ${esc(m.name)}" title="Excluir">${I.trash}</button></div>`;

  return `<${tag} class="item ${isSub ? 'is-sub' : ''} ${ctxOnly ? 'ctx-only' : ''} ${m.id === state.current ? 'active' : ''} ${wasCopied ? 'was-copied' : ''} ${isFlash ? 'just-copied-flash' : ''} ${isNextStep ? 'is-next-step' : ''}" data-flip-id="${rowKey}" data-item-id="${m.id}" style="--stagger-i:${stepIdx ?? 0}">
    ${favBtn}
    <button class="open" type="button" data-act="open" data-id="${m.id}" ${parentId ? `data-parent="${parentId}"` : ''} title="Abrir ${esc(m.name)}">
      ${modelIconHtml}
      <span class="item-body"><span class="item-title-row">${syncDot}${stepIndicator}<span class="n">${esc(displayName)}</span></span>${metaRowHtml}</span>
    </button>
    ${subToggleBtn}
    ${acts}
    ${playBtn}
  </${tag}>`;
}

function renderList() {
  const q = norm(state.query.trim());
  const isSearch = Boolean(q);
  const { byId, effParentId, mains, childrenMap } = resolveHierarchy(state.models);
  const subCount = state.models.length - mains.length;
  const isSignedIn = Boolean(state.user);

  const countEl = $('#count');
  const orgEl = $('#orgBtn');
  const searchRow = $('#searchRow');
  if (countEl) {
    countEl.hidden = !isSignedIn;
    if (subCount > 0) {
      const unit = subCount > 1 ? 'subs' : 'sub';
      const fullLabel = `${mains.length} ${mains.length === 1 ? 'modelo principal' : 'modelos principais'} e ${subCount} ${subCount === 1 ? 'subprompt' : 'subprompts'}`;
      countEl.innerHTML =
        `<span class="count-part" aria-hidden="true">${I.doc}<span>${mains.length}</span></span>` +
        `<span class="count-sep" aria-hidden="true">·</span>` +
        `<span class="count-part count-part-sub" aria-hidden="true">${I.layers}<span>${subCount}</span><span class="count-unit"> ${unit}</span></span>` +
        `<span class="sr-only">${esc(fullLabel)}</span>`;
      countEl.title = fullLabel;
      countEl.setAttribute('aria-label', fullLabel);
    } else {
      const fullLabel = `${state.models.length} ${state.models.length === 1 ? 'modelo salvo' : 'modelos salvos'}`;
      countEl.innerHTML =
        `<span class="count-part" aria-hidden="true">${I.doc}<span>${state.models.length}</span></span>` +
        `<span class="sr-only">${esc(fullLabel)}</span>`;
      countEl.title = fullLabel;
      countEl.setAttribute('aria-label', fullLabel);
    }
  }
  if (orgEl) orgEl.hidden = !isSignedIn || !state.models.length;
  if (searchRow) searchRow.hidden = !isSignedIn;
  syncFilterBar();
  syncClearSearchBtn();
  syncToggleAllBtn(getVisibleParentIdsWithSubs(mains, childrenMap));

  const ul = $('#list');
  if (!state.authReady || (state.user && !state.loaded)) {
    ul.setAttribute('aria-busy', 'true');
    ul.innerHTML = renderSkeletonList(5);
    return;
  }
  ul.removeAttribute('aria-busy');

  if (!state.user) {
    ul.innerHTML = renderEmptyState({
      icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
      title: 'Acesse sua biblioteca',
      desc: 'Entre na sua conta para sincronizar e executar seus modelos e subprompts.',
      ctaAct: 'login',
      ctaLabel: 'Entrar na conta'
    });
    return;
  }
  if (!state.models.length) {
    ul.innerHTML = renderEmptyState({
      icon: I.plus,
      title: 'Nenhum modelo salvo ainda',
      desc: 'Crie seu primeiro modelo com variáveis {{campo}} ou copie em 1 clique.',
      ctaAct: 'new',
      ctaLabel: '+ Criar primeiro modelo'
    });
    return;
  }

  const renderBranch = (main, keyPrefix = 'tree', filterSubs = null, mainCtxOnly = false) => {
    const allSubs = childrenMap.get(main.id) || [];
    const subsToRender = filterSubs || allSubs;
    const { rSet, active, doneCount, nextInfo, isDone } = getRoutineStats(main.id, allSubs);
    const rootCopied = Boolean(allSubs.length > 0 && rSet && rSet.has('ROOT'));

    if (!subsToRender.length) {
      return renderItemHtml(main, {
        tag: 'li',
        isSub: false,
        ctxOnly: mainCtxOnly,
        keyPrefix,
        childCount: 0,
        wasCopied: rootCopied
      });
    }

    const isExpanded = isSearch || ui.expandedIds.has(main.id);
    const hasNextHidden = Boolean(!isExpanded && nextInfo);
    const isDoneHidden = Boolean(!isExpanded && isDone);
    const subPillText = isSearch && filterSubs
      ? `${subsToRender.length}/${allSubs.length}`
      : (active ? `${doneCount}/${allSubs.length}` : String(allSubs.length));

    const mainHtml = renderItemHtml(main, {
      tag: 'div',
      isSub: false,
      ctxOnly: mainCtxOnly,
      keyPrefix,
      childCount: allSubs.length,
      wasCopied: rootCopied,
      isExpanded,
      toggleDisabled: isSearch,
      hasNextHidden,
      isDoneHidden,
      subPillText
    });

    const routineBarHtml = active
      ? `<li class="routine-bar ${isDone ? 'is-done' : ''}">
          <span class="routine-meta">${isDone
            ? `Rotina concluída (${doneCount}/${allSubs.length})`
            : `Rotina: ${doneCount} de ${allSubs.length} ${allSubs.length === 1 ? 'etapa' : 'etapas'}`}</span>
          <button class="reset-seq-btn" type="button" data-act="reset-seq" data-id="${main.id}" title="Reiniciar progresso da sequência">↺ Reiniciar</button>
        </li>`
      : '';

    const subsHtml = subsToRender.map(s => {
      const realIdx = allSubs.findIndex(x => x.id === s.id);
      const stepCopied = Boolean(rSet && rSet.has(s.id));
      const isNext = Boolean(nextInfo && nextInfo.sub.id === s.id);
      return renderItemHtml(s, {
        tag: 'li',
        isSub: true,
        parentId: main.id,
        stepIdx: realIdx,
        stepTotal: allSubs.length,
        isNextStep: isNext,
        wasCopied: stepCopied,
        keyPrefix,
        canReorder: !filterSubs
      });
    }).join('');

    return `<li class="branch-group ${isExpanded ? 'is-expanded' : ''}" data-parent-id="${main.id}">
      ${mainHtml}
      <div class="branch-children" id="subs-${main.id}" ${isExpanded ? '' : 'inert'}>
        <ul class="branch-children-inner">
          ${routineBarHtml}
          ${subsHtml}
        </ul>
      </div>
    </li>`;
  };

  const renderPinnedSub = (s) => {
    const pid = effParentId(s);
    const pName = (pid && byId.get(pid)?.name) || '';
    const allSubs = (pid && childrenMap.get(pid)) || [];
    const realIdx = allSubs.findIndex(x => x.id === s.id);
    const rSet = pid ? getRoutineSet(pid) : null;
    const nextInfo = pid ? getNextSubPrompt(pid, allSubs) : null;
    return renderItemHtml(s, {
      tag: 'li',
      isSub: true,
      parentId: pid,
      parentName: pName,
      stepIdx: realIdx !== -1 ? realIdx : null,
      stepTotal: allSubs.length,
      isNextStep: Boolean(nextInfo && nextInfo.sub.id === s.id),
      wasCopied: Boolean(rSet && rSet.has(s.id)),
      keyPrefix: 'fav-sub',
      canReorder: false
    });
  };

  let html = '';
  if (q) {
    const groups = [];
    mains.forEach(main => {
      const subs = childrenMap.get(main.id) || [];
      if (ui.filter === 'subs' && !subs.length) return;
      if (ui.filter === 'fav') {
        const mainHit = main.fav && main._normAll.includes(q);
        const matchingSubs = subs.filter(s => (main.fav || s.fav) && s._normAll.includes(q));
        if (mainHit) groups.push({ main, mainCtxOnly: false, subs: null });
        else if (matchingSubs.length > 0) groups.push({ main, mainCtxOnly: !main.fav, subs: matchingSubs });
        return;
      }
      const mainHit = main._normAll.includes(q);
      const matchingSubs = subs.filter(s => s._normAll.includes(q));
      if (mainHit) groups.push({ main, mainCtxOnly: false, subs: null });
      else if (matchingSubs.length > 0) groups.push({ main, mainCtxOnly: true, subs: matchingSubs });
    });

    if (!groups.length) {
      ul.innerHTML = renderEmptyState({
        icon: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
        title: 'Nenhum resultado encontrado',
        desc: `Nenhum modelo ou subprompt corresponde a “${state.query.trim()}”.`,
        ctaAct: 'clear-search',
        ctaLabel: 'Limpar busca'
      });
      return;
    }
    html = groups.map(g => renderBranch(g.main, 'search', g.subs, g.mainCtxOnly)).join('');
  } else if (ui.filter === 'fav') {
    const favMains = mains.filter(m => m.fav);
    const pinnedSubShortcuts = state.models.filter(m => {
      const pid = effParentId(m);
      return pid && m.fav && !byId.get(pid)?.fav;
    }).sort((a, b) => collator.compare(a.name, b.name));

    if (!favMains.length && !pinnedSubShortcuts.length) {
      ul.innerHTML = renderEmptyState({
        icon: I.star,
        title: 'Nenhum favorito ainda',
        desc: 'Toque na estrela de qualquer modelo ou subprompt para fixá-lo aqui.',
        ctaAct: 'reset-filter',
        ctaLabel: 'Ver todos os modelos'
      });
      return;
    }
    html += `<li class="list-sec">${I.star}Fixados nos Favoritos</li>`;
    html += favMains.map(m => renderBranch(m, 'fav')).join('');
    html += pinnedSubShortcuts.map(renderPinnedSub).join('');
  } else if (ui.filter === 'subs') {
    const subMains = mains.filter(m => (childrenMap.get(m.id) || []).length > 0);
    if (!subMains.length) {
      ul.innerHTML = renderEmptyState({
        icon: I.branch,
        title: 'Nenhuma rotina com subprompts',
        desc: 'Crie subprompts vinculados a um modelo principal para montar sequências em etapas.',
        ctaAct: 'reset-filter',
        ctaLabel: 'Ver todos os modelos'
      });
      return;
    }
    const favSubMains = subMains.filter(m => m.fav);
    const regSubMains = subMains.filter(m => !m.fav);
    if (favSubMains.length) {
      html += `<li class="list-sec">${I.star}Fixados nos Favoritos</li>`;
      html += favSubMains.map(m => renderBranch(m, 'fav')).join('');
      if (regSubMains.length) html += `<li class="list-sec">Modelos com subprompts</li>`;
    }
    html += regSubMains.map(m => renderBranch(m, 'tree')).join('');
  } else {
    const favMains = mains.filter(m => m.fav);
    const regularMains = mains.filter(m => !m.fav);
    const pinnedSubShortcuts = state.models.filter(m => {
      const pid = effParentId(m);
      return pid && m.fav && !byId.get(pid)?.fav;
    }).sort((a, b) => collator.compare(a.name, b.name));

    if (favMains.length || pinnedSubShortcuts.length) {
      html += `<li class="list-sec">${I.star}Fixados nos Favoritos</li>`;
      html += favMains.map(m => renderBranch(m, 'fav')).join('');
      html += pinnedSubShortcuts.map(renderPinnedSub).join('');
      if (regularMains.length) html += `<li class="list-sec">Modelos</li>`;
    }
    html += regularMains.map(m => renderBranch(m, 'tree')).join('');
  }

  ul.innerHTML = html;
}

$('#list').addEventListener('click', async e => {
  const emptyBtn = e.target.closest('[data-empty-act]');
  if (emptyBtn) {
    const eAct = emptyBtn.dataset.emptyAct;
    if (eAct === 'login') openPop();
    else if (eAct === 'new') { rememberFocus(emptyBtn); openEditor(null); renderList(); }
    else if (eAct === 'clear-search') {
      const qEl = $('#q');
      if (qEl) { qEl.value = ''; qEl.focus(); }
      state.query = '';
      renderList();
    } else if (eAct === 'reset-filter') {
      ui.filter = 'all';
      syncFilterBar();
      renderList();
      triggerListFilterMotion();
    }
    return;
  }

  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.dataset.id, act = b.dataset.act;

  if (act === 'toggle-sub') { toggleBranch(id); return; }
  if (act === 'open') { openModelPanel(id, b.dataset.parent || null, b); }
  if (act === 'play') { handlePlay(id, e, b.dataset.parent || null, b); }
  if (act === 'reset-seq') { resetRoutineProgress(id); }
  if (act === 'sub-up') { moveSubOrder(b.dataset.parent, id, -1); }
  if (act === 'sub-down') { moveSubOrder(b.dataset.parent, id, 1); }
  if (act === 'fav') {
    const m = state.models.find(x => x.id === id);
    if (!m) return;
    const nextFav = !m.fav;
    m.fav = nextFav;
    animateListFlip(() => { renderList(); });
    if (nextFav && !reducedMotionMQ.matches) {
      const starBtn = $('#list')?.querySelector(`.fav-btn[data-id="${CSS.escape(id)}"]`);
      if (starBtn) {
        starBtn.classList.add('is-popping');
        setTimeout(() => starBtn.classList.remove('is-popping'), 300);
      }
    }
    toggleFavPrompt(state.user.uid, id, nextFav).catch(err => {
      const cur = state.models.find(x => x.id === id);
      if (cur && cur.fav === nextFav) {
        cur.fav = !nextFav;
        animateListFlip(() => { renderList(); });
      }
      toast(saveMessage(err), '', { tone: 'error' });
    });
    toast(nextFav ? `“${m.name}” fixado nos favoritos` : 'Removido dos favoritos', I.star);
  }
  if (act === 'sub-new') {
    const goSubNew = () => {
      rememberFocus(b);
      state.confirmKey = null;
      openEditor(null, null, id);
      renderList();
    };
    if (state.mode === 'edit' && !leaveEdit(goSubNew)) return;
    goSubNew();
  }
  if (act === 'edit') {
    const goEdit = () => {
      rememberFocus(b);
      state.current = id; state.confirmKey = null;
      openEditor(id);
      renderList();
    };
    if (state.mode === 'edit' && !leaveEdit(goEdit)) return;
    goEdit();
  }
  if (act === 'del') {
    clearTimeout(state._ct);
    state.confirmKey = b.dataset.key || `tree:${id}`;
    renderList();
  }
  if (act === 'del-no') {
    clearTimeout(state._ct);
    state.confirmKey = null;
    renderList();
  }
  if (act === 'del-yes') {
    clearTimeout(state._ct);
    state.confirmKey = null;
    const target = state.models.find(m => m.id === id);
    const name = target?.name || 'Modelo';
    const childIds = state.models.filter(m => m.parentId === id).map(m => m.id);
    if (state.current === id) { state.current = null; state.mode = 'list'; }
    delete state.values[id];
    delete ui.peekOpenById[id];
    ui.routineProgress.delete(id);
    ui.expandedIds.delete(id);
    saveRoutineSession();
    saveExpandedSession();
    deletePromptWithChildren(state.user.uid, id, childIds).catch(err => {
      console.error(err); toast(deleteMessage(err), '', { tone: 'error' });
    });
    const promotedTxt = childIds.length === 1
      ? '1 subprompt promovido'
      : `${childIds.length} subprompts promovidos`;
    toast(childIds.length ? `“${name}” excluído · ${promotedTxt}` : `“${name}” excluído`, I.trash);
    renderList(); renderMain();
  }
});

$('#q').addEventListener('input', e => {
  state.query = e.target.value;
  syncClearSearchBtn();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderList, 90);
});

$('#clearQ')?.addEventListener('click', () => {
  const qEl = $('#q');
  if (!qEl) return;
  qEl.value = '';
  state.query = '';
  syncClearSearchBtn();
  renderList();
  qEl.focus();
});

/* ---------- Painel Modal Sob Demanda (Visualização/Preenchimento e Editor) ---------- */
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

let peekTimer = null;

function formatPeekHtml(body, vals, useMarkdown = false){
  if (useMarkdown) {
    return renderMarkdown(body, { fieldRe: FIELD_RE, values: vals });
  }
  let html = '', last = 0;
  for (const mt of body.matchAll(FIELD_RE)){
    html += esc(body.slice(last, mt.index));
    const v = (vals[mt[1]] || '').trim();
    html += `<mark>${esc(v || mt[0])}</mark>`;
    last = mt.index + mt[0].length;
  }
  return html + esc(body.slice(last));
}

function renderMain(){
  clearTimeout(peekTimer);
  syncPanelVisibility();
  const body = $('#body');
  const m = state.models.find(x => x.id === state.current);

  if(state.mode === 'use' && m){
    const { byId, effParentId } = resolveHierarchy(state.models);
    const pid = effParentId(m);
    const parentModel = pid ? byId.get(pid) : null;
    const fields = m._fields || fieldsOf(m.body);
    const hasMd = detectMarkdown(m.body).isMarkdown;

    $('#title').textContent = m.name;
    $('#meta').textContent = fields.length
      ? `${fields.length} ${fields.length===1?'campo':'campos'}`
      : 'Sem campos variáveis';

    const vals = state.values[m.id] || (state.values[m.id] = {});
    const parentVals = parentModel ? (state.values[parentModel.id] || {}) : {};
    // Exibe o botão apenas quando há campos em comum vazios no subprompt e preenchidos no principal
    const canPullFromParent = parentModel && fields.some(f => (parentVals[f] || '').trim() && !(vals[f] || '').trim());

    const ctxBarHtml = parentModel
      ? `<div class="ctx-bar">
          <button type="button" class="parent-pill" id="goParentBtn" title="Abrir prompt principal">${I.sub}Subprompt de: <strong>${esc(parentModel.name)}</strong></button>
          ${canPullFromParent ? `<button type="button" class="inherit-btn" id="pullParentValsBtn" title="Preencher campos em comum vazios com os dados do prompt principal">${I.field}Reaproveitar dados do principal</button>` : ''}
        </div>`
      : '';

    const isPeekOpen = !fields.length || !!ui.peekOpenById[m.id];
    const slotsHtml = fields.map((f, i) => {
      const fid = `slot-f-${i}`;
      return `<div class="slot">
        <label for="${fid}">${I.field}${esc(f)}</label>
        <textarea id="${fid}" data-f="${esc(f)}" rows="2" placeholder="Preencha ${esc(f)}…">${esc(vals[f]||'')}</textarea>
      </div>`;
    }).join('');

    body.innerHTML = `<div class="view use-minimal">
      ${ctxBarHtml}
      ${slotsHtml}
      <details class="peek" id="peekBox" ${isPeekOpen ? 'open' : ''}>
        <summary>Ver texto do prompt</summary>
        <div class="${hasMd ? 'md-preview' : 'doc'}" id="peekDoc" aria-live="off">${isPeekOpen ? formatPeekHtml(m.body, vals, hasMd) : ''}</div>
      </details>
    </div>`;

    const refreshPeek = (immediate = false) => {
      const peekBox = $('#peekBox');
      const peekDoc = $('#peekDoc');
      if (!peekBox?.open || !peekDoc) return;
      const paint = () => {
        if ($('#peekBox')?.open && $('#peekDoc')) {
          $('#peekDoc').innerHTML = formatPeekHtml(m.body, vals, hasMd);
        }
      };
      clearTimeout(peekTimer);
      // Debounce leve apenas em prompts extensos para manter a digitação nos campos fluida
      if (immediate || !hasMd || m.body.length < 4000) paint();
      else peekTimer = setTimeout(paint, 120);
    };

    body.querySelectorAll('.slot textarea').forEach(ta => {
      grow(ta);
      ta.addEventListener('input', () => {
        vals[ta.dataset.f] = ta.value;
        ta.closest('.slot')?.classList.remove('empty-warn');
        ta.removeAttribute('aria-invalid');
        grow(ta);
        refreshPeek();
      });
    });

    const first = body.querySelector('.slot textarea');
    if (first && !matchMedia('(hover:none)').matches) {
      first.focus({ preventScroll: true });
    } else {
      $('#panel')?.focus({ preventScroll: true });
    }

    $('#goParentBtn')?.addEventListener('click', () => {
      state.current = parentModel.id;
      state.execParentId = parentModel.id;
      state.mode = 'use';
      renderList(); renderMain();
    });

    $('#pullParentValsBtn')?.addEventListener('click', () => {
      fields.forEach(f => {
        if (!(vals[f] || '').trim() && (parentVals[f] || '').trim()) {
          vals[f] = parentVals[f];
        }
      });
      renderMain();
      toast('Campos preenchidos a partir do principal', I.check);
    });

    const peekBox = $('#peekBox');
    peekBox?.addEventListener('toggle', () => {
      ui.peekOpenById[m.id] = peekBox.open;
      if (peekBox.open) refreshPeek(true);
    });
  }
  renderDock();

  // Reapresenta o aviso de nova versão assim que o usuário volta à lista
  if (updatePending && state.mode === 'list') {
    updatePending = false;
    setTimeout(offerUpdate, 2800);
  }
}

function grow(ta){ ta.style.height='auto'; ta.style.height=ta.scrollHeight+'px'; }

/* ---------- Editor com Reordenação de Subprompts e Recuperação Offline ---------- */
const toolsIdle=`<button class="tbtn" id="addField" type="button" title="Inserir campo de texto livre na posição do cursor">${I.field}Inserir campo</button><span class="hint">Posicione o cursor ou selecione um trecho para transformá-lo em campo</span>`;

function bindAddFieldBtn(){
  const btn=$('#addField');
  if(!btn) return;
  btn.addEventListener('pointerdown', e=>{
    const ta=$('#ta');
    if(ta && document.activeElement===ta){
      savedRange={s:ta.selectionStart, e:ta.selectionEnd};
    }
    e.preventDefault();
  });
  btn.addEventListener('click', askFieldName);
}

function insertAt(ta, text, s, e){
  ta.focus();
  ta.setSelectionRange(s, e);
  let ok = false;
  try { ok = document.execCommand && document.execCommand('insertText', false, text); } catch (_) { ok = false; }
  if(!ok){
    ta.setRangeText(text, s, e, 'end');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function renderDraftSubOrderList() {
  const box = $('#subOrderBox');
  if (!box || !draft) return;
  if (draft.parentId || !draft.subOrderIds.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  const byId = new Map(state.models.map(m => [m.id, m]));
  box.innerHTML = `<span class="lbl">Sequência de Subprompts vinculados (${draft.subOrderIds.length})</span>
    <div class="sub-order-list">
      ${draft.subOrderIds.map((sid, idx) => {
        const sub = byId.get(sid);
        if (!sub) return '';
        return `<div class="sub-order-item">
          <span class="step-num">${idx + 1}</span>
          <span class="name">${esc(sub.name)}</span>
          <span class="ord-grp">
            <button type="button" class="ib ord" data-sub-move="-1" data-idx="${idx}" ${idx===0?'disabled':''} aria-label="Mover ${esc(sub.name)} para cima" title="Mover para cima">↑</button>
            <button type="button" class="ib ord" data-sub-move="1" data-idx="${idx}" ${idx===draft.subOrderIds.length-1?'disabled':''} aria-label="Mover ${esc(sub.name)} para baixo" title="Mover para baixo">↓</button>
          </span>
        </div>`;
      }).join('')}
    </div>`;

  box.querySelectorAll('[data-sub-move]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const dir = Number(btn.dataset.subMove);
      const target = idx + dir;
      if (target < 0 || target >= draft.subOrderIds.length) return;
      const [moved] = draft.subOrderIds.splice(idx, 1);
      draft.subOrderIds.splice(target, 0, moved);
      renderDraftSubOrderList();
    });
  });
}

function updateMarkdownPreview(immediate = false) {
  if (!draft || draft.view === 'edit') return;
  const run = () => {
    const pv = $('#mdPreview');
    if (!pv || !draft) return;
    pv.innerHTML = renderMarkdown(draft.body, { fieldRe: FIELD_RE });
  };
  clearTimeout(previewTimer);
  if (immediate || (draft.body?.length || 0) < 4000) run();
  else previewTimer = setTimeout(run, 120);
}

function setEditorView(view, { focus = true, remember = true } = {}) {
  if (!draft) return;
  const resolved = view === 'split' && !canSplitEditor() ? 'preview' : view;
  draft.view = resolved;
  if (remember) saveEditorView(resolved);

  const box = $('#editorBox');
  const editPane = $('#editPane');
  const preview = $('#mdPreview');
  const panel = $('#panel');

  if (box) box.dataset.view = resolved;
  if (panel) panel.classList.toggle('panel-wide', resolved === 'split');
  if (editPane) editPane.hidden = resolved === 'preview';
  if (preview) preview.hidden = resolved === 'edit';

  document.querySelectorAll('[data-ed-view]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.edView === resolved));
  });

  if (resolved !== 'edit') {
    updateMarkdownPreview(true);
  } else if (focus && !matchMedia('(hover:none)').matches) {
    $('#ta')?.focus({ preventScroll: true });
  }
}

function applySmartMarkdownView(wasEmpty) {
  if (!draft || draft.view !== 'edit') {
    updateMarkdownPreview(true);
    return;
  }
  if (readSavedEditorView() === 'edit') return; // Respeita escolha manual de ficar só no texto
  if (canSplitEditor()) setEditorView('split', { focus: false, remember: false });
  else if (wasEmpty) setEditorView('preview', { focus: false, remember: false });
}

function applySnapshotReplacement(snap, doneMsg, expandIfStrong = false) {
  const ta = $('#ta');
  if (!ta || !draft || pasteActionSnapshot !== snap) return;
  if (ta.value.slice(snap.start, snap.end) !== snap.expected) {
    toast('O texto já foi alterado; use Ctrl+Z para desfazer.');
    pasteActionSnapshot = null;
    return;
  }
  pasteActionSnapshot = null;
  insertAt(ta, snap.replacement, snap.start, snap.end);
  syncEditor({ immediate: true });
  if (expandIfStrong && detectMarkdown(snap.replacement).isStrong) {
    applySmartMarkdownView(snap.wasEmpty);
  }
  toast(doneMsg, I.check);
}

function handleEditorPaste(e) {
  const ta = $('#ta');
  if (!ta || !draft || !e.clipboardData) return;

  // Respeita Ctrl/⌘+Shift+V e Cmd+Option+Shift+V (macOS) com janela temporal efêmera
  const forcePlain = performance.now() <= plainPasteUntil;
  plainPasteUntil = 0;
  pasteActionSnapshot = null;
  if (forcePlain) return;

  const plain = e.clipboardData.getData('text/plain') || '';
  const normPlain = plain.replace(/\r\n?/g, '\n'); // Compatível com \r\n no Windows
  const html = e.clipboardData.getData('text/html') || '';
  const wasEmpty = !ta.value.trim();

  // Nível 1: text/plain já contém Markdown → preserva colagem nativa; só expande view se isStrong
  const pastedMd = detectMarkdown(normPlain);
  if (pastedMd.isMarkdown) {
    if (pastedMd.isStrong) {
      requestAnimationFrame(() => {
        if (!draft) return;
        applySmartMarkdownView(wasEmpty);
        toast('Formatação Markdown identificada', I.check);
      });
    }
    return;
  }

  if (!html) return;
  const htmlKind = classifyHtmlPaste(html);
  if (htmlKind === 'none') return;

  const converted = htmlToMarkdown(html);
  const convertedMd = detectMarkdown(converted);
  if (!converted || converted === normPlain.trim() || !convertedMd.isMarkdown) return;

  // Nível 2: HTML com estrutura de bloco (títulos, listas, tabelas, código, citações) → converte + Desfazer
  if (htmlKind === 'block') {
    e.preventDefault();
    const start = ta.selectionStart;
    insertAt(ta, converted, start, ta.selectionEnd);
    syncEditor({ immediate: true });
    if (convertedMd.isStrong) applySmartMarkdownView(wasEmpty);

    const snap = {
      start,
      end: start + converted.length,
      expected: converted,
      replacement: normPlain,
      wasEmpty
    };
    pasteActionSnapshot = snap;
    toast('Formatação convertida para Markdown', I.check, {
      duration: 6000,
      action: {
        label: 'Desfazer',
        onClick: () => applySnapshotReplacement(snap, 'Colagem revertida para texto simples')
      }
    });
    return;
  }

  // Nível 3: HTML apenas com marcação inline (Word/PJe) → cola texto limpo + oferta opt-in
  if (htmlKind === 'inline') {
    const start = ta.selectionStart;
    requestAnimationFrame(() => {
      if (!ta || !draft) return;
      if (ta.value.slice(start, start + normPlain.length) !== normPlain) return;
      const snap = {
        start,
        end: start + normPlain.length,
        expected: normPlain,
        replacement: converted,
        wasEmpty
      };
      pasteActionSnapshot = snap;
      toast('Texto colado sem formatação', '', {
        duration: 6000,
        action: {
          label: 'Converter formatação',
          onClick: () => applySnapshotReplacement(snap, 'Formatação convertida para Markdown', true)
        }
      });
    });
  }
}

function openEditor(id, recovered = null, defaultParentId = null){
  if(!state.user){ openPop(); toast('Entre para criar modelos.'); return; }
  const m = id ? state.models.find(x => x.id === id) : null;
  const src = recovered || m;
  const isNew = recovered ? recovered.isNew : !m;

  const { mains, childrenMap } = resolveHierarchy(state.models);
  const rawParentId = recovered !== null
    ? (recovered.parentId || null)
    : (m ? (m.parentId || null) : (defaultParentId || null));

  const existingChildren = id ? (childrenMap.get(id) || []) : [];
  const initialSubOrderIds = recovered?.initialSubOrderIds || existingChildren.map(c => c.id);
  const currentSubOrderIds = recovered?.subOrderIds || [...initialSubOrderIds];

  const orig = recovered
    ? recovered.orig
    : JSON.stringify([src?.name || '', src?.body || '', rawParentId, initialSubOrderIds]);

  const eligibleParents = mains.filter(x => x.id !== id);

  lastChipsSig = null;
  pasteActionSnapshot = null;
  draft = {
    id: recovered?.id || m?.id || newPromptId(state.user.uid),
    name: src?.name || '',
    body: src?.body || '',
    parentId: rawParentId,
    _origParentId: m ? (m.parentId || null) : null,
    order: m ? m.order : null,
    subOrderIds: currentSubOrderIds,
    _initialSubOrderIds: initialSubOrderIds,
    view: 'edit',
    isNew,
    saving: false,
    orig
  };
  state.mode = 'edit';
  syncPanelVisibility();

  const showOrphan = !!rawParentId && !eligibleParents.some(p => p.id === rawParentId);
  const orphanOpt = showOrphan
    ? `<option value="${esc(rawParentId)}" selected>(vínculo anterior indisponível)</option>`
    : '';
  const parentOpts =
    `<option value=""${!rawParentId ? ' selected' : ''}>Nenhum — prompt principal</option>` +
    orphanOpt +
    eligibleParents.map(p =>
      `<option value="${esc(p.id)}"${p.id === rawParentId ? ' selected' : ''}>${esc(p.name)}</option>`
    ).join('');

  draft._childIds = existingChildren.map(c => c.id);
  draft._parentNames = new Map(eligibleParents.map(p => [p.id, p.name]));

  $('#title').textContent = isNew ? (rawParentId ? 'Novo subprompt' : 'Novo modelo') : 'Editar modelo';
  $('#body').innerHTML = `<div class="view edit">
    <div class="field-grid">
      <div class="field-row">
        <label class="lbl" for="nameIn">Nome</label>
        <input class="name-in" id="nameIn" type="text" maxlength="120" placeholder="Ex.: Resumo de acórdão" autocomplete="off">
      </div>
      <div class="field-row">
        <label class="lbl" for="parentSel">Subprompt de</label>
        <select class="parent-select" id="parentSel">${parentOpts}</select>
        <div class="reparent-note" id="reparentNote" hidden></div>
      </div>
    </div>
    <div class="field-row" id="subOrderBox" hidden></div>
    <div class="field-row">
      <span class="lbl">Texto do prompt</span>
      <div class="editor" id="editorBox" data-view="edit">
        <div class="tools" id="tools">
          <div class="tools-left" id="toolsField">${toolsIdle}</div>
          <div class="tools-right" id="toolsMd">
            <span class="md-pill" id="mdBadge" hidden>Markdown</span>
            <div class="seg" role="group" aria-label="Modo de visualização do editor">
              <button type="button" class="seg-btn" data-ed-view="edit" aria-pressed="true">Editar</button>
              <button type="button" class="seg-btn seg-split" data-ed-view="split" aria-pressed="false">Dividido</button>
              <button type="button" class="seg-btn" data-ed-view="preview" aria-pressed="false">Formatado</button>
            </div>
          </div>
        </div>
        <div class="editor-panes">
          <div class="wrap" id="editPane">
            <div class="backdrop" id="bd" aria-hidden="true"></div>
            <textarea class="ta" id="ta" spellcheck="false" placeholder="Cole o texto do prompt (Markdown é reconhecido automaticamente). Use “Inserir campo” para marcar variáveis."></textarea>
          </div>
          <div class="md-preview" id="mdPreview" role="region" aria-label="Pré-visualização formatada em Markdown" aria-live="off" hidden></div>
        </div>
      </div>
      <div class="chips" id="chips"></div>
    </div>
  </div>`;

  const ta = $('#ta'), nameIn = $('#nameIn'), sel = $('#parentSel');
  nameIn.value = draft.name;
  ta.value = draft.body;
  savedRange = { s: ta.value.length, e: ta.value.length };

  nameIn.addEventListener('input', () => {
    draft.name = nameIn.value;
    clearInvalid(nameIn);
  });
  nameIn.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); ta.focus(); }
  });
  sel.addEventListener('change', () => {
    draft.parentId = sel.value || null;
    updateReparentNote();
    renderDraftSubOrderList();
  });

  ta.addEventListener('input', () => {
    clearInvalid($('#editorBox'), ta);
    if (
      pasteActionSnapshot &&
      ta.value.slice(pasteActionSnapshot.start, pasteActionSnapshot.end) !== pasteActionSnapshot.expected
    ) {
      pasteActionSnapshot = null;
    }
    syncEditor();
  });

  ta.addEventListener('keydown', e => {
    const isV = e.code === 'KeyV' || (e.key || '').toLowerCase() === 'v';
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && isV) {
      plainPasteUntil = performance.now() + 300;
    }
  });

  ta.addEventListener('paste', handleEditorPaste);

  ta.addEventListener('scroll', () => {
    const bd = $('#bd');
    if (bd) bd.scrollTop = ta.scrollTop;
    if (draft?.view === 'split') {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = requestAnimationFrame(() => {
        const pv = $('#mdPreview');
        const maxTa = ta.scrollHeight - ta.clientHeight;
        if (pv && maxTa > 0) {
          pv.scrollTop = (ta.scrollTop / maxTa) * (pv.scrollHeight - pv.clientHeight);
        }
      });
    }
  });

  document.querySelectorAll('[data-ed-view]').forEach(btn => {
    btn.addEventListener('click', () => setEditorView(btn.dataset.edView));
  });

  bindAddFieldBtn();
  syncEditor({ immediate: true });
  updateReparentNote();
  renderDraftSubOrderList();

  // Abertura inicial: só ativa modo dividido automaticamente quando detecção for forte (isStrong)
  const initialMd = detectMarkdown(draft.body);
  const savedView = readSavedEditorView();
  let startView = 'edit';
  if (initialMd.isStrong) {
    startView = savedView || (canSplitEditor() ? 'split' : 'edit');
  }
  setEditorView(startView, { focus: false, remember: false });

  renderDock();
  // Preserva integralmente o foco original (Nome em modelos novos, textarea em edições)
  if (!matchMedia('(hover:none)').matches) {
    (isNew ? nameIn : (draft.view === 'preview' ? nameIn : ta)).focus({ preventScroll: true });
  } else {
    $('#panel')?.focus({ preventScroll: true });
  }
}

function syncEditor({ immediate = false } = {}) {
  const ta = $('#ta');
  if (!ta || !draft) return;

  // Fase 1 (Síncrona): mantém draft.body e dirty() sempre exatos antes de qualquer atalho/saída
  draft.body = ta.value;

  // Fase 2 (Unificada em rAF — roda antes da pintura do mesmo quadro no input)
  const runPaint = () => {
    if (!draft) return;

    const bd = $('#bd');
    if (bd) {
      bd.innerHTML = highlightMarkdownBackdrop(draft.body, FIELD_RE);
      bd.scrollTop = ta.scrollTop;
    }

    const mdInfo = detectMarkdown(draft.body);
    const badge = $('#mdBadge');
    if (badge) {
      badge.hidden = !mdInfo.isMarkdown;
      badge.title = mdInfo.isMarkdown
        ? `Markdown detectado: ${mdInfo.features.join(', ')}`
        : '';
    }

    const f = fieldsOf(draft.body);
    const sig = f.join('\u0000');
    if (sig !== lastChipsSig) {
      lastChipsSig = sig;
      const chipsEl = $('#chips');
      if (chipsEl) chipsEl.innerHTML = f.map(x => `<span class="chip">${esc(x)}</span>`).join('');
      const metaEl = $('#meta');
      if (metaEl) metaEl.textContent = f.length ? `${f.length} ${f.length === 1 ? 'campo' : 'campos'}` : 'Sem campos variáveis';
    }

    updateMarkdownPreview(immediate === true);
  };

  cancelAnimationFrame(syncRaf);
  if (immediate === true) runPaint();
  else syncRaf = requestAnimationFrame(runPaint);
}

function updateReparentNote() {
  const el = $('#reparentNote');
  if (!el || !draft) return;
  const n = draft._childIds.length;
  const pName = draft._parentNames.get(draft.parentId);
  let t = '';
  if (draft.parentId && !pName) t = 'O prompt principal vinculado não existe mais. Escolha outro ou deixe como principal.';
  else if (pName && n) t = `Os ${n} subprompt${n > 1 ? 's' : ''} deste modelo também passarão a ser subprompts de “${pName}”.`;
  el.textContent = t;
  el.hidden = !t;
}

function askFieldName() {
  if (draft?.view === 'preview') setEditorView(canSplitEditor() ? 'split' : 'edit', { remember: false });
  const ta = $('#ta'), tools = $('#toolsField');
  if (!ta || !tools) return;
  const len = ta.value.length;
  const r = { s: Math.min(savedRange.s, len), e: Math.min(savedRange.e, len) };
  const picked = ta.value.slice(r.s, r.e).trim();
  const useSel = !!picked && !picked.includes('\n') && picked.length <= 60;

  tools.innerHTML = `<span class="fname">{{<input id="fname" type="text" maxlength="60" placeholder="Nome do campo" autocomplete="off" value="${esc(useSel ? picked : '')}">}}</span>
    <button class="tbtn" id="fOk" type="button">${I.check}Inserir</button>
    <button class="mini" id="fNo" type="button">Cancelar</button>`;
  const input = $('#fname');
  input.focus();
  input.select();
  input.addEventListener('input', () => clearInvalid(input));

  const close = () => { tools.innerHTML = toolsIdle; bindAddFieldBtn(); };
  const cancel = () => { close(); ta.focus(); ta.setSelectionRange(r.s, r.e); };
  const confirm = () => {
    const name = input.value.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
    if (!name) {
      markInvalid(input);
      toast('Dê um nome ao campo.', '', { tone: 'error' });
      return;
    }
    close();
    insertAt(ta, `{{${name}}}`, r.s, useSel ? r.e : r.s);
    syncEditor({ immediate: true });
  };
  $('#fOk').addEventListener('click', confirm);
  $('#fNo').addEventListener('click', cancel);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); confirm(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
  });
}

/* ---------- Alterações, Saída e Salvamento Isolado ---------- */
function dirty() {
  return !!draft && JSON.stringify([draft.name, draft.body, draft.parentId || null, draft.subOrderIds]) !== draft.orig;
}

function leaveEdit(onDiscard = null) {
  if (!draft) return true;
  if (draft.saving) { toast('Aguarde o salvamento terminar.'); return false; }
  if (dirty() && !state._leaveOk) {
    state._leaveOk = true;
    toast('Há alterações não salvas.', '', {
      duration: 5000,
      action: {
        label: 'Descartar',
        onClick: () => {
          clearTimeout(state._lt);
          state._leaveOk = false;
          draft = null;
          if (typeof onDiscard === 'function') onDiscard();
        }
      }
    });
    clearTimeout(state._lt);
    state._lt = setTimeout(() => { state._leaveOk = false; }, 5000);
    return false;
  }
  clearTimeout(state._lt);
  state._leaveOk = false;
  draft = null;
  return true;
}

async function saveDraft() {
  if (!draft || draft.saving || !state.user) return;
  const d = draft;
  d.name = ($('#nameIn')?.value ?? d.name).trim();
  d.body = $('#ta')?.value ?? d.body;
  if (!d.name) {
    markInvalid($('#nameIn'));
    toast('Dê um nome ao modelo.', '', { tone: 'error' });
    return;
  }
  if (!d.body.trim()) {
    markInvalid($('#editorBox'), $('#ta'));
    toast('O texto do prompt está vazio.', '', { tone: 'error' });
    return;
  }
  if (d.body.length > 250000) {
    markInvalid($('#editorBox'), $('#ta'));
    toast('Texto acima do limite de 250 mil caracteres.', '', { tone: 'error' });
    return;
  }

  const uid = state.user.uid;
  const { childrenMap } = resolveHierarchy(state.models);
  const newParentId = d.parentId || null;
  let orderVal = null;
  let nextOrderBase = 0;

  if (newParentId) {
    const targetSiblings = (childrenMap.get(newParentId) || []).filter(s => s.id !== d.id);
    const maxSiblingOrder = targetSiblings.reduce(
      (mx, s) => (typeof s.order === 'number' ? Math.max(mx, s.order) : mx),
      -1
    );
    nextOrderBase = Math.max(targetSiblings.length, maxSiblingOrder + 1);
    const parentChanged = newParentId !== d._origParentId;
    if (d.isNew || parentChanged || typeof d.order !== 'number') {
      orderVal = nextOrderBase;
    } else {
      orderVal = d.order;
    }
  }

  const payload = { id: d.id, name: d.name, body: d.body, parentId: newParentId, order: orderVal };

  // Filhos transferidos caso um principal tenha sido convertido em subprompt de outro principal
  const canReparentChildren = newParentId && d._parentNames.has(newParentId) && d._childIds.length > 0;
  const reparentStart = typeof orderVal === 'number' ? Math.max(nextOrderBase, orderVal + 1) : nextOrderBase;
  const reparentEntries = canReparentChildren
    ? d._childIds.map((cid, idx) => ({
        id: cid,
        parentId: newParentId,
        order: reparentStart + idx
      }))
    : [];

  // Só grava a ordem dos subprompts se ela realmente tiver mudado no editor
  const subOrderChanged =
    !newParentId &&
    d.subOrderIds.length > 0 &&
    JSON.stringify(d.subOrderIds) !== JSON.stringify(d._initialSubOrderIds);
  const orderIds = subOrderChanged ? [...d.subOrderIds] : [];

  d.saving = true;
  renderDock();

  // Fase 1: Grava o documento principal (sem travar 6s quando já está offline)
  const isOffline = !navigator.onLine;
  const mainWrite = savePrompt(uid, payload);
  let timedOut = isOffline;

  if (!isOffline) {
    try {
      await Promise.race([mainWrite, new Promise(res => setTimeout(() => { timedOut = true; res(); }, 6000))]);
    } catch (err) {
      console.error(err);
      d.saving = false;
      toast(saveMessage(err), '', { tone: 'error' });
      if (draft === d) renderDock();
      return;
    }
  }

  if (timedOut) {
    mainWrite.catch(err => {
      console.error(err);
      toast(saveMessage(err), '', { tone: 'error' });
      // Recuperação integral do rascunho se a escrita offline falhar tardiamente
      if (state.user?.uid === uid && state.mode !== 'edit') {
        openEditor(d.isNew ? null : d.id, {
          id: d.id,
          name: d.name,
          body: d.body,
          parentId: newParentId,
          subOrderIds: d.subOrderIds,
          initialSubOrderIds: d._initialSubOrderIds,
          isNew: d.isNew,
          orig: d.orig
        });
      }
    });
  }

  // Fase 2: Atualiza filhos em operação independente e atômica (writeBatch)
  if (reparentEntries.length || orderIds.length) {
    updateChildrenAfterSave(uid, { reparentEntries, orderIds }).catch(err => console.warn(err));
  }

  if (draft !== d) return;

  // Atualização otimista local
  const prev = state.models.find(m => m.id === d.id);
  const rec = enrichModel({ ...payload, fav: prev?.fav, pending: true });
  state.models = state.models.filter(m => m.id !== d.id).concat(rec);
  reparentEntries.forEach(({ id, parentId, order }) => {
    const c = state.models.find(m => m.id === id);
    if (c) { c.parentId = parentId; c.order = order; }
  });
  orderIds.forEach((sid, idx) => {
    const s = state.models.find(m => m.id === sid);
    if (s) s.order = idx;
  });

  state.current = null;
  state.mode = 'list';
  state.confirmKey = null;
  draft = null;
  if (newParentId) {
    ui.expandedIds.add(newParentId);
    saveExpandedSession();
  }
  renderList();
  renderMain();
  restoreFocus();
  if (isOffline) {
    toast('Salvo localmente — será sincronizado ao reconectar', I.check, { tone: 'ok', duration: 3600 });
  } else if (timedOut) {
    toast('Salvo localmente — sincronizando em segundo plano', I.check, { tone: 'ok', duration: 3400 });
  } else {
    toast(d.isNew ? 'Modelo criado' : 'Modelo salvo', I.check, { tone: 'ok' });
  }
}

/* ---------- Área de Transferência, Cópia e Avanço de Sequência ---------- */
async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try { ok = Boolean(document.execCommand('copy')); } catch (__) { ok = false; }
    t.remove();
    if (!ok) toast('Não foi possível copiar.');
    return ok;
  }
}

async function copyCurrent() {
  const m = state.models.find(x => x.id === state.current);
  if (!m || state.mode !== 'use') return;
  const vals = state.values[m.id] || {};
  const fields = m._fields || fieldsOf(m.body);
  const empty = fields.filter(f => !(vals[f] || '').trim());

  if (empty.length) {
    const slots = [...document.querySelectorAll('.slot')];
    const bad = slots.filter(s => empty.includes(s.querySelector('textarea').dataset.f));
    bad.forEach(s => s.classList.remove('empty-warn'));
    if (bad.length) void document.body.offsetWidth;
    bad.forEach(s => {
      s.classList.add('empty-warn');
      s.querySelector('textarea')?.setAttribute('aria-invalid', 'true');
    });
    bad[0]?.querySelector('textarea')?.focus();
    toast(empty.length === 1 ? `Preencha “${empty[0]}”` : `Faltam ${empty.length} campos`, '', { tone: 'error' });
    return;
  }

  const text = m.body.replace(FIELD_RE, (_, n) => (vals[n] || '').trim());
  const ok = await writeClipboard(text);
  if (!ok) return;

  const copiedId = m.id;
  const parentId = state.execParentId || copiedId;
  state.mode = 'list';
  state.current = null;
  markStepExecuted(copiedId, parentId);
  haptic(12);
  renderMain();
  restoreFocus();
  toast('Prompt copiado!', I.check, { tone: 'ok' });
}

/* ---------- Menu Flutuante (Dock da Lista) e Rodapé do Modal (#panelFoot) ---------- */
function renderDock() {
  const dock = $('#dock');
  const foot = $('#panelFoot');
  if (!dock && !foot) return;
  if (!state.user) {
    if (dock) { dock.hidden = true; dock.innerHTML = ''; }
    if (foot) { foot.hidden = true; foot.innerHTML = ''; }
    return;
  }

  const b = (act, icon, label, o = {}) =>
    `<button class="dk ${o.primary ? 'primary' : ''} ${o.cls || ''}" type="button" data-dk="${act}"${o.disabled ? ' disabled' : ''}${o.title ? ` title="${esc(o.title)}"` : ''} aria-label="${esc(label)}">` +
    `${icon}<span class="lbl-t">${esc(label)}</span>${o.kbd ? `<kbd>${o.kbd}</kbd>` : ''}</button>`;
  const sep = '<span class="sep"></span>';
  const cur = state.models.find(x => x.id === state.current);

  if (state.mode === 'edit') {
    const html = b('cancel', I.x, 'Cancelar') + sep +
      b('save', I.save, draft?.saving ? 'Salvando…' : 'Salvar', { primary: true, kbd: `${mod} S`, disabled: !!draft?.saving });
    if (foot) {
      foot.hidden = false;
      foot.innerHTML = html;
      if (dock) dock.toggleAttribute('inert', true);
    } else if (dock) {
      dock.hidden = false;
      dock.toggleAttribute('inert', false);
      dock.innerHTML = html;
    }
  } else if (state.mode === 'use' && cur) {
    const html = b('cancel', I.x, 'Fechar') + b('edit', I.edit, 'Editar') + sep +
      b('copy', I.copy, 'Copiar prompt', { primary: true, kbd: `${mod} ↵` });
    if (foot) {
      foot.hidden = false;
      foot.innerHTML = html;
      if (dock) dock.toggleAttribute('inert', true);
    } else if (dock) {
      dock.hidden = false;
      dock.toggleAttribute('inert', false);
      dock.innerHTML = html;
    }
  } else {
    if (foot) { foot.hidden = true; foot.innerHTML = ''; }
    if (dock) {
      dock.hidden = false;
      dock.toggleAttribute('inert', false);
      const nextStep = getActiveRoutineNextStep();
      const dismissBtn = `<button class="dk dock-dismiss" type="button" data-dk="reset-routine" aria-label="Encerrar rotina atual" title="Encerrar rotina atual">${I.x}</button>`;
      const nextBtn = nextStep
        ? b('next-step', (nextStep.sub._fields?.length === 0) ? I.bolt : I.play, `Próximo: ${nextStep.sub.name}`, {
            cls: 'next-step-dk',
            kbd: 'Alt ↵',
            title: `Executar etapa ${nextStep.idx + 1}: ${nextStep.sub.name}`
          }) + dismissBtn + sep
        : '';
      dock.innerHTML = nextBtn + b('new', I.plus, 'Novo modelo', { primary: !nextStep });
    }
  }
}

function handleDockAction(e) {
  const btn = e.target.closest('[data-dk]');
  if (!btn) return;
  const act = btn.dataset.dk;
  if (act === 'copy') copyCurrent();
  else if (act === 'save') saveDraft();
  else if (act === 'cancel') closePanel();
  else if (act === 'new') {
    const goNew = () => {
      rememberFocus(btn);
      openEditor(null);
      renderList();
    };
    if (state.mode === 'edit' && !leaveEdit(goNew)) return;
    goNew();
  } else if (act === 'edit') {
    if (state.current) { openEditor(state.current); renderList(); }
  } else if (act === 'next-step') {
    const nextStep = getActiveRoutineNextStep();
    if (nextStep) handlePlay(nextStep.sub.id, e, nextStep.parentId, btn);
  } else if (act === 'reset-routine') {
    const nextStep = getActiveRoutineNextStep();
    if (nextStep) resetRoutineProgress(nextStep.parentId);
  }
}

$('#dock')?.addEventListener('click', handleDockAction);
$('#panelFoot')?.addEventListener('click', handleDockAction);

/* ---------- Toast e Atalhos Globais ---------- */
let toastTimer = null;
let toastCleanTimer = null;
function toast(msg, icon = '', opts = {}) {
  const el = $('#toast');
  if (!el) return;
  const { action = null, duration = 2600, tone = 'default' } = opts;

  clearTimeout(toastTimer);
  clearTimeout(toastCleanTimer);

  el.innerHTML = `${icon}<span>${esc(msg)}</span>` +
    (action ? `<button type="button" class="toast-act" id="toastAct">${esc(action.label)}</button>` : '');
  el.classList.toggle('has-action', Boolean(action));
  el.classList.toggle('is-ok', tone === 'ok');
  el.classList.toggle('is-error', tone === 'error');
  el.classList.add('show');

  const hideToast = () => {
    el.classList.remove('show');
    toastCleanTimer = setTimeout(() => {
      if (!el.classList.contains('show')) {
        el.classList.remove('has-action', 'is-ok', 'is-error');
      }
    }, 240);
  };

  if (action) {
    $('#toastAct')?.addEventListener('click', () => {
      clearTimeout(toastTimer);
      hideToast();
      action.onClick();
    }, { once: true });
  }

  toastTimer = setTimeout(hideToast, duration);
}

document.addEventListener('keydown', e => {
  const meta = e.ctrlKey || e.metaKey;
  const k = (e.key || '').toLowerCase();
  if (meta && k === 'enter' && state.mode === 'use') {
    e.preventDefault();
    copyCurrent();
  } else if (e.altKey && k === 'enter' && state.mode === 'list') {
    const nextStep = getActiveRoutineNextStep();
    if (nextStep) {
      e.preventDefault();
      handlePlay(nextStep.sub.id, e, nextStep.parentId);
    }
  } else if (meta && k === 's' && state.mode === 'edit') {
    e.preventDefault();
    saveDraft();
  } else if (k === 'escape') {
    if (!pop.hidden) { closePop(); return; }
    if (state.confirmKey) { clearTimeout(state._ct); state.confirmKey = null; renderList(); return; }
    if (state.mode === 'edit' || state.mode === 'use') { closePanel(); }
  }
});

window.addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- Aviso de Nova Versão (ponte sw.js → pwa.js → app.js) ---------- */
function offerUpdate() {
  toast('Nova versão do Prompteca disponível', '', {
    duration: 12000,
    action: {
      label: 'Atualizar',
      onClick: () => {
        // Nunca recarrega com painel aberto: preserva rascunhos e campos já preenchidos
        if (state.mode !== 'list' || draft?.saving) {
          updatePending = true;
          toast('Feche o painel atual; o aviso de atualização voltará em seguida.');
          return;
        }
        location.reload();
      }
    }
  });
}

window.addEventListener('prompteca:update', offerUpdate);
// Cobre o aviso recebido pelo pwa.js antes de este módulo ser executado
if (window.PromptecaPWA?.updateAvailable) offerUpdate();
