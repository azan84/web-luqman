// Shared by the three secondary-school worlds. Flashcard ratings are separate from quiz XP.
document.querySelector('#arena').addEventListener('close',()=>window.speechSynthesis?.cancel());

function studyActivities({mode,group,form,topics,subjects,saved,known,save,screen,play,shuffle,escape,arena}) {
  const $ = selector=>arena.querySelector(selector);
  const names = {notes:'📖 Nota',cards:'🃏 Kad imbas',pairs:'🧩 Padankan'};
  const waiting = t=>saved['card:'+t.id]===-1;
  const title = text=>`<h2 id="mission" tabindex="-1">${escape(text)}</h2>`;
  function menu(kind) {
    const review = topics.filter(waiting);
    screen(`<small>TINGKATAN ${form}</small>${title(names[kind])}
      ${kind==='cards'&&review.length?`<button class="go review">↻ Belum ingat · ${review.length}</button>`:''}
      <p>Pilih subjek untuk bermula.</p><div class="shelf">${subjects.map((name,i)=>{
        const deck=topics.filter(t=>t.subject===name);
        return `<button value="${i}">${deck[0].icon} ${name}<small>${kind==='cards'?deck.filter(known).length+' / ':''}${deck.length} topik</small></button>`;
      }).join('')}</div>`);
    if ($('.review')) $('.review').onclick=()=>cards(shuffle(review));
    $('.shelf').onclick=e=>{
      const b=e.target.closest('button');
      if(b) open(kind,topics.filter(t=>t.subject===subjects[b.value]));
    };
  }
  function open(kind,deck) {
    if(kind==='notes') notes(deck);
    if(kind==='cards') cards(deck);
    if(kind==='pairs') pairs(deck);
  }
  function label(deck) {
    return deck.every(t=>t.subject===deck[0].subject)?deck[0].subject:'Ulang kaji';
  }
  function tools(kind) {
    $('.subjects').onclick=()=>menu(kind);
  }
  const back='<button class="subjects">← Subjek</button>';
  function notes(deck) {
    const intro = studyTips[deck[0].id.slice(1,3)];
    screen(`<small>NOTA · TINGKATAN ${form}</small>${title(deck[0].icon+' '+label(deck))}
      <div class="tools">${back}<button class="print">Cetak</button><button class="toCards">🃏 Kad</button></div>
      <p class="tip">${intro}</p>
      ${deck.map((t,i)=>`<article class="leaf">
        <small>${String(i+1).padStart(2,'0')} · ${escape(t.title)}</small>
        <p>${escape(t.q)}</p>
        <div><strong>→ ${escape(t.answers[0])}</strong>${escape(t.note)}</div>
        ${['2mt-4','4mm-2','5mm-5'].includes(t.id)?'<div class="visual"></div>':''}
        <div class="tools"><button data-card="${i}">🃏 Imbas</button><button data-test="${i}">Uji diri →</button></div>
      </article>`).join('')}`);
    tools('notes');
    if($('.visual')) mathsSketch($('.visual'),form);
    $('.print').onclick=()=>window.print();
    $('.toCards').onclick=()=>cards(deck);
    arena.querySelectorAll('[data-test]').forEach(b=>b.onclick=()=>play([deck[b.dataset.test]],'Uji diri'));
    arena.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{
      const i=Number(b.dataset.card);
      cards([...deck.slice(i),...deck.slice(0,i)]);
    });
  }
  function cards(deck) {
    let i=0;
    const again=[];
    function draw() {
      const t=deck[i];
      if(!t) {
        screen(`<small>${label(deck)}</small>${title('✨ '+(deck.length-again.length)+' / '+deck.length+' diingat')}
          <p>${again.length?'Ulang kad yang masih mencabar.':'Kini cuba jawab tanpa melihat nota.'}</p>
          <div class="tools">${back}<button class="go">${again.length?'↻ Ulang '+again.length+' kad':'▶ Kuiz'}</button></div>`);
        tools('cards');
        $('.go').onclick=()=>again.length?cards(shuffle(again)):play(shuffle(deck).slice(0,5),'Kuiz');
        return;
      }
      screen(`<small>KAD ${i+1} / ${deck.length} · ${t.subject}</small>${title(t.title)}
        <progress aria-label="Kad selesai" max="${deck.length}" value="${i}"></progress>
        <button class="flip" aria-live="polite"></button>
        <div class="tools rating" hidden><button>↻ Belum ingat</button><button class="go">✓ Dah ingat</button></div>
        <div class="tools">${back}<button class="mix">🔀 Kocok</button>
        ${window.speechSynthesis?'<button class="listen">🔊 Dengar</button>':''}</div>`);
      tools('cards');
      let revealed=false;
      const card=$('.flip');
      function face(){
        window.speechSynthesis?.cancel();
        card.classList.toggle('answer',revealed);
        card.innerHTML=revealed?`<small>JAWAPAN</small><strong>${escape(t.answers[0])}</strong>${escape(t.note)}<small>↶ Lihat soalan</small>`:
          `<small>${known(t)?'✓ DAH INGAT':waiting(t)?'↻ ULANG':'SOALAN'}</small><strong>${escape(t.q)}</strong><small>↻ Balikkan kad</small>`;
        $('.rating').hidden=!revealed;
      }
      face();
      card.onclick=()=>{revealed=!revealed;face();};
      if($('.listen')) $('.listen').onclick=()=>{
        const voice=new SpeechSynthesisUtterance(revealed?t.answers[0]+'. '+t.note:t.q);
        voice.lang=/^.(bi|mt|mm|sc|am|ph|bg|ch|rb|sk)-/.test(t.id)?'en-GB':'ms-MY';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(voice);
      };
      $('.mix').disabled=deck.length-i<2;
      $('.mix').onclick=()=>{deck=[...deck.slice(0,i),...shuffle(deck.slice(i))];draw();};
      arena.querySelectorAll('.rating button').forEach((b,k)=>b.onclick=()=>{
        saved['card:'+t.id]=k?1:-1;
        if(!k) again.push(t);
        save(); i++; draw();
      });
    }
    draw();
  }
  function pairs(deck) {
    const round=[];
    for(const t of shuffle(deck)){
      if(round.every(x=>x.answers[0]!==t.answers[0] && x.q!==t.q))round.push(t);
      if(round.length===4)break;
    }
    const tiles=side=>shuffle(round).map(t=>`<button value="${round.indexOf(t)}" aria-pressed="false">${escape(side?t.answers[0]:t.q)}</button>`).join('');
    screen(`<small>${label(deck)}</small>${title('🧩 Padankan')}
      <p>Pilih soalan di kiri dan jawapan di kanan.</p>
      <div class="pairStatus" role="status">0 / ${round.length} pasangan</div>
      <div class="pairBoard"><div>${tiles(0)}</div><div>${tiles(1)}</div></div>
      <div class="tools">${back}<button class="go" hidden>Main lagi</button></div>`);
    tools('pairs');
    let count=0,errors=0;
    const selected=[null,null];
    [...$('.pairBoard').children].forEach((col,side)=>col.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      selected[side]?.setAttribute('aria-pressed','false');
      selected[side]=b;
      b.setAttribute('aria-pressed','true');
      if(!selected.every(Boolean))return;
      const hit=selected[0].value===selected[1].value;
      selected.forEach(el=>{
        el.setAttribute('aria-pressed','false');
        el.disabled=hit;
        if(hit)el.textContent='✓ '+el.textContent;
      });
      selected.fill(null);
      if(hit)count++;else errors++;
      $('.pairStatus').textContent=(hit?'✓ Tepat! ':'↻ Cuba lagi. ')+count+' / '+round.length+' pasangan';
      if(count===round.length){
        $('.pairStatus').textContent=(errors?'🎯 '+errors+' kesilapan':'🏆 Sempurna!')+' · '+count+' pasangan';
        $('.go').hidden=false;
        $('.go').onclick=()=>pairs(deck);
        $('.go').focus();
      }
    });
  }
  if(mode==='math')rocket();
  else if(group)open(mode,group);
  else menu(mode);

  function rocket() {
    const number=n=>1+Math.floor(Math.random()*n);
    const tasks={
      2:[
        (a,b)=>[`Complete the sequence. ${a}, ${a+b}, ${a+2*b}, …`,a+3*b,`Add ${b} to each term.`],
        (a,b)=>[`Mean of ${a}, ${a+b}, ${a+2*b}?`,a+b,'Add all three values, then divide by 3.'],
        (a,b)=>[`If x = ${a}, find 2x + ${b}.`,2*a+b,`2 × ${a} + ${b}`],
        a=>[`Interior angle sum of a polygon with ${a+3} sides in degrees?`,(a+1)*180,`(${a+3} − 2) × 180°`],
        (a,b)=>[`A train travels ${a*b*10} km in ${b} h. Speed in km/h?`,a*10,`${a*b*10} ÷ ${b}`]
      ],
      4:[
        a=>[`Convert ${(a+8).toString(2)} from binary to decimal.`,a+8,'From the right, the place values are 1, 2, 4, 8 and 16. Add the values at the ones.'],
        (a,b)=>[`Range of ${a+b}, ${a}, ${a+2*b}?`,2*b,`${a+2*b} − ${a}`],
        a=>[`A graph has ${a+4} edges. Sum of all vertex degrees?`,2*(a+4),'Each edge contributes two to the total.'],
        (a,b)=>[`Find y when y = x² + ${b} and x = ${a}.`,a*a+b,`${a} × ${a} + ${b}`],
        (a,b)=>[`Distance rises from ${b} m to ${b+3*a} m in 3 s. Average speed in m/s?`,a,`(${b+3*a} − ${b}) ÷ 3`]
      ],
      5:[
        (a,b)=>[`y = ${a*b}/x. Find y when x = ${b}.`,a,`${a*b} ÷ ${b}`],
        (a,b)=>[`Find the determinant of [[${a}, 1], [1, ${b}]].`,a*b-1,`${a} × ${b} − 1 × 1`],
        (a,b)=>[`Area ${a} cm² is enlarged by scale factor ${b}. New area in cm²?`,a*b*b,`${a} × ${b}²`],
        (a,b)=>[`Amplitude of y = ${a} sin(x) + ${b}?`,a,'Take the absolute value of the coefficient of sin(x).'],
        (a,b)=>[`Q₁ = ${a}, Q₃ = ${a+b}. Find the interquartile range.`,b,`${a+b} − ${a}`]
      ]
    };
    const flight=shuffle(tasks[form]);
    let stage=0,score=0;
    function launch(){
      const best='rocketBest';
      if(stage===flight.length){
        saved[best]=Math.max(score,saved[best]||0);
        save();
        screen(`<small>REKOD · ${saved[best]} / 5</small>${title('🪐 Mendarat! '+score+' / 5')}<button class="go">Terbang lagi</button>`);
        $('.go').onclick=rocket;
        return;
      }
      const [question,result,why]=flight[stage](number(8)+1,number(5)+1);
      screen(`<small>ROKET · ${stage+1} / 5 · ⭐ ${score}</small>${title(question)}
        <div class="flight" aria-hidden="true"><span style="left:${stage*18}%">🚀</span>🪐</div>
        <form class="tools"><input required type="number" inputmode="numeric" aria-label="Jawapan" placeholder="Jawapan"><button class="go">Semak</button></form>
        <div role="status"></div><button class="go advance" hidden>Teruskan →</button>`);
      $('form').onsubmit=e=>{
        e.preventDefault();
        const ok=$('input').valueAsNumber===result;
        if(ok)score++;
        $('form').hidden=true;
        $('[role=status]').textContent=(ok?'✓ Tepat! ':'Jawapan — ')+result+'. '+why;
        $('.flight span').style.left=(stage+1)*18+'%';
        $('.advance').hidden=false;
        $('.advance').focus();
      };
      $('.advance').onclick=()=>{stage++; launch();};
    }
    launch();
  }
}

