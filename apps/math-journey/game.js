/* Math Journey: presentation only. All learning and progress rules come from MJ. */
(() => {
  'use strict';
  const MJ = window.MJ;
  const app = document.getElementById('app');
  const modal = document.getElementById('modal');
  const announcer = document.getElementById('announcer');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let p = MJ.loadProgress();
  let screen = 'title', worldId = 'counting', session = null, audio = null, returnFocus = null;
  let screenTimers = [];
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const world = () => MJ.WORLDS.find(w => w.id === worldId);
  const buddy = w => w.buddy.split(' ').pop();
  const button = (label, action, cls = 'secondary', extra = '') => `<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
  const stars = n => `<span class="stars" role="img" aria-label="${n} out of 3 stars">${[1,2,3].map(i => `<span aria-hidden="true" class="${i > n ? 'empty' : ''}">★</span>`).join('')}</span>`;
  function later(fn, ms) { screenTimers.push(setTimeout(fn, ms)); }
  function announce(text) { announcer.textContent = text; }
  function show(html, name) {
    screenTimers.forEach(clearTimeout); screenTimers = [];
    screen = name; app.innerHTML = `<div class="screen ${name === 'title' ? 'title-screen' : ''}">${html}</div>`;
    window.scrollTo({top:0, behavior:'instant'});
    const heading = app.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
  }
  function initAudio() {
    if (!p.sound) return;
    try { const Context = window.AudioContext || window.webkitAudioContext; if (!audio && Context) audio = new Context(); if (audio && audio.state === 'suspended') audio.resume().catch(() => {}); } catch (_) { /* Audio is optional. */ }
  }
  function sound(kind) {
    if (!p.sound || !audio) return;
    const tones = {tap:[440],correct:[523,659,784],wrong:[280,240],star:[784,1047],fanfare:[523,659,784,1047],hit:[330,660]}[kind] || [440];
    try { tones.forEach((frequency, i) => { const oscillator = audio.createOscillator(), gain = audio.createGain(), start = audio.currentTime + i * .1;
      oscillator.type = 'sine'; oscillator.frequency.value = frequency; gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(.075, start + .012); gain.gain.exponentialRampToValueAtTime(.001, start + .22); oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(start); oscillator.stop(start + .25);
    }); } catch (_) { /* Keep playing when browser audio is unavailable. */ }
  }
  function burst() {
    if (reduced.matches) return;
    const container = document.getElementById('particles');
    for (let i = 0; i < 30; i++) { const particle = document.createElement('i'); particle.className = 'particle'; particle.style.cssText = `left:${35 + Math.random()*30}%;top:40%;background:${['#ffd45b','#75bba1','#c89be1','#75b9df','#ef9e89'][i%5]};--dx:${(Math.random()-.5)*500}px;--dy:${(Math.random()-.4)*550}px;border-radius:${i%2 ? '50%' : '2px'};`; container.appendChild(particle); setTimeout(() => particle.remove(), 1300); }
  }
  function guide() { return `<svg viewBox="0 0 170 170" aria-hidden="true"><path d="M85 10 Q94 9 103 48 L145 48 Q162 50 149 66 L118 94 L129 139 Q132 155 116 147 L85 126 L48 149 Q33 155 39 138 L48 94 L16 67 Q3 53 21 50 L64 48 Z" fill="#ffd45b" stroke="#d5a63c" stroke-width="4" stroke-linejoin="round"/><ellipse cx="65" cy="79" rx="5" ry="7" fill="#234b43"/><ellipse cx="104" cy="79" rx="5" ry="7" fill="#234b43"/><path d="M73 94 Q85 106 97 94" fill="none" stroke="#234b43" stroke-width="4" stroke-linecap="round"/><ellipse cx="53" cy="94" rx="9" ry="5" fill="#efac70"/><ellipse cx="116" cy="94" rx="9" ry="5" fill="#efac70"/><path d="M67 40 L74 24" stroke="#fff4c1" stroke-width="5" stroke-linecap="round"/></svg>`; }
  function monster() { return `<svg class="monster" viewBox="0 0 110 100" aria-hidden="true"><path d="M20 37 L15 16 L37 27 M75 27 L96 16 L90 40" fill="#b29ad3" stroke="#8262aa" stroke-width="3"/><rect x="14" y="29" width="83" height="64" rx="29" fill="#b29ad3"/><path d="M36 23 L31 6 L49 14 L57 2 L65 15 L83 7 L77 24Z" fill="#ffd45b"/><circle cx="40" cy="55" r="10" fill="white"/><circle cx="73" cy="55" r="10" fill="white"/><circle cx="42" cy="56" r="4" fill="#234b43"/><circle cx="71" cy="56" r="4" fill="#234b43"/><path d="M44 74 Q56 85 69 73" fill="none" stroke="#234b43" stroke-width="4" stroke-linecap="round"/></svg>`; }
  function island(w, index) {
    const arts = [
      '<path d="M50 77 Q75 34 108 72 Q140 34 166 78" fill="#8fcf66"/><path d="M55 72v-18m-7 7 7-7 8 7M148 73V52" stroke="#438154" stroke-width="4"/><g fill="#fff9df"><circle cx="48" cy="62" r="5"/><circle cx="58" cy="53" r="5"/><circle cx="148" cy="50" r="8"/></g><circle cx="148" cy="50" r="3" fill="#ffc948"/>',
      '<path d="M25 88 Q76 64 121 90 T191 87" fill="none" stroke="#67c5d3" stroke-width="9"/><path d="M115 76L121 32" stroke="#9c7645" stroke-width="6"/><path d="M120 35Q97 11 81 34Q105 27 120 40Q136 12 155 29Q132 26 120 40Q151 30 157 48" fill="#56a46b"/><path d="M49 66V36M27 40Q49 10 72 40Z" fill="#ef9b81" stroke="#c28358" stroke-width="2"/>',
      '<g fill="#41896c"><path d="M40 79L66 18L92 79Z"/><path d="M96 82L130 4L166 82Z"/></g><g fill="#70b292"><path d="M49 54L66 18L82 54Z"/><path d="M108 53L130 4L153 53Z"/></g><path d="M66 73V91M131 73V91" stroke="#987251" stroke-width="7"/>',
      '<path d="M28 86L77 17L119 86Z" fill="#689bba"/><path d="M78 87L130 1L182 87Z" fill="#83b3cc"/><path d="M57 45L77 17L95 45L79 38L70 47Z M110 35L130 1L150 35L134 28L124 39Z" fill="#fffef7"/>',
      '<path d="M26 88Q69 19 115 82Q149 42 187 88" fill="#eab968"/><path d="M128 76V36m0 21h-13V44m13 8h13V30" fill="none" stroke="#619b74" stroke-width="9" stroke-linecap="round"/><path d="M37 85Q70 66 94 80" fill="none" stroke="#ffe2a0" stroke-width="4"/>',
      '<path d="M31 83L51 29L91 18L134 24L171 82Z" fill="#9786bb"/><path d="M85 27Q90 61 74 91L123 96Q111 56 119 25" fill="#8ad7e5"/><path d="M99 32Q104 60 94 86" fill="none" stroke="#d9ffff" stroke-width="6"/><ellipse cx="104" cy="95" rx="55" ry="9" fill="#94dae3"/>',
      '<rect x="76" y="25" width="61" height="68" rx="5" fill="#ebacaf"/><path d="M64 30L106 0L148 30Z" fill="#b2688d"/><circle cx="107" cy="49" r="18" fill="#fff4d6" stroke="#b2688d" stroke-width="4"/><path d="M107 37V49L117 55" fill="none" stroke="#45695c" stroke-width="3"/><rect x="97" y="75" width="19" height="20" rx="8" fill="#b2688d"/>',
      '<path d="M35 91L78 33L102 63L135 15L181 91Z" fill="#85a4a5"/><path d="M119 40L135 15L150 42L135 36Z" fill="#fff9dc"/><path d="M76 12L83 27L99 29L87 40L90 56L76 48L61 56L65 40L52 29L69 27Z" fill="#ffe078" stroke="#d3a747" stroke-width="2"/>'
    ];
    return `<svg class="island-svg" viewBox="0 0 210 140" aria-hidden="true"><ellipse cx="105" cy="121" rx="81" ry="10" fill="#45745b12"/><path d="M18 88Q35 128 105 130Q174 128 192 88Z" fill="#bfaa7c"/><ellipse cx="105" cy="88" rx="88" ry="28" fill="${w.color}"/><ellipse cx="105" cy="83" rx="79" ry="21" fill="#ffffff30"/>${arts[index]}<g fill="#fff9df"><circle cx="41" cy="92" r="3"/><circle cx="157" cy="100" r="3"/><circle cx="174" cy="86" r="2"/></g></svg>`;
  }
  function stats() { return `<div class="stats"><span class="pill" aria-label="${MJ.totalStars(p)} of ${MJ.MAX_STARS} stars">⭐ ${MJ.totalStars(p)}<span class="total"> / ${MJ.MAX_STARS}</span></span><span class="pill" aria-label="${p.coins} coins">🪙 ${p.coins}</span></div>`; }
  function header(back = 'map') { return `<header class="topbar map-topbar"><div class="brand">${button('←',back,'icon-button','aria-label="Back"')}<span>${esc(p.player.avatar)}</span><span class="player-name">${esc(p.player.name || 'Explorer')}</span></div><div class="top-actions">${stats()}${button('📒','stickers','icon-button','aria-label="Sticker book"')}${button('⚙️','settings','icon-button','aria-label="Settings"')}</div></header>`; }
  function title() {
    show(`<header class="topbar"><div class="brand"><span>✦</span> LUQMAN’S LITTLE WORLDS</div>${stats()}</header><section class="title-layout"><div class="title-copy"><p class="eyebrow">Big discoveries for little minds</p><h1 class="title-logo">Math<span>Journey</span></h1><p class="subtitle">A little curiosity. A big adventure.<br>Let’s see where numbers take you!</p>${button('Start adventure <span aria-hidden="true">→</span>','start','primary start-button')}<p class="tiny">8 magical worlds · 40 little adventures · Endless “aha!”</p></div><div class="hero-art"><svg viewBox="0 0 480 440" aria-hidden="true"><circle cx="244" cy="208" r="174" fill="#d8eedc"/><circle cx="244" cy="208" r="148" fill="none" stroke="#fff9df" stroke-width="2" stroke-dasharray="5 10"/><path d="M62 284Q125 386 245 383Q369 382 421 282" fill="#bdad7f"/><ellipse cx="241" cy="279" rx="180" ry="70" fill="#8ec77a"/><ellipse cx="241" cy="263" rx="173" ry="58" fill="#b4db91"/><path d="M108 271Q145 230 211 275T348 264" fill="none" stroke="#f9efc5" stroke-width="25" stroke-linecap="round"/><path d="M92 266L92 214M367 254V181" stroke="#8f8960" stroke-width="10"/><circle cx="92" cy="202" r="34" fill="#589e75"/><circle cx="367" cy="173" r="43" fill="#6bb181"/><circle cx="352" cy="158" r="12" fill="#89c393"/><path d="M146 310l5-13 5 13 13 2-10 9 3 13-11-7-12 7 3-13-10-9Z" fill="#fff4c9"/><text x="296" y="309" font-size="49">🐰</text><g fill="#fffaf0"><circle cx="115" cy="286" r="5"/><circle cx="383" cy="279" r="5"/><circle cx="281" cy="235" r="4"/></g><g fill="#e6b742" font-family="Fredoka, sans-serif" font-size="35"><text x="63" y="124" transform="rotate(-15 63 124)">2</text><text x="357" y="87" transform="rotate(15 357 87)">+</text><text x="393" y="332">✦</text><text x="151" y="62">✧</text></g></svg><div class="hero-buddy">${guide()}</div><div class="art-label">Your next “I did it!” starts here.</div></div></section><footer class="feature-row"><span>🌱 Grow at your pace</span><span>✨ Learn through play</span><span>💛 Every try counts</span></footer>`, 'title');
  }
  function openDialog(html) { returnFocus = document.activeElement; modal.innerHTML = html; modal.showModal(); }
  function closeDialog() { if (modal.open) modal.close(); }
  modal.addEventListener('close', () => { if (returnFocus && returnFocus.isConnected) returnFocus.focus(); returnFocus = null; });
  function profile() {
    const editing = screen === 'settings';
    const avatars = ['🧒','👧','🐰','🦊','🐼','🐸','🦄','🐯'];
    openDialog(`<h2 id="modal-title">${editing ? 'Your explorer' : 'Hello, adventurer!'}</h2><p>${editing ? 'Change your name or pick a new pal.' : 'Every great journey starts with you.'}</p><form id="profile-form"><label for="player-name">Your name <small>(optional)</small></label><input id="player-name" name="name" maxlength="24" autocomplete="given-name" placeholder="Explorer" value="${esc(p.player.name)}"><label>Pick your adventure pal</label><div class="avatar-grid">${avatars.map(a => `<button type="button" data-avatar="${a}" aria-label="Choose ${a} avatar" aria-pressed="${a === p.player.avatar}" class="${a === p.player.avatar ? 'selected' : ''}">${a}</button>`).join('')}</div><div class="dialog-actions">${editing ? button('Cancel','close-dialog') : ''}<button class="primary" type="submit">${editing ? 'Save' : 'Let’s explore →'}</button></div></form>`);
    let chosen = p.player.avatar;
    modal.querySelectorAll('[data-avatar]').forEach(b => b.addEventListener('click', () => { chosen = b.dataset.avatar; modal.querySelectorAll('[data-avatar]').forEach(a => { a.classList.toggle('selected', a === b); a.setAttribute('aria-pressed', String(a === b)); }); }));
    modal.querySelector('form').addEventListener('submit', event => { event.preventDefault(); p.player = {name:modal.querySelector('input').value.trim(),avatar:chosen}; p.profileComplete = true; MJ.saveProgress(p); closeDialog(); if (editing) settings(); else map(); });
  }
  function map() {
    const current = MJ.WORLDS.filter(w => MJ.isUnlocked(p,w.id,1)).slice(-1)[0];
    const points = MJ.WORLDS.map((w,i) => ({x:i%2 === 0 ? 29 : 71,y:65+i*190}));
    const path = points.map((pt,i) => i === 0 ? `M${pt.x*7.6} ${pt.y+65}` : `C${points[i-1].x*7.6} ${pt.y-35},${pt.x*7.6} ${pt.y-35},${pt.x*7.6} ${pt.y+65}`).join(' ');
    show(`${header('title')}<section class="page-heading"><p class="eyebrow">A world of wonder awaits</p><h1>Your adventure map</h1><p class="subtitle">Follow the trail. Find your sparkle.</p></section><div class="map-banner"><div><strong>Next stop: ${esc(current.name)}</strong><small>Earn a star to open the next little adventure.</small></div><span aria-hidden="true" style="font-size:34px">🧭</span></div><div class="map-scene"><svg class="map-path" viewBox="0 0 760 1650" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="#d2e4d1" stroke-width="35" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#fffef1" stroke-width="7" stroke-dasharray="2 19" stroke-linecap="round"/><g fill="#a9ccb4" font-size="24"><text x="520" y="115">✧</text><text x="85" y="470">✦</text><text x="610" y="850">✧</text><text x="110" y="1230">✦</text></g></svg>${MJ.WORLDS.map((w,i) => { const unlocked = MJ.isUnlocked(p,w.id,1); return `<div class="world-node ${unlocked ? '' : 'locked'}" style="left:${points[i].x}%;top:${(points[i].y / 1650)*100}%"><button data-world="${w.id}" ${unlocked ? '' : 'disabled'} aria-label="${esc(w.name)}, ages ${w.age}${unlocked ? '' : ', locked'}">${island(w,i)}${w.id === current.id ? `<span class="map-avatar">${esc(p.player.avatar)}</span>` : ''}${unlocked ? '' : '<span class="locked-badge" aria-hidden="true">🔒</span>'}<span class="world-name">${esc(w.name)}</span><span class="world-meta">${unlocked ? `WORLD ${i+1} · AGES ${w.age}` : 'Finish the previous world to unlock'}</span></button></div>`; }).join('')}</div><p class="play-footer">One small step. A whole lot of possibility. ✦</p>`, 'map');
  }
  function worldScreen() {
    const w = world(); document.documentElement.style.setProperty('--accent',w.color);
    show(`${header()}<section class="world-view"><div class="page-heading"><p class="eyebrow">World ${MJ.WORLDS.indexOf(w)+1} · Ages ${w.age}</p><h1>${esc(w.name)}</h1></div><div class="buddy-intro"><span class="buddy-emoji" aria-hidden="true">${buddy(w)}</span><div class="speech"><strong>${esc(w.buddy.slice(0,w.buddy.lastIndexOf(' ')))}</strong><p>${esc(w.blurb)}</p></div></div><div class="level-trail">${Array.from({length:MJ.LEVELS_PER_WORLD},(_,i) => { const level = i+1, unlocked = MJ.isUnlocked(p,w.id,level), boss = level === MJ.LEVELS_PER_WORLD; return `<div class="level-wrap"><button class="level-node ${boss ? 'boss-node' : ''}" data-level="${level}" ${unlocked ? '' : 'disabled'} aria-label="${boss ? esc(MJ.BOSSES[w.id]) : `Level ${level}`}${unlocked ? '' : ', locked'}">${unlocked ? (boss ? '👑' : level) : '🔒'}</button><div>${stars(MJ.starsFor(p,w.id,level))}</div><div class="level-label">${boss ? esc(MJ.BOSSES[w.id]) : ['A little beginning','Finding your feet','On a roll','Shine a little brighter'][i]}</div></div>`; }).join('')}</div>${raceEntry(w)}</section>`, 'world');
  }
  function raceEntry(w) {
    const unlocked = MJ.raceUnlocked(p,w.id), best = p.race.best[w.id];
    const medal = {gold:'🥇',silver:'🥈',bronze:'🥉',finish:'🏁'};
    return `<button class="race-entry" data-action="race" ${unlocked ? '' : 'disabled'}><span class="race-entry-flag" aria-hidden="true">🏁</span><span><strong>Turbo Race</strong><small>${unlocked ? 'Pick your ride. Find your lane. Let’s zoom!' : 'Earn a star on level 1 to unlock'}</small>${best ? `<small>${medal[best.medal]} Best: ${best.correct}/${MJ.RACE.gates} · ${Math.floor(best.time/60)}:${String(Math.floor(best.time%60)).padStart(2,'0')}</small>` : ''}</span><span aria-hidden="true">${unlocked ? '→' : '🔒'}</span></button>`;
  }
  function openRace() {
    if (!MJ.raceUnlocked(p,worldId) || !window.MJRace) return;
    window.MJRace.open(worldId,{app,p,show,visual,announce,burst,back:worldScreen});
  }
  function pie(parts, shaded, shape = 'circle', start = 0) {
    let art = '';
    if (shape === 'bar') start = Math.min(start, parts - shaded);   // keep bar shading in one block
    for (let i = 0; i < parts; i++) { const fill = ((i-start+parts)%parts < shaded) ? '#8a63d2' : '#f4f0fa';
      if (shape === 'bar') art += `<rect x="${10+i*220/parts}" y="65" width="${220/parts}" height="90" fill="${fill}" stroke="#4b3a73" stroke-width="2.5"/>`;
      else { const a = i*2*Math.PI/parts-Math.PI/2, b = (i+1)*2*Math.PI/parts-Math.PI/2; art += `<path d="M120 110 L${120+90*Math.cos(a)} ${110+90*Math.sin(a)} A90 90 0 ${parts === 1 ? 1 : 0} 1 ${120+90*Math.cos(b)} ${110+90*Math.sin(b)} Z" fill="${fill}" stroke="#4b3a73" stroke-width="2.5"/>`; }
    }
    const outline = shape === 'bar' ? '<rect x="10" y="65" width="220" height="90" fill="none" stroke="#4b3a73" stroke-width="4" rx="3"/>' : '<circle cx="120" cy="110" r="90" fill="none" stroke="#4b3a73" stroke-width="4"/>';
    return `<svg viewBox="0 0 240 220" role="img" aria-label="A ${shape === 'bar' ? 'bar' : 'circle'} split into ${parts} equal parts, some coloured">${art}${outline}</svg>`;
  }
  function visual(q) {
    const v = q.visual; if (!v) return '';
    let content = '';
    const objects = (count,crossed=0,cols=Math.min(5,count)) => `<div class="object-grid" role="img" aria-label="${count} pictures${crossed ? `, ${crossed} crossed out` : ''}" style="--cols:${cols};grid-template-columns:repeat(${cols},minmax(0,1fr))">${Array.from({length:count},(_,i) => `<span class="${i >= count-crossed ? 'crossed' : ''}">${esc(v.emoji)}</span>`).join('')}</div>`;
    if (v.type === 'objects') { content = v.op === '+' ? `<div class="object-add">${objects(v.count)}<span class="operator">+</span>${objects(v.count2)}</div>` : objects(v.count,v.crossed || 0); if (v.groups) content += `<div class="plates" role="img" aria-label="${v.groups} empty sharing plates">${'<span class="plate" aria-hidden="true"></span>'.repeat(v.groups)}</div>`; }
    if (v.type === 'array') content = objects(v.rows*v.cols,0,v.cols).replace('class="object-grid"','class="object-grid array-grid"').replace(/aria-label="[^"]*"/,`aria-label="${v.rows} rows of ${v.cols}"`);
    if (v.type === 'pie') content = pie(v.parts,v.shaded,v.shape,v.start || 0);
    if (v.type === 'pie2') content = `<div class="pie-pair">${[v.a,v.b].map(f => `<figure>${pie(f[1],f[0])}<figcaption>${f[0]}/${f[1]}</figcaption></figure>`).join('')}</div>`;
    if (v.type === 'clock') { content = `<svg viewBox="0 0 240 240" role="img" aria-label="Analogue clock. Read the hour and minute hands."><rect x="72" y="10" width="96" height="220" rx="30" fill="#e7bf84"/><circle cx="120" cy="120" r="106" fill="#ffe3a4" stroke="#d9ab66" stroke-width="5"/><circle cx="120" cy="120" r="94" fill="#fffdf3"/>${Array.from({length:60},(_,i) => `<path d="M120 30v${i%5 === 0 ? 7 : 3}" transform="rotate(${i*6} 120 120)" stroke="#8ba295" stroke-width="${i%5 === 0 ? 2 : 1}"/>`).join('')}${Array.from({length:12},(_,i) => { const n=i+1,a=n*Math.PI/6; return `<text x="${120+74*Math.sin(a)}" y="${120-74*Math.cos(a)+6}" text-anchor="middle" font-family="Nunito,sans-serif" font-size="18" font-weight="900" fill="#234b43">${n}</text>`; }).join('')}<path d="M120 120V72" transform="rotate(${(v.h%12+v.m/60)*30} 120 120)" stroke="#234b43" stroke-width="9" stroke-linecap="round"/><path d="M120 120V47" transform="rotate(${v.m*6} 120 120)" stroke="#5f98b3" stroke-width="6" stroke-linecap="round"/><circle cx="120" cy="120" r="7" fill="#d8a33c"/></svg>`; }
    if (v.type === 'numberline') { const target = v.mark + (/before/i.test(q.prompt) ? -1 : 1), range = v.max-v.min; content = `<svg class="numberline" viewBox="0 0 520 110" role="img" aria-label="Number line from ${v.min} to ${v.max} with one number missing"><path d="M20 48H500" stroke="#7da897" stroke-width="4"/>${Array.from({length:range+1},(_,i) => { const n=v.min+i,x=30+i*460/range; return `<path d="M${x} 40v16" stroke="#7da897" stroke-width="3"/>${n === v.mark ? `<circle cx="${x}" cy="80" r="21" fill="#ffe09a"/>` : ''}<text x="${x}" y="88" text-anchor="middle" font-family="Nunito,sans-serif" font-size="23" font-weight="900" fill="#234b43">${n === target ? '?' : n}</text>`; }).join('')}</svg>`; }
    return `<div class="visual">${content}</div>`;
  }
  function startLevel(level) {
    if (!MJ.isUnlocked(p,worldId,level)) return;
    session = {level,data:MJ.buildLevel(worldId,level),index:0,correct:0,hints:0,streak:0,hearts:0,answered:false,input:'',hintShown:false,recorded:false};
    session.hearts = session.data.hearts; play();
  }
  function play() {
    const s = session, q = s.data.questions[s.index], w = world();
    s.answered = false; s.input = ''; s.hintShown = false;
    show(`<section class="play-shell"><header class="play-top">${button('×','quit','icon-button','aria-label="Quit level"')}<div class="progress-area"><div class="progress-meta"><span>Level ${s.level} · ${esc(w.name)}</span><span>${s.index+1} / ${s.data.total}</span></div><div class="track" role="progressbar" aria-label="Questions completed" aria-valuenow="${s.index}" aria-valuemin="0" aria-valuemax="${s.data.total}"><span style="width:${s.index/s.data.total*100}%"></span></div></div><span class="streak" aria-label="Streak ${s.streak}">🔥 ${s.streak}</span></header>${s.data.boss ? `<div class="boss-panel">${monster()}<div class="boss-info"><strong>${esc(s.data.bossName)}</strong><div class="track" role="progressbar" aria-label="Boss health" aria-valuenow="${s.data.total-s.correct}" aria-valuemin="0" aria-valuemax="${s.data.total}"><span style="width:${(s.data.total-s.correct)/s.data.total*100}%"></span></div><div class="hearts" aria-label="${s.hearts} hearts remaining">${'💚'.repeat(s.hearts)}${'🤍'.repeat(s.data.hearts-s.hearts)}</div></div></div>` : ''}<div class="question-card"><div class="question-tools"><p class="eyebrow">${s.data.boss ? 'A friendly boss challenge' : 'Take your time. You’ve got this.'}</p>${button('💡 Hint','hint','hint-button')}</div><h1>${esc(q.prompt)}</h1>${visual(q)}<div id="hint-area"></div>${q.mode === 'choice' ? `<div class="answers">${q.choices.map((c,i) => `<button class="answer" data-answer="${esc(c)}"><small aria-hidden="true">${i+1}</small>${esc(c)}</button>`).join('')}</div>` : `<input class="answer-display" aria-label="Your answer" placeholder="?" inputmode="${matchMedia('(pointer: coarse)').matches ? 'none' : q.answer.includes('/') || q.answer.includes(':') ? 'text' : 'numeric'}" autocomplete="off" maxlength="16"><div class="keypad">${['1','2','3','4','5','6','7','8','9','⌫','0','✓'].concat(q.answer.includes('/') ? ['/'] : [],q.answer.includes(':') ? [':'] : []).map(k => `<button data-key="${k}" class="${k === '✓' ? 'submit-key' : ''}" aria-label="${k === '⌫' ? 'Backspace' : k === '✓' ? 'Check answer' : k === '/' ? 'Fraction slash' : k === ':' ? 'Time colon' : k}">${k}</button>`).join('')}</div>`}<div id="feedback"></div></div><p class="play-footer">${buddy(w)} ${esc(w.buddy.split(' ').slice(0,-1).join(' '))} is cheering you on!${q.mode === 'choice' ? ' · Use number keys to choose.' : ''}</p></section>`, 'play');
    announce(`Question ${s.index+1} of ${s.data.total}. ${q.prompt}`);
    const input = app.querySelector('.answer-display'); if (input) input.addEventListener('input', () => { input.value = input.value.replace(q.answer.includes('/') ? /[^0-9/]/g : q.answer.includes(':') ? /[^0-9:]/g : /[^0-9]/g,'').slice(0,16); s.input = input.value; });
  }
  function keyInput(key) {
    if (!session || session.answered) return;
    const input = app.querySelector('.answer-display'); if (!input) return;
    if (key === '✓') { submit(input.value); return; }
    input.value = key === '⌫' ? input.value.slice(0,-1) : (input.value+key).slice(0,16); session.input = input.value;
  }
  function submit(given) {
    const s = session; if (!s || s.answered || !String(given).trim()) return;
    const q = s.data.questions[s.index], right = MJ.checkAnswer(q,given); s.answered = true;
    const bar = app.querySelector('.progress-area .track'); if (bar) { bar.setAttribute('aria-valuenow', s.index+1); bar.firstElementChild.style.width = `${(s.index+1)/s.data.total*100}%`; }
    if (right) { s.correct++; s.streak++; p.streakBest = Math.max(p.streakBest,s.streak); MJ.saveProgress(p); sound(s.data.boss ? 'hit' : 'correct'); burst(); }
    else { s.streak = 0; if (s.data.boss) s.hearts--; sound('wrong'); }
    app.querySelectorAll('[data-answer]').forEach(b => { b.disabled = true; if (MJ.checkAnswer(q,b.dataset.answer)) b.classList.add('correct'); else if (b.dataset.answer === String(given)) b.classList.add('chosen-wrong'); });
    app.querySelectorAll('[data-key],.hint-button,.answer-display').forEach(b => { b.disabled = true; });
    app.querySelector('.streak').textContent = `🔥 ${s.streak}`; app.querySelector('.streak').setAttribute('aria-label',`Streak ${s.streak}`);
    if (s.data.boss) { const hp = app.querySelector('.boss-info .track'); hp.setAttribute('aria-valuenow',s.data.total-s.correct); hp.firstElementChild.style.width = `${(s.data.total-s.correct)/s.data.total*100}%`; const hearts = app.querySelector('.hearts'); hearts.innerHTML = '💚'.repeat(s.hearts)+'🤍'.repeat(s.data.hearts-s.hearts); hearts.setAttribute('aria-label',`${s.hearts} hearts remaining`); if (right) app.querySelector('.monster').classList.add('hit'); }
    const failed = s.data.boss && s.hearts === 0, last = s.index+1 >= s.data.total || failed;
    const message = right ? ['You’ve got it!','Brilliant thinking!','Look at you go!'][s.index%3] : `Nice try! The answer is ${q.answer}.`;
    app.querySelector('#feedback').innerHTML = `<div class="feedback ${right ? '' : 'wrong'}"><strong>${right ? '✨' : '🌱'} ${esc(message)}</strong><p>${esc(q.explain)}${failed ? ' Let’s take a breath. You can try again!' : ''}</p>${button(last ? 'See how you did →' : 'Next question →','next-question','primary')}</div>`;
    announce(`${message} ${q.explain}${failed ? ' No hearts left. You can try again.' : ''}`);
    app.querySelector('[data-action="next-question"]').focus({preventScroll:true});
    app.querySelector('#feedback').scrollIntoView({block:'nearest',behavior:reduced.matches ? 'auto' : 'smooth'});
  }
  function results() {
    const s = session; if (s.recorded) return; s.recorded = true;
    const failed = s.data.boss && s.hearts === 0;
    const earned = MJ.scoreLevel(s.correct,s.data.total,s.hints>0,failed), reward = MJ.recordResult(p,worldId,s.level,earned);
    const next = nextLevel();
    show(`${header()}<section class="result-card"><p class="eyebrow">${esc(world().name)} · Level ${s.level}</p><div class="result-stars" role="img" aria-label="${earned} out of 3 stars">${[1,2,3].map(i => `<span aria-hidden="true" class="${i>earned ? 'empty' : ''}">⭐</span>`).join('')}</div><h1>${earned === 3 ? 'You’re a shining star!' : earned > 0 ? 'Look how far you’ve come!' : 'Every try helps you grow!'}</h1><p class="subtitle">${earned > 0 ? 'A little braver. A little wiser. A little more you.' : 'Take a breath, keep your curiosity, and give it another go.'}</p><div class="result-stats"><div><strong>${s.correct} / ${s.data.total}</strong><small>correct answers</small></div><div><strong>🪙 +<span id="coin-count">0</span></strong><small>${reward.newBest ? 'new personal best!' : 'coins earned'}</small></div></div>${s.hints ? '<p class="tiny">Good explorers ask for help. Try without hints for 3 stars!</p>' : ''}${reward.sticker ? `<div class="sticker-reveal"><span>${reward.sticker}</span><strong>A new friend for your sticker book!</strong><p>${esc(world().buddy)}</p></div>` : ''}<div class="result-actions">${next && MJ.isUnlocked(p,next.id,next.level) ? button('Next adventure →','next-level','primary') : ''}<div class="row" style="justify-content:center">${button('↻ Play again','replay')}${button('Adventure map','map')}</div></div></section>`, 'results');
    if (earned > 0) { burst(); sound('fanfare'); [0,1,2].slice(0,earned).forEach(i => later(() => sound('star'),300+i*220)); }
    const counter = document.getElementById('coin-count');
    if (reduced.matches) counter.textContent = reward.coinsEarned;
    else for (let i=1;i<=20;i++) later(() => { counter.textContent = Math.round(reward.coinsEarned*i/20); },i*35);
    announce(`${earned} stars. ${s.correct} of ${s.data.total} correct. ${reward.coinsEarned} coins earned.`);
  }
  function nextLevel() { if (session.level < MJ.LEVELS_PER_WORLD) return {id:worldId,level:session.level+1}; const next = MJ.WORLDS[MJ.WORLDS.findIndex(w => w.id === worldId)+1]; return next ? {id:next.id,level:1} : null; }
  function stickers() { show(`${header()}<section class="page-heading"><p class="eyebrow">Little friends. Big memories.</p><h1>Your sticker book</h1><p class="subtitle">${p.stickers.length} / ${MJ.WORLDS.length} buddies collected. Finish a world to meet a friend!</p></section><div class="sticker-grid">${MJ.WORLDS.map(w => { const collected = p.stickers.includes(buddy(w)); return `<article class="sticker ${collected ? '' : 'uncollected'}"><span aria-hidden="true">${collected ? buddy(w) : '?'}</span><h3>${collected ? esc(w.buddy.slice(0,w.buddy.lastIndexOf(' '))) : 'A friend to discover'}</h3><p>${esc(w.name)}</p></article>`; }).join('')}</div>`, 'stickers'); }
  function settings() { show(`${header()}<section class="page-heading"><p class="eyebrow">Make yourself at home</p><h1>Adventure settings</h1></section><section class="settings-card"><div class="setting-row"><div><h3>Happy little sounds</h3><p>Chimes, pops and celebrations.</p></div>${button(p.sound ? '🔊 On' : '🔇 Off','sound',`toggle ${p.sound ? 'on' : ''}`,'role="switch" aria-label="Game sound" aria-checked="'+(p.sound ? 'true' : 'false')+'"')}</div><div class="setting-row"><div><h3>Your explorer</h3><p>${esc(p.player.name || 'Explorer')} ${esc(p.player.avatar)}</p></div>${button('Edit','profile')}</div><div class="setting-row"><div><h3>A fresh adventure</h3><p>Reset stars, coins and stickers.</p></div>${button('Reset','reset')}</div><a href="../../apps.html">← Back to Luqman’s Apps</a><p class="tiny">Progress is saved in this browser. Keep coming back to watch your world grow.</p></section>`, 'settings'); }
  function confirmDialog(titleText, text, confirmText, action) { openDialog(`<h2 id="modal-title">${titleText}</h2><p>${text}</p><div class="dialog-actions">${button(confirmText,action)}${button('Keep exploring','close-dialog','primary')}</div>`); }
  document.addEventListener('click', event => {
    const target = event.target.closest('button'); if (!target || target.disabled) return;
    if (target.hasAttribute('data-race')) return;
    initAudio(); if (!target.hasAttribute('data-answer') && target.dataset.key !== '✓' && target.dataset.action !== 'sound') sound('tap');
    if (target.dataset.world) { worldId = target.dataset.world; worldScreen(); return; }
    if (target.dataset.level) { startLevel(Number(target.dataset.level)); return; }
    if (target.hasAttribute('data-answer')) { submit(target.dataset.answer); return; }
    if (target.dataset.key) { keyInput(target.dataset.key); return; }
    const actions = {
      title, map, stickers, settings, profile, race:openRace,
      start:() => p.profileComplete || p.player.name || MJ.totalStars(p) > 0 ? map() : profile(),
      hint:() => { if (!session.answered && !session.hintShown) { session.hintShown = true; session.hints++; const hint = session.data.questions[session.index].hint; app.querySelector('#hint-area').innerHTML = `<p class="hint-box">💡 ${esc(hint)}</p>`; announce(hint); } },
      'next-question':() => { if (!session.answered) return; if (session.index+1 >= session.data.total || (session.data.boss && session.hearts === 0)) results(); else { session.index++; play(); } },
      replay:() => startLevel(session.level),
      'next-level':() => { const next = nextLevel(); if (next) { worldId = next.id; startLevel(next.level); } },
      quit:() => confirmDialog('Pause the adventure?', 'Leaving now won’t save this level. Your earlier stars are safe.', 'Leave level', 'confirm-quit'),
      'confirm-quit':() => { closeDialog(); session = null; worldScreen(); },
      'close-dialog':closeDialog,
      sound:() => { p.sound = !p.sound; MJ.saveProgress(p); if (p.sound) { initAudio(); sound('correct'); } settings(); app.querySelector('[data-action="sound"]').focus(); },
      reset:() => confirmDialog('Start a brand-new journey?', 'This removes all saved stars, coins, stickers and your explorer profile from this browser.', 'Reset progress', 'confirm-reset'),
      'confirm-reset':() => { p = MJ.resetProgress(); session = null; closeDialog(); title(); }
    };
    if (actions[target.dataset.action]) actions[target.dataset.action]();
  });
  document.addEventListener('keydown', event => {
    if (screen !== 'play' || modal.open || !session || session.answered || event.ctrlKey || event.metaKey || event.altKey) return;
    const q = session.data.questions[session.index]; initAudio();
    if (q.mode === 'choice' && /^[1-4]$/.test(event.key)) { const value = q.choices[Number(event.key)-1]; if (value !== undefined) { event.preventDefault(); submit(value); } }
    if (q.mode === 'input') {
      if (event.target.matches('input')) { if (event.key === 'Enter') { event.preventDefault(); submit(event.target.value); } return; }
      if (/^[0-9]$/.test(event.key) || (event.key === '/' && q.answer.includes('/')) || (event.key === ':' && q.answer.includes(':'))) { event.preventDefault(); keyInput(event.key); }
      else if (event.key === 'Backspace') { event.preventDefault(); keyInput('⌫'); }
      else if (event.key === 'Enter' && (!event.target.closest('button') || event.target.closest('[data-key],.hint-button'))) { event.preventDefault(); keyInput('✓'); }
    }
  });
  title();
})();
