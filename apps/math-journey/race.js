/* Turbo Race — original canvas art and presentation; rules/progress belong to MJ. */
(() => {
  'use strict';
  const MJ = window.MJ;
  const medals = {gold:'🥇', silver:'🥈', bronze:'🥉', finish:'🏁'};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const time = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  let dispose = () => {};

  // The same hand-drawn silhouette is used in the garage and on the track.
  function vehicle(ctx, kind, x, y, scale, boost, shield, wobble = 0) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.rotate(wobble);
    const box = (x, y, w, h, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill(); };
    ctx.fillStyle = '#183f4938'; ctx.beginPath(); ctx.ellipse(0, 28, 49, 17, 0, 0, Math.PI*2); ctx.fill();
    if (boost) {
      for (const x of [-20,20]) { ctx.fillStyle = '#ff944d'; ctx.beginPath(); ctx.moveTo(x-10,28); ctx.lineTo(x,76+Math.sin(boost*25)*12); ctx.lineTo(x+10,28); ctx.fill(); ctx.fillStyle='#ffe88a'; ctx.beginPath(); ctx.moveTo(x-5,28); ctx.lineTo(x,57); ctx.lineTo(x+5,28); ctx.fill(); }
    }
    if (kind === 'bike') {
      box(-12,-52,24,35,9,'#254650'); box(-13,18,26,42,10,'#254650');
      box(-8,-45,16,98,7,'#d8f5eb'); box(-24,-24,48,58,17,'#ffc74f');
      box(-18,-18,36,31,12,'#f18b5f'); box(-32,-37,64,9,4,'#254650');
      box(-13,13,26,28,8,'#276b64');
      ctx.fillStyle='#fff5d1'; ctx.beginPath(); ctx.arc(0,-22,19,0,Math.PI*2); ctx.fill(); box(-14,-25,28,12,5,'#64bdd0');
      box(-8,34,16,7,3,'#ff716e');
    } else {
      box(-48,-32,18,30,6,'#254650'); box(30,-32,18,30,6,'#254650'); box(-48,14,18,30,6,'#254650'); box(30,14,18,30,6,'#254650');
      box(-37,-55,74,108,23,'#217e79'); box(-33,-55,66,100,22,'#58c8b0');
      box(-8,-53,16,97,3,'#fff3b6'); box(-26,-30,52,34,12,'#254650'); box(-21,-27,42,23,8,'#a4e5ed');
      box(-24,9,48,21,8,'#2c8c80'); box(-43,31,86,12,5,'#fff5cf');
      box(-30,33,16,6,3,'#ff8471'); box(14,33,16,6,3,'#ff8471');
      ctx.fillStyle='#fffdf1'; ctx.font='bold 18px Nunito, sans-serif'; ctx.textAlign='center'; ctx.fillText('★',0,26);
    }
    if (shield) { ctx.strokeStyle='#fff5a4'; ctx.lineWidth=4; ctx.fillStyle='#ffe99422'; ctx.beginPath(); ctx.ellipse(0,0,61,76,0,0,Math.PI*2); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }

  function open(worldId, helpers) {
    dispose();
    const {app, p, show, visual, announce, burst, back} = helpers;
    const w = MJ.WORLDS.find(world => world.id === worldId);
    if (!w || !MJ.raceUnlocked(p,worldId)) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const abort = new AbortController(), opts = {signal:abort.signal};
    let raf = 0, canvas, ctx, width = 0, height = 0, last = 0, s = null, phase = 'garage';
    let audio, hum, humGain, selected = p.race.vehicle, pointer = null;
    const $ = selector => app.querySelector(selector);
    const btn = (label, action, cls = 'secondary', extra = '') => `<button class="${cls}" data-race="${action}" ${extra}>${label}</button>`;
    const record = () => { const best = p.race.best[worldId]; return best ? `${medals[best.medal]} Best: ${best.correct}/${MJ.RACE.gates} · ${time(best.time)}` : 'Your first finish line is waiting!'; };
    function silence() { try { if (humGain && audio) humGain.gain.setTargetAtTime(0,audio.currentTime,.03); } catch (_) {} }
    function idleAudio() { silence(); if (audio) setTimeout(() => { if (audio && phase !== 'racing' && phase !== 'countdown' && phase !== 'finish' && audio.state === 'running') audio.suspend().catch(() => {}); }, 1600); }
    function cleanup() { cancelAnimationFrame(raf); abort.abort(); if (audio) audio.close().catch(() => {}); }
    dispose = cleanup;
    function leave() { cleanup(); back(); }
    function audioStart() {
      if (!p.sound) return;
      try {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!audio && Context) {
          audio = new Context(); hum = audio.createOscillator(); humGain = audio.createGain();
          hum.type = 'triangle'; hum.frequency.value=65; humGain.gain.value=0;
          hum.connect(humGain); humGain.connect(audio.destination); hum.start();
        }
        if (audio) audio.resume().catch(() => {});
      } catch (_) { /* Sound is optional. */ }
    }
    function tone(notes, duration = .14) {
      if (!p.sound || !audio) return;
      try { notes.forEach((note,i) => {
        const o=audio.createOscillator(), g=audio.createGain(), at=audio.currentTime+i*duration;
        o.frequency.value=note; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0,at); g.gain.linearRampToValueAtTime(.06,at+.01); g.gain.exponentialRampToValueAtTime(.001,at+duration*1.8);
        o.start(at); o.stop(at+duration*1.9);
      }); } catch (_) { /* sound is optional */ }
    }
    function whoosh() {
      if (!p.sound || !audio) return;
      try {
      const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*.45),audio.sampleRate), data=buffer.getChannelData(0);
      for (let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*(1-i/data.length);
      const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
      source.buffer=buffer; filter.type='lowpass'; filter.frequency.setValueAtTime(1800,audio.currentTime); filter.frequency.exponentialRampToValueAtTime(180,audio.currentTime+.45); gain.gain.value=.09;
      source.connect(filter); filter.connect(gain); gain.connect(audio.destination); source.start();
      } catch (_) { /* sound is optional */ }
    }
    function garage() {
      phase='garage'; cancelAnimationFrame(raf); idleAudio();
      show(`<section class="race-garage" style="--race-color:${w.color}"><header class="race-garage-top">${btn('← Back to world','back','text-button')}<span class="race-ticket">10 GATES · ONE BIG ADVENTURE</span></header><div class="race-garage-heading"><p class="eyebrow">${esc(w.name)} presents</p><h1><span>Turbo</span> Race<span class="race-title-star" aria-hidden="true">✦</span></h1><p>Little racers. Big brainpower.</p></div><div class="race-garage-track" aria-hidden="true"><span>START YOUR NEXT ADVENTURE</span></div><div class="race-vehicles" role="group" aria-label="Choose your vehicle">${MJ.RACE.vehicles.map(v => `<button class="race-vehicle" data-race="vehicle" data-vehicle="${v.id}" aria-pressed="${v.id===selected}"><canvas width="300" height="180" data-preview="${v.id}" aria-hidden="true"></canvas><strong>${esc(v.name)}</strong><span>${v.id==='car' ? 'Small car. Super-sized courage.' : 'Two wheels. Endless wonder.'}</span><b class="race-selected">${v.id===selected ? '✓ Ready to roll' : 'Pick me →'}</b></button>`).join('')}</div><div class="race-bonuses">${Object.values(MJ.RACE.bonuses).map(b=>`<article><span aria-hidden="true">${b.icon}</span><div><h2>${esc(b.name)}</h2><p>${esc(b.text)}</p></div></article>`).join('')}</div><div class="race-start"><p class="race-best">${record()}</p>${btn('Start engines! →','start','primary')}<p class="race-help">Steer to the right answer! ← → or A / D · 1 / 2 / 3 selects a lane.<br>On touch: swipe, tap either half of the road, or use the big arrows.<br>Escape / P pauses. Every racer reaches the finish!</p></div></section>`,'race');
      app.querySelectorAll('[data-preview]').forEach(c => vehicle(c.getContext('2d'),c.dataset.preview,150,90,1.1,0,false));
    }
    function start() {
      if (phase==='countdown' || phase==='racing') return;   // ignore double taps on Start
      cancelAnimationFrame(raf); audioStart(); p.race.vehicle=selected; MJ.saveProgress(p);
      const level=MJ.raceLevel(p,worldId), data=MJ.buildRace(worldId,level);
      s={data,index:0,correct:0,coins:0,streak:0,shield:false,magnet:false,lane:1,x:1,elapsed:0,gateTime:0,base:level<=2?8.5:6.3,duration:8.5,countdown:0,feedback:0,boost:0,slow:0,distance:0,finish:0,recorded:false};
      phase='countdown';
      show(`<section class="race-shell" aria-label="Turbo Race"><header class="race-top"><h1>Turbo Race <span>${esc(w.name)}</span></h1>${btn('Ⅱ','pause','race-pause','aria-label="Pause race"')}</header><div class="race-stats"><span id="race-gate">Gate 1 / ${data.total}</span><span id="race-time" aria-label="Elapsed time">0:00</span><span id="race-coins">🪙 0</span><span id="race-streak">🔥 0</span></div><div class="race-question" id="race-question"></div><div class="race-road"><canvas id="race-canvas" tabindex="0" aria-label="Three-lane race road. Use left and right arrows or keys 1, 2, 3 to steer."></canvas><div class="race-countdown" id="race-countdown"><div class="race-lights"><i></i><i></i><i></i></div><strong>3</strong><span>Ready, little racer?</span></div><div class="race-banner" id="race-banner" aria-hidden="true"></div><div class="race-active" id="race-active"></div><div class="race-road-label">${esc(w.name)} GRAND PRIX</div></div><div class="race-controls">${btn('◀','left','race-steer','aria-label="Steer left"')}<div id="race-lane">Lane 2</div>${btn('▶','right','race-steer','aria-label="Steer right"')}</div><dialog class="race-pause-dialog" aria-labelledby="race-pause-title"><p class="eyebrow">A little pit stop</p><h2 id="race-pause-title">Take a breather.</h2><p>Your race will be right here.</p><div class="result-actions">${btn('Back on track →','resume','primary')}${btn('Quit to world','back')}</div><p class="tiny">Quitting saves no race rewards or record.</p></dialog></section>`,'race');
      canvas=$('#race-canvas'); ctx=canvas.getContext('2d'); question(); resize(); tone([330]);
      canvas.addEventListener('pointerdown',e=>{ if (phase!=='racing' && phase!=='countdown') return; pointer={x:e.clientX,y:e.clientY,id:e.pointerId}; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} },opts);
      canvas.addEventListener('pointerup',e=>{ if (!pointer || pointer.id!==e.pointerId) return; const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y; pointer=null; if (Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>25) return; const r=canvas.getBoundingClientRect(); steer(Math.abs(dx)>25 ? Math.sign(dx) : e.clientX<r.left+r.width/2?-1:1); },opts);
      canvas.addEventListener('pointercancel',()=>{pointer=null;},opts);
      $('.race-pause-dialog').addEventListener('cancel',e=>{e.preventDefault();resume();},opts);
      last=performance.now(); raf=requestAnimationFrame(frame);
      draw();
      if (document.hidden || !document.hasFocus()) pause();
    }
    function resize() {
      if (!canvas || !canvas.isConnected) return;
      const rect=canvas.getBoundingClientRect(); width=rect.width; height=rect.height;
      const dpr=Math.min(window.devicePixelRatio||1,3); canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr); ctx.setTransform(dpr,0,0,dpr,0,0);
      if (s) draw();
    }
    function question() {
      const g=s.data.gates[s.index];
      s.duration=s.base+(g.prompt.length>35?Math.min(4,(g.prompt.length-35)*.08):0)+(g.visual&&g.visual.type==='clock'?2:g.visual?1:0);
      $('#race-question').innerHTML=`<p class="eyebrow">Find your lane · Gate ${s.index+1}</p><h2>${esc(g.prompt)}</h2>${visual(g)}<div class="race-answer-map">${g.lanes.map((a,i)=>`<span class="${i===s.lane?'selected':''}"><small>${i+1}</small> ${esc(a)}</span>`).join('')}</div>`;
      $('#race-gate').textContent=`Gate ${s.index+1} / ${s.data.total}`;
      announce(`Gate ${s.index+1} of ${s.data.total}. ${g.prompt} ${g.lanes.map((a,i)=>`Lane ${i+1}: ${a}`).join('. ')}. You are in lane ${s.lane+1}.`);
      laneLabel();
    }
    function laneLabel() {
      const g=s.data.gates[s.index]; $('#race-lane').textContent=`Lane ${s.lane+1}: ${g.lanes[s.lane]}`;
      app.querySelectorAll('.race-answer-map span').forEach((el,i)=>el.classList.toggle('selected',i===s.lane));
    }
    function steer(delta, absolute) {
      if (phase!=='racing' && phase!=='countdown') return;
      const next=Math.max(0,Math.min(2,absolute===undefined?s.lane+delta:absolute));
      if (next===s.lane) return; s.lane=next;
      if (s.feedback) { announce(`Lane ${next+1}`); return; }   // gate already scored; just pre-pick a lane
      laneLabel(); announce(`Lane ${next+1}: ${s.data.gates[s.index].lanes[next]}`);
    }
    function pause() {
      if (!['racing','countdown','finish'].includes(phase)) return;
      s.beforePause=phase; phase='paused'; pointer=null; cancelAnimationFrame(raf); idleAudio(); draw(); $('.race-pause-dialog').showModal();
    }
    function resume() {
      if (phase!=='paused') return;
      $('.race-pause-dialog').close(); phase=s.beforePause; last=performance.now(); audioStart(); cancelAnimationFrame(raf); raf=requestAnimationFrame(frame); canvas.focus({preventScroll:true});
    }
    function pass() {
      const g=s.data.gates[s.index], right=s.lane===g.correctLane; pointer=null;
      let message, banner;
      if (right) {
        s.correct++; s.streak++; s.boost=1.8;
        if (s.streak===MJ.RACE.bonuses.shield.streak) s.shield=true;
        if (s.streak===MJ.RACE.bonuses.magnet.streak) s.magnet=true;
        const coins=MJ.RACE.coinPerGate*(s.magnet?2:1); s.coins+=coins;
        message=`Brilliant! ${g.answer} is right. +${coins} coins!`;
        banner=s.streak===MJ.RACE.bonuses.shield.streak?'🛡️ Star Shield activated!':s.streak===MJ.RACE.bonuses.magnet.streak?'🧲 Coin Magnet activated!':`🚀 Turbo Boost! +${coins} 🪙`;
        tone([523,659,1047]); whoosh();
      } else {
        const protectedByShield=s.shield;
        s.shield=false; s.magnet=false; s.streak=0;
        if (!protectedByShield) s.slow=1.6;
        message=`Nice try! The answer is ${g.answer}. ${g.explain}`;
        banner=protectedByShield?'🛡️ Shield saved your speed!':'🌱 Keep going, little racer!'; tone([392,440]);
      }
      s.feedback=right?2.2:4.5;
      $('#race-question').innerHTML=`<p class="eyebrow">${right?'You’ve got it!':'Every try helps you grow'}</p><h2>${esc(message)}</h2>`;
      $('#race-banner').textContent=banner; $('#race-banner').classList.add('visible');
      $('#race-coins').textContent=`🪙 ${s.coins}`; $('#race-coins').setAttribute('aria-label',`${s.coins} coins`); $('#race-streak').textContent=`🔥 ${s.streak}`; $('#race-streak').setAttribute('aria-label',`Streak ${s.streak}`);
      $('#race-active').textContent=`${s.shield?'🛡️ Shield ':''}${s.magnet?'🧲 ×2 coins':''}`;
      announce(`${message} ${banner}`);
    }
    function finishResults() {
      if (s.recorded) return; s.recorded=true; phase='results'; idleAudio();
      const reward=MJ.recordRace(p,worldId,s.correct,s.data.total,s.elapsed,s.coins);
      show(`<section class="race-results result-card"><p class="eyebrow">${esc(w.name)} · Finish line!</p><div class="race-medal" role="img" aria-label="${reward.medal==='finish'?'Finisher ribbon':reward.medal+' medal'}">${medals[reward.medal]}</div><h1>${reward.medal==='gold'?'Pure racing gold!':'You made it, racer!'}</h1><p class="subtitle">Brave turns. Bright ideas. A brilliant adventure.</p><div class="race-record-badges">${reward.newBestMedal?'<span>✦ New best medal!</span>':''}${reward.newBestTime?'<span>⏱ New best time!</span>':''}</div><div class="result-stats"><div><strong>${s.correct} / ${s.data.total}</strong><small>correct gates</small></div><div><strong>${time(s.elapsed)}</strong><small>racing time</small></div><div><strong>🪙 +<span id="race-earned">0</span></strong><small>coins earned</small></div></div><p class="tiny">Medals celebrate your answers. Time is just for fun!</p><div class="result-actions">${btn('Race again →','again','primary')}${btn('Back to world','back')}</div></section>`,'race');
      burst(); tone([523,659,784,1047],.18); announce(`${reward.medal==='finish'?'Finisher ribbon':reward.medal+' medal'}! ${s.correct} of ${s.data.total} correct. ${reward.coinsEarned} coins earned.`);
      const begin=performance.now();
      function tick(now) { const t=reduced.matches?1:Math.max(0,Math.min(1,(now-begin)/900)); $('#race-earned').textContent=Math.round(reward.coinsEarned*t); if(t<1) raf=requestAnimationFrame(tick); }
      raf=requestAnimationFrame(tick);
    }
    function frame(now) {
      const dt=Math.max(0,Math.min(.05,(now-last)/1000)); last=now;
      if (phase==='countdown') {
        const before=Math.floor(s.countdown); s.countdown+=dt;
        const step=Math.floor(s.countdown);
        if (step!==before && step<=3) tone([step===3?880:330]);
        $('#race-countdown strong').textContent=step<3?3-step:'GO!';
        $('#race-countdown').classList.toggle('go',step>=3);
        app.querySelectorAll('.race-lights i').forEach((el,i)=>el.classList.toggle('lit',i<=step));
        if (s.countdown>=3.8) { phase='racing'; $('#race-countdown').hidden=true; announce(`Go! ${s.data.gates[0].prompt}. Lane 2: ${s.data.gates[0].lanes[1]}`); }
      }
      if (phase==='racing') {
        s.elapsed+=dt; s.boost=Math.max(0,s.boost-dt); s.slow=Math.max(0,s.slow-dt);
        if(s.feedback>0) {
          s.feedback=Math.max(0,s.feedback-dt);
          if(!s.feedback) {
            $('#race-banner').classList.remove('visible');
            if(s.index+1===s.data.total) { phase='finish'; $('#race-question').innerHTML='<p class="eyebrow">Ten gates. So much courage.</p><h2>Here comes your finish line!</h2>'; }
            else { s.index++; s.gateTime=0; question(); }
          }
        } else { s.gateTime+=dt; if(s.gateTime>=s.duration) pass(); }
      }
      if(phase==='finish') { s.finish+=dt; if(s.finish>=2) { finishResults(); return; } }
      if(phase!=='paused') {
        const speed=s.boost?2.5:s.slow?.4:1;
        s.distance+=dt*speed*(reduced.matches?.25:1); s.x+=(s.lane-s.x)*(1-Math.exp(-dt*12));
        if(audio && p.sound) { hum.frequency.setTargetAtTime(58+speed*32,audio.currentTime,.15); humGain.gain.setTargetAtTime(phase==='countdown'?.008:.018,audio.currentTime,.1); }
        $('#race-time').textContent=time(s.elapsed); draw();
      }
      if (phase==='paused') return;   // resume() restarts the loop
      raf=requestAnimationFrame(frame);
    }
    function draw() {
      if (!width || !height || !s) return;
      const W=width,H=height,horizon=H*.23, bottom=Math.min(H*.8,H-80*Math.min(.95,W/410)), center=W/2;
      const sky=ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,w.id==='summit'?'#334e72':'#a7e3df'); sky.addColorStop(.6,'#ecf8d8'); sky.addColorStop(1,'#fff1bd'); ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
      const poly=(points,color)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
      const circle=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
      circle(W*.8,H*.12,24,'#fff7c7');
      for(let i=0;i<4;i++) { const x=((i*W*.33-s.distance*3)%(W+120)+W+120)%(W+120)-60; circle(x,45+i%2*20,18,'#ffffff90'); circle(x+22,49+i%2*20,24,'#ffffff90'); }
      for(let layer=0;layer<2;layer++) {
        ctx.beginPath();ctx.moveTo(0,H);
        for(let x=0;x<=W+10;x+=10) ctx.lineTo(x,horizon+layer*27+Math.sin(x/W*9+s.distance*.04+layer*3)*(20+layer*8));
        ctx.lineTo(W,H);ctx.fillStyle=layer?'#94c7a0':'#b7d9b6';ctx.fill();
      }
      ctx.globalAlpha=.3;ctx.fillStyle=w.color;ctx.fillRect(0,horizon+40,W,H);ctx.globalAlpha=1;
      const roadX=(lane,z)=>center+(lane-1)*(W*.055+W*.255*z);
      const half=z=>W*.085+W*.41*z;
      poly([[center-half(0),horizon],[center+half(0),horizon],[center+half(1),H],[center-half(1),H]],'#4b6972');
      // Painted curbs and lane dashes converge at the vanishing point.
      for(let i=0;i<22;i++) {
        const z=((i/22+s.distance*.14)%1),z2=Math.min(1,z+.025),y=horizon+(H-horizon)*z*z,y2=horizon+(H-horizon)*z2*z2;
        for(const side of [-1,1]) poly([[center+side*half(z*z),y],[center+side*(half(z*z)+8*z),y],[center+side*(half(z2*z2)+8*z2),y2],[center+side*half(z2*z2),y2]],i%2?'#fff4d5':'#ef9a7f');
        for(const lane of [-.5,.5]) poly([[roadX(1+lane,z*z)-1-z*2,y],[roadX(1+lane,z*z)+1+z*2,y],[roadX(1+lane,z2*z2)+1+z2*2,y2],[roadX(1+lane,z2*z2)-1-z2*2,y2]],'#e0e9dc');
      }
      // Original world-specific roadside miniatures.
      for(let i=0;i<16;i++) {
        const z=(i/16+s.distance*.055)%1, depth=z*z, side=i%2?-1:1;
        const x=center+side*(half(depth)+25+depth*75), y=horizon+(H-horizon)*depth, size=.15+depth*1.2;
        ctx.save();ctx.translate(x,y);ctx.scale(size,size);
        switch(w.id) {
          case 'addition':
            poly([[-3,0],[5,0],[10,-65],[3,-65]],'#a28259');
            for(let j=0;j<5;j++) {ctx.save();ctx.translate(7,-60);ctx.rotate(j*1.1-2.2);poly([[0,0],[-12,-30],[4,-51],[11,-20]],'#3d9c78');ctx.restore();} break;
          case 'subtraction': poly([[-5,0],[5,0],[5,-70],[-5,-70]],'#997559');poly([[-32,-12],[0,-90],[32,-12]],'#327b6a');poly([[-25,-42],[0,-100],[25,-42]],'#58a58a');break;
          case 'multiplication': poly([[-60,0],[0,-110],[65,0]],'#769fb4');poly([[-23,-68],[0,-110],[26,-67],[7,-77],[-4,-67]],'#fffdf2');break;
          case 'division':ctx.strokeStyle='#3d947a';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-76);ctx.moveTo(0,-31);ctx.lineTo(-20,-31);ctx.lineTo(-20,-54);ctx.moveTo(0,-45);ctx.lineTo(20,-45);ctx.lineTo(20,-67);ctx.stroke();break;
          case 'fractions':poly([[-35,0],[-25,-80],[25,-75],[40,0]],'#9988b9');poly([[-12,-75],[14,-75],[20,0],[-20,0]],'#a2e6e8');circle(-14,-3,18,'#e8ffffaa');circle(12,0,20,'#e8ffffaa');break;
          case 'time':poly([[-26,0],[-26,-62],[26,-62],[26,0]],'#e9a3ac');poly([[-35,-62],[0,-90],[35,-62]],'#a0698c');circle(0,-44,16,'#fff3ca');ctx.strokeStyle='#45676a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-55);ctx.lineTo(0,-44);ctx.lineTo(9,-40);ctx.stroke();break;
          case 'summit':ctx.save();ctx.translate(0,-35);ctx.rotate(.15);poly([[0,-28],[8,-9],[29,-9],[14,5],[20,27],[0,15],[-20,27],[-14,5],[-29,-9],[-8,-9]],'#fff1a3');ctx.restore();break;
          default:ctx.fillStyle='#4b9870';ctx.fillRect(-2,-35,4,35);for(let j=0;j<5;j++)circle(Math.sin(j*1.26)*12,-38+Math.cos(j*1.26)*12,9,'#fff4d5');circle(0,-38,8,'#f7bd4c');
        }
        ctx.restore();
      }
      if(phase==='finish') {
        const z=Math.min(1,s.finish/1.7), y=horizon+(bottom-horizon)*z;
        for(let row=0;row<2;row++)for(let col=0;col<12;col++) {ctx.fillStyle=(row+col)%2?'#fff9e4':'#274c54';ctx.fillRect(center-half(z)+col*half(z)/6,y+row*14,half(z)/6+1,14);}
      } else if(!s.feedback) {
        const z=Math.pow(Math.min(1,s.gateTime/s.duration),1.65),y=horizon+20+(bottom-horizon-20)*z;
        const laneWidth=W*.055+W*.255*z, bannerWidth=laneWidth*.93, bannerHeight=25+z*30;
        s.data.gates[s.index].lanes.forEach((answer,i)=>{
          const x=roadX(i,z),selectedLane=i===s.lane;
          ctx.fillStyle=selectedLane?'#ffe298':'#fffae8';ctx.fillRect(x-bannerWidth/2,y-bannerHeight-30,5, bannerHeight+30);ctx.fillRect(x+bannerWidth/2-5,y-bannerHeight-30,5,bannerHeight+30);
          ctx.shadowColor='#193d4930';ctx.shadowBlur=8;ctx.fillStyle=selectedLane?'#ffdc72':'#fffbed';ctx.beginPath();ctx.roundRect(x-bannerWidth/2,y-bannerHeight-30,bannerWidth,bannerHeight,6);ctx.fill();ctx.shadowBlur=0;
          ctx.fillStyle='#234b43';ctx.textAlign='center';ctx.textBaseline='middle';const fs=Math.min(16+z*20,bannerWidth/(String(answer).length*.64));if(fs>=9){ctx.font=`600 ${fs}px Fredoka, sans-serif`;ctx.fillText(answer,x,y-bannerHeight/2-30,Math.max(8,bannerWidth-6));}ctx.textBaseline='alphabetic';
        });
      }
      if(s.boost&&!reduced.matches) {ctx.strokeStyle='#fff8d6bb';ctx.lineWidth=2;for(let i=0;i<12;i++){const x=(i*97)%W;ctx.beginPath();ctx.moveTo(x,H*.35);ctx.lineTo(center+(x-center)*1.5,H);ctx.stroke();}}
      vehicle(ctx,selected,roadX(s.x,1),bottom,Math.min(.95,W/410),s.boost,s.shield,s.slow&&!reduced.matches?Math.sin(s.elapsed*25)*.07:0);
      if(s.magnet) {for(let i=0;i<4;i++){const a=s.distance*4+i*Math.PI/2;circle(roadX(s.x,1)+Math.cos(a)*48,bottom-20+Math.sin(a)*18,5,'#ffe083');}}
    }
    app.addEventListener('click',event=>{
      const target=event.target.closest('[data-race]'); if(!target)return;
      switch(target.dataset.race) {
        case 'back':leave();break;
        case 'vehicle':{selected=target.dataset.vehicle;p.race.vehicle=selected;MJ.saveProgress(p);const y=window.scrollY;garage();window.scrollTo({top:y,behavior:'instant'});const b=$(`[data-vehicle="${selected}"]`);if(b)b.focus({preventScroll:true});break;}
        case 'start':start();break;
        case 'again':start();break;
        case 'left':steer(-1);break;
        case 'right':steer(1);break;
        case 'pause':pause();break;
        case 'resume':resume();break;
      }
    },opts);
    window.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey)return;
      const key=event.key.toLowerCase();
      if(['escape','p'].includes(key)&&['racing','countdown','finish','paused'].includes(phase)) {event.preventDefault();if(!event.repeat){if(phase==='paused')resume();else pause();}return;}
      if(phase!=='racing' && phase!=='countdown')return;
      if(['arrowleft','a','arrowright','d','1','2','3'].includes(key)){event.preventDefault();if(event.repeat)return;if(/^[123]$/.test(key))steer(0,Number(key)-1);else steer(['arrowleft','a'].includes(key)?-1:1);}
    },opts);
    window.addEventListener('resize',resize,opts);
    window.addEventListener('blur',pause,opts);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();},opts);
    garage();
  }
  window.MJRace={open};
})();