const studyTips = {
  bm:'Baca ayat dengan kuat. Cuba ubah ayat aktif “Amir menulis surat” kepada ayat pasif “Surat ditulis oleh Amir”. Semak siapa yang melakukan perbuatan.',
  bi:'Read the sentence “Jo folded the wet umbrella.” The wet umbrella is a clue. It probably rained, even though the writer never says so. Look for evidence before drawing an inference.',
  mt:'Draw a triangle from one corner of a square by adding a diagonal. The two triangles give 2 × 180° = 360°. Try a pentagon. How many triangles can you make?',
  mm:'Work backwards to check your answer. For example, a trip of 120 km in 2 hours gives 60 km/h. Check by multiplying 60 × 2 to recover the distance.',
  sc:'Change one factor and keep the others constant. To compare how fast two ice cubes melt in different locations, use cubes of the same size and record the time taken.',
  sj:'Bina garis masa tiga langkah. Catat punca, peristiwa dan kesan. Contohnya, kedudukan Melaka di laluan perdagangan menarik pedagang dan membantu pelabuhannya berkembang.',
  gf:'Tanya “Di mana, mengapa di situ, dan apakah kesannya?” Contohnya, petempatan di tebing sungai mendapat akses kepada air tetapi mungkin terdedah kepada banjir.',
  pi:'Hubungkan setiap nilai dengan tindakan. Contohnya, amanah ketika meminjam buku bermaksud menjaganya dengan baik dan memulangkannya pada masa yang dijanjikan.',
  pm:'Jawab dalam tiga langkah. Nyatakan nilai, tindakan dan kesan. Contohnya, sikap jujur mendorong kita memulangkan dompet yang dijumpai supaya pemilik mendapat semula barangnya.',
  pj:'Bayangkan satu situasi permainan. Apabila rakan dikawal rapat, bergerak ke ruang kosong untuk membuka laluan hantaran. Terangkan pilihan anda kepada rakan.',
  am:'Test a formula with an easy input. For f(x) = 3x + 2, f(0) = 2 and f(1) = 5. The difference of 3 gives the gradient of this straight line.',
  ph:'Check the units before substituting values. For 150 cm travelled in 3 s, first convert to 1.5 m. Average speed = 1.5 ÷ 3 = 0.5 m/s.',
  ch:'Count atoms on both sides of an equation. In 2H₂ + O₂ → 2H₂O, each side contains four hydrogen atoms and two oxygen atoms. Change coefficients when balancing.',
  bg:'Link structure to function. A root hair cell has a long extension, giving it more surface area to absorb water and mineral ions. Try the same reasoning for a leaf.',
  rb:'Uji reka bentuk dengan satu kriteria yang boleh diukur. Untuk bekas pensel, bandingkan bilangan pensel yang muat dalam dua model bersaiz luar yang sama.',
  sk:'Jejak nilai pemboleh ubah selepas setiap arahan. Jika n bermula pada 2 dan bertambah 3 sebanyak dua kali, rekodkan 2 → 5 → 8.',
  sr:'Lukis jadual input, proses dan output. Untuk harga selepas diskaun, input ialah RM50 dan 10%, proses ialah 50 × 0.90 dan output ialah RM45.',
  ek:'Fikirkan kos lepas. Jika anda memilih sebuah buku dan melepaskan pilihan kedua terbaik iaitu tiket wayang, tiket itulah kos lepas keputusan anda.',
  pn:'Uji idea perniagaan dengan soalan mudah. Siapa pelanggan, apakah masalah mereka dan bagaimana produk membantu? Contohnya, sarapan siap bungkus menjimatkan masa murid.',
  pa:'Semak persamaan Aset = Liabiliti + Ekuiti Pemilik. Apabila pemilik membawa masuk tunai RM500 sebagai modal, aset dan ekuiti masing-masing meningkat RM500.',
  sv:'Lakar satu objek dengan tiga ton. Letakkan ton cerah di bahagian yang menerima cahaya dan ton gelap pada bahagian terlindung untuk menunjukkan bentuk.',
  mz:'Tepuk empat detik sekata. Dalam meter 4/4, satu bar boleh diisi oleh empat krocet atau dua minim. Cuba tepuk kedua-dua corak pada tempo yang sama.',
  ba:'Sebut perkataan, tutup maksud dan cuba bina frasa. Contohnya, كِتَابٌ bermaksud buku dan كِتَابٌ جَدِيدٌ bermaksud sebuah buku baharu.'
};

