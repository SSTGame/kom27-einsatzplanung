/* KOM27 Einsatzplanung – Master- und Techniker-Ansicht */
const CFG = Object.assign({ supabaseUrl: '', supabaseAnonKey: '', appUrl: '', senderName: 'Basti', sharepointUrl: '', sharepointUrl2027: '', demoAdmin: 'master@demo.de' }, window.KOM27_CONFIG || {});
const DEMO = !(CFG.supabaseUrl && CFG.supabaseAnonKey);
const APP_URL = () => CFG.appUrl || location.href.split('#')[0].split('?')[0];

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const fmtDate = (iso, year) => { const d = new Date(iso + 'T12:00:00'); return WD[d.getDay()] + ' ' + iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + (year ? iso.slice(0, 4) : ''); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2));
const nowISO = () => new Date().toISOString();
const STATUS = ['geplant', 'angefragt', 'zugesagt', 'abgesagt'];
const ST_LABEL = { geplant: 'geplant', angefragt: 'angefragt', zugesagt: 'zugesagt ✓', abgesagt: 'abgesagt ✗' };

function toast(msg) {
  if (/row-level security|permission denied|JWT/i.test(String(msg))) msg = 'Keine Berechtigung – vermutlich wurde in einem anderen Tab ein anderes Konto angemeldet. Bitte Seite neu laden und als Master anmelden.';
  const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), msg.length > 80 ? 6000 : 2600); }
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

/* ---------------- Datenschicht ---------------- */
const DemoStore = {
  async abrLoad() { const d = this.d(); const a = d.abr || {}; return { satz: a.satz ?? 580, mwst: a.mwst ?? 19, monate: (a.monate || []).slice().sort((x, y) => x.monat.localeCompare(y.monat)), kosten: Object.assign({}, a.kosten), fest: Object.assign({}, a.fest) }; },
  async abrSetFest(tech_id, fest) { const d = this.d(); d.abr = Object.assign({ monate: [] }, d.abr); d.abr.fest = Object.assign({}, d.abr.fest); d.abr.fest[tech_id] = !!fest; this.w(d); },
  async abrSetKosten(tech_id, satz) { const d = this.d(); d.abr = Object.assign({ monate: [] }, d.abr); d.abr.kosten = Object.assign({}, d.abr.kosten); if (satz === null) delete d.abr.kosten[tech_id]; else d.abr.kosten[tech_id] = satz; this.w(d); },
  async abrSetConfig(satz, mwst) { const d = this.d(); d.abr = Object.assign({ monate: [] }, d.abr, { satz, mwst }); this.w(d); },
  async abrMark(row) { const d = this.d(); d.abr = Object.assign({ satz: 580, mwst: 19, monate: [] }, d.abr); d.abr.monate = d.abr.monate.filter((x) => x.monat !== row.monat).concat([Object.assign({ billed_at: nowISO() }, row)]); this.w(d); },
  async abrUnmark(monat) { const d = this.d(); if (d.abr) d.abr.monate = (d.abr.monate || []).filter((x) => x.monat !== monat); this.w(d); },
  K: 'kom27-demo-v1', U: 'kom27-demo-user',
  d() { return ls.get(this.K) || { plan: null, techs: [], asg: {} }; },
  w(d) { ls.set(this.K, d); },
  async session() { const e = ls.get(this.U); return e ? { email: e } : null; },
  async signIn(email) { ls.set(this.U, email.trim().toLowerCase()); return { email }; },
  async signUp(email) { return this.signIn(email); },
  async reset() { throw new Error('Im Demo-Modus nicht verfügbar.'); },
  async setPassword() { throw new Error('Im Demo-Modus nicht verfügbar.'); },
  async setUserPassword() { throw new Error('Im Demo-Modus nicht verfügbar.'); },
  async signOut() { ls.del(this.U); },
  async isAdmin(email) { return email === CFG.demoAdmin; },
  async isViewer(email) { return (this.d().viewers || []).some((v) => v.email === email); },
  async getViewers() { return this.d().viewers || []; },
  async saveViewer(v) { const d = this.d(); d.viewers = (d.viewers || []).filter((x) => x.email !== v.email).concat([v]); this.w(d); },
  async deleteViewer(email) { const d = this.d(); d.viewers = (d.viewers || []).filter((x) => x.email !== email); this.w(d); },
  async addMessage(m) { const d = this.d(); d.messages = (d.messages || []).concat([Object.assign({ id: Date.now(), created_at: nowISO(), sender_email: ls.get(this.U) || '' }, m)]); this.w(d); },
  async deleteMessage(id) { const d = this.d(); d.messages = (d.messages || []).filter((x) => x.id !== id); this.w(d); },
  async addNote(scope, body, by) { const d = this.d(); d.notes = (d.notes || []).concat([{ id: Date.now(), scope, body, author: by, author_email: ls.get(this.U) || '', created_at: nowISO() }]); this.w(d); },
  async delNote(id) { const d = this.d(); d.notes = (d.notes || []).filter((x) => String(x.id) !== String(id)); this.w(d); },
  async saveCat(row) { const d = this.d(); if (!d.cat || !d.cat.length) d.cat = DEMO_CAT.map((x, i) => Object.assign({ id: i + 1 }, x)); const i = d.cat.findIndex((x) => (row.id && x.id === row.id) || x.name.toLowerCase() === String(row.name).toLowerCase());
    if (i < 0) d.cat.push(Object.assign({ id: Date.now(), grp: 'Sonstiges', hint: '', stock: null, sort: 999, active: true }, row, { id: row.id || Date.now() })); else d.cat[i] = Object.assign({}, d.cat[i], row); this.w(d); },
  async saveVr(row) { const d = this.d(); d.vreq = d.vreq || []; const i = d.vreq.findIndex((x) => row.id && x.id === row.id);
    if (i < 0) d.vreq.push(Object.assign({}, row, { id: row.id || Date.now() })); else d.vreq[i] = Object.assign({}, d.vreq[i], row); this.w(d); },
  async gameLoad() { return this.d().game || {}; },
  async gameSave(state) { const d = this.d(); d.game = state; this.w(d); },
  async kabelTop() { return (this.d().kabel || []).slice().sort((a, b) => a.sek - b.sek); },
  async kabelSave(name, sek, stufe) { const d = this.d(); const l = d.kabel || []; const i = l.findIndex((x) => x.name === name);
    if (i < 0) l.push({ email: 'demo', name, sek, stufe, updated_at: nowISO() }); else if (sek < l[i].sek) l[i] = { email: 'demo', name, sek, stufe, updated_at: nowISO() };
    d.kabel = l; this.w(d); },
  async delVr(id) { const d = this.d(); d.vreq = (d.vreq || []).filter((x) => String(x.id) !== String(id)); this.w(d); },
  async addAlarm(row) { const d = this.d(); d.alarms = (d.alarms || []).filter((x) => !(x.scope === row.scope && x.at_time === row.at_time && x.label === row.label)).concat([Object.assign({ id: Date.now(), created_at: nowISO(), sent_at: null, auto: false, author_email: ls.get(this.U) || '' }, row)]); this.w(d); },
  async delAlarm(id) { const d = this.d(); d.alarms = (d.alarms || []).filter((x) => String(x.id) !== String(id)); this.w(d); },
  async setDone(scope, item_id, on, by) { const d = this.d(); d.done = (d.done || []).filter((x) => !(x.scope === scope && x.item_id === item_id)); if (on) d.done.push({ scope, item_id, done_by: by, done_at: nowISO() }); this.w(d); },
  async loadAll() {
    const d = this.d(); const me = (d.techs || []).find((t) => (t.email || '').toLowerCase() === ls.get(this.U));
    const coll = Object.values(d.asg || {}).filter((a) => me && a.tech_id && a.tech_id !== me.id && ['angefragt', 'zugesagt'].includes(a.status)).map((a) => ({ slot_key: a.slot_key, name: ((d.techs || []).find((t) => t.id === a.tech_id) || {}).name || '', status: a.status }));
    if (!d.kb) { d.kb = KB_DEMO(); this.w(d); }
    const kom = Object.values(d.asg || {}).filter((a) => a.tech_id && ['zugesagt', 'angefragt'].includes(a.status)).map((a) => ({ slot_key: a.slot_key, status: a.status, name: ((d.techs || []).find((t) => t.id === a.tech_id) || {}).name || '?' }));
    const viewer = (d.viewers || []).some((v) => v.email === ls.get(this.U));
    const isAdm = ls.get(this.U) === (CFG.demoAdmin || '').toLowerCase();
    const msgs = (d.messages || []).filter((x) => x.to_all || isAdm || (viewer && x.sender_role === 'kom') || (me && (x.tech_ids || []).includes(me.id)) || x.sender_email === ls.get(this.U));
    return { plan: d.plan, techs: viewer ? [] : d.techs || [], asg: viewer ? {} : d.asg || {}, unav: viewer ? [] : d.unav || [], coll, offers: d.offers || [], kb: d.kb, kom, edits: Object.values(d.edits || {}), msgs, done: d.done || [], notes: d.notes || [], alarms: d.alarms || [], cat: d.cat && d.cat.length ? d.cat : DEMO_CAT.map((x, i) => Object.assign({ id: i + 1 }, x)), vreq: d.vreq || [], game: d.game || null,
      interest: (d.interest || []).filter((i) => !me || S.admin || i.tech_id === me.id) };
  },
  async saveOffers(rows) { const d = this.d(); d.offers = (d.offers || []).filter((o) => !rows.some((r) => r.slot_key === o.slot_key)).concat(rows); this.w(d); },
  async deleteOffers(keys) { const d = this.d(); d.offers = (d.offers || []).filter((o) => !keys.includes(o.slot_key)); d.interest = (d.interest || []).filter((i) => !keys.includes(i.slot_key)); this.w(d); },
  async addInterest(key, tech_id) { const d = this.d(); d.interest = (d.interest || []).filter((i) => !(i.slot_key === key && i.tech_id === tech_id)); d.interest.push({ slot_key: key, tech_id, created_at: nowISO() }); this.w(d); },
  async removeInterest(key, tech_id) { const d = this.d(); d.interest = (d.interest || []).filter((i) => !(i.slot_key === key && i.tech_id === tech_id)); this.w(d); },
  async logTime(email, key, st, en, brk, note) {
    const d = this.d(); const t = d.techs.find((x) => (x.email || '').toLowerCase() === email); const a = d.asg[key];
    if (!t || !a || a.tech_id !== t.id || a.status !== 'zugesagt') throw new Error('Kein zugesagter Einsatz gefunden.');
    Object.assign(a, { actual_start: st, actual_end: en, break_min: brk, time_note: note || '', time_at: nowISO() }); this.w(d);
  },
  async saveEdit(row) { const d = this.d(); d.edits = d.edits || {}; d.edits[row.slot_key] = { slot_key: row.slot_key, removed: row.removed, added: row.added, updated_by: S.user && S.user.email, updated_at: nowISO() }; this.w(d); },
  async setUnav(tech_id, day, note, confirmed) { const d = this.d(); d.unav = (d.unav || []).filter((u) => !(u.tech_id === tech_id && u.day === day)); d.unav.push({ tech_id, day, note: note || '', created_at: nowISO(), confirmed: !!confirmed }); this.w(d); },
  async confirmUnav(tech_id, days) { const d = this.d(); const set = new Set(days); (d.unav || []).forEach((u) => { if (u.tech_id === tech_id && set.has(u.day)) u.confirmed = true; }); this.w(d); },
  async clearUnav(tech_id, day) { const d = this.d(); d.unav = (d.unav || []).filter((u) => !(u.tech_id === tech_id && u.day === day)); this.w(d); },
  async setUnavMany(tech_id, days, note, confirmed) { const d = this.d(); const set = new Set(days); d.unav = (d.unav || []).filter((u) => !(u.tech_id === tech_id && set.has(u.day))); days.forEach((day) => d.unav.push({ tech_id, day, note: note || '', created_at: nowISO(), confirmed: !!confirmed })); this.w(d); },
  async clearUnavMany(tech_id, days) { const d = this.d(); const set = new Set(days); d.unav = (d.unav || []).filter((u) => !(u.tech_id === tech_id && set.has(u.day))); this.w(d); },
  async savePlan(plan) { const d = this.d(); d.plan = plan; this.w(d); },
  async saveKb(e) { const d = this.d(); d.kb = (d.kb || []).filter((x) => x.id !== e.id).concat([e]); this.w(d); return e; },
  async deleteKb(id) { const d = this.d(); d.kb = (d.kb || []).filter((x) => x.id !== id); this.w(d); },
  async saveTech(t) { const d = this.d(); const i = d.techs.findIndex((x) => x.id === t.id); if (i >= 0) d.techs[i] = t; else d.techs.push(t); this.w(d); return t; },
  async deleteTech(id) { const d = this.d(); d.techs = d.techs.filter((t) => t.id !== id); Object.values(d.asg).forEach((a) => { if (a.tech_id === id) delete d.asg[a.slot_key]; }); this.w(d); },
  async saveAssignments(list) { const d = this.d(); list.forEach((a) => (d.asg[a.slot_key] = a)); this.w(d); },
  async deleteAssignments(keys) { const d = this.d(); keys.forEach((k) => delete d.asg[k]); this.w(d); },
  async savePush() {}, async deletePush() {},
  async techSignal(email, key, ok, note) {
    const d = this.d(); const t = d.techs.find((x) => (x.email || '').toLowerCase() === email); const a = d.asg[key];
    if (!t || !a || a.tech_id !== t.id || !['angefragt', 'geplant'].includes(a.status)) throw new Error('Kein offener Einsatz gefunden.');
    Object.assign(a, { tech_reply: ok ? 'kann' : 'kann_nicht', tech_reply_note: note || '', tech_reply_at: nowISO() }); this.w(d);
  },
  async requestCancel(email, key, note) {
    const d = this.d(); const a = d.asg[key]; const owner = a && d.techs.find((x) => x.id === a.tech_id);
    const ok = owner && ((owner.email || '').toLowerCase() === email || (owner.manager_email || '').trim().toLowerCase() === email);
    if (!ok || a.status !== 'zugesagt') throw new Error('Kein zugesagter Einsatz gefunden.');
    Object.assign(a, { tech_reply: 'absage_wunsch', tech_reply_note: note || '', tech_reply_at: nowISO() }); this.w(d);
  },
  async respond(email, key, status, note) {
    const d = this.d(); const a = d.asg[key];
    const owner = a && d.techs.find((x) => x.id === a.tech_id);
    const own = owner && (owner.email || '').toLowerCase() === email && !(owner.manager_email || '').trim();
    const boss = owner && (owner.manager_email || '').trim().toLowerCase() === email;
    if (!a || !(own || boss)) throw new Error('Kein Einsatz gefunden oder keine Berechtigung.');
    if (own && a.status === 'zugesagt') throw new Error('Zugesagte Einsätze gibt die Planung frei – bitte Absage beantragen.');
    const t = owner;
    a.status = status; a.note = note || ''; a.updated_at = nowISO();
    if (status === 'abgesagt') a.declined = [...new Set([...(a.declined || []), t.id])];
    this.w(d);
  }
};

function makeSupabaseStore() {
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
  const chk = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    sb,
    async session() { const { data } = await sb.auth.getSession(); return data.session ? { email: data.session.user.email.toLowerCase() } : null; },
    async signIn(email, pw) { chk(await sb.auth.signInWithPassword({ email, password: pw })); return { email: email.toLowerCase() }; },
    async signUp(email, pw) { const d = chk(await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: APP_URL() } })); return d.session ? { email: email.toLowerCase() } : null; },
    async reset(email) { chk(await sb.auth.resetPasswordForEmail(email, { redirectTo: APP_URL() })); },
    async setPassword(pw) { chk(await sb.auth.updateUser({ password: pw })); },
    // Master setzt das Passwort eines anderen Kontos – der Dienst prüft selbst, ob der Aufruf vom Master kommt
    async setUserPassword(email, pw) {
      const { data, error } = await sb.functions.invoke('setpw', { body: { email, password: pw } });
      if (error) { let m = error.message || String(error); try { const j = await error.context.json(); if (j && j.error) m = j.error; } catch (e2) {} throw new Error(m); }
      if (data && data.error) throw new Error(data.error);
      return data;
    },
    async signOut() { await sb.auth.signOut(); },
    async deleteMe() { chk(await sb.rpc('delete_my_account')); await sb.auth.signOut(); },
    async isAdmin() { return !!chk(await sb.rpc('is_admin')); },
    async isViewer() { const r = await sb.rpc('is_viewer'); return !r.error && !!r.data; },
    async getViewers() { const r = await sb.from('kom_viewers').select('*').order('name'); return r.error ? [] : r.data; },
    async saveViewer(v) { chk(await sb.from('kom_viewers').upsert(v)); },
    async deleteViewer(email) { chk(await sb.from('kom_viewers').delete().eq('email', email)); },
    async deleteMessage(id) { chk(await sb.from('messages').delete().eq('id', id)); },
    async addNote(scope, body, by) { chk(await sb.from('handover_notes').insert({ scope, body, author: by })); },
    async delNote(id) { chk(await sb.from('handover_notes').delete().eq('id', id)); },
    // id wird von der Datenbank vergeben (generated always), deshalb getrennt: ändern per update, neu per insert
    async saveCat(row) { const r = Object.assign({}, row, { updated_at: nowISO() }); const id = r.id; delete r.id;
      chk(id ? await sb.from('equip_catalog').update(r).eq('id', id) : await sb.from('equip_catalog').insert(r)); },
    async saveVr(row) { const r = Object.assign({}, row, { updated_at: nowISO() }); const id = r.id; delete r.id; delete r.author_email;
      chk(id ? await sb.from('va_requests').update(r).eq('id', id) : await sb.from('va_requests').insert(r)); },
    async delVr(id) { chk(await sb.from('va_requests').delete().eq('id', id)); },
    async gameLoad() { const r = await sb.from('fun_games').select('state').eq('id', 1).maybeSingle(); return r.error || !r.data ? {} : r.data.state || {}; },
    async gameSave(state) { chk(await sb.from('fun_games').update({ state, updated_at: nowISO() }).eq('id', 1)); },
    async kabelTop() { const r = await sb.from('fun_kabel').select('email,name,sek,stufe,updated_at').order('sek', { ascending: true }).limit(25); return r.error ? [] : r.data || []; },
    async kabelSave(name, sek, stufe) { const email = ((S.user || {}).email || '').toLowerCase(); if (!email) return;
      chk(await sb.from('fun_kabel').upsert({ email, name, sek, stufe, updated_at: nowISO() }, { onConflict: 'email' })); },
    async addAlarm(row) { chk(await sb.from('alarms').upsert(row, { onConflict: 'scope,at_time,label' })); },
    async delAlarm(id) { chk(await sb.from('alarms').delete().eq('id', id)); },
    async setDone(scope, item_id, on, by) { if (on) chk(await sb.from('equip_done').upsert({ scope, item_id, done_by: by, done_at: nowISO() })); else chk(await sb.from('equip_done').delete().eq('scope', scope).eq('item_id', item_id)); },
    async loadAll() {
      const [p, t, a] = await Promise.all([sb.from('plan').select('data').eq('id', 1).maybeSingle(), sb.from('technicians').select('*').order('name'), sb.from('assignments').select('*')]);
      const asg = {}; chk(a).forEach((x) => (asg[x.slot_key] = x));
      let u = await sb.from('unavailability').select('tech_id, day, note, created_at, confirmed'); if (u.error) u = await sb.from('unavailability').select('tech_id, day, note, created_at'); // fehlt die Tabelle noch, einfach leer
      const [of, oi] = await Promise.all([sb.from('offers').select('*'), sb.from('offer_interest').select('*')]);
      const ps = await sb.from('push_subscriptions').select('email'); // Admin sieht alle, Techniker nur eigene
      const co = await sb.rpc('my_colleagues'); // wer am selben Tag mit im Einsatz ist (fehlt die Funktion: leer)
      const kb = await sb.from('kb_entries').select('*'); // KOM27-Infos (fehlt die Tabelle: leer)
      const ee = await sb.from('equip_edits').select('*'); // von Hand angepasste Aufbaulisten
      const ko = await sb.rpc('kom_overview'); // nur für KOM27-Zugänge: wer ist wo eingeteilt (Name + Status)
      const ms = await sb.from('messages').select('*').order('created_at', { ascending: false }).limit(60); // eigene Nachrichten zum Nachlesen
      const dn = await sb.from('equip_done').select('*').gte('scope', addDays(todayISO(), -14)); // abgehakte Aufbau-Punkte (gemeinsam)
      const fg = await sb.from('fun_games').select('state').eq('id', 1).maybeSingle(); // Saal versenken
      const ct = await sb.from('equip_catalog').select('*').order('sort'); // Technik-Katalog (versteckter Planungsbereich)
      const vq = await sb.from('va_requests').select('*').gte('day', addDays(todayISO(), -60)).order('day');
      const al = await sb.from('alarms').select('*').gte('scope', addDays(todayISO(), -2)).order('at_time'); // Erinnerungen (Gong, Recording)
      const hn = await sb.from('handover_notes').select('*').gte('scope', addDays(todayISO(), -21)).order('created_at'); // Übergabe-Notizen (fehlt die Tabelle: leer)
      return { plan: chk(p) ? p.data.data : null, techs: chk(t), asg, unav: u.error ? [] : u.data, pushEmails: ps.error ? [] : ps.data.map((x) => x.email.toLowerCase()), coll: co.error ? [] : co.data || [], offers: of.error ? [] : of.data, interest: oi.error ? [] : oi.data, kb: kb.error ? [] : kb.data, kom: ko.error ? [] : ko.data || [], edits: ee.error ? [] : ee.data || [], msgs: ms.error ? [] : ms.data || [], done: dn.error ? [] : dn.data || [], notes: hn.error ? [] : hn.data, alarms: al.error ? [] : al.data, cat: ct.error ? [] : ct.data, vreq: vq.error ? [] : vq.data, game: fg.error || !fg.data ? null : fg.data.state };
    },
    async saveEdit(row) { chk(await sb.from('equip_edits').upsert({ slot_key: row.slot_key, removed: row.removed, added: row.added })); },
    async setUnav(tech_id, day, note, confirmed) { chk(await sb.from('unavailability').upsert({ tech_id, day, note: note || '', confirmed: !!confirmed })); },
    async confirmUnav(tech_id, days) { chk(await sb.from('unavailability').update({ confirmed: true }).eq('tech_id', tech_id).in('day', days)); },
    async clearUnav(tech_id, day) { chk(await sb.from('unavailability').delete().eq('tech_id', tech_id).eq('day', day)); },
    async setUnavMany(tech_id, days, note, confirmed) { chk(await sb.from('unavailability').upsert(days.map((day) => ({ tech_id, day, note: note || '', confirmed: !!confirmed })))); },
    async clearUnavMany(tech_id, days) { chk(await sb.from('unavailability').delete().eq('tech_id', tech_id).in('day', days)); },
    async savePlan(plan) { chk(await sb.from('plan').upsert({ id: 1, data: plan, imported_at: plan.importedAt })); },
    async saveTech(t) { return chk(await sb.from('technicians').upsert(Object.assign({}, t, { email: t.email || null })).select().single()); },
    async deleteTech(id) { chk(await sb.from('technicians').delete().eq('id', id)); },
    async saveAssignments(list) { if (list.length) chk(await sb.from('assignments').upsert(list)); },
    async deleteAssignments(keys) { if (keys.length) chk(await sb.from('assignments').delete().in('slot_key', keys)); },
    async respond(_email, key, status, note) { chk(await sb.rpc('respond', { p_slot: key, p_status: status, p_note: note || '' })); },
    async techSignal(_email, key, ok, note) { chk(await sb.rpc('tech_signal', { p_slot: key, p_ok: ok, p_note: note || '' })); },
    async requestCancel(_email, key, note) { chk(await sb.rpc('request_cancel', { p_slot: key, p_note: note || '' })); },
    async newCalToken() { return chk(await sb.rpc('new_cal_token')); },
    async verifyLink(token_hash, type) { chk(await sb.auth.verifyOtp({ token_hash, type })); },
    async saveOffers(rows) { if (rows.length) chk(await sb.from('offers').upsert(rows)); },
    async deleteOffers(keys) { if (keys.length) chk(await sb.from('offers').delete().in('slot_key', keys)); },
    async addInterest(key, tech_id) { chk(await sb.from('offer_interest').upsert({ slot_key: key, tech_id })); },
    async removeInterest(key, tech_id) { chk(await sb.from('offer_interest').delete().eq('slot_key', key).eq('tech_id', tech_id)); },
    async logTime(_email, key, st, en, brk, note) { chk(await sb.rpc('log_time', { p_slot: key, p_start: st, p_end: en, p_break: brk, p_note: note || '' })); },
    // Es können mehrere Listen hinterlegt sein (z. B. 2026 und 2027) – id 1, 2, 3 …
    async abrLoad() { const c = await sb.from('abr_config').select('satz, mwst').eq('id', 1).maybeSingle(); const m = await sb.from('abr_monate').select('*').order('monat'); const k = await sb.from('tech_kosten').select('tech_id, satz, fest');
      const kosten = {}, fest = {}; (k.error ? [] : k.data || []).forEach((x) => { if (x.satz !== null) kosten[x.tech_id] = +x.satz; if (x.fest !== null && x.fest !== undefined) fest[x.tech_id] = !!x.fest; });
      return { satz: c.data ? +c.data.satz : 580, mwst: c.data ? +c.data.mwst : 19, monate: m.error ? [] : m.data || [], kosten, fest }; },
    async abrSetKosten(tech_id, satz) { chk(await sb.from('tech_kosten').upsert({ tech_id, satz, updated_at: nowISO() })); },
    async abrSetFest(tech_id, fest) { chk(await sb.from('tech_kosten').upsert({ tech_id, fest, updated_at: nowISO() })); },
    async abrSetConfig(satz, mwst, by) { chk(await sb.from('abr_config').upsert({ id: 1, satz, mwst, updated_at: nowISO(), updated_by: by || null })); },
    async abrMark(row) { chk(await sb.from('abr_monate').upsert(row)); },
    async abrUnmark(monat) { chk(await sb.from('abr_monate').delete().eq('monat', monat)); },
    async getSync() { const r = await sb.from('excel_sync').select('id, label, share_url, hash, fetched_at, changed_at, last_try, last_error').order('id'); return r.error ? [] : r.data; },
    async getSyncFile(id) { return chk(await sb.from('excel_file').select('hash, b64').eq('id', id || 1).maybeSingle()); },
    async syncNow() { const { data, error } = await sb.functions.invoke('excel-sync', { body: {} }); if (error) throw error; return data || {}; },
    async setShareUrl(u, id, label) { const row = { id: id || 1, share_url: u || null }; if (label !== undefined) row.label = label || null;
      if (!u) Object.assign(row, { hash: null, changed_at: null, last_error: null });
      chk(await sb.from('excel_sync').upsert(row)); },
    async saveKb(e) { return chk(await sb.from('kb_entries').upsert(e).select().single()); },
    async deleteKb(id) { chk(await sb.from('kb_entries').delete().eq('id', id)); },
    async savePush(row) { chk(await sb.from('push_subscriptions').upsert(row)); },
    async deletePush(endpoint) { chk(await sb.from('push_subscriptions').delete().eq('endpoint', endpoint)); }
  };
}
const store = DEMO ? DemoStore : makeSupabaseStore();

/* ---------------- Zustand ---------------- */
const S = { user: null, admin: false, plan: null, techs: [], asg: {}, unav: [], tab: 'plan', month: '', onlyOpen: false, recovery: false };

async function reload() { const d = await store.loadAll(); S.plan = d.plan && window.KOM27Parser && KOM27Parser.mergeDays ? Object.assign({}, d.plan, { days: KOM27Parser.mergeDays(d.plan.days) }) : d.plan; S.techs = d.techs; S.asg = d.asg; S.unav = d.unav || []; S.pushEmails = new Set(d.pushEmails || []); S.coll = d.coll || []; S.offers = d.offers || []; S.interest = d.interest || []; S.kb = d.kb || []; S.msgs = d.msgs || []; S.done = d.done || []; S.notes = d.notes || []; S.alarms = d.alarms || []; S.cat = d.cat || []; S.vreq = d.vreq || []; S.game = d.game || null; S.edits = {}; (d.edits || []).forEach((x) => (S.edits[x.slot_key] = x)); S.komAsg = {}; (d.kom || []).forEach((x) => (S.komAsg[x.slot_key] = x)); S.viewers = (S.admin || S.viewer) && store.getViewers ? await store.getViewers() : []; S.sync = S.admin && store.getSync ? await store.getSync().catch(() => []) : []; S.abr = S.admin && store.abrLoad ? await store.abrLoad().catch(() => null) : null; if (window.KOM27Fun) KOM27Fun.sync(); }
const offerOf = (key) => (S.offers || []).find((o) => o.slot_key === key);
const interestOf = (key) => (S.interest || []).filter((i) => i.slot_key === key);

/* ---------------- Flüssige Darstellung ---------------- */
// Signatur der fachlichen Daten (ohne Zeitstempel) – ändert sich nichts, wird nicht neu gezeichnet
function dataSig() {
  const a = Object.values(S.asg || {}).map((x) => [x.slot_key, x.tech_id, x.status, x.note || '', (x.declined || []).join(','), x.actual_start || '', x.actual_end || '', x.break_min ?? '', x.tech_reply || '']).sort().join('|');
  const u = (S.unav || []).map((x) => x.tech_id + x.day + (x.note || '') + (x.confirmed === false ? '?' : '')).sort().join('|');
  const t = (S.techs || []).map((x) => [x.id, x.name, x.email, x.active, x.aliases, x.manager_email, x.company].join(',')).join('|');
  const kms = Object.values(S.komAsg || {}).map((x) => x.slot_key + x.status + x.name).sort().join('|');
  const kbs = kms + (S.kb || []).map((x) => x.id + (x.updated_at || '')).sort().join('|');
  const eds = Object.values(S.edits || {}).map((x) => x.slot_key + JSON.stringify(x.removed) + JSON.stringify(x.added)).sort().join('|');
  const o = (S.offers || []).map((x) => x.slot_key).sort().join('|') + '#' + (S.interest || []).map((x) => x.slot_key + x.tech_id).sort().join('|');
  return [a, u, t, o, kbs, eds, S.plan ? S.plan.importedAt + '/' + rmCount(S.plan) : '', (Array.isArray(S.sync) ? S.sync : []).map((y) => y.id + (y.hash || '') + (y.last_error || '') + (y.share_url ? 1 : 0)).join('|'), (S.coll || []).map((c) => c.slot_key + c.name + c.status).sort().join('|'), (S.done || []).map((x) => x.scope + x.item_id + x.done_by).sort().join('|'), (S.msgs || []).map((x) => x.id).join(',')].join('§');
}
// neu zeichnen, ohne dass die Seite springt: ein Element (anchor) bleibt an derselben Stelle im Bildschirm
function paint(anchorSel) {
  const anc = anchorSel ? document.querySelector(anchorSel) : null;
  const top = anc ? anc.getBoundingClientRect().top : null; const y = window.scrollY;
  S.admin && !S.preview ? renderMaster() : S.viewer ? renderKom() : renderTech();
  const n = anchorSel ? document.querySelector(anchorSel) : null;
  if (n && top !== null) window.scrollBy(0, n.getBoundingClientRect().top - top); else window.scrollTo(0, y);
  S.sig = dataSig();
}
const calm = (ms) => (S.calmUntil = Date.now() + (ms || 2500)); // kurz nach eigener Änderung kein Live-Neuzeichnen
// Änderung sofort anzeigen, im Hintergrund speichern; bei Fehler zurückdrehen
async function optimistic(apply, save, anchorSel, undo) {
  calm(); apply(); paint(anchorSel);
  try { await save(); calm(1500); return true; } catch (e) { if (undo) undo(); paint(anchorSel); toast('Nicht gespeichert: ' + e.message); return false; }
}
// kleines Auswahlmenü für den Status (statt Durchklicken)
function closeMenu() { document.querySelectorAll('.stmenu').forEach((x) => x.remove()); document.removeEventListener('keydown', menuKey); }
function menuKey(e) { if (e.key === 'Escape') closeMenu(); }
function statusMenu(btn, key, pick) {
  closeMenu();
  const a = S.asg[key]; if (!a) return; const r = btn.getBoundingClientRect();
  const m = document.createElement('div'); m.className = 'stmenu'; m.setAttribute('role', 'menu');
  m.innerHTML = STATUS.map((st) => `<button role="menuitem" data-st="${st}" class="${a.status === st ? 'on' : ''}"><span class="lg ${st}"></span>${ST_LABEL[st]}${a.status === st ? ' ✓' : ''}</button>`).join('')
    + (a.note ? `<div class="stm-note">💬 ${esc(a.note)}</div>` : '') + (a.updated_at ? `<div class="stm-note muted">zuletzt ${esc(ago(a.updated_at))}</div>` : '');
  document.body.appendChild(m);
  const w = m.offsetWidth; const h = m.offsetHeight;
  let top = r.bottom + 4; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
  m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px'; m.style.top = top + 'px';
  m.querySelectorAll('[data-st]').forEach((x) => (x.onclick = (e) => { e.stopPropagation(); closeMenu(); pick(x.dataset.st); }));
  m.onclick = (e) => e.stopPropagation();
  setTimeout(() => document.addEventListener('click', closeMenu, { once: true }), 0);
  document.addEventListener('keydown', menuKey);
  const y0 = window.scrollY; const onScroll = () => { if (!document.querySelector('.stmenu')) return window.removeEventListener('scroll', onScroll); if (Math.abs(window.scrollY - y0) > 60) { closeMenu(); window.removeEventListener('scroll', onScroll); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  m.querySelector('button.on, button').focus();
}
function ago(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (isNaN(min)) return ''; if (min < 1) return 'gerade eben'; if (min < 60) return 'vor ' + min + ' Min.';
  const h = Math.round(min / 60); if (h < 24) return 'vor ' + h + ' Std.'; const d = Math.round(h / 24); return d === 1 ? 'gestern' : 'vor ' + d + ' Tagen';
}
// unbesetzte Einsätze an alle ausschreiben
async function offerSlots(keys, anchorSel) {
  if (!keys.length) return;
  const rows = keys.map((k) => ({ slot_key: k, note: '' })); const po = S.offers;
  const ok = await optimistic(() => { S.offers = (S.offers || []).filter((o) => !keys.includes(o.slot_key)).concat(rows.map((r) => Object.assign({ created_at: nowISO() }, r))); }, () => store.saveOffers(rows), anchorSel, () => (S.offers = po));
  if (!ok) return;
  const dates = [...new Set(allSlots().filter((x) => keys.includes(x.key)).map((x) => x.date))].sort();
  const ids = S.techs.filter((t) => t.active !== false && t.email).map((t) => t.id);
  notify('techs', ids, 'Offener Einsatz KOM27 – hast du Zeit?', `${dates.slice(0, 4).map((d) => fmtDate(d)).join(', ')}${dates.length > 4 ? ' …' : ''} · in der App auf „Ich hätte Zeit“ tippen`, 'offer');
  toast(`${keys.length === 1 ? 'Einsatz' : keys.length + ' Einsätze'} ausgeschrieben – Push an alle mit 🔔`);
}

/* ---------------- Tage / Plätze von Hand entfernen ---------------- */
// Entfernte Einträge stehen in plan.removed und werden bei jedem neuen Einlesen wieder herausgenommen.
const rmCount = (p) => (p && p.removed ? p.removed.days.length + p.removed.slots.length : 0);
// Fingerabdruck eines Platzes/Tages: ändert sich die Excel dort, gilt das Entfernen nicht mehr
const slotSig = (s) => [s.zeit || '', s.va || '', s.excelName || ''].join('|');
const daySig = (d) => d.slots.map(slotSig).sort().join('¦');
function applyRemovals(plan, rem) {
  const rd = {}; ((rem && rem.days) || []).forEach((x) => (rd[x.date] = x)); const rs = {}; ((rem && rem.slots) || []).forEach((x) => (rs[x.key] = x));
  const out = { days: [], slots: [] }; const back = [];
  plan.days = plan.days.filter((d) => {
    const r = rd[d.date]; if (!r) return true;
    if (r.sig && r.sig !== daySig(d)) { back.push(`${fmtDate(d.date)}: Tag war entfernt, hat sich in der Excel geändert – wieder eingeblendet`); return true; }
    out.days.push({ date: d.date, day: d, sig: daySig(d) }); return false;
  });
  plan.days.forEach((d) => { d.slots = d.slots.filter((s) => {
    const r = rs[s.key]; if (!r) return true;
    if (r.sig && r.sig !== slotSig(s)) { back.push(`${fmtDate(d.date)}: entfernter Platz hat sich in der Excel geändert (jetzt ${s.excelName ? s.excelName + ', ' : ''}${s.zeit || 'Zeit offen'}) – wieder eingeblendet`); return true; }
    out.slots.push({ key: s.key, date: d.date, slot: s, sig: slotSig(s) }); return false;
  }); });
  plan.removed = out; return back;
}
async function removeFromPlan(kind, id) {
  const p = JSON.parse(JSON.stringify(S.plan)); const rem = p.removed || { days: [], slots: [] };
  let keys = []; let what = '';
  if (kind === 'day') {
    const d = p.days.find((x) => x.date === id); if (!d) return;
    keys = d.slots.map((s) => s.key); what = fmtDate(id); rem.days.push({ date: id, day: d, sig: daySig(d) }); p.days = p.days.filter((x) => x !== d);
  } else {
    const d = p.days.find((x) => x.slots.some((s) => s.key === id)); if (!d) return;
    const sl = d.slots.find((s) => s.key === id); keys = [id]; what = `${fmtDate(d.date)} ${sl.zeit || ''}`.trim();
    rem.slots.push({ key: id, date: d.date, slot: sl, sig: slotSig(sl) }); d.slots = d.slots.filter((s) => s.key !== id);
  }
  const asg = keys.map((k) => S.asg[k]).filter(Boolean);
  const active = asg.filter((a) => a.tech_id && a.status !== 'abgesagt');
  if (active.length) {
    const names = [...new Set(active.map((a) => ((techById(a.tech_id) || {}).name || '?').split(' ')[0]))].join(', ');
    if (!confirm(`${what}: ${names} ist dafür eingeteilt.\n\nDie Einteilung wird gelöscht${active.some((a) => a.status !== 'geplant') ? ' und per Push Bescheid gegeben' : ''}. Entfernen?`)) return;
  }
  p.removed = rem;
  const prevPlan = S.plan; const prevAsg = Object.assign({}, S.asg);
  const ok = await optimistic(() => { S.plan = p; keys.forEach((k) => delete S.asg[k]); },
    async () => { await store.savePlan(p); if (asg.length) await store.deleteAssignments(asg.map((a) => a.slot_key)); }, null,
    () => { S.plan = prevPlan; S.asg = prevAsg; });
  if (!ok) return;
  active.filter((a) => a.status !== 'geplant').forEach((a) => notify('techs', [a.tech_id], 'Einsatz entfällt – KOM27', `${what}: Der Einsatz wurde aus der Planung genommen.`, 'rm-' + a.slot_key));
  toast(`${kind === 'day' ? 'Tag' : 'Platz'} ${what} entfernt – rückgängig über „🗑 Entfernt“ oben`);
}
async function restoreToPlan(kind, id) {
  const p = JSON.parse(JSON.stringify(S.plan)); const rem = p.removed; if (!rem) return;
  if (kind === 'day') {
    const r = rem.days.find((x) => x.date === id); if (!r) return;
    rem.days = rem.days.filter((x) => x !== r); p.days.push(r.day); p.days.sort((a, b) => a.date.localeCompare(b.date));
  } else {
    const r = rem.slots.find((x) => x.key === id); if (!r) return;
    const d = p.days.find((x) => x.date === r.date); if (!d) return toast('Erst den ganzen Tag wiederherstellen.');
    rem.slots = rem.slots.filter((x) => x !== r); d.slots.push(r.slot); d.slots.sort((a, b) => (a.idx || 0) - (b.idx || 0));
  }
  const prev = S.plan;
  if (await optimistic(() => (S.plan = p), () => store.savePlan(p), null, () => (S.plan = prev))) toast('Wiederhergestellt ✓');
}
function removedBar() {
  const r = S.plan && S.plan.removed; if (!rmCount(S.plan)) return '';
  const list = r.days.map((x) => ({ t: x.date, h: `<b>${esc(fmtDate(x.date))}</b> · ganzer Tag (${x.day.slots.length} ${x.day.slots.length === 1 ? 'Platz' : 'Plätze'})`, b: `data-rsday="${x.date}"` }))
    .concat(r.slots.map((x) => ({ t: x.date, h: `<b>${esc(fmtDate(x.date))}</b> · Platz ${esc(x.slot.zeit || '')} ${esc(x.slot.va || '')}`, b: `data-rsslot="${esc(x.key)}"` })))
    .sort((a, b) => a.t.localeCompare(b.t));
  return `<details class="removed"><summary>🗑 Entfernt (${list.length}) – bleiben auch beim nächsten Einlesen draußen</summary>
    <ul>${list.map((x) => `<li><span>${x.h}</span><button class="btn small" ${x.b}>Wiederherstellen</button></li>`).join('')}</ul></details>`;
}
function wireRemove() {
  document.querySelectorAll('[data-rmday]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); removeFromPlan('day', b.dataset.rmday); }));
  document.querySelectorAll('[data-rmslot]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); removeFromPlan('slot', b.dataset.rmslot); }));
  document.querySelectorAll('[data-rsday]').forEach((b) => (b.onclick = () => restoreToPlan('day', b.dataset.rsday)));
  document.querySelectorAll('[data-rsslot]').forEach((b) => (b.onclick = () => restoreToPlan('slot', b.dataset.rsslot)));
}

/* ---------------- Excel-Abgleich beim Neu-Einlesen ---------------- */
function diffPlans(old, neu) {
  const today = todayISO();
  const oS = {}; old.days.forEach((d) => d.slots.forEach((x) => (oS[x.key] = Object.assign({ cancelled: d.cancelled }, x))));
  const nS = {}; const nDay = {}; neu.days.forEach((d) => { nDay[d.date] = d; d.slots.forEach((x) => (nS[x.key] = Object.assign({ cancelled: d.cancelled }, x))); });
  const items = []; const moves = []; const drops = [];
  const taken = new Set(Object.values(S.asg).filter((a) => a.tech_id && nS[a.slot_key]).map((a) => a.slot_key));
  const nm = (id) => ((techById(id) || {}).name || '?').split(' ')[0];
  Object.values(S.asg).filter((a) => a.tech_id && a.status !== 'abgesagt').forEach((a) => {
    const o = oS[a.slot_key]; const n = nS[a.slot_key];
    if (!o || o.date < today) return;
    if (!n) { // Platz gibt es so nicht mehr – passenden neuen Platz am selben Tag suchen
      const c0 = (nDay[o.date] ? nDay[o.date].slots : []).filter((x) => !taken.has(x.key));
      const c = c0.find((x) => x.zeit === o.zeit && x.va === o.va) || c0.find((x) => x.zeit === o.zeit) || c0.find((x) => x.va && x.va === o.va) || (c0.length === 1 ? c0[0] : null);
      if (c) {
        taken.add(c.key); moves.push({ from: a.slot_key, to: c.key });
        if ((c.zeit || '') !== (o.zeit || '')) items.push({ type: 'time', key: c.key, tech_id: a.tech_id, notify: true, text: `${fmtDate(o.date)} · ${nm(a.tech_id)}: Zeit ${o.zeit || '?'} → ${c.zeit || '?'}` });
        else items.push({ type: 'moved', key: c.key, tech_id: a.tech_id, text: `${fmtDate(o.date)} · ${nm(a.tech_id)}: Eintrag in der Excel geändert, Einteilung übernommen` });
      } else if (Object.values(S.asg).some((b) => b !== a && b.tech_id === a.tech_id && b.status !== 'abgesagt' && nS[b.slot_key] && nS[b.slot_key].date === o.date)) {
        drops.push(a.slot_key); // derselbe Techniker ist an dem Tag schon eingeteilt (parallele VAs = ein Einsatz)
        items.push({ type: 'moved', key: a.slot_key, tech_id: a.tech_id, text: `${fmtDate(o.date)} · ${nm(a.tech_id)}: doppelte Einteilung zusammengeführt (parallele Veranstaltungen)` });
      } else items.push({ type: 'gone', key: a.slot_key, tech_id: a.tech_id, notify: true, text: `${fmtDate(o.date)} ${o.zeit || ''} ${o.va || ''}: Einsatz von ${nm(a.tech_id)} steht nicht mehr in der Excel` });
      return;
    }
    if ((n.zeit || '') !== (o.zeit || '')) items.push({ type: 'time', key: n.key, tech_id: a.tech_id, notify: true, text: `${fmtDate(n.date)} · ${nm(a.tech_id)}: Zeit ${o.zeit || '?'} → ${n.zeit || '?'}` });
    if (n.cancelled && !o.cancelled) items.push({ type: 'cancel', key: n.key, tech_id: a.tech_id, notify: true, text: `${fmtDate(n.date)} ${n.va || ''}: Veranstaltung abgesagt – ${nm(a.tech_id)} war eingeteilt` });
  });
  const added = Object.keys(nS).filter((k) => !oS[k] && nS[k].date >= today && !moves.some((m) => m.to === k));
  const ad = [...new Set(added.map((k) => nS[k].date))].sort();
  if (added.length) items.unshift({ type: 'new', text: `${added.length} ${added.length === 1 ? 'neuer Platz' : 'neue Plätze'} für Techniker: ${ad.slice(0, 6).map((d) => fmtDate(d)).join(', ')}${ad.length > 6 ? ' …' : ''}` });
  return { items, moves, drops };
}
const CHG_ICON = { new: '➕', time: '🕑', moved: '↪', gone: '❗', cancel: '🚫' };
function changesBanner() {
  const c = S.plan && S.plan.changes; if (!c || !c.items || !c.items.length || ls.get('kom27-chg-seen') === c.at) return '';
  const aff = [...new Set(c.items.filter((i) => i.notify && i.tech_id).map((i) => i.tech_id))];
  return `<div class="changes" id="chg"><div class="chg-head"><b>🔄 Änderungen in der Excel seit dem letzten Einlesen</b><span class="spacer"></span>
    ${aff.length ? `<button class="btn small primary" id="chgNotify">📲 Betroffene informieren (${aff.length})</button>` : ''}<button class="btn small" id="chgHide">Ausblenden</button></div>
    <ul>${c.items.map((i) => `<li class="chg-${i.type}">${CHG_ICON[i.type] || '•'} ${esc(i.text)}${i.type === 'gone' && S.asg[i.key] ? ` <button class="linkbtn danger" data-chgdel="${esc(i.key)}">Einteilung löschen</button>` : ''}</li>`).join('')}</ul></div>`;
}
function wireChanges() {
  if (!$('#chg')) return; const c = S.plan.changes;
  $('#chgHide').onclick = () => { ls.set('kom27-chg-seen', c.at); renderMaster(); };
  if ($('#chgNotify')) $('#chgNotify').onclick = async () => {
    const by = {}, askBy = {}; const stamp = nowISO(); const upd = {};
    // gespeichert wird beides in einem Rutsch: die neue Anfrage und der Hinweis, der beim Techniker stehen bleibt
    const merke = (k, extra) => { const a = S.asg[k]; if (!a) return; upd[k] = Object.assign({}, upd[k] || a, extra, { updated_at: stamp }); };
    c.items.filter((i) => i.notify && i.tech_id).forEach((i) => {
      // wer nur eingeplant ist, wird bei einer Zeitänderung gleich mit angefragt – sonst käme eine Mitteilung zu einem Einsatz, den er in der App gar nicht sieht
      const a = i.key && S.asg[i.key];
      const nurGeplant = a && a.tech_id === i.tech_id && a.status === 'geplant';
      if (nurGeplant && i.type !== 'time') return; // entfallener Einsatz, den er nie gesehen hat
      const txt = i.text.replace(/ · [^:]+:/, ':');
      (by[i.tech_id] = by[i.tech_id] || []).push(txt);
      if (a && a.tech_id === i.tech_id && i.type !== 'gone') merke(i.key, { chg_txt: txt, chg_at: stamp });
      if (nurGeplant) { (askBy[i.tech_id] = askBy[i.tech_id] || []).push(i.key); merke(i.key, { status: 'angefragt', requested_at: a.requested_at || stamp }); }
    });
    const liste = Object.values(upd);
    if (liste.length) {
      try { await store.saveAssignments(liste); liste.forEach((x) => (S.asg[x.slot_key] = x)); }
      catch (e) { return toast('Konnte nicht gespeichert werden – bitte nochmal'); }
    }
    Object.entries(by).forEach(([id, l]) => {
      const neu = !!askBy[id];
      notify('techs', [id], neu ? 'Neue Einsatzanfrage KOM27' : 'Änderung im KOM27-Plan',
        l.slice(0, 3).join(' · ') + (l.length > 3 ? ' …' : '') + (neu ? ' – bitte in der App zu- oder absagen.' : ' – steht auch in der App bei deinem Einsatz.'), 'chg-' + c.at);
    });
    toast(`${Object.keys(by).length} Techniker informiert${Object.keys(askBy).length ? `, davon ${Object.keys(askBy).length} direkt angefragt` : ''}`);
    paint();
  };
  document.querySelectorAll('[data-chgdel]').forEach((b) => (b.onclick = () => { const k = b.dataset.chgdel; const prev = S.asg[k]; optimistic(() => delete S.asg[k], () => store.deleteAssignments([k]), '#chg', () => (S.asg[k] = prev)); }));
}
// Technik-Katalog für den Demo-Modus (online kommt er aus der Datenbank)
const DEMO_CAT = [['Ton', 'Handmikrofon', 'Saal 1+2 bis 16, Saal 3+4 bis 8 kabellose Mikrofone', 16, true], ['Ton', 'Headsetmikrofon', '', 8, true], ['Ton', 'Shure Axient (Funkstrecke)', '4 Stück im Haus – zählen extra', 4, false, ['Saal 1', 'Saal 2', 'Saal 3', 'Saal 4', 'Seminar 1', 'Foyer', 'Konferenzzone'], 4], ['Ton', 'Deckenmikrofon', 'fest installiert – in Seminar 2 und 3 das einzige Mikrofon', null, false, ['Seminar 2', 'Seminar 3'], 1], ['Ton', 'Rednerpult mit Mikrofon', '', 2], ['Ton', 'Audiomitschnitt', '', null],
  ['Bild', 'LED-Wand / Display', 'LED-Wand in den Sälen, Display in den Seminarräumen', null], ['Bild', 'Mobiler HDMI-Anschluss', 'für LED-Wand oder Display', null], ['Bild', 'Präsentationslaptop mit Officepaket', '', 4], ['Bild', 'Presenter', '', 4], ['Bild', 'Vorschaumonitor', '', 2],
  ['Konferenz', 'Diskussionsanlage', 'kabelgebundene Sprechstellen', null], ['Aufzeichnung & Stream', 'Webex-Meeting (statische Kamera)', '', null], ['Aufzeichnung & Stream', 'Recording / Videomitschnitt', 'Startzeit angeben – alle werden 5 Min vorher erinnert', null],
  ['Bestuhlung', 'Reihenbestuhlung', 'Anzahl Plätze angeben', null], ['Bestuhlung', 'Stehtische', '', 12], ['Bestuhlung', 'Bühne', 'mit Rednerpult, wenn gewünscht', null], ['Sonstiges', 'Catering im Raum', 'Zeiten in die Bemerkung', null]
].map(([grp, name, hint, stock, funk, rooms, maxroom], i) => ({ grp, name, hint, stock, funk: !!funk, rooms: rooms || [], maxroom: maxroom == null ? null : maxroom, sort: (i + 1) * 10, active: true }));
// Versteckter Planungsbereich: erscheint nur, wenn jemand den Code eintippt
const X40_CODE = '2und40';
const x40 = () => ls.get('kom27-x40') === '1';
function x40Toggle() {
  const on = !x40();
  ls.set('kom27-x40', on ? '1' : '0');
  toast(on ? 'Planungsbereich ist sichtbar' : 'Planungsbereich ist wieder versteckt');
  if (window.KOM27Plan) KOM27Plan.reset();
  if (S.tab === 'plan2') S.tab = 'plan';
  if (S.techTab === 'plan') S.techTab = 'jobs';
  paint();
}
(function () {
  let buf = '';
  const angemeldet = () => !!S.user && !document.querySelector('.card.login'); // auf der Anmeldeseite reagiert der Code nicht
  document.addEventListener('keydown', (e) => {
    if (!angemeldet() || e.key.length !== 1 || e.metaKey || e.ctrlKey) return;
    buf = (buf + e.key.toLowerCase()).slice(-12);
    if (buf.endsWith(X40_CODE)) { buf = ''; x40Toggle(); }
  });
  document.addEventListener('input', (e) => {
    if (!angemeldet()) return;
    const t = e.target; if (!t || !t.value || typeof t.value !== 'string') return;
    if (t.value.toLowerCase().trim().endsWith(X40_CODE)) { t.value = t.value.slice(0, -X40_CODE.length).trim(); x40Toggle(); }
  });
})();
let akTimer = null; let akFilter = null;
// Erinnerungskarte neu zeichnen (Minuten bis zur Uhrzeit, „bald“, „JETZT“)
function akPaint() {
  const karten = document.querySelectorAll('.alarm-card');
  if (!karten.length) return false;
  const tmp = document.createElement('div'); tmp.innerHTML = komAlarmCard(akFilter);
  const neu = tmp.querySelector('.alarm-card'); if (!neu) return true;
  karten.forEach((e) => (e.innerHTML = neu.innerHTML));
  return true;
}
function wireAlarmCard(erlaubt) {
  akFilter = erlaubt || null;
  clearInterval(akTimer); akTimer = null;
  if (!document.querySelector('.alarm-card')) return;
  akTimer = setInterval(() => { if (!akPaint()) { clearInterval(akTimer); akTimer = null; } }, 15000);
}
const unavOf = (techId, day) => S.unav.find((u) => u.tech_id === techId && u.day === day);
// Nach einer Absage steht der Tag auch im Plan als „kann nicht“ – so sieht die Planung sofort, dass der Techniker weg ist
async function offAfterDecline(t, keys, note) {
  if (!t) return;
  const dates = [...new Set(allSlots().filter((x) => keys.includes(x.key)).map((x) => x.date))];
  for (const day of dates) {
    if (unavOf(t.id, day)) continue;
    const anderer = allSlots().some((x) => x.date === day && !keys.includes(x.key) && S.asg[x.key] && S.asg[x.key].tech_id === t.id && ['angefragt', 'zugesagt'].includes(S.asg[x.key].status));
    if (anderer) continue; // an dem Tag läuft noch ein anderer Einsatz
    const txt = ('Absage' + (note ? ' – ' + note : '')).slice(0, 120);
    try { await store.setUnav(t.id, day, txt, false); if (DEMO && unavAuto(t.id, day)) await DemoStore.confirmUnav(t.id, [day]); S.unav = S.unav.filter((u) => !(u.tech_id === t.id && u.day === day)).concat([{ tech_id: t.id, day, note: txt, confirmed: true }]); }
    catch (e) { /* „kann nicht“ ist nur ein Zusatz – die Absage selbst steht schon */ }
  }
}
const allDays = () => (S.plan ? S.plan.days : []);
const allSlots = () => allDays().flatMap((d) => d.slots.map((s) => Object.assign({ day: d }, s)));
const techById = (id) => S.techs.find((t) => t.id === id);
const myTech = () => S.techs.find((t) => (t.email || '').toLowerCase() === S.user.email);
// Techniker mit eigenem Chef: die verbindliche Zusage gibt der Projektleiter
const mgrMail = (t) => ((t && t.manager_email) || '').trim().toLowerCase();
const hasMgr = (t) => !!mgrMail(t);
const mgrLabel = (t) => (t && t.company ? t.company : mgrMail(t) || 'deinem Projektleiter');
const myTeam = () => S.techs.filter((t) => hasMgr(t) && mgrMail(t) === S.user.email);

function matchTech(name) {
  if (!name) return null;
  const n = name.toLowerCase().trim();
  const al = (t) => (t.aliases || '').split(',').map((a) => a.trim().toLowerCase()).filter(Boolean);
  const hit = S.techs.find((t) => t.name.toLowerCase() === n || al(t).includes(n));
  if (hit) return hit;
  const first = n.split(/\s+/)[0].replace(/\.$/, '');
  const c = S.techs.filter((t) => t.name.toLowerCase().split(/\s+/)[0] === first);
  if (c.length === 1) return c[0];
  // Rufname und Taufname sind oft verschieden: „Sebastian" in der Excel, „Basti" in der App.
  // Die E-Mail verrät die Verbindung – sebastian.hellfritz@… gehört zu Basti.
  const m = S.techs.filter((t) => (t.email || '').toLowerCase().split('@')[0].split(/[._\-+]/).filter(Boolean).includes(first));
  return m.length === 1 ? m[0] : null;
}

/* ---------------- Auto-Einteilung ---------------- */
function autoAssign() {
  const today = todayISO();
  const slots = allSlots().filter((s) => s.date >= today && !s.day.cancelled && !s.day.free);
  const active = S.techs.filter((t) => t.active !== false);
  const changes = {};
  const cur = (k) => changes[k] || S.asg[k];
  const isOpen = (a) => !a || !a.tech_id || a.status === 'abgesagt';
  const busy = {}; const load = {};
  const mark = (date, id) => { (busy[date] = busy[date] || new Set()).add(id); load[id] = (load[id] || 0) + 1; };
  slots.forEach((s) => { const a = S.asg[s.key]; if (a && a.tech_id && a.status !== 'abgesagt') mark(s.date, a.tech_id); });
  const declined = (s) => new Set((cur(s.key) || {}).declined || []);
  const tl = timelines();
  const restOk = (s, id) => !conflictsFor(id, s, tl).some((c) => c.kind === 'rest' || c.kind === 'overlap');
  const freeBasic = (s, id) => !(busy[s.date] && busy[s.date].has(id)) && !declined(s).has(id) && !unavOf(id, s.date);
  const free = (s, id) => freeBasic(s, id) && restOk(s, id);
  const set = (s, id) => { const prev = S.asg[s.key] || {}; changes[s.key] = { slot_key: s.key, tech_id: id, status: 'geplant', note: '', declined: prev.declined || [], requested_at: null, updated_at: nowISO() }; mark(s.date, id); (tl[id] = tl[id] || []).push({ key: s.key, date: s.date, zeit: s.zeit, sp: spanAbs(s) }); };
  const byLoad = () => active.map((t) => t.id).sort((a, b) => (load[a] || 0) - (load[b] || 0));

  // 1) Namen, die schon in der Excel stehen
  slots.forEach((s) => { if (!isOpen(cur(s.key))) return; const t = matchTech(s.excelName); if (t && t.active !== false && freeBasic(s, t.id)) set(s, t.id); }); // Excel-Vorgabe gilt, Ruhezeit wird ggf. als Hinweis angezeigt
  // 2) Mehrtägige Veranstaltungen: gleiche Person über alle Tage
  const groups = {}; slots.forEach((s) => { if (s.group) (groups[s.group] = groups[s.group] || []).push(s); });
  Object.values(groups).forEach((g) => {
    const byDate = {}; g.forEach((s) => (byDate[s.date] = byDate[s.date] || []).push(s));
    const dates = Object.keys(byDate).sort();
    const lanes = Math.max(...dates.map((d) => byDate[d].length));
    for (let l = 0; l < lanes; l++) {
      const lane = dates.map((d) => byDate[d][l]).filter(Boolean);
      const open = lane.filter((s) => isOpen(cur(s.key)));
      if (!open.length) continue;
      const existing = lane.map((s) => cur(s.key)).filter((a) => a && a.tech_id && a.status !== 'abgesagt').map((a) => a.tech_id);
      const cands = [...new Set([...existing, ...byLoad()])];
      const all = cands.find((id) => open.every((s) => free(s, id)));
      if (all) open.forEach((s) => set(s, all));
      else open.forEach((s) => { const id = cands.find((x) => free(s, x)); if (id) set(s, id); });
    }
  });
  // 3) Einzelne Tage – möglichst gleichmäßig verteilen
  slots.forEach((s) => { if (!isOpen(cur(s.key))) return; const id = byLoad().find((x) => free(s, x)); if (id) set(s, id); });
  return Object.values(changes);
}

/* ---------------- Render: Login ---------------- */
// Datenschutz / Impressum / Konto löschen – unten auf jeder Seite
const legalFoot = () => `<nav class="legal-links"><a href="datenschutz.html">Datenschutz</a>${S.user && !DEMO && !S.preview ? '<span>·</span><button type="button" class="linkbtn" data-delacc>Konto löschen</button>' : ''}</nav>`;
function privacyNote() {
  if (ls.get('kom27-info-ok') || document.querySelector('.privbar')) return;
  const d = document.createElement('div'); d.className = 'privbar'; d.setAttribute('role', 'note');
  d.innerHTML = '<span>🔒 Keine Cookies, kein Tracking. Die App speichert nur, was technisch nötig ist – z. B. damit du angemeldet bleibst. <a href="datenschutz.html">Datenschutz</a></span><button type="button" class="btn small">Verstanden</button>';
  d.querySelector('button').onclick = () => { ls.set('kom27-info-ok', 1); d.remove(); };
  document.body.appendChild(d);
}
document.addEventListener('click', async (ev) => {
  if (!ev.target.closest('[data-delacc]')) return;
  if (!confirm('Konto wirklich löschen?\n\nDeine Anmeldung und Push-Benachrichtigungen werden sofort gelöscht. Deine Einsätze und Arbeitszeiten bleiben bei der Planung, soweit sie für die Abrechnung nötig sind.\n\nDu kannst später jederzeit ein neues Konto anlegen.')) return;
  try { await store.deleteMe(); S.user = null; ls.del('kom27-last-email'); renderLogin('Dein Konto wurde gelöscht.'); } catch (e) { toast('Löschen hat nicht geklappt: ' + (e.message || e)); }
});
// Techniker: zugesagten Einsatz nicht selbst absagen, sondern Absage beantragen – der Master gibt frei
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-cancelreq]'); if (!b) return;
  const key = b.dataset.cancelreq; const sl = allSlots().find((x) => x.key === key); const t = S.asg[key] && techById(S.asg[key].tech_id); if (!t || !sl) return;
  const r = prompt(`Absage${S.mgrMode ? ' für ' + t.name : ''} am ${fmtDate(sl.date)} ${sl.zeit || ''} beantragen?\n\nDer Einsatz bleibt zugesagt, bis ${CFG.senderName} die Absage freigibt.\nKurzer Grund (bitte angeben):`, '');
  if (r === null) return;
  const prev = S.asg[key];
  const ok = await optimistic(() => (S.asg[key] = Object.assign({}, prev, { tech_reply: 'absage_wunsch', tech_reply_note: r.trim(), tech_reply_at: nowISO() })), () => store.requestCancel(S.user.email, key, r.trim()), null, () => (S.asg[key] = prev));
  if (!ok) return;
  const sh = document.getElementById('sheet'); if (sh) { sh.remove(); document.body.classList.remove('noscroll'); }
  notify('admins', [], S.mgrMode ? `🙋 ${mgrLabel(t)}: Absage für ${firstName(t)}` : `🙋 ${firstName(t)} möchte absagen`, `${fmtDate(sl.date)} ${sl.zeit || ''}${r.trim() ? ' – „' + r.trim() + '“' : ''} · bitte unter „Anfragen“ freigeben oder ablehnen`, 'cancelreq-' + key);
  toast(`Absage beantragt – ${CFG.senderName} entscheidet`);
});
// Kann-nicht an einem Tag mit Zusage → automatisch Absage-Wunsch (Master entscheidet)
async function autoCancelReq(t, slots, note) {
  for (const sl of slots || []) {
    const a = S.asg[sl.key]; if (!a || a.status !== 'zugesagt' || a.tech_reply === 'absage_wunsch') continue;
    const txt = 'kann nicht eingetragen' + (note ? ': ' + note : '');
    try { await store.requestCancel(S.user.email, sl.key, txt); S.asg[sl.key] = Object.assign({}, a, { tech_reply: 'absage_wunsch', tech_reply_note: txt, tech_reply_at: nowISO() }); } catch (e) { /* bleibt eingeteilt */ }
  }
}
// Techniker aus einem Einsatz austragen: Platz wird wieder „unbesetzt“, er wird dafür nicht erneut vorgeschlagen
const releaseAsg = (prev, why) => Object.assign({}, prev, { tech_id: null, status: 'geplant', note: why ? 'frei: ' + (techById(prev.tech_id) || {}).name + ' – ' + why : '', declined: [...new Set([...(prev.declined || []), prev.tech_id].filter(Boolean))], requested_at: null, tech_reply: null, tech_reply_note: null, tech_reply_at: null, updated_at: nowISO() });
// Master: Absage-Wunsch freigeben oder ablehnen
function decideCancel(key, ok, after) {
  const prev = S.asg[key]; if (!prev) return; const t = techById(prev.tech_id); const sl = allSlots().find((x) => x.key === key);
  const a = ok ? releaseAsg(prev, prev.tech_reply_note || 'Absage freigegeben')
    : Object.assign({}, prev, { tech_reply: null, tech_reply_note: null, tech_reply_at: null, updated_at: nowISO() });
  return optimistic(() => (S.asg[key] = a), async () => {
    await store.saveAssignments([a]);
    if (t) notify('techs', [t.id], ok ? 'Absage bestätigt' : 'Einsatz bleibt bestehen', `KOM27 ${sl ? fmtDate(sl.date) + ' ' + (sl.zeit || '') : ''} – ${ok ? 'du bist ausgetragen. Danke für die Info!' : 'bitte melde dich bei ' + CFG.senderName + ', falls es wirklich nicht geht.'}`, 'cw-' + key);
    toast(ok ? `Absage freigegeben – ${t ? firstName(t) : ''} ist ausgetragen, der Platz ist wieder unbesetzt.` : 'Abgelehnt – Einsatz bleibt zugesagt');
    if (after) after();
  }, null, () => (S.asg[key] = prev));
}
// Abwesenheit gilt sofort – nur bei einem zugesagten Einsatz an dem Tag muss der Master bestätigen
const unavAuto = (tid, day) => !allSlots().some((x) => x.date === day && S.asg[x.key] && S.asg[x.key].tech_id === tid && S.asg[x.key].status === 'zugesagt');
// Alles, was der Master bestätigen muss
function pendingItems() {
  const today = todayISO(); const out = [];
  allSlots().filter((s) => s.date >= today && S.asg[s.key] && S.asg[s.key].status === 'zugesagt' && S.asg[s.key].tech_reply === 'absage_wunsch').sort((a, b) => a.date.localeCompare(b.date))
    .forEach((s) => out.push({ kind: 'cancel', s, a: S.asg[s.key], t: techById(S.asg[s.key].tech_id) }));
  S.techs.forEach((t) => {
    const days = (S.unav || []).filter((u) => u.tech_id === t.id && u.confirmed === false && u.day >= today).map((u) => u.day).sort();
    const rs = []; days.forEach((d) => { const u = unavOf(t.id, d); const last = rs[rs.length - 1]; if (last && addDays(last.to, 1) === d && last.note === (u.note || '')) { last.to = d; last.days.push(d); } else rs.push({ from: d, to: d, note: u.note || '', days: [d] }); });
    rs.forEach((r) => out.push({ kind: 'unav', t, r }));
  });
  return out;
}
const bellHtml = () => { if (!S.admin || S.preview) return ''; const n = pendingItems().length; return `<button class="bell ${n ? 'has' : ''}" id="bell" title="${n ? n + ' zu bestätigen' : 'Nichts zu bestätigen'}" aria-label="Zu bestätigen: ${n}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>${n ? `<b>${n}</b>` : ''}</button>`; };
function openBell() {
  const items = pendingItems();
  const span = (r) => (r.from === r.to ? fmtDate(r.from) : fmtDate(r.from) + ' – ' + fmtDate(r.to));
  const body = items.length ? items.map((it, i) => {
    if (it.kind === 'cancel') return `<div class="bl-item cancel"><div class="bl-k">🙋 Möchte absagen</div><b>${esc(it.t ? it.t.name : '?')}</b> · ${esc(slotLine(it.s))}${it.a.tech_reply_note ? `<small>„${esc(it.a.tech_reply_note)}“</small>` : ''}<small class="muted">beantragt ${esc(ago(it.a.tech_reply_at))}</small>
      <div class="bl-act"><button class="btn danger-solid" data-blc="${esc(it.s.key)}" data-ok="1">Absage freigeben</button><button class="btn" data-blc="${esc(it.s.key)}" data-ok="0">Ablehnen – bleibt eingeteilt</button></div></div>`;
    const clash = allSlots().filter((x) => it.r.days.includes(x.date) && S.asg[x.key] && S.asg[x.key].tech_id === it.t.id && ['zugesagt', 'angefragt'].includes(S.asg[x.key].status));
    return `<div class="bl-item unav"><div class="bl-k">⛔ Kann nicht</div><b>${esc(it.t.name)}</b> · ${esc(span(it.r))} <small>${it.r.days.length} Tag${it.r.days.length > 1 ? 'e' : ''}${it.r.note ? ' · „' + esc(it.r.note) + '“' : ''}</small>
      ${clash.length ? `<small class="bl-warn">⚠ ist an ${esc(clash.map((x) => fmtDate(x.date)).join(', '))} eingeteilt${clash.some((x) => S.asg[x.key].tech_reply === 'absage_wunsch') ? ' – Absage-Wunsch steht oben' : ''}</small>` : ''}
      <div class="bl-act"><button class="btn primary" data-blu="${i}" data-ok="1">✓ Bestätigen</button><button class="btn" data-blu="${i}" data-ok="0">Ablehnen</button></div></div>`;
  }).join('') : '<p class="muted bl-empty">✓ Nichts zu bestätigen.</p>';
  const html = `<div class="sheet-bg" id="sheet"><div class="sheet bl-sheet" role="dialog" aria-modal="true" aria-label="Zu bestätigen">
    <div class="sh-top"><button class="sh-x" data-close aria-label="Schließen">✕</button><span class="pill">${items.length ? items.length + ' zu bestätigen' : 'Alles erledigt'}</span></div>
    <h2 class="bl-h">Zu bestätigen</h2><p class="note">Absagen zugesagter Einsätze und „kann nicht“ an Tagen mit zugesagtem Einsatz gelten erst, wenn du sie bestätigst. Andere Abwesenheiten gelten sofort.</p>${body}</div></div>`;
  const old = $('#sheet'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', html); document.body.classList.add('noscroll');
  const box = $('#sheet'); const close = () => { box.remove(); document.body.classList.remove('noscroll'); };
  box.onclick = (e) => { if (e.target === box) close(); }; box.querySelector('[data-close]').onclick = close;
  const reopen = () => { if (document.getElementById('sheet')) openBell(); };
  box.querySelectorAll('[data-blc]').forEach((b) => (b.onclick = () => { close(); decideCancel(b.dataset.blc, b.dataset.ok === '1', () => setTimeout(openBell, 50)); }));
  box.querySelectorAll('[data-blu]').forEach((b) => (b.onclick = async () => {
    const it = items[+b.dataset.blu]; const ok = b.dataset.ok === '1'; const prev = S.unav; const set = new Set(it.r.days);
    if (!ok && !confirm(`„Kann nicht“ von ${it.t.name} (${span(it.r)}) ablehnen? Die Tage werden gelöscht und ${firstName(it.t)} bekommt Bescheid.`)) return;
    const jobs = ok ? allSlots().filter((x) => set.has(x.date) && S.asg[x.key] && S.asg[x.key].tech_id === it.t.id && ['geplant', 'angefragt', 'zugesagt'].includes(S.asg[x.key].status)) : [];
    if (jobs.length && !confirm(`${it.t.name} ist an diesen Tagen eingeteilt:\n${jobs.map((x) => '• ' + fmtDate(x.date) + ' ' + (x.zeit || '')).join('\n')}\n\nMit dem Bestätigen wird ${firstName(it.t)} dort ausgetragen und die Plätze sind wieder unbesetzt. Fortfahren?`)) return;
    const prevAsg = jobs.map((x) => S.asg[x.key]); const rel = prevAsg.map((a) => releaseAsg(a, 'kann nicht' + (it.r.note ? ': ' + it.r.note : '')));
    close();
    await optimistic(() => { S.unav = ok ? S.unav.map((u) => (u.tech_id === it.t.id && set.has(u.day) ? Object.assign({}, u, { confirmed: true }) : u)) : S.unav.filter((u) => !(u.tech_id === it.t.id && set.has(u.day))); rel.forEach((a) => (S.asg[a.slot_key] = a)); },
      async () => { if (ok) { await store.confirmUnav(it.t.id, it.r.days); if (rel.length) await store.saveAssignments(rel); } else await store.clearUnavMany(it.t.id, it.r.days);
        notify('techs', [it.t.id], ok ? '„Kann nicht“ bestätigt ✓' : '„Kann nicht“ nicht bestätigt', `${span(it.r)} – ${ok ? 'ist eingetragen.' : 'bitte melde dich bei ' + CFG.senderName + '.'}`, 'unav-ok-' + it.t.id);
        toast(ok ? (rel.length ? `Bestätigt ✓ – ${firstName(it.t)} aus ${rel.length} ${rel.length === 1 ? 'Einsatz' : 'Einsätzen'} ausgetragen` : 'Bestätigt ✓') : 'Abgelehnt – Tage gelöscht'); }, null, () => { S.unav = prev; prevAsg.forEach((a) => (S.asg[a.slot_key] = a)); });
    setTimeout(openBell, 50);
  }));
  void reopen;
}
document.addEventListener('click', (ev) => { if (ev.target.closest('#bell')) openBell(); });
// Logo antippen = zurück zur Startseite (Master: Planung, Techniker/KOM27: Einsätze)
document.addEventListener('click', (ev) => {
  const h = ev.target.closest('[data-home]'); if (!h || ev.metaKey || ev.ctrlKey) return;
  ev.preventDefault();
  const sh = document.getElementById('sheet'); if (sh) sh.remove(); document.body.classList.remove('noscroll');
  S.tab = 'plan'; S.techTab = 'jobs'; S.filter = 'alle'; S.keep = new Set(); S.view2 = undefined; S.komWeek = undefined; S.view = undefined;
  if (S.user) paint(); window.scrollTo({ top: 0, behavior: 'smooth' });
});
function renderLogin(msg) {
  S.techTab = 'jobs'; S.komMsg = null; S.msgPick = null; // nichts vom vorherigen Konto übernehmen
  document.body.classList.remove('is-master');
  const demoTechs = DEMO ? (DemoStore.d().techs || []).filter((t) => t.email) : [];
  if (DEMO) [...new Set((DemoStore.d().techs || []).map(mgrMail).filter(Boolean))].forEach((m) => demoTechs.push({ email: m, name: 'Projektleiter ' + m.split('@')[0] }));
  $('#app').innerHTML = (window.KOM27Theme ? KOM27Theme.btn('tt-float') : '') + `
  <div class="card login">
    <h1>KOM27 Einsatzplanung</h1>
    <div class="muted">Medientechnik · ÖPP Mauerstraße</div>
    ${S.recovery ? `
      <label>Neues Passwort</label><input id="pw1" type="password" autocomplete="new-password">
      <div class="row"><button class="btn primary" id="setpw">Passwort speichern</button></div>` : `
      <label for="em">E-Mail oder Benutzername</label><input id="em" type="text" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" value="${esc(ls.get('kom27-last-email') || '')}">
      <label for="pw">Passwort</label><input id="pw" type="password" autocomplete="current-password">
      <div class="row">
        <button class="btn primary" id="in">Anmelden</button>
        <button class="btn" id="up">Erstes Mal? Konto anlegen</button>
      </div>
      <div class="row"><button class="btn small" id="forgot">Passwort vergessen</button></div>`}
    <div class="err" id="err">${esc(msg || '')}</div>
    ${DEMO ? `<div class="demo"><b>Demo-Modus</b> – noch keine Datenbank verbunden, alles bleibt in diesem Browser.<div class="row">
      <button class="btn small" data-demo="${esc(CFG.demoAdmin)}">Als Master testen</button>
      ${demoTechs.map((t) => `<button class="btn small" data-demo="${esc(t.email)}">Als ${esc(t.name)}</button>`).join('')}
      ${(DEMO ? DemoStore.d().viewers || [] : []).map((v) => `<button class="btn small" data-demo="${esc(v.email)}">Als ${esc(v.name)} (KOM27)</button>`).join('')}
    </div></div>` : ''}
  </div>${legalFoot()}`;
  privacyNote();
  // Fehlermeldungen von Supabase verständlich machen
  const deMsg = (m) => {
    m = String(m || '');
    if (/rate limit|over_email_send|429|security purposes/i.test(m)) return '⏳ Gerade wurden zu viele E-Mails verschickt. Bitte ca. 30–60 Minuten warten und dann nur EINMAL tippen. Wenn du schon eine Bestätigungs-Mail bekommen hast: die gilt weiterhin, einfach dort tippen.';
    if (/error sending (recovery|confirmation|magic link|invite)? ?e?mail|smtp|535/i.test(m)) return '📭 Der E-Mail-Versand ist gerade gestört. Bitte kurz ' + CFG.senderName + ' Bescheid geben – der kümmert sich darum.';
    if (/invalid login credentials/i.test(m)) return 'E-Mail oder Passwort stimmt nicht. Noch kein Konto? Dann „Erstes Mal? Konto anlegen“.';
    if (/email not confirmed/i.test(m)) return 'Bitte zuerst den Link in der Bestätigungs-Mail antippen (auch im Spam-Ordner schauen).';
    if (/already registered|already been registered/i.test(m)) return 'Für diese E-Mail gibt es schon ein Konto – bitte einfach anmelden oder „Passwort vergessen“ antippen.';
    if (/valid email|invalid format/i.test(m)) return 'Bitte eine gültige E-Mail-Adresse eintragen.';
    return m;
  };
  const err = (e) => ($('#err').textContent = deMsg(e.message || e));
  // Vor jeder Mail: Adresse prüfen (Tippfehler kosten sonst eine der wenigen Mails pro Stunde)
  const TYPO = [[/@gmial\.|@gmal\.|@gamil\.|@gmai\.|@gnail\./i, '@gmail.'], [/@gmail\.(de|co|con|cm)$/i, '@gmail.com'], [/@(web|gmx|t-online)\.(dee|d|ed)$/i, '@$1.de'], [/@kom27\.(com|d|dee)$/i, '@kom27.de'], [/@kom-27\./i, '@kom27.'], [/\.con$/i, '.com']];
  const mailCheck = (e) => {
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e)) { err('Bitte eine gültige E-Mail-Adresse eintragen.'); return false; }
    const fix = TYPO.reduce((x, [re, to]) => x.replace(re, to), e);
    if (fix !== e && confirm(`Meinst du vielleicht ${fix}?\n\n„OK“ = ${fix} verwenden\n„Abbrechen“ = so lassen wie eingegeben`)) { $('#em').value = fix; e = fix; ls.set('kom27-last-email', fix); }
    return confirm(`Die E-Mail geht an:\n\n${e}\n\nIst die Adresse richtig geschrieben? Pro Stunde können nur sehr wenige E-Mails verschickt werden – ein Tippfehler sperrt den Versand für alle.`) ? e : false;
  };
  // Schutz gegen Mehrfach-Tippen: während einer Anfrage alles sperren, nach einer Mail 2 Minuten warten
  const MAIL_WAIT = 120000;
  const mailLeft = () => Math.max(0, (+ls.get('kom27-mail-at') || 0) + MAIL_WAIT - Date.now());
  const lockMail = () => { const b = [$('#up'), $('#forgot')].filter(Boolean); const left = mailLeft(); b.forEach((x) => (x.disabled = left > 0)); if (left > 0) setTimeout(lockMail, Math.min(left, 5000) + 50); };
  const busy = (fn, mail) => async () => {
    if (mail && mailLeft() > 0) return err('Die E-Mail ist schon unterwegs – bitte im Postfach (auch Spam) nachsehen. Nochmal schicken geht in ' + Math.ceil(mailLeft() / 60000) + ' Min.');
    const bs = [...document.querySelectorAll('.login button')]; bs.forEach((x) => (x.disabled = true));
    try { await fn(); } finally { bs.forEach((x) => (x.disabled = false)); lockMail(); }
  };
  // Benutzername (z. B. „admin“ fürs iPad) → hinterlegte Login-Adresse
  const loginMail = (x) => { x = x.trim(); if (x.includes('@')) return x.toLowerCase(); const n = x.toLowerCase().replace(/[^a-z0-9._-]/g, ''); if (n && CFG.userLogins && CFG.userLogins[n]) return CFG.userLogins[n].toLowerCase(); return n && CFG.userAlias ? CFG.userAlias.replace('{name}', n) : x; };
  const creds = () => { const em = $('#em').value.trim(); ls.set('kom27-last-email', em); return [loginMail(em), $('#pw').value]; };
  if (S.recovery) {
    $('#setpw').onclick = async () => { try { await store.setPassword($('#pw1').value); S.recovery = false; toast('Passwort geändert'); boot(); } catch (e) { err(e); } };
    return;
  }
  $('#in').onclick = busy(async () => { try { const [e, p] = creds(); S.user = await store.signIn(e, p); boot(); } catch (e) { err(e); } });
  lockMail();
  $('#pw').onkeydown = (ev) => { if (ev.key === 'Enter') $('#in').click(); };
  $('#up').onclick = busy(async () => {
    try { const [e, p] = creds(); if (!e) throw new Error('Bitte erst die E-Mail eintragen.'); if (p.length < 8) throw new Error('Passwort bitte mit mindestens 8 Zeichen.'); const e2 = mailCheck(e); if (!e2) return; const u = await store.signUp(e2, p); ls.set('kom27-mail-at', String(Date.now())); if (u) { S.user = u; boot(); } else err('Fast fertig! Wir haben dir eine E-Mail mit dem Betreff „KOM27 Einsatzplanung – E-Mail bestätigen“ geschickt. Tippe dort auf „E-Mail bestätigen“ – danach bist du drin. (Nichts gekommen? Bitte im Spam-Ordner schauen.)'); } catch (e) { err(e); }
  }, true);
  $('#forgot').onclick = busy(async () => { try { const [e] = creds(); if (!e) throw new Error('Bitte erst die E-Mail eintragen.'); const e2 = mailCheck(e); if (!e2) return; await store.reset(e2); ls.set('kom27-mail-at', String(Date.now())); err('Link zum Zurücksetzen wurde per E-Mail geschickt. Bitte auch im Spam-Ordner schauen.'); } catch (e) { err(e); } }, true);
  document.querySelectorAll('[data-demo]').forEach((b) => (b.onclick = async () => { S.user = await store.signIn(b.dataset.demo); boot(); }));
}

/* ---------------- Render: Master ---------------- */
// Hintergrund hinter Detailfenstern wirklich festhalten (iPhone scrollt sonst mit)
(() => {
  let y = 0, locked = false;
  const sync = () => {
    const want = document.body.classList.contains('noscroll');
    if (want && !locked) { y = window.scrollY; locked = true; document.body.style.top = -y + 'px'; document.body.classList.add('scroll-lock'); }
    else if (!want && locked) { locked = false; document.body.classList.remove('scroll-lock'); document.body.style.top = ''; window.scrollTo(0, y); }
  };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // Detailfenster ohne Schließen entfernt (z. B. Logo-Klick) → Sperre trotzdem lösen
  new MutationObserver(() => { if (locked && !document.getElementById('sheet')) document.body.classList.remove('noscroll'); }).observe(document.body, { childList: true });
})();
// Live-Uhr oben im Kopf
const clockHtml = () => { const d = new Date(); return `<b>${pad(d.getHours())}:${pad(d.getMinutes())}</b><small>${WD[d.getDay()]} ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.</small>${wetterHtml()}`; };
/* ---- Wetter am Haus (Mauerstraße, Berlin) – kostenlos von open-meteo.com, ohne Konto ---- */
const WX = { 0: ['☀️', '🌙', 'klar'], 1: ['🌤️', '🌙', 'meist klar'], 2: ['⛅', '☁️', 'wolkig'], 3: ['☁️', '☁️', 'bedeckt'],
  45: ['🌫️', '🌫️', 'Nebel'], 48: ['🌫️', '🌫️', 'Reifnebel'],
  51: ['🌦️', '🌧️', 'leichter Niesel'], 53: ['🌦️', '🌧️', 'Niesel'], 55: ['🌧️', '🌧️', 'starker Niesel'],
  56: ['🌨️', '🌨️', 'gefrierender Niesel'], 57: ['🌨️', '🌨️', 'gefrierender Niesel'],
  61: ['🌦️', '🌧️', 'leichter Regen'], 63: ['🌧️', '🌧️', 'Regen'], 65: ['🌧️', '🌧️', 'starker Regen'],
  66: ['🌨️', '🌨️', 'gefrierender Regen'], 67: ['🌨️', '🌨️', 'gefrierender Regen'],
  71: ['🌨️', '🌨️', 'leichter Schnee'], 73: ['🌨️', '🌨️', 'Schnee'], 75: ['❄️', '❄️', 'starker Schnee'], 77: ['🌨️', '🌨️', 'Schneegriesel'],
  80: ['🌦️', '🌧️', 'Schauer'], 81: ['🌧️', '🌧️', 'Schauer'], 82: ['⛈️', '⛈️', 'kräftige Schauer'],
  85: ['🌨️', '🌨️', 'Schneeschauer'], 86: ['❄️', '❄️', 'Schneeschauer'],
  95: ['⛈️', '⛈️', 'Gewitter'], 96: ['⛈️', '⛈️', 'Gewitter mit Hagel'], 99: ['⛈️', '⛈️', 'Gewitter mit Hagel'] };
function wetterHtml() {
  const w = S.wx; if (!w || w.t == null) return '';
  const k = WX[w.code] || ['🌡️', '🌡️', ''];
  const titel = `${k[2] ? k[2] + ' · ' : ''}${w.t}° in Berlin${w.max != null ? ` · heute ${w.min}° bis ${w.max}°` : ''}`;
  return `<span class="wx" title="${esc(titel)}"><i aria-hidden="true">${w.tag ? k[0] : k[1]}</i>${w.t}°</span>`;
}
let wxLaeuft = false;
async function wetterLaden() {
  if (wxLaeuft) return;
  const c = ls.get('kom27-wetter');
  if (c && c.w && Date.now() - c.at < 20 * 60000) { if (!S.wx) { S.wx = c.w; clockTick(); } return; }
  if (!navigator.onLine) return;
  wxLaeuft = true;
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=52.5105&longitude=13.3855&current=temperature_2m,is_day,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FBerlin&forecast_days=1');
    if (!r.ok) throw new Error('Wetterdienst ' + r.status);
    const d = await r.json();
    S.wx = { t: Math.round(d.current.temperature_2m), code: d.current.weather_code, tag: !!d.current.is_day,
      max: Math.round(d.daily.temperature_2m_max[0]), min: Math.round(d.daily.temperature_2m_min[0]) };
    ls.set('kom27-wetter', { at: Date.now(), w: S.wx });
    clockTick();
  } catch (e) { /* ohne Wetter läuft die Seite genauso */ }
  wxLaeuft = false;
}
// Die Uhr stellt sich zur nächsten vollen Minute – und sofort, wenn das Gerät wieder aufwacht
let clockT = null;
function clockTick() {
  const c = document.getElementById('clock');
  if (c) { const h = clockHtml(); if (c.innerHTML !== h) c.innerHTML = h; }
  try { akPaint(); } catch (e) { /* Karte ist nicht überall da */ }
  try { hpTick(); } catch (e) { /* Hausplan ist nicht überall da */ }
  wetterLaden();
  clearTimeout(clockT);
  clockT = setTimeout(clockTick, Math.max(1000, Math.min(15000, 1000 * (60 - new Date().getSeconds()) + 150)));
}
clockTick();
setInterval(clockTick, 15000); // falls ein Timer unterwegs hängen bleibt
document.addEventListener('visibilitychange', () => { if (!document.hidden) clockTick(); });
['pageshow', 'focus', 'online'].forEach((e) => window.addEventListener(e, clockTick));
function header(extra) {
  return `<header class="top"><div class="top-inner">
    <a class="brand" href="./" data-home title="Zur Startseite"><span class="b-t">KOM27<span class="b-x"> Einsatzplanung</span></span><small>${DEMO ? 'Demo' : esc(S.user.email)}</small></a>
    <span class="live ${DEMO || S.liveState === 'SUBSCRIBED' ? 'on' : ''}" id="liveDot" title="Live: Änderungen erscheinen automatisch"><i></i>live</span>
    ${extra || ''}<div class="spacer"></div>
    ${bellHtml()}${dekoBtn()}${window.KOM27Theme ? KOM27Theme.btn() + (KOM27Theme.colorBtn ? KOM27Theme.colorBtn('tt-farbe') : '') : ''}<span class="clock" id="clock" aria-label="Aktuelle Uhrzeit">${clockHtml()}</span>
    <button class="btn small" id="logout" title="Abmelden"><span class="lo-t">Abmelden</span><span class="lo-i" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/></svg></span></button></div></header>`;
}

function renderMaster() {
  const nInt = (S.interest || []).filter((i) => offerOf(i.slot_key)).length;
  const tabs = [['plan', 'Planung' + (nInt ? ` <span class="tbadge" title="Meldungen auf ausgeschriebene Einsätze">🙋${nInt}</span>` : '')], ['haus', 'Haus'], ['req', 'Anfragen'], ['hours', 'Stunden'], ['abr', 'Abrechnung'], ['techs', 'Techniker'], ['kb', 'Infos']].concat(x40() ? [['plan2', 'Planen']] : []);
  const IC = { plan: '📋', haus: '🏢', req: '📨', hours: '⏱', abr: '💶', techs: '👥', kb: '📘', plan2: '📝' };
  const nav = `<nav class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}"><i class="tic">${IC[k]}</i><span>${l}</span></button>`).join('')}</nav>`;
  $('#app').innerHTML = header(nav) + `<main id="main"></main>`;
  document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { const same = S.tab === b.dataset.tab; S.tab = b.dataset.tab; renderMaster(); if (!same) window.scrollTo(0, 0); }));
  document.body.classList.add('is-master');
  $('#logout').onclick = async () => { await store.signOut(); S.user = null; renderLogin(); };
  ({ plan: renderPlan, haus: () => { const td = todayISO(); $('#main').innerHTML = `<div class="haus-wrap">${houseViewsHtml(td)}</div>`; wireHouseViews($('#main'), td); }, req: renderReq, hours: renderHours, abr: renderAbr, techs: renderTechs, plan2: () => KOM27Plan.render($('#main')), kb: () => { $('#main').innerHTML = kbHtml(); wireKb($('#main')); } })[S.tab]();
  $('#main').insertAdjacentHTML('beforeend', legalFoot());
  privacyNote();
}

// Mehrere Excel-Listen parallel: die neue Datei ersetzt nur ihren eigenen Zeitraum,
// Tage aus anderen Listen (etwa 2027) bleiben erhalten.
function mischen(plan) {
  const neu = plan.days || []; if (!neu.length) return;
  const quelle = plan.fileName || 'Liste';
  neu.forEach((d) => (d.src = quelle));
  const alt = (S.plan && S.plan.days) || [];
  if (alt.length) {
    const altQuelle = (S.plan && S.plan.fileName) || 'Liste 1';
    const von = neu[0].date, bis = neu[neu.length - 1].date;
    const behalten = alt.filter((d) => (d.src || altQuelle) !== quelle && (d.date < von || d.date > bis));
    behalten.forEach((d) => (d.src = d.src || altQuelle));
    if (behalten.length) {
      plan.days = behalten.concat(neu).sort((a, b) => a.date.localeCompare(b.date));
      plan.vaDet = Object.assign({}, S.plan.vaDet, plan.vaDet);
    }
  }
  // Übersicht, welche Listen gerade zusammen den Plan ergeben
  const nach = {};
  (plan.days || []).forEach((d) => { const q = d.src || quelle; const e = (nach[q] = nach[q] || { name: q, von: d.date, bis: d.date, tage: 0 });
    if (d.date < e.von) e.von = d.date; if (d.date > e.bis) e.bis = d.date; e.tage++; });
  plan.files = Object.values(nach).sort((a, b) => a.von.localeCompare(b.von));
}
function importBar() {
  const when = S.plan ? new Date(S.plan.importedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : null;
  return `<div class="importline" id="drop">
      <span class="dot ${S.plan ? 'ok' : ''}"></span>
      <span>${when ? 'Excel-Stand: <b>' + esc(when) + '</b>' : '<b>Noch keine Excel eingelesen</b>'}</span>
      ${(S.plan && S.plan.files || []).length > 1 ? `<span class="muted listen">· ${esc((S.plan.files).map((f) => f.von.slice(0, 4) === f.bis.slice(0, 4) ? f.von.slice(0, 4) : f.von.slice(0, 4) + '–' + f.bis.slice(0, 4)).join(' + '))} aus ${S.plan.files.length} Listen</span>` : '<span class="muted hide-sm">· neue Datei einfach hierher ziehen oder</span>'}
      <span class="spacer"></span>
      ${CFG.sharepointUrl ? `<a class="btn small" href="${esc(CFG.sharepointUrl)}" target="_blank" rel="noopener">SharePoint${CFG.sharepointUrl2027 ? ' 2026' : ''} ↗</a>` : ''}
      ${CFG.sharepointUrl2027 ? `<a class="btn small" href="${esc(CFG.sharepointUrl2027)}" target="_blank" rel="noopener">SharePoint 2027 ↗</a>` : ''}
      <label class="btn small">Excel einlesen<input type="file" id="file" accept=".xlsx" hidden></label>
    </div>${syncBar()}${vaWarnBar()}`;
}
// Zahlendreher in VA-Nummern: fällt sonst erst auf, wenn mehrtägige Veranstaltungen auseinanderfallen
function vaWarnBar() {
  const w = (S.plan && S.plan.vaWarn) || [];
  if (!w.length || ls.get('kom27-vawarn-weg') === (S.plan || {}).importedAt) return '';
  return `<div class="syncline warn"><span>⚠️ ${w.length === 1 ? 'Eine VA-Nummer passt' : w.length + ' VA-Nummern passen'} nicht zum Datum: ${w.slice(0, 4).map((x) => `<b>${esc(x.va)}</b> am ${esc(fmtDate(x.date))}`).join(', ')}${w.length > 4 ? ' …' : ''} – vermutlich ein Tippfehler in der Excel.</span><span class="spacer"></span><button class="btn small" id="vaWarnOk">Verstanden</button></div>`;
}
// automatischer Abgleich mit SharePoint (nur online, nur Master) – eine Zeile je Liste
const syncName = (y) => y.label || (y.id === 1 ? 'Liste 1' : 'Liste ' + y.id);
const syncHash = (id) => (S.plan && S.plan.srcHash && S.plan.srcHash[id]) || (id === 1 && S.plan ? S.plan.sourceHash : null) || null;
function syncBar() {
  if (DEMO || !store.getSync) return '';
  const liste = (Array.isArray(S.sync) ? S.sync : S.sync ? [S.sync] : []).filter((y) => y.share_url);
  const t = (iso) => iso ? new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';
  const mehr = (n) => n < 4 ? `<button class="btn small" data-synccfg="neu" title="Weitere Excel-Liste hinterlegen">+ Liste</button>` : '';
  if (!liste.length) return `<div class="syncline muted"><span>🔗 Automatischer Abgleich mit SharePoint ist aus.</span><span class="spacer"></span><button class="btn small" data-synccfg="1">Link hinterlegen</button></div>`;
  const zeilen = liste.map((y, i) => {
    const wie = liste.length > 1 ? ' · ' + esc(syncName(y)) : '';
    const neu = y.hash && syncHash(y.id) !== y.hash;
    const veraltet = !neu && y.hash && S.plan && (S.plan.pv || 0) < (window.KOM27Parser.VERSION || 0);
    const knoepfe = `<button class="btn small" data-synccfg="${y.id}" title="Link ändern">⚙</button>${i === liste.length - 1 ? mehr(liste.length) + '<button class="btn small" id="syncNow">Jetzt prüfen</button>' : ''}`;
    if (veraltet) return `<div class="syncline new"><span>✨ <b>Das Einlesen wurde verbessert</b>${wie} – Excel einmal neu übernehmen, damit alles angezeigt wird</span><span class="spacer"></span><button class="btn small primary" data-syncapply="${y.id}">Neu übernehmen</button>${knoepfe}</div>`;
    if (neu) return `<div class="syncline new"><span>📥 <b>Neue Version auf SharePoint${wie}</b> (geändert ${esc(t(y.changed_at))})</span><span class="spacer"></span><button class="btn small primary" data-syncapply="${y.id}">Übernehmen</button>${knoepfe}</div>`;
    return `<div class="syncline ${y.last_error ? 'err' : 'muted'}"><span>${y.last_error ? '⚠️ Abruf' + wie + ' fehlgeschlagen: ' + esc(y.last_error) : '✓ Aktuell mit SharePoint' + wie + ' · zuletzt geprüft ' + esc(t(y.last_try))}</span><span class="spacer"></span>${knoepfe}</div>`;
  });
  return zeilen.join('');
}
const sha256hex = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join('');
async function applySync(id) {
  const sid = id || 1;
  const y = (Array.isArray(S.sync) ? S.sync : []).find((x) => x.id === sid) || { id: sid };
  toast('Hole Excel von SharePoint …');
  const f = await store.getSyncFile(sid); if (!f || !f.b64) throw new Error('Noch keine Datei abgeholt');
  const bin = atob(f.b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  await importFile(new File([u], `VA-Kalender ${y.label ? y.label + ' ' : ''}(SharePoint).xlsx`), f.hash, sid);
}

let excelLib;
async function loadExcelJS() {
  if (window.ExcelJS) return;
  if (!excelLib) excelLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/exceljs.min.js'; s.onload = res; s.onerror = () => rej(new Error('ExcelJS konnte nicht geladen werden')); document.head.appendChild(s); });
  await excelLib;
}
async function importFile(file, srcHash, sid) {
  try {
    toast('Lese Excel …');
    await loadExcelJS();
    const buf = await file.arrayBuffer();
    const wb = new window.ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const plan = window.KOM27Parser.parseWorkbook(wb);
    plan.fileName = file.name;
    try {
      const h = srcHash || await sha256hex(buf);
      plan.srcHash = Object.assign({}, (S.plan && S.plan.srcHash) || null, sid ? { [sid]: h } : null);
      plan.sourceHash = sid && sid !== 1 ? (S.plan && S.plan.sourceHash) || null : h;
    } catch (e) {}
    plan.pv = window.KOM27Parser.VERSION || 0;
    mischen(plan); // mehrere Listen (z. B. 2026 und 2027) laufen nebeneinander
    const old = S.plan; const back = applyRemovals(plan, old && old.removed);
    const ch = old && old.days ? diffPlans(old, plan) : null;
    if (ch && back.length) ch.items.unshift(...back.map((text) => ({ type: 'new', text })));
    if (ch) plan.changes = { at: plan.importedAt, items: ch.items };
    await store.savePlan(plan);
    S.plan = plan;
    if (ch && ch.moves.length) { // Einteilungen auf die neuen Plätze umhängen
      const rows = ch.moves.map((mv) => Object.assign({}, S.asg[mv.from], { slot_key: mv.to }));
      await store.saveAssignments(rows); await store.deleteAssignments(ch.moves.map((mv) => mv.from));
      ch.moves.forEach((mv) => delete S.asg[mv.from]); rows.forEach((r) => (S.asg[r.slot_key] = r));
    }
    if (ch && ch.drops.length) { await store.deleteAssignments(ch.drops); ch.drops.forEach((k) => delete S.asg[k]); }
    const n = plan.days.reduce((a, d) => a + d.slots.length, 0);
    toast(`Excel eingelesen: ${plan.days.length} Tage, ${n} Techniker-Einsätze${ch && ch.items.length ? ` · ${ch.items.length} Änderung${ch.items.length > 1 ? 'en' : ''} erkannt` : ''}`);
    renderMaster();
  } catch (e) { console.error(e); toast('Fehler beim Einlesen: ' + e.message); }
}
function wireImport() {
  const btn = (id, fn) => { const b = $(id); if (b) b.onclick = async () => { b.disabled = true; try { await fn(); } catch (e) { toast('Fehler: ' + (e.message || e)); } finally { b.disabled = false; } }; };
  const wrap = (el, fn) => { el.onclick = async () => { el.disabled = true; try { await fn(); } catch (e) { toast('Fehler: ' + (e.message || e)); } finally { el.disabled = false; } }; };
  document.querySelectorAll('[data-syncapply]').forEach((b) => wrap(b, () => applySync(+b.dataset.syncapply)));
  btn('#vaWarnOk', async () => { ls.set('kom27-vawarn-weg', (S.plan || {}).importedAt); renderMaster(); });
  btn('#syncNow', async () => {
    toast('Prüfe SharePoint …'); const r = await store.syncNow(); S.sync = await store.getSync();
    const fehler = (r.listen || []).filter((x) => x.error);
    toast(r.error ? 'Abruf fehlgeschlagen: ' + r.error : fehler.length ? 'Abruf fehlgeschlagen: ' + fehler.map((x) => (x.label ? x.label + ': ' : '') + x.error).join(' · ')
      : r.changed ? 'Neue Version gefunden 📥' : 'Keine Änderung – alles aktuell ✓');
    renderMaster();
  });
  document.querySelectorAll('[data-synccfg]').forEach((b) => wrap(b, async () => {
    const liste = Array.isArray(S.sync) ? S.sync : [];
    const neuDazu = b.dataset.synccfg === 'neu';
    const id = neuDazu ? Math.max(1, ...liste.map((x) => x.id)) + 1 : +b.dataset.synccfg;
    const y = liste.find((x) => x.id === id) || {};
    const name = prompt('Name der Liste (z. B. das Jahr – steht nur zur Unterscheidung dabei):', y.label || (neuDazu ? String(new Date().getFullYear() + 1) : ''));
    if (name === null) return;
    const u = prompt('SharePoint-Link der Excel („Jeder mit dem Link kann anzeigen“). Leer lassen zum Ausschalten:', y.share_url || '');
    if (u === null) return;
    await store.setShareUrl(u.trim(), id, name.trim());
    if (u.trim()) await store.syncNow();
    S.sync = await store.getSync(); renderMaster();
    toast(u.trim() ? 'Liste gespeichert – wird jetzt stündlich geprüft' : 'Liste ausgeschaltet');
  }));
  const drop = $('#drop'); const zone = $('#main'); if (!drop || !zone) return;
  $('#file').onchange = (e) => e.target.files[0] && importFile(e.target.files[0]);
  zone.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  zone.ondragleave = (e) => { if (!zone.contains(e.relatedTarget)) drop.classList.remove('over'); };
  zone.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) importFile(f); };
}

function monthsAvailable() { return [...new Set(allDays().map((d) => d.date.slice(0, 7)))].sort(); }

function isoWeek(iso) {
  const d = new Date(iso + 'T12:00:00Z'); const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((d - y) / 86400000 + 1) / 7);
}
const roomsOf = (info) => [...new Set((info || '').match(/(Saal \d|Seminar \d|Foyer)/g) || [])].join(', ');
const slotState = (s) => { const a = S.asg[s.key]; return a && a.tech_id ? a.status : 'leer'; };
const FILTERS = [['alle', 'Alle'], ['leer', 'Unbesetzt'], ['geplant', 'Nicht angefragt'], ['angefragt', 'Wartet auf Antwort'], ['zugesagt', 'Zugesagt'], ['abgesagt', 'Abgesagt']];

function gridHtml(days, today) {
  const techs = S.techs.filter((t) => t.active !== false);
  const map = {}; const need = {}; const cntD = {}; const sum = {}; const tot = { n: 0, z: 0 };
  days.forEach((d) => { if (d.cancelled) return; d.slots.forEach((s) => {
    need[d.date] = (need[d.date] || 0) + 1; tot.n++;
    const a = S.asg[s.key]; const c = (cntD[d.date] = cntD[d.date] || { zugesagt: 0, angefragt: 0, geplant: 0 });
    if (a && a.tech_id && a.status !== 'abgesagt') {
      c[a.status] = (c[a.status] || 0) + 1; if (a.status === 'zugesagt') tot.z++;
      ((map[a.tech_id] = map[a.tech_id] || {})[d.date] = map[a.tech_id][d.date] || []).push({ s, a });
      const su = (sum[a.tech_id] = sum[a.tech_id] || { z: 0, p: 0 }); if (a.status === 'zugesagt') su.z++; else su.p++;
    }
  }); });
  const th = days.map((d) => { const f = fmtDate(d.date); return `<th class="${d.free ? 'we' : ''} ${d.date === today ? 'today' : ''}"><span>${f.slice(0, 2)}</span>${d.date.slice(8, 10)}</th>`; }).join('');
  const needRow = days.map((d) => {
    const n = need[d.date] || 0; const c = cntD[d.date] || { zugesagt: 0, angefragt: 0, geplant: 0 };
    if (!n) return `<td class="${d.free ? 'we' : ''}"></td>`;
    const z = c.zugesagt; const f = z + c.angefragt + c.geplant; const open = Math.max(0, n - f);
    const cls = z >= n ? 'full' : f >= n ? 'pend' : 'miss';
    const tip = `${n} ${n === 1 ? 'Platz' : 'Plätze'}: ${z} zugesagt` + (c.angefragt ? `, ${c.angefragt} angefragt` : '') + (c.geplant ? `, ${c.geplant} geplant (noch nicht angefragt)` : '') + (open ? `, ${open} offen` : '');
    return `<td class="${d.free ? 'we' : ''}"><button class="need ${cls}" data-jump="${d.date}" title="${esc(tip)}">${z}/${n}</button></td>`;
  }).join('');
  const slotDay = {}; days.forEach((d) => { if (!d.cancelled && d.slots.length) slotDay[d.date] = true; });
  const rowsH = techs.map((t) => `<tr><th class="name">${esc(t.name)}</th>${days.map((d) => {
    const e = (map[t.id] || {})[d.date]; const u = unavOf(t.id, d.date); const gc = `data-gc="${t.id}|${d.date}"`;
    if (!e) {
      return `<td class="${d.free ? 'we' : ''}"><button class="gadd ${u ? 'blocked' : ''} ${slotDay[d.date] ? '' : 'noslot'}" ${gc} title="${esc(u ? 'Kann nicht' + (u.note ? ': ' + u.note : '') : slotDay[d.date] ? t.name + ' eintragen oder „kann nicht“ setzen' : '„Kann nicht“ für ' + t.name + ' eintragen')}">${u ? '✗' : '+'}</button></td>`;
    }
    const worst = ['abgesagt', 'geplant', 'angefragt', 'zugesagt'].find((st) => e.some((x) => x.a.status === st));
    const tip = e.map((x) => `${x.s.zeit || ''} ${x.s.va || ''} – ${ST_LABEL[x.a.status]}`).join('\n');
    return `<td class="${d.free ? 'we' : ''}"><button class="gcell ${worst} ${e.length > 1 || u ? 'dbl' : ''} ${e.some((x) => x.a.tech_reply === 'absage_wunsch' && x.a.status === 'zugesagt') ? 'wish' : ''}" ${gc} title="${esc(tip + (u ? '\n⛔ hat sich für diesen Tag abgemeldet' : ''))}">${esc((e[0].s.zeit || '•').slice(0, 2))}${e.length > 1 ? '²' : ''}</button></td>`;
  }).join('')}<td class="sum" title="${sum[t.id] ? esc(sum[t.id].z + ' zugesagt' + (sum[t.id].p ? ', ' + sum[t.id].p + ' geplant/angefragt' : '')) : 'keine Einsätze'}">${sum[t.id] ? `${sum[t.id].z}${sum[t.id].p ? `<small>+${sum[t.id].p}</small>` : ''}` : '–'}</td></tr>`).join('');
  return `<div class="legend"><span class="lg zugesagt"></span>zugesagt <span class="lg angefragt"></span>angefragt <span class="lg geplant"></span>geplant <span class="lg miss"></span>Platz offen <span class="lg blocked"></span>kann nicht · Zahl = Arbeitsbeginn · <b>Feld antippen = eintragen / ändern</b> · Besetzt = zugesagt / Bedarf</div>
    <div class="card gridwrap"><table class="grid"><thead><tr><th class="name">Techniker</th>${th}<th class="sum" title="Einsätze im Monat: zugesagt (+ geplant/angefragt)">Σ</th></tr></thead>
    <tbody><tr class="needrow"><th class="name">Besetzt / Bedarf</th>${needRow}<td class="sum" title="Im Monat: ${tot.z} von ${tot.n} Plätzen zugesagt">${tot.z}/${tot.n}</td></tr>${rowsH || `<tr><td colspan="${days.length + 2}" class="empty-msg">Noch keine Techniker angelegt.</td></tr>`}</tbody></table></div>`;
}

// Zeitstrahl: eine Woche als durchgehende Zeitachse je Techniker, mit Ruhezeiten zwischen den Einsätzen
function timelineWeekHtml(today) {
  const mon = S.tlWeek || mondayOf(S.month && S.month !== today.slice(0, 7) ? S.month + '-01' : today);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const H = 7 * 24; const pc = (h) => Math.max(0, Math.min(100, (h / H) * 100));
  const base = Date.parse(mon + 'T00:00:00Z') / 36e5;
  const from = addDays(mon, -2); const to = addDays(mon, 8);
  const sls = allSlots().filter((s) => s.date >= from && s.date <= to && !s.day.cancelled);
  const span = (s) => { const p = parseSpan(s.zeit); if (!p) return null; const b = Date.parse(s.date + 'T00:00:00Z') / 36e5 - base; return [b + p[0], b + p[1]]; };
  const short = (z) => { const p = parseSpan(z); if (!p) return '?'; const f = (x) => { const m = Math.round((x % 24) * 60); return pad(Math.floor(m / 60)) + (m % 60 ? ':' + pad(m % 60) : ''); }; return f(p[0]) + '–' + f(p[1]); };
  const fh = (h) => (Math.round(h * 10) / 10).toString().replace('.', ',');
  const techs = S.techs.filter((t) => t.active !== false);
  const dayBg = dates.map((dt, i) => { const wd = new Date(dt + 'T12:00:00').getDay(); return `<i class="zs-day ${wd === 0 || wd === 6 ? 'we' : ''} ${dt === today ? 'today' : ''}" style="left:${pc(i * 24)}%;width:${pc(24)}%"></i>`; }).join('');
  const now = new Date(); const nowH = Date.parse(todayISO() + 'T00:00:00Z') / 36e5 - base + now.getHours() + now.getMinutes() / 60;
  const nowLine = nowH > 0 && nowH < H ? `<i class="zs-now" style="left:${pc(nowH)}%"></i>` : '';
  const row = (label, bars, cls) => `<div class="zs-row ${cls || ''}"><div class="zs-name">${label}</div><div class="zs-track">${dayBg}${nowLine}${bars}</div></div>`;
  let rows = '';
  techs.forEach((t) => {
    const mine = sls.filter((s) => { const a = S.asg[s.key]; return a && a.tech_id === t.id && a.status !== 'abgesagt'; }).map((s) => ({ s, a: S.asg[s.key], sp: span(s) })).filter((x) => x.sp).sort((x, y) => x.sp[0] - y.sp[0]);
    const un = dates.map((dt, i) => { const u = unavOf(t.id, dt); return u ? `<i class="zs-unav" style="left:${pc(i * 24)}%;width:${pc(24)}%" title="${esc('Kann nicht' + (u.note ? ': ' + u.note : ''))}"></i>` : ''; }).join('');
    let bars = '';
    mine.forEach((x, i) => {
      const [a, b] = x.sp; if (b <= 0 || a >= H) return;
      bars += `<button class="zs-bar st-${x.a.status} ${x.a.tech_reply === 'absage_wunsch' && x.a.status === 'zugesagt' ? 'wish' : ''}" data-gc="${t.id}|${x.s.date}" style="left:${pc(a)}%;width:${Math.max(pc(b) - pc(a), 0.6)}%" title="${esc(fmtDate(x.s.date) + ' ' + (x.s.zeit || '') + ' · ' + (x.s.va || '') + ' · ' + ST_LABEL[x.a.status])}"><b>${esc(short(x.s.zeit))}</b><small>${esc(x.s.va || '')}</small></button>`;
      const n = mine[i + 1]; if (!n) return;
      const gap = n.sp[0] - b; if (gap <= 0 || gap > 40) return;
      const mid = (b + n.sp[0]) / 2; if (mid <= 0 || mid >= H) return;
      bars += `<span class="zs-gap ${gap < REST_H ? 'bad' : ''}" style="left:${pc(b)}%;width:${pc(n.sp[0]) - pc(b)}%" title="Ruhezeit bis zum nächsten Einsatz: ${fh(gap)} Std."><em>${gap < REST_H ? '⚠ ' : ''}${fh(gap)} h</em></span>`;
    });
    if (bars || un) rows += row(esc(t.name), un + bars);
    else rows += row(esc(t.name), un, 'zs-empty');
  });
  const open = sls.filter((s) => { const a = S.asg[s.key]; return !a || !a.tech_id || a.status === 'abgesagt'; }).map((s) => ({ s, sp: span(s) })).filter((x) => x.sp && x.sp[1] > 0 && x.sp[0] < H);
  if (open.length) rows = row('<span class="t-leer">❗ offen</span>', open.map((x) => `<button class="zs-bar st-leer" data-jump="${x.s.date}" style="left:${pc(x.sp[0])}%;width:${Math.max(pc(x.sp[1]) - pc(x.sp[0]), 0.6)}%" title="${esc(fmtDate(x.s.date) + ' ' + (x.s.zeit || '') + ' · ' + (x.s.va || '') + ' · noch unbesetzt')}"><b>${esc(short(x.s.zeit))}</b><small>${esc(x.s.va || '')}</small></button>`).join(''), 'zs-open') + rows;
  const head = dates.map((dt, i) => { const wd = new Date(dt + 'T12:00:00').getDay(); return `<div class="zs-h ${dt === today ? 'today' : ''} ${wd === 0 || wd === 6 ? 'we' : ''}" style="left:${pc(i * 24)}%;width:${pc(24)}%"><b>${WD[wd]} ${dt.slice(8, 10)}.${dt.slice(5, 7)}.</b><span><i>6</i><i>12</i><i>18</i></span></div>`; }).join('');
  return `<div class="card zs">
    <div class="zs-nav"><button class="btn small" data-tlw="-7" aria-label="Woche zurück">‹</button><b>KW ${isoWeek(mon)}</b><button class="btn small" data-tlw="7" aria-label="Woche vor">›</button><span class="muted">${fmtDate(mon)} – ${fmtDate(addDays(mon, 6))}</span>${mon !== mondayOf(today) ? '<button class="linkbtn" data-tlw="0">diese Woche</button>' : ''}</div>
    <div class="zs-scroll"><div class="zs-grid">
      <div class="zs-row zs-head"><div class="zs-name"></div><div class="zs-track">${head}</div></div>
      ${rows || '<div class="empty-msg">Noch keine Techniker angelegt.</div>'}
    </div></div>
    <div class="legend zs-lgd"><span class="lg zugesagt"></span>zugesagt <span class="lg angefragt"></span>angefragt <span class="lg geplant"></span>geplant <span class="lg miss"></span>offen <span class="lg blocked"></span>kann nicht · <b>„13 h“ = Ruhezeit bis zum nächsten Einsatz</b>, rot unter ${REST_H} h · rote Linie = jetzt · Balken antippen = ändern</div>
  </div>`;
}

// Menü im Raster: Techniker an einem Tag eintragen, Status ändern oder austragen
function gridMenu(btn, techId, date, act) {
  closeMenu();
  const t = techById(techId); const day = allDays().find((d) => d.date === date) || { date, slots: [] }; if (!t) return;
  const TL = timelines(); const u = unavOf(techId, date);
  const slots = day.cancelled ? [] : day.slots || [];
  const busy = slots.some((s) => { const a = S.asg[s.key]; return a && a.tech_id === techId && a.status !== 'abgesagt'; });
  const rows = slots.map((s) => {
    const a = S.asg[s.key]; const mine = a && a.tech_id === techId && a.status !== 'abgesagt';
    const other = a && a.tech_id && a.tech_id !== techId && a.status !== 'abgesagt' ? techById(a.tech_id) : null;
    const dec = ((a || {}).declined || []).includes(techId);
    const cf = mine ? [] : conflictsFor(techId, s, TL).filter((c) => c.kind !== 'day');
    const head = `<div class="gm-slot"><b>${esc(niceTime(s.zeit))}</b><small>${esc(s.va || 'Einsatz')}${other ? ' · jetzt: ' + esc(other.name.split(' ')[0]) + ' (' + ST_LABEL[a.status] + ')' : mine ? '' : ' · unbesetzt'}</small></div>`;
    if (mine) return head + `<div class="gm-st">${STATUS.map((st) => `<button data-gst="${st}" data-k="${esc(s.key)}" class="${a.status === st ? 'on' : ''}"><span class="lg ${st}"></span>${ST_LABEL[st]}</button>`).join('')}</div><button class="gm-act danger" data-grm="${esc(s.key)}">✕ ${esc(t.name.split(' ')[0])} austragen</button>`;
    return head + (dec ? `<div class="gm-warn">✗ hat für diesen Einsatz abgesagt</div>` : '') + cf.map((c) => `<div class="gm-warn">⚠ ${esc(c.txt)}</div>`).join('')
      + `<button class="gm-act" data-gset="${esc(s.key)}">＋ ${esc(t.name.split(' ')[0])} eintragen${other ? ' (ersetzt ' + esc(other.name.split(' ')[0]) + ')' : ''}</button>`;
  }).join('<hr>');
  const m = document.createElement('div'); m.className = 'stmenu gmenu'; m.setAttribute('role', 'menu');
  const unavHtml = u
    ? `<div class="gm-un on">⛔ <b>Kann nicht</b>${u.note ? ' – ' + esc(u.note) : ''}</div><button class="gm-act" data-gunoff>„Kann nicht“ entfernen</button>`
    : `<div class="gm-un"><input type="text" id="gmNote" placeholder="Grund (optional), z. B. Urlaub" maxlength="80"></div><button class="gm-act danger" data-gunon>⛔ ${esc(t.name.split(' ')[0])} kann an diesem Tag nicht</button>${busy ? '<div class="gm-warn">Achtung: ist an diesem Tag eingeteilt – Einteilung bleibt bestehen.</div>' : ''}`;
  m.innerHTML = `<div class="gm-h"><b>${esc(t.name)}</b><small>${esc(longDate(date))}</small></div>${rows || '<div class="gm-slot"><small>Kein Einsatz an diesem Tag.</small></div>'}<hr>${unavHtml}${slots.length ? `<hr><button class="gm-act ghost" data-gjump="${date}">Tag in der Liste öffnen ›</button>` : ''}`;
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(); const w = m.offsetWidth; const h = m.offsetHeight;
  let top = r.bottom + 4; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
  m.style.left = Math.max(8, Math.min(r.left - 8, window.innerWidth - w - 8)) + 'px'; m.style.top = top + 'px';
  m.onclick = (e) => e.stopPropagation();
  m.querySelectorAll('[data-gset]').forEach((b) => (b.onclick = () => { closeMenu(); act('set', b.dataset.gset, techId); }));
  m.querySelectorAll('[data-grm]').forEach((b) => (b.onclick = () => { closeMenu(); act('rm', b.dataset.grm, techId); }));
  m.querySelectorAll('[data-gst]').forEach((b) => (b.onclick = () => { closeMenu(); act('st', b.dataset.k, b.dataset.gst); }));
  m.querySelectorAll('[data-gjump]').forEach((b) => (b.onclick = () => { closeMenu(); act('jump', b.dataset.gjump); }));
  const on = m.querySelector('[data-gunon]'); if (on) on.onclick = () => { const n = (m.querySelector('#gmNote') || {}).value || ''; closeMenu(); act('unav', date, techId, n.trim()); };
  const ni = m.querySelector('#gmNote'); if (ni) ni.onkeydown = (e) => { if (e.key === 'Enter') on.click(); };
  const off = m.querySelector('[data-gunoff]'); if (off) off.onclick = () => { closeMenu(); act('unavdel', date, techId); };
  setTimeout(() => document.addEventListener('click', closeMenu, { once: true }), 0);
  document.addEventListener('keydown', menuKey);
  const y0 = window.scrollY; const onScroll = () => { if (!document.querySelector('.stmenu')) return window.removeEventListener('scroll', onScroll); if (Math.abs(window.scrollY - y0) > 60) { closeMenu(); window.removeEventListener('scroll', onScroll); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  const f = m.querySelector('.gm-act, button'); if (f) f.focus();
}

/* ---------------- Ruhezeit & Konflikte ---------------- */
const REST_H = 11; // Mindest-Ruhezeit nach Arbeitszeitgesetz
const spanAbs = (s) => { const p = parseSpan(s.zeit); if (!p) return null; const base = Date.parse(s.date + 'T00:00:00Z') / 36e5; return [base + p[0], base + p[1]]; };
function timelines(extra) { // techId -> sortierte Einsätze (ohne Absagen)
  const tl = {};
  allSlots().forEach((s) => { const a = (extra && extra[s.key]) || S.asg[s.key]; if (!a || !a.tech_id || a.status === 'abgesagt' || s.day.cancelled) return; const sp = spanAbs(s); (tl[a.tech_id] = tl[a.tech_id] || []).push({ key: s.key, date: s.date, zeit: s.zeit, sp }); });
  return tl;
}
function conflictsFor(techId, slot, tl) {
  const out = []; const me = spanAbs(slot);
  (tl[techId] || []).forEach((e) => {
    if (e.key === slot.key) return;
    if (!me || !e.sp) { if (e.date === slot.date) out.push({ kind: 'day', txt: 'noch ein Einsatz am selben Tag' }); return; }
    if (me[0] < e.sp[1] && e.sp[0] < me[1]) { out.push({ kind: 'overlap', txt: `überschneidet sich mit ${fmtDate(e.date)} ${e.zeit}` }); return; }
    const gap = e.sp[1] <= me[0] ? me[0] - e.sp[1] : e.sp[0] - me[1];
    if (gap < REST_H) out.push({ kind: 'rest', h: Math.round(gap * 10) / 10, txt: `nur ${String(Math.round(gap * 10) / 10).replace('.', ',')} h Ruhezeit ${e.sp[1] <= me[0] ? 'nach' : 'vor'} ${fmtDate(e.date)} ${e.zeit}` });
  });
  return out;
}

// Übersicht oben in der Master-Planung: Heute, nächste 7 Tage, Handlungsbedarf, fehlende Zeiten
function masterOverview(today) {
  const sl = allSlots().filter((s) => !s.day.cancelled);
  const tn = (s) => { const a = S.asg[s.key]; return a && a.tech_id ? ((techById(a.tech_id) || {}).name || '?').split(' ')[0] : null; };
  const short = (z) => { const sp = parseSpan(z); if (!sp) return ''; const f = (x) => { const m = Math.round((x % 24) * 60); return pad(Math.floor(m / 60)) + (m % 60 ? ':' + pad(m % 60) : ''); }; return f(sp[0]) + '–' + f(sp[1]); };
  // 1) Heute
  const tod = sl.filter((s) => s.date === today);
  const nextD = sl.filter((s) => s.date > today).map((s) => s.date).sort()[0];
  const c1 = tod.length
    ? `<button class="ov ov-today" data-jump="${today}"><span class="ov-l">Heute im Haus</span>
        <div class="ov-ppl">${tod.map((s) => { const n = tn(s); const st = slotState(s); return `<span class="ov-p st-${st}"><b>${n ? esc(n) : 'unbesetzt'}</b><small>${esc(short(s.zeit))}</small></span>`; }).join('')}</div>
        <small class="ov-sub">${esc([...new Set(tod.flatMap((s) => slotRoomsTxt(s).split(', ')))].filter(Boolean).join(', ') || 'KOM27')}</small></button>`
    : `<button class="ov ov-today" ${nextD ? `data-jump="${nextD}"` : ''}><span class="ov-l">Heute im Haus</span><b class="ov-n ov-quiet">Kein Einsatz</b><small class="ov-sub">${nextD ? 'Nächster: ' + esc(fmtDate(nextD)) + ' · ' + untilTxt(nextD) : 'Keine weiteren Termine'}</small></button>`;
  // 2) Nächste 7 Tage
  const wk = sl.filter((s) => s.date >= today && s.date <= addDays(today, 6));
  const k = { zugesagt: 0, angefragt: 0, geplant: 0, leer: 0 }; wk.forEach((s) => { const st = slotState(s); k[st === 'abgesagt' ? 'leer' : st]++; });
  const pc = (n) => (wk.length ? (n / wk.length) * 100 : 0);
  const c2 = `<div class="ov"><span class="ov-l">Nächste 7 Tage</span><b class="ov-n">${k.zugesagt}<small>/${wk.length} zugesagt</small></b>
    <div class="ov-bar">${['zugesagt', 'angefragt', 'geplant', 'leer'].map((x) => k[x] ? `<i class="b-${x}" style="width:${pc(k[x])}%" title="${k[x]} ${ST_LABEL[x] || 'offen'}"></i>` : '').join('')}</div>
    <small class="ov-sub">${[k.angefragt ? k.angefragt + ' angefragt' : '', k.geplant ? k.geplant + ' nicht angefragt' : '', k.leer ? k.leer + ' unbesetzt' : ''].filter(Boolean).join(' · ') || 'Alles besetzt 👍'}</small></div>`;
  // 3) Zu erledigen (ab heute, alle Monate)
  const fut = sl.filter((s) => s.date >= today);
  const of = (st) => fut.filter((s) => (st === 'leer' ? ['leer', 'abgesagt'].includes(slotState(s)) : slotState(s) === st));
  const todo = [['leer', 'unbesetzt', of('leer')], ['geplant', 'nicht angefragt', of('geplant')], ['angefragt', 'warten auf Antwort', of('angefragt')]];
  const wishes = fut.filter((s) => S.asg[s.key] && S.asg[s.key].status === 'zugesagt' && S.asg[s.key].tech_reply === 'absage_wunsch');
  const old = of('angefragt').filter((s) => { const r = S.asg[s.key].requested_at; return r && Date.now() - new Date(r) > 2 * 864e5; }).length;
  const c3 = `<div class="ov ov-todo"><span class="ov-l">Zu erledigen</span>
    ${todo.map(([st, l, list]) => `<button class="ov-row ${list.length ? 'has' : ''}" data-ovf="${st}" data-ovm="${list.length ? list[0].date.slice(0, 7) : ''}" ${list.length ? '' : 'disabled'}><b class="t-${st}">${list.length}</b><span>${l}</span>${list.length ? `<small>ab ${esc(fmtDate(list[0].date))}</small>` : ''}</button>`).join('')}
    ${wishes.length ? `<button class="ov-row has" data-ovtab="req"><b class="t-abgesagt">${wishes.length}</b><span>${wishes.length === 1 ? 'Absage-Wunsch' : 'Absage-Wünsche'}</span><small>freigeben ›</small></button>` : ''}
    ${old ? `<small class="ov-sub warn">⏰ ${old} ${old === 1 ? 'Anfrage wartet' : 'Anfragen warten'} schon über 2 Tage</small>` : ''}</div>`;
  // 4) Arbeitszeiten
  const past = sl.filter((s) => s.date <= today && s.date >= addDays(today, -45) && S.asg[s.key] && S.asg[s.key].status === 'zugesagt');
  const miss = past.filter((s) => !S.asg[s.key].actual_start && s.date < today);
  const c4 = `<button class="ov" data-ovtab="hours"><span class="ov-l">Arbeitszeiten</span><b class="ov-n ${miss.length ? 't-leer' : 't-zugesagt'}">${miss.length || '✓'}</b><small class="ov-sub">${miss.length ? (miss.length === 1 ? 'Zeit fehlt noch' : 'Zeiten fehlen noch') + ' · ' + esc([...new Set(miss.map(tn).filter(Boolean))].join(', ')) : 'Alle Zeiten eingetragen'}</small></button>`;
  return `<section class="ovw">${c1}${c2}${c3}${c4}</section>`;
}
function renderPlan() {
  const m = $('#main');
  const today = todayISO();
  if (!S.month) S.month = today.slice(0, 7);
  if (!S.filter) S.filter = 'alle';
  if (!S.view) S.view = ls.get('kom27-view') || 'raster'; // Startansicht: Raster (zuletzt gewählte Ansicht wird gemerkt)
  const months = monthsAvailable();
  const mi = months.indexOf(S.month);
  const monthDays = allDays().filter((d) => d.date.startsWith(S.month));
  const fromDate = S.showPast ? '' : today;
  // Samstag und Sonntag nur zeigen, wenn an dem Tag wirklich etwas steht
  const amWochenende = (iso) => { const g = new Date(iso + 'T12:00:00').getDay(); return g === 0 || g === 6; };
  const nixDrin = (d) => !d.slots.length && !(d.vas || []).length && !(d.kom || []).length && !d.info && !d.cancelled && !d.haus && !d.intern && !d.extern;
  const visDays = monthDays.filter((d) => d.date >= fromDate && !(amWochenende(d.date) && nixDrin(d)));
  const cnt = { alle: 0, leer: 0, geplant: 0, angefragt: 0, zugesagt: 0, abgesagt: 0 };
  visDays.forEach((d) => !d.cancelled && d.slots.forEach((s) => { cnt[slotState(s)]++; cnt.alle++; }));
  // Wer ist an welchem Tag schon eingeteilt? (für Konflikthinweise in der Auswahl)
  const busyOn = {}; const loadM = {};
  monthDays.forEach((d) => d.slots.forEach((x) => { const a = S.asg[x.key]; if (a && a.tech_id && a.status !== 'abgesagt') { (busyOn[d.date] = busyOn[d.date] || {})[a.tech_id] = x.key; loadM[a.tech_id] = (loadM[a.tech_id] || 0) + 1; } }));
  const TL = timelines();
  const techOpts = (sel, slot) => {
    const dec = new Set(((S.asg[slot.key] || {}).declined) || []);
    const list = S.techs.filter((t) => t.active !== false || t.id === sel);
    const busy = (t) => busyOn[slot.date] && busyOn[slot.date][t.id] && busyOn[slot.date][t.id] !== slot.key;
    const opt = (t, suffix) => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${esc(t.name)}${t.id === sel ? '' : suffix}</option>`;
    const away = (t) => !!unavOf(t.id, slot.date);
    const restBad = (t) => conflictsFor(t.id, slot, TL).find((c) => c.kind === 'rest' || c.kind === 'overlap');
    const free = list.filter((t) => !busy(t) && !dec.has(t.id) && !away(t)).sort((a, b) => (!!restBad(a) - !!restBad(b)) || (loadM[a.id] || 0) - (loadM[b.id] || 0));
    const taken = list.filter((t) => busy(t) && !dec.has(t.id) && !away(t));
    const off = list.filter((t) => away(t) && !dec.has(t.id));
    const no = list.filter((t) => dec.has(t.id));
    return `<option value="">– unbesetzt –</option>`
      + (free.length ? `<optgroup label="Frei an diesem Tag (wenigste Einsätze zuerst)">${free.map((t) => { const r = restBad(t); return opt(t, r ? (r.kind === 'rest' ? `  ⚠ nur ${String(r.h).replace('.', ',')} h Ruhezeit` : '  ⚠ Zeiten überschneiden sich') : `  · ${loadM[t.id] || 0} im Monat`); }).join('')}</optgroup>` : '')
      + (taken.length ? `<optgroup label="Schon eingeteilt an diesem Tag">${taken.map((t) => opt(t, '  ⚠ doppelt')).join('')}</optgroup>` : '')
      + (off.length ? `<optgroup label="Hat sich für diesen Tag abgemeldet">${off.map((t) => opt(t, '  ⛔ kann nicht' + (unavOf(t.id, slot.date).note ? ' (' + unavOf(t.id, slot.date).note + ')' : ''))).join('')}</optgroup>` : '')
      + (no.length ? `<optgroup label="Hat für diesen Einsatz abgesagt">${no.map((t) => opt(t, '  ✗ abgesagt')).join('')}</optgroup>` : '');
  };

  // Tage aller Mehrtages-Gruppen (für „Tag 1/3“)
  const gDays = {};
  allDays().forEach((d) => d.slots.forEach((s) => { if (s.group) (gDays[s.group] = gDays[s.group] || new Set()).add(d.date); }));
  Object.keys(gDays).forEach((k) => (gDays[k] = [...gDays[k]].sort()));

  // Zeilen: je Tag und Veranstaltung eine Zeile
  let html = ''; let lastWeek = null; let rows = 0;
  visDays.forEach((d) => {
    const groups = [];
    d.slots.forEach((s) => { const k = s.va || s.label || '–'; let g = groups.find((x) => x.k === k); if (!g) groups.push((g = { k, slots: [] })); g.slots.push(s); });
    if (!groups.length) {
      // Tage ohne PAM-Platz stehen trotzdem in der Liste – mit den KOM27-Leuten, die an dem Tag da sind
      if (S.filter !== 'alle') return;
      groups.push({ k: d.vas.length ? [...new Set(d.vas)].join(' · ') : '', slots: [], none: true, leer: !d.vas.length });
    }
    const keep = S.keep || new Set();
    const show = S.filter === 'alle' ? groups : groups.filter((g) => g.slots.some((s) => slotState(s) === S.filter || keep.has(s.key)));
    if (!show.length) return;
    const wk = isoWeek(d.date);
    if (wk !== lastWeek) { html += `<div class="week">KW ${wk}</div>`; lastWeek = wk; }
    show.forEach((g, gi) => {
      rows++;
      const s0 = g.slots[0] || {};
      const lbl = (g.slots.map((s) => s.label).find((l) => /aufbau|abbau/i.test(l)) || '').match(/aufbau|abbau/i);
      const gd = s0.group ? gDays[s0.group] : null;
      const tag = gd ? `<span class="tag">Tag ${gd.indexOf(d.date) + 1}/${gd.length}</span>` : '';
      const room = s0.key ? slotRoomsTxt(s0) : roomsOf(d.info);
      const infoTxt = s0.key && slotRooms(s0).length ? slotRooms(s0).map((r) => (r[0] ? r[0] + ': ' : '') + String(r[1] || '').replace(/\n/g, ' ')).join(' · ') : d.info;
      html += `<div ${gi === 0 ? `id="d-${d.date}"` : ''} class="row ${d.date < today ? 'past' : ''} ${d.date === today ? 'today' : ''} ${d.cancelled ? 'cancel' : ''} ${g.none ? 'none' : ''} ${g.leer ? 'leer' : ''} ${d.free ? 'frei' : ''}">
        <div class="c-date">${gi === 0 ? `<b>${fmtDate(d.date).slice(0, 2)}</b> ${fmtDate(d.date).slice(3)}` : ''}</div>
        <div class="c-va ${s0.color ? 'c-' + s0.color : ''}">
          <div class="va-id">${g.leer ? (d.free ? '<span class="muted">frei</span>' : d.haus ? '<span class="muted" title="Grün in „Service Haus 1“ – die Medientechnik KOM27 betreut an dem Tag eine Veranstaltung">Veranstaltung</span>' : '<span class="muted">keine Veranstaltung</span>') : esc(g.k)}${(() => { const al = [...new Set(g.slots.flatMap((s) => s.also || []))]; return al.length ? ` <span class="also" title="parallele Veranstaltung, gleicher Einsatz">+ ${esc(al.join(' + '))}</span>` : ''; })()} ${tag} ${lbl ? `<span class="tag">${esc(lbl[0][0].toUpperCase() + lbl[0].slice(1).toLowerCase())}</span>` : ''} ${d.cancelled ? '<span class="tag red">abgesagt</span>' : ''}<button class="rm" data-rmday="${d.date}" title="Ganzen Tag aus der Planung entfernen" aria-label="Tag entfernen">🗑</button></div>
          <div class="va-sub">${[d.vazeit ? 'VA ' + esc(d.vazeit) : '', esc(room), d.kom && d.kom.length && gi === 0 && !g.none ? '🏢 ' + esc(d.kom.join(', ')) : '', gi === 0 && komWegTxt(d) ? '🚫 ' + esc(komWegTxt(d)) : ''].filter(Boolean).join(' · ')}
            ${gi === 0 ? betreuungTag(d) : ''}
            ${infoTxt && gi === 0 ? `<details class="more"><summary>Details</summary><div>${esc(infoTxt)}</div></details>` : ''}</div>
        </div>
        <div class="c-slots">${g.none ? (d.kom && d.kom.length
          ? `<span class="komonly" title="So steht es in der KOM27-Excel">🏢 ${esc(d.kom.join(', '))}<small>ohne PAM</small></span>` + komWegChip(d)
          : komWegTxt(d) ? komWegChip(d)
          : `<span class="muted small">${g.leer ? '–' : 'kein Techniker angefordert'}</span>`) : g.slots.map((s) => {
          const a = S.asg[s.key]; const st = slotState(s); const t = a && a.tech_id ? techById(a.tech_id) : null;
          const excelDiff = s.excelName && (!t || matchTech(s.excelName) !== t);
          const cf = t && a.status !== 'abgesagt' && !d.cancelled ? conflictsFor(t.id, s, TL) : [];
          const off = !t || st === 'abgesagt' ? offerOf(s.key) : null; const ints = off ? interestOf(s.key) : [];
          const canOffer = (!t || st === 'abgesagt') && !off && d.date >= today && !d.cancelled;
          return `<div class="slot st-${st}" data-sk="${esc(s.key)}">${g.slots.length > 1 || d.slots.length > 1 ? `<button class="rm rm-slot" data-rmslot="${esc(s.key)}" title="Nur diesen Platz entfernen" aria-label="Platz entfernen">✕</button>` : ''}
            <select data-slot="${esc(s.key)}" aria-label="Techniker">${techOpts(t ? t.id : '', s)}</select>
            <div class="slot-foot"><span class="time">${esc(s.zeit || 'Zeit offen')}</span>
              ${t ? `<button class="pill ${a.status}" data-stm="${esc(s.key)}" title="Status ändern${a.note ? ' – Notiz: ' + esc(a.note) : ''}">${ST_LABEL[a.status]}${a.note ? ' 💬' : ''} ▾</button>` : '<span class="pill leer">unbesetzt</span>'}</div>
            ${cf.map((c) => `<div class="hint warn">⚠ ${esc(c.txt)}</div>`).join('')}
            ${t && hasMgr(t) ? `<div class="hint boss" title="Zusage gibt ${esc(mgrMail(t))}">🏢 ${esc(mgrLabel(t))}${a.status === 'angefragt' ? (a.tech_reply === 'kann' ? ' · 👍 ' + esc(t.name.split(' ')[0]) + ' könnte – Freigabe offen' : a.tech_reply === 'kann_nicht' ? ' · ✗ ' + esc(t.name.split(' ')[0]) + ' kann nicht' : ' · Freigabe offen') : ''}</div>` : ''}
            ${a && a.actual_start ? `<div class="hint ok" title="vom Techniker bestätigte Arbeitszeit">⏱ ${esc(a.actual_start)}–${esc(a.actual_end)}${a.break_min ? ', ' + a.break_min + ' min Pause' : ''}</div>` : ''}
            ${canOffer ? `<button class="linkbtn offer-btn" data-offer="${esc(s.key)}">📣 ausschreiben</button>` : ''}
            ${off ? `<div class="offer-box"><span>📣 ausgeschrieben${ints.length ? '' : ' – noch keine Meldung'}</span>${ints.map((i) => { const it = techById(i.tech_id); return it ? `<button class="take" data-take="${esc(s.key)}" data-tid="${it.id}" title="${esc(it.name)} einteilen (gilt als zugesagt)">🙋 ${esc(it.name.split(' ')[0])} einteilen</button>` : ''; }).join('')}<button class="linkbtn" data-unoffer="${esc(s.key)}">zurückziehen</button></div>` : ''}
            ${t && a.status === 'zugesagt' && a.tech_reply === 'absage_wunsch' ? `<div class="hint warn cw">🙋 ${esc(t.name.split(' ')[0])} möchte absagen${a.tech_reply_note ? ': „' + esc(a.tech_reply_note) + '“' : ''} – <b>unter „Anfragen“ entscheiden</b></div>` : ''}
            ${t && unavOf(t.id, d.date) ? `<div class="hint warn">⛔ ${esc(t.name.split(' ')[0])} hat sich abgemeldet${unavOf(t.id, d.date).note ? ': ' + esc(unavOf(t.id, d.date).note) : ''}</div>` : ''}
            ${excelDiff || s.excelAlso ? `<div class="hint" title="So steht es in der KOM27-Excel">Excel: ${esc([s.excelName, s.excelAlso].filter(Boolean).join(', ') || '–')}</div>` : ''}
          </div>`;
        }).join('')}</div>
      </div>`;
    });
  });

  m.innerHTML = importBar() + (S.plan ? `
    ${removedBar()}
    ${changesBanner()}
    ${S.techs.length ? masterOverview(today) : ''}
    ${S.techs.length ? '' : `<div class="banner">Lege zuerst unter <b>Techniker</b> dein Stamm-Team an (Namen aus der Excel lassen sich mit einem Klick übernehmen).</div>`}
    <div class="toolbar">
      <div class="monthnav">
        <button class="btn small" id="mPrev" ${mi <= 0 ? 'disabled' : ''} aria-label="Vormonat">‹</button>
        <select id="month">${months.map((x) => `<option value="${x}" ${x === S.month ? 'selected' : ''}>${MON[+x.slice(5, 7) - 1]} ${x.slice(0, 4)}</option>`).join('')}</select>
        <button class="btn small" id="mNext" ${mi >= months.length - 1 ? 'disabled' : ''} aria-label="Nächster Monat">›</button>
      </div>
      <div class="seg" role="tablist"><button data-view="liste" class="${S.view !== 'raster' ? 'on' : ''}">Liste</button><button data-view="raster" class="${S.view === 'raster' ? 'on' : ''}">Raster</button><button data-view="zeit" class="${S.view === 'zeit' ? 'on' : ''}">Zeitstrahl</button></div>
      <div class="msearch"><input type="search" id="mSearch" placeholder="Suchen: VA-Nr., Raum, Name" autocomplete="off" aria-label="Im Einsatzplan suchen"><div id="mSearchRes" class="ms-res hidden"></div></div>
      <div class="spacer"></div>
      <div class="tb-actions">
      ${(() => { const n = visDays.filter((d) => !d.cancelled).reduce((acc, d) => acc + d.slots.filter((x) => (slotState(x) === 'leer' || slotState(x) === 'abgesagt') && !offerOf(x.key)).length, 0); return n ? `<button class="btn" id="offerAll" title="Alle unbesetzten Einsätze dieses Monats an alle Techniker schicken – wer Zeit hat, meldet sich">📣 Offene ausschreiben (${n})</button>` : ''; })()}
      <button class="btn" id="copy">Zusagen kopieren</button>
      <button class="btn" id="pdfMonth" title="Monatsplan als PDF / zum Drucken">🖨 PDF</button>
      <button class="btn primary" id="auto">Auto-Einteilung</button>
      </div>
    </div>
    ${S.view === 'zeit' ? timelineWeekHtml(today) : S.view === 'raster' ? gridHtml(monthDays, today) : `<div class="chips">${FILTERS.map(([k, l]) => `<button class="chip f-${k} ${S.filter === k ? 'on' : ''}" data-filter="${k}">${l}<b>${cnt[k]}</b></button>`).join('')}
      <label class="pastsw"><input type="checkbox" id="showPast" ${S.showPast ? 'checked' : ''}> vergangene Tage</label></div>
    <div class="card plan">${rows ? html : `<div class="empty-msg">${S.filter === 'alle' ? 'Keine Einsätze in diesem Zeitraum.' : 'Nichts mit diesem Status. 👍'}</div>`}</div>`}
    <p class="note">Farbiger Balken = mehrtägige Veranstaltung (wie in der Excel). Status anklicken, um ihn von Hand zu ändern, z. B. nach einer telefonischen Zusage.</p>
  ` : '');
  wireImport();
  if (!S.plan) return;
  const go = (i) => { if (months[i]) { S.month = months[i]; S.tlWeek = undefined; renderMaster(); } };
  wireSearch();
  $('#mPrev').onclick = () => go(mi - 1);
  $('#mNext').onclick = () => go(mi + 1);
  document.querySelectorAll('[data-filter]').forEach((b) => (b.onclick = () => { S.filter = b.dataset.filter; S.keep = new Set(); renderMaster(); }));
  document.querySelectorAll('[data-ovf]').forEach((b) => (b.onclick = () => { S.view = 'liste'; S.filter = b.dataset.ovf; if (b.dataset.ovm) S.month = b.dataset.ovm; S.keep = new Set(); renderMaster(); const c = document.querySelector('.card.plan'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
  document.querySelectorAll('[data-ovtab]').forEach((b) => (b.onclick = () => { S.tab = b.dataset.ovtab; renderMaster(); window.scrollTo(0, 0); }));
  if ($('#showPast')) $('#showPast').onchange = (e) => { S.showPast = e.target.checked; renderMaster(); };
  document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { S.view = b.dataset.view; ls.set('kom27-view', S.view); renderMaster(); }));
  document.querySelectorAll('[data-tlw]').forEach((b) => (b.onclick = () => { const n = +b.dataset.tlw; const cur = S.tlWeek || mondayOf(S.month && S.month !== today.slice(0, 7) ? S.month + '-01' : today); S.tlWeek = n ? addDays(cur, n) : mondayOf(today); S.month = addDays(S.tlWeek, 3).slice(0, 7); renderMaster(); }));
  document.querySelectorAll('[data-gc]').forEach((c) => (c.onclick = (ev) => { ev.stopPropagation(); const [tid, dt] = c.dataset.gc.split('|');
    gridMenu(c, tid, dt, (kind, x, y, z) => {
      if (kind === 'jump') { S.view = 'liste'; S.filter = 'alle'; if (x < today) S.showPast = true; renderMaster(); const el = document.getElementById('d-' + x); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } return; }
      if (kind === 'unav' || kind === 'unavdel') {
        const dt = x; const tid = y; const prevU = S.unav;
        return optimistic(() => { S.unav = S.unav.filter((u) => !(u.tech_id === tid && u.day === dt)); if (kind === 'unav') S.unav = [...S.unav, { tech_id: tid, day: dt, note: z || '', confirmed: true }]; },
          async () => { if (kind === 'unav') await store.setUnav(tid, dt, z || '', true); else await store.clearUnav(tid, dt); }, null, () => (S.unav = prevU));
      }
      const key = x; const prev = S.asg[key];
      if (kind === 'rm') return optimistic(() => delete S.asg[key], () => store.deleteAssignments([key]), null, () => (S.asg[key] = prev));
      if (kind === 'st') { if (!prev || prev.status === y) return; const a = Object.assign({}, prev, { status: y, updated_at: nowISO() }, y === 'angefragt' && !prev.requested_at ? { requested_at: nowISO() } : {}); return optimistic(() => (S.asg[key] = a), () => store.saveAssignments([a]), null, () => (S.asg[key] = prev)); }
      if (kind === 'set') {
        if (prev && prev.tech_id && prev.tech_id !== y && ['angefragt', 'zugesagt'].includes(prev.status) && !confirm(`${(techById(prev.tech_id) || {}).name || 'Jemand'} ist hier schon ${prev.status}. Trotzdem ersetzen?`)) return;
        const a = { slot_key: key, tech_id: y, status: 'geplant', note: '', declined: (prev || {}).declined || [], requested_at: null, updated_at: nowISO() };
        const hadOffer = offerOf(key); const prevOffers = S.offers;
        optimistic(() => { S.asg[key] = a; if (hadOffer) S.offers = S.offers.filter((o) => o.slot_key !== key); },
          async () => { await store.saveAssignments([a]); if (hadOffer) await store.deleteOffers([key]); toast(`${firstName(techById(y))} eingetragen (geplant) – Anfrage über „Anfragen“`); }, null, () => { if (prev) S.asg[key] = prev; else delete S.asg[key]; S.offers = prevOffers; });
      }
    });
  }));
  document.querySelectorAll('[data-jump]').forEach((c) => (c.onclick = () => {
    S.view = 'liste'; S.filter = 'alle'; if (c.dataset.jump < today) S.showPast = true; renderMaster();
    const el = document.getElementById('d-' + c.dataset.jump); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
  }));
  const days = monthDays;
  $('#month').onchange = (e) => { S.month = e.target.value; S.keep = new Set(); S.tlWeek = undefined; renderMaster(); };
  wireChanges();
  wireRemove();
  const anchor = (key) => `[data-sk="${CSS.escape(key)}"]`;
  const keepKey = (key) => { (S.keep = S.keep || new Set()).add(key); };
  document.querySelectorAll('select[data-slot]').forEach((sel) => (sel.onchange = () => {
    const key = sel.dataset.slot; const id = sel.value; const prev = S.asg[key]; sel.blur();
    keepKey(key);
    if (!id) return optimistic(() => delete S.asg[key], () => store.deleteAssignments([key]), anchor(key), () => (S.asg[key] = prev));
    const a = { slot_key: key, tech_id: id, status: 'geplant', note: '', declined: (prev || {}).declined || [], requested_at: null, updated_at: nowISO() };
    const hadOffer = offerOf(key); const prevOffers = S.offers;
    optimistic(() => { S.asg[key] = a; if (hadOffer) S.offers = S.offers.filter((o) => o.slot_key !== key); },
      async () => { await store.saveAssignments([a]); if (hadOffer) await store.deleteOffers([key]); }, anchor(key), () => { if (prev) S.asg[key] = prev; else delete S.asg[key]; S.offers = prevOffers; });
  }));
  document.querySelectorAll('[data-stm]').forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); statusMenu(b, b.dataset.stm, (st) => {
    const key = b.dataset.stm; const prev = S.asg[key]; if (!prev || prev.status === st) return;
    const a = Object.assign({}, prev, { status: st, updated_at: nowISO() }, st === 'angefragt' && !prev.requested_at ? { requested_at: nowISO() } : {});
    keepKey(key);
    optimistic(() => (S.asg[key] = a), () => store.saveAssignments([a]), anchor(key), () => (S.asg[key] = prev));
  }); }));
  document.querySelectorAll('[data-offer]').forEach((b) => (b.onclick = () => offerSlots([b.dataset.offer], anchor(b.dataset.offer))));
  if ($('#offerAll')) $('#offerAll').onclick = () => {
    const keys = visDays.filter((d) => !d.cancelled).flatMap((d) => d.slots.filter((x) => (slotState(x) === 'leer' || slotState(x) === 'abgesagt') && !offerOf(x.key)).map((x) => x.key));
    if (confirm(`${keys.length} offene Einsätze an alle aktiven Techniker ausschreiben? Wer Zeit hat, meldet sich – du entscheidest dann, wer ihn bekommt.`)) offerSlots(keys);
  };
  document.querySelectorAll('[data-unoffer]').forEach((b) => (b.onclick = () => {
    const key = b.dataset.unoffer; const po = S.offers; const pi = S.interest;
    optimistic(() => { S.offers = S.offers.filter((o) => o.slot_key !== key); S.interest = S.interest.filter((i) => i.slot_key !== key); }, () => store.deleteOffers([key]), anchor(key), () => { S.offers = po; S.interest = pi; });
  }));
  document.querySelectorAll('[data-take]').forEach((b) => (b.onclick = () => {
    const key = b.dataset.take; const t = techById(b.dataset.tid); const prev = S.asg[key]; const po = S.offers; const pi = S.interest;
    const a = { slot_key: key, tech_id: t.id, status: hasMgr(t) ? 'angefragt' : 'zugesagt', note: 'über Ausschreibung', declined: (prev || {}).declined || [], requested_at: nowISO(), updated_at: nowISO() };
    const sl = allSlots().find((x) => x.key === key);
    optimistic(() => { S.asg[key] = a; S.offers = S.offers.filter((o) => o.slot_key !== key); S.interest = S.interest.filter((i) => i.slot_key !== key); },
      async () => { await store.saveAssignments([a]); await store.deleteOffers([key]); notify('techs', [t.id], hasMgr(t) ? 'Einsatz – Freigabe beim Projektleiter' : 'Du bist eingeteilt ✓', `KOM27 ${sl ? fmtDate(sl.date) + ', ' + (sl.zeit || '') : ''} – danke!`, 'take-' + key); toast(`${firstName(t)} ist eingeteilt`); },
      anchor(key), () => { if (prev) S.asg[key] = prev; else delete S.asg[key]; S.offers = po; S.interest = pi; });
  }));
  $('#auto').onclick = async () => {
    if (!S.techs.length) return toast('Bitte zuerst Techniker anlegen.');
    const ch = autoAssign();
    if (!ch.length) return toast('Alles besetzt – nichts zu tun.');
    const prev = Object.assign({}, S.asg);
    await optimistic(() => ch.forEach((a) => (S.asg[a.slot_key] = a)), () => store.saveAssignments(ch), null, () => (S.asg = prev));
    toast(`${ch.length} Einsätze eingeteilt (Status „geplant“). Jetzt unter „Anfragen“ verschicken.`);
  };
  $('#pdfMonth').onclick = () => printMonth(S.month);
  $('#copy').onclick = async () => {
    const lines = days.map((d) => { const n = d.slots.map((s) => S.asg[s.key]).filter((a) => a && a.tech_id && a.status === 'zugesagt').map((a) => techById(a.tech_id)?.name).filter(Boolean); return n.length ? fmtDate(d.date) + '\t' + n.join(', ') : null; }).filter(Boolean);
    try { await navigator.clipboard.writeText(lines.join('\n')); toast(`${lines.length} Tage in die Zwischenablage kopiert`); } catch (e) { toast('Kopieren nicht möglich'); }
  };
}

/* ---- Geänderte Zeiten: der Techniker sieht sie an seinem Einsatz, bis er sie abhakt ---- */
const chgAck = () => ls.get('kom27-chg-ack') || {};
function chgOf(key) {
  const a = S.asg[key];
  if (!a || !a.chg_txt || !a.chg_at || a.status === 'abgesagt') return null;
  return chgAck()[key] === a.chg_at ? null : { txt: a.chg_txt, at: a.chg_at };
}
const chgChip = (key) => (chgOf(key) ? '<span class="chg-chip" title="Die Zeiten haben sich seit deiner Zusage geändert">🕑 geändert</span>' : '');
function chgBanner(t) {
  const today = todayISO();
  const l = slotsOfTech(t.id, today).map((s) => ({ s, c: chgOf(s.key) })).filter((x) => x.c);
  if (!l.length) return '';
  return `<div class="chg-tech" id="chgTech"><div class="ct-head"><b>🕑 ${l.length === 1 ? 'Eine Änderung' : l.length + ' Änderungen'} an deinen Einsätzen</b>
    <button class="btn small" id="chgAckAll">Verstanden</button></div>
    <ul>${l.map(({ s, c }) => `<li><button class="linkbtn" data-open="${esc(s.key)}">${esc(c.txt.replace(/^[A-Za-zÄÖÜ]{2}\s/, (m) => m))}</button></li>`).join('')}</ul></div>`;
}
function slotsOfTech(id, from) {
  return allSlots().filter((s) => (!from || s.date >= from) && S.asg[s.key] && S.asg[s.key].tech_id === id).sort((a, b) => a.date.localeCompare(b.date));
}
const slotLine = (s) => `${fmtDate(s.date, true)}, ${s.zeit || 'Zeit folgt'}${s.va ? ' – ' + s.va : ''}${s.group ? ' (mehrtägig)' : ''}`;

/* E-Mails können im Standard-Mailprogramm oder in Outlook geöffnet werden – Einstellung je Gerät */
const amHandy = () => /iPad|iPhone|iPod|Android/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Der ms-outlook-Link füllt nur auf iPhone, iPad und Android eine neue Mail aus; am Rechner öffnet er Outlook bloß.
const mailApps = () => [['mailto', 'Standard-Mailprogramm'], ['owa', 'Outlook im Browser (Arbeit)'], ['live', 'Outlook.com (privat)']].concat(amHandy() ? [['app', 'Outlook-App']] : []);
const mailApp = () => { const a = ls.get('kom27-mailapp') || 'mailto'; return a === 'app' && !amHandy() ? 'mailto' : a; };
function mailUrl(m, art) {
  const q = (o) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  if (art === 'owa') return 'https://outlook.office.com/mail/deeplink/compose?' + q({ to: m.to, cc: m.cc, subject: m.subject, body: m.body });
  if (art === 'live') return 'https://outlook.live.com/mail/0/deeplink/compose?' + q({ to: m.to, cc: m.cc, subject: m.subject, body: m.body });
  if (art === 'app') return 'ms-outlook://compose?' + q({ to: m.to, cc: m.cc, subject: m.subject, body: m.body });
  return 'mailto:' + encodeURIComponent(m.to) + '?' + q({ cc: m.cc, subject: m.subject, body: m.body });
}
function mailOpen(m) {
  const art = mailApp(); const url = mailUrl(m, art);
  if (art === 'owa' || art === 'live') {
    const w = window.open(url, '_blank');
    if (w) { try { w.opener = null; } catch (e) { /* egal */ } } else toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben');
    return;
  }
  // Outlook-App: eigener Link (ms-outlook://). Gibt es die App nicht, bleibt die Seite stehen –
  // dann geht die Mail nach kurzer Wartezeit im Standard-Programm auf, statt eine Fehlerseite zu zeigen.
  if (art === 'app') {
    const zurueck = mailUrl(m, 'mailto');
    let weg = false;
    const merken = () => (weg = true);
    window.addEventListener('blur', merken, { once: true });
    document.addEventListener('visibilitychange', merken, { once: true });
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (iOS) { location.href = url; }
    else { const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:absolute;width:0;height:0;border:0;left:-9999px';
      f.src = url; document.body.appendChild(f); setTimeout(() => f.remove(), 1400); }
    setTimeout(() => {
      window.removeEventListener('blur', merken); document.removeEventListener('visibilitychange', merken);
      if (weg || document.hidden) return;
      toast('Die Outlook-App hat nicht reagiert – die Mail geht im Standard-Programm auf.');
      location.href = zurueck;
    }, 1600);
    return;
  }
  location.href = url;
}
/* Fertige Mail formatiert in die Zwischenablage legen: Überschrift in „Aptos Heading“,
   Fließtext in Aptos 12. Über mailto: geht nur reiner Text – dort entscheidet Outlook über die Schrift. */
const amMac = () => /Mac|iPad|iPhone/.test(navigator.platform || navigator.userAgent);
const MAIL_FONT = "Aptos, 'Aptos Display', 'Segoe UI', Calibri, Helvetica, sans-serif";
const MAIL_HEAD_FONT = "'Aptos Heading', 'Aptos Display', Aptos, 'Segoe UI Semibold', 'Segoe UI', Calibri, sans-serif";
function mailHtml(m) {
  const z = (s) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#2b6ceb">$1</a>');
  const teile = String(m.body || '').split(/\n{2,}/).map((block) => {
    const zeilen = block.split('\n').filter((l) => l.trim());
    if (!zeilen.length) return '';
    if (zeilen.every((l) => /^\s*•\s/.test(l))) return `<ul style="margin:0 0 12pt;padding-left:20pt">${zeilen.map((l) => `<li style="margin:0 0 3pt">${z(l.replace(/^\s*•\s*/, ''))}</li>`).join('')}</ul>`;
    return `<p style="margin:0 0 12pt">${zeilen.map(z).join('<br>')}</p>`;
  });
  const kopf = m.head || m.subject || '';
  return `<div style="font-family:${MAIL_FONT};font-size:12pt;line-height:1.35;color:#000000">`
    + (kopf ? `<p style="font-family:${MAIL_HEAD_FONT};font-size:14pt;font-weight:600;margin:0 0 12pt">${esc(kopf)}</p>` : '')
    + teile.join('') + '</div>';
}
async function mailKopieren(m) {
  const html = mailHtml(m); const text = String(m.body || '');
  try {
    if (navigator.clipboard && window.ClipboardItem && navigator.clipboard.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
      toast('Text kopiert – in Outlook mit ' + (amMac() ? '⌘V' : 'Strg+V') + ' einfügen (Aptos 12)');
      return true;
    }
  } catch (e) { /* unten weiter */ }
  // Rückfall für Browser ohne Clipboard-API: unsichtbares Feld markieren und kopieren
  try {
    const d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true'); d.contentEditable = 'true';
    d.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden';
    d.innerHTML = html; document.body.appendChild(d);
    const r = document.createRange(); r.selectNodeContents(d);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    const ok = document.execCommand('copy');
    sel.removeAllRanges(); d.remove();
    if (ok) { toast('Text kopiert – in Outlook mit ' + (amMac() ? '⌘V' : 'Strg+V') + ' einfügen (Aptos 12)'); return true; }
  } catch (e) { /* unten weiter */ }
  toast('Kopieren hat nicht geklappt – bitte „✉️ E-Mail“ nehmen.');
  return false;
}
function mailFor(t, slots, reminder) {
  const body = `Hallo ${t.name.split(' ')[0]},\n\n${reminder ? 'kurze Erinnerung – ich brauche noch deine Rückmeldung zu diesen Einsätzen' : 'ich habe neue Einsatzanfragen für dich'} im KOM27 (ÖPP Mauerstraße, Medientechnik):\n\n${slots.map((s) => '• ' + slotLine(s)).join('\n')}\n\nBitte bestätige kurz hier, ob du kannst:\n${APP_URL()}\n\nDanke & Gruß\n${CFG.senderName}`;
  const subj = (reminder ? 'Erinnerung: ' : '') + 'KOM27 Einsatzanfrage – ' + (slots.length === 1 ? fmtDate(slots[0].date, true) : slots.length + ' Termine');
  const body2 = hasMgr(t) ? body.replace('Bitte bestätige kurz hier, ob du kannst:', `Die verbindliche Zusage gibt ${mgrLabel(t)} (in Kopie) – bitte dort oder hier freigeben:`) : body;
  return { to: t.email, cc: hasMgr(t) ? mgrMail(t) : '', subject: subj, head: (reminder ? 'Erinnerung: ' : '') + 'Einsatzanfrage KOM27', body: body2 };
}

// Mail an die KOM27-Leute: welche Veranstaltungen der nächsten Wochen ohne PAM-Techniker laufen
function komNoPamMail(tage) {
  // Bei Auf- und Abbau zählt nur, was in seiner eigenen Zeile steht – sonst stünde dort die Zeit der Veranstaltung daneben
  const zeilen = tage.map(({ d, list }) => `${fmtDate(d.date, true)}: ` + list.map((x) => {
    const bau = /^(auf|ab)bau/i.test(x.va); const det = (d.vaDet || {})[x.va] || {};
    const zeit = bau ? det.buch || det.vazeit || '' : x.zeit;
    const rooms = bau ? [...new Set((det.rooms || []).map((r) => String(r[0] || '').trim()).filter(Boolean))] : x.rooms || [];
    return x.va + (zeit ? ' (' + niceTime(zeit) + ')' : '') + (rooms.length ? ' – ' + rooms.join(', ') : '');
  }).join(' · ') + (betreuung(d) ? ' – ' + betreuung(d).txt : ''));
  const body = `Hallo zusammen,\n\nzur Info: An diesen Tagen läuft laut VA-Kalender eine Veranstaltung, für die kein PAM-Techniker angefordert ist.\n\n${zeilen.join('\n')}\n\nFalls doch jemand gebraucht wird, meldet euch kurz – dann schauen wir, ob wir das noch einteilen können.\n\nViele Grüße\n${CFG.senderName}`;
  return { to: (S.viewers || []).map((v) => v.email).filter(Boolean).join(','), cc: '', subject: `KOM27: ${tage.length === 1 ? '1 Veranstaltung' : tage.length + ' Tage'} ohne PAM-Techniker`, head: 'Veranstaltungen ohne PAM-Techniker', body };
}
function komNoPamTage(tageVoraus) {
  const today = todayISO(); const bis = addDays(today, tageVoraus || 14);
  return allDays().filter((d) => d.date >= today && d.date <= bis && !d.cancelled && (d.vas || []).length)
    .map((d) => ({ d, list: vaListOf(d).filter((x) => !x.pam) })).filter((x) => x.list.length);
}

/* ---------------- Neuigkeiten ---------------- */
function feedHtml() {
  const ev = []; const sk = {}; allSlots().forEach((x) => (sk[x.key] = x));
  const since = Date.now() - 14 * 864e5; const nm = (id) => (techById(id) || {}).name;
  Object.values(S.asg).forEach((a) => {
    const n = nm(a.tech_id); const x = sk[a.slot_key]; if (!n || !x) return;
    if ((a.status === 'zugesagt' || a.status === 'abgesagt') && a.updated_at) ev.push({ at: a.updated_at, ic: a.status === 'zugesagt' ? '✅' : '❌', txt: `<b>${esc(n)}</b> ${a.status === 'zugesagt' ? 'zugesagt' : 'abgesagt'} · ${fmtDate(x.date)} ${esc(x.zeit || '')}${a.note ? ' – „' + esc(a.note) + '“' : ''}` });
    if (a.tech_reply_at && a.status === 'angefragt') ev.push({ at: a.tech_reply_at, ic: a.tech_reply === 'kann' ? '👍' : '✋', txt: `<b>${esc(n)}</b> meldet: ${a.tech_reply === 'kann' ? 'könnte' : 'kann nicht'} · ${fmtDate(x.date)} – Freigabe durch ${esc(mgrLabel(techById(a.tech_id)))} offen` });
    if (a.time_at) ev.push({ at: a.time_at, ic: '⏱', txt: `<b>${esc(n)}</b> hat Arbeitszeit bestätigt · ${fmtDate(x.date)} (${fmtH(actualHours(a) || 0)})` });
  });
  (S.interest || []).forEach((i) => { const n = nm(i.tech_id); const x = sk[i.slot_key]; if (n && x && i.created_at) ev.push({ at: i.created_at, ic: '🙋', txt: `<b>${esc(n)}</b> hätte Zeit · ${fmtDate(x.date)} ${esc(x.zeit || '')}${offerOf(i.slot_key) ? '' : ' (erledigt)'}` }); });
  const ug = {}; (S.unav || []).forEach((u) => { if (!u.created_at) return; const k = u.tech_id + u.created_at.slice(0, 16); (ug[k] = ug[k] || { at: u.created_at, id: u.tech_id, days: [], note: u.note }).days.push(u.day); });
  Object.values(ug).forEach((g) => { const n = nm(g.id); if (!n) return; g.days.sort(); ev.push({ at: g.at, ic: '⛔', txt: `<b>${esc(n)}</b> kann nicht · ${g.days.length > 1 ? shortDate(g.days[0]) + ' – ' + shortDate(g.days[g.days.length - 1]) + ' (' + g.days.length + ' Tage)' : fmtDate(g.days[0])}${g.note ? ' – ' + esc(g.note) : ''}` }); });
  const list = ev.filter((e) => new Date(e.at) >= since).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
  return `<div class="card feed"><h3>🕑 Neuigkeiten <span class="muted small">letzte 14 Tage</span></h3>${list.length ? `<ul>${list.map((e) => `<li><span class="fi">${e.ic}</span><span class="ft">${e.txt}</span><span class="fa">${esc(ago(e.at))}</span></li>`).join('')}</ul>` : '<p class="muted small">Noch keine Rückmeldungen.</p>'}</div>`;
}

/* ---------------- Wo ist die Arbeit? Wochentag × Uhrzeit ---------------- */
const HM_WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
function heatDaten(jahr) {
  const M = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const mon = new Array(12).fill(0);
  let h0 = 23, h1 = 0, tage = 0;
  allSlots().filter((x) => x.date.startsWith(jahr) && !x.day.cancelled).forEach((x) => {
    const sp = parseSpan(x.zeit); if (!sp) return;
    tage++;
    const wd = (new Date(x.date + 'T12:00:00').getDay() + 6) % 7;
    for (let h = Math.floor(sp[0]); h < Math.ceil(sp[1]); h++) {
      const anteil = Math.min(h + 1, sp[1]) - Math.max(h, sp[0]); if (anteil <= 0) continue;
      M[wd][h % 24] += anteil; h0 = Math.min(h0, h % 24); h1 = Math.max(h1, h % 24);
    }
    mon[+x.date.slice(5, 7) - 1] += sp[1] - sp[0];
  });
  if (h0 > h1) { h0 = 8; h1 = 18; }
  // Randstunden mit kaum Last weglassen – sonst stehen links und rechts leere Spalten
  const max = Math.max(...M.flat());
  const spalte = (h) => M.reduce((a, z) => a + z[h], 0);
  const schwelle = Math.max(1, max * 0.05);
  while (h0 < h1 && spalte(h0) < schwelle) h0++;
  while (h1 > h0 && spalte(h1) < schwelle) h1--;
  return { M, mon, h0, h1, tage, max };
}
function heatHtml() {
  const jahre = [...new Set(allSlots().map((x) => x.date.slice(0, 4)))].sort();
  if (!jahre.length) return '';
  const jetzt = todayISO().slice(0, 4);
  const jahr = jahre.includes(S.heatJahr) ? S.heatJahr : jahre.includes(jetzt) ? jetzt : jahre[jahre.length - 1];
  const { M, mon, h0, h1, tage, max } = heatDaten(jahr);
  const stunden = []; for (let h = h0; h <= h1; h++) stunden.push(h);
  const stufe = (v) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 5)));
  const std = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
  const monMax = Math.max(...mon);
  return `<section class="card heat">
    <h3>Wo ist die Arbeit? <span class="muted small">${tage} Einsätze mit Zeit im Jahr ${esc(jahr)}</span>
      ${jahre.length > 1 ? `<select id="heatJahr" class="heat-y">${jahre.map((j) => `<option value="${j}" ${j === jahr ? 'selected' : ''}>${j}</option>`).join('')}</select>` : ''}</h3>
    <p class="note">Gezählt werden alle geplanten Einsatzstunden aus der Excel – auch die, die noch niemand übernommen hat. Je kräftiger die Farbe, desto mehr ist in dieser Stunde los.</p>
    ${max ? `<div class="hm">
      <div class="hm-row hm-head"><span class="hm-l"></span>${stunden.map((h) => `<span class="hm-h">${h % 2 === 0 ? pad(h) : ''}</span>`).join('')}</div>
      ${M.map((zeile, wd) => `<div class="hm-row"><span class="hm-l">${HM_WD[wd].slice(0, 2)}</span>${stunden.map((h) => {
        const v = zeile[h];
        return `<span class="hm-c s${stufe(v)}" title="${esc(HM_WD[wd] + ', ' + pad(h) + '–' + pad((h + 1) % 24) + ' Uhr: ' + (v ? std(v) + ' Std' : 'nichts geplant'))}"></span>`;
      }).join('')}</div>`).join('')}
      <div class="hm-lgd"><span>weniger</span>${[0, 1, 2, 3, 4, 5].map((i) => `<i class="hm-c s${i}"></i>`).join('')}<span>mehr</span><span class="hm-sp"></span><span>Spitze: ${std(max)} Std in einer Stunde</span></div>
    </div>
    <div class="hm-mon"><h4>Nach Monat</h4><div class="hm-bars">${mon.map((v, i) => `<span class="hm-b" title="${esc(MON[i] + ': ' + std(v) + ' Std')}"><b style="height:${monMax ? Math.round((v / monMax) * 100) : 0}%">${v === monMax && v > 0 ? `<em>${std(v)}</em>` : ''}</b><span>${esc(MON[i].slice(0, 3))}</span></span>`).join('')}</div></div>
    <details class="hm-tab"><summary>Als Tabelle</summary><table class="list"><thead><tr><th>Tag</th>${stunden.map((h) => `<th>${pad(h)}</th>`).join('')}<th>Summe</th></tr></thead><tbody>
      ${M.map((zeile, wd) => `<tr><td>${HM_WD[wd]}</td>${stunden.map((h) => `<td>${zeile[h] ? std(zeile[h]) : ''}</td>`).join('')}<td><b>${std(zeile.reduce((a, b) => a + b, 0))}</b></td></tr>`).join('')}
    </tbody></table></details>`
    : '<div class="empty-msg">Für dieses Jahr sind noch keine Einsatzzeiten eingelesen.</div>'}</section>`;
}

/* ---------------- Stunden (Master) ---------------- */
const ABR_MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
// Abrechnung: gelaufene Techniker-Tage (App-Zusagen + Excel-Historie wie bei den Abzeichen), pro Monat und Jahr.
// Ein Techniker an einem Tag = ein Tagessatz, egal wie viele Einsätze. Abgerechnete Monate sind mit Satz und Tagen eingefroren.
function abrBasis() {
  const A = S.abr || {};
  const satz = A.satz ?? 580, mwst = A.mwst ?? 19; const ks = A.kosten || {};
  const kostenOf = (id) => (ks[id] === undefined ? null : ks[id]);
  const fs = A.fest || {};
  const festOf = (t) => (fs[t.id] !== undefined ? fs[t.id] : /^pam\b/i.test(t.company || ''));
  const billed = {}; (A.monate || []).forEach((x) => (billed[x.monat] = x));
  const mon = {}; const perTech = [];
  (S.techs || []).forEach((t) => {
    const tage = [...new Set(abzBasis(t).gelaufen.map((x) => x.date))];
    const k = kostenOf(t.id);
    if (tage.length || k !== null) perTech.push({ t, n: tage.length, k, umsatz: tage.length * satz, kosten: k === null ? null : tage.length * k, plus: k === null ? null : tage.length * (satz - k) });
    tage.forEach((d) => { const m = d.slice(0, 7); const e = (mon[m] = mon[m] || { monat: m, tage: 0, tech: {} }); e.tage++; e.tech[t.id] = (e.tech[t.id] || 0) + 1; });
  });
  Object.keys(billed).forEach((k) => (mon[k] = mon[k] || { monat: k, tage: 0, tech: {} }));
  const monate = Object.values(mon).sort((a, b) => b.monat.localeCompare(a.monat)).map((m) => {
    const b = billed[m.monat];
    const s2 = b ? +b.satz : satz, w = b ? +b.mwst : mwst, n = b ? +b.tage : m.tage;
    const netto = b ? +b.netto : n * s2;
    // Kosten: eingefroren, wenn beim Abrechnen festgehalten – sonst aus den aktuellen Einkaufssätzen
    let kosten = 0, ohne = 0;
    if (b && b.kosten !== null && b.kosten !== undefined) kosten = +b.kosten;
    else Object.entries(m.tech).forEach(([id, c]) => { const k = kostenOf(id); if (k === null) ohne += c; else kosten += c * k; });
    return Object.assign(m, { b, satz: s2, mwst: w, n, netto, brutto: netto * (1 + w / 100), kosten, ohne, plus: netto - kosten, nach: b ? m.tage - +b.tage : 0 });
  });
  const sum = (l) => l.reduce((acc, m) => ({ n: acc.n + m.n, netto: acc.netto + m.netto, brutto: acc.brutto + m.brutto, kosten: acc.kosten + m.kosten, plus: acc.plus + m.plus, ohne: acc.ohne + m.ohne }), { n: 0, netto: 0, brutto: 0, kosten: 0, plus: 0, ohne: 0 });
  const jahre = [...new Set(monate.map((m) => m.monat.slice(0, 4)))].sort().reverse().map((j) => { const l = monate.filter((m) => m.monat.startsWith(j));
    return { jahr: j, monate: l, ges: sum(l), ab: sum(l.filter((m) => m.b)), offen: sum(l.filter((m) => !m.b)) }; });
  perTech.sort((a, b) => b.n - a.n || a.t.name.localeCompare(b.t.name));
  return { satz, mwst, monate, jahre, perTech, kostenOf, festOf, ges: sum(monate), ab: sum(monate.filter((m) => m.b)), offen: sum(monate.filter((m) => !m.b)) };
}
const pct = (plus, netto) => (netto ? Math.round((plus / netto) * 100) + ' %' : '–');
// ---------- Abrechnung (eigener Tab, nur Master) ----------
function abrRechnungCsv(monat) {
  const satz = (abrBasis().monate.find((m) => m.monat === monat) || {}).satz || ((S.abr || {}).satz ?? 580);
  const rows = [];
  (S.techs || []).forEach((t) => { const seen = new Set();
    abzBasis(t).gelaufen.filter((x) => x.date.startsWith(monat)).forEach((x) => { if (seen.has(x.date)) return; seen.add(x.date);
      rows.push([x.date, t.name, x.va || '', slotRoomsTxt(x), x.zeit || '']); }); });
  rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  const q = (x) => '"' + String(x ?? '').replace(/"/g, '""') + '"'; const num = (n) => String(n.toFixed(2)).replace('.', ',');
  const head = ['Datum', 'Tag', 'Techniker', 'Veranstaltung', 'Räume', 'Einsatzzeit', 'Tagessatz netto'];
  const lines = rows.map((r) => [r[0].split('-').reverse().join('.'), fmtDate(r[0]).slice(0, 2), r[1], r[2], r[3], r[4], num(satz)].map(q).join(';'));
  lines.push(['', '', '', '', '', 'Summe netto (' + rows.length + ' Techniker-Tage)', num(rows.length * satz)].map(q).join(';'));
  const blob = new Blob(['﻿' + head.map(q).join(';') + '\r\n' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = `KOM27-Personal-${monat}.csv`; document.body.appendChild(el); el.click(); el.remove();
}
function renderAbr() {
  const m = $('#main'); const B = abrBasis(); const today = todayISO();
  const jahre = B.jahre.map((j) => j.jahr);
  if (!S.abrJahr || (S.abrJahr !== 'alle' && !jahre.includes(S.abrJahr))) S.abrJahr = jahre.includes(today.slice(0, 4)) ? today.slice(0, 4) : (jahre[0] || 'alle');
  const J = S.abrJahr;
  const mons = B.monate.filter((x) => J === 'alle' || x.monat.startsWith(J));
  const sum = (l) => l.reduce((a, x) => ({ n: a.n + x.n, netto: a.netto + x.netto, brutto: a.brutto + x.brutto, kosten: a.kosten + x.kosten, plus: a.plus + x.plus, ohne: a.ohne + x.ohne }), { n: 0, netto: 0, brutto: 0, kosten: 0, plus: 0, ohne: 0 });
  const G = sum(mons), O = sum(mons.filter((x) => !x.b));
  const anteil = (x) => (x.netto > 0 ? Math.max(0, Math.min(100, (x.kosten / x.netto) * 100)) : 0);
  const bar = (x, w) => `<span class="ab-bar" style="--w:${w == null ? 100 : w}%"><i style="width:${anteil(x)}%"></i></span>`;
  const maxN = Math.max(1, ...mons.map((x) => x.netto));
  // Techniker im gewählten Zeitraum
  const tech = (S.techs || []).map((t) => { const n = mons.reduce((a, x) => a + (x.tech[t.id] || 0), 0); const k = B.kostenOf(t.id);
    return { t, n, k, umsatz: n * B.satz, kosten: k === null ? null : n * k, plus: k === null ? null : n * (B.satz - k) }; })
    .filter((r) => r.n || r.k !== null).sort((a, b) => (b.plus ?? -1e9) - (a.plus ?? -1e9) || b.n - a.n);
  const fehlt = tech.filter((r) => r.k === null && r.n).length;
  tech.forEach((r) => (r.fest = B.festOf(r.t)));
  const grp = (fest) => { const l = tech.filter((r) => r.fest === fest && r.n); const n = l.reduce((a, r) => a + r.n, 0), um = n * B.satz;
    const ko = l.reduce((a, r) => a + (r.kosten || 0), 0), ohne = l.filter((r) => r.k === null).reduce((a, r) => a + r.n, 0);
    return { n, um, ko, plus: um - ko, ohne, leute: l.length }; };
  const GF = grp(false), GA = grp(true);
  const grpHtml = (g, titel, sub) => g.n ? `<div class="ab-g"><div class="ab-gh"><b>${titel}</b><small>${sub} · ${g.n} Tage</small></div>
      <div class="ab-gz"><span><small>Plus / Tag</small><b class="${ampel(g.um ? (g.plus / g.um) * 100 : null)}">${eur(g.plus / g.n)}</b></span><span><small>Marge</small><b class="${ampel(g.um ? (g.plus / g.um) * 100 : null)}">${pct(g.plus, g.um)}</b></span><span><small>Plus gesamt</small><b>${eur(g.plus)}</b></span></div>
      ${bar({ netto: g.um, kosten: g.ko })}${g.ohne ? `<small class="ab-warn">${g.ohne} Tage ohne Einkaufssatz</small>` : ''}</div>` : '';
  const zeitraum = J === 'alle' ? 'alle Jahre' : J;
  const ampel = (p) => (p === null ? '' : p < 0 ? 'neg' : p < 15 ? 'knapp' : 'gut');

  m.innerHTML = `<div class="abx">
    <div class="ab-top">
      <div class="ab-jahre" role="tablist">${jahre.slice().reverse().concat(jahre.length > 1 ? ['alle'] : []).map((j) => `<button class="chip ${J === j ? 'on' : ''}" data-abj="${j}">${j === 'alle' ? 'Alle Jahre' : j}</button>`).join('')}</div>
      <button class="btn small" id="abSaetze">⚙ Sätze${fehlt ? ` <span class="ab-dot" title="Einkaufssatz fehlt"></span>` : ''}</button>
    </div>

    <section class="ab-hero">
      <div class="ab-eq">
        <div><span>Umsatz an ÖPP</span><b>${eur(G.netto)}</b><small>${G.n} Techniker-Tage × ${eur(B.satz)}</small></div>
        <i>−</i>
        <div><span>Einkauf Techniker</span><b>${eur(G.kosten)}</b><small>${G.ohne ? `<span class="ab-warn">${G.ohne} Tage ohne Satz</span>` : '&nbsp;'}</small></div>
        <i>=</i>
        <div class="ab-plus ${G.plus < 0 ? 'neg' : ''}"><span>Plus</span><b>${eur(G.plus)}</b><small>${pct(G.plus, G.netto)} Marge</small></div>
      </div>
      ${bar(G)}
      <div class="ab-legend"><span><i class="k"></i>Einkauf</span><span><i class="p"></i>Plus</span><span class="spacer"></span><span>brutto ${eur(G.brutto)}</span>${O.n ? `<span class="ab-offen">noch nicht abgerechnet ${eur(O.netto)}</span>` : G.n ? '<span class="ab-ok">✓ alles abgerechnet</span>' : ''}</div>
    </section>

    ${GF.n && GA.n ? `<section class="ab-split">${grpHtml(GF, 'Freelancer', GF.leute + (GF.leute === 1 ? ' Person' : ' Personen'))}${grpHtml(GA, 'Festangestellte', GA.leute + (GA.leute === 1 ? ' Person' : ' Personen'))}</section>
      <p class="ab-split-note">${GA.n ? `${Math.round((GA.n / (GA.n + GF.n)) * 100)} % der Tage machen Festangestellte – ` : ''}ohne sie läge die Marge bei <b>${pct(GF.plus, GF.um)}</b>.</p>` : ''}
    ${fehlt ? `<button class="ab-hint" id="abFehlt">⚠️ Bei ${fehlt} Techniker${fehlt > 1 ? 'n' : ''} fehlt der Einkaufssatz – das Plus ist deshalb zu hoch. <u>Jetzt eintragen</u></button>` : ''}

    <section class="card ab-card"><h3>Monate <small>${zeitraum}</small></h3>
      ${mons.length ? `<div class="ab-mon">${mons.map((x) => { const lauf = x.monat === today.slice(0, 7);
        return `<div class="ab-mr ${x.b ? 'is-ab' : ''}">
          <div class="ab-mn"><b>${ABR_MON[+x.monat.slice(5) - 1]}${J === 'alle' ? ' ' + x.monat.slice(0, 4) : ''}</b><small>${x.n} ${x.n === 1 ? 'Tag' : 'Tage'}${lauf ? ' · läuft noch' : ''}</small></div>
          <div class="ab-mb">${bar(x, Math.round((x.netto / maxN) * 100))}<small>${eur(x.netto)} · Einkauf ${eur(x.kosten)}${x.ohne ? ` <span class="ab-warn">(${x.ohne} ohne Satz)</span>` : ''}</small></div>
          <div class="ab-mp ${ampel(x.netto ? (x.plus / x.netto) * 100 : null)}"><b>${eur(x.plus)}</b><small>${pct(x.plus, x.netto)}</small></div>
          <div class="ab-ma">${x.b ? `<span class="ab-pill ok" title="Abgerechnet am ${esc(new Date(x.b.billed_at).toLocaleDateString('de-DE'))}${x.b.satz != B.satz ? ' zu ' + eur(+x.b.satz) + '/Tag' : ''}">✓ abgerechnet</span>${x.nach > 0 ? `<span class="ab-pill warn">+${x.nach} Tag${x.nach > 1 ? 'e' : ''} neu</span>` : ''}<button class="ab-ic" data-abrun="${x.monat}" title="Wieder als offen führen" aria-label="Zurücknehmen">↺</button>`
            : x.n ? `<button class="btn small" data-abrmk="${x.monat}">${lauf ? 'Abrechnen' : 'Als abgerechnet markieren'}</button>` : ''}
            ${x.n ? `<button class="ab-ic" data-abcsv="${x.monat}" title="Liste für die Rechnung (CSV)" aria-label="Liste für die Rechnung herunterladen">⬇</button>` : ''}</div>
        </div>`; }).join('')}</div>
        <div class="ab-sum"><b>Summe ${zeitraum}</b><span>${G.n} Tage</span><span>${eur(G.netto)} netto</span><span>${eur(G.brutto)} brutto</span><span class="${G.plus < 0 ? 'ab-warn' : 'ab-ok'}">Plus ${eur(G.plus)}</span></div>`
      : '<p class="muted">In diesem Zeitraum gibt es noch keine gelaufenen Einsätze.</p>'}
    </section>

    <section class="card ab-card"><h3>Pro Techniker <small>${zeitraum} · sortiert nach Plus</small></h3>
      ${tech.length ? `<div class="ab-tech">${tech.map((r) => { const pt = r.k === null ? null : B.satz - r.k; const pp = pt === null ? null : (pt / B.satz) * 100;
        return `<div class="ab-tr">
          <div class="ab-tn"><b>${esc(r.t.name)}</b> <span class="ab-art ${r.fest ? 'fest' : ''}">${r.fest ? 'fest' : 'Freelancer'}</span><small>${r.t.company ? esc(r.t.company) + ' · ' : ''}${r.n} ${r.n === 1 ? 'Tag' : 'Tage'}</small></div>
          <div class="ab-tk">${r.k === null ? '<button class="ab-set" data-abset="1">Satz eintragen</button>' : `<small>Einkauf</small>${eur(r.k)}<small>/ Tag</small>`}</div>
          <div class="ab-tp ${ampel(pp)}">${pt === null ? '<span class="muted">–</span>' : `<b>${eur(pt)}</b><small>Plus / Tag · ${Math.round(pp)} %</small>`}</div>
          <div class="ab-tt">${r.plus === null ? '<span class="muted">–</span>' : `<b class="${r.plus < 0 ? 'ab-warn' : ''}">${eur(r.plus)}</b><small>Plus gesamt</small>`}</div>
        </div>`; }).join('')}</div>` : '<p class="muted">Noch keine Techniker mit gelaufenen Einsätzen.</p>'}
      <p class="note"><span class="ab-lg gut"></span>ab 15 % Marge · <span class="ab-lg knapp"></span>unter 15 % · <span class="ab-lg neg"></span>Minus. Ein Techniker an einem Tag ist ein Tagessatz, egal wie viele Einsätze. Gezählt wird auch die Excel-Historie von vor der App.</p>
    </section>

    <dialog id="abDlg" class="ab-dlg"><form method="dialog">
      <h3>Sätze</h3>
      <div class="ab-f2"><label>Verkauf an ÖPP<span class="abr-in"><input type="number" id="abrSatz" value="${B.satz}" min="0" step="10"> € netto / Tag</span></label>
        <label>MwSt.<span class="abr-in"><input type="number" id="abrMwst" value="${B.mwst}" min="0" max="100" step="1"> %</span></label></div>
      <h4>Techniker <small>Freelancer oder fest · Einkauf pro Tag (bei Festen: interner Satz)</small></h4>
      <div class="ab-klist">${(S.techs || []).filter((t) => t.active !== false || B.kostenOf(t.id) !== null).map((t) => { const k = B.kostenOf(t.id);
        const f = B.festOf(t);
        return `<label class="${k === null ? 'leer' : ''}"><span>${esc(t.name)}${t.company ? `<small>${esc(t.company)}</small>` : ''}</span>
          <span class="ab-seg" role="group" aria-label="Art"><button type="button" class="${f ? '' : 'on'}" data-abfest="${t.id}" data-v="0" aria-pressed="${!f}">Free</button><button type="button" class="${f ? 'on' : ''}" data-abfest="${t.id}" data-v="1" aria-pressed="${f}">Fest</button></span>
          <span class="abr-in"><input type="number" min="0" step="10" data-abrk="${t.id}" value="${k === null ? '' : k}" placeholder="—"> €</span></label>`; }).join('')}</div>
      <p class="note">Gilt sofort für alle Geräte. Abgerechnete Monate behalten die Werte von damals. Techniker sehen keine Preise.</p>
      <div class="ab-dlg-f"><button class="btn primary" value="ok">Fertig</button></div>
    </form></dialog>
  </div>`;

  // Verdrahtung
  m.querySelectorAll('[data-abj]').forEach((b) => (b.onclick = () => { S.abrJahr = b.dataset.abj; renderAbr(); }));
  const dlg = $('#abDlg');
  const open = (focusEmpty) => { dlg.showModal(); const e = focusEmpty && dlg.querySelector('[data-abrk][value=""]'); if (e) e.focus(); };
  $('#abSaetze').onclick = () => open(false);
  m.querySelectorAll('#abFehlt, [data-abset]').forEach((b) => (b.onclick = () => open(true)));
  dlg.onclose = () => { if (S.abrDirty) { S.abrDirty = false; renderAbr(); } };
  m.querySelectorAll('[data-abcsv]').forEach((b) => (b.onclick = () => abrRechnungCsv(b.dataset.abcsv)));
  wireAbr(m, true);
}
function wireAbr(m, imDialog) {
  const by = (S.user && S.user.email) || '';
  const redraw = () => (imDialog ? (S.abrDirty = true) : renderMaster());
  const save = async () => { const satz = Math.max(0, +$('#abrSatz').value || 0), mwst = Math.min(100, Math.max(0, +$('#abrMwst').value || 0));
    const prev = S.abr; S.abr = Object.assign({ monate: [] }, S.abr, { satz, mwst }); redraw();
    try { await store.abrSetConfig(satz, mwst, by); toast('Gespeichert – gilt jetzt überall'); } catch (e) { S.abr = prev; redraw(); toast('Speichern hat nicht geklappt'); } };
  ['#abrSatz', '#abrMwst'].forEach((q) => { const el = m.querySelector(q); if (el) el.onchange = save; });
  m.querySelectorAll('[data-abrk]').forEach((inp) => (inp.onchange = async () => {
    const id = inp.dataset.abrk; const v = inp.value.trim() === '' ? null : Math.max(0, +inp.value || 0);
    inp.closest('label').classList.toggle('leer', v === null);
    const prev = Object.assign({}, (S.abr || {}).kosten); S.abr = Object.assign({ monate: [] }, S.abr); S.abr.kosten = Object.assign({}, prev); if (v === null) delete S.abr.kosten[id]; else S.abr.kosten[id] = v; redraw();
    try { await store.abrSetKosten(id, v); } catch (e) { S.abr.kosten = prev; redraw(); toast('Speichern hat nicht geklappt'); } }));
  m.querySelectorAll('[data-abfest]').forEach((b) => (b.onclick = async () => {
    const id = b.dataset.abfest, v = b.dataset.v === '1';
    b.parentElement.querySelectorAll('button').forEach((x) => { const on = (x.dataset.v === '1') === v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    const prev = Object.assign({}, (S.abr || {}).fest); S.abr = Object.assign({ monate: [] }, S.abr); S.abr.fest = Object.assign({}, prev, { [id]: v }); redraw();
    try { await store.abrSetFest(id, v); } catch (e) { S.abr.fest = prev; redraw(); toast('Speichern hat nicht geklappt'); } }));
  m.querySelectorAll('[data-abrmk]').forEach((b) => (b.onclick = async () => {
    const k = b.dataset.abrmk; const x = abrBasis().monate.find((y) => y.monat === k); if (!x) return;
    if (x.ohne && !confirm(`Für ${x.ohne} Tag${x.ohne > 1 ? 'e' : ''} in diesem Monat fehlt der Einkaufssatz. Trotzdem so festhalten?`)) return;
    const row = { monat: k, satz: x.satz, mwst: x.mwst, tage: x.n, netto: x.n * x.satz, kosten: x.kosten, billed_by: by };
    b.disabled = true;
    try { await store.abrMark(row); S.abr = await store.abrLoad(); renderMaster(); toast(`${ABR_MON[+k.slice(5) - 1]} als abgerechnet markiert`); } catch (e) { b.disabled = false; toast('Hat nicht geklappt'); } }));
  m.querySelectorAll('[data-abrun]').forEach((b) => (b.onclick = async () => {
    const k = b.dataset.abrun; if (!confirm(`${ABR_MON[+k.slice(5) - 1]} ${k.slice(0, 4)} wieder als „nicht abgerechnet“ führen?`)) return;
    try { await store.abrUnmark(k); S.abr = await store.abrLoad(); renderMaster(); } catch (e) { toast('Hat nicht geklappt'); } }));
}
function renderHours() {
  const m = $('#main'); const today = todayISO();
  if (!S.month) S.month = today.slice(0, 7);
  const months = monthsAvailable(); if (!months.includes(S.month) && months.length) months.push(S.month), months.sort();
  const sl = allSlots().filter((x) => x.date.startsWith(S.month) && S.asg[x.key] && S.asg[x.key].tech_id && S.asg[x.key].status === 'zugesagt' && !x.day.cancelled).sort((a, b) => a.date.localeCompare(b.date));
  const per = {}; sl.forEach((x) => (per[S.asg[x.key].tech_id] = per[S.asg[x.key].tech_id] || []).push(x));
  const sum = (l, f) => l.reduce((acc, x) => acc + (f(x) || 0), 0);
  const miss = sl.filter((x) => x.date <= today && !S.asg[x.key].actual_start);
  const missT = [...new Set(miss.map((x) => S.asg[x.key].tech_id))];
  const totP = sum(sl, planHours); const totI = sum(sl, (x) => actualHours(S.asg[x.key]));
  const cards = S.techs.filter((t) => per[t.id]).map((t) => {
    const l = per[t.id]; const p = sum(l, planHours); const done = l.filter((x) => S.asg[x.key].actual_start); const i = sum(done, (x) => actualHours(S.asg[x.key]));
    const mi = l.filter((x) => x.date <= today && !S.asg[x.key].actual_start).length;
    return `<details class="card hcard" ${S.openHours === t.id ? 'open' : ''} data-ht="${t.id}"><summary><b>${esc(t.name)}</b>
      <span class="hs"><span>${l.length} Einsätze</span><span>Plan ${fmtH(p)}</span><span class="${done.length ? 'ok' : 'muted'}">Ist ${fmtH(i)} <small>(${done.length}/${l.length} bestätigt)</small></span>${mi ? `<span class="warn">⏱ ${mi} offen</span>` : ''}</span></summary>
      <table class="list htab"><thead><tr><th>Datum</th><th>VA</th><th>Plan</th><th>Beginn</th><th>Ende</th><th>Pause</th><th>Ist</th></tr></thead><tbody>
      ${l.map((x) => { const a = S.asg[x.key]; const [ps, pe] = planFrom(x); const ih = actualHours(a); const diff = ih !== null ? ih - planHours(x) : null;
        return `<tr data-hk="${esc(x.key)}" class="${x.date > today ? 'future' : ''}"><td class="h-d">${fmtDate(x.date)}</td><td class="small h-va">${esc(x.va || '')}</td><td class="small h-pl" data-l="Plan">${esc(x.zeit || '')}</td>
        <td class="h-st" data-l="Beginn"><input type="time" data-h="st" value="${esc(a.actual_start || '')}" placeholder="${ps}"></td><td class="h-en" data-l="Ende"><input type="time" data-h="en" value="${esc(a.actual_end || '')}" placeholder="${pe}"></td>
        <td class="h-br" data-l="Pause"><select data-h="br">${['', 0, 15, 30, 45, 60, 90].map((v) => `<option value="${v}" ${String(a.break_min ?? '') === String(v) ? 'selected' : ''}>${v === '' ? '–' : v + ' min'}</option>`).join('')}</select></td>
        <td class="h-ist" data-l="Ist">${ih !== null ? `<b>${fmtH(ih)}</b>${diff && Math.abs(diff) >= 0.25 ? ` <small class="${diff > 0 ? 'warn' : 'muted'}">${diff > 0 ? '+' : ''}${String(Math.round(diff * 100) / 100).replace('.', ',')}</small>` : ''}${a.time_note ? ` <span title="${esc(a.time_note)}">💬</span>` : ''}` : x.date <= today ? '<span class="warn small">fehlt</span>' : '<span class="muted small">kommt noch</span>'}</td></tr>`; }).join('')}
      </tbody></table><div class="h-foot"><button class="btn small" data-hpdf="${t.id}">🖨 Stunden von ${esc(t.name.split(' ')[0])} als PDF</button></div></details>`;
  }).join('');
  m.innerHTML = `<div class="toolbar">
      <div class="monthnav"><select id="hMonth">${months.map((x) => `<option value="${x}" ${x === S.month ? 'selected' : ''}>${MON[+x.slice(5, 7) - 1]} ${x.slice(0, 4)}</option>`).join('')}</select></div>
      <div class="spacer"></div>
      ${missT.length ? `<button class="btn" id="hRemind">⏰ Fehlende Zeiten anfragen (${miss.length})</button>` : ''}
      <button class="btn" id="hPdf" ${sl.length ? '' : 'disabled'}>🖨 PDF</button>
      <button class="btn primary" id="hCsv" ${sl.length ? '' : 'disabled'}>⬇ CSV für Abrechnung</button></div>
    <div class="sumrow wide"><div class="sumbox"><b>${sl.length}</b><span>zugesagte Einsätze</span></div><div class="sumbox"><b>${String(Math.round(totP * 10) / 10).replace('.', ',')}</b><span>Plan-Stunden*</span></div>
      <div class="sumbox ok"><b>${String(Math.round(totI * 10) / 10).replace('.', ',')}</b><span>bestätigte Ist-Stunden</span></div><div class="sumbox ${miss.length ? 'warn' : ''}"><b>${miss.length}</b><span>Zeiten fehlen noch</span></div></div>
    ${cards || '<div class="card"><div class="empty-msg">In diesem Monat noch keine zugesagten Einsätze.</div></div>'}
    <p class="note">* Plan-Stunden = Einsatzzeit aus der Excel abzüglich gesetzlicher Pause (über 6 h: 30 min, über 9 h: 45 min). Ist-Zeiten tragen die Techniker selbst ein – du kannst sie hier auch direkt ändern.</p>
    ${heatHtml()}`;
  $('#hMonth').onchange = (e) => { S.month = e.target.value; renderMaster(); };
  m.querySelectorAll('details[data-ht]').forEach((d) => (d.ontoggle = () => { if (d.open) S.openHours = d.dataset.ht; else if (S.openHours === d.dataset.ht) S.openHours = null; }));
  m.querySelectorAll('tr[data-hk] [data-h]').forEach((inp) => (inp.onchange = () => {
    const tr = inp.closest('tr'); const key = tr.dataset.hk; const prev = S.asg[key]; const v = (k) => tr.querySelector(`[data-h="${k}"]`).value;
    const st = v('st'); const en = v('en'); const br = v('br');
    const a = Object.assign({}, prev, { actual_start: st || null, actual_end: en || null, break_min: br === '' ? null : +br, time_at: st && en ? (prev.time_at || nowISO()) : null });
    if ((st && !en) || (!st && en)) return; // erst speichern, wenn beides da ist
    optimistic(() => (S.asg[key] = a), () => store.saveAssignments([a]), `tr[data-hk="${CSS.escape(key)}"]`, () => (S.asg[key] = prev));
  }));
  if ($('#hRemind')) $('#hRemind').onclick = () => {
    missT.forEach((id) => { const n = miss.filter((x) => S.asg[x.key].tech_id === id); notify('techs', [id], 'Bitte Arbeitszeit bestätigen ⏱', `${n.length === 1 ? '1 Einsatz' : n.length + ' Einsätze'} ohne Zeit: ${n.slice(0, 3).map((x) => fmtDate(x.date)).join(', ')} – kurz in der App eintragen`, 'time'); });
    toast(`Push an ${missT.length} Techniker geschickt (wer 🔔 aktiviert hat)`);
  };
  $('#hPdf').onclick = () => printHours(S.month);
  m.querySelectorAll('[data-hpdf]').forEach((b) => (b.onclick = () => printHours(S.month, b.dataset.hpdf)));
  if ($('#heatJahr')) $('#heatJahr').onchange = (e) => { S.heatJahr = e.target.value; renderHours(); };
  $('#hCsv').onclick = () => {
    const num = (h) => (h === null || h === undefined ? '' : String(Math.round(h * 100) / 100).replace('.', ','));
    const q = (x) => '"' + String(x ?? '').replace(/"/g, '""') + '"';
    const head = ['Datum', 'Tag', 'Techniker', 'Veranstaltung', 'Raum', 'Plan Beginn', 'Plan Ende', 'Plan Std', 'Ist Beginn', 'Ist Ende', 'Pause min', 'Ist Std', 'Anmerkung'];
    const lines = sl.map((x) => { const a = S.asg[x.key]; const [ps, pe] = planFrom(x); const t = techById(a.tech_id) || {};
      return [x.date.split('-').reverse().join('.'), fmtDate(x.date).slice(0, 2), t.name, x.va || '', roomsOf(x.day.info), ps, pe, num(planHours(x)), a.actual_start || '', a.actual_end || '', a.break_min ?? '', num(actualHours(a)), a.time_note || ''].map(q).join(';'); });
    const blob = new Blob(['\ufeff' + head.map(q).join(';') + '\r\n' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = `KOM27-Stunden-${S.month}.csv`; document.body.appendChild(el); el.click(); el.remove();
  };
}

// Auswahl-Liste für Nachrichten: große Zeilen, deutlich markiert
function pickListHtml(items, sel, attr) {
  const n = items.filter((t) => sel.has(t.id)).length;
  const CHK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  return `<div class="pk-head"><span><b>${n}</b> von ${items.length} ausgewählt</span><button type="button" class="btn small" data-${attr}all="1">Alle</button><button type="button" class="btn small" data-${attr}all="0" ${n ? '' : 'disabled'}>Keine</button></div>
  <div class="msg-pick pk-list">${items.map((t) => { const on = sel.has(t.id); const info = [t.heute ? 'heute im Einsatz' : t.morgen ? 'morgen im Einsatz' : '', t.push ? '' : '🔕 nur in der App'].filter(Boolean).join(' · ');
    return `<label class="pick ${on ? 'on' : ''} ${t.push ? '' : 'nopush'}"><input type="checkbox" data-${attr}="${t.id}" ${on ? 'checked' : ''}><span class="pk-box">${CHK}</span><span class="pk-name">${esc(t.name)}${info ? `<small>${esc(info)}</small>` : ''}</span></label>`; }).join('')}</div>`;
}
/* ---------------- Nachrichten zum Nachlesen ---------------- */
const msgFrom = (m) => m.sender_role === 'tech' ? (m.sender_name || 'Techniker') : m.sender_role === 'kom' ? 'KOM27 · ' + (m.sender_name || 'Medientechnik') : m.sender_role === 'manager' ? 'Projektleitung · ' + (m.sender_name || '') : (m.sender_name || CFG.senderName || 'Planung');
const msgSorted = () => (S.msgs || []).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
const msgSeenKey = () => 'kom27-msg-seen-' + ((S.user && S.user.email) || '');
const msgUnread = () => { const seen = +(ls.get(msgSeenKey()) || 0); const me = (S.user && S.user.email || '').toLowerCase(); return msgSorted().filter((m) => +m.id > seen && (m.sender_email || '').toLowerCase() !== me); };
const msgMarkRead = () => { const top = Math.max(0, ...(S.msgs || []).map((m) => +m.id || 0)); if (top > +(ls.get(msgSeenKey()) || 0)) ls.set(msgSeenKey(), top); };
function msgItemsHtml(list, opts) {
  opts = opts || {}; const seen = +(ls.get(msgSeenKey()) || 0);
  const nameOf = (id) => { const t = (S.techs || []).find((x) => x.id === id) || ((S.komMsg || {}).techs || []).find((x) => x.id === id); return t ? t.name.split(' ')[0] : null; };
  if (!list.length) return `<p class="muted">${esc(opts.empty || 'Noch keine Nachrichten.')}</p>`;
  return `<div class="mi-list">${list.map((m) => { const to = (m.tech_ids || []).map(nameOf).filter(Boolean);
    return `<article class="mi ${opts.unread && +m.id > seen && (m.sender_email || '').toLowerCase() !== ((S.user && S.user.email) || '').toLowerCase() ? 'new' : ''} mi-${esc(m.sender_role)}"><div class="mi-h"><b>${esc(msgFrom(m))}</b><small>${esc(ago(m.created_at))}</small></div>${m.title ? `<div class="mi-t">${esc(m.title)}</div>` : ''}<p>${esc(m.body)}</p>${m.to_all ? '<small class="mi-to mi-all">An alle</small>' : opts.to ? `<small class="mi-to">An ${to.length ? esc(to.join(', ')) : (m.tech_ids || []).length + ' Techniker'}</small>` : ''}${opts.del ? `<button type="button" class="linkbtn mi-del" data-msgdel="${esc(String(m.id))}">Löschen</button>` : ''}</article>`; }).join('')}</div>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('[data-msgdel]'); if (!b || !S.admin) return;
  if (!confirm('Diese Nachricht aus der App löschen? (Bereits zugestellte Mitteilungen auf den Handys bleiben.)')) return;
  try { await store.deleteMessage(+b.dataset.msgdel); await reload(); paint(); toast('Gelöscht'); } catch (x) { toast(x.message || 'Löschen hat nicht geklappt'); }
});

/* Techniker: Nachricht an alle oder an ausgewählte Techniker */
function allMsgBoxHtml() {
  const D = S.allDraft || {}; const to = S.allTo || 'alle';
  const K = S.komMsg || (S.komMsg = { to: 'heute', pick: new Set() });
  const meId = (myTech() || {}).id;
  if (to !== 'alle' && !K.techs && !K.loading && !K.err) { K.loading = true; setTimeout(komMsgLoad, 0); }
  const others = (K.techs || []).filter((t) => t.id !== meId);
  const pick = S.tPick || (S.tPick = new Set());
  const list = to === 'heute' ? others.filter((t) => t.heute) : others.filter((t) => pick.has(t.id));
  const opt = (k, l) => `<button type="button" class="chip ${to === k ? 'on' : ''}" data-amto="${k}">${l}</button>`;
  const recip = to === 'alle' ? `<p class="note">Geht an alle Techniker, die Medientechnik im KOM27 und ${esc(CFG.senderName)}.</p>`
    : K.loading ? '<p class="muted">Lade Techniker …</p>' : K.err ? `<p class="hint warn">${esc(K.err)}</p>`
    : to === 'heute' ? `<p class="note km-who">${list.length ? list.map((t) => esc(t.name)).join(', ') : 'Heute ist sonst niemand im Einsatz.'}</p>`
    : pickListHtml(others, pick, 'tpick');
  return `<details class="dpanel msgbox mi-all-box" id="allMsg" ${S.allOpen || (D.body || D.title) ? 'open' : ''}><summary>✉️ Nachricht schreiben</summary>
    <div class="chips">${opt('alle', '📣 An alle')}${opt('heute', 'Heute im Einsatz')}${opt('wahl', 'Auswählen …')}</div>
    ${recip}
    <input type="text" id="amTitle" maxlength="60" placeholder="Betreff (optional)" value="${esc(D.title || '')}">
    <textarea id="amBody" rows="3" maxlength="300" placeholder="z. B. „Hat jemand das HDMI-Kabel aus Saal 2 gesehen?“">${esc(D.body || '')}</textarea>
    <div class="msg-foot"><span class="note">${to === 'alle' ? 'Bitte nur, wenn es wirklich alle betrifft.' : `${list.length} ${list.length === 1 ? 'Empfänger' : 'Empfänger'} · ${esc(CFG.senderName)} bekommt eine Kopie`}</span><button class="btn primary" id="amSend" ${to !== 'alle' && !list.length ? 'disabled' : ''}>${to === 'alle' ? '📣 An alle senden' : '✉️ Senden'}</button></div></details>`;
}
function wireAllMsg(m) {
  const keep = () => { const t = $('#amTitle'), b = $('#amBody'); if (t && b) S.allDraft = { title: t.value, body: b.value }; };
  ['#amTitle', '#amBody'].forEach((sel) => { const el = m.querySelector(sel); if (el) el.oninput = keep; });
  const dt = m.querySelector('#allMsg'); if (dt) dt.ontoggle = () => (S.allOpen = dt.open);
  m.querySelectorAll('[data-amto]').forEach((b) => (b.onclick = () => { keep(); S.allOpen = true; S.allTo = b.dataset.amto; paint(); }));
  m.querySelectorAll('[data-tpick]').forEach((c) => (c.onchange = () => { keep(); S.allOpen = true; c.checked ? S.tPick.add(c.dataset.tpick) : S.tPick.delete(c.dataset.tpick); paint(); }));
  m.querySelectorAll('[data-tpickall]').forEach((b) => (b.onclick = () => { keep(); S.allOpen = true; const meId = (myTech() || {}).id; S.tPick = new Set(b.dataset.tpickall === '1' ? ((S.komMsg || {}).techs || []).filter((t) => t.id !== meId).map((t) => t.id) : []); paint(); }));
  const btn = m.querySelector('#amSend'); if (!btn) return;
  btn.onclick = async () => {
    keep(); const title = ((S.allDraft || {}).title || '').trim(), body = ((S.allDraft || {}).body || '').trim();
    if (!body) { $('#amBody').focus(); return toast('Bitte eine Nachricht eingeben'); }
    const to = S.allTo || 'alle'; const meId = (myTech() || {}).id;
    const others = ((S.komMsg || {}).techs || []).filter((t) => t.id !== meId);
    const list = to === 'heute' ? others.filter((t) => t.heute) : others.filter((t) => (S.tPick || new Set()).has(t.id));
    if (to !== 'alle' && !list.length) return toast('Bitte Empfänger auswählen');
    if (!confirm(to === 'alle' ? `An alle senden (alle Techniker, KOM27 und ${CFG.senderName})?\n\n${title ? title + '\n' : ''}${body}` : `An ${list.map((t) => t.name.split(' ')[0]).join(', ')} senden (Kopie an ${CFG.senderName})?\n\n${title ? title + '\n' : ''}${body}`)) return;
    btn.disabled = true; btn.textContent = 'Sende …';
    let ok = false, err = '';
    if (DEMO) { const t = myTech(); await DemoStore.addMessage({ sender_name: t ? t.name : 'Techniker', sender_role: 'tech', title, body, tech_ids: to === 'alle' ? (DemoStore.d().techs || []).map((x) => x.id) : list.map((x) => x.id), to_all: to === 'alle' }); ok = true; }
    else {
      try { const r = await store.sb.functions.invoke('notify', { body: to === 'alle' ? { target: 'all', title, body, tag: 'all-' + Date.now() } : { target: 'peer', tech_ids: list.map((x) => x.id), title, body, tag: 'peer-' + Date.now() } });
        if (r.error) { try { err = (await r.error.context.json()).error || ''; } catch (x) {} } else ok = !!(r.data && r.data.saved); } catch (x) {}
    }
    if (ok) { S.allDraft = null; S.allOpen = false; try { await reload(); } catch (x) {} }
    paint();
    toast(ok ? (DEMO ? 'Demo: gesendet' : 'Gesendet ✓') : err || 'Senden hat nicht geklappt – bitte nochmal versuchen');
  };
}
/* ---------------- Eigene Push-Nachricht an Techniker ---------------- */
function msgGroups() {
  const today = todayISO(); const tom = addDays(today, 1);
  const act = S.techs.filter((t) => t.active !== false && t.email);
  const on = (d) => act.filter((t) => allSlots().some((s) => s.date === d && !s.day.cancelled && S.asg[s.key] && S.asg[s.key].tech_id === t.id && ['zugesagt', 'angefragt'].includes(S.asg[s.key].status)));
  return { alle: act, heute: on(today), morgen: on(tom), wahl: act.filter((t) => (S.msgPick || new Set()).has(t.id)) };
}
function msgBoxHtml() {
  const g = msgGroups(); const to = S.msgTo || 'alle'; const list = g[to];
  const push = (t) => S.pushEmails && S.pushEmails.has((t.email || '').toLowerCase());
  const nPush = list.filter(push).length;
  const opt = (k, l) => `<button class="chip ${to === k ? 'on' : ''}" data-msgto="${k}">${l}${k !== 'wahl' ? ` <b>${g[k].length}</b>` : ''}</button>`;
  return `<div class="card msgbox" id="msgBox"><h3>📲 Nachricht an Techniker</h3>
    <div class="chips">${opt('alle', 'Alle')}${opt('heute', 'Heute im Einsatz')}${opt('morgen', 'Morgen im Einsatz')}${opt('wahl', 'Auswählen …')}</div>
    ${to === 'wahl' ? pickListHtml((() => { const h = new Set(g.heute.map((t) => t.id)), mo = new Set(g.morgen.map((t) => t.id)); return g.alle.map((t) => ({ id: t.id, name: t.name, push: push(t), heute: h.has(t.id), morgen: mo.has(t.id) })); })(), S.msgPick || (S.msgPick = new Set()), 'mpick') : ''}
    <input type="text" id="msgTitle" maxlength="60" placeholder="Betreff (optional) – sonst „Nachricht von ${esc(CFG.senderName)}“" value="${esc((S.msgDraft || {}).title || '')}">
    <textarea id="msgBody" rows="3" maxlength="300" placeholder="Deine Nachricht, z. B. „Morgen bitte schon um 7:30 da sein – Umbau Saal 2“">${esc((S.msgDraft || {}).body || '')}</textarea>
    <div class="msg-foot"><span class="note">${list.length ? `🔔 aufs Handy bei <b>${nPush} von ${list.length}</b>${nPush < list.length ? ` – die anderen sehen es in der App unter Nachrichten` : ''}` : 'Keine Empfänger ausgewählt'}</span>
      <button class="btn primary" id="msgSend" ${list.length ? '' : 'disabled'}>📲 Senden</button></div>
    <details class="mi-hist" ${S.msgHistOpen ? 'open' : ''}><summary>Alle Nachrichten <small>${(S.msgs || []).length}</small> – von dir, Projektleitung, KOM27 und Technikern</summary>${msgItemsHtml(msgSorted().slice(0, 30), { to: true, del: true, empty: 'Noch keine Nachrichten gesendet.' })}</details>
  </div>`;
}
function wireMsgBox(m) {
  const keep = () => { S.msgDraft = { title: $('#msgTitle').value, body: $('#msgBody').value }; };
  m.querySelectorAll('[data-msgto]').forEach((b) => (b.onclick = () => { keep(); S.msgTo = b.dataset.msgto; paint('#msgBox'); }));
  m.querySelectorAll('[data-mpick]').forEach((c) => (c.onchange = () => { keep(); const p = S.msgPick || (S.msgPick = new Set()); c.checked ? p.add(c.dataset.mpick) : p.delete(c.dataset.mpick); paint('#msgBox'); }));
  m.querySelectorAll('[data-mpickall]').forEach((b) => (b.onclick = () => { keep(); S.msgPick = new Set(b.dataset.mpickall === '1' ? msgGroups().alle.map((t) => t.id) : []); paint('#msgBox'); }));
  const hd = m.querySelector('.mi-hist'); if (hd) hd.ontoggle = () => (S.msgHistOpen = hd.open);
  const sendBtn = m.querySelector('#msgSend'); if (!sendBtn) return;
  sendBtn.onclick = async () => {
    const title = $('#msgTitle').value.trim() || `Nachricht von ${CFG.senderName}`; const body = $('#msgBody').value.trim();
    if (!body) { $('#msgBody').focus(); return toast('Bitte eine Nachricht eingeben'); }
    const list = msgGroups()[S.msgTo || 'alle'];
    if (!confirm(`An ${list.length} Techniker senden?\n\n${title}\n${body}`)) return;
    sendBtn.disabled = true; sendBtn.textContent = 'Sende …';
    const rawTitle = $('#msgTitle').value.trim();
    const r = await notify('techs', list.map((t) => t.id), title, body, 'msg-' + Date.now(), { store: true, sender_name: CFG.senderName, raw_title: rawTitle });
    if (DEMO) await store.addMessage({ sender_name: CFG.senderName, sender_role: 'master', title: rawTitle, body, tech_ids: list.map((t) => t.id) });
    if (DEMO || (r && r.saved)) { try { await reload(); } catch (e) {} }
    S.msgDraft = null; paint('#msgBox');
    toast(DEMO ? 'Demo: würde jetzt gesendet' : r && typeof r.sent === 'number' ? `Gesendet ✓ – auf ${r.sent} ${r.sent === 1 ? 'Gerät' : 'Geräten'} angekommen` : 'Senden hat nicht geklappt – bitte nochmal versuchen');
  };
}

function renderReq() {
  const m = $('#main'); const today = todayISO();
  const rows = S.techs.map((t) => {
    const sl = slotsOfTech(t.id, today);
    return { t, neu: sl.filter((s) => S.asg[s.key].status === 'geplant'), wait: sl.filter((s) => S.asg[s.key].status === 'angefragt'), no: sl.filter((s) => S.asg[s.key].status === 'abgesagt') };
  }).filter((r) => r.neu.length || r.wait.length || r.no.length);
  const hasPush = (t) => t.email && S.pushEmails && S.pushEmails.has(t.email.toLowerCase());
  const wishes = allSlots().filter((s) => s.date >= today && S.asg[s.key] && S.asg[s.key].status === 'zugesagt' && S.asg[s.key].tech_reply === 'absage_wunsch').sort((a, b) => a.date.localeCompare(b.date));
  const wishHtml = wishes.length ? `<div class="card cw-card"><h3>🙋 Absage-Wünsche <span class="sec-n">${wishes.length}</span></h3><p class="note">Diese Techniker möchten einen zugesagten Einsatz abgeben. Der Einsatz bleibt zugesagt, bis du entscheidest.</p>
    ${wishes.map((s) => { const a = S.asg[s.key]; const t = techById(a.tech_id); return `<div class="cw-row"><div><b>${esc(t ? t.name : '?')}</b> · ${esc(slotLine(s))}${a.tech_reply_note ? `<small>„${esc(a.tech_reply_note)}“</small>` : ''}<small class="muted">beantragt ${esc(ago(a.tech_reply_at))}</small></div>
      <div class="cw-act"><button class="btn danger-solid" data-cwok="${esc(s.key)}">Absage freigeben</button><button class="btn" data-cwno="${esc(s.key)}">Ablehnen – bleibt eingeteilt</button></div></div>`; }).join('')}</div>` : '';
  m.innerHTML = `<div id="pushBox"></div>${wishHtml}${msgBoxHtml()}${feedHtml()}<div class="bar"><span class="note">🔔 Erinnerung: Jeden Abend um 18 Uhr bekommt jeder Techniker eine Mitteilung, wenn er am nächsten Tag einen zugesagten Einsatz hat.</span>${DEMO ? '' : '<button class="btn small" id="remindNow">Jetzt für morgen senden</button>'}</div>
  ${(() => { const t = DEMO ? [] : komNoPamTage(14); return t.length ? `<div class="bar nopam-bar"><span class="note">🏢 In den nächsten 14 Tagen laufen <b>${t.reduce((a, x) => a + x.list.length, 0)} Veranstaltungen an ${t.length} Tagen</b> ohne PAM-Techniker. KOM27 bekommt am Vorabend automatisch eine Mitteilung.</span><span class="spacer"></span><button class="btn small" id="komMail" ${(S.viewers || []).some((v) => v.email) ? '' : 'disabled'}>✉️ KOM27 informieren</button><button class="btn small" id="komCopy">📋 Text kopieren</button></div>` : ''; })()}
  <div class="bar mailapp"><label for="mailApp">✉️ E-Mails öffnen in</label>
    <select id="mailApp">${mailApps().map(([k, l]) => `<option value="${k}" ${mailApp() === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <span class="note">Gilt nur auf diesem Gerät.${amHandy() ? ' Die <b>Outlook-App</b> füllt die Mail direkt aus, wenn sie auf dem Gerät installiert ist.' : ' Damit <b>Standard-Mailprogramm</b> Outlook öffnet, muss Outlook in Windows unter Einstellungen → Apps → Standard-Apps als E-Mail-Programm eingestellt sein. Am Rechner kann die Outlook-App eine fertige Mail nicht übernehmen – dafür gibt es „Outlook im Browser“.'}</span></div><div class="bar"><div class="note">„📲 Push senden“ schickt eine Mitteilung direkt aufs Handy des Technikers (wenn er sie aktiviert hat, erkennbar am 🔔). „✉️ E-Mail“ öffnet zusätzlich eine fertige Mail. Danach stehen die Einsätze auf „angefragt“. Beim Erinnern gibt es dieselben drei Wege – Push, E-Mail oder kopieren. „📋 Text kopieren“ legt denselben Text formatiert in die Zwischenablage – Überschrift in <b>Aptos Heading</b>, Fließtext in <b>Aptos 12</b>. Nimm das, wenn Outlook die Mail in einer anderen Schrift anlegt: Mail öffnen, in den Text klicken, einfügen.</div></div>
  <div class="card">${rows.map(({ t, neu, wait, no }) => `<div class="req">
    <h3>${esc(t.name)} ${hasPush(t) ? '<span title="Push-Mitteilungen aktiv">🔔</span>' : ''} <span class="note">${esc(t.email || 'keine E-Mail hinterlegt')}</span></h3>
    ${hasMgr(t) ? `<div class="hint boss">🏢 ${esc(mgrLabel(t))} – Zusage gibt der Projektleiter (${esc(mgrMail(t))}). Push & E-Mail gehen auch an ihn.</div>` : ''}
    ${neu.length ? `<div><b>Neu (${neu.length})</b><ul>${neu.map((s) => `<li>${esc(slotLine(s))}</li>`).join('')}</ul></div>` : ''}
    ${wait.length ? `<div class="muted"><b>Wartet auf Antwort (${wait.length})</b><ul>${wait.map((s) => `<li>${esc(slotLine(s))}</li>`).join('')}</ul></div>` : ''}
    ${no.length ? `<div style="color:var(--st-abgesagt)"><b>Abgesagt – Ersatz einteilen (${no.length})</b><ul>${no.map((s) => `<li>${esc(slotLine(s))}${S.asg[s.key].note ? ' – „' + esc(S.asg[s.key].note) + '“' : ''}</li>`).join('')}</ul></div>` : ''}
    <div class="bar" style="margin:0">
      ${neu.length && hasPush(t) ? `<button class="btn primary" data-push="${t.id}">📲 Push senden (${neu.length})</button>` : ''}
      ${neu.length ? `<button class="btn ${hasPush(t) ? '' : 'primary'}" data-send="${t.id}" ${t.email ? '' : 'disabled'}>✉️ ${hasPush(t) ? 'E-Mail' : 'Anfrage per E-Mail'} (${neu.length})</button>` : ''}
      ${neu.length ? `<button class="btn" data-copy="${t.id}" title="Legt den fertigen Text formatiert in die Zwischenablage – Überschrift in Aptos Heading, Text in Aptos 12">📋 Text kopieren</button>` : ''}
      ${wait.length && hasPush(t) ? `<button class="btn" data-remind="${t.id}">📲 Push erinnern (${wait.length})</button>` : ''}
      ${wait.length ? `<button class="btn" data-remindmail="${t.id}" ${t.email ? '' : 'disabled'}>✉️ ${hasPush(t) ? 'E-Mail erinnern' : 'Erinnern per E-Mail'} (${wait.length})</button>` : ''}
      ${wait.length ? `<button class="btn" data-copyr="${t.id}" title="Erinnerungstext formatiert kopieren – Überschrift in Aptos Heading, Text in Aptos 12">📋 Text kopieren</button>` : ''}
      ${no.length ? `<button class="btn" data-replace="${t.id}">Ersatz automatisch suchen</button>` : ''}
    </div></div>`).join('') || '<div class="req muted">Nichts offen. Neue Einsätze erscheinen hier, sobald sie in der Planung eingeteilt sind.</div>'}</div>`;
  const markAsked = async (r, viaMail) => {
    if (viaMail) mailOpen(mailFor(r.t, r.neu, false));
    const ch = r.neu.map((s) => Object.assign({}, S.asg[s.key], { status: 'angefragt', requested_at: nowISO(), updated_at: nowISO() }));
    try {
      await store.saveAssignments(ch); ch.forEach((a) => (S.asg[a.slot_key] = a));
      const n = r.neu.length;
      notify('techs', [r.t.id], 'Neue Einsatzanfrage KOM27', `${n === 1 ? '1 neuer Termin' : n + ' neue Termine'}: ${r.neu.slice(0, 3).map((s) => fmtDate(s.date)).join(', ')}${n > 3 ? ' …' : ''} – bitte zu- oder absagen.`, 'req');
      if (!viaMail) toast(`Push an ${firstName(r.t)} gesendet`);
      calm(); paint();
    } catch (e) { toast(e.message); }
  };
  m.querySelectorAll('[data-send]').forEach((b) => (b.onclick = () => markAsked(rows.find((x) => x.t.id === b.dataset.send), true)));
  m.querySelectorAll('[data-push]').forEach((b) => (b.onclick = () => markAsked(rows.find((x) => x.t.id === b.dataset.push), false)));
  m.querySelectorAll('[data-remind]').forEach((b) => (b.onclick = () => {
    const r = rows.find((x) => x.t.id === b.dataset.remind);
    notify('techs', [r.t.id], 'Erinnerung: KOM27 Einsatzanfrage', `Bitte gib noch Bescheid zu ${r.wait.length === 1 ? '1 Termin' : r.wait.length + ' Terminen'}: ${r.wait.slice(0, 3).map((s) => fmtDate(s.date)).join(', ')}`, 'req');
    toast(`Erinnerung per Push an ${firstName(r.t)} gesendet`);
  }));
  m.querySelectorAll('[data-remindmail]').forEach((b) => (b.onclick = () => {
    const r = rows.find((x) => x.t.id === b.dataset.remindmail);
    mailOpen(mailFor(r.t, r.wait, true));
  }));
  if ($('#komMail')) $('#komMail').onclick = () => { const t = komNoPamTage(14); if (!t.length) return toast('Nichts ohne PAM in den nächsten 14 Tagen 👍'); mailOpen(komNoPamMail(t)); };
  if ($('#komCopy')) $('#komCopy').onclick = () => { const t = komNoPamTage(14); if (!t.length) return toast('Nichts ohne PAM in den nächsten 14 Tagen 👍'); mailKopieren(komNoPamMail(t)); };
  m.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => { const r = rows.find((x) => x.t.id === b.dataset.copy); mailKopieren(mailFor(r.t, r.neu, false)); }));
  m.querySelectorAll('[data-copyr]').forEach((b) => (b.onclick = () => { const r = rows.find((x) => x.t.id === b.dataset.copyr); mailKopieren(mailFor(r.t, r.wait, true)); }));
  if ($('#mailApp')) $('#mailApp').onchange = (e) => { ls.set('kom27-mailapp', e.target.value); toast('E-Mails öffnen jetzt in: ' + (mailApps().find(([k]) => k === e.target.value) || [, ''])[1]); };
  fillPushBox(true);
  wireMsgBox(m);
  const cwDecide = (key, ok) => decideCancel(key, ok);
  m.querySelectorAll('[data-cwok]').forEach((b) => (b.onclick = () => cwDecide(b.dataset.cwok, true)));
  m.querySelectorAll('[data-cwno]').forEach((b) => (b.onclick = () => cwDecide(b.dataset.cwno, false)));
  if ($('#remindNow')) $('#remindNow').onclick = async () => {
    try { const { data, error } = await store.sb.functions.invoke('notify', { body: { action: 'remind' } }); if (error) throw error; toast(data && data.sent ? `Erinnerung an ${data.techs} Techniker gesendet (${data.sent} Geräte)` : 'Morgen hat niemand mit aktivierten Mitteilungen einen zugesagten Einsatz.'); }
    catch (e) { toast('Erinnerung fehlgeschlagen: ' + (e.message || e)); }
  };
  m.querySelectorAll('[data-replace]').forEach((b) => (b.onclick = async () => {
    const ch = autoAssign(); if (!ch.length) return toast('Kein freier Ersatz gefunden.');
    try { await store.saveAssignments(ch); ch.forEach((a) => (S.asg[a.slot_key] = a)); toast(`${ch.length} Einsätze neu eingeteilt`); renderMaster(); } catch (e) { toast(e.message); }
  }));
}

/* ---------------- Abzeichen: ergeben sich von allein aus den Einsätzen ---------------- */
// Alle Abzeichen mit der Regel dahinter – wird beim Antippen gezeigt
const ABZ_DEF = [
  { id: 'anzahl', ic: '🎖', txt: 'Einsätze', regel: 'Gezählt werden zugesagte Einsätze, die schon gelaufen sind. Ab 5 gibt es ⭐, dann 🎖 bei 10, 🥇 bei 25, 🏆 bei 50 und 💯 bei 100.' },
  { id: 'treu', ic: '🤝', txt: 'Nie abgesagt', regel: 'Mindestens 5 gelaufene Einsätze und keine einzige Absage.' },
  { id: 'blitz', ic: '⚡', txt: 'Blitz-Antwort', regel: 'Mindestens 3 beantwortete Anfragen, davon die Hälfte in unter einer Stunde.' },
  { id: 'we', ic: '📅', txt: 'Wochenend-Held', regel: 'Mindestens 3 Einsätze an einem Samstag oder Sonntag.' },
  { id: 'frueh', ic: '🌅', txt: 'Frühschicht', regel: 'Mindestens 5 Einsätze, die vor 7 Uhr anfangen.' },
  { id: 'nacht', ic: '🌙', txt: 'Nachteule', regel: 'Mindestens 5 Einsätze, die nach 22 Uhr enden.' },
  { id: 'zeit', ic: '⏱', txt: 'Zeiten immer da', regel: 'Zu jedem gelaufenen Einsatz ist die Arbeitszeit eingetragen (ab 5 Einsätzen).' },
  { id: 'stunden', ic: '⌛', txt: 'Stundenkonto', regel: 'Summe aller Einsatzstunden: ⌛ ab 100, ⏳ ab 250, ⚙️ ab 500 und 🛠️ ab 1000 Stunden.' },
  { id: 'marathon', ic: '🏃', txt: 'Marathon', regel: 'Mindestens 3 Einsätze, die länger als 12 Stunden gedauert haben.' },
  { id: 'retter', ic: '🚑', txt: 'Einspringer', regel: 'Mindestens 3 Zusagen zu Anfragen, die weniger als 48 Stunden vorher kamen.' },
  { id: 'serie', ic: '🔁', txt: 'Dreitagewerk', regel: 'An mindestens 3 Tagen am Stück im Haus gewesen.' },
  { id: 'saele', ic: '🎛', txt: 'Allrounder', regel: 'Schon in Saal 1, 2, 3 und 4 gearbeitet.' },
  { id: 'haken', ic: '🧹', txt: 'Aufräumer', regel: 'Mindestens 25 Punkte einer Aufbauliste abgehakt.' },
  { id: 'silvester', ic: '🎆', txt: 'Jahreswechsel', regel: 'Einsatz am 31. Dezember oder 1. Januar.' },
  { id: 'team', ic: '👥', txt: 'Teamplayer', regel: 'An mindestens 10 Tagen Seite an Seite mit Kolleginnen oder Kollegen gearbeitet.' },
];
const ABZ_STUFEN = [[5, '⭐'], [10, '🎖'], [25, '🥇'], [50, '🏆'], [100, '💯']];
const abzDauer = (x) => { const sp = parseSpan(x.zeit); return sp ? Math.max(0, sp[1] - sp[0]) : 0; };
function abzBasis(t) {
  const today = todayISO();
  const alle = allSlots().filter((x) => !x.day.cancelled);
  const meins = (x) => { const a = S.asg[x.key]; return a && a.tech_id === t.id ? a.status : null; };
  const zu = alle.filter((x) => meins(x) === 'zugesagt');
  const gelaufenApp = zu.filter((x) => x.date <= today);
  // Vor dem Start der App gab es nur die Excel – vergangene Tage mit dem eigenen Namen zählen mit
  const ausExcel = alle.filter((x) => x.date <= today && !meins(x) && x.excelName && matchTech(x.excelName) === t);
  const gelaufen = gelaufenApp.concat(ausExcel).sort((a, b) => a.date.localeCompare(b.date));
  return { today, alle, meins, zu, gelaufenApp, ausExcel, gelaufen,
           abgesagt: alle.filter((x) => meins(x) === 'abgesagt'),
           stunden: gelaufen.reduce((a, x) => a + abzDauer(x), 0) };
}
function abzZahlen(t) {
  const B = abzBasis(t);
  return { zugesagt: B.zu.length + B.ausExcel.length, gelaufen: B.gelaufen.length,
           kommend: B.zu.length - B.gelaufenApp.length, stunden: Math.round(B.stunden), excel: B.ausExcel.length };
}
function abzSheet(techId, markId) {
  const t = (S.techs || []).find((x) => x.id === techId); if (!t) return;
  const hat = {}; abzeichenFor(t).forEach((a) => (hat[a.id] = a));
  const z = abzZahlen(t);
  const naechste = ABZ_STUFEN.find(([n]) => n > z.gelaufen);
  const vorige = [...ABZ_STUFEN].reverse().find(([n]) => n <= z.gelaufen);
  const von = vorige ? vorige[0] : 0;
  const anteil = naechste ? Math.max(3, Math.round(((z.gelaufen - von) / (naechste[0] - von)) * 100)) : 100;
  const html = `<div class="sheet-bg" id="sheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Abzeichen">
    <div class="sh-top"><button class="sh-x" data-close aria-label="Schließen">✕</button></div>
    <h2 style="margin:0 0 4px">🏅 Abzeichen${S.admin && t.name ? ' – ' + esc(t.name) : ''}</h2>
    <p class="muted" style="margin:0 0 14px">Die ergeben sich von allein aus den Einsätzen. Es gibt nichts einzutragen.</p>
    <div class="abz-stat">
      <div class="gross"><b>${z.zugesagt}</b><small>insgesamt zugesagt</small>${z.excel ? `<span class="abz-quelle">davon ${z.excel} aus der Excel, von vor dem Start der App</span>` : ''}</div>
      <div><b>${z.gelaufen}</b><small>davon gelaufen</small></div>
      <div><b>${z.kommend}</b><small>noch geplant</small></div>
      <div><b>${z.stunden}</b><small>Stunden dabei</small></div>
    </div>
    <div class="abz-fort"><i style="width:${anteil}%"></i></div>
    <p class="abz-noch">${naechste
      ? `Noch <b>${naechste[0] - z.gelaufen}</b> ${naechste[0] - z.gelaufen === 1 ? 'Einsatz' : 'Einsätze'} bis ${naechste[1]} <b>${naechste[0]}</b>`
      : 'Alle Stufen erreicht 💯'}</p>
    <ul class="abz-erkl">${ABZ_DEF.map((d) => {
      const h = hat[d.id];
      return `<li class="${h ? 'hat' : ''} ${d.id === markId ? 'markiert' : ''}">
        <span class="abz-ic">${h ? h.ic : d.ic}</span>
        <div><b>${esc(h ? h.txt : d.txt)}</b><small>${esc(d.regel)}</small>${h && h.tip ? `<em>${esc(h.tip)}</em>` : ''}</div>
        <span class="abz-ok">${h ? '✓' : ''}</span></li>`;
    }).join('')}</ul></div></div>`;
  const old = $('#sheet'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', html); document.body.classList.add('noscroll');
  const box = $('#sheet'); const close = () => { box.remove(); document.body.classList.remove('noscroll'); };
  box.onclick = (e) => { if (e.target === box) close(); };
  box.querySelector('[data-close]').onclick = close;
  const m = box.querySelector('.markiert'); if (m) m.scrollIntoView({ block: 'nearest' });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-abz]');
  if (b) { e.preventDefault(); abzSheet(b.dataset.abz, b.dataset.abzk || ''); }
});

function abzeichenFor(t) {
  const today = todayISO();
  const alle = allSlots().filter((x) => S.asg[x.key] && S.asg[x.key].tech_id === t.id && !x.day.cancelled);
  const fertig = alle.filter((x) => x.date <= today && S.asg[x.key].status === 'zugesagt');
  const abgesagt = alle.filter((x) => S.asg[x.key].status === 'abgesagt');
  const n = abzZahlen(t).gelaufen; const out = [];   // gelaufene Einsätze inklusive der Zeit vor der App
  [[100, '💯'], [50, '🏆'], [25, '🥇'], [10, '🎖'], [5, '⭐']].some(([s, ic]) => (n >= s ? out.push({ id: 'anzahl', ic, txt: s + ' Einsätze', tip: n + ' gelaufene Einsätze im KOM27' }) : false));
  if (fertig.length >= 5 && !abgesagt.length) out.push({ id: 'treu', ic: '🤝', txt: 'Nie abgesagt', tip: fertig.length + ' Einsätze, keine einzige Absage' });
  const antwort = alle.map((x) => S.asg[x.key]).filter((a) => a.requested_at && (a.tech_reply_at || a.updated_at))
    .map((a) => (new Date(a.tech_reply_at || a.updated_at) - new Date(a.requested_at)) / 3600000).filter((h) => h >= 0 && h < 720).sort((x, y) => x - y);
  if (antwort.length >= 3 && antwort[Math.floor(antwort.length / 2)] <= 1) out.push({ id: 'blitz', ic: '⚡', txt: 'Blitz-Antwort', tip: 'meldet sich meist in unter einer Stunde zurück' });
  const we = fertig.filter((x) => [0, 6].includes(new Date(x.date + 'T12:00:00').getDay()));
  if (we.length >= 3) out.push({ id: 'we', ic: '📅', txt: 'Wochenend-Held', tip: we.length + ' Einsätze an einem Samstag oder Sonntag' });
  const frueh = fertig.filter((x) => { const sp = parseSpan(x.zeit); return sp && sp[0] < 7; });
  if (frueh.length >= 5) out.push({ id: 'frueh', ic: '🌅', txt: 'Frühschicht', tip: frueh.length + ' Einsätze vor 7 Uhr begonnen' });
  const spaet = fertig.filter((x) => { const sp = parseSpan(x.zeit); return sp && sp[1] > 22; });
  if (spaet.length >= 5) out.push({ id: 'nacht', ic: '🌙', txt: 'Nachteule', tip: spaet.length + ' Einsätze nach 22 Uhr beendet' });
  if (fertig.length >= 5 && fertig.every((x) => S.asg[x.key].actual_start)) out.push({ id: 'zeit', ic: '⏱', txt: 'Zeiten immer da', tip: 'hat zu jedem Einsatz die Arbeitszeit eingetragen' });

  const B = abzBasis(t);
  const std = Math.round(B.stunden);
  [[1000, '🛠️'], [500, '⚙️'], [250, '⏳'], [100, '⌛']].some(([v, ic]) => (std >= v ? out.push({ id: 'stunden', ic, txt: v + ' Stunden', tip: std + ' Stunden im KOM27 zusammengekommen' }) : false));
  const lang = B.gelaufen.filter((x) => abzDauer(x) >= 12);
  if (lang.length >= 3) out.push({ id: 'marathon', ic: '🏃', txt: 'Marathon', tip: lang.length + ' Einsätze über 12 Stunden' });
  const kurz = B.zu.filter((x) => { const a = S.asg[x.key]; if (!a || !a.requested_at) return false;
    const h = (new Date(x.date + 'T12:00:00') - new Date(a.requested_at)) / 3600000; return h >= 0 && h <= 48; });
  if (kurz.length >= 3) out.push({ id: 'retter', ic: '🚑', txt: 'Einspringer', tip: kurz.length + ' mal kurzfristig zugesagt' });
  const tage = [...new Set(B.gelaufen.map((x) => x.date))].sort();
  let lauf = tage.length ? 1 : 0, beste = lauf;
  for (let i = 1; i < tage.length; i++) {
    const d = (new Date(tage[i] + 'T12:00:00') - new Date(tage[i - 1] + 'T12:00:00')) / 86400000;
    lauf = Math.round(d) === 1 ? lauf + 1 : 1; beste = Math.max(beste, lauf);
  }
  if (beste >= 3) out.push({ id: 'serie', ic: '🔁', txt: 'Dreitagewerk', tip: beste + ' Tage am Stück im Haus' });
  const raeume = new Set();
  B.gelaufen.forEach((x) => (((x.det && x.det.rooms) || []).forEach((r) => raeume.add(String(r[0] || '').trim()))));
  if (['Saal 1', 'Saal 2', 'Saal 3', 'Saal 4'].every((r) => raeume.has(r))) out.push({ id: 'saele', ic: '🎛', txt: 'Allrounder', tip: 'schon in allen vier Sälen gearbeitet' });
  const haken = (S.done || []).filter((d) => (d.done_by || '').toLowerCase().trim() === (t.name || '').toLowerCase().trim()).length;
  if (haken >= 25) out.push({ id: 'haken', ic: '🧹', txt: 'Aufräumer', tip: haken + ' Punkte der Aufbaulisten abgehakt' });
  if (B.gelaufen.some((x) => /-12-31$|-01-01$/.test(x.date))) out.push({ id: 'silvester', ic: '🎆', txt: 'Jahreswechsel', tip: 'am Jahreswechsel im Einsatz gewesen' });
  const alleTage = new Set(tage);
  const mit = [...alleTage].filter((dt) => B.alle.some((y) => y.date === dt && ((S.asg[y.key] && S.asg[y.key].tech_id && S.asg[y.key].tech_id !== t.id)
    || (y.excelName && !(S.asg[y.key] && S.asg[y.key].tech_id) && matchTech(y.excelName) && matchTech(y.excelName) !== t))));
  if (mit.length >= 10) out.push({ id: 'team', ic: '👥', txt: 'Teamplayer', tip: mit.length + ' Tage zusammen mit Kollegen' });
  return out;
}
function abzeichenHtml(t, max) {
  const a = abzeichenFor(t); if (!a.length) return '';
  const l = max ? a.slice(0, max) : a;
  return `<div class="abz">${l.map((x) => `<button type="button" class="ab" data-abz="${esc(t.id)}" data-abzk="${esc(x.id)}" title="${esc(x.tip)} – antippen für die Erklärung"><i>${x.ic}</i>${esc(x.txt)}</button>`).join('')}${max && a.length > max ? `<button type="button" class="ab more" data-abz="${esc(t.id)}" title="${esc(a.slice(max).map((x) => x.txt).join(', '))}">+${a.length - max}</button>` : ''}</div>`;
}

function renderTechs() {
  const m = $('#main'); const today = todayISO();
  const known = new Set();
  allSlots().forEach((s) => { if (s.excelName && !matchTech(s.excelName)) known.add(s.excelName); });
  const sugg = [...known].sort();
  m.innerHTML = `
  ${sugg.length ? `<div class="bar"><span class="note">In der Excel gefunden, noch nicht angelegt:</span>${sugg.map((n) => `<button class="btn small" data-addname="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''}
  <div class="card"><table class="list techs">
    <thead><tr><th>Name</th><th>E-Mail (= Login)</th><th>Firma</th><th>Freigabe durch<br><small>E-Mail Projektleiter</small></th><th>Andere Schreibweisen in der Excel</th><th>Aktiv</th><th>Einsätze ab heute</th><th></th></tr></thead>
    <tbody>${S.techs.map((t) => `<tr data-id="${t.id}">
      <td data-l="Name"><input type="text" data-f="name" value="${esc(t.name)}"></td>
      <td data-l="E-Mail (= Login)"><input type="email" data-f="email" value="${esc(t.email || '')}" placeholder="name@…"></td>
      <td data-l="Firma"><input type="text" data-f="company" value="${esc(t.company || '')}" placeholder="leer = eigenes Team"></td>
      <td data-l="Freigabe durch (Projektleiter)"><input type="email" data-f="manager_email" value="${esc(t.manager_email || '')}" placeholder="leer = sagt selbst zu"></td>
      <td data-l="Andere Schreibweisen"><input type="text" data-f="aliases" value="${esc(t.aliases || '')}" placeholder="z. B. Kevin R., Kevin Rehfeld"></td>
      <td data-l="Aktiv"><input type="checkbox" data-f="active" ${t.active !== false ? 'checked' : ''}></td>
      <td data-l="Einsätze ab heute">${slotsOfTech(t.id, today).length}</td>
      <td class="td-del"><button class="btn small" data-del="${t.id}">Entfernen</button></td></tr>`).join('')}
      <tr class="tr-add"><td colspan="8"><button class="btn" id="addTech">+ Techniker hinzufügen</button></td></tr>
    </tbody></table></div>
  <p class="note"><b>Techniker mit eigenem Chef:</b> Bei „Freigabe durch“ die E-Mail des Projektleiters eintragen. Der Techniker sieht seine Anfragen und meldet „könnte / kann nicht“, die verbindliche Zusage gibt der Projektleiter – er meldet sich mit dieser E-Mail selbst an und sieht nur sein Team.</p>
  ${S.techs.length ? `<h2 class="sec">🏅 Abzeichen</h2>
  <p class="note">Ergeben sich von allein aus den Einsätzen – es gibt nichts einzutragen. Jeder Techniker sieht seine eigenen auf seiner Startseite.</p>
  <div class="card abz-list">${S.techs.map((t) => `<div class="abz-row"><b>${esc(t.name)}</b>${abzeichenHtml(t) || `<button type="button" class="ab more" data-abz="${esc(t.id)}">noch keine – was gibt es?</button>`}</div>`).join('')}</div>` : ''}
  <h2 class="sec">🏢 KOM27-Zugänge (nur ansehen) <button class="btn small" id="pvKom">👁 So sieht es für Jens & Felix aus</button></h2>
  <p class="note">Für die Medientechnik des KOM27 (z. B. Jens, Felix): sieht alle Termine, wer eingeteilt ist, Aufbaulisten und die KOM27-Infos – kann aber nichts zusagen oder einteilen. Anmelden wie die Techniker: mit dieser E-Mail auf „Konto anlegen“.</p>
  <div class="card"><table class="list viewers"><thead><tr><th>Name</th><th>E-Mail (= Login)</th><th></th></tr></thead><tbody>
    ${(S.viewers || []).map((v) => `<tr><td data-l="Name">${esc(v.name)}</td><td data-l="E-Mail">${esc(v.email)}</td><td class="td-del"><button class="btn small" data-vdel="${esc(v.email)}">Entfernen</button></td></tr>`).join('')}
    <tr class="tr-add"><td><input type="text" id="vName" placeholder="Name, z. B. Jens"></td><td><input type="email" id="vMail" placeholder="E-Mail"></td><td><button class="btn" id="vAdd">+ Zugang anlegen</button></td></tr>
  </tbody></table></div>
  <p class="note">Jeder Techniker meldet sich mit genau dieser E-Mail an. Beim ersten Mal klickt er auf „Konto anlegen“ und wählt sein Passwort selbst. Er sieht nur seine eigenen Einsätze.</p>
  <h2 class="sec">🔑 Passwort für ein Konto neu setzen</h2>
  <p class="note">Nur du kannst das – ohne E-Mail. Praktisch, wenn ein Passwort vergessen wurde oder niemand mehr weiß, wie das Regie-iPad angemeldet ist: Du tippst hier ein neues ein und sagst es der Person weiter. Beim nächsten Anmelden gilt es, bereits angemeldete Geräte bleiben angemeldet.</p>
  <div class="card pwset">
    <div class="pwset-row">
      <div><label for="pwWho">Konto</label>
        <select id="pwWho">${pwKonten().map((k) => `<option value="${esc(k.email)}">${esc(k.name)} · ${esc(k.email)}</option>`).join('')}<option value="">Andere E-Mail …</option></select>
        <input type="email" id="pwMail" placeholder="name@…" hidden></div>
      <div><label for="pwNeu">Neues Passwort (mind. 8 Zeichen)</label>
        <input type="text" id="pwNeu" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="z. B. etwas, das man sich sagen kann"></div>
      <div><button class="btn" id="pwGo">Passwort setzen</button></div>
    </div>
  </div>`;
  const save = async (t) => { try { const r = await store.saveTech(t); const i = S.techs.findIndex((x) => x.id === r.id); if (i >= 0) S.techs[i] = r; else S.techs.push(r); } catch (e) { toast(e.message); } };
  m.querySelectorAll('tr[data-id] input').forEach((inp) => (inp.onchange = async () => {
    const t = Object.assign({}, techById(inp.closest('tr').dataset.id));
    const f = inp.dataset.f; t[f] = f === 'active' ? inp.checked : f === 'email' || f === 'manager_email' ? inp.value.trim().toLowerCase() : inp.value.trim();
    if (f === 'manager_email' && t[f] && t[f] === (t.email || '').toLowerCase()) { toast('Projektleiter-E-Mail darf nicht die eigene sein.'); inp.value = ''; return; }
    await save(t); toast('Gespeichert');
  }));
  m.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    const t = techById(b.dataset.del);
    if (!confirm(`${t.name} entfernen? Seine Einteilungen werden gelöscht.`)) return;
    try { await store.deleteTech(t.id); await reload(); renderMaster(); } catch (e) { toast(e.message); }
  }));
  const add = async (name) => { await save({ id: uid(), name, email: '', aliases: '', active: true, company: '', manager_email: null }); renderMaster(); };
  $('#addTech').onclick = () => add('Neuer Techniker');
  $('#pvKom').onclick = () => { S.preview = true; S.viewer = true; S.techTab = 'jobs'; paint(); window.scrollTo(0, 0); };
  $('#vAdd').onclick = async () => {
    const name = $('#vName').value.trim(); const email = $('#vMail').value.trim().toLowerCase();
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) return toast('Bitte Name und gültige E-Mail eintragen');
    if (S.techs.some((t) => (t.email || '').toLowerCase() === email)) return toast('Diese E-Mail gehört schon einem Techniker');
    try { await store.saveViewer({ email, name }); S.viewers = await store.getViewers(); renderMaster(); toast(`${name} kann sich jetzt mit ${email} anmelden („Konto anlegen“)`); } catch (e) { toast(e.message); }
  };
  m.querySelectorAll('[data-vdel]').forEach((b) => (b.onclick = async () => { if (!confirm(`Zugang ${b.dataset.vdel} entfernen?`)) return; try { await store.deleteViewer(b.dataset.vdel); S.viewers = await store.getViewers(); renderMaster(); } catch (e) { toast(e.message); } }));
  m.querySelectorAll('[data-addname]').forEach((b) => (b.onclick = () => add(b.dataset.addname)));
  if ($('#pwWho')) {
    const mailFeld = $('#pwMail');
    $('#pwWho').onchange = () => { const frei = !$('#pwWho').value; mailFeld.hidden = !frei; if (frei) mailFeld.focus(); };
    $('#pwGo').onclick = async () => {
      const email = ($('#pwWho').value || mailFeld.value).trim().toLowerCase();
      const pw = $('#pwNeu').value;
      if (!/^\S+@\S+\.\S+$/.test(email)) { mailFeld.focus(); return toast('Bitte ein Konto wählen oder eine E-Mail eintragen'); }
      if (pw.length < 8) { $('#pwNeu').focus(); return toast('Bitte mindestens 8 Zeichen'); }
      if (!confirm(`Für ${email} wirklich ein neues Passwort setzen?\n\nDas alte gilt dann nicht mehr.`)) return;
      const b = $('#pwGo'); b.disabled = true; b.textContent = 'Setzt …';
      try { await store.setUserPassword(email, pw); $('#pwNeu').value = ''; toast(`Neues Passwort für ${email} gesetzt ✓`); }
      catch (e) { toast('Hat nicht geklappt: ' + (e.message || e)); }
      b.disabled = false; b.textContent = 'Passwort setzen';
    };
  }
}
// Konten, für die der Master ein Passwort setzen kann
function pwKonten() {
  const l = []; const seen = new Set();
  const add = (name, email) => { const e = (email || '').trim().toLowerCase(); if (!e || seen.has(e)) return; seen.add(e); l.push({ name, email: e }); };
  S.techs.forEach((t) => add(t.name, t.email));
  (S.viewers || []).forEach((v) => add(v.name + ' (KOM27)', v.email));
  if (S.user) add('Du selbst', S.user.email);
  return l;
}

/* ---------------- Render: Techniker ---------------- */
const MON_S = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const dateBox = (iso) => { const d = new Date(iso + 'T12:00:00'); return `<div class="dbox"><span>${WD[d.getDay()]}</span><b>${d.getDate()}</b><span>${MON_S[d.getMonth()]}</span></div>`; };
const niceTime = (z) => (z ? String(z).replace(/(\d{1,2})\.(\d{2})/g, '$1:$2').replace(/\s*[-–]\s*/, ' – ') + ' Uhr' : 'Zeit folgt');

function icsFor(slots, t) {
  const pad2 = (n) => String(n).padStart(2, '0');
  const stamp = (iso, hm) => iso.replace(/-/g, '') + 'T' + (hm || '0800').replace(':', '').padEnd(4, '0') + '00';
  const ev = slots.map((s) => {
    const m = /(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})/.exec(s.zeit || '');
    const st = m ? pad2(m[1]) + m[2] : '0800'; const en = m ? pad2(m[3]) + m[4] : '1700';
    return ['BEGIN:VEVENT', 'UID:' + s.key.replace(/[^\w-]/g, '') + '@kom27-einsatzplanung', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
      'DTSTART:' + stamp(s.date, st), 'DTEND:' + stamp(s.date, en), 'SUMMARY:KOM27 Einsatz ' + (s.va || ''), 'LOCATION:KOM27 Mauerstraße\\, Berlin',
      'DESCRIPTION:' + ('Einsatzzeit ' + (s.zeit || '') + (s.day.vazeit ? ' · VA ' + s.day.vazeit : '')).replace(/,/g, '\\,'), 'END:VEVENT'].join('\r\n');
  });
  const blob = new Blob(['BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//KOM27 Einsatzplanung//DE\r\n' + ev.join('\r\n') + '\r\nEND:VCALENDAR\r\n'], { type: 'text/calendar' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'KOM27-Einsaetze-' + t.name.split(' ')[0] + '.ics'; document.body.appendChild(a); a.click(); a.remove();
}

const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const daysBetween = (a, b) => { const out = []; for (let x = a; x <= b && out.length < 400; x = addDays(x, 1)) out.push(x); return out; };
const shortDate = (iso) => Number(iso.slice(8, 10)) + '.' + Number(iso.slice(5, 7)) + '.';
function unavRanges(techId, from) {
  const list = S.unav.filter((u) => u.tech_id === techId && u.day >= from).sort((a, b) => a.day.localeCompare(b.day));
  const out = [];
  list.forEach((u) => { const last = out[out.length - 1]; if (last && addDays(last.to, 1) === u.day && last.note === (u.note || '')) { last.to = u.day; last.days.push(u.day); } else out.push({ from: u.day, to: u.day, note: u.note || '', days: [u.day] }); });
  return out;
}

function techCalHtml(t) {
  const today = todayISO();
  if (!S.calMonth) S.calMonth = today.slice(0, 7);
  const [y, mo] = S.calMonth.split('-').map(Number);
  const first = new Date(y, mo - 1, 1); const offset = (first.getDay() + 6) % 7; const n = new Date(y, mo, 0).getDate();
  const jobs = {}; allSlots().forEach((s) => { const a = S.asg[s.key]; if (a && a.tech_id === t.id && (a.status === 'zugesagt' || a.status === 'angefragt')) jobs[s.date] = a.status; });
  const mine = S.unav.filter((u) => u.tech_id === t.id && u.day.startsWith(S.calMonth)).sort((a, b) => a.day.localeCompare(b.day));
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const iso = S.calMonth + '-' + String(d).padStart(2, '0'); const wd = (offset + d - 1) % 7;
    const u = unavOf(t.id, iso); const j = jobs[iso];
    cells += `<button class="cday ${u ? 'off' : ''} ${j ? 'job-' + j : ''} ${wd > 4 ? 'we' : ''} ${iso === today ? 'today' : ''}" data-day="${iso}" ${iso < today ? 'disabled' : ''} title="${u ? esc('Kann nicht' + (u.note ? ': ' + u.note : '')) : j === 'zugesagt' ? 'Einsatz zugesagt' : j ? 'Anfrage offen' : 'antippen = kann nicht'}">${d}</button>`;
  }
  const curIdx = (y * 12 + mo) - (Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)));
  return `<div class="calcard" id="cal">
    <div class="cal-head"><button class="btn small" data-cal="-1" ${curIdx <= 0 ? 'disabled' : ''} aria-label="Vormonat">‹</button><b>${MON[mo - 1]} ${y}</b><button class="btn small" data-cal="1" ${curIdx >= 5 ? 'disabled' : ''} aria-label="Nächster Monat">›</button></div>
    <div class="cal-grid"><i>Mo</i><i>Di</i><i>Mi</i><i>Do</i><i>Fr</i><i>Sa</i><i>So</i>${cells}</div>
    <div class="cal-note"><input type="text" id="unavNote" placeholder="Grund (optional), z. B. Urlaub – gilt für die nächsten angetippten Tage" value="${esc(S.unavNote || '')}"></div>
    <details class="cal-range" ${S.rangeOpen ? 'open' : ''}><summary>📆 Zeitraum eintragen, z. B. Tour oder Urlaub</summary>
      <div class="range-row"><label>Von<input type="date" id="rFrom" min="${today}" value="${esc(S.rFrom || '')}"></label><label>Bis<input type="date" id="rTo" min="${today}" value="${esc(S.rTo || '')}"></label></div>
      <input type="text" id="rNote" placeholder="Grund, z. B. Tour mit …" value="${esc(S.rNote || '')}">
      <button class="big no solid" id="rAdd">Ganzen Zeitraum als „kann nicht“ eintragen</button>
    </details>
    <div class="cal-legend"><span class="lgd off"></span>kann nicht <span class="lgd l-ok"></span>Einsatz zugesagt <span class="lgd l-ask"></span>Anfrage offen</div>
    <div class="cal-sum">${(() => { const rs = unavRanges(t.id, today); return rs.length ? `<details class="abs-list" ${S.calListOpen ? 'open' : ''} ontoggle="S.calListOpen = this.open"><summary><b>Deine eingetragenen Abwesenheiten</b><span class="abs-n">${rs.length}</span><small>nächste: ${rs[0].from === rs[0].to ? shortDate(rs[0].from) : shortDate(rs[0].from) + ' – ' + shortDate(rs[0].to)}</small><i class="abs-tg"></i></summary>${rs.map((r) => `<div class="rline"><span>${r.from === r.to ? shortDate(r.from) : shortDate(r.from) + ' – ' + shortDate(r.to)} <small>${r.days.length} Tag${r.days.length > 1 ? 'e' : ''}${r.note ? ' · ' + esc(r.note) : ''}</small>${r.days.some((d) => (unavOf(t.id, d) || {}).confirmed === false) ? ' <em class="un-pend">⏳ wartet auf Bestätigung</em>' : ' <em class="un-ok">✓ bestätigt</em>'}</span><button class="linkbtn danger" data-rdel="${r.days.join(',')}">löschen</button></div>`).join('')}</details>` : 'Noch keine Tage eingetragen.'; })()}</div>
  </div>`;
}

function wireTechCal(t) {
  const box = $('#cal'); if (!box) return;
  const redraw = () => { box.outerHTML = techCalHtml(t); wireTechCal(t); };
  box.querySelectorAll('[data-cal]').forEach((b) => (b.onclick = () => {
    const [y, m] = S.calMonth.split('-').map(Number); const d = new Date(y, m - 1 + Number(b.dataset.cal), 1);
    S.calMonth = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); redraw();
  }));
  $('#unavNote').oninput = (e) => (S.unavNote = e.target.value);
  box.querySelector('.cal-range').ontoggle = (e) => (S.rangeOpen = e.target.open);
  ['rFrom', 'rTo', 'rNote'].forEach((id) => ($('#' + id).oninput = (e) => {
    S[id] = e.target.value;
    if (id === 'rFrom' && (!$('#rTo').value || $('#rTo').value < e.target.value)) { $('#rTo').value = e.target.value; S.rTo = e.target.value; }
  }));
  $('#rAdd').onclick = async () => {
    const from = $('#rFrom').value; const to = $('#rTo').value || from; const note = $('#rNote').value.trim();
    if (!from) return toast('Bitte ein Startdatum wählen.');
    if (to < from) return toast('„Bis“ liegt vor „Von“.');
    if (from < todayISO()) return toast('Der Zeitraum darf nicht in der Vergangenheit beginnen.');
    const days = daysBetween(from, to);
    if (days.length > 120) return toast('Bitte höchstens 120 Tage auf einmal eintragen.');
    const clash = allSlots().filter((x) => days.includes(x.date) && S.asg[x.key] && S.asg[x.key].tech_id === t.id && S.asg[x.key].status === 'zugesagt');
    if (clash.length && !confirm(`In diesem Zeitraum hast du ${clash.length === 1 ? 'einen Einsatz' : clash.length + ' Einsätze'} schon zugesagt.\n\nTrotzdem eintragen? Dann geht automatisch ein Absage-Wunsch an ${CFG.senderName}. Bis er freigibt, bleibst du eingeteilt.`)) return;
    const btn = $('#rAdd'); btn.disabled = true;
    try {
      await store.setUnavMany(t.id, days, note, false); // der Server setzt „bestätigt“ selbst (ohne Konflikt sofort)
      if (DEMO) for (const day of days) if (unavAuto(t.id, day)) await DemoStore.confirmUnav(t.id, [day]);
      await autoCancelReq(t, clash, note);
      notify('admins', [], `${firstName(t)} kann nicht`, `${shortDate(from)}${from !== to ? ' – ' + shortDate(to) : ''}${note ? ' (' + note + ')' : ''}`, 'unav-' + t.id);
      const set = new Set(days); S.unav = S.unav.filter((u) => !(u.tech_id === t.id && set.has(u.day))).concat(days.map((day) => ({ tech_id: t.id, day, note, confirmed: unavAuto(t.id, day) })));
      S.rFrom = S.rTo = S.rNote = ''; S.calMonth = from.slice(0, 7);
      toast(`${days.length} Tag${days.length > 1 ? 'e' : ''} eingetragen (${shortDate(from)}${from !== to ? ' – ' + shortDate(to) : ''})`);
      redraw();
    } catch (e) { btn.disabled = false; toast(e.message); }
  };
  box.querySelectorAll('[data-rdel]').forEach((b) => (b.onclick = async () => {
    const days = b.dataset.rdel.split(',');
    if (days.length > 1 && !confirm(`Diese ${days.length} Tage wieder freigeben?`)) return;
    try { await store.clearUnavMany(t.id, days); const set = new Set(days); S.unav = S.unav.filter((u) => !(u.tech_id === t.id && set.has(u.day))); redraw(); } catch (e) { toast(e.message); }
  }));
  box.querySelectorAll('[data-day]').forEach((b) => (b.onclick = async () => {
    const day = b.dataset.day; const had = unavOf(t.id, day);
    if (!had && b.classList.contains('job-zugesagt') && !confirm('An diesem Tag hast du schon einen Einsatz zugesagt.\n\nTrotzdem als „kann nicht“ eintragen? Dann geht automatisch ein Absage-Wunsch an ' + CFG.senderName + '. Bis er freigibt, bleibst du eingeteilt.')) return;
    b.disabled = true;
    try {
      if (had) { await store.clearUnav(t.id, day); S.unav = S.unav.filter((u) => !(u.tech_id === t.id && u.day === day)); }
      else { const note = (S.unavNote || '').trim(); await store.setUnav(t.id, day, note, false); if (DEMO && unavAuto(t.id, day)) await DemoStore.confirmUnav(t.id, [day]); S.unav.push({ tech_id: t.id, day, note, confirmed: unavAuto(t.id, day) }); await autoCancelReq(t, allSlots().filter((x) => x.date === day && S.asg[x.key] && S.asg[x.key].tech_id === t.id && S.asg[x.key].status === 'zugesagt'), note); notify('admins', [], `${firstName(t)} kann nicht`, fmtDate(day, true) + (note ? ' (' + note + ')' : ''), 'unav-' + t.id); }
      redraw();
    } catch (e) { b.disabled = false; toast(e.message); }
  }));
}


/* ---------------- Einsatz-Details (Techniker) ---------------- */
const WD_L = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const longDate = (iso) => { const d = new Date(iso + 'T12:00:00'); return WD_L[d.getDay()] + ', ' + d.getDate() + '. ' + MON[d.getMonth()] + ' ' + d.getFullYear(); };
const daysUntil = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5);
const untilTxt = (iso) => { const n = daysUntil(iso); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n === 2 ? 'übermorgen' : n > 0 ? 'in ' + n + ' Tagen' : 'vorbei'; };
// Die Excel schreibt mal „10:00-19:00", mal mit Gedankenstrich „09:30–22:00" oder „bis"
const parseSpan = (z) => { const m = /(\d{1,2})[:.](\d{2})\s*(?:[-–—~]|bis)\s*(\d{1,2})[:.](\d{2})/i.exec(z || ''); if (!m) return null; const a = +m[1] + m[2] / 60; let b = +m[3] + m[4] / 60; if (b <= a) b += 24; return [a, b]; };
const hm = (h) => String(Math.floor(h) % 24).padStart(2, '0') + ':' + String(Math.round((h % 1) * 60)).padStart(2, '0');
const DONE_K = 'kom27-done';
// Abgehakte Aufbau-Punkte sind gemeinsam: je Tag + Veranstaltung, für alle sichtbar
const doneScope = (s) => s.date + '#' + (s.va || '');
// Haken, die gerade gespeichert werden. Ohne das überschreibt ein Zwischenstand vom Server
// den eigenen Klick wieder, und man muss zweimal tippen.
const doneWarte = new Map();   // scope -> Map(item_id -> { on, by, at })
function doneWarteSetzen(sc, id, on, by) {
  const m = doneWarte.get(sc) || new Map();
  m.set(id, { on, by, at: nowISO(), t: Date.now() });
  doneWarte.set(sc, m);
}
function doneWarteWeg(sc, id) { const m = doneWarte.get(sc); if (!m) return; m.delete(id); if (!m.size) doneWarte.delete(sc); }
function doneWarteAufraeumen() {   // Notbremse, falls eine Antwort nie kommt
  doneWarte.forEach((m, sc) => { m.forEach((p, id) => { if (Date.now() - p.t > 20000) m.delete(id); }); if (!m.size) doneWarte.delete(sc); });
}
function doneRows(s) {
  const sc = doneScope(s);
  let rows = (S.done || []).filter((x) => x.scope === sc);
  doneWarteAufraeumen();
  const m = doneWarte.get(sc); if (!m || !m.size) return rows;
  rows = rows.filter((r) => { const p = m.get(r.item_id); return !p || p.on; });
  m.forEach((p, id) => { if (p.on && !rows.some((r) => r.item_id === id)) rows.push({ scope: sc, item_id: id, done_by: p.by, done_at: p.at }); });
  return rows;
}
const doneOf = (s) => new Set(doneRows(s).map((x) => x.item_id));
const canCheck = (s) => !S.roOpen && !S.mgrMode && !S.preview && !s.nopam && (S.admin || S.viewer || (!!myTech() && allSlots().some((y) => y.date === s.date && y.va === s.va && S.asg[y.key] && S.asg[y.key].tech_id === myTech().id && ['angefragt', 'zugesagt'].includes(S.asg[y.key].status))));
const canNote = (s) => !S.roOpen && !S.mgrMode && !S.preview && (S.admin || S.viewer || (!!myTech() && allSlots().some((y) => y.date === s.date && y.va === s.va && S.asg[y.key] && S.asg[y.key].tech_id === myTech().id && ['angefragt', 'zugesagt'].includes(S.asg[y.key].status))));
/* ---------------- Erinnerungen: Gong-Zeiten und Recording ---------------- */
const LEADS = [[5, '5 Min vorher'], [10, '10 Min vorher'], [15, '15 Min vorher'], [0, 'pünktlich']];
const alarmsOf = (s) => (S.alarms || []).filter((a) => a.scope === doneScope(s)).sort((x, y) => x.at_time.localeCompare(y.at_time));
const hhmm = (t) => { const m = String(t || '').match(/(\d{1,2})[.:](\d{2})/); return m ? String(+m[1]).padStart(2, '0') + ':' + m[2] : ''; };
// Recording im Excel-Text: Zeit raussuchen, sonst Veranstaltungsbeginn
function recordingHints(s) {
  const det = s.det || {}; const txt = [slotRooms(s).map((r) => r.join(': ')).join(' · '), s.day && s.day.info, det.hinweis, det.ablauf].filter(Boolean).join(' · ');
  const out = [];
  String(txt).split(/\s*·\s*|\n/).forEach((part) => {
    if (!/record|aufzeichn|mitschnitt|stream/i.test(part)) return;
    const t = hhmm((part.match(/(\d{1,2}[.:]\d{2})/) || [])[1]) || hhmm(det.vazeit || (s.day || {}).vazeit || s.zeit);
    if (t && !out.some((o) => o.at_time === t)) out.push({ at_time: t, label: /stream/i.test(part) ? 'Stream' : 'Recording' });
  });
  return out;
}
function alarmsHtml(s) {
  const l = alarmsOf(s); const can = canNote(s); const me = ((S.user || {}).email || '').toLowerCase();
  const sug = recordingHints(s).filter((h) => !l.some((a) => a.at_time === h.at_time && a.label === h.label));
  if (!l.length && !can && !sug.length) return '';
  const row = (a) => `<div class="al-item"><span class="al-t">${esc(a.at_time)}</span><span class="al-l"><b>${esc(a.label)}</b><small>${a.lead_min ? a.lead_min + ' Min vorher' : 'pünktlich'} · ${a.auto ? 'aus der Excel' : esc(a.author || '–')}</small></span>${(S.admin || a.auto || (a.author_email || '').toLowerCase() === me) && can ? `<button class="al-x" data-aldel="${esc(String(a.id))}" aria-label="Erinnerung löschen">✕</button>` : ''}</div>`;
  return `<h3 class="al-h">⏰ Erinnerungen${l.length ? ` <span class="ho-n">${l.length}</span>` : ''}</h3>
    <div class="al-list" id="alList">${l.length ? l.map(row).join('') : '<p class="muted small">Noch keine Erinnerung. Trag Gong-Zeiten oder andere Punkte ein – alle im Einsatz bekommen sie aufs Handy.</p>'}</div>
    ${can && sug.length ? `<div class="al-sug">${sug.map((h) => `<button class="chip" data-alsug="${esc(h.at_time + '|' + h.label)}">⏰ ${esc(h.label)} ${esc(h.at_time)} – erinnern</button>`).join('')}</div>` : ''}
    ${can ? `<div class="al-new"><input type="time" id="alTime" aria-label="Uhrzeit"><input type="text" id="alLabel" maxlength="60" placeholder="z. B. Gong 1" aria-label="Text"><select id="alLead" aria-label="Vorlauf">${LEADS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select><button class="btn primary" id="alSave">Eintragen</button></div>
    <p class="muted small al-hint">Geht an alle, die an dem Tag eingeteilt sind, und an das KOM27.</p>` : ''}`;
}
function wireAlarms(box, s) {
  const list = box.querySelector('#alList'); if (!list) return;
  const redraw = () => { const n = box.querySelector('.al-h'); const html = alarmsHtml(s); const tmp = document.createElement('div'); tmp.innerHTML = html;
    list.innerHTML = (tmp.querySelector('#alList') || { innerHTML: '' }).innerHTML;
    const sug = box.querySelector('.al-sug'), nsug = tmp.querySelector('.al-sug'); if (sug) sug.innerHTML = nsug ? nsug.innerHTML : '';
    if (n) n.innerHTML = (tmp.querySelector('.al-h') || n).innerHTML; };
  const add = async (at_time, label, lead_min) => {
    if (!at_time || !label) return toast('Bitte Uhrzeit und Text angeben');
    try { await store.addAlarm({ scope: doneScope(s), at_time, label, lead_min, author: myShortName() }); await reload(); redraw();
      toast(`Erinnerung ${at_time} – ${label} ist eingetragen`); } catch (e) { toast('Eintragen hat nicht geklappt – bitte nochmal'); }
  };
  list.onclick = (e) => { const dl = e.target.closest('[data-aldel]'); if (!dl) return;
    if (!confirm('Diese Erinnerung löschen?')) return;
    const before = S.alarms; S.alarms = (S.alarms || []).filter((x) => String(x.id) !== dl.dataset.aldel); redraw();
    store.delAlarm(dl.dataset.aldel).catch(() => { S.alarms = before; redraw(); toast('Löschen hat nicht geklappt – bitte nochmal'); }); };
  const sgbox = box.querySelector('.al-sug');
  if (sgbox) sgbox.onclick = (e) => { const sg = e.target.closest('[data-alsug]'); if (!sg) return; const [t, l] = sg.dataset.alsug.split('|'); sg.disabled = true; add(t, l, 5); };
  const sv = box.querySelector('#alSave'); if (!sv) return;
  sv.onclick = async () => { const t = box.querySelector('#alTime').value, l = box.querySelector('#alLabel').value.trim(), ld = +box.querySelector('#alLead').value;
    sv.disabled = true; await add(t, l, ld); box.querySelector('#alLabel').value = ''; box.querySelector('#alTime').value = ''; sv.disabled = false; };
}
// Übergabe-Notizen: alle Tage derselben Veranstaltung (damit die nächste Schicht auch die vom Vortag sieht)
const notesOf = (s) => (S.notes || []).filter((n) => { const i = n.scope.indexOf('#'); const va = n.scope.slice(i + 1); return s.va ? va === s.va : n.scope === doneScope(s); }).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
function notesListHtml(s) {
  const l = notesOf(s); const me = ((S.user || {}).email || '').toLowerCase();
  if (!l.length) return `<p class="muted small ho-empty">Noch keine Übergabe. Schreib hier rein, was die nächste Schicht wissen muss – z. B. „Funkmikro 3 hat Aussetzer“ oder „Kunde will morgen 30 min früher starten“.</p>`;
  return l.map((n) => { const day = n.scope.slice(0, 10); const mine = S.admin || (n.author_email || '').toLowerCase() === me;
    return `<div class="ho-item${day !== s.date ? ' other' : ''}"><div class="ho-body">${esc(n.body).replace(/\n/g, '<br>')}</div><div class="ho-meta"><b>${esc(n.author || '–')}</b><span>${day !== s.date ? esc(fmtDate(day)) + ', ' : ''}${new Date(n.created_at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr</span>${mine && !S.roOpen && !S.preview ? `<button class="ho-del" data-hodel="${esc(String(n.id))}" aria-label="Notiz löschen">Löschen</button>` : ''}</div></div>`; }).join('');
}
function notesHtml(s) {
  const n = notesOf(s).length;
  return `<h3 class="ho-h">🤝 Übergabe${n ? ` <span class="ho-n">${n}</span>` : ''}</h3><div class="ho-list" id="hoList">${notesListHtml(s)}</div>
    ${canNote(s) ? `<div class="ho-new"><textarea id="hoText" rows="2" maxlength="600" placeholder="Notiz für die nächste Schicht …"></textarea><button class="btn primary" id="hoSave">Übergabe speichern</button></div>` : ''}`;
}
function wireNotes(box, s) {
  const list = box.querySelector('#hoList'); if (!list) return;
  const redraw = () => { list.innerHTML = notesListHtml(s); const n = notesOf(s).length; const h = box.querySelector('.ho-h'); if (h) h.innerHTML = `🤝 Übergabe${n ? ` <span class="ho-n">${n}</span>` : ''}`; };
  list.onclick = (e) => { const b = e.target.closest('[data-hodel]'); if (!b) return; if (!confirm('Diese Übergabe-Notiz löschen?')) return;
    const before = S.notes; S.notes = (S.notes || []).filter((x) => String(x.id) !== b.dataset.hodel); redraw();
    store.delNote(b.dataset.hodel).catch(() => { S.notes = before; redraw(); toast('Löschen hat nicht geklappt – bitte nochmal'); }); };
  const sv = box.querySelector('#hoSave'); if (!sv) return;
  sv.onclick = async () => { const ta = box.querySelector('#hoText'); const body = ta.value.trim(); if (!body) return ta.focus();
    sv.disabled = true;
    try { await store.addNote(doneScope(s), body, myShortName()); ta.value = ''; await reload(); redraw(); toast('Übergabe gespeichert – das Team sieht sie sofort'); }
    catch (e) { toast('Speichern hat nicht geklappt – bitte nochmal'); }
    sv.disabled = false; };
}
const myShortName = () => S.admin ? CFG.senderName : S.viewer ? (((S.viewers || []).find((x) => x.email === (S.user || {}).email) || {}).name || 'KOM27') : ((myTech() || {}).name || '').split(' ')[0];
const doneGet = () => ls.get(DONE_K) || {};
const isImportant = (l) => /probe|!|achtung|wichtig|signal|umbau|nach va|vor va|ggf|klärung/i.test(l);

function colleaguesOf(s) {
  if (S.viewer) return Object.values(S.komAsg || {}).filter((k) => k.slot_key.startsWith(s.date + '#') && k.slot_key !== s.key).map((k) => { const x = allSlots().find((y) => y.key === k.slot_key) || {}; return { name: k.name, status: k.status, zeit: x.zeit, same: x.va === s.va }; });
  const mine = S.asg[s.key]; const myId = mine && mine.tech_id;
  if (S.admin || S.mgrMode) return allSlots().filter((x) => x.date === s.date && x.key !== s.key && S.asg[x.key] && S.asg[x.key].tech_id && S.asg[x.key].tech_id !== myId && ['angefragt', 'zugesagt'].includes(S.asg[x.key].status))
    .map((x) => ({ name: (techById(S.asg[x.key].tech_id) || {}).name || '?', status: S.asg[x.key].status, zeit: x.zeit, same: x.va === s.va }));
  return (S.coll || []).filter((c) => c.slot_key.startsWith(s.date + '#')).map((c) => {
    const x = allSlots().find((y) => y.key === c.slot_key) || {};
    return { name: c.name, status: c.status, zeit: x.zeit, same: x.va === s.va };
  });
}

function timeline(s) {
  const det = s.det || {};
  const rows = [[S.viewer || S.mgrMode ? 'Techniker' : 'Dein Einsatz', s.zeit, 'tl-me'], ['Raum gebucht', det.buch, 'tl-b'], ['Veranstaltung', det.vazeit || s.day.vazeit, 'tl-va']].map(([l, z, c]) => [l, z, c, parseSpan(z)]).filter((r) => r[3]);
  if (rows.length < 2) return '';
  const lo = Math.floor(Math.min(...rows.map((r) => r[3][0]))); const hi = Math.ceil(Math.max(...rows.map((r) => r[3][1]))); const span = Math.max(hi - lo, 1);
  const ticks = []; for (let h = lo; h <= hi; h += span > 10 ? 2 : 1) ticks.push(`<i style="left:${((h - lo) / span) * 100}%">${hm(h).slice(0, 2)}</i>`);
  return `<div class="tl">${rows.map(([l, z, c, [a, b]]) => `<div class="tl-row"><span class="tl-l">${l}</span><div class="tl-track"><div class="tl-bar ${c}" style="left:${((a - lo) / span) * 100}%;width:${((b - a) / span) * 100}%"></div></div></div>`).join('')}
    <div class="tl-row"><span class="tl-l"></span><div class="tl-ticks">${ticks.join('')}</div></div></div>`;
}

// Zellentext aus der Excel in Aufbau-Punkte zerlegen. In der Excel ist der Text oft von Hand umbrochen –
// Folgezeilen (nach „für“, „dem“, „v.“, offener Klammer …) gehören zum Punkt davor, „(…)“ ist ein Hinweis zum Punkt davor.
const CONT_END = /(?:\s(?:für|v\.|von|vom|dem|den|der|die|das|des|im|in|am|an|auf|aus|bei|mit|nach|vor|zur|zum|und|oder|sowie|inkl\.|incl\.|ca\.|bzw\.|evtl\.|ggf\.|je|pro)|[A-Za-zÄÖÜäöüß]-)$/i;
function equipItems(text) {
  const out = []; let hard = true;
  const opn = (t) => (t.match(/\(/g) || []).length > (t.match(/\)/g) || []).length;
  String(text || '').replace(/\r/g, '').split('\n').forEach((raw) => {
    const l = raw.replace(/\t+/g, ' ').replace(/\s*\|\s*Stück\s*$/i, '').replace(/\s+/g, ' ').trim();
    if (!l) { hard = true; return; }
    const prev = out[out.length - 1]; const last = prev ? (prev.sub != null ? prev.sub : prev.t) : '';
    if (prev && !hard && (opn(last) || CONT_END.test(' ' + last))) { if (prev.sub != null) prev.sub += ' ' + l; else prev.t += ' ' + l; }
    else if (prev && !hard && l[0] === '(') prev.sub = prev.sub ? prev.sub + ' ' + l : l;
    else out.push({ t: l, sub: null });
    hard = false;
  });
  if (out.length === 1 && !out[0].sub && out[0].t.split(',').length > 2 && !QTY.test(out[0].t)) return out[0].t.split(',').map((x) => ({ t: x.trim(), sub: null })).filter((x) => x.t.length > 1);
  return out.flatMap(splitQty).map((x) => Object.assign(x, { t: x.t.replace(/[\s,;]+$/, '') })).filter((x) => x.t.length > 1 || x.note);
}
// „1 Redepult, 4x Handmikrofon, 2x Headset …, Anmerkungen Medientechnik: …“ → je Gerät ein Punkt zum Abhaken,
// Anmerkungen als Hinweis ohne Haken (Mengenangaben darin werden ebenfalls eigene Punkte)
const QTY = /^\d+\s*(?:x|×|stk\.?|stück)?\s*[A-Za-zÄÖÜäöü]/i;
function splitQty(it) {
  // „… 1x Redepult Anmerkungen Medientechnik: …“ – Anmerkung auch ohne Komma davor als Hinweis abtrennen
  const am = /[\s,]+(Anmerkungen?[^:,]{0,40}):\s*/i.exec(it.t);
  if (am && am.index > 0 && !/^anmerkung/i.test(it.t)) {
    const head = it.t.slice(0, am.index).trim(); const rest = it.t.slice(am.index + am[0].length).trim();
    const tail = splitQty({ t: 'Anmerkungen: ' + rest, sub: null }).filter((x) => x.t);
    const tl = tail.length && tail[0].t === 'Anmerkungen' && tail[0].note ? tail : tail.map((x) => (x.note ? Object.assign(x, { t: am[1].trim() }) : x));
    tl.forEach((x) => { if (x.note && x.t === 'Anmerkungen') x.t = am[1].trim(); });
    return [...splitQty({ t: head, sub: it.sub }), ...(tl.length ? tl : [{ t: am[1].trim(), sub: rest, note: true }])];
  }
  if (/^anmerkung/i.test(it.t) && !it.t.includes(',')) { const i = it.t.indexOf(':'); if (i > 0) return [{ t: it.t.slice(0, i).trim(), sub: it.t.slice(i + 1).trim() || null, note: true }]; }
  if (!it.t.includes(',')) return [it];
  const segs = []; let cur = '', depth = 0;
  for (const ch of it.t) { if (ch === '(') depth++; if (ch === ')') depth = Math.max(0, depth - 1); if (ch === ',' && !depth) { segs.push(cur.trim()); cur = ''; } else cur += ch; }
  segs.push(cur.trim());
  const parts = segs.filter(Boolean);
  if (parts.filter((x) => QTY.test(x)).length < 2 && !/^anmerkung/i.test(parts[0])) return [it];
  const items = []; let note = null;
  parts.forEach((x) => {
    const n = /^anmerkung/i.exec(x);
    if (n || note) {
      if (!note) { const i = x.indexOf(':'); note = { t: i > 0 ? x.slice(0, i).trim() : 'Anmerkungen', sub: '', note: true }; x = i > 0 ? x.slice(i + 1).trim() : ''; if (!x) return; }
      if (QTY.test(x)) items.push({ t: x, sub: null }); else note.sub += (note.sub ? ', ' : '') + x;
      return;
    }
    // kurzer Begriff ohne Menge (z. B. „Mediakart“) ist ein eigenes Gerät, längerer Text gehört zum Punkt davor
    if (QTY.test(x) || !items.length || x.split(/\s+/).length <= 3) items.push({ t: x, sub: null }); else items[items.length - 1].t += ', ' + x;
  });
  if (it.sub && items.length) items[items.length - 1].sub = it.sub;
  if (note) { note.sub = note.sub || null; items.push(note); }
  return items.map((x) => Object.assign(x, { t: x.t.replace(/[\s,]+$/, '') }));
}
// Alle Räume eines Einsatzes – auch die der parallelen Veranstaltungen (slot.also)
function slotRooms(s) {
  const det = s.det || {};
  const out = []; const seen = new Set();
  const push = (r) => { const n = String((r && r[0]) || '').trim(); const k = n.toLowerCase() + '|' + String((r && r[1]) || '').slice(0, 40); if (!r || seen.has(k)) return; seen.add(k); out.push([n, r[1] || '']); };
  (det.rooms || []).forEach(push);
  const vd = ((s.day || allDays().find((d) => d.date === s.date) || {}).vaDet) || {};
  const n0 = out.length;
  (s.also || []).forEach((va) => ((vd[va] || {}).rooms || []).forEach(push));
  // kamen Räume aus parallelen VAs dazu, sortieren wir Säle vor Seminare vor Rest
  if (out.length > n0) { const rk = (r) => (/^saal/i.test(r) ? 0 : /^seminar/i.test(r) ? 1 : /foyer/i.test(r) ? 2 : 3); out.sort((x, y) => rk(x[0]) - rk(y[0]) || String(x[0]).localeCompare(String(y[0]), 'de', { numeric: true })); }
  if (out.length) return out;
  const dy = s.day || allDays().find((d) => d.date === s.date);
  if (dy && dy.info) return dy.info.split(' · ').map((x) => { const i = x.indexOf(': '); return i > 0 ? [x.slice(0, i), x.slice(i + 2)] : ['', x]; });
  return [];
}
// Raumnamen eines Einsatzes als Text, z. B. „Saal 1, Saal 2, Seminar 1“
const slotRoomsTxt = (s) => [...new Set(slotRooms(s).map((r) => String(r[0] || '').trim()).filter(Boolean))].join(', ');
// Aufbauliste: Excel-Punkte + eigene Ergänzungen, ohne entfernte Punkte (gilt für alle)
function equipModel(s) {
  const det = s.det || {};
  let rooms = slotRooms(s);
  if (!rooms.length) rooms = null;
  const ed = (S.edits || {})[s.key] || { removed: [], added: [] };
  const rm = new Set(ed.removed || []);
  const groups = (rooms || []).map(([room, text]) => ({ room: room || '', items: equipItems(text).map((it) => Object.assign({}, it, { id: (room || '') + '|' + it.t, src: 'xl' })) }));
  (ed.added || []).forEach((x) => { let g = groups.find((y) => y.room === (x.room || '')); if (!g) { g = { room: x.room || '', items: [] }; groups.push(g); } g.items.push({ t: x.t, sub: null, id: '+' + x.id, src: 'add', by: x.by }); });
  return { groups, rm, ed, fromExcel: !!rooms };
}
// Alle Räume, die in der Excel vorkommen (Spaltenköpfe), in sinnvoller Reihenfolge
function allRoomNames() {
  const set = new Set();
  allDays().forEach((d) => { (d.slots || []).forEach((x) => ((x.det && x.det.rooms) || []).forEach(([r]) => r && set.add(r))); String(d.info || '').split(' · ').forEach((x) => { const i = x.indexOf(': '); if (i > 0) set.add(x.slice(0, i)); });
    Object.values(d.vaDet || {}).forEach((v) => (v.rooms || []).forEach(([r]) => r && set.add(r))); });
  const rank = (r) => (/^saal/i.test(r) ? 0 : /^seminar/i.test(r) ? 1 : /foyer/i.test(r) ? 2 : 3);
  const isRoom = (r) => /^(saal|seminar|foyer|raum|konferenz|studio|lounge|halle|besprech|terrasse|bühne|atrium|plenar|sitzung)/i.test(r.trim());
  const list = [...set].filter(isRoom);
  return (list.length ? list : [...set]).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'de', { numeric: true }));
}
const equipList = (s) => { const m = equipModel(s); return m.groups.flatMap((g) => g.items.filter((it) => !m.rm.has(it.id))); };
const canEditEquip = (s) => !S.mgrMode && !S.preview && (S.admin || S.viewer || (!s.nopam && (myTech() && S.asg[s.key] && S.asg[s.key].tech_id === myTech().id && ['angefragt', 'zugesagt'].includes(S.asg[s.key].status))));
function equipHtml(s) {
  const m = equipModel(s); const edit = S.equipEdit === s.key && canEditEquip(s);
  const doneRows_ = doneRows(s); const done = doneRows_.map((x) => x.item_id); const cc = canCheck(s); const by = (id) => (doneRows_.find((x) => x.item_id === id) || {}).done_by || '';
  const roomName = (r) => esc(r || 'Allgemein');
  if (!m.groups.length && !edit) return `<p class="muted">Für diesen Tag steht in der Excel noch nichts zum Aufbau.</p>`;
  const added = (it) => (it.src === 'add' ? `<em class="eq-add" title="von Hand ergänzt${it.by ? ' von ' + esc(it.by) : ''}">＋${it.by ? ' ' + esc(it.by.split(' ')[0]) : ''}</em>` : '');
  const html = m.groups.map((g) => {
    const vis = g.items.filter((it) => !m.rm.has(it.id)); const gone = g.items.filter((it) => m.rm.has(it.id));
    if (!edit && !vis.length) return '';
    const head = `<div class="room-h">📍 ${roomName(g.room)}</div>`;
    if (edit) return `<div class="room eq-edit">${head}<ul class="eq-list">${vis.map((it) => `<li class="${isImportant(it.t + ' ' + (it.sub || '')) ? 'imp' : ''}"><span>${esc(it.t)}${it.sub ? `<small class="sub">${esc(it.sub)}</small>` : ''} ${added(it)}</span><button class="eq-x" data-erm="${esc(it.id)}" aria-label="Punkt entfernen" title="entfernen">✕</button></li>`).join('')}
      ${gone.map((it) => `<li class="eq-gone"><span>${esc(it.t)}</span><button class="eq-undo" data-eun="${esc(it.id)}" title="wiederherstellen">↺ zurück</button></li>`).join('')}</ul>
      <div class="eq-new"><input type="text" maxlength="160" placeholder="Punkt hinzufügen, z. B. 2 Funkmikrofone extra" data-enew="${esc(g.room)}"><button class="btn small" data-eadd="${esc(g.room)}">＋</button></div></div>`;
    if (S.mgrMode) return `<div class="room">${head}<ul class="plain">${vis.map((it) => `<li class="${isImportant(it.t + ' ' + (it.sub || '')) ? 'imp' : ''}">${esc(it.t)}${it.sub ? `<small class="sub">${esc(it.sub)}</small>` : ''} ${added(it)}</li>`).join('')}</ul></div>`;
    return `<div class="room">${head}<ul class="check">${vis.map((it) => { const on = done.includes(it.id);
      if (it.note) return `<li class="eq-note"><span><b>📝 ${esc(it.t)}</b>${it.sub ? `<small class="sub">${esc(it.sub)}</small>` : ''}</span></li>`;
      return `<li class="${on ? 'done' : ''} ${isImportant(it.t + ' ' + (it.sub || '')) ? 'imp' : ''}"><label><input type="checkbox" data-chk="${esc(it.id)}" ${on ? 'checked' : ''} ${cc ? '' : 'disabled'}><span>${esc(it.t)}${it.sub ? `<small class="sub">${esc(it.sub)}</small>` : ''} ${added(it)}${on && by(it.id) ? `<em class="eq-by">✓ ${esc(by(it.id))}</em>` : ''}</span></label></li>`; }).join('')}</ul></div>`;
  }).join('');
  const have = new Set(m.groups.map((g) => g.room));
  const rlist = allRoomNames().filter((r) => !have.has(r));
  const extraRoom = edit ? `<div class="room eq-edit eq-newroom"><div class="room-h">＋ Weiterer Raum</div><div class="eq-new eq-new2"><select data-eroom aria-label="Raum wählen">${rlist.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}<option value="Allgemein">Allgemein / ohne Raum</option></select><input type="text" maxlength="160" placeholder="Punkt" data-enew="__new"><button class="btn small" data-eadd="__new">＋</button></div></div>` : '';
  const changed = (m.ed.removed || []).length || (m.ed.added || []).length;
  const info = changed && !edit ? `<p class="muted small eq-info">✏️ Von Hand angepasst${m.ed.updated_by ? ' · zuletzt ' + esc(m.ed.updated_by.split('@')[0]) : ''}${(m.ed.removed || []).length ? ' · ' + m.ed.removed.length + ' entfernt' : ''}${(m.ed.added || []).length ? ' · ' + m.ed.added.length + ' ergänzt' : ''}</p>` : '';
  return html + extraRoom + info;
}

function openJob(key, list) {
  const s = typeof key === 'object' ? key : allSlots().find((x) => x.key === key); if (!s) return;
  S.sheetSlot = s;
  const a = S.asg[s.key] || {}; const det = s.det || {};
  const grp = s.group ? allSlots().filter((x) => x.group === s.group && S.asg[x.key] && S.asg[x.key].tech_id === a.tech_id) : [s];
  const gi = grp.findIndex((x) => x.key === s.key);
  const coll = colleaguesOf(s);
  const isOffer = !S.admin && !S.viewer && !a.tech_id && !!offerOf(s.key);
  const meIn = isOffer && (S.interest || []).some((i) => i.slot_key === s.key);
  const ko = S.viewer ? komOf(s.key) : null;
  const status = s.nopam ? 'nopam' : S.viewer ? (ko ? ko.status : 'leer') : isOffer ? 'offen' : a.status || 'geplant';
  const stTxt = s.nopam ? 'Ohne PAM-Techniker' : S.viewer ? (ko ? `${ko.name} · ${ko.status === 'zugesagt' ? 'zugesagt ✓' : 'angefragt'}` : 'Noch nicht besetzt')
    : { angefragt: 'Wartet auf deine Antwort', zugesagt: 'Zugesagt ✓', abgesagt: 'Abgesagt', geplant: 'Geplant', offen: meIn ? 'Du hast dich gemeldet ✓' : 'Offener Einsatz' }[status];
  const fact = (lbl, val, big) => val ? `<div class="fact ${big ? 'big' : ''}"><small>${lbl}</small><b>${esc(niceTime(val))}</b></div>` : '';
  const old = !s.det;
  const html = `<div class="sheet-bg" id="sheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Einsatz-Details">
    <div class="sh-top"><button class="sh-x" data-close aria-label="Schließen">✕</button><span class="pill st-${status}">${stTxt}</span></div>
    <div class="sh-head">
      <div class="sh-date">${dateBox(s.date)}<div><h2>${esc(longDate(s.date))}</h2><span class="until">${untilTxt(s.date)}</span></div></div>
      <div class="sh-va">${esc(s.va || 'Einsatz')}${s.label && s.label.replace(/\s/g, '') !== (s.va || '') ? ' · ' + esc(s.label) : ''}</div>
      ${grp.length > 1 ? `<div class="sh-days"><span>Tag ${gi + 1} von ${grp.length}</span>${grp.map((x) => `<button class="chip ${x.key === s.key ? 'on' : ''}" data-jump="${esc(x.key)}">${shortDate(x.date)}</button>`).join('')}</div>` : ''}
    </div>
    <div class="facts">${fact(isOffer || S.viewer || S.mgrMode ? 'Einsatzzeit' : 'Deine Einsatzzeit', s.nopam ? s.zeit : s.zeit || '–', true)}${fact('Veranstaltung (VA-Zeit)', det.vazeit || s.day.vazeit, s.nopam && !s.zeit)}${fact('Einlass', det.einlass)}${fact('Raum gebucht', det.buch)}</div>
    ${timeline(s)}
    ${s.note ? `<div class="hint">📝 ${esc(s.note)}</div>` : ''}
    ${chgOf(s.key) ? `<div class="hint chg">🕑 <b>Geändert:</b> ${esc(chgOf(s.key).txt)}${S.admin ? '' : ` <button class="linkbtn" data-chgack="${esc(s.key)}">Verstanden</button>`}</div>` : ''}
    ${isOffer ? '' : notesHtml(s)}
    ${isOffer ? '' : alarmsHtml(s)}
    <h3 class="eq-h">🛠 ${S.viewer || S.mgrMode ? 'Aufbau' : 'Das baust du auf'}${canEditEquip(s) ? `<button class="btn small eq-btn ${S.equipEdit === s.key ? 'primary' : ''}" data-eedit>${S.equipEdit === s.key ? '✓ Fertig' : '✏️ Bearbeiten'}</button>` : ''}</h3>
    ${equipHtml(s)}
    ${old ? `<p class="muted small">Tipp für ${esc(CFG.senderName)}: Excel einmal neu einlesen, dann erscheint hier die Liste Punkt für Punkt.</p>` : S.mgrMode ? '' : `<p class="muted small">${canCheck(s) ? 'Abgehakte Punkte sehen alle im Team sofort – auch das KOM27.' : 'Abgehakt wird vom Team vor Ort – hier siehst du den Stand.'}</p>`}
    ${(det.extras || []).length ? `<h3>ℹ️ Weitere Infos</h3><dl class="extras">${det.extras.map(([l, v]) => `<dt>${esc(l)}</dt><dd>${esc(v).replace(/\n/g, '<br>')}</dd>`).join('')}</dl>` : ''}
    ${a.actual_start ? `<div class="hint ok">⏱ Bestätigte Arbeitszeit: ${esc(a.actual_start)}–${esc(a.actual_end)}${a.break_min ? ', ' + a.break_min + ' min Pause' : ''} = ${fmtH(actualHours(a))}</div>` : ''}
    ${isOffer ? '' : `<h3>👥 ${S.viewer || S.mgrMode ? 'Weitere Techniker an dem Tag' : 'Mit dir im Haus'}</h3>`}
    ${isOffer ? '' : coll.length ? `<div class="coll">${coll.map((c) => `<span class="cchip ${c.status}">${esc(c.name)}${c.zeit ? ' <small>' + esc(c.zeit) + '</small>' : ''}${c.status === 'angefragt' ? ' <small>(angefragt)</small>' : ''}</span>`).join('')}</div>` : `<p class="muted">${S.viewer ? 'Sonst ist niemand eingeteilt.' : 'Nach aktuellem Stand bist du allein eingeteilt.'}</p>`}
    <h3>🏢 Medientechnik KOM27 vor Ort</h3>
    ${!s.day.kom ? `<p class="muted small">Erscheint nach dem nächsten Einlesen der Excel.</p>` : s.day.kom.length ? `<div class="coll">${s.day.kom.map((n) => `<span class="cchip kom">${esc(n)}</span>`).join('')}</div>` : `<p class="muted">Laut Excel ist an dem Tag niemand von der KOM27-Medientechnik eingetragen.</p>`}
    <h3>📍 Ort</h3>
    <p>KOM27, Mauerstraße, Berlin · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('KOM27 Mauerstraße Berlin')}" target="_blank" rel="noopener">Route öffnen</a></p>
    <div class="sh-actions">
      ${status === 'angefragt' && !S.admin && !S.viewer && !(hasMgr(myTech()) && !S.mgrMode && a.tech_reply) ? (S.mgrMode ? `<button class="big yes" data-ans="zugesagt">✓ Zusagen für ${esc(((techById(a.tech_id) || {}).name || '').split(' ')[0])}</button><button class="big no" data-ans="abgesagt">✗ Absagen</button>` : `<button class="big yes" data-ans="zugesagt">${hasMgr(myTech()) ? '👍 Ich könnte' : '✓ Ich kann'}</button><button class="big no" data-ans="abgesagt">✗ Kann nicht</button>`) : ''}
      ${status === 'zugesagt' && !S.viewer ? `<button class="big ghost" data-ics>📅 In meinen Kalender</button>` : ''}
      ${status === 'zugesagt' && !S.viewer && !S.admin && (S.mgrMode || !hasMgr(myTech())) ? (a.tech_reply === 'absage_wunsch' ? `<p class="cw-pend big-pend">⏳ Absage beantragt – ${esc(CFG.senderName)} entscheidet</p>` : `<button class="big no" data-cancelreq="${esc(s.key)}">Absage beantragen</button>`) : ''}
      ${isOffer ? (meIn ? `<button class="big ghost" data-oint="off">Meldung zurückziehen</button>` : `<button class="big yes" data-oint="on">🙋 Ich hätte Zeit</button>`) : ''}
    </div>
  </div></div>`;
  const old_ = $('#sheet'); if (old_) old_.remove();
  document.body.insertAdjacentHTML('beforeend', html);
  document.body.classList.add('noscroll');
  const box = $('#sheet');
  const close = () => { box.remove(); document.body.classList.remove('noscroll'); document.removeEventListener('keydown', esc_); S.sheetSlot = null; if (dataSig() !== S.sig) paint(); };
  const esc_ = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc_);
  box.onclick = (e) => { if (e.target === box) close(); };
  box.querySelector('[data-close]').onclick = close;
  box.querySelectorAll('[data-jump]').forEach((b) => (b.onclick = () => openJob(b.dataset.jump)));
  box.querySelectorAll('[data-chgack]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.chgack; const c = chgOf(k); if (!c) return;
    const ack = chgAck(); ack[k] = c.at; ls.set('kom27-chg-ack', ack);
    const h = b.closest('.hint'); if (h) h.remove(); paint();
  }));
  wireNotes(box, s);
  wireAlarms(box, s);
  box.querySelectorAll('[data-chk]').forEach((c) => (c.onchange = () => {
    const id = c.dataset.chk, on = c.checked, sc = doneScope(s), who = myShortName();
    const before = (S.done || []).slice();
    S.done = (S.done || []).filter((x) => !(x.scope === sc && x.item_id === id)); if (on) S.done.push({ scope: sc, item_id: id, done_by: who, done_at: nowISO() });
    c.closest('li').classList.toggle('done', on);
    if (on && window.KOM27Fun && [...box.querySelectorAll('[data-chk]')].every((x) => x.checked)) KOM27Fun.konfetti(); // alles aufgebaut
    const sp = c.closest('label').querySelector('span'); const ex = sp.querySelector('.eq-by'); if (ex) ex.remove(); if (on && who) sp.insertAdjacentHTML('beforeend', `<em class="eq-by">✓ ${esc(who)}</em>`);
    doneWarteSetzen(sc, id, on, who);
    store.setDone(sc, id, on, who)
      .then(() => doneWarteWeg(sc, id))
      .catch((x) => { doneWarteWeg(sc, id); S.done = before; c.checked = !on; c.closest('li').classList.toggle('done', !on); toast('Abhaken hat nicht geklappt – bitte nochmal'); });
  }));
  // Aufbauliste bearbeiten
  const reo = () => { const sc = (box.querySelector('.sheet') || {}).scrollTop || 0; openJob(s); const nb = document.querySelector('#sheet .sheet'); if (nb) nb.scrollTop = sc; };
  const eb = box.querySelector('[data-eedit]'); if (eb) eb.onclick = () => { S.equipEdit = S.equipEdit === s.key ? null : s.key; reo(); };
  const saveEd = async (mut) => {
    const cur = (S.edits || {})[s.key] || { removed: [], added: [] };
    const nx = { slot_key: s.key, removed: [...(cur.removed || [])], added: [...(cur.added || [])] }; mut(nx);
    const prev = (S.edits || {})[s.key]; S.edits = Object.assign({}, S.edits, { [s.key]: Object.assign({}, cur, nx) }); reo();
    try { await store.saveEdit(nx); } catch (e) { S.edits = Object.assign({}, S.edits, { [s.key]: prev }); toast('Speichern ging nicht: ' + (e.message || e)); reo(); }
  };
  box.querySelectorAll('[data-erm]').forEach((b) => (b.onclick = () => { const id = b.dataset.erm; saveEd((nx) => { if (id[0] === '+') nx.added = nx.added.filter((a) => '+' + a.id !== id); else nx.removed = [...new Set([...nx.removed, id])]; }); }));
  box.querySelectorAll('[data-eun]').forEach((b) => (b.onclick = () => { const id = b.dataset.eun; saveEd((nx) => (nx.removed = nx.removed.filter((x) => x !== id))); }));
  box.querySelectorAll('[data-eadd]').forEach((b) => {
    const room0 = b.dataset.eadd; const inp = b.parentElement.querySelector('[data-enew]');
    const add = () => { const t = (inp.value || '').trim(); if (!t) return inp.focus(); let room = room0 === '__new' ? ((b.parentElement.querySelector('[data-eroom]') || {}).value || '').trim() : room0; if (room === 'Allgemein') room = '';
      saveEd((nx) => nx.added.push({ id: uid().replace(/-/g, '').slice(0, 10), room, t, by: (myTech() || {}).name || (S.admin ? CFG.senderName : '') })); };
    b.onclick = add; inp.onkeydown = (e) => { if (e.key === 'Enter') add(); };
  });
  const ics = box.querySelector('[data-ics]'); if (ics) ics.onclick = () => icsFor([s], myTech() || { name: 'KOM27' });
  box.querySelectorAll('[data-oint]').forEach((b) => (b.onclick = () => { close(); if (window.__interest) window.__interest([s.key], b.dataset.oint === 'on'); }));
  box.querySelectorAll('[data-ans]').forEach((b) => (b.onclick = async () => {
    let note = '';
    if (b.dataset.ans === 'abgesagt') { const r = prompt('Kurzer Grund (optional):', ''); if (r === null) return; note = r.trim(); }
    close(); if (window.__answer) window.__answer([s.key], b.dataset.ans, note);
  }));
}

/* ---------------- Arbeitszeiten ---------------- */
const toH = (x) => { const m = /(\d{1,2})[:.](\d{2})/.exec(x || ''); return m ? +m[1] + m[2] / 60 : null; };
const legalBreak = (h) => (h > 9 ? 45 : h > 6 ? 30 : 0); // Pause nach ArbZG in Minuten
function planHours(s) { const p = parseSpan(s.zeit); if (!p) return 0; const g = p[1] - p[0]; return g - legalBreak(g) / 60; }
function actualHours(a) { if (!a || !a.actual_start) return null; const st = toH(a.actual_start); let en = toH(a.actual_end); if (st === null || en === null) return null; if (en <= st) en += 24; return Math.max(0, en - st - (a.break_min || 0) / 60); }
const fmtH = (h) => (Math.round(h * 100) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' h';
const eur = (n) => (Math.round((n || 0) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const planFrom = (s) => { const m = /(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})/.exec(s.zeit || ''); return m ? [pad(+m[1]) + ':' + m[2], pad(+m[3]) + ':' + m[4]] : ['', '']; };
function timeForm(s, a) {
  const [ps, pe] = planFrom(s); const st = a.actual_start || ps; const en = a.actual_end || pe;
  const g = (() => { const x = toH(st); let y = toH(en); if (x === null || y === null) return 0; if (y <= x) y += 24; return y - x; })();
  const brk = a.break_min ?? legalBreak(g);
  return `<div class="tform" data-tk="${esc(s.key)}">
    <div class="tf-row"><label>Beginn<input type="time" data-f="st" value="${esc(st)}"></label><label>Ende<input type="time" data-f="en" value="${esc(en)}"></label>
      <label>Pause<select data-f="br">${[0, 15, 30, 45, 60, 90].map((v) => `<option value="${v}" ${v === brk ? 'selected' : ''}>${v} min</option>`).join('')}</select></label></div>
    <input type="text" data-f="nt" placeholder="Anmerkung (optional), z. B. länger wegen Abbau" value="${esc(a.time_note || '')}">
    <div class="tf-foot"><span class="tf-sum"></span><button class="btn primary" data-tsave>Zeit bestätigen ✓</button></div></div>`;
}
function wireTimeForms(root, saveFn) {
  root.querySelectorAll('.tform').forEach((f) => {
    const v = (k) => f.querySelector(`[data-f="${k}"]`).value;
    const upd = () => { const h = actualHours({ actual_start: v('st'), actual_end: v('en'), break_min: +v('br') }); f.querySelector('.tf-sum').textContent = h === null ? '' : '= ' + fmtH(h) + ' Arbeitszeit'; };
    f.querySelectorAll('input,select').forEach((x) => (x.oninput = upd)); upd();
    f.querySelector('[data-tsave]').onclick = () => { if (!v('st') || !v('en')) return toast('Bitte Beginn und Ende eintragen.'); saveFn(f.dataset.tk, v('st'), v('en'), +v('br'), v('nt').trim()); };
  });
}

/* ---------------- Kalender-Abo ---------------- */
const calUrl = (t) => (!DEMO && t && t.cal_token && CFG.supabaseUrl ? `${CFG.supabaseUrl.replace(/\/$/, '')}/functions/v1/ics?t=${t.cal_token}` : '');
function calSheet(t, yes) {
  const url = calUrl(t); const web = url.replace(/^https?:/, 'webcal:');
  const html = `<div class="sheet-bg" id="sheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Kalender">
    <div class="sh-top"><button class="sh-x" data-close aria-label="Schließen">✕</button></div>
    <h2 style="margin:0 0 6px">📅 Einsätze im Kalender</h2>
    ${url ? `<p class="muted">Einmal abonnieren – danach erscheinen neue Einsätze, Zeitänderungen und Absagen automatisch in deinem Handy-Kalender. Anfragen stehen mit ❓ drin, bis sie zugesagt sind.</p>
      <div class="cal-opts">
        <a class="big yes" href="${esc(web)}">🍎 iPhone / Mac: Kalender abonnieren</a>
        <button class="big ghost" data-copy>🔗 Link kopieren (Google / Outlook)</button>
      </div>
      <details class="cal-help"><summary>So geht’s bei Google Kalender</summary><ol><li>Link oben kopieren</li><li>calendar.google.com am Computer öffnen → links „Weitere Kalender +“ → „Per URL“</li><li>Link einfügen → „Kalender hinzufügen“. Er erscheint danach auch in der Google-Kalender-App.</li></ol></details>
      <p class="muted small">Der Link ist persönlich – bitte nicht weitergeben. <button class="linkbtn danger" data-renew>Link erneuern</button> (der alte funktioniert dann nicht mehr)</p>` : `<p class="muted">Das Kalender-Abo ist bald verfügbar. Bis dahin kannst du deine Einsätze einmalig in den Kalender übernehmen.</p>`}
    <button class="big ghost" data-dl ${yes.length ? '' : 'disabled'}>⬇ Einmalig herunterladen (${yes.length} Einsätze)</button>
  </div></div>`;
  const old = $('#sheet'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', html); document.body.classList.add('noscroll');
  const box = $('#sheet'); const close = () => { box.remove(); document.body.classList.remove('noscroll'); };
  box.onclick = (e) => { if (e.target === box) close(); };
  box.querySelector('[data-close]').onclick = close;
  box.querySelector('[data-dl]').onclick = () => icsFor(yes, t);
  const cp = box.querySelector('[data-copy]');
  if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link kopiert ✓'); } catch (e) { prompt('Link kopieren:', url); } };
  const rn = box.querySelector('[data-renew]');
  if (rn) rn.onclick = async () => { if (!confirm('Neuen Link erstellen? Der alte Kalender-Link funktioniert dann nicht mehr – du musst neu abonnieren.')) return; try { t.cal_token = await store.newCalToken(); close(); calSheet(t, yes); toast('Neuer Link erstellt'); } catch (e) { toast(e.message); } };
}

/* ---------------- Druckansicht / PDF ---------------- */
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-mypdf]'); if (b && myTech()) printHours(b.dataset.mypdf, myTech().id); });
/* ---------------- Suche im Master (VA-Nummer, Raum, Name) ---------------- */
function searchPlan(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return [];
  const today = todayISO(); const out = [];
  allDays().forEach((d) => {
    if (d.free) return;
    const names = d.slots.map((x) => { const a = S.asg[x.key]; const t = a && a.tech_id ? techById(a.tech_id) : null; return t ? t.name : ''; }).filter(Boolean);
    const vas = [...new Set([...(d.vas || []), ...d.slots.map((x) => x.va || '')].filter(Boolean))];
    const rooms = roomsOf(d.info);
    const hay = [fmtDate(d.date), d.date, vas.join(' '), d.slots.map((x) => x.label || '').join(' '), d.info || '', names.join(' '), (d.kom || []).join(' ')].join(' ').toLowerCase();
    if (words.every((w) => hay.includes(w))) out.push({ date: d.date, vas, rooms, names, cancelled: d.cancelled, open: d.slots.filter((x) => ['leer', 'abgesagt'].includes(slotState(x))).length });
  });
  return out.sort((a, b) => (a.date < today) - (b.date < today) || (a.date < today ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))).slice(0, 25);
}
function wireSearch() {
  const inp = $('#mSearch'), res = $('#mSearchRes'); if (!inp || !res) return;
  const today = todayISO();
  const draw = () => { const q = inp.value.trim(); S.q = q; if (q.length < 2) { res.classList.add('hidden'); res.innerHTML = ''; return; }
    const l = searchPlan(q);
    res.innerHTML = l.length ? l.map((r) => `<button class="ms-row${r.date < today ? ' past' : ''}" data-msd="${r.date}"><span class="ms-d">${esc(fmtDate(r.date))}</span><span class="ms-m"><b>${esc(r.vas.join(' · ') || 'Einsatz')}${r.cancelled ? ' (abgesagt)' : ''}</b><small>${esc([r.rooms, r.names.join(', ') || (r.open ? '' : 'ohne PAM-Techniker')].filter(Boolean).join(' – '))}</small></span>${r.open ? `<span class="ms-o">${r.open} offen</span>` : ''}</button>`).join('') : `<div class="ms-none">Nichts gefunden für „${esc(q)}“. Du kannst nach VA-Nummer, Raum (z. B. Saal 3), Datum (12.11.) oder Techniker suchen.</div>`;
    res.classList.remove('hidden'); };
  inp.oninput = draw; inp.onfocus = draw;
  inp.onkeydown = (e) => { if (e.key === 'Escape') { inp.value = ''; draw(); inp.blur(); } if (e.key === 'Enter') { const f = res.querySelector('[data-msd]'); if (f) f.click(); } };
  res.onclick = (e) => { const b = e.target.closest('[data-msd]'); if (!b) return; const dt = b.dataset.msd;
    S.q = ''; S.month = dt.slice(0, 7); S.view = 'liste'; S.filter = 'alle'; S.tlWeek = undefined; if (dt < today) S.showPast = true; renderMaster();
    const el = document.getElementById('d-' + dt); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } };
  document.addEventListener('click', (e) => { if (!e.target.closest('.msearch')) { const r = $('#mSearchRes'); if (r) r.classList.add('hidden'); } });
}
function printDoc(title, body) {
  const w = window.open('', '_blank'); if (!w) return toast('Bitte Pop-ups für diese Seite erlauben.');
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
    body{font:12px/1.4 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#1c1f24;margin:18px}h1{font-size:18px;margin:0 0 2px}.sub{color:#69707c;margin:0 0 14px}
    table{width:100%;border-collapse:collapse;margin-bottom:14px}th,td{border-bottom:1px solid #dde1e7;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f2f4f7;font-size:11px;text-transform:uppercase;letter-spacing:.3px}
    tr.wk td{background:#f7f8fa;font-weight:700;color:#69707c}.st{font-size:11px;font-weight:600;border-radius:99px;padding:1px 6px;color:#fff;white-space:nowrap}
    .zugesagt{background:#16884a}.angefragt{background:#1f6feb}.geplant{background:#7a828f}.abgesagt{background:#d1342f}.leer{background:#c27c00}.r{text-align:right}.muted{color:#69707c}
    .bar{position:sticky;top:0;background:#fff;padding:8px 0;margin-bottom:8px;border-bottom:1px solid #dde1e7}.bar button{font-size:14px;padding:8px 14px;border-radius:8px;border:0;background:#1f5eff;color:#fff}
    @media print{.bar{display:none}body{margin:0}tr{break-inside:avoid}}</style></head><body>
    <div class="bar"><button onclick="window.print()">🖨 Drucken / als PDF sichern</button></div>${body}
    <p class="muted">Erstellt ${new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })} · KOM27 Einsatzplanung</p></body></html>`);
  w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
}
function printMonth(month) {
  const days = allDays().filter((d) => d.date.startsWith(month) && (d.slots.length || d.vas.length) && !d.free);
  let lastWk = null; let rows = '';
  days.forEach((d) => {
    const wk = isoWeek(d.date); if (wk !== lastWk) { rows += `<tr class="wk"><td colspan="6">KW ${wk}</td></tr>`; lastWk = wk; }
    const sl = d.slots.length ? d.slots : [null];
    sl.forEach((x, i) => { const a = x && S.asg[x.key]; const t = a && a.tech_id ? techById(a.tech_id) : null; const st = x ? slotState(x) : '';
      rows += `<tr><td>${i === 0 ? fmtDate(d.date) : ''}</td><td>${esc(x ? x.va || '' : [...new Set(d.vas)].join(', '))}${d.cancelled ? ' <b>(abgesagt)</b>' : ''}</td><td>${i === 0 ? esc(roomsOf(d.info)) : ''}</td><td>${esc(x ? x.zeit || '' : '')}</td><td>${t ? esc(t.name) + (hasMgr(t) ? ' <span class="muted">(' + esc(mgrLabel(t)) + ')</span>' : '') : x ? '–' : '<span class="muted">kein Techniker</span>'}</td><td>${x ? `<span class="st ${st}">${st === 'leer' ? 'offen' : ST_LABEL[st]}</span>` : ''}</td></tr>`; });
  });
  printDoc(`KOM27 Einsatzplan ${MON[+month.slice(5, 7) - 1]} ${month.slice(0, 4)}`, `<h1>Medientechnik KOM27 – Einsatzplan ${MON[+month.slice(5, 7) - 1]} ${month.slice(0, 4)}</h1><p class="sub">ÖPP Mauerstraße · Excel-Stand ${S.plan ? new Date(S.plan.importedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–'}</p>
    <table><thead><tr><th>Datum</th><th>Veranstaltung</th><th>Raum</th><th>Einsatzzeit</th><th>Techniker</th><th>Status</th></tr></thead><tbody>${rows || '<tr><td colspan="6">Keine Einsätze</td></tr>'}</tbody></table>`);
}
function printHours(month, only) {
  const sl = allSlots().filter((x) => x.date.startsWith(month) && S.asg[x.key] && S.asg[x.key].tech_id && (!only || S.asg[x.key].tech_id === only) && S.asg[x.key].status === 'zugesagt' && !x.day.cancelled).sort((a, b) => a.date.localeCompare(b.date));
  const per = {}; sl.forEach((x) => (per[S.asg[x.key].tech_id] = per[S.asg[x.key].tech_id] || []).push(x));
  const n = (h) => (h === null || h === undefined ? '–' : String(Math.round(h * 100) / 100).replace('.', ','));
  let tot = [0, 0]; let body = '';
  S.techs.filter((t) => per[t.id]).forEach((t) => {
    const l = per[t.id]; let p = 0; let ist = 0;
    const rows = l.map((x) => { const a = S.asg[x.key]; const ih = actualHours(a); p += planHours(x); ist += ih || 0;
      return `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.va || '')}</td><td>${esc(x.zeit || '')}</td><td>${a.actual_start ? esc(a.actual_start) + '–' + esc(a.actual_end) : '–'}</td><td class="r">${a.break_min ?? '–'}</td><td class="r">${n(planHours(x))}</td><td class="r"><b>${n(ih)}</b></td><td>${esc(a.time_note || '')}</td></tr>`; }).join('');
    tot = [tot[0] + p, tot[1] + ist];
    body += `<h2 style="font-size:14px;margin:12px 0 4px${body && !only ? ';break-before:page' : ''}">${esc(t.name)}${t.company ? ' <span class="muted">· ' + esc(t.company) + '</span>' : ''}</h2><table><thead><tr><th>Datum</th><th>VA</th><th>Plan</th><th>Ist</th><th class="r">Pause</th><th class="r">Plan h</th><th class="r">Ist h</th><th>Anmerkung</th></tr></thead>
      <tbody>${rows}<tr><td colspan="5"><b>Summe ${l.length} Einsätze</b></td><td class="r"><b>${n(p)}</b></td><td class="r"><b>${n(ist)}</b></td><td></td></tr></tbody></table>${only ? `<table style="margin-top:46px;border:0"><tr><td style="border:0;border-top:1px solid #1c1f24;width:45%">Datum, Unterschrift Techniker</td><td style="border:0;width:10%"></td><td style="border:0;border-top:1px solid #1c1f24;width:45%">Datum, Unterschrift ${esc(CFG.senderName)}</td></tr></table>` : ''}`;
  });
  const one = only ? techById(only) || myTech() : null;
  printDoc(`KOM27 Stunden ${MON[+month.slice(5, 7) - 1]} ${month.slice(0, 4)}${one ? ' ' + one.name : ''}`, `<h1>Medientechnik KOM27 – Stundenübersicht ${MON[+month.slice(5, 7) - 1]} ${month.slice(0, 4)}</h1><p class="sub">${sl.length} zugesagte Einsätze · Plan ${n(tot[0])} h · bestätigt ${n(tot[1])} h (Plan = Einsatzzeit abzüglich gesetzlicher Pause)</p>${body || '<p>Keine zugesagten Einsätze.</p>'}`);
}

/* ---------------- Projektleiter (Techniker mit eigenem Chef) ---------------- */
// Projektleiter: Monatskalender mit den Einsatzzeiten des eigenen Teams
function mgrCalHtml(team, today) {
  const ids = new Set(team.map((x) => x.id));
  const mon = S.mgrMonth || today.slice(0, 7);
  const first = mon + '-01'; const start = mondayOf(first);
  const dim = new Date(+mon.slice(0, 4), +mon.slice(5, 7), 0).getDate();
  const last = mon + '-' + pad(dim); const end = addDays(mondayOf(last), 6);
  const short = (z) => { const p = parseSpan(z); if (!p) return ''; const f = (x) => { const m = Math.round((x % 24) * 60); return pad(Math.floor(m / 60)) + (m % 60 ? ':' + pad(m % 60) : ''); }; return f(p[0]) + '–' + f(p[1]); };
  const byDay = {}; allSlots().forEach((s) => { const a = S.asg[s.key]; if (!a || !ids.has(a.tech_id) || a.status === 'abgesagt' || s.day.cancelled || s.date < start || s.date > end) return; (byDay[s.date] = byDay[s.date] || []).push({ s, a, t: techById(a.tech_id) }); });
  const multi = team.length > 1; const cells = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const wd = new Date(d + 'T12:00:00').getDay(); const out = d.slice(0, 7) !== mon;
    const list = (byDay[d] || []).sort((x, y) => (x.s.zeit || '').localeCompare(y.s.zeit || ''));
    const away = team.filter((t) => unavOf(t.id, d));
    cells.push(`<div class="mc-d ${out ? 'out' : ''} ${d === today ? 'today' : ''} ${wd === 0 || wd === 6 ? 'we' : ''}"><span class="mc-n">${+d.slice(8, 10)}</span>
      ${list.map((x) => `<button class="mc-e st-${x.a.status} ${x.a.tech_reply === 'absage_wunsch' ? 'wish' : ''}" data-open="${esc(x.s.key)}" title="${esc((x.t ? x.t.name : '') + ' · ' + (x.s.zeit || '') + ' · ' + (x.s.va || '') + ' · ' + ST_LABEL[x.a.status])}">${multi ? `<b>${esc(x.t ? x.t.name.split(' ')[0] : '?')}</b>` : ''}<span>${esc(short(x.s.zeit) || 'Zeit folgt')}</span></button>`).join('')}
      ${away.map((t) => `<span class="mc-away" title="${esc(t.name + ' kann nicht' + ((unavOf(t.id, d) || {}).note ? ': ' + unavOf(t.id, d).note : ''))}">⛔ ${multi ? esc(t.name.split(' ')[0]) : 'kann nicht'}</span>`).join('')}</div>`);
  }
  const months = [...new Set(allDays().map((d) => d.date.slice(0, 7)))].filter((m) => m >= today.slice(0, 7)).slice(0, 12);
  const sum = Object.values(byDay).flat().filter((x) => x.s.date.startsWith(mon));
  const hours = sum.filter((x) => x.a.status === 'zugesagt').reduce((h, x) => h + (planHours(x.s) || 0), 0);
  return `<section class="dpanel mcal" id="mgrCal">
    <div class="mc-head"><h2 class="sec">📅 Einsatzkalender deines Teams</h2>
      <div class="mc-nav"><button class="btn small" data-mcm="-1" aria-label="Vormonat">‹</button><b>${MON[+mon.slice(5, 7) - 1]} ${mon.slice(0, 4)}</b><button class="btn small" data-mcm="1" aria-label="Nächster Monat">›</button></div></div>
    <p class="sec-help">${sum.length} ${sum.length === 1 ? 'Einsatz' : 'Einsätze'} im ${MON[+mon.slice(5, 7) - 1]} · ${String(Math.round(hours * 10) / 10).replace('.', ',')} Std. zugesagt. Antippen = Details.</p>
    <div class="mc-grid"><div class="mc-wd">Mo</div><div class="mc-wd">Di</div><div class="mc-wd">Mi</div><div class="mc-wd">Do</div><div class="mc-wd">Fr</div><div class="mc-wd">Sa</div><div class="mc-wd">So</div>${cells.join('')}</div>
    <div class="legend"><span class="lg zugesagt"></span>zugesagt <span class="lg angefragt"></span>angefragt <span class="lg geplant"></span>geplant · ⛔ kann nicht</div>
  </section>`;
}

function renderManager(team, me) {
  document.body.classList.remove('is-master');
  S.mgrMode = true;
  const today = todayISO(); const ids = new Set(team.map((x) => x.id));
  $('#app').innerHTML = header() + `<main class="mine is-dash" id="main"></main>`;
  $('#logout').onclick = async () => { await store.signOut(); S.user = null; renderLogin(); };
  const m = $('#main');
  const sl = allSlots().filter((x) => x.date >= today && S.asg[x.key] && ids.has(S.asg[x.key].tech_id) && !x.day.cancelled).sort((a, b) => a.date.localeCompare(b.date));
  const st = (x) => S.asg[x.key].status;
  const groups = []; const gi = {};
  sl.filter((x) => st(x) === 'angefragt').forEach((x) => { const tid = S.asg[x.key].tech_id; const k = tid + '|' + (x.group || x.key); if (!(k in gi)) { gi[k] = groups.length; groups.push({ k, t: techById(tid), va: x.va, slots: [] }); } groups[gi[k]].slots.push(x); });
  const yes = sl.filter((x) => st(x) === 'zugesagt');
  const company = [...new Set(team.map((x) => x.company).filter(Boolean))].join(', ');
  const sig = (a) => (a.tech_reply === 'kann' ? '<span class="sig ok">👍 kann</span>' : a.tech_reply === 'kann_nicht' ? '<span class="sig no">✗ kann nicht</span>' : '<span class="sig">– noch keine Meldung</span>');
  const card = (g) => `<article class="job-card" data-mg="${esc(g.k)}">
      <div class="jc-head"><span class="jc-who">👤 ${esc(g.t ? g.t.name : '?')}</span>${g.slots.length > 1 ? `<span class="jc-badge">${g.slots.length} Tage</span>` : ''}</div>
      <div class="jc-where">${esc(g.va || 'Einsatz')} · KOM27 Mauerstraße${slotRoomsTxt(g.slots[0]) ? ' · ' + esc(slotRoomsTxt(g.slots[0])) : ''}</div>
      <div class="jc-days">${g.slots.map((x) => `<div class="jc-day" data-k="${esc(x.key)}">${dateBox(x.date)}<button class="jc-time jc-open" data-open="${esc(x.key)}"><b>${esc(niceTime(x.zeit))}</b><small>${sig(S.asg[x.key])}${S.asg[x.key].tech_reply_note ? ' „' + esc(S.asg[x.key].tech_reply_note) + '“' : ''}${unavOf(g.t.id, x.date) ? ' · ⛔ als „kann nicht“ eingetragen' : ''}</small><span class="jc-more">Details ›</span></button></div>`).join('')}</div>
      <div class="jc-actions"><button class="big yes" data-mok="${esc(g.slots.map((x) => x.key).join(','))}">✓ Zusagen${g.slots.length > 1 ? ' – alle Tage' : ''}</button><button class="big no" data-mno="${esc(g.slots.map((x) => x.key).join(','))}">✗ Absagen</button></div>
    </article>`;
  const ranges = team.map((x) => ({ t: x, r: unavRanges(x.id, today) }));
  const nAbs = ranges.reduce((n, x) => n + x.r.length, 0);
  const clash = (tid, days) => allSlots().filter((x) => days.includes(x.date) && S.asg[x.key] && S.asg[x.key].tech_id === tid && ['angefragt', 'zugesagt'].includes(S.asg[x.key].status));
  const span = (x) => (x.from === x.to ? fmtDate(x.from) : `${fmtDate(x.from)} – ${fmtDate(x.to)}`);
  const absList = ranges.map(({ t, r }) => `<div class="ab-t"><div class="ab-h"><b>${esc(t.name)}</b><span>${r.length ? r.reduce((n, x) => n + x.days.length, 0) + ' Tag' + (r.reduce((n, x) => n + x.days.length, 0) > 1 ? 'e' : '') + ' abwesend' : 'keine Abwesenheit'}</span></div>
      ${r.map((x) => { const c = clash(t.id, x.days); return `<div class="ab-r"><div><b>${esc(span(x))}</b><small>${x.days.length} Tag${x.days.length > 1 ? 'e' : ''}${x.note ? ' · ' + esc(x.note) : ''}</small>${c.length ? `<small class="ab-warn">⚠ eingeteilt am ${esc(c.map((y) => fmtDate(y.date)).join(', '))}</small>` : ''}</div><button class="ab-del" data-mdel="${t.id}|${x.days.join(',')}" aria-label="Abwesenheit löschen" title="löschen">✕</button></div>`; }).join('')}</div>`).join('');
  m.innerHTML = `
    <section class="hello hi-line hi-mgr">
      <h1>Freigaben für dein Team</h1>
      <p>KOM27 Mauerstraße · Medientechnik${company ? ' · ' + esc(company) : ''}</p>
      <div id="pushBox"></div>
      <div class="sumrow">
        <a href="#openSec" class="sumbox ${groups.length ? 'warn' : ''}"><b>${sl.filter((x) => st(x) === 'angefragt').length}</b><span>Anfragen warten auf Freigabe</span></a>
        <div class="sumbox ok"><b>${yes.length}</b><span>zugesagte Einsätze</span></div>
        <a href="#absSec" class="sumbox"><b>${nAbs}</b><span>${nAbs === 1 ? 'Abwesenheit' : 'Abwesenheiten'} eingetragen</span></a>
      </div>
    </section>
    ${me ? `<button class="big ghost" id="toMe">🙋 Zu meinen eigenen Einsätzen</button>` : ''}
    <div class="dash"><div class="dash-main">
    ${groups.length ? `<h2 class="sec" id="openSec">Bitte freigeben <span class="sec-n">${groups.reduce((n, g) => n + g.slots.length, 0)}</span></h2><p class="sec-help">Deine Techniker sehen die Anfragen auch und melden, ob sie könnten. Die verbindliche Zusage gibst du.</p>${groups.map(card).join('')}` : `<div class="allgood" id="openSec">✓ Keine offenen Anfragen<small>Neue Anfragen bekommst du per Push oder E-Mail.</small></div>`}
    ${mgrCalHtml(team, today)}
    </div><aside class="dash-side">
    <section class="dpanel abs" id="absSec">
      <h2 class="sec">⛔ Abwesenheiten im Team</h2>
      <p class="sec-help">An diesen Tagen wird niemand aus deinem Team eingeplant.</p>
      <div class="ab-list">${absList}</div>
      <details class="ab-add" ${S.absOpen ? 'open' : ''}><summary>＋ Abwesenheit eintragen</summary>
        <div class="ab-form">
          <label class="f2">Techniker<select id="mT">${team.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>
          <label>Von<input type="date" id="mFrom" min="${today}"></label>
          <label>Bis<input type="date" id="mTo" min="${today}"></label>
          <label class="f2">Grund (optional)<input type="text" id="mNote" placeholder="z. B. anderes Projekt, Urlaub" maxlength="80"></label>
          <button class="big no solid f2" id="mAdd">⛔ Als „kann nicht“ eintragen</button>
        </div>
      </details>
    </section>
    ${yes.length ? `<section class="dpanel"><h2 class="sec">Kommende Einsätze deines Teams</h2><div class="mini-list">${yes.map((x) => `<div class="mini-line">${dateBox(x.date)}<button class="ml-txt jc-open" data-open="${esc(x.key)}"><b>${esc((techById(S.asg[x.key].tech_id) || {}).name || '')} · ${esc(niceTime(x.zeit))}</b><small>${esc(x.va || '')} · ${untilTxt(x.date)}</small><span class="jc-more">Details ›</span></button>${S.asg[x.key].tech_reply === 'absage_wunsch' ? '<span class="cw-pend">⏳ Absage beantragt</span>' : `<button class="linkbtn danger" data-cancelreq="${esc(x.key)}">Absage beantragen</button>`}</div>`).join('')}</div></section>` : ''}
    </aside></div>
    <p class="note center">Fragen? ${esc(CFG.senderName)} erreichst du über die Anfrage-Mail.</p>${legalFoot()}`;
  const ad = m.querySelector('.ab-add'); if (ad) ad.ontoggle = () => (S.absOpen = ad.open);
  const decide = async (keys, status, note) => {
    const prev = keys.map((k) => S.asg[k]); const t = techById(S.asg[keys[0]].tech_id);
    const ok = await optimistic(() => keys.forEach((k) => (S.asg[k] = Object.assign({}, S.asg[k], { status, note: note || '', updated_at: nowISO() }))),
      () => Promise.all(keys.map((k) => store.respond(S.user.email, k, status, note || ''))), '#openSec', () => keys.forEach((k, i) => (S.asg[k] = prev[i])));
    if (!ok) return;
    const dates = allSlots().filter((x) => keys.includes(x.key)).map((x) => fmtDate(x.date)).join(', ');
    notify('admins', [], `${t ? t.name : 'Techniker'}: ${status === 'zugesagt' ? 'zugesagt ✓' : 'abgesagt ✗'} (Projektleiter)`, dates + (note ? ' – „' + note + '“' : ''), 'mgr-' + (t ? t.id : ''));
    if (t) notify('techs', [t.id], status === 'zugesagt' ? 'Einsatz bestätigt ✓' : 'Einsatz abgesagt', `KOM27 ${dates}${status === 'zugesagt' ? ' – dein Projektleiter hat zugesagt.' : ''}`, 'mgr-t-' + t.id);
    if (status === 'abgesagt') { await offAfterDecline(t, keys, note); paint('#openSec'); }
    toast(status === 'zugesagt' ? 'Zusage gespeichert ✓' : 'Absage gespeichert');
  };
  window.__answer = (keys, status, note) => decide(keys, status, note);
  m.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openJob(b.dataset.open)));
  m.querySelectorAll('[data-mcm]').forEach((b) => (b.onclick = () => { const cur = S.mgrMonth || today.slice(0, 7); const d = new Date(+cur.slice(0, 4), +cur.slice(5, 7) - 1 + +b.dataset.mcm, 1); S.mgrMonth = d.getFullYear() + '-' + pad(d.getMonth() + 1); paint('#mgrCal'); }));
  m.querySelectorAll('[data-mok]').forEach((b) => (b.onclick = () => decide(b.dataset.mok.split(','), 'zugesagt')));
  m.querySelectorAll('[data-mno]').forEach((b) => (b.onclick = () => { const r = prompt('Kurzer Grund (optional):', ''); if (r === null) return; decide(b.dataset.mno.split(','), 'abgesagt', r.trim()); }));
  if ($('#toMe')) $('#toMe').onclick = () => { S.view2 = 'me'; S.mgrMode = false; paint(); window.scrollTo(0, 0); };
  $('#mFrom').oninput = (e) => { if (!$('#mTo').value || $('#mTo').value < e.target.value) $('#mTo').value = e.target.value; };
  $('#mAdd').onclick = async () => {
    const tid = $('#mT').value; const from = $('#mFrom').value; const to = $('#mTo').value || from; const note = $('#mNote').value.trim();
    if (!from) return toast('Bitte ein Startdatum wählen.'); if (to < from) return toast('„Bis“ liegt vor „Von“.');
    const days = daysBetween(from, to); if (days.length > 120) return toast('Bitte höchstens 120 Tage auf einmal.');
    const clashM = allSlots().filter((x) => days.includes(x.date) && S.asg[x.key] && S.asg[x.key].tech_id === tid && S.asg[x.key].status === 'zugesagt');
    if (clashM.length && !confirm(`${(techById(tid) || {}).name} hat in diesem Zeitraum ${clashM.length === 1 ? 'einen zugesagten Einsatz' : clashM.length + ' zugesagte Einsätze'}.\n\nTrotzdem eintragen? Dann geht automatisch ein Absage-Wunsch an ${CFG.senderName}.`)) return;
    const prev = S.unav; S.absOpen = false;
    const ok = await optimistic(() => { const set = new Set(days); S.unav = S.unav.filter((u) => !(u.tech_id === tid && set.has(u.day))).concat(days.map((day) => ({ tech_id: tid, day, note, created_at: nowISO(), confirmed: !!S.admin || unavAuto(tid, day) }))); },
      async () => { await store.setUnavMany(tid, days, note, !!S.admin); if (DEMO && !S.admin) for (const day of days) if (unavAuto(tid, day)) await DemoStore.confirmUnav(tid, [day]); }, null, () => (S.unav = prev));
    if (ok && clashM.length) { await autoCancelReq(techById(tid), clashM, note); paint(); }
    if (ok) { notify('admins', [], `${(techById(tid) || {}).name || 'Techniker'} kann nicht`, `${shortDate(from)}${from !== to ? ' – ' + shortDate(to) : ''}${note ? ' (' + note + ')' : ''} · eingetragen vom Projektleiter`, 'unav-' + tid); toast('Eingetragen'); }
  };
  m.querySelectorAll('[data-mdel]').forEach((b) => (b.onclick = () => {
    const [tid, list] = b.dataset.mdel.split('|'); const days = list.split(','); const set = new Set(days); const prev = S.unav;
    optimistic(() => (S.unav = S.unav.filter((u) => !(u.tech_id === tid && set.has(u.day)))), () => store.clearUnavMany(tid, days), null, () => (S.unav = prev));
  }));
  fillPushBox(false);
}

/* ---------------- Heute-Karte für Techniker ---------------- */
function roomsOfSlot(s) { return slotRooms(s); }
// Kein Einsatz heute/morgen: kleine Karte mit dem nächsten zugesagten Termin
function nextCard(t) {
  const today = todayISO();
  const s = slotsOfTech(t.id, addDays(today, 1)).filter((x) => x.date > today && S.asg[x.key].status === 'zugesagt' && !x.day.cancelled).sort((a, b) => (a.date + (a.zeit || '')).localeCompare(b.date + (b.zeit || '')))[0];
  if (!s) return '';
  const det = s.det || {};
  return `<button class="tnext" data-open="${esc(s.key)}">
    <span class="tn-lbl">Nächster Einsatz · ${esc(untilTxt(s.date))}</span>
    <span class="tn-time">${esc(fmtDate(s.date))} · ${esc(niceTime(s.zeit))}${chgChip(s.key)}</span>
    <span class="tn-where">📍 ${esc(slotRoomsTxt(s) || 'KOM27')}${(det.vazeit || s.day.vazeit) ? ' · Veranstaltung ' + esc(det.vazeit || s.day.vazeit) : ''}</span>
    <span class="jc-more">Details ›</span>
  </button>`;
}
function todayCard(t) {
  const today = todayISO(); const tom = addDays(today, 1);
  const on = (d) => slotsOfTech(t.id, d).filter((s) => s.date === d && S.asg[s.key].status === 'zugesagt' && !s.day.cancelled);
  const now = new Date(); const h = now.getHours() + now.getMinutes() / 60;
  let list = on(today); let which = 'heute';
  const endToday = list.length ? (parseSpan(list[list.length - 1].zeit) || [0, 24])[1] : 0;
  if ((!list.length && now.getHours() >= 14) || (list.length && h > endToday + 1)) { const l2 = on(tom); if (l2.length) { list = l2; which = 'morgen'; } else if (!list.length) return ''; }
  if (!list.length) return '';
  const s = list[0]; const det = s.det || {}; const span = parseSpan(s.zeit);
  const hm2 = (x) => { const m = Math.round((x % 24) * 60); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  const dur = (x) => { const m = Math.max(0, Math.round(x * 60)); return m >= 60 ? Math.floor(m / 60) + ' Std.' + (m % 60 ? ' ' + (m % 60) + ' Min.' : '') : m + ' Min.'; };
  let state = '', cls = '';
  if (which === 'morgen') state = 'Morgen' + (span ? ' ab ' + hm2(span[0]) + ' Uhr' : '');
  else if (!span) state = 'Heute';
  else if (h < span[0]) { state = 'Beginnt in ' + dur(span[0] - h); cls = h > span[0] - 1.5 ? 'tc-soon' : ''; }
  else if (h < span[1]) { state = 'Läuft · noch bis ' + hm2(span[1]) + ' Uhr'; cls = 'tc-live'; }
  else { state = 'Geschafft 👍'; cls = 'tc-done'; }
  const rooms = roomsOfSlot(s);
  const items = equipList(s);
  const chkItems = items.filter((x) => !x.note); // Anmerkungen sind keine abhakbaren Punkte
  const dn = doneOf(s);
  const nDone = chkItems.filter((x) => dn.has(x.id)).length;
  const hints = items.filter((i) => /probe|achtung|wichtig|signal|!/i.test(i.t) && i.t.length < 90).slice(0, 3);
  const coll = colleaguesOf(s).filter((c) => c.status === 'zugesagt');
  const kom = s.day.kom || [];
  const needTime = which === 'heute' && cls === 'tc-done' && !S.asg[s.key].actual_start;
  return `<section class="tcard ${cls} tc-${which}">
    <div class="td-top"><span class="td-tag">${which === 'heute' ? 'HEUTE' : 'MORGEN'}</span><span class="td-state">${cls === 'tc-live' ? '<i class="pulse"></i>' : ''}${esc(state)}</span></div>
    <div class="td-time">${esc(niceTime(s.zeit))}${chgChip(s.key)}</div>
    ${chgOf(s.key) ? `<div class="td-hint chg">🕑 ${esc(chgOf(s.key).txt)}</div>` : ''}
    <div class="td-where">📍 ${esc(slotRoomsTxt(s) || 'KOM27')}${(det.vazeit || s.day.vazeit) ? ' · Veranstaltung ' + esc(det.vazeit || s.day.vazeit) : ''}${det.einlass ? ' · Einlass ' + esc(det.einlass) : ''}</div>
    ${hints.map((i) => `<div class="td-hint">⚠️ ${esc(i.t)}</div>`).join('')}
    <div class="td-people">${kom.length ? `<span>🏢 KOM27: <b>${esc(kom.join(', '))}</b></span>` : ''}${komWegTxt(s.day) ? `<span>🚫 <b>${esc(komWegTxt(s.day))}</b></span>` : ''}${coll.length ? `<span>👥 Mit dir: <b>${esc(coll.map((c) => c.name.split(' ')[0]).join(', '))}</b></span>` : ''}</div>
    <button class="big td-go" data-open="${esc(s.key)}">🛠 Aufbauliste & Details${chkItems.length ? ` <small>${nDone}/${chkItems.length} erledigt</small>` : ''}</button>
    <div class="td-more">
      ${needTime ? `<button class="td-link" data-gotime>⏱ Arbeitszeit eintragen</button>` : ''}
      <button class="td-link" data-gokb>📘 KOM27-Infos</button>
      <a class="td-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('KOM27 Mauerstraße Berlin')}" target="_blank" rel="noopener">🗺 Route</a>
      ${list.length > 1 ? `<button class="td-link" data-open="${esc(list[1].key)}">+ ${list.length - 1} weiterer Einsatz</button>` : ''}
    </div>
  </section>`;
}

/* ---------------- KOM27-Infos (gemeinsame Wissenssammlung) ---------------- */
const KB_CATS = [['bedienung', '⚙️', 'Einschalten & Bedienung'], ['zugang', '🔑', 'Zugänge & Logins'], ['raum', '📍', 'Räume & Wege'], ['kontakt', '☎️', 'Kontakte & Notfall'], ['sonst', '💡', 'Tipps & Sonstiges']];
const kbCat = (k) => KB_CATS.find((c) => c[0] === k) || KB_CATS[4];
const KB_DEMO = () => { const n = new Date().toISOString(); const e = (cat, title, body, extra) => Object.assign({ id: 'kb' + Math.random().toString(36).slice(2, 9), cat, title, body, login_user: '', login_pass: '', pinned: false, created_by: 'master@demo.de', created_at: n, updated_by: 'master@demo.de', updated_at: n }, extra || {});
  return [
    e('bedienung', 'LED-Wand Saal 2 einschalten (Beispiel)', '1. Am Touchpanel neben der Bühne „System an“ drücken\n2. ca. 2 Minuten warten, bis die Wand hochgefahren ist\n3. Quelle „HDMI Rednerpult“ wählen\n\nAusschalten immer über das Panel, nie am Hauptschalter!', { pinned: true }),
    e('bedienung', 'Mikrofone: Akkus laden (Beispiel)', 'Ladeschale steht im Technikraum, Regal links. Nach jeder VA alle Handsender zurück in die Schale – Akkus halten ca. 6 Std.'),
    e('zugang', 'Präsentations-Laptop (Beispiel)', 'Laptops liegen im Schrank im Technikraum.', { login_user: 'praesentation', login_pass: 'beispiel123' }),
    e('zugang', 'Gäste-WLAN (Beispiel)', 'Für Referentinnen und Referenten. Zugangsdaten stehen auch auf dem Aufsteller am Empfang.', { login_user: 'KOM27-Gast', login_pass: 'beispiel-wlan' }),
    e('raum', 'Technikraum & Lager (Beispiel)', 'Technikraum: 1. OG, hinter Saal 2 (Schlüssel am Empfang).\nKabel & Adapter: Kisten mit Beschriftung im Lager.'),
    e('kontakt', 'Haustechnik / Hausmeister (Beispiel)', 'Bei Strom, Licht, Klima: Haustechnik über den Empfang anrufen lassen.', { created_by: 'marcel@test.de', updated_by: 'basti@test.de', updated_at: new Date(Date.now() - 864e5).toISOString() }),
  ]; };
function linkify(t) { return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>'); }
const whoName = (email) => { if (!email) return '?'; const em = String(email).toLowerCase(); const t = S.techs.find((x) => (x.email || '').toLowerCase() === em); if (t) return t.name.split(' ')[0]; if (em === CFG.demoAdmin) return CFG.senderName; return em.split('@')[0]; };
function kbHtml() {
  const q = (S.kbQ || '').trim().toLowerCase(); const cat = S.kbCat || '';
  const all = (S.kb || []).slice();
  const hit = (e) => !q || [e.title, e.body, e.login_user, kbCat(e.cat)[2]].join(' ').toLowerCase().includes(q);
  const list = all.filter((e) => (!cat || e.cat === cat) && hit(e));
  const byCat = KB_CATS.map((c) => [c, list.filter((e) => e.cat === c[0]).sort((a, b) => (b.pinned - a.pinned) || a.title.localeCompare(b.title))]).filter(([, l]) => l.length);
  const when = (e) => fmtDate((e.updated_at || e.created_at || '').slice(0, 10));
  const card = (e) => `<details class="kb-card ${e.pinned ? 'pin' : ''}" data-kb="${esc(e.id)}" ${q || S.kbOpen === e.id ? 'open' : ''}>
      <summary><span class="kb-t">${e.pinned ? '📌 ' : ''}${esc(e.title)}</span>${e.login_user || e.login_pass ? '<span class="kb-key" title="mit Zugangsdaten">🔑</span>' : ''}</summary>
      <div class="kb-body">${linkify(e.body || '')}</div>
      ${e.login_user || e.login_pass ? `<div class="kb-login">
        ${e.login_user ? `<div><small>Benutzer</small><code>${esc(e.login_user)}</code><button class="btn small ic" data-copy="${esc(e.login_user)}" title="kopieren" aria-label="Benutzer kopieren">📋</button></div>` : ''}
        ${e.login_pass ? `<div><small>Passwort</small><code class="pw" data-pw="${esc(e.login_pass)}">••••••••</code><button class="btn small ic" data-reveal title="anzeigen" aria-label="Passwort anzeigen">👁</button><button class="btn small ic" data-copy="${esc(e.login_pass)}" title="kopieren" aria-label="Passwort kopieren">📋</button></div>` : ''}
      </div>` : ''}
      <div class="kb-foot"><span>${e.updated_by && e.updated_by !== e.created_by ? `von ${esc(whoName(e.created_by))} · zuletzt geändert ${esc(when(e))} von ${esc(whoName(e.updated_by))}` : `von ${esc(whoName(e.created_by))} · ${esc(when(e))}`}</span><button class="linkbtn" data-kbedit="${esc(e.id)}">✏️ bearbeiten</button></div>
    </details>`;
  return `<section class="kb">
    <div class="kb-head"><div><h1>📘 KOM27-Infos</h1><p class="muted">Wie man was einschaltet, Logins, Räume, Tipps – alle sehen das und können es ergänzen.</p></div>
      <button class="btn primary" id="kbNew">＋ Neuer Eintrag</button></div>
    <input type="search" id="kbQ" class="kb-q" placeholder="Suchen … z. B. LED-Wand, WLAN, Mikro" value="${esc(S.kbQ || '')}">
    <div class="chips kb-cats"><button class="chip ${!cat ? 'on' : ''}" data-kbcat="">Alle <b>${all.length}</b></button>${KB_CATS.map(([k, ic, l]) => { const n = all.filter((e) => e.cat === k).length; return n ? `<button class="chip ${cat === k ? 'on' : ''}" data-kbcat="${k}">${ic} ${esc(l)} <b>${n}</b></button>` : ''; }).join('')}</div>
    ${byCat.length ? byCat.map(([[, ic, l], es]) => `<h2 class="sec">${ic} ${esc(l)}</h2><div class="kb-list">${es.map(card).join('')}</div>`).join('') : `<div class="empty-msg">${q ? 'Nichts gefunden zu „' + esc(S.kbQ) + '“. Magst du es eintragen?' : 'Noch keine Einträge – fang einfach an!'}</div>`}
  </section>`;
}
function wireKb(m) {
  const q = m.querySelector('#kbQ');
  if (q) q.oninput = () => { S.kbQ = q.value; const pos = q.selectionStart; paint(); const n = document.querySelector('#kbQ'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
  m.querySelectorAll('[data-kbcat]').forEach((b) => (b.onclick = () => { S.kbCat = b.dataset.kbcat; paint(); }));
  const nb = m.querySelector('#kbNew'); if (nb) nb.onclick = () => kbEdit(null);
  m.querySelectorAll('[data-kbedit]').forEach((b) => (b.onclick = (ev) => { ev.preventDefault(); kbEdit(b.dataset.kbedit); }));
  m.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = async (ev) => { ev.preventDefault(); try { await navigator.clipboard.writeText(b.dataset.copy); toast('Kopiert ✓'); } catch (e) { toast('Kopieren nicht möglich – bitte von Hand markieren'); } }));
  m.querySelectorAll('[data-reveal]').forEach((b) => (b.onclick = (ev) => { ev.preventDefault(); const c = b.parentElement.querySelector('.pw'); const shown = c.textContent !== '••••••••'; c.textContent = shown ? '••••••••' : c.dataset.pw; b.textContent = shown ? '👁' : '🙈'; }));
  m.querySelectorAll('details.kb-card').forEach((d) => d.addEventListener('toggle', () => { if (d.open) S.kbOpen = d.dataset.kb; }));
}
function kbEdit(id) {
  const e = id ? (S.kb || []).find((x) => x.id === id) : null;
  const me = S.user.email; const t = myTech();
  const canDel = e && (S.admin || (e.created_by || '').toLowerCase() === me);
  const html = `<div class="sheet-bg" id="sheet"><div class="sheet kb-ed" role="dialog" aria-modal="true" aria-label="Eintrag bearbeiten">
    <div class="sh-top"><button class="sh-x" data-close aria-label="Schließen">✕</button><b>${e ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</b></div>
    <label>Bereich</label><select id="kbC">${KB_CATS.map(([k, ic, l]) => `<option value="${k}" ${(e ? e.cat : S.kbCat || 'bedienung') === k ? 'selected' : ''}>${ic} ${esc(l)}</option>`).join('')}</select>
    <label>Titel</label><input id="kbT" maxlength="120" placeholder="z. B. LED-Wand Saal 2 einschalten" value="${esc(e ? e.title : '')}">
    <label>Beschreibung</label><textarea id="kbB" rows="8" placeholder="Schritt für Schritt – so, dass es auch jemand versteht, der zum ersten Mal da ist.">${esc(e ? e.body : '')}</textarea>
    <details class="kb-logins" ${e && (e.login_user || e.login_pass) ? 'open' : ''}><summary>🔑 Zugangsdaten hinzufügen (optional)</summary>
      <div class="kb-row"><div><label>Benutzername</label><input id="kbU" autocomplete="off" value="${esc(e ? e.login_user || '' : '')}"></div><div><label>Passwort</label><input id="kbP" autocomplete="off" value="${esc(e ? e.login_pass || '' : '')}"></div></div>
      <p class="muted small">Sehen alle angemeldeten Techniker. Bitte nur dienstliche Zugänge fürs KOM27 eintragen – keine privaten Passwörter.</p></details>
    ${S.admin ? `<label class="chk"><input type="checkbox" id="kbPin" ${e && e.pinned ? 'checked' : ''}> 📌 oben anheften (wichtig)</label>` : ''}
    <label class="chk"><input type="checkbox" id="kbPush"> 📲 ${S.admin ? 'Alle Techniker' : CFG.senderName} per Push informieren</label>
    <div class="sh-actions"><button class="big yes" id="kbSave">Speichern</button><button class="big ghost" data-close>Abbrechen</button></div>
    ${canDel ? `<button class="linkbtn danger" id="kbDel">Eintrag löschen</button>` : ''}
  </div></div>`;
  document.body.insertAdjacentHTML('beforeend', html);
  const sh = $('#sheet'); const close = () => sh.remove();
  sh.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close)); sh.onclick = (ev) => { if (ev.target === sh) close(); };
  if (!e) setTimeout(() => $('#kbT') && $('#kbT').focus(), 50);
  $('#kbSave').onclick = async () => {
    const title = $('#kbT').value.trim(); if (!title) { $('#kbT').focus(); return toast('Bitte einen Titel eingeben'); }
    const now = nowISO();
    const row = Object.assign({}, e || { id: (crypto.randomUUID ? crypto.randomUUID() : 'kb' + Date.now()), created_by: me, created_at: now }, {
      cat: $('#kbC').value, title, body: $('#kbB').value.trim(), login_user: ($('#kbU').value || '').trim(), login_pass: ($('#kbP').value || '').trim(),
      pinned: S.admin ? $('#kbPin').checked : !!(e && e.pinned), updated_by: me, updated_at: now });
    const push = $('#kbPush').checked; close();
    const prev = S.kb;
    const ok = await optimistic(() => { S.kb = (S.kb || []).filter((x) => x.id !== row.id).concat([row]); S.kbOpen = row.id; }, () => store.saveKb(row), null, () => (S.kb = prev));
    if (!ok) return;
    toast(e ? 'Gespeichert ✓ – alle sehen die Änderung' : 'Eintrag angelegt ✓ – alle sehen ihn sofort');
    if (push) { const ids = S.techs.filter((x) => x.active !== false && x.email && (!t || x.id !== t.id)).map((x) => x.id); notify(S.admin ? 'techs' : 'admins', ids, '📘 KOM27-Infos: ' + title, (e ? 'Aktualisiert von ' : 'Neu von ') + whoName(me), 'kb-' + row.id); }
  };
  if ($('#kbDel')) $('#kbDel').onclick = async () => {
    if (!confirm(`„${e.title}“ wirklich löschen? Das betrifft alle.`)) return;
    close(); const prev = S.kb;
    if (await optimistic(() => (S.kb = (S.kb || []).filter((x) => x.id !== e.id)), () => store.deleteKb(e.id), null, () => (S.kb = prev))) toast('Gelöscht');
  };
}

/* ---------------- KOM27-Ansicht (Jens, Felix): alle Termine ansehen, nichts zusagen ---------------- */
const komOf = (key) => (S.komAsg || {})[key] || null;
// „externes Haus“ oder „interne Betreuung“ – steht so im VA-Kalender und ist für KOM27 wichtig
const betreuung = (d) => (d && d.extern ? { kl: 'extern', ic: '🏠', txt: d.extern } : d && d.intern ? { kl: 'intern', ic: '🏢', txt: d.intern } : null);
// Schwarz in der KOM27-Spalte heißt laut Excel-Legende „interner Block" – derjenige ist an dem Tag nicht da
function komWegTxt(d) {
  const l = (d && d.komWeg) || []; if (!l.length) return '';
  const note = (d && d.komWegNote) || {};
  return l.map((n) => n + (note[n] ? ' (' + note[n] + ')' : '')).join(', ') + (l.length === 1 ? ' ist nicht da' : ' sind nicht da');
}
function komWegChip(d) { return komWegTxt(d) ? `<span class="komweg" title="Schwarz in der KOM27-Excel: interner Block">🚫 ${esc(komWegTxt(d))}</span>` : ''; }
function betreuungTag(d) {
  const b = betreuung(d); if (!b) return '';
  return `<span class="btr ${b.kl}" title="So steht es im VA-Kalender">${b.ic} ${esc(b.txt)}</span>`;
}
// Alle Veranstaltungen eines Tages – auch die ohne PAM-Techniker
function vaListOf(d) {
  if (!d) return [];
  const ids = [...new Set([...(d.vas || []), ...(d.slots || []).map((s) => s.va).filter(Boolean)])];
  const parts = String(d.vazeit || '').split(' / ');
  // Steht in der Excel keine VA-Nummer, gibt es trotzdem eine Veranstaltung – sonst bliebe der Hausplan leer
  if (!ids.length && (d.slots || []).length) {
    const s0 = (d.slots || []).find((x) => x.det && (x.det.rooms || []).length) || d.slots[0];
    const own = (s0 && s0.det) || null;
    const ownInfo = own && (own.rooms || []).length ? own.rooms.map((r) => r[0] + ': ' + String(r[1] || '').replace(/\n/g, ' ')).join(' · ') : '';
    const info = ownInfo || d.info || '';
    return [{
      va: '', zeit: (own && own.vazeit) || d.vazeit || s0.zeit || '', pam: true, key: s0.key, info,
      rooms: own && (own.rooms || []).length ? [...new Set(own.rooms.map((r) => String(r[0] || '').trim()).filter(Boolean))] : roomsOf(info).split(', ').filter(Boolean),
    }];
  }
  return ids.map((va, i) => {
    const s = (d.slots || []).find((x) => x.va === va);
    const pt = (d.parts || []).find((x) => (x.vas || []).includes(va));
    // eigene Angaben der Veranstaltung (Räume, VA-Zeit) haben Vorrang vor den Angaben des ganzen Tages
    const own = (s && s.det) || (d.vaDet && d.vaDet[va]) || null;
    const ownInfo = own && (own.rooms || []).length ? own.rooms.map((r) => r[0] + ': ' + String(r[1] || '').replace(/\n/g, ' ')).join(' · ') : '';
    const zeit = (own && own.vazeit) || (pt && pt.vazeit && !pt.vazeit.includes(' / ') ? pt.vazeit : '') || (parts.length === ids.length ? parts[i] : parts.length === 1 ? parts[0] : '') || '';
    const info = ownInfo || (pt && (d.parts || []).length > 1 ? pt.info : d.info || '');
    const rooms = own && (own.rooms || []).length ? [...new Set(own.rooms.map((r) => String(r[0] || '').trim()).filter(Boolean))] : roomsOf(info).split(', ').filter(Boolean);
    return { va, zeit, pam: !!s, key: s ? s.key : null, info, rooms };
  });
}
// Details zu einer Veranstaltung ohne PAM-Techniker (KOM27-Ansicht)
function openVa(date, va) {
  const d = allDays().find((x) => x.date === date); if (!d) return;
  const x = vaListOf(d).find((y) => y.va === va) || { va, zeit: d.vazeit, info: d.info };
  const vd = (d.vaDet || {})[va];
  const rooms = vd && vd.rooms && vd.rooms.length ? vd.rooms : String(x.info || '').split(' · ').filter(Boolean).map((r) => { const i = r.indexOf(': '); return i > 0 ? [r.slice(0, i), r.slice(i + 2)] : ['', r]; });
  openJob({ key: 'va#' + date + '#' + va, date, day: Object.assign({}, d, { info: x.info || d.info }), va, label: (vd && vd.label) || va, zeit: (vd && vd.zeit) || '', nopam: true,
    note: 'Für diese Veranstaltung ist laut VA-Kalender kein PAM-Techniker angefordert.' + (betreuung(d) ? ' Eingetragen ist: ' + betreuung(d).txt + '.' : ''),
    det: { vazeit: (vd && vd.vazeit) || x.zeit || '', einlass: (vd && vd.einlass) || '', buch: (vd && vd.buch) || '', rooms, extras: (vd && vd.extras) || [] } });
}
// Feld unter „Heute im Haus“: Veranstaltungen ohne PAM-Techniker am selben Tag
function komNoPamCard() {
  const today = todayISO(); const tom = addDays(today, 1); const now = new Date();
  const hasSl = (dt) => allSlots().some((s) => s.date === dt && !s.day.cancelled);
  const hasVa = (dt) => allDays().some((d) => d.date === dt && !d.cancelled && (d.vas || []).length);
  // gleicher Tag wie die Karte „Heute/Morgen im Haus“
  let dt = today;
  if (!hasSl(today) && now.getHours() >= 14 && (hasSl(tom) || (!hasVa(today) && hasVa(tom)))) dt = tom;
  const d = allDays().find((x) => x.date === dt && !x.cancelled);
  if (!d || !d.slots.length) return ''; // ohne PAM-Einsatz zeigt die Karte darüber die Veranstaltungen schon
  const list = vaListOf(d).filter((x) => !x.pam);
  const w = dt === today ? 'Heute' : 'Morgen';
  return `<section class="dpanel nopam-card"><h2 class="sec">${w} ohne PAM-Techniker${list.length ? ` <span class="np-n">${list.length}</span>` : ''}</h2>
    ${betreuungTag(d)}
    ${list.length ? `<div class="np-list">${list.map((x) => `<button class="np-row" data-va="${d.date}|${esc(x.va)}"><span><b>${esc(x.va)}</b><small>${[roomsOf(x.info), x.zeit ? 'VA ' + niceTime(x.zeit) : ''].filter(Boolean).map(esc).join(' · ')}</small></span><span class="jc-more">Details ›</span></button>`).join('')}</div>`
      : `<p class="muted">✓ Alle Veranstaltungen ${w === 'Heute' ? 'heute' : 'morgen'} haben einen PAM-Techniker.</p>`}
  </section>`;
}
// Gong- und Recording-Zeiten des Tages – damit die Regie den Ablauf auf einen Blick hat
// erlaubt(datum): nur für Techniker gesetzt – sie sehen die Liste an ihren eigenen Einsatztagen
function komAlarmCard(erlaubt) {
  const ok = erlaubt || (() => true);
  const today = todayISO(); const tom = addDays(today, 1); const now = new Date();
  const ofDay = (dt) => (ok(dt) ? (S.alarms || []).filter((a) => a.scope.slice(0, 10) === dt) : []).sort((x, y) => x.at_time.localeCompare(y.at_time));
  let dt = today; let l = ofDay(today);
  if (!l.length && now.getHours() >= 14 && ofDay(tom).length) { dt = tom; l = ofDay(tom); }
  if (erlaubt && !ok(dt) && !(now.getHours() >= 14 && ok(tom))) return '';
  const w = dt === today ? 'Heute' : 'Morgen';
  const jetzt = now.getHours() * 60 + now.getMinutes();
  const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const naechste = dt === today ? l.find((a) => mins(a.at_time) >= jetzt) : l[0];
  return `<section class="dpanel alarm-card"><h2 class="sec">⏰ ${w}: Gong und Recording${l.length ? ` <span class="np-n">${l.length}</span>` : ''}</h2>
    ${l.length ? `<div class="ak-list">${l.map((a) => {
      const rest = dt === today ? mins(a.at_time) - jetzt : null;      // Minuten bis zur Uhrzeit
      const vorbei = rest != null && rest < -1;
      const istJetzt = rest != null && rest <= 0 && rest >= -1;        // genau jetzt – läuft nur 1 Minute nach
      const bald = rest != null && rest > 0 && rest <= Math.max(a.lead_min || 5, 1);
      const va = a.scope.slice(11);
      return `<div class="ak-row${vorbei ? ' vorbei' : ''}${bald ? ' bald' : ''}${istJetzt ? ' jetzt' : ''}">
        <span class="ak-t">${esc(a.at_time)}</span>
        <span class="ak-m"><b>${esc(a.label)}</b><small>${esc([va, a.auto ? 'aus der Excel' : a.author].filter(Boolean).join(' · '))}</small></span>
        <span class="ak-s">${istJetzt ? 'JETZT' : vorbei ? '✓' : rest == null ? '' : rest <= 60 ? 'in ' + rest + ' Min' : ''}</span></div>`;
    }).join('')}</div>
    <p class="muted small ak-foot">Mitteilung kommt vorher und noch einmal genau zur Uhrzeit.</p>`
    : `<p class="muted">${w} sind keine Gong- oder Recording-Zeiten eingetragen. Du trägst sie in der Veranstaltung unter „⏰ Erinnerungen" ein.</p>`}
  </section>`;
}
function komTodayCard() {
  const today = todayISO(); const tom = addDays(today, 1); const now = new Date();
  const daySl = (d) => allSlots().filter((s) => s.date === d && !s.day.cancelled);
  let which = 'heute'; let list = daySl(today);
  if (!list.length && now.getHours() >= 14) { list = daySl(tom); which = 'morgen'; }
  if (!list.length) {
    const dv = allDays().find((d) => d.date === today && !d.cancelled && (d.vas || []).length) || (now.getHours() >= 14 ? allDays().find((d) => d.date === tom && !d.cancelled && (d.vas || []).length) : null);
    if (!dv) return '';
    const w = dv.date === today ? 'heute' : 'morgen';
    return `<section class="tcard tc-${w}">
    <div class="td-top"><span class="td-tag">${w === 'heute' ? 'HEUTE IM HAUS' : 'MORGEN IM HAUS'}</span><span class="td-state">${esc(longDate(dv.date))}</span></div>
    <div class="td-where" style="margin-top:8px">📍 ${esc(roomsOf(dv.info) || 'KOM27')}</div>
    <div class="tk-list">${vaListOf(dv).map((x) => `<button class="tk-row" data-va="${dv.date}|${esc(x.va)}"><b>${esc(x.va)}</b><span>${x.zeit ? esc(niceTime(x.zeit)) : ''} ›</span></button>`).join('')}</div>
    <p class="td-note">Kein PAM-Techniker angefordert.${betreuung(dv) ? ' ' + betreuung(dv).ic + ' ' + esc(betreuung(dv).txt) : ''}</p>
    <div class="td-more"><button class="td-link" data-gokb>📘 KOM27-Infos</button></div>
  </section>`;
  }
  const d0 = list[0].day;
  const ppl = list.map((s) => { const k = komOf(s.key); return `<div class="tk-row"><b>${k ? esc(k.name.split(' ')[0]) : '❗ noch offen'}</b><span>${esc(niceTime(s.zeit))}${k && k.status === 'angefragt' ? ' · angefragt' : ''}</span></div>`; }).join('');
  return `<section class="tcard tc-${which} ${which === 'heute' ? '' : ''}">
    <div class="td-top"><span class="td-tag">${which === 'heute' ? 'HEUTE IM HAUS' : 'MORGEN IM HAUS'}</span><span class="td-state">${esc(longDate(d0.date))}</span></div>
    <div class="td-where" style="margin-top:8px">📍 ${esc(roomsOf(d0.info) || 'KOM27')}${d0.vazeit ? ' · VA ' + esc(d0.vazeit) : ''}</div>
    <div class="tk-list">${ppl}</div>
    <button class="big td-go" data-open="${esc(list[0].key)}">🛠 Aufbau & Details ansehen</button>
    <div class="td-more"><button class="td-link" data-gokb>📘 KOM27-Infos</button></div>
  </section>`;
}

/* ---------------- Hausplan (KOM27): Räume wie auf dem Touchpanel, farbig nach Belegung ---------------- */
const HP_ROOMS = ['Seminar 1', 'Seminar 2', 'Seminar 3', 'Saal 4', 'Saal 1', 'Foyer', 'Saal 3', 'Saal 2'];
function hpDay(dt) {
  const d = allDays().find((x) => x.date === dt);
  const now = new Date(); const isToday = dt === todayISO(); const h = now.getHours() + now.getMinutes() / 60;
  const byRoom = {};
  if (d && !d.cancelled) vaListOf(d).forEach((x) => {
    const s = (d.slots || []).find((y) => (y.va || '') === (x.va || ''));
    const own = (s && s.det) || (d.vaDet || {})[x.va] || {};
    const crewSl = x.pam ? (d.slots || []).filter((y) => (y.va || '') === (x.va || '')) : [];
    const who = crewSl.map((y) => komOf(y.key));
    // jeder Techniker mit seiner eigenen Einsatzzeit (z. B. Früh- und Spätschicht)
    const crew = crewSl.map((y) => { const k = komOf(y.key); return { name: k ? k.name.split(' ')[0] + (k.status === 'angefragt' ? ' ?' : '') : 'offen', st: k ? k.status : 'leer', zeit: parseSpan(y.zeit) }; });
    const names = who.filter(Boolean).map((k) => k.name.split(' ')[0] + (k.status === 'angefragt' ? ' ?' : ''));
    const st = !x.pam ? 'nopam' : who.length && who.every((k) => k && k.status === 'zugesagt') ? 'pam' : 'pam-open';
    const va = parseSpan(x.zeit), buch = parseSpan(own.buch || '') || va;
    // Einlass steht als einzelne Uhrzeit in der Excel; fehlt sie, zählen wir bis zum VA-Start herunter
    const uhr = (t) => { const m = /(\d{1,2})[:.](\d{2})/.exec(t || ''); return m ? +m[1] + m[2] / 60 : null; };
    const einlH = uhr(own.einlass);
    const cd = einlH != null ? { at: einlH, was: 'Einlass' } : va ? { at: va[0], was: 'VA-Start' } : null;
    const live = isToday && buch && h >= buch[0] && h < buch[1], soon = isToday && buch && h < buch[0] && buch[0] - h <= 1;
    const vaNow = isToday && va && h >= va[0] && h < va[1];
    const e = { x, st, names, crew, va, buch, cd, live, soon, vaNow, open: x.key ? `data-open="${esc(x.key)}"` : `data-va="${dt}|${esc(x.va)}"` };
    (x.rooms.length ? x.rooms : ['Raum ?']).forEach((r) => (byRoom[r] = byRoom[r] || []).push(e));
  });
  // zuerst, was gerade als Veranstaltung läuft, dann was gebucht ist, dann nach Uhrzeit
  const rank = (e) => (e.vaNow ? 0 : e.live ? 1 : 2);
  Object.values(byRoom).forEach((l) => l.sort((a, b) => rank(a) - rank(b) || ((a.va || a.buch || [99])[0] - (b.va || b.buch || [99])[0])));
  return { d, byRoom, isToday, h };
}
// Zählt die Einlass-Ampeln jede Minute herunter, ohne die ganze Ansicht neu zu bauen
// Winterdeko: Knopf erscheint nur in der Saison
function dekoBtn() {
  try {
    if (!window.KOM27Fun || !KOM27Fun.dekoSaison || !KOM27Fun.dekoSaison()) return '';
    const an = KOM27Fun.dekoAn();
    return `<button type="button" class="btn small deko-tg ${an ? '' : 'off'}" id="dekoTg" title="${an ? 'Winterdeko ausschalten' : 'Winterdeko einschalten'}" aria-label="Winterdeko">❄</button>`;
  } catch (e) { return ''; }
}
function hpTick() {
  document.querySelectorAll('.hp-cd[data-cd]').forEach((el) => {
    const min = Math.round((+el.dataset.cd - Date.now()) / 60000);
    if (min < -30) return el.remove();
    if (min <= 0) { el.className = 'hp-cd rot'; el.textContent = el.dataset.cdw + ' jetzt'; return; }
    el.className = 'hp-cd ' + (min <= 15 ? 'rot' : min <= 60 ? 'gelb' : 'gruen');
    el.textContent = el.dataset.cdw + ' in ' + (min >= 60 ? Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0') + ' Std' : min + ' Min');
  });
}
function hausplanHtml(today, seg) {
  const dt = S.hpDate || today; const { d, byRoom, isToday, h } = hpDay(dt);
  const hm = (x) => { const m = Math.round((x % 24) * 60); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  const stTxt = (e) => e.st === 'nopam' ? 'ohne PAM' : e.names.length ? e.names.join(', ') : 'PAM offen';
  // Symbole wie auf dem Raum-Panel
  const IC = {
    led: '<svg viewBox="0 0 40 30" class="hp-ic"><rect x="2" y="2" width="36" height="22" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.4"/><text x="20" y="17.5" text-anchor="middle" font-size="11" font-weight="700" font-family="Arial, sans-serif" fill="currentColor">LED</text><path d="M7 27.5h26" stroke="currentColor" stroke-width="2" stroke-dasharray="2 2"/></svg>',
    sem: '<svg viewBox="0 0 44 32" class="hp-ic"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="5" r="3"/><circle cx="22" cy="4" r="3"/><circle cx="33" cy="5" r="3"/><path d="M5 22v-7a3 3 0 0 1 6 0v3h5M39 22v-7a3 3 0 0 0-6 0v3h-5M16 18v-5a6 6 0 0 1 12 0v5"/><path d="M14 18h16v5H14zM8 22v7M36 22v7M18 23v6M26 23v6"/></g></svg>',
    srv: '<svg viewBox="0 0 40 32" class="hp-ic"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M28.5 3.5a7 7 0 0 0-6.6 9.3L6.6 28.2a2.7 2.7 0 0 0 3.8 3.8L25.7 16.7a7 7 0 0 0 8.8-9.1l-3.6 3.6-3.6-.9-.9-3.6z"/></g></svg>',
    foy: '<svg viewBox="0 0 40 32" class="hp-ic"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="5" r="3"/><circle cx="26" cy="5" r="3"/><path d="M5 30V14a5 5 0 0 1 10 0v6M21 30V14a5 5 0 0 1 10 0"/><path d="M17 20h14v10H17zM31 24h6"/></g></svg>',
  };
  // Einlass-Ampel: nur heute und nur, solange der Einlass noch bevorsteht. Läuft die Veranstaltung, bleibt alles wie gehabt.
  const cdHtml = (e) => {
    if (!isToday || !e.cd || e.vaNow || h >= e.cd.at + 0.5) return '';   // eine halbe Stunde nach Einlass ist die Ampel erledigt
    const ab = new Date(dt + 'T00:00:00'); ab.setMinutes(ab.getMinutes() + Math.round(e.cd.at * 60));
    return `<i class="hp-cd" data-cd="${ab.getTime()}" data-cdw="${esc(e.cd.was)}"></i>`;
  };
  const tile = (r, cls, ic) => {
    const l = byRoom[r] || []; const e = l[0]; const nx = l[1];
    const hs = (x) => { const m = Math.round((x % 24) * 60); return m % 60 ? hm(x) : String(Math.floor(m / 60)); }; // kurz: 10–19 statt 10:00–19:00
    const whoHtml = (e) => e.st === 'nopam' || !e.crew.length ? `<span class="hp-who">${esc(stTxt(e))}</span>`
      : e.crew.length === 1 && !e.crew[0].zeit ? `<span class="hp-who">${esc(e.crew[0].name)}</span>`
      : `<span class="hp-crew">${e.crew.map((c) => `<span class="hp-who c-${c.st}">${esc(c.name)}${c.zeit ? ` <em>${hs(c.zeit[0])}–${hs(c.zeit[1])}</em>` : ''}</span>`).join('')}</span>`;
    const inner = `<i class="hp-dot"></i>${IC[ic] || IC.led}<b class="hp-n">${esc(r)}</b>${e ? `${whoHtml(e)}<small>${e.va ? 'VA ' + hm(e.va[0]) + '–' + hm(e.va[1]) : esc(e.x.va || 'Veranstaltung')}${nx ? ` · danach ${nx.va ? hm(nx.va[0]) : ''}` : ''}</small>${e.live ? '<i class="hp-live">läuft</i>' : e.soon ? '<i class="hp-soon">gleich</i>' : ''}${cdHtml(e)}` : '<small class="hp-free">frei</small>'}`;
    return e ? `<button class="hp-t ${e.st} ${e.live ? 'hp-on' : ''} ${cls}" ${e.open} title="${esc(r + ' · ' + (e.x.va || 'Veranstaltung') + ' · ' + stTxt(e))}">${inner}</button>` : `<div class="hp-t free ${cls}">${inner}</div>`;
  };
  // „Service Haus 1“ steht in der Excel als eigene Spalte neben Felix und Jens. Dort steht kein Text,
  // sondern die Zelle ist grün – das heißt: an dem Tag betreut die Medientechnik KOM27 eine Veranstaltung.
  const hatHaus = !!(d && !d.cancelled && (d.haus || (d.kom || []).includes('Service Haus 1')));
  const srvTile = `<div class="hp-t ${hatHaus ? 'nopam' : 'free'}" title="${hatHaus ? 'Grün in der Excel-Spalte „Service Haus 1“ – die Medientechnik KOM27 betreut an dem Tag eine Veranstaltung' : 'An dem Tag ist „Service Haus 1“ in der Excel nicht grün'}"><i class="hp-dot"></i>${IC.srv}<b class="hp-n">Service Haus 1</b>${hatHaus ? `<small>Betreuung KOM27</small>` : '<small class="hp-free">nicht eingetragen</small>'}</div>`;
  const block = (r, c) => { const e = (byRoom[r] || [])[0]; return `<${e ? `button ${e.open}` : 'div'} class="hp-b ${c} ${e ? e.st : 'free'} ${e && e.live ? 'hp-on' : ''}" aria-label="${esc(r)}"></${e ? 'button' : 'div'}>`; };
  const others = Object.keys(byRoom).filter((r) => !HP_ROOMS.includes(r));
  const usedE = Object.values(byRoom).map((l) => l[0]);
  const nPam = usedE.filter((e) => e.st !== 'nopam').length, nNo = usedE.filter((e) => e.st === 'nopam').length;
  // Tagesablauf
  const used = [...HP_ROOMS, ...others].filter((r) => byRoom[r]);
  const all = used.flatMap((r) => byRoom[r]).filter((e) => e.buch);
  const a = all.length ? Math.max(0, Math.floor(Math.min(...all.map((e) => e.buch[0])))) : 8, b = all.length ? Math.min(24, Math.ceil(Math.max(...all.map((e) => e.buch[1])))) : 18;
  const pc = (x) => (((x - a) / Math.max(1, b - a)) * 100).toFixed(2);
  const lanesOf = (l) => { if (l._lanes) return l._lanes; const ends = []; l.filter((e) => e.buch).slice().sort((p, q) => p.buch[0] - q.buch[0]).forEach((e) => { let i = ends.findIndex((t) => t <= e.buch[0]); if (i < 0) i = Math.min(ends.length, 1); ends[i] = Math.max(ends[i] || 0, e.buch[1]); e.lane = i; }); return (l._lanes = Math.max(1, ends.length)); };
  const ticks = []; for (let t = a; t <= b; t += (b - a > 10 ? 2 : 1)) ticks.push(t);
  const gantt = used.length ? `<div class="hp-gantt"><h3>Tagesablauf</h3><div class="hg-ticks">${ticks.map((t) => `<i style="left:${pc(t)}%">${pad(t)}</i>`).join('')}</div>
    ${used.map((r) => `<div class="hg-row"><span class="hg-l">${esc(r)}</span><div class="hg-bar ${lanesOf(byRoom[r]) > 1 ? 'two' : ''}">${byRoom[r].filter((e) => e.buch).map((e) => `<button class="hg-e ${e.st} ${lanesOf(byRoom[r]) > 1 ? 'ln' + e.lane : ''}" ${e.open} style="left:${pc(e.buch[0])}%;width:${pc(e.buch[1]) - pc(e.buch[0])}%" title="${esc((e.x.va || 'Veranstaltung') + ' · gebucht ' + hm(e.buch[0]) + '–' + hm(e.buch[1]) + (e.va ? ' · VA ' + hm(e.va[0]) + '–' + hm(e.va[1]) : '') + ' · ' + stTxt(e))}">${e.va ? `<i class="hg-va" style="left:${((e.va[0] - e.buch[0]) / (e.buch[1] - e.buch[0]) * 100).toFixed(1)}%;width:${((e.va[1] - e.va[0]) / (e.buch[1] - e.buch[0]) * 100).toFixed(1)}%"></i>` : ''}<span>${esc(stTxt(e))}</span></button>`).join('')}${isToday && h > a && h < b ? `<i class="hg-now" style="left:${pc(h)}%"></i>` : ''}</div></div>`).join('')}
    <p class="hg-lgd"><span><i class="hg-k book"></i>Raum gebucht</span><span><i class="hg-k va"></i>Veranstaltung</span>${isToday ? '<span><i class="hg-k now"></i>jetzt</span>' : ''}</p></div>` : '';
  setTimeout(hpTick, 0);   // füllt die Ampeln, sobald die Kacheln im Dokument stehen
  const dd = new Date(dt + 'T12:00:00');
  return `<div class="kr hp"><div class="kr-nav"><button class="btn small" data-hpd="-1" aria-label="Vortag">‹</button><b>${dt === today ? 'Heute' : dt === addDays(today, 1) ? 'Morgen' : WD[dd.getDay()]}</b><span class="kr-range">${esc(longDate(dt))}</span><button class="btn small" data-hpd="1" aria-label="Nächster Tag">›</button>${dt !== today ? '<button class="btn small" data-hpd="0">Heute</button>' : ''}<span class="kr-sp"></span>${seg}</div>
    <div class="hp-panel">
      <div class="hp-head"><b>Konferenzzone</b><span>in Mauerstraße · ${esc(longDate(dt))}</span></div>
      <div class="hp-body">
        <div class="hp-sem">${tile('Seminar 1', '', 'sem')}${tile('Seminar 2', '', 'sem')}${tile('Seminar 3', '', 'sem')}</div>
        <div class="hp-mid">
          <div class="hp-plan">${block('Saal 4', 'b4')}${block('Saal 1', 'b1')}<div class="hp-lobby ${(byRoom.Foyer || []).length ? 'used' : ''}"></div>${block('Saal 3', 'b3')}${block('Saal 2', 'b2')}</div>
          ${tile('Saal 4', 's4', 'led')}${tile('Saal 1', 's1', 'led')}
          <div class="hp-sum"><span class="pam"><b>${nPam}</b><em><i class="hp-k pam"></i>mit PAM</em></span><span class="nopam"><b>${nNo}</b><em><i class="hp-k nopam"></i>ohne PAM</em></span></div>
          ${tile('Foyer', 'fo', 'foy')}${tile('Saal 3', 's3', 'led')}${tile('Saal 2', 's2', 'led')}
        </div>
        ${others.length ? `<div class="hp-sem hp-oth">${others.map((r) => tile(r, '', 'led')).join('')}</div>` : ''}
        <div class="hp-srvrow">${srvTile}</div>
        <div class="hp-foot"><small>Legende</small><span><i class="hp-k pam"></i>PAM zugesagt</span><span><i class="hp-k pam-open"></i>PAM offen</span><span><i class="hp-k nopam"></i>ohne PAM</span><span><i class="hp-k free"></i>frei</span></div>
      </div>
    </div>
    ${gantt}</div>`;
}
document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-hpd]'); if (!b) return; const n = +b.dataset.hpd; S.hpDate = n ? addDays(S.hpDate || todayISO(), n) : todayISO(); paint(); });
/* ---------------- Kiosk-Modus: Vollbild für den Monitor im Technikraum ---------------- */
const KI_ZEIT = 18000;        // so lange steht eine Ansicht
const KI_NEU = 300000;        // so oft werden die Daten neu geholt
let kiT = null, kiR = null, kiWake = null, kiHpAlt = null;
const whoOf = (key) => { const k = komOf(key); if (k) return k; const a = (S.asg || {})[key]; const t = a && a.tech_id ? techById(a.tech_id) : null; return t ? { name: t.name, status: a.status } : null; };
function kioskCrewHtml(today) {
  const d = allDays().find((x) => x.date === today);
  const sl = d && !d.cancelled ? (d.slots || []) : [];
  const leute = sl.map((x) => { const k = whoOf(x.key); return { name: k ? k.name : 'noch nicht besetzt', st: k ? k.status : 'leer', zeit: niceTime(x.zeit), va: x.va || '', rooms: roomsOf(d.info) }; });
  const kom = d ? d.kom || [] : [];
  return `<div class="ki-crew"><h2>Heute im Haus</h2>
    ${leute.length ? `<div class="ki-people">${leute.map((p) => `<div class="ki-p st-${p.st}"><b>${esc(p.name)}</b><span>${esc(p.zeit)}</span><small>${esc([p.va, p.rooms].filter(Boolean).join(' · ')) || '&nbsp;'}</small></div>`).join('')}</div>`
      : '<p class="ki-non">Heute ist kein PAM-Techniker eingeteilt.</p>'}
    ${kom.length ? `<p class="ki-kom">🏢 Vom KOM27 im Haus: <b>${esc(kom.join(', '))}</b></p>` : ''}
    ${komWegTxt(d) ? `<p class="ki-kom">🚫 Nicht da: <b>${esc(komWegTxt(d))}</b></p>` : ''}</div>`;
}
function kioskPaint() {
  const box = document.getElementById('kiosk'); if (!box) return;
  const t = todayISO();
  if (kiHpAlt === null) kiHpAlt = S.hpDate || null;
  S.hpDate = t;                                   // im Kiosk zählt immer der heutige Tag
  box.querySelector('.ki-body').innerHTML = '<div class="ki-stage">' + hausplanHtml(t, '') + kioskCrewHtml(t) + '</div>';
  box.querySelector('.ki-date').textContent = longDate(t);
  kiFit();
}
// Der Monitor im Technikraum ist mal 24 Zoll, mal ein altes Tablet: die Folie wird auf die Fläche gerechnet
function kiFit() {
  const body = document.querySelector('#kiosk .ki-body'); const st = body && body.querySelector('.ki-stage'); if (!st) return;
  st.style.transform = 'none'; st.style.width = body.clientWidth + 'px';
  const f = Math.max(.5, Math.min(1.6, body.clientHeight / Math.max(1, st.scrollHeight)));
  st.style.width = body.clientWidth / f + 'px';
  st.style.transform = 'scale(' + f.toFixed(3) + ')';
}
function kioskClock() { const c = document.querySelector('.ki-clock'); if (c) { const d = new Date(); c.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); } }
async function kioskStart() {
  if (document.getElementById('kiosk')) return;
  const box = document.createElement('div');
  box.className = 'kiosk'; box.id = 'kiosk'; box.dataset.slide = '0';
  box.innerHTML = `<div class="ki-head"><b>Medientechnik KOM27</b><span class="ki-date"></span><span class="ki-sp"></span><span class="ki-clock"></span><button class="btn small" id="kiOut">Beenden</button></div>
    <div class="ki-body"></div><div class="ki-dots">${[0, 1, 2].map((i) => `<i data-ki="${i}"></i>`).join('')}</div>`;
  document.body.appendChild(box); document.body.classList.add('kiosk-on');
  kioskPaint(); kioskClock();
  let n = 0;
  kiT = setInterval(() => { n = (n + 1) % 3; box.dataset.slide = String(n); kiFit(); kioskClock(); try { hpTick(); } catch (e) {} }, KI_ZEIT);
  kiR = setInterval(() => { (typeof reload === 'function' ? reload() : Promise.resolve()).then(kioskPaint).catch(() => kioskPaint()); }, KI_NEU);
  box.querySelector('#kiOut').onclick = kioskStop;
  box.querySelectorAll('[data-ki]').forEach((d) => (d.onclick = () => { n = +d.dataset.ki; box.dataset.slide = String(n); kiFit(); }));
  window.addEventListener('resize', kiFit);
  try { if (document.fullscreenEnabled && !document.fullscreenElement) await box.requestFullscreen(); } catch (e) { /* ohne Vollbild geht es auch */ }
  try { if (navigator.wakeLock) kiWake = await navigator.wakeLock.request('screen'); } catch (e) { /* Bildschirm darf dann schlafen */ }
}
function kioskStop() {
  clearInterval(kiT); clearInterval(kiR); kiT = kiR = null;
  try { if (kiWake) { kiWake.release(); kiWake = null; } } catch (e) {}
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  const box = document.getElementById('kiosk'); if (box) box.remove();
  document.body.classList.remove('kiosk-on');
  S.hpDate = kiHpAlt; kiHpAlt = null;
  if (location.hash === '#kiosk') history.replaceState(null, '', location.pathname);
  try { paint(); } catch (e) {}
}
document.addEventListener('click', (ev) => { if (ev.target.closest && ev.target.closest('#kioskGo')) kioskStart(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && document.getElementById('kiosk')) kioskStop(); });
// Der Bildschirm im Technikraum kann die Seite direkt mit #kiosk öffnen
window.addEventListener('hashchange', () => { if (location.hash === '#kiosk') kioskStart(); });

// Wochenraster für KOM27: Spalten = Tage, Zeilen = wer da ist
const mondayOf = (iso) => { const d = new Date(iso + 'T12:00:00'); return addDays(iso, -((d.getDay() + 6) % 7)); };
function komWeekGrid(today, seg) {
  const mon = S.komWeek || mondayOf(today);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const byDate = {}; allDays().forEach((d) => (byDate[d.date] = d));
  const sl = (dt) => ((byDate[dt] || {}).slots || []).filter(() => !(byDate[dt] || {}).cancelled);
  const names = [...new Set(dates.flatMap((dt) => sl(dt).map((s) => komOf(s.key)).filter(Boolean).map((k) => k.name)))].sort((a, b) => a.localeCompare(b, 'de'));
  const hasOpen = dates.some((dt) => sl(dt).some((s) => !komOf(s.key)));
  const hasKom = dates.some((dt) => ((byDate[dt] || {}).kom || []).length);
  const short = (z) => { const sp = parseSpan(z); if (!sp) return 'Zeit?'; const f = (x) => { const m = Math.round((x % 24) * 60); return pad(Math.floor(m / 60)) + (m % 60 ? ':' + pad(m % 60) : ''); }; return f(sp[0]) + '–' + f(sp[1]); };
  const chip = (s, st) => `<button class="kr-chip st-${st}" data-open="${esc(s.key)}" title="${esc((s.va || '') + ' · ' + (s.zeit || ''))}">${esc(short(s.zeit))}</button>`;
  const head = dates.map((dt) => { const d = byDate[dt]; const n = sl(dt).length; const ok = sl(dt).filter((s) => komOf(s.key)).length; const wd = new Date(dt + 'T12:00:00').getDay();
    return `<th class="${dt === today ? 'is-today' : ''} ${wd === 0 || wd === 6 ? 'we' : ''}"><span>${WD[wd]}</span><b>${dt.slice(8, 10)}.${dt.slice(5, 7)}.</b>${n ? `<i class="kr-need ${ok < n ? 'open' : ''}">${ok}/${n}</i>` : d && d.cancelled ? '<i class="kr-need">abgesagt</i>' : ''}</th>`; }).join('');
  const row = (label, cls, cell) => `<tr class="${cls}"><th>${label}</th>${dates.map((dt) => `<td class="${dt === today ? 'is-today' : ''}">${cell(dt)}</td>`).join('')}</tr>`;
  const hasVa = dates.some((dt) => byDate[dt] && !byDate[dt].cancelled && vaListOf(byDate[dt]).length);
  let rows = '';
  if (hasVa) rows += row('<span class="l-long">Veranstaltung</span><span class="l-short">VA</span>', 'kr-vas', (dt) => (byDate[dt] && !byDate[dt].cancelled ? vaListOf(byDate[dt]) : []).map((x) => `<${x.key ? `button data-open="${esc(x.key)}"` : `button data-va="${dt}|${esc(x.va)}"`} class="kr-va ${x.pam ? '' : 'nopam'}" title="${esc(x.va + (x.zeit ? ' · ' + x.zeit : '') + (x.pam ? '' : ' · ohne PAM-Techniker'))}"><b>${esc(x.va.replace(/^VA/, ''))}</b><small>${x.zeit ? esc(short(x.zeit)) : x.pam ? '' : 'ohne PAM'}</small></button>`).join(''));
  if (hasKom) rows += row('🏢 KOM27', 'kr-kom', (dt) => ((byDate[dt] || {}).kom || []).map((n) => `<span class="kr-kom-n">${esc(n.split(' ')[0])}</span>`).join(''));
  names.forEach((n) => (rows += row(esc(n), '', (dt) => sl(dt).filter((s) => komOf(s.key) && komOf(s.key).name === n).map((s) => chip(s, komOf(s.key).status)).join(''))));
  if (hasOpen) rows += row('❗ noch offen', 'kr-open', (dt) => sl(dt).filter((s) => !komOf(s.key)).map((s) => chip(s, 'leer')).join(''));
  // Handy: dieselbe Woche als senkrechte Tagesliste
  const agenda = `<div class="kw-days">${dates.map((dt) => {
    const d = byDate[dt]; const wd = new Date(dt + 'T12:00:00').getDay(); const sls = sl(dt); const vl = d && !d.cancelled ? vaListOf(d) : [];
    const n = sls.length; const ok = sls.filter((s) => komOf(s.key)).length;
    const ppl = sls.map((s) => { const k = komOf(s.key); return `<button class="kw-p st-${k ? k.status : 'leer'}" data-open="${esc(s.key)}"><b>${k ? esc(k.name.split(' ')[0]) : 'offen'}</b><small>${esc(short(s.zeit))}</small></button>`; }).join('');
    const vas = vl.filter((x) => !x.pam).map((x) => `<button class="kw-va" data-va="${dt}|${esc(x.va)}"><b>${esc(x.va.replace(/^VA/, ''))}</b><small>${x.zeit ? esc(short(x.zeit)) : ''} · ohne PAM</small></button>`).join('');
    const empty = !ppl && !vas;
    return `<div class="kw-day ${dt === today ? 'is-today' : ''} ${empty ? 'empty' : ''} ${wd === 0 || wd === 6 ? 'we' : ''}">
      <div class="kw-d"><span>${WD[wd]}</span><b>${dt.slice(8, 10)}</b></div>
      <div class="kw-b">${empty ? `<small class="muted">${d && d.cancelled ? 'abgesagt' : 'nichts geplant'}</small>` : `${ppl}${vas}`}
        ${!empty && d && roomsOf(d.info) ? `<small class="kw-r">📍 ${esc(roomsOf(d.info))}${(d.kom || []).length ? ' · 🏢 ' + esc(d.kom.join(', ')) : ''}</small>` : ''}</div>
      ${n ? `<i class="kr-need ${ok < n ? 'open' : ''}">${ok}/${n}</i>` : ''}
    </div>`; }).join('')}</div>`;
  // Räume: je Veranstaltung ein Block mit ihren Räumen und wer sie macht (PAM-Techniker oder ohne PAM)
  const roomCell = (dt) => {
    const d = byDate[dt]; if (!d || d.cancelled) return '';
    const ord = (r) => { const m = /^(Saal|Seminar|Foyer)\s*(\d*)/.exec(r); return m ? ['Saal', 'Seminar', 'Foyer'].indexOf(m[1]) * 100 + (+m[2] || 0) : 999; };
    return vaListOf(d).map((x) => {
      const rs = (x.rooms.length ? [...x.rooms] : ['Raum ?']).sort((p, q) => ord(p) - ord(q) || p.localeCompare(q, 'de'));
      const who = x.pam ? sl(dt).filter((s) => (s.va || '') === (x.va || '')).map((s) => komOf(s.key)) : [];
      const names = who.filter(Boolean).map((k) => k.name.split(' ')[0] + (k.status === 'angefragt' ? ' ?' : ''));
      const txt = !x.pam ? 'ohne PAM' : names.length ? names.join(', ') : 'PAM offen';
      const st = !x.pam ? 'nopam' : who.length && who.every((k) => k && k.status === 'zugesagt') ? 'pam' : 'pam-open';
      return `<button class="kr-room ${st}" ${x.key ? `data-open="${esc(x.key)}"` : `data-va="${dt}|${esc(x.va)}"`} title="${esc(rs.join(', ') + ' · ' + x.va + (x.zeit ? ' · VA ' + x.zeit : '') + ' · ' + (x.pam ? 'PAM: ' + (names.join(', ') || 'noch offen') : 'ohne PAM-Techniker'))}">${rs.map((r) => `<b>${esc(r)}</b>`).join('')}<small>${esc(txt)}</small></button>`;
    }).join('');
  };
  const rooms = `<tr class="kr-rooms"><th>Räume</th>${dates.map((dt) => `<td class="${dt === today ? 'is-today' : ''}">${roomCell(dt)}</td>`).join('')}</tr>`;
  return `<section class="kr">
    <div class="kr-nav"><button class="btn small" data-kw="-7" aria-label="Woche zurück">‹</button><b>KW ${isoWeek(mon)}</b><button class="btn small" data-kw="7" aria-label="Woche vor">›</button><span class="muted">${fmtDate(mon)} – ${fmtDate(addDays(mon, 6))}</span>${mon !== mondayOf(today) ? '<button class="linkbtn" data-kw="0">diese Woche</button>' : ''}<span class="kr-sp"></span>${seg || ''}</div>
    ${names.length || hasOpen || hasKom || hasVa ? `${agenda}<div class="kr-scroll"><table class="kr-grid"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}${rooms}</tbody></table></div>
    <div class="kr-lgd"><span><i class="lg zugesagt"></i>zugesagt</span><span><i class="lg angefragt"></i>angefragt</span><span><i class="lg leer"></i>noch offen</span><span><i class="lg nopam"></i>ohne PAM-Techniker</span><span class="muted">Räume: Name = PAM-Techniker, „?“ = angefragt</span><span class="muted">Antippen = Details</span></div>` : '<div class="empty-msg">In dieser Woche sind keine Veranstaltungen eingetragen.</div>'}
  </section>`;
}
const pvBar = () => (S.preview ? `<div class="pv-bar"><span>👁 <b>Vorschau:</b> So sehen Jens & Felix die App</span><button class="btn small" id="pvEnd">Zurück zum Master</button></div>` : '');
/* ---------------- Nachricht vom KOM27 an Techniker (Kopie an den Master) ---------------- */
async function komMsgLoad() {
  const K = S.komMsg || (S.komMsg = { to: 'heute', pick: new Set() });
  K.loading = true; K.err = '';
  try {
    if (DEMO || S.preview) {
      // Vorschau/Demo: wie die Server-Liste, aus den lokal vorhandenen Daten
      const src = S.preview ? { techs: S.techs, asg: S.asg } : DemoStore.d();
      const today = todayISO(), tom = addDays(today, 1);
      const off = new Set(allDays().filter((d) => d.cancelled).map((d) => d.date));
      const on = (day, id) => !off.has(day) && Object.values(src.asg || {}).some((a) => a.tech_id === id && a.slot_key.startsWith(day + '#') && ['zugesagt', 'angefragt'].includes(a.status));
      K.techs = (src.techs || []).filter((t) => t.active !== false && t.email).map((t) => ({ id: t.id, name: t.name, push: !!(S.pushEmails && S.pushEmails.has((t.email || '').toLowerCase())), heute: on(today, t.id), morgen: on(tom, t.id) })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    } else {
      const { data, error } = await store.sb.functions.invoke('notify', { body: { action: 'kom_list' } });
      if (error || !data || !data.techs) throw error || new Error('keine Daten');
      K.techs = data.techs;
    }
  } catch (e) { K.err = 'Die Liste der Techniker konnte nicht geladen werden. Bitte später nochmal versuchen.'; K.techs = null; }
  K.loading = false;
  if (S.techTab === 'msg') paint();
}
function komMsgList() {
  const K = S.komMsg || {}; const all = K.techs || [];
  return { alle: all, heute: all.filter((t) => t.heute), morgen: all.filter((t) => t.morgen), wahl: all.filter((t) => (K.pick || new Set()).has(t.id)) };
}
function komMsgHtml() {
  const K = S.komMsg || (S.komMsg = { to: 'heute', pick: new Set() });
  if (!K.techs && !K.loading && !K.err) { K.loading = true; setTimeout(komMsgLoad, 0); }
  const head = `<div class="card msgbox" id="komMsg"><h3>📲 Nachricht an die Techniker</h3><p class="note">Kommt als Mitteilung aufs Handy der Techniker. ${esc(CFG.senderName)} bekommt jede Nachricht als Kopie.</p>`;
  if (K.loading) return head + '<p class="muted">Lade Techniker …</p></div>';
  if (K.err) return head + `<p class="hint warn">${esc(K.err)}</p><div class="row"><button class="btn" id="kmRetry">Nochmal laden</button></div></div>`;
  const g = komMsgList(); const to = K.to || 'heute'; const list = g[to];
  const nPush = list.filter((t) => t.push).length;
  const opt = (k, l) => `<button class="chip ${to === k ? 'on' : ''}" data-kmto="${k}">${l}${k !== 'wahl' ? ` <b>${g[k].length}</b>` : ''}</button>`;
  return head + `<div class="chips">${opt('heute', 'Heute im Einsatz')}${opt('morgen', 'Morgen im Einsatz')}${opt('alle', 'Alle')}${opt('wahl', 'Auswählen …')}</div>
    ${to === 'wahl' ? pickListHtml(g.alle, K.pick, 'kmpick')
      : list.length ? `<p class="note km-who">${list.map((t) => esc(t.name) + (t.push ? '' : ' 🔕')).join(', ')}</p>` : ''}
    <input type="text" id="kmTitle" maxlength="60" placeholder="Betreff (optional)" value="${esc((K.draft || {}).title || '')}">
    <textarea id="kmBody" rows="4" maxlength="300" placeholder="Deine Nachricht, z. B. „Saal 2 ist schon offen, ihr könnt direkt hoch“">${esc((K.draft || {}).body || '')}</textarea>
    <div class="msg-foot"><span class="note">${list.length ? `🔔 aufs Handy bei <b>${nPush} von ${list.length}</b>${nPush < list.length ? ` – die anderen sehen es in der App unter Nachrichten` : ''}` : to === 'wahl' ? 'Bitte Techniker auswählen' : 'Niemand im Einsatz'}</span>
      <button class="btn primary" id="kmSend" ${list.length ? '' : 'disabled'}>📲 Senden</button></div>
    <p class="note km-sent">${K.last && !(S.msgs || []).length ? `Zuletzt gesendet: „${esc(K.last.body.slice(0, 60))}${K.last.body.length > 60 ? '…' : ''}“ an ${K.last.n} Techniker · ${esc(ago(K.last.at))}` : ''}</p>
  </div>`;
}
function wireKomMsg(m) {
  const K = S.komMsg;
  const keep = () => { const t = $('#kmTitle'), b = $('#kmBody'); if (t && b) K.draft = { title: t.value, body: b.value }; };
  const r = m.querySelector('#kmRetry'); if (r) r.onclick = () => { K.err = ''; K.techs = null; paint(); };
  m.querySelectorAll('[data-kmto]').forEach((b) => (b.onclick = () => { keep(); K.to = b.dataset.kmto; paint(); }));
  m.querySelectorAll('[data-kmpick]').forEach((c) => (c.onchange = () => { keep(); c.checked ? K.pick.add(c.dataset.kmpick) : K.pick.delete(c.dataset.kmpick); paint(); }));
  m.querySelectorAll('[data-kmpickall]').forEach((b) => (b.onclick = () => { keep(); K.pick = new Set(b.dataset.kmpickall === '1' ? komMsgList().alle.map((t) => t.id) : []); paint(); }));
  const send = m.querySelector('#kmSend'); if (!send) return;
  send.onclick = async () => {
    keep(); const title = ((K.draft || {}).title || '').trim(); const body = ((K.draft || {}).body || '').trim();
    if (!body) { $('#kmBody').focus(); return toast('Bitte eine Nachricht eingeben'); }
    const list = komMsgList()[K.to || 'heute'];
    if (!confirm(`An ${list.length} Techniker senden (Kopie an ${CFG.senderName})?\n\n${title ? title + '\n' : ''}${body}`)) return;
    if (S.preview) return toast('Vorschau: hier wird nichts gesendet');
    send.disabled = true; send.textContent = 'Sende …';
    let res = null;
    if (!DEMO) { try { const r2 = await store.sb.functions.invoke('notify', { body: { target: 'kom', tech_ids: list.map((t) => t.id), title, body, tag: 'kom-' + Date.now() } }); res = r2.data || null; } catch (e) { res = null; } }
    if (DEMO) await DemoStore.addMessage({ sender_name: (S.viewers || []).find((x) => x.email === S.user.email)?.name || 'KOM27', sender_role: 'kom', title, body, tech_ids: list.map((t) => t.id) });
    const ok = DEMO || (res && typeof res.sent === 'number');
    if (ok) { try { await reload(); } catch (e) {} }
    if (ok) { K.last = { body, n: list.length, at: new Date().toISOString() }; K.draft = null; }
    paint();
    toast(DEMO ? 'Demo: würde jetzt gesendet' : ok ? `Gesendet ✓ – auf ${res.sent} ${res.sent === 1 ? 'Gerät' : 'Geräten'} angekommen` : 'Senden hat nicht geklappt – bitte nochmal versuchen');
  };
}

// Hausplan / Woche / Liste – gemeinsam für KOM27, Techniker und Master
function houseViewsHtml(today) {
  const from = S.komPast ? addDays(today, -60) : today;
  const days = allDays().filter((d) => d.date >= from && (d.slots.length || (d.vas || []).length) && !d.free);
  let lastMon = '';
  const dayCard = (d) => {
    const mon = d.date.slice(0, 7); const head = mon !== lastMon ? `<h2 class="sec">${MON[+mon.slice(5, 7) - 1]} ${mon.slice(0, 4)}</h2>` : ''; lastMon = mon;
    const rows = d.slots.length ? d.slots.map((s) => { const k = komOf(s.key);
      return `<button class="kom-slot ${k ? 'st-' + k.status : 'st-leer'}" data-open="${esc(s.key)}"><span class="ks-who">${k ? esc(k.name) : 'noch nicht besetzt'}</span><span class="ks-st">${k ? (k.status === 'zugesagt' ? '✓ zugesagt' : '⏳ angefragt') : '❗ offen'}</span><span class="ks-time">${esc(niceTime(s.zeit))}${s.va ? ' · ' + esc(s.va) : ''}</span><span class="jc-more">Details ›</span></button>`; }).join('')
      : '';
    const noPam = vaListOf(d).filter((x) => !x.pam);
    const extra = noPam.length ? `<div class="kd-nopam"><span>${d.slots.length ? 'Außerdem ohne PAM-Techniker' : 'Ohne PAM-Techniker'}</span>${noPam.map((x) => `<button class="kd-va" data-va="${d.date}|${esc(x.va)}"><b>${esc(x.va)}</b>${x.zeit ? ' <small>' + esc(niceTime(x.zeit)) + '</small>' : ''}<span class="jc-more">Details ›</span></button>`).join('')}</div>` : (d.slots.length ? '' : '<p class="muted small">Kein PAM-Techniker angefordert</p>');
    return `${head}<article class="job-card kom-day ${d.date === today ? 'is-today' : ''} ${d.date < today ? 'past' : ''} ${d.cancelled ? 'cancel' : ''}">
      <div class="kd-head">${dateBox(d.date)}<div><b>${esc(longDate(d.date))}</b> <span class="until">${untilTxt(d.date)}</span><small>${[roomsOf(d.info), d.vazeit ? 'VA ' + d.vazeit + ' Uhr' : ''].filter(Boolean).map(esc).join(' · ')}${d.cancelled ? ' · <b class="warn">abgesagt</b>' : ''}</small></div></div>
      ${rows}${extra}</article>`;
  };
  const kv = S.komView || 'haus'; const raster = kv === 'raster';
  const seg = `<div class="seg kv-seg"><button data-kv="haus" class="${kv === 'haus' ? 'on' : ''}">Hausplan</button><button data-kv="raster" class="${raster ? 'on' : ''}">Woche</button><button data-kv="liste" class="${kv === 'liste' ? 'on' : ''}">Liste</button></div><button class="btn small" id="kioskGo" title="Vollbild für den Monitor im Technikraum – wechselt von allein zwischen Hausplan, Tagesablauf und Besetzung">🖥 Kiosk</button>`;
  return `${kv === 'haus' ? hausplanHtml(today, seg) : raster ? komWeekGrid(today, seg) : `<div class="kr kl"><div class="kr-nav"><label class="pastsw"><input type="checkbox" id="komPast" ${S.komPast ? 'checked' : ''}> vergangene Tage zeigen</label><span class="kr-sp"></span>${seg}</div></div>
    ${days.length ? days.map(dayCard).join('') : '<div class="empty-msg">Keine Termine.</div>'}`}`;
}
// fremde Einsätze sehen Techniker nur zum Lesen (wie das KOM27) – ohne Zusage-Knöpfe
function openJobRO(key) {
  const a = (S.asg || {})[key]; const me = (myTech() || {}).id;
  if (S.admin || S.viewer || (a && me && a.tech_id === me)) return openJob(key);
  const v = S.viewer; S.viewer = true; S.roOpen = true; try { openJob(key); } finally { S.viewer = v; S.roOpen = false; }
  document.querySelectorAll('#sheet [data-eedit]').forEach((b) => b.remove());
}
function wireHouseViews(m, today) {
  m.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openJobRO(b.dataset.open)));
  m.querySelectorAll('[data-va]').forEach((b) => (b.onclick = () => { const [dt, va] = b.dataset.va.split('|'); openVa(dt, va); }));
  const sp = m.querySelector('#komPast'); if (sp) sp.onchange = () => { S.komPast = sp.checked; paint(); };
  m.querySelectorAll('[data-kv]').forEach((b) => (b.onclick = () => { S.komView = b.dataset.kv; paint(); }));
  m.querySelectorAll('[data-kw]').forEach((b) => (b.onclick = () => { const n = +b.dataset.kw; S.komWeek = n ? addDays(S.komWeek || mondayOf(today), n) : mondayOf(today); paint(); }));
  const ks = m.querySelector('.kr-scroll'); const tdc = ks && ks.querySelector('thead th.is-today');
  if (ks && tdc && ks.scrollWidth > ks.clientWidth) ks.scrollLeft = Math.max(0, tdc.offsetLeft - ((ks.querySelector('tbody th') || {}).offsetWidth || 0));
}

function renderKom() {
  document.body.classList.remove('is-master'); privacyNote();
  const today = todayISO();
  $('#app').innerHTML = header() + `<main class="mine is-dash" id="main"></main>`;
  $('#logout').onclick = async () => { await store.signOut(); S.user = null; renderLogin(); };
  const m = $('#main');
  const vt = `<div class="viewtabs${x40() ? ' vt4' : ''}" role="tablist"><button data-vt="jobs" class="${!['kb', 'msg'].includes(S.techTab) ? 'on' : ''}">📅 <span class="vt-l">Alle </span>Termine</button><button data-vt="kb" class="${S.techTab === 'kb' ? 'on' : ''}">📘 <span class="vt-l">KOM27-</span>Infos <small>${(S.kb || []).length}</small></button><button data-vt="msg" class="${S.techTab === 'msg' ? 'on' : ''}">📲 Nachricht${S.techTab !== 'msg' && msgUnread().length ? ` <b class="vt-badge">${msgUnread().length}</b>` : ''}</button>${x40() ? `<button data-vt="plan" class="${S.techTab === 'plan' ? 'on' : ''}">📝 <span class="vt-l">Planen</span></button>` : ''}</div>`;
  const wire = () => {
    m.querySelectorAll('[data-vt]').forEach((b) => (b.onclick = () => { S.techTab = b.dataset.vt; paint(); window.scrollTo(0, 0); }));
    m.querySelectorAll('[data-gokb]').forEach((b) => (b.onclick = () => { S.techTab = 'kb'; paint(); window.scrollTo(0, 0); }));
    wireHouseViews(m, today);
    const pe = m.querySelector('#pvEnd'); if (pe) pe.onclick = () => { S.preview = false; S.viewer = false; S.techTab = 'jobs'; S.tab = 'techs'; paint(); window.scrollTo(0, 0); };
  };
  if (S.techTab === 'plan' && x40()) { m.innerHTML = pvBar() + vt + '<div id="planHost"></div>' + legalFoot(); wire(); KOM27Plan.render(m.querySelector('#planHost')); return; }
  if (S.techTab === 'kb') { m.innerHTML = pvBar() + vt + kbHtml() + legalFoot(); wire(); wireKb(m); return; }
  if (S.techTab === 'msg') { setTimeout(msgMarkRead, 0); m.innerHTML = pvBar() + vt + komMsgHtml() + `<section class="dpanel mi-sent"><h2 class="sec">Nachrichten</h2><p class="note">Was das KOM27 gesendet hat und Nachrichten der Techniker an alle.</p>${msgItemsHtml(msgSorted().slice(0, 30), { to: true, unread: true, empty: 'Noch keine Nachrichten.' })}</section>` + legalFoot(); wire(); wireKomMsg(m); return; }
  const week = allDays().filter((d) => d.date >= today && d.date <= addDays(today, 6) && (d.slots.length || (d.vas || []).length) && !d.free);
  const wSl = week.flatMap((d) => d.slots);
  const wOk = wSl.filter((s) => komOf(s.key) && komOf(s.key).status === 'zugesagt').length;
  const wOpen = wSl.filter((s) => !komOf(s.key)).length;
  const me = (S.user.email || '').split('@')[0];
  const v = S.preview ? ((S.viewers || [])[0] || { name: 'Jens' }) : (S.viewers || []).find((x) => x.email === S.user.email) || { name: me.charAt(0).toUpperCase() + me.slice(1) };
  const tc = komTodayCard() + komNoPamCard() + komAlarmCard();
  const wkPanel = `<section class="dpanel"><h2 class="sec">Nächste 7 Tage</h2>${week.length ? week.map((d) => `<button class="kn-row" ${d.slots[0] ? `data-open="${esc(d.slots[0].key)}"` : `data-va="${d.date}|${esc((vaListOf(d)[0] || {}).va || '')}"`}>${dateBox(d.date)}<span><span class="kn-who">${d.slots.map((s) => { const k = komOf(s.key); return k ? `<i class="kw-n ${k.status}">${esc(k.name.split(' ')[0])}${k.status === 'angefragt' ? ' ?' : ''}</i>` : '<i class="kw-n offen">offen</i>'; }).join('') || '<i class="kw-n nopam">ohne PAM-Techniker</i>'}</span>${vaListOf(d).map((x) => `<small>${esc(x.rooms.join(', ') || 'Raum ?')}${x.zeit ? ' · VA ' + esc(niceTime(x.zeit)) : ''}${x.pam ? '' : ' · <em>ohne PAM</em>'}</small>`).join('')}</span></button>`).join('') : '<p class="muted">Keine Termine.</p>'}</section>`;
  m.innerHTML = pvBar() + vt + (tc ? `<div class="only-m">${tc}</div>` : '') + `
    <section class="hello hi-kom">
      <h1>Hallo ${esc(v && v.name ? v.name.split(' ')[0] : me)} 👋</h1>
      <p class="hk-long">Medientechnik KOM27 · hier siehst du alle Einsätze der PAM-Techniker</p>
      <p class="hk-short">Nächste 7 Tage: <b>${wSl.length}</b> Einsätze · <b class="t-zugesagt">${wOk}</b> zugesagt${wOpen ? ` · <b class="t-leer">${wOpen}</b> offen` : ''}</p>
      <div class="sumrow">
        <div class="sumbox"><b>${wSl.length}</b><span>Einsätze in den nächsten 7 Tagen</span></div>
        <div class="sumbox ok"><b>${wOk}</b><span>davon zugesagt</span></div>
        <div class="sumbox ${wOpen ? 'warn' : ''}"><b>${wOpen}</b><span>noch offen</span></div>
      </div>
    </section>
    <div class="dash kom-dash"><div class="dash-main">
    ${houseViewsHtml(today)}
    <div class="only-m kn-mob">${wkPanel}</div>
    </div><aside class="dash-side only-d ds-today">${tc}</aside><aside class="dash-side only-d ds-week">
      ${wkPanel}
    </aside></div>
    <p class="note center">Fragen zur Einteilung? Einfach ${esc(CFG.senderName)} anrufen.</p>${legalFoot()}`;
  wire();
  wireAlarmCard();
}

function renderTech() {
  document.body.classList.remove('is-master'); privacyNote();
  const t = myTech();
  const today = todayISO();
  $('#app').innerHTML = header() + `<main class="mine is-dash" id="main"></main>`;
  $('#logout').onclick = async () => { await store.signOut(); S.user = null; renderLogin(); };
  const m = $('#main');
  const team = myTeam().filter((x) => !t || x.id !== t.id);
  if (team.length && (!t || S.view2 !== 'me')) return renderManager(team, t);
  S.mgrMode = false;
  if (!t) { m.innerHTML = `<section class="hello"><h1>Fast geschafft</h1><p>Dein Login <b>${esc(S.user.email)}</b> ist noch keinem Techniker zugeordnet. Bitte gib ${esc(CFG.senderName)} kurz Bescheid, dann siehst du hier deine Einsätze.</p></section>`; return; }

  const sl = slotsOfTech(t.id, today).filter((s) => S.asg[s.key].status !== 'geplant');
  const st = (s) => S.asg[s.key].status;
  // nach Veranstaltung gruppieren
  const groupsOf = (list) => { const out = []; const idx = {}; list.forEach((s) => { const g = s.group || s.key; if (!(g in idx)) { idx[g] = out.length; out.push({ id: g, va: s.va, slots: [] }); } out[idx[g]].slots.push(s); }); return out; };
  const boss = hasMgr(t);
  const replied = (s) => boss && S.asg[s.key].tech_reply;
  const open = groupsOf(sl.filter((s) => st(s) === 'angefragt' && !replied(s)));
  const waiting = sl.filter((s) => st(s) === 'angefragt' && replied(s));
  const yes = sl.filter((s) => st(s) === 'zugesagt');
  const no = sl.filter((s) => st(s) === 'abgesagt');
  const nOpen = open.reduce((a, g) => a + g.slots.length, 0);
  // ausgeschriebene Einsätze, für die man sich melden kann
  const TLm = timelines();
  const offered = groupsOf(allSlots().filter((x) => offerOf(x.key) && x.date >= today && !x.day.cancelled && !(S.asg[x.key] && S.asg[x.key].tech_id)).sort((a, b) => a.date.localeCompare(b.date)));
  const mine = (key) => (S.interest || []).some((i) => i.slot_key === key && i.tech_id === t.id);
  // Arbeitszeit bestätigen: zugesagte Einsätze bis heute ohne Zeit
  const past = slotsOfTech(t.id, addDays(today, -45)).filter((x) => x.date <= today && S.asg[x.key].status === 'zugesagt' && !x.day.cancelled);
  const toLog = past.filter((x) => !S.asg[x.key].actual_start || S.editTime === x.key);
  const logged = past.filter((x) => S.asg[x.key].actual_start && S.editTime !== x.key).reverse();
  const mon = today.slice(0, 7);
  const monSl = slotsOfTech(t.id).filter((x) => x.date.startsWith(mon) && S.asg[x.key].status === 'zugesagt' && !x.day.cancelled);
  const monH = monSl.reduce((acc, x) => acc + (actualHours(S.asg[x.key]) ?? planHours(x)), 0);

  const where = (s) => ['KOM27 Mauerstraße', slotRoomsTxt(s), s.day.vazeit ? 'Veranstaltung ' + s.day.vazeit + ' Uhr' : ''].filter(Boolean).map(esc).join(' · ');
  const card = (g) => {
    const multi = g.slots.length > 1; const s0 = g.slots[0];
    return `<article class="job-card" data-g="${esc(g.id)}">
      <div class="jc-head"><span class="jc-va">${esc(g.va || 'Einsatz')}</span>${multi ? `<span class="jc-badge">${g.slots.length} Tage hintereinander</span>` : ''}</div>
      <div class="jc-where">${where(s0)}</div>
      <div class="jc-days">${g.slots.map((s) => `<div class="jc-day" data-k="${esc(s.key)}">${dateBox(s.date)}
        <button class="jc-time jc-open ${chgOf(s.key) ? 'ist-neu' : ''}" data-open="${esc(s.key)}"><b>${esc(niceTime(s.zeit))}</b>${chgChip(s.key)}<small>deine Einsatzzeit${(s.det && s.det.vazeit) || s.day.vazeit ? ' · VA ' + esc((s.det && s.det.vazeit) || s.day.vazeit) : ''}</small><span class="jc-more">Details ›</span></button>
        <div class="jc-one ${multi ? '' : 'hidden'}"><button class="mini yes" data-one="zugesagt" data-k="${esc(s.key)}" title="Diesen Tag zusagen" aria-label="${esc(fmtDate(s.date, true))} zusagen">✓</button><button class="mini no" data-one="abgesagt" data-k="${esc(s.key)}" title="Diesen Tag absagen" aria-label="${esc(fmtDate(s.date, true))} absagen">✗</button></div>
      </div>`).join('')}</div>
      <button class="jc-detail" data-open="${esc(s0.key)}">🛠 Was baue ich auf? · Zeiten & Details ›</button>
      ${boss ? `<div class="hint boss">🏢 Die verbindliche Zusage gibt <b>${esc(mgrLabel(t))}</b>. Sag hier, ob du grundsätzlich kannst – die Meldung geht direkt dorthin.</div>` : ''}
      <div class="jc-actions">
        <button class="big yes" data-all="zugesagt">${boss ? '👍 Ich könnte' : '✓ Ich kann'}${multi ? ` – alle ${g.slots.length} Tage` : ''}</button>
        <button class="big no" data-askno>✗ Kann nicht</button>
      </div>
      <div class="jc-reason hidden"><label>Kurzer Grund<span class="jc-rtag"></span> (optional)</label><input type="text" placeholder="z. B. Urlaub, anderer Job …"><div class="jc-actions"><button class="big no solid" data-all="abgesagt">Absage senden</button><button class="big ghost" data-cancel>Zurück</button></div></div>
      ${multi ? '<p class="jc-einzeln">Du kannst auch nur einzelne Tage zu- oder absagen – tippe dafür auf ✓ oder ✗ neben dem Tag.</p>' : ''}
    </article>`;
  };
  const line = (s, kind) => `<div class="mini-line${chgOf(s.key) ? ' ist-neu' : ''}">${dateBox(s.date)}<button class="ml-txt jc-open" data-open="${esc(s.key)}"><b>${esc(niceTime(s.zeit))} ${chgChip(s.key)}<span class="until">${untilTxt(s.date)}</span></b><small>${esc(s.va || '')}${slotRoomsTxt(s) ? ' · ' + esc(slotRoomsTxt(s)) : ''}${S.asg[s.key].note ? ' · „' + esc(S.asg[s.key].note) + '“' : ''}${kind === 'wait' ? ' · du hast gemeldet: ' + (S.asg[s.key].tech_reply === 'kann' ? '👍 kann' : '✗ kann nicht') : ''}</small><span class="jc-more">Details ›</span></button>
      ${kind === 'wait' ? `<button class="linkbtn" data-resig="${esc(s.key)}">ändern</button>` : boss ? '' : kind === 'yes' ? (S.asg[s.key].tech_reply === 'absage_wunsch' ? `<span class="cw-pend" title="${esc(CFG.senderName)} entscheidet">⏳ Absage beantragt</span>` : `<button class="linkbtn danger" data-cancelreq="${esc(s.key)}">Absage beantragen</button>`) : `<button class="linkbtn" data-change="zugesagt" data-k="${esc(s.key)}">doch zusagen</button>`}</div>`;

  const nNew = msgUnread().length;
  const vt = `<div class="viewtabs vt4" role="tablist"><button data-vt="jobs" class="${!['kb', 'msg', 'haus'].includes(S.techTab) ? 'on' : ''}">📋 <span class="vt-l">Meine </span>Einsätze</button><button data-vt="haus" class="${S.techTab === 'haus' ? 'on' : ''}">🏢 Haus<span class="vt-l">plan</span></button><button data-vt="kb" class="${S.techTab === 'kb' ? 'on' : ''}">📘 <span class="vt-l">KOM27-</span>Infos <small>${(S.kb || []).length}</small></button><button data-vt="msg" class="${S.techTab === 'msg' ? 'on' : ''}">📨 <span class="vt-full">Nachrichten</span><span class="vt-short">Post</span>${nNew ? ` <b class="vt-badge">${nNew}</b>` : ''}</button></div>`;
  const wireVt = () => m.querySelectorAll('[data-vt]').forEach((b) => (b.onclick = () => { S.techTab = b.dataset.vt; paint(); window.scrollTo(0, 0); }));
  if (S.techTab === 'kb') { m.innerHTML = vt + kbHtml() + legalFoot(); wireVt(); wireKb(m); return; }
  if (S.techTab === 'haus') { m.innerHTML = vt + houseViewsHtml(today) + legalFoot(); wireVt(); wireHouseViews(m, today); return; }
  if (S.techTab === 'msg') {
    m.innerHTML = vt + `<section class="dpanel mi-inbox"><h2 class="sec">📨 Nachrichten</h2><p class="note">Nachrichten von ${esc(CFG.senderName)}, deiner Projektleitung, der Medientechnik im KOM27 und Nachrichten an alle. Sie kommen auch als Mitteilung aufs Handy, wenn du Mitteilungen eingeschaltet hast.</p>${msgItemsHtml(msgSorted(), { unread: true, empty: 'Noch keine Nachrichten.' })}</section>` + allMsgBoxHtml() + legalFoot();
    wireVt(); wireAllMsg(m); msgMarkRead(); const vb = m.querySelector('.vt-badge'); if (vb) vb.remove(); return;
  }
  const lastNew = msgUnread()[0];
  m.innerHTML = vt + (lastNew ? `<button class="msg-banner" data-vt="msg"><span class="mb-i">📨</span><span><b>${nNew === 1 ? 'Neue Nachricht' : nNew + ' neue Nachrichten'}</b> von ${esc(msgFrom(lastNew))}<small>${esc((lastNew.title ? lastNew.title + ': ' : '') + lastNew.body).slice(0, 90)}${(lastNew.title + lastNew.body).length > 90 ? '…' : ''}</small></span><span class="mb-go">Lesen ›</span></button>` : '') + `
    <section class="hello hi-line">
      <h1>Hallo ${esc(t.name.split(' ')[0])} 👋</h1>
      <p>${yes.length} ${yes.length === 1 ? 'Einsatz' : 'Einsätze'} zugesagt · ${String(Math.round(monH * 10) / 10).replace('.', ',')} Std. im ${MON[+mon.slice(5, 7) - 1]}</p>
      <div id="pushBox"></div>
      <div class="dash-kpis">
        <a href="#openSec" class="kpi ${nOpen ? 'warn' : ''}"><b>${nOpen}</b><span>${nOpen === 1 ? 'offene Anfrage' : 'offene Anfragen'}</span></a>
        <div class="kpi ok"><b>${yes.length}</b><span>zugesagt</span></div>
        <div class="kpi"><b>${String(Math.round(monH * 10) / 10).replace('.', ',')}</b><span>Std. im ${MON[+mon.slice(5, 7) - 1]}</span></div>
        ${toLog.length ? `<a href="#timeSec" class="kpi warn"><b>${toLog.length}</b><span>Arbeitszeit eintragen</span></a>` : `<div class="kpi"><b>✓</b><span>Zeiten vollständig</span></div>`}
      </div>
      <div class="mypdf"><span>🖨 Stunden-PDF</span>${[addDays(mon + '-01', -1).slice(0, 7), mon].map((x) => `<button class="chip" data-mypdf="${x}">${MON[+x.slice(5, 7) - 1]}</button>`).join('')}</div>
      ${abzeichenHtml(t, 4)}
    </section>
    <div class="dash"><div class="dash-main">
    ${chgBanner(t)}
    ${todayCard(t) || nextCard(t)}
    ${komAlarmCard((d) => slotsOfTech(t.id, d).some((x) => x.date === d && S.asg[x.key] && S.asg[x.key].status === 'zugesagt' && !x.day.cancelled))}
    ${open.length ? `<h2 class="sec" id="openSec">Bitte gib Bescheid <span class="sec-n">${nOpen}</span></h2>${open.map(card).join('')}` : `<div class="allgood" id="openSec">✓ Alles beantwortet – danke!<small>Neue Anfragen bekommst du per Push oder E-Mail.</small></div>`}
    ${team.length ? `<button class="big ghost" id="toTeam">👥 Zu den Freigaben für dein Team</button>` : ''}
    ${waiting.length ? `<h2 class="sec">⏳ Wartet auf Freigabe durch ${esc(mgrLabel(t))}</h2><div class="mini-list">${waiting.map((s) => line(s, 'wait')).join('')}</div>` : ''}
    ${boss && yes.length ? `<p class="sec-help boss-help">Änderungen an zugesagten Einsätzen bitte über ${esc(mgrLabel(t))}.</p>` : ''}
    ${toLog.length ? `<h2 class="sec" id="timeSec">⏱ Arbeitszeit bestätigen</h2><p class="sec-help">Kurz eintragen, wie lange du wirklich da warst – ${esc(CFG.senderName)} braucht das für die Abrechnung. Vorausgefüllt mit der geplanten Zeit.</p>
      ${toLog.map((x) => `<article class="time-card"><div class="tc-top">${dateBox(x.date)}<div class="tc-head"><b>${esc(x.va || 'Einsatz')}</b><small>${esc(longDate(x.date))} · geplant ${esc(x.zeit || '–')}</small></div></div>${timeForm(x, S.asg[x.key])}</article>`).join('')}` : ''}
    ${offered.length ? `<h2 class="sec" id="offerSec">📣 Offene Einsätze – hast du Zeit?</h2><p class="sec-help">Diese Einsätze sind noch nicht besetzt. Melde dich, wenn du kannst – ${esc(CFG.senderName)} entscheidet dann und du bekommst Bescheid.</p>
      ${offered.map((g) => { const s0 = g.slots[0]; const all = g.slots.every((x) => mine(x.key));
        const warn = g.slots.map((x) => unavOf(t.id, x.date) ? `${fmtDate(x.date)}: du hast „kann nicht“ eingetragen` : (conflictsFor(t.id, x, TLm)[0] || {}).txt).filter(Boolean);
        return `<article class="offer-card ${all ? 'is-in' : ''}" data-og="${esc(g.id)}">
        <div class="jc-head"><span class="jc-va">${esc(g.va || 'Einsatz')}</span>${g.slots.length > 1 ? `<span class="jc-badge">${g.slots.length} Tage</span>` : ''}</div>
        <div class="jc-days">${g.slots.map((x) => `<div class="jc-day">${dateBox(x.date)}<button class="jc-time jc-open" data-open="${esc(x.key)}"><b>${esc(niceTime(x.zeit))}</b><small>${esc(roomsOf(x.day.info) || 'KOM27')}</small><span class="jc-more">Details ›</span></button></div>`).join('')}</div>
        ${warn.map((w) => `<div class="hint warn">⚠ ${esc(w)}</div>`).join('')}
        <div class="jc-actions">${all ? `<span class="in-msg">✓ Du hast dich gemeldet</span><button class="big ghost" data-int="off" data-keys="${esc(g.slots.map((x) => x.key).join(','))}">zurückziehen</button>` : `<button class="big yes" data-int="on" data-keys="${esc(g.slots.map((x) => x.key).join(','))}">🙋 Ich hätte Zeit${g.slots.length > 1 ? ' – alle Tage' : ''}</button>`}</div>
      </article>`; }).join('')}` : ''}
    </div><aside class="dash-side"><section class="dpanel">
    <h2 class="sec">Wann kannst du nicht?</h2>
    <p class="sec-help">Tippe die Tage an, an denen du nicht verfügbar bist. Nochmal tippen nimmt es wieder raus. ${esc(CFG.senderName)} sieht das sofort und plant dich dann nicht ein.</p>
    ${techCalHtml(t)}
    </section><section class="dpanel dp-next">
    ${yes.length ? `<h2 class="sec">Deine nächsten Einsätze <button class="linkbtn" id="ics">📅 Kalender-Abo</button></h2><div class="mini-list">${yes.map((s) => line(s, 'yes')).join('')}</div>` : ''}
    ${no.length ? `<details class="nolist"><summary>Abgesagt (${no.length})</summary><div class="mini-list">${no.map((s) => line(s, 'no')).join('')}</div></details>` : ''}
    ${logged.length ? `<details class="nolist"><summary>Bestätigte Arbeitszeiten (${logged.length})</summary><div class="mini-list">${logged.map((x) => { const a = S.asg[x.key]; return `<div class="mini-line">${dateBox(x.date)}<div class="ml-txt"><b>${esc(a.actual_start)}–${esc(a.actual_end)} · ${fmtH(actualHours(a))}</b><small>${esc(x.va || '')}${a.break_min ? ' · ' + a.break_min + ' min Pause' : ''}${a.time_note ? ' · „' + esc(a.time_note) + '“' : ''}</small></div><button class="linkbtn" data-tedit="${esc(x.key)}">ändern</button></div>`; }).join('')}</div></details>` : ''}
    </section></aside></div>
    <p class="note center">Fragen? Einfach ${esc(CFG.senderName)} anrufen oder auf die Anfrage-Mail antworten.</p>${legalFoot()}`;

  const collapse = (el) => new Promise((res) => {
    if (!el) return res();
    el.style.height = el.offsetHeight + 'px'; el.style.overflow = 'hidden'; void el.offsetHeight;
    el.classList.add('leaving'); el.style.height = '0px';
    setTimeout(res, 230);
  });
  const answer = async (keys, status, note) => {
    const prev = keys.map((k) => S.asg[k]);
    const card = document.querySelector(`.jc-day[data-k="${CSS.escape(keys[0])}"]`);
    const jc = card && card.closest('.job-card');
    const whole = jc && jc.querySelectorAll('.jc-day').length === keys.length;
    const ml = document.querySelector(`[data-change][data-k="${CSS.escape(keys[0])}"]`);
    calm(5000);
    await collapse(whole ? jc : jc ? card : ml ? ml.closest('.mini-line') : null);
    const dates = allSlots().filter((x) => keys.includes(x.key)).map((x) => fmtDate(x.date));
    if (boss) { // nur Rückmeldung – die Zusage gibt der Projektleiter
      const ok = status === 'zugesagt';
      keys.forEach((k) => (S.asg[k] = Object.assign({}, S.asg[k], { tech_reply: ok ? 'kann' : 'kann_nicht', tech_reply_note: note || '', tech_reply_at: nowISO() })));
      paint(jc ? '#openSec' : null);
      toast(`Danke! ${mgrLabel(t)} bekommt deine Meldung und gibt die Zusage.`);
      try {
        await Promise.all(keys.map((k) => store.techSignal(S.user.email, k, ok, note || '')));
        notify('manager', [], `${t.name} ${ok ? 'könnte 👍' : 'kann nicht ✗'} – bitte entscheiden`, 'KOM27: ' + dates.join(', ') + (note ? ' – „' + note + '“' : ''), 'sig-' + t.id);
        calm(1500);
      } catch (e) { keys.forEach((k, i) => (S.asg[k] = prev[i])); paint(); toast('Nicht gespeichert: ' + e.message); }
      return;
    }
    keys.forEach((k) => (S.asg[k] = Object.assign({}, S.asg[k], { status, note: note || '', updated_at: nowISO() })));
    paint(jc ? '#openSec' : null);
    toast(status === 'zugesagt' ? 'Danke! Zusage ist gespeichert ✓' : 'Absage ist gespeichert');
    try {
      await Promise.all(keys.map((k) => store.respond(S.user.email, k, status, note || '')));
      notify('admins', [], `${firstName(t)} hat ${status === 'zugesagt' ? 'zugesagt ✓' : 'abgesagt ✗'}`, dates.join(', ') + (note ? ' – „' + note + '“' : ''), 'answer-' + t.id);
      if (status === 'abgesagt') { await offAfterDecline(t, keys, note); paint(jc ? '#openSec' : null); }
      else if (window.KOM27Fun && !Object.values(S.asg).some((a) => a.tech_id === t.id && a.status === 'angefragt' && a.slot_key >= todayISO())) KOM27Fun.konfetti(); // alles beantwortet
      calm(1500);
    } catch (e) { keys.forEach((k, i) => (S.asg[k] = prev[i])); paint(); toast('Nicht gespeichert: ' + e.message); }
  };
  const interest = async (keys, on) => {
    const prev = S.interest;
    const ok = await optimistic(() => { S.interest = (S.interest || []).filter((i) => !(keys.includes(i.slot_key) && i.tech_id === t.id)).concat(on ? keys.map((k) => ({ slot_key: k, tech_id: t.id, created_at: nowISO() })) : []); },
      () => Promise.all(keys.map((k) => (on ? store.addInterest(k, t.id) : store.removeInterest(k, t.id)))), '#offerSec', () => (S.interest = prev));
    if (ok && on) {
      const dates = allSlots().filter((x) => keys.includes(x.key)).map((x) => fmtDate(x.date));
      notify('admins', [], `${firstName(t)} hätte Zeit 🙋`, `Ausgeschriebener Einsatz: ${dates.join(', ')}`, 'int-' + t.id);
      toast('Danke! ' + CFG.senderName + ' sieht deine Meldung sofort.');
    }
  };
  window.__interest = interest;
  const saveTime = async (key, st, en, br, nt) => {
    const prev = S.asg[key];
    const ok = await optimistic(() => { S.asg[key] = Object.assign({}, prev, { actual_start: st, actual_end: en, break_min: br, time_note: nt, time_at: nowISO() }); S.editTime = null; },
      () => store.logTime(S.user.email, key, st, en, br, nt), '#timeSec', () => (S.asg[key] = prev));
    if (ok) toast('Arbeitszeit gespeichert ✓');
  };
  wireTimeForms(m, saveTime);
  wireVt();
  m.querySelectorAll('[data-gokb]').forEach((b) => (b.onclick = () => { S.techTab = 'kb'; paint(); window.scrollTo(0, 0); }));
  m.querySelectorAll('[data-gotime]').forEach((b) => (b.onclick = () => { const f = document.querySelector('#timeSec'); if (f) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
  if ($('#toTeam')) $('#toTeam').onclick = () => { S.view2 = 'team'; paint(); window.scrollTo(0, 0); };
  m.querySelectorAll('[data-resig]').forEach((b) => (b.onclick = () => { const k = b.dataset.resig; S.asg[k] = Object.assign({}, S.asg[k], { tech_reply: null }); calm(15000); paint('#openSec'); }));
  m.querySelectorAll('[data-tedit]').forEach((b) => (b.onclick = () => { S.editTime = b.dataset.tedit; paint(); const f = document.querySelector('#timeSec'); if (f) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
  m.querySelectorAll('[data-int]').forEach((b) => (b.onclick = () => interest(b.dataset.keys.split(','), b.dataset.int === 'on')));
  window.__answer = answer;
  m.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openJob(b.dataset.open)));
  m.querySelectorAll('.job-card').forEach((c) => {
    const keys = [...c.querySelectorAll('.jc-day')].map((d) => d.dataset.k);
    const reason = c.querySelector('.jc-reason'); const acts = c.querySelector(':scope > .jc-actions');
    let ziel = keys;   // welche Tage die Absage betrifft
    c.querySelector('[data-all="zugesagt"]').onclick = () => answer(keys, 'zugesagt');
    c.querySelector('[data-askno]').onclick = () => { ziel = keys; reason.querySelector('.jc-rtag').textContent = ''; acts.classList.add('hidden'); reason.classList.remove('hidden'); reason.querySelector('input').focus(); };
    c.querySelector('[data-cancel]').onclick = () => { reason.classList.add('hidden'); acts.classList.remove('hidden'); };
    reason.querySelector('[data-all="abgesagt"]').onclick = () => answer(ziel, 'abgesagt', reason.querySelector('input').value.trim());
    const split = c.querySelector('[data-split]');
    if (split) split.onclick = () => { c.querySelectorAll('.jc-one').forEach((x) => x.classList.remove('hidden')); acts.classList.add('hidden'); split.classList.add('hidden'); };
    c.querySelectorAll('[data-one]').forEach((b) => (b.onclick = () => {
      if (b.dataset.one === 'zugesagt') return answer([b.dataset.k], 'zugesagt');
      ziel = [b.dataset.k];                       // nur diesen einen Tag absagen
      const tag = b.closest('.jc-day'); const db = tag ? tag.querySelector('.dbox') : null;
      reason.querySelector('.jc-rtag').textContent = db ? ' für ' + [...db.children].map((x) => x.textContent.trim()).join(' ') : '';
      acts.classList.add('hidden'); reason.classList.remove('hidden'); reason.querySelector('input').focus();
    }));
  });
  m.querySelectorAll('[data-change]').forEach((b) => (b.onclick = () => {
    if (b.dataset.change === 'abgesagt' && !confirm('Diesen Einsatz wirklich absagen?')) return;
    answer([b.dataset.k], b.dataset.change);
  }));
  if ($('#ics')) $('#ics').onclick = () => calSheet(t, yes);
  if ($('#chgAckAll')) $('#chgAckAll').onclick = () => {
    const ack = chgAck();
    slotsOfTech(t.id, todayISO()).forEach((s) => { const c = chgOf(s.key); if (c) ack[s.key] = c.at; });
    ls.set('kom27-chg-ack', ack); paint();
  };
  wireTechCal(t);
  wireAlarmCard((d) => slotsOfTech(t.id, d).some((x) => x.date === d && S.asg[x.key] && S.asg[x.key].status === 'zugesagt' && !x.day.cancelled));
  fillPushBox(false);
}

/* ---------------- Push-Mitteilungen ---------------- */
const PUSH_OK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_STANDALONE = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let swReg = null;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((r) => (swReg = r)).catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'kom27-refresh') scheduleLive(0); });
}
const b64ToU8 = (b) => { const p = '='.repeat((4 - (b.length % 4)) % 4); const s = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
let _vapid = null;
async function vapidKey() {
  if (_vapid) return _vapid;
  const { data, error } = await store.sb.functions.invoke('notify', { body: { action: 'key' } });
  if (error || !data || !data.publicKey) throw new Error('Mitteilungsdienst nicht erreichbar.');
  return (_vapid = data.publicKey);
}
async function pushState() {
  if (DEMO) return 'unsupported';
  if (IS_IOS && !IS_STANDALONE) return 'ios-install';
  if (!PUSH_OK) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = swReg || (await navigator.serviceWorker.getRegistration());
  const sub = reg && (await reg.pushManager.getSubscription());
  return sub ? 'on' : 'off';
}
async function enablePush() {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Mitteilungen wurden nicht erlaubt.');
  const reg = swReg || (await navigator.serviceWorker.register('sw.js'));
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(await vapidKey()) });
  const j = sub.toJSON();
  await store.savePush({ endpoint: j.endpoint, email: S.user.email, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) });
}
async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && (await reg.pushManager.getSubscription());
  if (sub) { try { await store.deletePush(sub.endpoint); } catch (e) {} await sub.unsubscribe(); }
}
async function notify(target, tech_ids, title, body, tag, extra) {
  if (DEMO) return;
  try { const r = await store.sb.functions.invoke('notify', { body: Object.assign({ target, tech_ids, title, body, tag }, extra || {}) }); return r.data || null; } catch (e) { console.warn('Push fehlgeschlagen', e); return null; }
}
async function fillPushBox(forMaster) {
  const box = $('#pushBox'); if (!box) return;
  const st = await pushState();
  const who = forMaster ? 'wenn ein Techniker zu- oder absagt oder sich abmeldet' : 'sobald eine neue Einsatzanfrage für dich da ist';
  const html = {
    unsupported: '',
    on: `<div class="pushline">🔔 Mitteilungen auf diesem Gerät sind aktiv. <button class="linkbtn" id="pushOff">ausschalten</button> <button class="linkbtn" id="pushTest">Test senden</button></div>`,
    off: `<div class="pushcard"><b>🔔 Mitteilungen aufs Handy</b><p>Lass dich benachrichtigen, ${who}.</p><button class="big yes" id="pushOn">Mitteilungen aktivieren</button></div>`,
    denied: `<div class="pushcard"><b>🔕 Mitteilungen sind blockiert</b><p>Erlaube Mitteilungen für diese Seite in den Einstellungen deines Browsers bzw. iPhones (Einstellungen → Mitteilungen → KOM27) und lade die Seite dann neu.</p></div>`,
    'ios-install': `<div class="pushcard"><b>🔔 Mitteilungen aufs iPhone</b><p>Das iPhone erlaubt Mitteilungen nur für Apps auf dem Home-Bildschirm. Einmalig so einrichten:</p><ol><li>Unten in Safari auf <b>Teilen</b> tippen (Quadrat mit Pfeil ↑)</li><li><b>„Zum Home-Bildschirm“</b> wählen → Hinzufügen</li><li>Die neue App <b>„KOM27“</b> vom Home-Bildschirm öffnen, anmelden und hier auf „Mitteilungen aktivieren“ tippen</li></ol></div>`
  }[st];
  box.innerHTML = html;
  if ($('#pushOn')) $('#pushOn').onclick = async () => { try { $('#pushOn').disabled = true; await enablePush(); toast('Mitteilungen aktiviert 🔔'); fillPushBox(forMaster); } catch (e) { toast(e.message); fillPushBox(forMaster); } };
  if ($('#pushOff')) $('#pushOff').onclick = async () => { await disablePush(); toast('Mitteilungen ausgeschaltet'); fillPushBox(forMaster); };
  if ($('#pushTest')) $('#pushTest').onclick = async () => {
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification('KOM27 Einsatzplanung', { body: 'So sehen deine Mitteilungen aus ✓', icon: 'icons/icon-192.png' });
  };
}
const firstName = (t) => (t ? t.name.split(' ')[0] : 'Ein Techniker');

/* ---------------- Start ---------------- */
async function boot() {
  try {
    const qs = new URLSearchParams(location.search);
    if (!DEMO && qs.get('token_hash')) { // Link aus unserer Mail: kom27…/?token_hash=…&type=email|recovery
      const type = qs.get('type') || 'email'; history.replaceState(null, '', location.pathname);
      try { await store.verifyLink(qs.get('token_hash'), type); if (type === 'recovery') S.recovery = true; else toast('E-Mail bestätigt ✓ – willkommen!'); }
      catch (e) { return renderLogin('Der Link ist abgelaufen oder wurde schon benutzt. Bitte einfach anmelden – oder „Passwort vergessen“ antippen.'); }
    }
    if (!S.user) S.user = await store.session();
    if (!S.user || S.recovery) return renderLogin();
    S.admin = await store.isAdmin(S.user.email);
    S.viewer = !S.admin && store.isViewer ? await store.isViewer(S.user.email) : false;
    await reload();
    paint();
    startLive();
  } catch (e) { console.error(e); renderLogin(e.message); }
}

/* ---------------- Live-Aktualisierung ---------------- */
let liveTimer = null; let liveOn = false;
function scheduleLive(delay) { clearTimeout(liveTimer); liveTimer = setTimeout(liveRefresh, delay ?? 400); }
async function liveRefresh() {
  if (!S.user || S.recovery) return;
  // nicht mitten in eine Eingabe hinein neu zeichnen
  const ae = document.activeElement;
  // offene Aufbauliste: Daten nachladen und nur die Haken nachziehen (ohne neu zu zeichnen)
  if (document.querySelector('#sheet') && S.sheetSlot && !document.querySelector('.stmenu') && !(ae && /^(SELECT|TEXTAREA)$/.test(ae.tagName)) && !(ae && ae.tagName === 'INPUT' && ae.type !== 'checkbox')) {
    doneWarteAufraeumen();
    if (doneWarte.size) return scheduleLive(700);   // erst die eigene Änderung durchlassen
    try { await reload(); } catch (e) { return; } syncSheetChecks(); return;
  }
  if ((ae && /^(SELECT|INPUT|TEXTAREA)$/.test(ae.tagName) && ae.closest('#app')) || document.querySelector('.jc-reason:not(.hidden), .jc-one:not(.hidden), .stmenu, #sheet') || Date.now() < (S.calmUntil || 0)) return scheduleLive(2500);
  const oldAsg = S.asg; const oldUnav = new Set(S.unav.map((u) => u.tech_id + '|' + u.day));
  // Konfetti für den Master, wenn die nächsten 7 Tage gerade komplett zugesagt wurden
  const offen7 = () => { const t = todayISO(), e = addDays(t, 7); return allSlots().filter((x) => x.date >= t && x.date <= e && !x.day.cancelled && !(S.asg[x.key] && S.asg[x.key].status === 'zugesagt')).length; };
  const vorher7 = S.admin && S.plan ? offen7() : 0;
  try { await reload(); } catch (e) { return; }
  if (S.admin && vorher7 > 0 && offen7() === 0 && window.KOM27Fun) KOM27Fun.konfetti();
  const msgs = [];
  if (S.admin) {
    const slotByKey = {}; allSlots().forEach((x) => (slotByKey[x.key] = x));
    Object.values(S.asg).forEach((a) => {
      const o = oldAsg[a.slot_key];
      if (o && o.status !== a.status && (a.status === 'zugesagt' || a.status === 'abgesagt') && o.status === 'angefragt') {
        const t = techById(a.tech_id); const sl = slotByKey[a.slot_key];
        msgs.push(`${t ? t.name.split(' ')[0] : 'Techniker'} hat ${a.status === 'zugesagt' ? 'zugesagt ✓' : 'abgesagt ✗'}${sl ? ' (' + fmtDate(sl.date) + ')' : ''}`);
      }
    });
    Object.values(S.asg).forEach((a) => { const o = oldAsg[a.slot_key]; if (a.tech_reply === 'absage_wunsch' && (!o || o.tech_reply !== 'absage_wunsch')) { const t = techById(a.tech_id); msgs.push(`🙋 ${t ? t.name.split(' ')[0] : 'Techniker'} möchte absagen – unter „Anfragen“ entscheiden`); } });
    const added = S.unav.filter((u) => !oldUnav.has(u.tech_id + '|' + u.day));
    if (added.length) { const t = techById(added[0].tech_id); msgs.push(`${t ? t.name.split(' ')[0] : 'Ein Techniker'} hat ${added.length} Tag${added.length > 1 ? 'e' : ''} als „kann nicht“ eingetragen`); }
  }
  if (dataSig() !== S.sig) paint(); // nur neu zeichnen, wenn sich wirklich etwas geändert hat
  syncSheetChecks();
  if (msgs.length) toast(msgs.slice(0, 3).join(' · ') + (msgs.length > 3 ? ` (+${msgs.length - 3})` : ''));
}
// offene Aufbauliste live nachziehen, wenn jemand anderes etwas abhakt
function syncSheetChecks() {
  const s = S.sheetSlot; const box = document.getElementById('sheet'); if (!s || !box) return;
  const al = box.querySelector('#alList'); if (al) { const tmp = document.createElement('div'); tmp.innerHTML = alarmsHtml(s); const nl = tmp.querySelector('#alList'); if (nl) al.innerHTML = nl.innerHTML; }
  const hl = box.querySelector('#hoList'); if (hl) { hl.innerHTML = notesListHtml(s); const n = notesOf(s).length; const h = box.querySelector('.ho-h'); if (h) h.innerHTML = `🤝 Übergabe${n ? ` <span class="ho-n">${n}</span>` : ''}`; }
  const rows = doneRows(s);
  box.querySelectorAll('[data-chk]').forEach((c) => {
    const r = rows.find((x) => x.item_id === c.dataset.chk); const on = !!r;
    c.checked = on; const li = c.closest('li'); if (li) li.classList.toggle('done', on);
    const sp = c.closest('label').querySelector('span'); const ex = sp.querySelector('.eq-by'); if (ex) ex.remove();
    if (on && r.done_by) sp.insertAdjacentHTML('beforeend', `<em class="eq-by">✓ ${esc(r.done_by)}</em>`);
  });
}
function startLive() {
  if (liveOn) return; liveOn = true;
  if (DEMO) {
    window.addEventListener('storage', (e) => { if (e.key === DemoStore.K) scheduleLive(); });
  } else {
    const ch = store.sb.channel('kom27-live');
    ['assignments', 'unavailability', 'technicians', 'plan', 'offers', 'offer_interest', 'excel_sync', 'kb_entries', 'equip_edits', 'messages', 'equip_done', 'handover_notes', 'alarms', 'equip_catalog', 'va_requests', 'fun_games'].forEach((tb) => ch.on('postgres_changes', { event: '*', schema: 'public', table: tb }, () => scheduleLive()));
    ch.subscribe((st) => { const d = $('#liveDot'); if (d) d.classList.toggle('on', st === 'SUBSCRIBED'); S.liveState = st; });
  }
  // Sicherheitsnetz: jede Minute und beim Zurückkehren zum Tab auffrischen
  setInterval(() => { if (!document.hidden) scheduleLive(0); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleLive(0); });
}
if (!DEMO) store.sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'PASSWORD_RECOVERY') { S.recovery = true; renderLogin(); return; }
  const em = session && session.user ? session.user.email.toLowerCase() : null;
  if (S.user && em !== S.user.email) { S.user = null; location.reload(); } // in anderem Tab ab-/umgemeldet
});
// Anmeldung in einem anderen Tab desselben Browsers → diese Seite neu laden
window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('sb-') && e.key.endsWith('-auth-token') && S.user) location.reload(); });
boot();
