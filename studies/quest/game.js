(() => {
  const arena = document.querySelector('#arena');
  const worlds = {2:'Kota Aurora',4:'Kubu Suria',5:'Puncak Bintang'};
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;');
  function shuffle(items) {
    const a = [...items];
    for (let i=a.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [a[i],a[j]] = [a[j],a[i]];
    }
    return a;
  }
  for (const [form,world] of Object.entries(worlds)) {
    const panel = document.querySelector('#form-t'+form+' .quest');
    const topics = questTopics.filter(t => t.id.startsWith(form));
    const subjects = [...new Set(topics.map(t=>t.subject))];
    const key = 'luqman-quest-v1-'+form;
    let saved = {}, offline = false;
    try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch { offline = true; }
    const done = t => saved[t.id] === 1;
    const missed = t => !!saved['retry:'+t.id];
    const bookUrl = 'https://www.bumigemilang.com/koleksi-buku-teks-digital-tingkatan-'+form+(form==='4'?'':'-kssm')+'/';
    const xp = () => topics.filter(done).length*10;
    panel.innerHTML = `
      <header class="qsky q${form}">
        <small>✦ TINGKATAN ${form} &nbsp; / &nbsp; ${subjects.length} SUBJEK</small>
        <h2>${world}</h2>
        <div class="qscore"></div>
        <div class="qactions"><button class="go">▶ Main</button><button class="boss">🐉 Cabar Bos</button><button class="retry">↻ Ulang</button></div>
      </header>
      <div class="qbody">
        <div class="modes">
          <button data-mode="notes"><span>📖</span>Nota<small>Baca &amp; cetak</small></button>
          <button data-mode="cards"><span>🃏</span>Kad imbas<small></small></button>
          <button data-mode="pairs"><span>🧩</span>Padankan<small>Cari pasangan</small></button>
          <button data-mode="math"><span>🚀</span>Roket<small>Matematik</small></button>
        </div>
        <label>Cari subjek atau topik <input type="search" placeholder="Contoh — Sejarah, algebra…" /></label>
        <p class="qstatus" aria-live="polite"></p>
        <div class="qgrid"></div>
        <details class="library">
          <summary>📖 Perpustakaan · Buku teks &amp; elektif</summary>
          <p>Pilih buku di Bumi Gemilang. Baca satu bahagian, tutup buku dan cuba terangkan tiga isi penting tanpa melihat nota.</p>
          <div></div>
        </details>
      </div>`;
    const find = s => panel.querySelector(s);
    const grid = find('.qgrid');
    const search = find('input');
    function refresh() {
      find('[data-mode=cards] small').textContent = topics.filter(known).length+' / '+topics.length+' diingat';
      find('.qscore').textContent = '⭐ '+xp()+' XP  ·  '+topics.filter(done).length+' / '+topics.length+' misi'+(saved.crown?'  👑':'');
      find('.go').textContent = xp()===0?'▶ Mula':topics.every(done)?'▶ Main lagi':'▶ Sambung';
      find('.retry').hidden = !topics.some(missed);
      find('.retry').textContent = '↻ Ulang ('+topics.filter(missed).length+')';
      find('.qstatus').textContent = offline?'Kemajuan sesi ini sahaja.':'Setiap misi bernilai 10 XP sekali sahaja. Kemajuan disimpan dalam pelayar ini.';
      grid.querySelectorAll('details').forEach(d=>{
        const group = topics.filter(t=>t.subject===d.dataset.name);
        d.querySelector('progress').value = group.filter(done).length;
        d.querySelector('small').textContent = group.filter(done).length+' / '+group.length;
      });
      grid.querySelectorAll('button[value]').forEach(b=>{
        const t = topics[b.value];
        b.firstChild.textContent = missed(t)?'↻':done(t)?'⭐':'◇';
      });
    }
    function list() {
      const query = search.value.trim().toLowerCase();
      const library = find('.library');
      const links = bookSections[form].map(id=>{
        const name = id.replaceAll('_',' ').replace(/-2$/, ' (Pendidikan Khas)');
        return name.toLowerCase().includes(query) ? `<a href="${bookUrl}#${id}" target="_blank" rel="noopener">${name} ↗</a>` : '';
      }).join('');
      library.hidden = !links;
      library.open = !!query;
      library.querySelector('div').innerHTML = links;
      grid.replaceChildren();
      subjects.forEach((name,i)=>{
        const group = topics.filter(t=>t.subject===name);
        const hits = group.filter(t=>(name+' '+(name==='English'?'Bahasa Inggeris':'')+' '+t.title).toLowerCase().includes(query));
        if (!hits.length) return;
        const d = document.createElement('details');
        d.dataset.name = name;
        d.style.setProperty('--tone',['#31cbb3','#f79b50','#ac86fc','#48b8ff','#ff7197'][i%5]);
        d.open = !!query;
        d.innerHTML = `<summary><span>${group[0].icon}</span><div>${name}<progress aria-label="${name}" max="${group.length}"></progress></div><small></small></summary>`+
          '<div class="quick"><button data-mode="notes">📖 Nota</button><button data-mode="cards">🃏 Kad</button><button data-mode="pairs">🧩 Main</button></div>'+
          hits.map(t=>`<button value="${topics.indexOf(t)}"><b></b>${escape(t.title)}</button>`).join('');
        grid.append(d);
      });
      if (!grid.children.length) grid.textContent = links?'Lihat buku teks di bawah.':'Tiada padanan. Cuba kata kunci lain.';
      refresh();
    }
    const known = t=>saved['card:'+t.id]===1;
    search.oninput = list;
    list();
    grid.onclick = e=>{
      const b = e.target.closest('button');
      if (b) {
        if (b.dataset.mode) {
          const name = b.closest('details').dataset.name;
          return explore(b.dataset.mode,topics.filter(t=>t.subject===name));
        }
        const topic = topics[b.value];
        const group = topics.filter(t=>t.subject===topic.subject);
        play(group.slice(group.indexOf(topic)), 'Misi');
      }
    };
    find('.retry').onclick = ()=>play(topics.filter(missed),'Ulang');
    find('.boss').onclick = ()=>{
      const weak = new Set(topics.filter(missed).map(t=>t.subject));
      const roster = shuffle(subjects).sort((a,b)=>Number(weak.has(b))-Number(weak.has(a)));
      play(roster.slice(0,5).map(name=>{
        const group = topics.filter(t=>t.subject===name);
        return shuffle(weak.has(name)?group.filter(missed):group)[0];
      }),'🐉 Bos');
    };
    find('.go').onclick = ()=>play((topics.every(done)?topics:topics.filter(t=>!done(t))).slice(0,5),'Misi');
    function save() {
      try { localStorage.setItem(key,JSON.stringify(saved)); } catch { offline=true; }
      refresh();
    }
    function screen(html) {
      window.speechSynthesis?.cancel();
      arena.innerHTML = '<button class="quit" aria-label="Keluar">×</button>'+html;
      arena.querySelector('.quit').onclick = ()=>arena.close();
      if (!arena.open) arena.showModal();
      arena.querySelector('h2').focus();
      arena.scrollTop=0;
    }
    function explore(mode,group) {
      studyActivities({mode, group, form, topics, subjects, saved, known, save, screen, play, shuffle, escape, arena});
    }
    find('.modes').onclick = e=>{
      const b = e.target.closest('button');
      if (b) explore(b.dataset.mode);
    };
    function play(queue,mode) {
      let index = 0, correct = 0, combo = 0;
      const errors = [], boss = mode.includes('Bos');
      function step() {
        const t = queue[index];
        if (!t) {
          if (boss && !errors.length) { saved.crown = true; save(); }
          screen(`<small>${world} · ${xp()} XP</small><h2 id="mission" tabindex="-1">${errors.length?'🎯':'🏆'} ${correct} / ${queue.length} betul</h2>
            <p>${errors.length?'Cuba semula soalan yang terlepas.':boss?'Mahkota diraih! 👑':'Semua tepat! Teruskan pengembaraan.'}</p>
            <button class="go">${errors.length?'↻ Cuba semula':'Kembali ke peta'}</button>`);
          arena.querySelector('.go').onclick = ()=>errors.length?play(errors,'Ulang'):arena.close();
          return;
        }
        screen(`<small>${mode} · ${index+1}/${queue.length} ${combo?'🔥 ×'+combo:''}</small>
          <progress aria-label="Pusingan" max="${queue.length}" value="${index}"></progress>
          <p>${t.subject} · ${escape(t.title)}</p>
          <h2 id="mission" tabindex="-1">${escape(t.q)}</h2>
          ${boss?'<p>5/5 untuk mahkota 👑</p>':'<details><summary>💡 Nota misi</summary>'+escape(t.note)+'</details>'}
          <div class="choices">${shuffle(t.answers).map(a=>`<button>${escape(a)}</button>`).join('')}</div>
          <div role="status"></div><button class="go" hidden>Seterusnya →</button>`);
        const next = arena.querySelector('.go');
        const buttons = arena.querySelectorAll('.choices button');
        buttons.forEach(b=>b.onclick=()=>{
          const ok = b.textContent===t.answers[0];
          const gain = ok && !done(t);
          if (ok) { correct++; combo++; saved[t.id]=1; delete saved['retry:'+t.id]; }
          else { errors.push(t); combo=0; saved['retry:'+t.id]=true; }
          save();
          buttons.forEach(a=>{
            a.disabled = true;
            if (a.textContent===t.answers[0]) a.className='right';
            else if (a===b) a.className='wrong';
          });
          arena.querySelector('[role=status]').textContent = (ok?'✓ Tepat! '+(gain?'+10 XP ':''):'Jawapan — '+t.answers[0]+'. ')+t.note;
          next.hidden=false;
          next.focus();
        });
        next.onclick = ()=>{index++; step();};
      }
      step();
    }
  }
})();