// Small interactive worked examples for the maths notebooks.
function mathsSketch(box,form) {
  const [label,min,max,start] = {
    2:['Sides',3,10,5],
    4:['Decimal',0,15,11],
    5:['Scale factor',1,5,3]
  }[form];
  box.innerHTML=`<svg viewBox="0 0 260 130" aria-hidden="true"></svg>
    <output aria-live="polite"></output>
    <label>${label}<input type="range" min="${min}" max="${max}" value="${start}"></label>`;
  const slider=box.querySelector('input');
  function draw(){
    const n=slider.valueAsNumber;
    let shape='',caption='';
    if(form==='2'){
      const points=Array.from({length:n},(_,i)=>{
        const angle=2*Math.PI*i/n;
        return [130+58*Math.sin(angle),65-58*Math.cos(angle)].join(',');
      });
      for(let i=1;i<n-1;i++){
        shape+=`<polygon points="${points[0]} ${points[i]} ${points[i+1]}" fill="hsl(${165+i*24} 77% 69%)" stroke="#252955" stroke-width="2"/>`;
      }
      caption=`${n} sides → ${n-2} triangles × 180° = ${(n-2)*180}°`;
    } else if(form==='4'){
      const bits=n.toString(2).padStart(4,'0');
      const values=[8,4,2,1];
      shape=values.map((v,i)=>`<g transform="translate(${i*64+34},0)" text-anchor="middle">
        <rect x="-26" y="20" width="52" height="62" rx="10" fill="${v&n?'#77edc9':'#d2d6e9'}"/>
        <text y="62" fill="#171747" font-size="32">${bits[i]}</text><text y="110" fill="currentColor">× ${v}</text></g>`).join('');
      caption=bits+'₂ → '+values.map(v=>n&v).join(' + ')+' = '+n;
    } else {
      for(let i=0;i<n*n;i++){
        shape+=`<rect x="${130-12*n+(i%n)*24}" y="${65-12*n+Math.floor(i/n)*24}" width="22" height="22" rx="3" fill="${i?'#9a8bf2':'#1ebba1'}"/>`;
      }
      caption=`k = ${n} → ${n*n} × 5 cm² = ${5*n*n} cm²`;
    }
    box.querySelector('svg').innerHTML=shape;
    box.querySelector('output').textContent=caption;
  }
  slider.oninput=draw;
  draw();
}
