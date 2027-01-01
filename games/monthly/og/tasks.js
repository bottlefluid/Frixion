// OG Frixion: how the game sees that a task is done. Everybody works in the real old pages; here it is read off what such a page writes
// into its database (db), what gets clicked in it (tap), and a look into it every second (PROBE).
//   n: { key: number }, sets: { key: [things that count once] }, both in the save
export const PREMIUM5 = ['void', 'crimson', 'emerald', 'sunset', 'glacier'];
export const PROBE = `(() => { const q = i => document.getElementById(i), h = q('search-input'), u = typeof UC === 'undefined' ? null : UC, a = {}; if (u) for (const k of ['cookiesAllTime', 'cookies', 'ggShecklesAllTime', 'snakeBest', 'stackBest', 'mergeBest', 'typingBest', 'simonBest', 'aimBest', 'brickBest', 'blastBest', 'crushBest', 'geoBest', 'memoryBest', 'mazeClr']) if (u[k]) a[k] = u[k]; return { s: typeof currentServerId === 'string' ? currentServerId : '', c: typeof currentChannelId === 'string' ? currentChannelId : '', a: typeof isAdmin !== 'undefined' && !!isAdmin, f: h && h.offsetParent ? h.value : '', u: a, o: !!document.querySelector('#ocrng, .ocrng, .oc-root'), g: typeof currentGameId === 'string' ? currentGameId : '', l: !!document.querySelector('.sfu-hand'), b: (() => { const n = document.querySelector('.sfu-nums'); return n && /Bots/.test(n.textContent) ? +n.querySelector('b').textContent.replace(/\\D/g, '') || 0 : 0; })(), t: !!document.querySelector('.chat-term-card'), w: innerWidth }; })()`;
// versions with a task that counts only the games opened in that version (key qg<number>)
const NEWLY = [423, 424, 425, 450];
const SPACE = ['supernova', 'eclipse', 'nebula', 'crimsonrift'];
export const GAME = { snake: u => u.snakeBest, stack: u => u.stackBest, cookie: u => Math.max(u.cookiesAllTime || 0, u.cookies || 0), typing: u => u.typingBest, gg: u => u.ggShecklesAllTime, merge: u => u.mergeBest, simon: u => u.simonBest, aim: u => u.aimBest, brick: u => u.brickBest, blast: u => u.blastBest, crush: u => u.crushBest, geo: u => u.geoBest, memory: u => (u.memoryBest ? 1 : 0), maze: u => String(u.mazeClr || '').replace(/[^1]/g, '').length };
const t = x => (x && typeof x === 'object' && x.$t) || 0, list = x => (Array.isArray(x) ? x : []);
// S: the save, me: the player's name, up: called when something counted. ver: the version on the screen as a number (1.5 is 105)
export function createTasks({ S, me, up, ver }) {
  const N = S.n, set = (k, v) => { if (!(v > (N[k] || 0))) return; N[k] = v; up(k); }, add = (k, n = 1) => set(k, (N[k] || 0) + n), mark = (k, x) => { const l = S.sets[k] || (S.sets[k] = []); x = String(x).slice(0, 40); if (l.includes(x) || l.length > 60) return; l.push(x); set(k, l.length); };
  const mine = new Map();   // message: what I reacted with, to tell a new one from an old one
  const owned = u => Object.entries(u).filter(([k, v]) => /^owned[A-Z]/.test(k) && Array.isArray(v)).flatMap(([k, v]) => v.map(x => k + x));
  const message = (w, og) => {
    const v = w.v, by = v.uid === me, id = w.p.split('/').pop(), text = String(v.text || ''), my = Object.entries(v.reactions || {}).filter(([, l]) => list(l).includes(me)).map(([e]) => e), was = mine.get(w.p) || []; mine.set(w.p, my);
    for (const e of my) if (!was.includes(e)) { mark('react', id); mark('emojis', e); }
    if (v.poll && JSON.stringify(v.poll.votes || {}).includes(JSON.stringify(me))) mark('vote', id); if (v.pinned) add1('pin'); if (!by) return; if (v.edited && w.op === 'update') { add1('edit'); mark('edits', id); } if (!w.n) return;
    if (text.trim()) { add('say'); if (S.small) add('sayphone'); if (ver() >= 434 && /^\|\|[\s\S]+\|\|$/.test(text.trim())) add1('slash'); if (og && ver() === 497 && text.trim().length >= 20) add1('last'); if (/\*\*[^*]+\*\*/.test(text)) mark('format', 'bold'); if (/(^|[^*])\*[^*\s][^*]*\*(?!\*)/.test(text) || /(^|\s)_[^_]+_/.test(text)) mark('format', 'italic'); if (/^\s*([-*]|\d+\.) \S/m.test(text)) mark('format', 'list'); if (/\|\|[\s\S]+\|\|/.test(text)) add1('spoiler'); }
    if (v.replyTo) { add1('reply'); mark('replies', id); } if ([v.attachment, ...list(v.attachments)].some(a => a && a.type === 'image')) add1('image'); if (v.poll) add1('poll'); if (v.sticker || v.stickers) add1('sticker'); if (v.forwarded) add1('forward'); if (v.attachment || list(v.attachments).length) add1('file');
  };
  const add1 = k => { if (!N[k]) set(k, 1); };
  const person = u => {
    if (u.premium === true && ver() < 105) add1('prem'); if (t(u.premiumUntil) || +u.premiumUntil) add1('prem2'); if (PREMIUM5.includes(u.theme)) mark('themes', u.theme); if (['ash', 'onyx'].includes(u.theme)) add1('ash');
    if (S.c0 === undefined) S.c0 = u.avatarColor || ''; else if (u.avatarColor && u.avatarColor !== S.c0) add1('color'); if (u.status && u.status !== 'online' && u.status !== 'offline') add1('status'); if (u.status === 'dnd' || u.dnd === true) add1('dnd'); if (String(u.bio || '').trim()) add1('bio'); if (/gradient/.test(String(u.bannerColor || '') + String(u.bannerGradient || ''))) add1('grad'); if (/^data:|^https/.test(u.avatarUrl || '') && u.avatarUrl !== S.p0) add1('pic');
    set('quest', list(u.claimedQuests).length); mark1(u); const l = owned(u); set('own', l.length); if (l.length) add1('buy'); if (list(u.ownedMusic).length) add1('song'); set('rush', l.filter(x => /gsr_/.test(x)).length); if (list(u.ownedFonts).length) add1('font'); if (u.equippedTitle) add1('title'); if (list(u.ownedProfileEffects).length) add1('effect'); if (list(u.ownedNameplates).length) add1('plate'); if (list(u.ownedThemes).some(x => SPACE.includes(x))) add1('space'); if (list(u.ownedAvatar).length) add1('avitem'); set('fav', list(u.favorites).length);
    if (u.displayName && u.displayName !== me) add1('name'); if (u.hideGarden === true && ver() >= 470) add1('garden'); if (u.avatar && Object.keys(u.avatar.colors || {}).length) add1('avatar');
  };
  const mark1 = u => { const d = u.claimedQuestsToday; if (d && typeof d === 'object') for (const x of Array.isArray(d) ? d : list(d.ids)) mark('questday', new Date().toISOString().slice(0, 10) + x); const n = (list(u.claimedQuests).length) + (N.questday || 0); set('quest', n); };
  return {
    db(l) {
      for (const w of l) { const p = w.p.split('/'), v = w.v; if (!v) continue;
        if (p[0] === 'users' && p[1] === me) { if (p.length === 2) person(v); else if (p[3] === 'bookmarks' && list(v.items).length) add1('book'); }
        else if (p[0] === 'servers') { const og = p[1] === 'og'; if (p[p.length - 2] === 'messages') message(w, og); else if (p.length === 2) { if (!og && v.ownerId === me) { if (w.n) { add1('server'); mark('servers', p[1]); } const r = list(v.roles).filter(r => r && r.id !== 'everyone').length; if (r) add1('role'); set('roles', r); } } else if (p[2] === 'channels' && !og) { if (w.n && v.name !== 'general') mark('newchan', p[3]); if (list(v.visibleToRoles).length || Object.values(v.overwrites || {}).some(o => o && list(o.deny).includes('viewChannels'))) add1('hide'); if (w.n && v.type === 'voice') add1('vchan'); } else if (w.n && p[2] === 'categories') add1('cat'); else if (w.n && p[2] === 'threads') add1('thread'); else if (w.n && p[2] === 'events') add1('event'); }
        else if ((p[0] === 'dms' || p[0] === 'groupDMs') && p[2] === 'messages') message(w, false);
        else if (p[0] === 'customEmojis' && w.n) add1('emoji'); else if (p[0] === 'redeemCodes' && v.redeemedBy === me) add1('code'); else if (p[0] === 'rngSaves') { const q = v.stats || {}; set('ocroll', +v.rolls || 0); const had = Object.values(v.fish || {}).reduce((a, b) => a + (+b || 0), 0); if (+q.fish) set('fish', +q.fish); else if (had > (S.fish0 || 0)) add('fish', had - (S.fish0 || 0)); S.fish0 = had; set('pickups', +q.pickups || 0); set('ocpot', +q.potions || 0); } else if (p[0] === 'eggs') { set('eggs', list(v.found).length); if (list(v.found).includes('checkmatesapphire')) add1('chess'); } }
    },
    // what the old server said yes to (room.js): n the route, b what was asked, r the answer
    srv(d) {
      const b = d.b || {}, r = d.r || {}; if (!d.n || r.ok === false) return;
      if (d.n === 'casino' && (+r.stake > 0 || b.action === 'start')) { add('bet'); mark('bets', b.game); } else if (d.n === 'earn') add('earn', Math.max(0, +r.paid || +r.given || +r.added || 0));
      else if (d.n === 'bank') { if (b.action === 'create') add1('card'); if (b.action === 'add_method' || b.action === 'set_default') add1('paycard'); }
      else if (d.n === 'hack') { if (r.discovered) add1('market'); } else if (d.n === 'buy') { if (ver() >= 487) add1('order'); if (b.bundle) add1('bundle'); }
      else if (d.n === 'jobs') { if (b.action === 'take') add1('job'); if (r.over) add1('shift'); } else if (d.n === 'hall') { add1('hall'); if (b.action === 'buy') add1('hallbuy'); }
      else if (d.n === 'unusual') { if (b.action === 'board') add1('ride'); if (b.action === 'floor' && !b.inside && r.paid && r.paid.caps) add('floors'); if (b.action === 'buy') add1('ridebuy'); }
    },
    store(o) { if (Object.entries(o).some(([k, v]) => /plugin/i.test(k) && /true|:1/.test(v))) add1('plugin'); if (Object.entries(o).some(([k, v]) => /mute/i.test(k) && v && v !== '0' && v !== '[]' && v !== '{}')) add1('mute'); },
    tap(l) { const s = l.join(' '); if (/pane-updates/.test(s)) add1('log'); if (/#rail-explore/.test(s)) add1('explore'); if (/pane-app\b(?!l)/.test(s)) add1('apptab'); if (/data-ocrng/.test(s)) S.oc0 = ver(); },
    look(p) { if (!p) return; if (p.s === 'og' && p.c) mark('chan', p.c); if (p.a) add1('admin'); if (String(p.f || '').trim().length > 1) add1('search'); for (const [k, f] of Object.entries(GAME)) { const n = Math.floor(f(p.u) || 0); if (n) set('g:' + k, n); } S.small = p.w < 620; if (p.g) { mark('games', p.g); if (NEWLY.includes(ver())) mark('qg' + ver(), p.g); } if (p.l) add1('slapfall'); if (p.b) set('bots', p.b); if (p.t && ver() >= 484) add1('term'); if (p.o && ver() >= 438) add1('oc21'); if (p.o) add1(ver() < 437 ? 'oc' : ver() < 446 ? 'oc20' : 'oc27'); if (p.w < 620) { add1('phone'); if (ver() >= 430) add1('phone30'); } },
    add, set, mark,
  };
}
