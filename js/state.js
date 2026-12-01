// Shared state and tiny helpers used by every other file.
let lang = 'th', theme = 'dark', mode = 'login', view = 'home';
let me = null, msg = '', ok = false, keep = {};
let sess = null, members = [], elig = [], leaveCnt = 0, roster = [];
let leaves = [], photoUrls = {};
let squads = [], cards = [], tab = 'all', q = '', landed = false;
let token = '', left = 30, editing = null, showNew = false, tick = 0, closedNote = false;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isStaff = () => me && ['admin','coach','manager'].includes(me.role);
const canRun = () => me && ['admin','coach'].includes(me.role);
const locale = () => lang === 'th' ? 'th-TH' : 'en-GB';
const fmt = d => new Date(d).toLocaleString(locale(), { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
const hm = d => new Date(d).toLocaleTimeString(locale(), { hour:'2-digit', minute:'2-digit' });

const topbar = () => `<div class="row" style="margin-bottom:6px"><span class="mut">${t('hello')}, ${esc(me.name||'')} (${esc(me.role)})</span><button class="sm" data-act="out">${t('out')}</button></div>`;
