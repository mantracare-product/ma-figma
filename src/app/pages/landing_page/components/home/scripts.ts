/* Inline scripts for the homepage sections (progressive enhancement; the HTML works without them).
 * They run once on page load, like MENU_SCRIPT in Header.tsx. Each one only touches its own section. */

/** Banner */
export const CALL_DEMO_SCRIPT = String.raw`
(function(){
  var ICON = {
    mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/></svg>',
    spark:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2Z"/></svg>',
    db:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/></svg>',
    clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>'
  };

  /* ---- Conversation (edit here) ---- */
  var SCRIPT = [
    {type:'msg', who:'pt', text:'Hi, I need to move my follow-up with Dr. Mehta next week.'},
    {type:'sys', icon:'spark', text:'Intent detected Â· <em>Reschedule</em>'},
    {type:'sys', icon:'db', text:'Checked Dr. Mehtaâ€™s calendar'},
    {type:'msg', who:'ai', text:'Of course. I see you on <b>Tuesday at 10:30</b>. I have Thursday at 9:00 or 2:15 â€” which works better?', slots:['Thu 9:00','Thu 2:15']},
    {type:'msg', who:'pt', text:'Thursday at 2:15, please.', pick:'Thu 2:15'},
    {type:'msg', who:'ai', text:'Done. Youâ€™ll get a text confirmation with your pre-visit instructions.'}
  ];
  var CALL_LENGTH = 42;   /* seconds shown when the call ends */

  var root = document.getElementById('acdRoot');
  var chat = root.querySelector('#acdChat'), tasks = root.querySelectorAll('#acdTasks li');
  var status = root.querySelector('#acdStatus'), prog = root.querySelector('#acdProg');
  var count = root.querySelector('#acdCount'), replay = root.querySelector('#acdReplay');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timers = [], raf = null, started = false;

  function fmt(s){ s = Math.round(s); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2); }
  function later(fn, ms){ timers.push(setTimeout(fn, ms)); }

  function msgEl(m){
    var el = document.createElement('div');
    el.className = 'acd-msg ' + m.who;
    var label = m.who === 'pt' ? '<i>P</i>Patient' : '<i>'+ICON.mic+'</i>AI Receptionist';
    var slots = m.slots ? '<div class="acd-slots">' + m.slots.map(function(s){
      return '<span data-slot="'+s+'">'+ICON.clock+s+'</span>'; }).join('') + '</div>' : '';
    el.innerHTML = '<span class="acd-who">'+label+'</span><p class="acd-bubble">'+m.text+'</p>'+slots;
    return el;
  }
  function sysEl(m){
    var el = document.createElement('div');
    el.className = 'acd-sys';
    el.innerHTML = '<i>'+ICON[m.icon]+'</i><span>'+m.text+'</span>';
    return el;
  }
  function typingEl(who){
    var el = document.createElement('div');
    el.className = 'acd-msg ' + who;
    el.innerHTML = '<p class="acd-bubble acd-typing"><i></i><i></i><i></i></p>';
    return el;
  }
  function pick(slot){
    var wrap = chat.querySelector('.acd-slots'); if(!wrap) return;
    wrap.classList.add('has-pick');
    var s = wrap.querySelector('[data-slot="'+slot+'"]'); if(s) s.classList.add('picked');
  }
  function setDone(n){ count.textContent = n + ' / ' + tasks.length; }

  /* measure the finished conversation at the current width and reserve that height */
  function reserve(){
    var m = document.createElement('div');
    m.className = 'acd-chat acd-measure';
    SCRIPT.forEach(function(x){ m.appendChild(x.type === 'sys' ? sysEl(x) : msgEl(x)); });
    chat.parentNode.appendChild(m);
    chat.style.minHeight = m.offsetHeight + 'px';
    m.remove();
  }
  var rz; window.addEventListener('resize', function(){ clearTimeout(rz); rz = setTimeout(reserve, 150); });

  function reset(){
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
    root.classList.remove('is-live');
    chat.innerHTML = ''; prog.style.width = '0';
    status.textContent = 'Ringingâ€¦';
    tasks.forEach(function(t){ t.classList.remove('done'); }); setDone(0);
    replay.hidden = true; count.hidden = false;
  }

  function finish(){
    root.classList.remove('is-live');
    status.textContent = 'Call ended Â· ' + fmt(CALL_LENGTH);
    prog.style.width = '100%';
    count.hidden = true; replay.hidden = false;
  }

  function showAll(){
    reset();
    SCRIPT.forEach(function(m){ chat.appendChild(m.type === 'sys' ? sysEl(m) : msgEl(m)); if(m.pick) pick(m.pick); });
    tasks.forEach(function(t){ t.classList.add('done'); }); setDone(tasks.length);
    finish();
  }

  function play(){
    if(!root.isConnected){ reset(); return; }
    reset();
    var t = 900, total;
    later(function(){ root.classList.add('is-live'); }, t);

    SCRIPT.forEach(function(m){
      if(m.type === 'sys'){
        later(function(){ chat.appendChild(sysEl(m)); }, t);
        t += 650; return;
      }
      var tp;
      later(function(){ tp = typingEl(m.who); chat.appendChild(tp); }, t);
      t += m.who === 'ai' ? 1300 : 900;
      later(function(){ if(tp) tp.remove(); chat.appendChild(msgEl(m)); if(m.pick) later(function(){ pick(m.pick); }, 250); }, t);
      t += 750;
    });
    tasks.forEach(function(task, i){
      later(function(){ task.classList.add('done'); setDone(i+1); }, t);
      t += 550;
    });
    total = t;

    /* call timer + progress run on a compressed clock */
    var startAt = performance.now() + 900, span = total - 900;
    function tick(now){
      var p = Math.max(0, Math.min(1, (now - startAt) / span));
      if(now >= startAt){ status.textContent = 'Live Â· ' + fmt(p * CALL_LENGTH); prog.style.width = (p*100)+'%'; }
      if(p < 1) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    later(finish, total);
    later(play, total + 7000);   /* auto-loop */
  }

  reserve();
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(reserve);

  replay.addEventListener('click', play);
  replay.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); play(); } });

  if(reduce || !('IntersectionObserver' in window)){ showAll(); return; }
  var io = new IntersectionObserver(function(entries){
    if(entries[0].isIntersecting && !started){ started = true; play(); }
  }, {threshold:.35});
  io.observe(root);
})();
`;

/** Industries section */
export const INDUSTRY_CARDS_SCRIPT = String.raw`
(function(){
    var wrap=document.currentScript && document.currentScript.previousElementSibling;
    if(!wrap || !wrap.classList.contains('ic-wrap')) wrap=document.querySelector('.ic-wrap');
    if(!wrap) return;
    var cards=wrap.querySelectorAll('.ic-card');

    /* cursor spotlight */
    cards.forEach(function(c){
        c.addEventListener('pointermove',function(e){
            var r=c.getBoundingClientRect();
            c.style.setProperty('--mx',(e.clientX-r.left)+'px');
            c.style.setProperty('--my',(e.clientY-r.top)+'px');
        });
    });

    /* staggered reveal */
    if(!('IntersectionObserver' in window)) return;
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if(document.body.classList.contains('elementor-editor-active')) return;
    wrap.classList.add('ic-js');
    var io=new IntersectionObserver(function(entries){
        entries.forEach(function(en){
            if(en.isIntersecting){ en.target.classList.add('is-in'); io.unobserve(en.target); }
        });
    },{threshold:.15});
    cards.forEach(function(c){ io.observe(c); });
})();
`;

/** "Meet the agents" */
export const AGENTS_SCRIPT = String.raw`
(function(){
  /* ---- Icons ---- */
  var I = {
    phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
    note:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    heart:'<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
    code:'<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    dollar:'<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    wrench:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8Z"/>',
    refresh:'<path d="M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5"/>',
    chat:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    star:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>',
    pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    clip:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 14l2 2 4-4"/>',
    cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    receipt:'<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 3 2V2l-3 2-3-2-3 2-3-2-3 2Z"/><path d="M16 8H8M16 12H8M12 16H8"/>',
    box:'<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    spark:'<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z"/>',
    cart:'<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h3l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
    store:'<path d="M3 9 4.5 3h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v9h14v-9M10 21v-5h4v5"/>'
  };
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function svg(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+I[k]+'</svg>';}

  /* ---- Content (edit here) ---- */
  var D = {
    health:{
      hl:"healthcare.",
      sub:"The full stack for clinics and hospitals â€” specialty-trained for dermatology, eye care, orthopedics, OB-GYN, IVF, dental and more.",
      cards:[
        ["phone","Receptionist","Picks up every call, books and reschedules, answers insurance and directions questions.",["24/7 pickup","Multilingual","Warm transfer"]],
        ["note","Scribe","Ambient notes that finish before the patient leaves, in your specialtyâ€™s templates.",["Ambient notes","Specialty templates","Rx drafts"]],
        ["heart","Nurse","Handles routine triage, post-op check-ins and care coordination under clinician rules.",["Routine triage","Follow-up calls","Care coordination"]],
        ["code","Medical Coder","Suggests codes from the note and checks claims before they go out.",["Auto coding","Claim checks","EHR sync"]],
        ["dollar","RCM","Works eligibility, denials and patient balances so revenue doesnâ€™t leak.",["Eligibility","Denial follow-up","Patient billing"]],
        ["users","Patient CRM","Fills the waitlist, runs recalls and reminders, and nurtures referrals.",["No-show reduction","Recalls","Referrals"]]
      ],
      stack:["Epic","eClinicalWorks","Allscripts","Meditech","NextGen","Practice Fusion","AdvancedMD","CareCloud"]
    },
    property:{
      hl:"property management.",
      sub:"For multifamily, single-family and student housing operators â€” one team that covers leasing, residents and rent across every property.",
      cards:[
        ["key","Leasing Agent","Answers prospect calls, texts and listings 24/7, pre-qualifies and books tours.",["Lead response","Tour booking","Pre-qualification"]],
        ["wrench","Maintenance Coordinator","Takes resident requests, triages emergencies and dispatches the right vendor.",["Work orders","Emergency triage","Vendor dispatch"]],
        ["dollar","Rent & Collections","Sends reminders and payment links, and follows up on late balances politely.",["Rent reminders","Payment links","Delinquency"]],
        ["refresh","Renewals","Starts renewal conversations early and captures intent before notice dates.",["Renewal outreach","Offers","Move-out intent"]],
        ["chat","Resident Services","Answers policy, amenity and package questions for every resident, any hour.",["Resident FAQs","Amenity booking","Notices"]],
        ["star","Reputation","Asks happy residents for reviews and flags unhappy ones to your team.",["Review requests","Sentiment alerts","Surveys"]]
      ],
      stack:["Yardi","AppFolio","Entrata","RealPage","Buildium","Rent Manager","ResMan"]
    },
    home:{
      hl:"home services.",
      sub:"For HVAC, plumbing, electrical, roofing, cleaning and pest control companies â€” no more missed calls or lost jobs.",
      cards:[
        ["phone","Customer Service Rep","Answers every call, qualifies the job and books it straight into your board.",["Every call answered","Job booking","Emergencies"]],
        ["pin","Dispatcher","Matches the right tech by skill and zone, and texts customers live ETAs.",["Tech matching","Routing","ETA texts"]],
        ["clip","Estimates Follow-up","Chases open quotes, explains options and financing, and books the work.",["Quote follow-up","Financing","Upsell options"]],
        ["cal","Memberships","Fills the calendar with tune-ups and renews maintenance plans on time.",["Tune-up reminders","Plan renewals","Seasonal campaigns"]],
        ["receipt","Invoicing & Collections","Sends invoices and payment links, and follows up until theyâ€™re paid.",["Invoices","Payment links","Reminders"]],
        ["star","Reviews","Asks for a review after every good job and routes complaints to you first.",["Review requests","Reputation","Callbacks"]]
      ],
      stack:["ServiceTitan","Housecall Pro","Jobber","FieldEdge","Workiz","QuickBooks"]
    },
    retail:{
      hl:"retail & ecommerce.",
      sub:"For DTC brands, online stores and multi-location retailers â€” instant answers on every channel, without growing the support team.",
      cards:[
        ["chat","Support Agent","Resolves order status, shipping and policy questions across chat, email and phone.",["Order status","Shipping","Policies"]],
        ["box","Returns & Exchanges","Runs returns and exchanges end to end and saves the sale with alternatives.",["Returns","Exchanges","Store credit"]],
        ["spark","Shopping Assistant","Answers product, sizing and stock questions and recommends what fits.",["Product Q&A","Sizing","Recommendations"]],
        ["cart","Cart & Win-back","Recovers abandoned carts and brings lapsed customers back over SMS and email.",["Abandoned carts","Back in stock","Win-back"]],
        ["store","Store Receptionist","Answers store calls about hours, stock and pickup orders for every location.",["Store hours","Stock checks","Pickup orders"]],
        ["star","Reviews & Loyalty","Collects reviews and keeps loyalty members coming back.",["Review requests","Loyalty","Surveys"]]
      ],
      stack:["Shopify","BigCommerce","WooCommerce","Magento","Klaviyo","Gorgias","Zendesk"]
    }
  };

  var root = document.getElementById('mtaRoot');
  var hl = root.querySelector('#mtaHl'), sub = root.querySelector('#mtaSub'),
      grid = root.querySelector('#mtaGrid'), track = root.querySelector('#mtaTrack'),
      count = root.querySelector('#mtaCount'), ind = root.querySelector('#mtaInd'),
      tabs = Array.prototype.slice.call(root.querySelectorAll('.mta-tab'));

  function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;');}
  function swap(el){el.classList.remove('mta-swap'); void el.offsetWidth; el.classList.add('mta-swap');}
  function pad(n){return (n<10?'0':'')+n;}

  function moveInd(){
    var a = root.querySelector('.mta-tab.is-active');
    if(!a) return;
    ind.style.width = a.offsetWidth+'px';
    ind.style.height = a.offsetHeight+'px';
    ind.style.transform = 'translate('+a.offsetLeft+'px,'+a.offsetTop+'px)';
  }

  function render(k){
    var d = D[k];
    hl.textContent = d.hl; swap(hl);
    sub.textContent = d.sub; swap(sub);
    count.textContent = pad(d.cards.length); swap(count);

    grid.innerHTML = d.cards.map(function(c,i){
      return '<article class="mta-card" style="animation-delay:'+(i*60)+'ms">'+
        '<div class="mta-top"><span class="mta-ico">'+svg(c[0])+'</span><span class="mta-num">'+pad(i+1)+'</span></div>'+
        '<h3><em>AI</em> '+esc(c[1])+'</h3>'+
        '<p>'+esc(c[2])+'</p>'+
        '<ul class="mta-tags">'+c[3].map(function(t){return '<li>'+CHECK+esc(t)+'</li>';}).join('')+'</ul>'+
      '</article>';
    }).join('');

    var items = d.stack.map(function(s){return '<li>'+esc(s)+'</li>';}).join('');
    track.innerHTML = items + items.replace(/<li>/g,'<li aria-hidden="true">');
    track.style.animationDuration = (d.stack.length*3.6)+'s';
  }

  function activate(t, focus){
    tabs.forEach(function(x){x.classList.remove('is-active'); x.setAttribute('aria-selected','false'); x.setAttribute('tabindex','-1');});
    t.classList.add('is-active'); t.setAttribute('aria-selected','true'); t.setAttribute('tabindex','0');
    if(focus) t.focus();
    moveInd();
    render(t.dataset.k);
  }

  tabs.forEach(function(t,i){
    t.addEventListener('click', function(){ activate(t); });
    t.addEventListener('keydown', function(e){
      var n = null;
      if(e.key==='ArrowRight') n = tabs[(i+1)%tabs.length];
      if(e.key==='ArrowLeft')  n = tabs[(i-1+tabs.length)%tabs.length];
      if(e.key==='Enter' || e.key===' '){ e.preventDefault(); activate(t,true); return; }
      if(n){ e.preventDefault(); activate(n,true); }
    });
  });

  /* cursor spotlight */
  grid.addEventListener('mousemove', function(e){
    var c = e.target.closest('.mta-card'); if(!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty('--x', (e.clientX-r.left)+'px');
    c.style.setProperty('--y', (e.clientY-r.top)+'px');
  });

  window.addEventListener('resize', moveInd);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(moveInd);
  render('health'); moveInd();
})();
`;

/** "Safety by design" stat counters that count up when scrolled into view. */
export const STATS_SCRIPT = String.raw`
(function(){
  var root = document.getElementById('stxRoot');
  var vals = root.querySelectorAll('.stx-val');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fmt(n){return Math.round(n).toLocaleString('en-US');}

  function run(el){
    var to = +el.dataset.to, dur = 1800, t0 = null;
    function step(t){
      if(!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));   /* ease-out */
      if(p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  if(reduce || !('IntersectionObserver' in window)) return;   /* numbers already show final values */
  vals.forEach(function(v){ v.textContent = '0'; });
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(e.isIntersecting){ run(e.target); io.unobserve(e.target); }
    });
  }, {threshold:.4});
  vals.forEach(function(v){ io.observe(v); });
})();
`;

/** Customer story quote with three result counters. */
export const STORY_SCRIPT = String.raw`
(function(){
  var wrap = document.getElementById('csqStats');
  var vals = wrap.querySelectorAll('.csq-val');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce || !('IntersectionObserver' in window)) return;

  function run(el){
    var to = +el.dataset.to, dec = +el.dataset.dec || 0, dur = 1600, t0 = null;
    function step(t){
      if(!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      el.textContent = (to * (1 - Math.pow(1 - p, 3))).toFixed(dec);
      if(p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  vals.forEach(function(v){ v.textContent = (0).toFixed(+v.dataset.dec || 0); });
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(e.isIntersecting){
        vals.forEach(function(v, i){ setTimeout(function(){ run(v); }, i * 150); });
        io.disconnect();
      }
    });
  }, {threshold:.35});
  io.observe(wrap);
})();
`;

/** "How it works" */
export const HOW_IT_WORKS_SCRIPT = String.raw`
(function(){
  var root = document.getElementById('pstRoot');
  var fill = root.querySelector('#pstFill');
  var steps = root.querySelectorAll('.pst-step');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if(reduce){
    fill.style.height = '100%';
    steps.forEach(function(s){ s.classList.add('is-on'); });
    return;
  }

  var ticking = false;
  function update(){
    ticking = false;
    var vh = window.innerHeight, trigger = vh * 0.6;
    var rail = fill.parentNode.getBoundingClientRect();
    var p = (trigger - rail.top) / rail.height;
    p = Math.max(0, Math.min(1, p));
    fill.style.height = (p * 100) + '%';
    steps.forEach(function(s){
      var n = s.querySelector('.pst-node').getBoundingClientRect();
      s.classList.toggle('is-on', n.top + n.height / 2 <= trigger);
    });
  }
  function onScroll(){ if(!ticking){ ticking = true; requestAnimationFrame(update); } }

  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', onScroll);
  update();
})();
`;

/** Closing call to action with the "Book your live demo" form. */
export const CTA_FORM_SCRIPT = String.raw`(()=>{const f=document.querySelector(".cf-form");if(!f||f.dataset.bound)return;f.dataset.bound="1";const HOOK="https://hook.us1.make.com/09fy63ikg1knx019ottq12rwbxxo917u";const m=f.querySelector(".cf-msg"),b=f.querySelector(".cf-btn");const say=(t,c)=>{m.textContent=t;m.className="cf-msg "+(c||"")};addEventListener("pageshow",()=>{b.disabled=false;say("")});f.addEventListener("submit",e=>{e.preventDefault();if(!f.checkValidity()){f.classList.add("was-checked");const bad=f.querySelector(":invalid");if(bad)bad.focus();say(bad&&bad.validity.customError?"Please check the phone number above.":"Please fill in every field.","is-err");return}const d=Object.fromEntries(new FormData(f).entries());if(d.website){say("Thanks!","is-ok");return}const q=new URLSearchParams({Regname:d.name.trim(),Regcompany:d.company.trim(),Regemail:d.email.trim(),Regcontact:((d.code||"")+" "+(f.querySelector("#cfPhone").dataset.national||d.phone.trim())).trim(),analytics:"Job title = "+d.role+" | Industry = "+d.industry,redirect:"https://app.mantraassist.com/signup?name="+encodeURIComponent(d.name.trim())+"&email="+encodeURIComponent(d.email.trim()),categoryid:"72"});b.disabled=true;say("Thanks! One momentâ€¦","is-ok");location.href=HOOK+"?"+q})})();`;

/** FAQ accordion: one answer open at a time, autoplay with a progress bar, pauses on hover/focus/off-screen.
 * (Its built-in FAQPage schema is removed: Home.tsx already outputs FAQPage JSON-LD for the same questions.) */
export const FAQ_SCRIPT = String.raw`
(function(){

  /* ===== SETTINGS ===== */

  var SECONDS_PER_QUESTION = 6;
  // How long each answer stays open.
  // Set to 0 to turn autoplay off.

  var REDUCE = !!(
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  document.querySelectorAll('.rc-faq').forEach(function(root,r){

    if(root.dataset.ready) return;
    root.dataset.ready = 1;

    var items = [].slice.call(
      root.querySelectorAll('.rc-faq__item')
    );

    var schema = [];

    /* Turn simple markup into an accessible accordion */

    items.forEach(function(item,k){

      var h = item.querySelector('.rc-faq__qtext');
      var ans = item.querySelector('.rc-faq__answer');
      var id = 'rcfaq' + r + '-' + k;
      var question = h.textContent.trim();

      var btn = document.createElement('button');

      btn.type = 'button';
      btn.className = 'rc-faq__q';
      btn.id = id + '-q';

      btn.setAttribute('aria-controls',id + '-a');
      btn.setAttribute('aria-expanded','false');

      btn.innerHTML =
        '<span class="rc-faq__num" aria-hidden="true">' +
        (k < 9 ? '0' : '') + (k + 1) +
        '</span>' +
        '<span class="rc-faq__qtext"></span>' +
        '<span class="rc-faq__icon" aria-hidden="true"></span>';

      btn.querySelector('.rc-faq__qtext').textContent = question;

      // Keep the H3 for SEO and screen readers.

      h.className = '';
      h.style.cssText = 'margin:0;font:inherit;';
      h.textContent = '';
      h.appendChild(btn);

      var wrap = document.createElement('div');

      wrap.className = 'rc-faq__a';
      wrap.id = id + '-a';

      wrap.setAttribute('role','region');
      wrap.setAttribute('aria-labelledby',btn.id);

      wrap.innerHTML =
        '<div class="rc-faq__a-inner">' +
          '<div class="rc-faq__a-body"></div>' +
        '</div>';

      var body = wrap.querySelector('.rc-faq__a-body');

      while(ans.firstChild){
        body.appendChild(ans.firstChild);
      }

      ans.parentNode.replaceChild(wrap,ans);

      /* FAQ Schema */

      schema.push({
        '@type':'Question',
        name:question,
        acceptedAnswer:{
          '@type':'Answer',
          text:body.textContent.replace(/\s+/g,' ').trim()
        }
      });

      /* Click interaction */

      btn.addEventListener('click',function(){
        toggle(k);
      });

      /* Keyboard navigation */

      btn.addEventListener('keydown',function(e){

        var to = null;

        if(e.key === 'ArrowDown'){
          to = (k + 1) % items.length;
        }

        if(e.key === 'ArrowUp'){
          to = (k - 1 + items.length) % items.length;
        }

        if(e.key === 'Home'){
          to = 0;
        }

        if(e.key === 'End'){
          to = items.length - 1;
        }

        if(to !== null){
          e.preventDefault();
          items[to].querySelector('.rc-faq__q').focus();
        }

      });

    });

    /* Progress bar on each item */

    items.forEach(function(it,k){

      var bar = document.createElement('span');

      bar.className = 'rc-faq__bar';
      bar.setAttribute('aria-hidden','true');

      it.insertBefore(bar,it.firstChild);

      bar.addEventListener('animationend',function(){

        if(it.classList.contains('is-timing')){
          openIndex((k + 1) % items.length);
        }

      });

    });

    /* Only one FAQ open at a time */

    function setOpen(item,open){

      item.classList.toggle('is-open',open);
      item.classList.remove('is-timing');

      item.querySelector('.rc-faq__q')
        .setAttribute('aria-expanded',open);

      var a = item.querySelector('.rc-faq__a');

      if(open){
        a.removeAttribute('inert');
      }else{
        a.setAttribute('inert','');
      }

    }

    function openIndex(k){

      items.forEach(function(it,j){
        setOpen(it,j === k);
      });

      if(k < 0 || !auto) return;

      var it = items[k];

      void it.offsetWidth;

      it.classList.add('is-timing');

    }

    function toggle(k){

      var willOpen = !items[k].classList.contains('is-open');

      openIndex(willOpen ? k : -1);

    }

    /* ---------- Autoplay loop ---------- */

    var auto =
      SECONDS_PER_QUESTION > 0 &&
      !REDUCE &&
      items.length > 1;

    if(auto){

      root.classList.add('is-auto');

      root.style.setProperty(
        '--faq-time',
        SECONDS_PER_QUESTION + 's'
      );

    }

    var hover = false;
    var kbFocus = false;
    var inView = true;

    function updatePause(){

      root.classList.toggle(
        'is-paused',
        hover || kbFocus || !inView || document.hidden
      );

    }

    var list = root.querySelector('.rc-faq__list');

    /* Pause on mouse hover */

    list.addEventListener('pointerenter',function(e){

      if(e.pointerType === 'mouse'){
        hover = true;
        updatePause();
      }

    });

    list.addEventListener('pointerleave',function(e){

      if(e.pointerType === 'mouse'){
        hover = false;
        updatePause();
      }

    });

    /* Pause on keyboard focus */

    root.addEventListener('focusin',function(e){

      var kb = true;

      try{
        kb = e.target.matches(':focus-visible');
      }catch(_){}

      kbFocus = kb;
      updatePause();

    });

    root.addEventListener('focusout',function(e){

      if(!root.contains(e.relatedTarget)){
        kbFocus = false;
        updatePause();
      }

    });

    /* Pause when browser tab is hidden */

    document.addEventListener(
      'visibilitychange',
      updatePause
    );

    /* Pause when FAQ is outside viewport */

    if('IntersectionObserver' in window){

      new IntersectionObserver(function(en){

        inView = en[0].isIntersecting;
        updatePause();

      },{threshold:.25}).observe(root);

    }

    /* Start with the selected FAQ */

    var start = items.findIndex(function(it){
      return it.hasAttribute('data-open');
    });

    if(start < 0 && auto){
      start = 0;
    }

    openIndex(start);

    

  });

})();
`;

/** Healthcare hero: agent network widget. */
export const NETWORK_SCRIPT = String.raw`
(function () {
  "use strict";

  /* =====================================================
     AGENT CONTENT
     url: where "Explore â€¦" links to (replace "#").
  ===================================================== */
  var AGENTS = {
    interpreter: {
      title: "AI Interpreter", label: "Language support", orb: "orb-orange", url: "/healthcare/ai-medical-receptionist/",
      features: ["Medical interpretation", "Multilingual patient support", "Real-time communication"]
    },
    consultant: {
      title: "AI Consultant", label: "Specialist advice", orb: "orb-blue", url: "/healthcare/ai-ehr/",
      features: ["Specialist recommendations", "Case review", "Care plan guidance"]
    },
    nurse: {
      title: "AI Nurse", label: "Patient care", orb: "orb-gold", url: "/healthcare/ai-nurse/",
      features: ["Patient monitoring", "Care coordination", "Clinical support"]
    },
    scribe: {
      title: "AI Scribe", label: "Clinical documentation", orb: "orb-red", url: "/healthcare/ai-medical-scribe/",
      features: ["Clinical note generation", "Visit documentation", "Chart preparation"]
    },
    researcher: {
      title: "AI Researcher", label: "Clinical research", orb: "orb-pink", url: "/healthcare/ai-ehr/",
      features: ["Evidence research", "Clinical literature review", "Knowledge synthesis"]
    },
    receptionist: {
      title: "AI Receptionist", label: "Front desk & scheduling", orb: "orb-reception", url: "/healthcare/ai-medical-receptionist/",
      features: ["Appointment scheduling", "Patient check-in", "Front desk support"]
    },
    pharmacist: {
      title: "AI Pharmacist", label: "Medication support", orb: "orb-pharma", url: "/healthcare/ai-nurse/",
      features: ["Medication guidance", "Prescription support", "Drug information"]
    },
    coder: {
      title: "AI Medical Coder", label: "Accurate coding", orb: "orb-purple", url: "/healthcare/ai-medical-coding/",
      features: ["Automated ICD-10, CPT & HCC coding", "Documentation validation", "Revenue optimization & denial prevention"]
    },
    triage: {
      title: "AI Triage Nurse", label: "Initial assessment", orb: "orb-green", url: "/healthcare/ai-nurse/",
      features: ["Patient triage", "Initial assessment", "Urgency prioritization"]
    }
  };

  /* =====================================================
     CONNECTION MAP
     The selected pill is the single origin.
     "center" = line into the card. Other names = line to that pill.
     The card's "Collaborates with" chips are built from this list.
  ===================================================== */
  var CONNECTIONS = {
    interpreter:  ["center", "consultant", "nurse", "scribe"],
    consultant:   ["center", "researcher", "nurse", "scribe", "receptionist", "pharmacist"],
    nurse:        ["center", "interpreter", "consultant", "scribe"],
    scribe:       ["center", "consultant", "researcher", "nurse", "receptionist"],
    researcher:   ["center", "scribe", "nurse", "receptionist"],
    receptionist: ["center", "scribe", "researcher"],
    pharmacist:   ["center", "researcher", "consultant"],
    coder:        ["center", "consultant", "scribe"],
    triage:       ["center", "consultant", "scribe", "pharmacist", "coder"]
  };

  /* =====================================================
     SETTINGS
  ===================================================== */
  var DEFAULT_AGENT = "triage";

  // Order used by autoplay, arrow keys and swipe (clockwise round the ring)
  var ORDER = ["triage", "coder", "pharmacist", "receptionist", "researcher", "scribe", "nurse", "consultant", "interpreter"];

  var AUTOPLAY = true;          // tour the agents when nobody is interacting
  var AUTOPLAY_MS = 5500;       // time on each agent
  var AUTOPLAY_RESUME_MS = 15000; // idle time after a click before the tour resumes (0 = never resume)

  var BUS_GAP = 17;             // distance of the routing "bus" from the card
  var CORNER = 10;              // corner radius of the routes
  var SPEED = 0.15;             // particle speed, px per ms
  var MAX_CHIPS = 4;

  var SVGNS = "http://www.w3.org/2000/svg";
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var FEATURE_ICON = "âœ¦";

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- geometry helpers ---------- */

  function box(el) {
    var l = el.offsetLeft, t = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight;
    return { l: l, t: t, r: l + w, b: t + h, cx: l + w / 2, cy: t + h / 2 };
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function polyLength(pts) {
    var len = 0;
    for (var i = 1; i < pts.length; i++) len += Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
    return len;
  }

  function simplify(pts) {
    var out = [];
    pts.forEach(function (p) {
      var last = out[out.length - 1];
      if (last && Math.abs(last.x - p.x) < .5 && Math.abs(last.y - p.y) < .5) return;
      out.push({ x: p.x, y: p.y });
    });
    for (var i = out.length - 2; i > 0; i--) {
      var a = out[i - 1], b = out[i], c = out[i + 1];
      if ((Math.abs(a.x - b.x) < .5 && Math.abs(b.x - c.x) < .5) ||
          (Math.abs(a.y - b.y) < .5 && Math.abs(b.y - c.y) < .5)) out.splice(i, 1);
    }
    return out;
  }

  function roundedPath(pts, radius) {
    if (!pts || pts.length < 2) return "";
    var d = "M " + pts[0].x + " " + pts[0].y;
    for (var i = 1; i < pts.length; i++) {
      var prev = pts[i - 1], cur = pts[i], next = pts[i + 1];
      if (!next) { d += " L " + cur.x + " " + cur.y; continue; }
      var dx1 = cur.x - prev.x, dy1 = cur.y - prev.y, dx2 = next.x - cur.x, dy2 = next.y - cur.y;
      var l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
      if (!l1 || !l2) continue;
      var r = Math.min(radius, l1 / 2, l2 / 2);
      d += " L " + (cur.x - dx1 / l1 * r) + " " + (cur.y - dy1 / l1 * r);
      d += " Q " + cur.x + " " + cur.y + " " + (cur.x + dx2 / l2 * r) + " " + (cur.y + dy2 / l2 * r);
    }
    return d;
  }

  /* ---------- routing (lines travel on a rounded "bus" around the card) ---------- */

  function busRect(card) {
    return { l: card.l - BUS_GAP, r: card.r + BUS_GAP, t: card.t - BUS_GAP, b: card.b + BUS_GAP };
  }

  function busCorners(bus) {
    return [{ x: bus.l, y: bus.t }, { x: bus.r, y: bus.t }, { x: bus.r, y: bus.b }, { x: bus.l, y: bus.b }];
  }

  function port(r, card, bus) {
    if (r.b <= card.t) return { side: 0, edge: { x: r.cx, y: r.b }, entry: { x: r.cx, y: bus.t }, on: { x: clamp(r.cx, bus.l, bus.r), y: bus.t } };
    if (r.t >= card.b) return { side: 2, edge: { x: r.cx, y: r.t }, entry: { x: r.cx, y: bus.b }, on: { x: clamp(r.cx, bus.l, bus.r), y: bus.b } };
    if (r.cx < card.cx) return { side: 3, edge: { x: r.r, y: r.cy }, entry: { x: bus.l, y: r.cy }, on: { x: bus.l, y: clamp(r.cy, bus.t, bus.b) } };
    return { side: 1, edge: { x: r.l, y: r.cy }, entry: { x: bus.r, y: r.cy }, on: { x: bus.r, y: clamp(r.cy, bus.t, bus.b) } };
  }

  function busPath(a, b, bus) {
    if (a.side === b.side) return [];
    var C = busCorners(bus), cw = [], ccw = [], k;
    k = a.side; while (k !== b.side) { k = (k + 1) % 4; cw.push(C[k]); }
    k = a.side; while (k !== b.side) { ccw.push(C[k]); k = (k + 3) % 4; }
    return polyLength([a.on].concat(cw, [b.on])) <= polyLength([a.on].concat(ccw, [b.on])) ? cw : ccw;
  }

  function routeToPill(a, b, bus) {
    return [a.edge, a.entry, a.on].concat(busPath(a, b, bus), [b.on, b.entry, b.edge]);
  }

  function routeToCard(a, card) {
    var inset = 26, p = a.edge;
    if (a.side === 0 || a.side === 2) {
      var x = clamp(p.x, card.l + inset, card.r - inset);
      return [p, a.entry, { x: x, y: a.entry.y }, { x: x, y: a.side === 0 ? card.t : card.b }];
    }
    var y = clamp(p.y, card.t + inset, card.b - inset);
    return [p, a.entry, { x: a.entry.x, y: y }, { x: a.side === 3 ? card.l : card.r, y: y }];
  }

  function closedBus(bus) {
    var midX = (bus.l + bus.r) / 2;
    return [{ x: midX, y: bus.t }, { x: bus.r, y: bus.t }, { x: bus.r, y: bus.b }, { x: bus.l, y: bus.b }, { x: bus.l, y: bus.t }, { x: midX, y: bus.t }];
  }

  function ping(el) {
    if (!el) return;
    el.classList.remove("is-ping");
    void el.offsetWidth;                 // restart the CSS animation
    el.classList.add("is-ping");
  }

  /* =====================================================
     ONE WIDGET INSTANCE
  ===================================================== */
  function createNetwork(wrap) {
    if (wrap.getAttribute("data-mn-ready")) return;
    wrap.setAttribute("data-mn-ready", "1");

    var stage = wrap.querySelector(".mantra-network");
    var busEl = stage.querySelector(".mn-bus");
    var lineLayer = stage.querySelector(".mn-lines");
    var dotLayer = stage.querySelector(".mn-dots");
    var card = stage.querySelector(".mn-card");
    var body = card.querySelector(".mn-card-body");
    var titleEl = card.querySelector(".mn-card-title");
    var eyebrowEl = card.querySelector(".mn-eyebrow");
    var orbEl = card.querySelector(".mn-card-orb");
    var featuresEl = card.querySelector(".mn-features");
    var collabEl = card.querySelector(".mn-collaborators");
    var exploreEl = card.querySelector(".mn-explore");
    var exploreText = card.querySelector(".mn-explore-text");
    var progressEl = card.querySelector(".mn-progress span");

    var pills = Array.prototype.slice.call(stage.querySelectorAll(".mn-pill"));
    var pillFor = {};
    pills.forEach(function (p) { pillFor[p.getAttribute("data-agent")] = p; });

    var focusKey = wrap.getAttribute("data-focus");
    var DEF = DEFAULT_AGENT;
    if (focusKey && AGENTS[focusKey]) {
      DEF = focusKey;
      try { var ov = JSON.parse(wrap.getAttribute("data-agent") || "{}"); for (var ok in ov) AGENTS[focusKey][ok] = ov[ok]; } catch (e) {}
    }
    var order = ORDER.filter(function (k) { return pillFor[k] && AGENTS[k]; });

    var active = null;
    var flows = [];
    var rafId = 0;
    var inView = false;
    var entered = false;
    var swapTimer = 0;

    // autoplay state
    var autoplayOn = AUTOPLAY && !focusKey && !reduceMotion && order.length > 1;
    var hovering = false, focused = false, idleUntil = 0;
    var apElapsed = 0, lastFrame = 0;

    /* ---------- scale stage to the available width ---------- */
    // stage size comes from the CSS (--stage-w / --stage-h)
    var stageW = stage.offsetWidth || 760, stageH = stage.offsetHeight || 740;
    stage.querySelector(".mn-connections").setAttribute("viewBox", "0 0 " + stageW + " " + stageH);

    function fit() {
      var w = wrap.clientWidth || stageW;
      var s = Math.min(1, w / stageW);
      stage.style.transform = "translateX(-50%) scale(" + s + ")";
      wrap.style.height = Math.ceil(stageH * s) + "px";
    }

    /* ---------- card ---------- */
    function renderCard(agent) {
      var data = AGENTS[agent];
      if (!data) return;

      titleEl.textContent = data.title;
      eyebrowEl.textContent = data.label;
      orbEl.className = "mn-card-orb " + data.orb;

      featuresEl.innerHTML = data.features.map(function (f) {
        return '<li class="mn-feature"><span class="mn-feature-icon" aria-hidden="true">' + FEATURE_ICON + "</span><span>" + escapeHtml(f) + "</span></li>";
      }).join("");

      var peers = (CONNECTIONS[agent] || []).filter(function (d) { return d !== "center" && AGENTS[d]; });

      // show as many chips as fit on one row, the rest collapse into "+N"
      for (var n = Math.min(peers.length, MAX_CHIPS); n >= 1; n--) {
        collabEl.innerHTML = chipsHtml(peers, n);
        if (collabEl.offsetHeight <= 30) break;
      }

      exploreText.textContent = "Explore " + data.title;
      exploreEl.setAttribute("href", data.url || "#");
    }

    function chipsHtml(peers, n) {
      var shown = peers.slice(0, n), hidden = peers.slice(n);
      var html = shown.map(function (key) {
        var a = AGENTS[key];
        return '<button type="button" class="mn-chip" data-goto="' + key + '" aria-label="Show ' + escapeHtml(a.title) + '">' +
               '<span class="mn-chip-dot ' + a.orb + '"></span>' + escapeHtml(a.title.replace(/^AI /, "")) + "</button>";
      }).join("");
      if (hidden.length) {
        var names = hidden.map(function (k) { return AGENTS[k].title; }).join(", ");
        html += '<span class="mn-chip is-more" data-more="' + hidden.join(",") + '" title="' + escapeHtml(names) + '">+' + hidden.length + "</span>";
      }
      return html;
    }

    function updateCard(agent, animate) {
      clearTimeout(swapTimer);
      if (!animate || reduceMotion) { renderCard(agent); body.classList.remove("is-out"); return; }
      body.classList.add("is-out");
      swapTimer = setTimeout(function () {
        renderCard(agent);
        body.classList.remove("is-out");
      }, 170);
    }

    /* ---------- lines ---------- */
    function svg(tag, attrs) {
      var el = document.createElementNS(SVGNS, tag);
      for (var k in attrs) el.setAttribute(k, attrs[k]);
      return el;
    }

    function draw(animate) {
      lineLayer.textContent = "";
      dotLayer.textContent = "";
      flows = [];

      var cardBox = box(card);
      var bus = busRect(cardBox);
      busEl.setAttribute("d", roundedPath(closedBus(bus), CORNER + 2));

      var srcEl = pillFor[active];
      if (!srcEl) return;
      var src = port(box(srcEl), cardBox, bus);
      var now = performance.now();

      (CONNECTIONS[active] || []).forEach(function (dest, i) {
        var pts, targetEl;
        if (dest === "center") {
          pts = routeToCard(src, cardBox);
          targetEl = card;
        } else {
          targetEl = pillFor[dest];
          if (!targetEl) return;
          pts = routeToPill(src, port(box(targetEl), cardBox, bus), bus);
        }

        var path = svg("path", {
          d: roundedPath(simplify(pts), CORNER),
          "class": dest === "center" ? "mn-line is-center" : "mn-line"
        });
        lineLayer.appendChild(path);
        var len = path.getTotalLength();

        if (animate && !reduceMotion) {
          path.style.strokeDasharray = len + " " + len;
          path.style.strokeDashoffset = len;
          path.getBoundingClientRect();
          path.style.transition = "stroke-dashoffset 650ms cubic-bezier(.4,0,.2,1) " + (i * 60) + "ms";
          path.style.strokeDashoffset = "0";
        }

        if (reduceMotion) return;

        var g = svg("g", { opacity: "0" });
        g.appendChild(svg("circle", { r: dest === "center" ? 3.4 : 3, "class": "mn-dot" }));
        g.appendChild(svg("circle", { r: 1.1, "class": "mn-dot-core" }));
        dotLayer.appendChild(g);

        flows.push({
          path: path, dot: g, len: len, target: targetEl, lastPing: -1,
          duration: Math.max(900, len / SPEED),
          rest: 450,
          start: now + (animate ? 550 : 0) + i * 160
        });
      });

      startLoop();
    }

    /* ---------- one rAF loop: particles + autoplay ---------- */
    function autoplayPaused(now) {
      return hovering || focused || now < idleUntil || document.hidden;
    }

    function tick(now) {
      rafId = 0;
      if (!inView) { lastFrame = 0; return; }

      var dt = lastFrame ? Math.min(now - lastFrame, 100) : 0;
      lastFrame = now;

      for (var i = 0; i < flows.length; i++) {
        var f = flows[i], e = now - f.start;
        if (e < 0) { f.dot.setAttribute("opacity", "0"); continue; }
        var cycle = f.duration + f.rest, n = Math.floor(e / cycle), t = e - n * cycle;
        if (t > f.duration) {
          f.dot.setAttribute("opacity", "0");
          if (f.lastPing !== n) { f.lastPing = n; ping(f.target); }
          continue;
        }
        var p = t / f.duration;
        var pt = f.path.getPointAtLength(p * f.len);
        var fade = Math.min(1, p / .08, (1 - p) / .08);
        f.dot.setAttribute("transform", "translate(" + pt.x + " " + pt.y + ")");
        f.dot.setAttribute("opacity", fade.toFixed(3));
      }

      if (autoplayOn) {
        var paused = autoplayPaused(now);
        wrap.classList.toggle("is-autoplay", !paused);
        if (!paused) {
          apElapsed += dt;
          if (apElapsed >= AUTOPLAY_MS) { apElapsed = 0; step(1, false); }
        }
        progressEl.style.transform = "scaleX(" + Math.min(1, apElapsed / AUTOPLAY_MS).toFixed(4) + ")";
      }

      if (flows.length || autoplayOn) rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (!rafId && inView && (flows.length || autoplayOn)) rafId = requestAnimationFrame(tick);
    }

    /* ---------- state ---------- */
    function setActive(agent, animate, keepCard) {
      if (!AGENTS[agent] || agent === active) return;
      active = agent;
      apElapsed = 0;
      var linked = CONNECTIONS[agent] || [];

      pills.forEach(function (p) {
        var key = p.getAttribute("data-agent");
        var isActive = key === agent;
        var isLinked = linked.indexOf(key) !== -1;
        p.classList.toggle("is-active", isActive);
        p.classList.toggle("is-linked", isLinked);
        p.classList.toggle("is-muted", !isActive && !isLinked);
        p.classList.remove("is-hint");
        p.setAttribute("aria-pressed", isActive ? "true" : "false");
      });

      if (!keepCard) updateCard(agent, animate);
      draw(animate);
    }

    function step(dir, moveFocus) {
      var i = order.indexOf(active);
      var next = order[(i + dir + order.length) % order.length];
      setActive(next, true);
      if (moveFocus && pillFor[next]) pillFor[next].focus({ preventScroll: true });
    }

    // a person interacted: hold the tour for a while (or for good)
    function userAction() {
      if (!autoplayOn) return;
      if (AUTOPLAY_RESUME_MS > 0) idleUntil = performance.now() + AUTOPLAY_RESUME_MS;
      else autoplayOn = false, wrap.classList.remove("is-autoplay");
    }

    /* ---------- events ---------- */
    pills.forEach(function (p) {
      p.addEventListener("click", function () { userAction(); setActive(p.getAttribute("data-agent"), true); });
    });

    // arrow keys move round the ring
    stage.addEventListener("keydown", function (e) {
      if (!e.target.classList || !e.target.classList.contains("mn-pill")) return;
      var k = e.key;
      if (k === "ArrowRight" || k === "ArrowDown") { e.preventDefault(); userAction(); step(1, true); }
      else if (k === "ArrowLeft" || k === "ArrowUp") { e.preventDefault(); userAction(); step(-1, true); }
      else if (k === "Home") { e.preventDefault(); userAction(); setActive(order[0], true); pillFor[order[0]].focus(); }
      else if (k === "End") { e.preventDefault(); userAction(); var last = order[order.length - 1]; setActive(last, true); pillFor[last].focus(); }
    });

    // collaborator chips: click to switch, hover to hint the pill(s)
    collabEl.addEventListener("click", function (e) {
      var chip = e.target.closest ? e.target.closest("[data-goto]") : null;
      if (!chip) return;
      userAction();
      var key = chip.getAttribute("data-goto");
      setActive(key, true);
      if (pillFor[key]) pillFor[key].focus({ preventScroll: true });
    });

    function hint(keys, on) {
      keys.forEach(function (k) { if (pillFor[k] && k !== active) pillFor[k].classList.toggle("is-hint", on); });
    }
    collabEl.addEventListener("mouseover", function (e) {
      var chip = e.target.closest ? e.target.closest("[data-goto],[data-more]") : null;
      if (!chip) return;
      hint((chip.getAttribute("data-goto") || chip.getAttribute("data-more")).split(","), true);
    });
    collabEl.addEventListener("mouseout", function (e) {
      var chip = e.target.closest ? e.target.closest("[data-goto],[data-more]") : null;
      if (!chip || chip.contains(e.relatedTarget)) return;
      hint((chip.getAttribute("data-goto") || chip.getAttribute("data-more")).split(","), false);
    });

    // swipe the card left / right on touch screens
    var sx = 0, sy = 0, tracking = false;
    card.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      tracking = true; sx = e.clientX; sy = e.clientY;
    });
    card.addEventListener("pointerup", function (e) {
      if (!tracking) return;
      tracking = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { userAction(); step(dx < 0 ? 1 : -1, false); }
    });
    card.addEventListener("pointercancel", function () { tracking = false; });

    // pause the tour while someone is looking closely
    wrap.addEventListener("mouseenter", function () { hovering = true; });
    wrap.addEventListener("mouseleave", function () { hovering = false; });
    wrap.addEventListener("focusin", function () { focused = true; });
    wrap.addEventListener("focusout", function (e) { if (!wrap.contains(e.relatedTarget)) focused = false; });

    if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
    else window.addEventListener("resize", fit);

    /* ---------- entrance + visibility ---------- */
    function enter() {
      if (entered) return;
      entered = true;
      if (reduceMotion) { setActive(DEF, false); return; }
      wrap.classList.add("is-entering");
      requestAnimationFrame(function () {
        wrap.classList.remove("is-pre");
        setTimeout(function () { setActive(DEF, true, true); }, 450);
        setTimeout(function () { wrap.classList.remove("is-entering"); }, 1200);
      });
    }

    pills.forEach(function (p, i) { p.style.setProperty("--i", i); });
    renderCard(DEF);
    fit();

    if (window.IntersectionObserver && !reduceMotion) {
      wrap.classList.add("is-pre");
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView) { enter(); startLoop(); }
      }, { threshold: 0.2 }).observe(wrap);
    } else {
      inView = true;
      enter();
    }
  }

  /* =====================================================
     INIT (normal pages + Elementor editor/preview)
  ===================================================== */
  function initAll(root) {
    var scope = root && root.querySelectorAll ? root : document;
    Array.prototype.forEach.call(scope.querySelectorAll(".mn-wrap"), createNetwork);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { initAll(); });
  else initAll();

  if (window.jQuery) {
    window.jQuery(window).on("elementor/frontend/init", function () {
      if (window.elementorFrontend && window.elementorFrontend.hooks) {
        window.elementorFrontend.hooks.addAction("frontend/element_ready/global", function ($scope) {
          initAll($scope && $scope[0]);
        });
      }
    });
  }
})();
`;

export const COUNTRY_SCRIPT = String.raw`(()=>{const w=document.querySelector(".cf-cc");if(!w||w.dataset.bound)return;w.dataset.bound="1";const D="AF|Afghanistan|93;AX|Ã…land Islands|358;AL|Albania|355;DZ|Algeria|213;AS|American Samoa|1;AD|Andorra|376;AO|Angola|244;AI|Anguilla|1;AG|Antigua & Barbuda|1;AR|Argentina|54;AM|Armenia|374;AW|Aruba|297;AC|Ascension Island|247;AU|Australia|61;AT|Austria|43;AZ|Azerbaijan|994;BS|Bahamas|1;BH|Bahrain|973;BD|Bangladesh|880;BB|Barbados|1;BY|Belarus|375;BE|Belgium|32;BZ|Belize|501;BJ|Benin|229;BM|Bermuda|1;BT|Bhutan|975;BO|Bolivia|591;BA|Bosnia & Herzegovina|387;BW|Botswana|267;BR|Brazil|55;IO|British Indian Ocean Territory|246;VG|British Virgin Islands|1;BN|Brunei|673;BG|Bulgaria|359;BF|Burkina Faso|226;BI|Burundi|257;KH|Cambodia|855;CM|Cameroon|237;CA|Canada|1;CV|Cape Verde|238;BQ|Caribbean Netherlands|599;KY|Cayman Islands|1;CF|Central African Republic|236;TD|Chad|235;CL|Chile|56;CN|China|86;CX|Christmas Island|61;CC|Cocos (Keeling) Islands|61;CO|Colombia|57;KM|Comoros|269;CG|Congo - Brazzaville|242;CD|Congo - Kinshasa|243;CK|Cook Islands|682;CR|Costa Rica|506;CI|CÃ´te dâ€™Ivoire|225;HR|Croatia|385;CU|Cuba|53;CW|CuraÃ§ao|599;CY|Cyprus|357;CZ|Czechia|420;DK|Denmark|45;DJ|Djibouti|253;DM|Dominica|1;DO|Dominican Republic|1;EC|Ecuador|593;EG|Egypt|20;SV|El Salvador|503;GQ|Equatorial Guinea|240;ER|Eritrea|291;EE|Estonia|372;SZ|Eswatini|268;ET|Ethiopia|251;FK|Falkland Islands|500;FO|Faroe Islands|298;FJ|Fiji|679;FI|Finland|358;FR|France|33;GF|French Guiana|594;PF|French Polynesia|689;GA|Gabon|241;GM|Gambia|220;GE|Georgia|995;DE|Germany|49;GH|Ghana|233;GI|Gibraltar|350;GR|Greece|30;GL|Greenland|299;GD|Grenada|1;GP|Guadeloupe|590;GU|Guam|1;GT|Guatemala|502;GG|Guernsey|44;GN|Guinea|224;GW|Guinea-Bissau|245;GY|Guyana|592;HT|Haiti|509;HN|Honduras|504;HK|Hong Kong SAR China|852;HU|Hungary|36;IS|Iceland|354;IN|India|91;ID|Indonesia|62;IR|Iran|98;IQ|Iraq|964;IE|Ireland|353;IM|Isle of Man|44;IL|Israel|972;IT|Italy|39;JM|Jamaica|1;JP|Japan|81;JE|Jersey|44;JO|Jordan|962;KZ|Kazakhstan|7;KE|Kenya|254;KI|Kiribati|686;XK|Kosovo|383;KW|Kuwait|965;KG|Kyrgyzstan|996;LA|Laos|856;LV|Latvia|371;LB|Lebanon|961;LS|Lesotho|266;LR|Liberia|231;LY|Libya|218;LI|Liechtenstein|423;LT|Lithuania|370;LU|Luxembourg|352;MO|Macao SAR China|853;MG|Madagascar|261;MW|Malawi|265;MY|Malaysia|60;MV|Maldives|960;ML|Mali|223;MT|Malta|356;MH|Marshall Islands|692;MQ|Martinique|596;MR|Mauritania|222;MU|Mauritius|230;YT|Mayotte|262;MX|Mexico|52;FM|Micronesia|691;MD|Moldova|373;MC|Monaco|377;MN|Mongolia|976;ME|Montenegro|382;MS|Montserrat|1;MA|Morocco|212;MZ|Mozambique|258;MM|Myanmar (Burma)|95;NA|Namibia|264;NR|Nauru|674;NP|Nepal|977;NL|Netherlands|31;NC|New Caledonia|687;NZ|New Zealand|64;NI|Nicaragua|505;NE|Niger|227;NG|Nigeria|234;NU|Niue|683;NF|Norfolk Island|672;KP|North Korea|850;MK|North Macedonia|389;MP|Northern Mariana Islands|1;NO|Norway|47;OM|Oman|968;PK|Pakistan|92;PW|Palau|680;PS|Palestinian Territories|970;PA|Panama|507;PG|Papua New Guinea|675;PY|Paraguay|595;PE|Peru|51;PH|Philippines|63;PL|Poland|48;PT|Portugal|351;PR|Puerto Rico|1;QA|Qatar|974;RE|RÃ©union|262;RO|Romania|40;RU|Russia|7;RW|Rwanda|250;WS|Samoa|685;SM|San Marino|378;ST|SÃ£o TomÃ© & PrÃ­ncipe|239;SA|Saudi Arabia|966;SN|Senegal|221;RS|Serbia|381;SC|Seychelles|248;SL|Sierra Leone|232;SG|Singapore|65;SX|Sint Maarten|1;SK|Slovakia|421;SI|Slovenia|386;SB|Solomon Islands|677;SO|Somalia|252;ZA|South Africa|27;KR|South Korea|82;SS|South Sudan|211;ES|Spain|34;LK|Sri Lanka|94;BL|St. BarthÃ©lemy|590;SH|St. Helena|290;KN|St. Kitts & Nevis|1;LC|St. Lucia|1;MF|St. Martin|590;PM|St. Pierre & Miquelon|508;VC|St. Vincent & Grenadines|1;SD|Sudan|249;SR|Suriname|597;SJ|Svalbard & Jan Mayen|47;SE|Sweden|46;CH|Switzerland|41;SY|Syria|963;TW|Taiwan|886;TJ|Tajikistan|992;TZ|Tanzania|255;TH|Thailand|66;TL|Timor-Leste|670;TG|Togo|228;TK|Tokelau|690;TO|Tonga|676;TT|Trinidad & Tobago|1;TA|Tristan da Cunha|290;TN|Tunisia|216;TR|TÃ¼rkiye|90;TM|Turkmenistan|993;TC|Turks & Caicos Islands|1;TV|Tuvalu|688;VI|U.S. Virgin Islands|1;UG|Uganda|256;UA|Ukraine|380;AE|United Arab Emirates|971;GB|United Kingdom|44;US|United States|1;UY|Uruguay|598;UZ|Uzbekistan|998;VU|Vanuatu|678;VA|Vatican City|39;VE|Venezuela|58;VN|Vietnam|84;WF|Wallis & Futuna|681;EH|Western Sahara|212;YE|Yemen|967;ZM|Zambia|260;ZW|Zimbabwe|263".split(";").map(s=>s.split("|"));const btn=w.querySelector(".cf-cc-btn"),list=w.querySelector(".cf-cc-list"),inp=w.querySelector("input[name=code]"),fl=btn.querySelector("img"),ph=document.getElementById("cfPhone");const F=c=>"https://flagcdn.com/w40/"+c.toLowerCase()+".png";list.innerHTML=D.map(r=>'<li role="option" data-c="'+r[0]+'"><img src="'+F(r[0])+'" alt="" width="20" height="14" loading="lazy"><span class="n">'+r[1]+'</span><span class="d">+'+r[2]+'</span></li>').join("");const set=(c,user)=>{const r=D.find(x=>x[0]===c);if(!r)return false;if(user)w.dataset.user="1";w.dataset.cc=c;inp.value="+"+r[2];fl.src=F(c);fl.alt=r[1];btn.title=r[1]+" +"+r[2];list.querySelectorAll(".is-sel").forEach(e=>e.classList.remove("is-sel"));const li=list.querySelector('[data-c="'+c+'"]');if(li)li.classList.add("is-sel");w.dispatchEvent(new CustomEvent("cf-cc"));return true};w.cfSet=set;const open=o=>{w.classList.toggle("is-open",o);btn.setAttribute("aria-expanded",o?"true":"false");if(o){const s=list.querySelector(".is-sel");if(s)list.scrollTop=s.offsetTop-list.offsetTop-40}};btn.addEventListener("click",()=>open(!w.classList.contains("is-open")));list.addEventListener("click",e=>{const li=e.target.closest("li");if(!li)return;set(li.dataset.c,true);open(false);ph.focus()});document.addEventListener("click",e=>{if(!w.parentNode.contains(e.target))open(false)});let buf="",t;w.addEventListener("keydown",e=>{if(e.key==="Escape"){open(false);btn.focus();return}if(e.key.length===1&&/\S/.test(e.key)){clearTimeout(t);buf+=e.key.toLowerCase();t=setTimeout(()=>buf="",700);const r=D.find(x=>x[1].toLowerCase().startsWith(buf));if(r){open(true);const li=list.querySelector('[data-c="'+r[0]+'"]');list.scrollTop=li.offsetTop-list.offsetTop;list.querySelectorAll(".is-hi").forEach(x=>x.classList.remove("is-hi"));li.classList.add("is-hi")}}if(e.key==="Enter"&&w.classList.contains("is-open")){const h=list.querySelector(".is-hi");if(h){e.preventDefault();set(h.dataset.c,true);open(false);ph.focus()}}});const apply=c=>{if(c&&!w.dataset.user)set(String(c).trim().toUpperCase())};const ok=r=>r.ok?r:Promise.reject();fetch("/api/geo").then(ok).then(r=>r.json()).then(j=>apply(j.country)).catch(()=>fetch("https://ipapi.co/country/").then(ok).then(r=>r.text()).then(apply).catch(()=>{const m=(navigator.language||"").split("-")[1];apply(m)}));set("IN")})();`;

/** Demo form: live phone check for the selected country. Loads /js/phone-validate.js (libphonenumber rules)
 * when the form comes near the screen; until then, or if it can't load, it checks for 4â€“14 digits.
 * A message that appears on blur waits for the pointer to lift, so it can't push the button away mid-click. */
export const PHONE_SCRIPT = String.raw`(()=>{const f=document.querySelector(".cf-form"),ph=document.getElementById("cfPhone"),w=document.querySelector(".cf-cc"),hint=document.getElementById("cfPhoneHint");if(!f||!ph||!w||!hint||ph.dataset.bound)return;ph.dataset.bound="1";const box=ph.closest(".cf-phone"),code=w.querySelector("input[name=code]"),img=w.querySelector(".cf-cc-btn img");let touched=false;const P=()=>window.MAPhone;const name=()=>(img&&img.alt)||"this country";const load=()=>{if(P()||document.getElementById("cfPhoneLib"))return;const sc=document.createElement("script");sc.id="cfPhoneLib";sc.src="/js/phone-validate.js";sc.async=true;sc.onload=()=>{placeholder();run(false)};document.head.appendChild(sc)};const placeholder=()=>{const ex=P()&&P().example(w.dataset.cc||"");ph.placeholder=ex?"Phone, e.g. "+ex:"Phone"};const basic=v=>{const d=v.replace(/\D/g,"");return !d?{ok:false,reason:"EMPTY"}:d.length<4?{ok:false,reason:"TOO_SHORT"}:d.length>14?{ok:false,reason:"TOO_LONG"}:{ok:true,national:d}};const run=(submitting,intl)=>{const v=ph.value;if(intl&&/^\s*(\+|00)/.test(v)&&P()){const p=P().parseIntl(v.replace(/^\s*00/,"+"));if(p&&w.cfSet&&w.cfSet(p.country,true)){ph.value=p.national;return run(submitting,false)}}let msg="",res;if(/[^\d\s().\-+]/.test(v))res={ok:false,reason:"CHARS"};else res=P()?P().check(w.dataset.cc||"",v):basic(v);if(!res.ok){const c=name()+" ("+code.value+")";msg=res.reason==="CHARS"?"Use digits only.":res.reason==="TOO_LONG"?"Too many digits for "+c+".":res.reason==="TOO_SHORT"?"Too short for "+c+".":res.reason==="INVALID"?"Enter a valid "+c+" number.":""}const live=touched||submitting||res.reason==="CHARS"||res.reason==="TOO_LONG";if(res.ok)ph.dataset.national=res.national;else delete ph.dataset.national;ph.setCustomValidity(res.ok||res.reason==="EMPTY"?"":msg||"Enter a valid phone number.");hint.textContent=live?msg:"";ph.setAttribute("aria-invalid",live&&msg?"true":"false");box.classList.toggle("is-valid",!!res.ok);box.classList.toggle("is-bad",!!(live&&msg))};ph.addEventListener("input",e=>run(false,e.inputType==="insertFromPaste"));let down=false,pend=false;f.addEventListener("pointerdown",()=>{down=true},true);const up=()=>{down=false;if(pend){pend=false;setTimeout(()=>run(false,true),0)}};addEventListener("pointerup",up,true);addEventListener("pointercancel",up,true);ph.addEventListener("blur",()=>{if(ph.value.trim())touched=true;if(down)pend=true;else run(false,true)});ph.addEventListener("focus",load);w.addEventListener("cf-cc",()=>{placeholder();if(ph.value.trim())run(false)});f.addEventListener("submit",()=>{touched=true;run(true,true)},true);if(P())placeholder();else if("IntersectionObserver" in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();load()}},{rootMargin:"400px"});io.observe(f)}else load()})();`;

export const PROOF_SCRIPT = String.raw`(()=>{const els=document.querySelectorAll(".prf-n[data-count]");if(!els.length)return;const rm=matchMedia("(prefers-reduced-motion: reduce)").matches;const fmt=(n,s)=>Math.round(n).toLocaleString("en-US")+s;const run=el=>{const to=+el.dataset.count,s=el.dataset.suffix||"",d=1800,t0=performance.now();const tick=t=>{const p=Math.min(1,(t-t0)/d),e=1-Math.pow(1-p,3);el.textContent=fmt(to*e,s);if(p<1)requestAnimationFrame(tick);else el.textContent=fmt(to,s)};requestAnimationFrame(tick)};if(rm||!("IntersectionObserver" in window))return;const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){io.unobserve(x.target);run(x.target)}}),{threshold:.4});els.forEach(el=>{if(el.dataset.bound)return;el.dataset.bound="1";el.textContent=fmt(0,el.dataset.suffix||"");io.observe(el)})})();`;

const PM_AGENTS = `var AGENTS = {
    triage: { title: "AI Leasing Agent", label: "Prospect response", orb: "orb-green", url: "/property-management/ai-leasing-agent/", features: ["Instant replies to every enquiry", "Prospect qualification", "Tour booking and follow-up"] },
    coder: { title: "AI Rent Collections", label: "Rent and arrears", orb: "orb-purple", url: "/property-management/ai-rent-collections/", features: ["Friendly rent reminders", "Payment plans", "Arrears follow-up"] },
    pharmacist: { title: "AI Vendor Dispatch", label: "Work order routing", orb: "orb-pharma", url: "/property-management/ai-vendor-dispatch/", features: ["Right vendor, first time", "Quotes and scheduling", "Status updates to residents"] },
    receptionist: { title: "AI Leasing Voice", label: "Phone leasing", orb: "orb-reception", url: "/property-management/ai-leasing-voice/", features: ["Every call answered", "Pricing and availability", "Warm transfer to your team"] },
    researcher: { title: "AI Lead Nurturing", label: "Follow-up until they apply", orb: "orb-pink", url: "/property-management/ai-lead-nurturing/", features: ["Automatic follow-up", "Text, email and voice", "Re-engages cold leads"] },
    scribe: { title: "AI Maintenance Intake", label: "Complete work orders", orb: "orb-red", url: "/property-management/ai-maintenance-intake/", features: ["Captures every detail", "Photos and access notes", "Straight into your PMS"] },
    nurse: { title: "AI Resident Support", label: "Answers 24/7", orb: "orb-gold", url: "/property-management/ai-resident-support/", features: ["Policies, fees and hours", "Package and parking questions", "Escalates what matters"] },
    consultant: { title: "AI Tour Scheduling", label: "Guided and self-guided", orb: "orb-blue", url: "/property-management/ai-tour-scheduling/", features: ["Books into your calendar", "Reminders and reschedules", "Self-guided tour access"] },
    interpreter: { title: "AI Lease Renewals", label: "Retention", orb: "orb-orange", url: "/property-management/ai-lease-renewals/", features: ["Starts renewals early", "Offers and notices", "Flags residents at risk"] }
  };`;
const PM_CONNECTIONS = `var CONNECTIONS = {
    triage:       ["center", "consultant", "researcher", "receptionist"],
    consultant:   ["center", "triage", "researcher", "receptionist"],
    researcher:   ["center", "triage", "consultant", "interpreter"],
    receptionist: ["center", "triage", "consultant", "scribe"],
    scribe:       ["center", "pharmacist", "nurse", "receptionist"],
    pharmacist:   ["center", "scribe", "nurse"],
    nurse:        ["center", "scribe", "interpreter", "pharmacist"],
    interpreter:  ["center", "nurse", "coder", "researcher"],
    coder:        ["center", "interpreter", "nurse"]
  };`;

/** The same agent-network widget with the property-management agents. */
export const NETWORK_SCRIPT_PM = NETWORK_SCRIPT
  .replace(/var AGENTS = \{[\s\S]*?\n  \};/, () => PM_AGENTS)
  .replace(/var CONNECTIONS = \{[\s\S]*?\n  \};/, () => PM_CONNECTIONS);

const HS_AGENTS = `var AGENTS = {
    triage: { title: "AI Receptionist", label: "Every call answered", orb: "orb-green", url: "/home-services/ai-receptionist/", features: ["Answers in seconds, 24/7", "Books jobs into your software", "Escalates real emergencies"] },
    coder: { title: "AI Missed-Call Text Back", label: "Win back hang-ups", orb: "orb-purple", url: "/home-services/ai-missed-call-text-back/", features: ["Texts every missed caller", "Turns hang-ups into jobs", "Hands off to your team"] },
    pharmacist: { title: "AI Estimate Follow-up", label: "Close open quotes", orb: "orb-pharma", url: "/home-services/ai-estimate-follow-up/", features: ["Chases quiet estimates", "Answers price questions", "Books the second visit"] },
    receptionist: { title: "AI Answering Service", label: "Nights and overflow", orb: "orb-reception", url: "/home-services/ai-answering-service/", features: ["Nights and weekends", "Overflow when lines are busy", "Messages sent to the right tech"] },
    researcher: { title: "AI Speed-to-Lead", label: "Web and ad leads", orb: "orb-pink", url: "/home-services/ai-speed-to-lead/", features: ["Leads answered in seconds", "Google LSA and web forms", "Qualifies and books"] },
    scribe: { title: "AI Online Booking", label: "Web chat that books", orb: "orb-red", url: "/home-services/ai-online-booking/", features: ["Chat on your website", "Real availability", "Jobs land on the board"] },
    nurse: { title: "AI Review Requests", label: "Reputation", orb: "orb-gold", url: "/home-services/ai-review-requests/", features: ["Happy-customer check-in", "Review links at the right time", "Flags unhappy customers"] },
    consultant: { title: "AI Dispatch", label: "Route by skill and area", orb: "orb-blue", url: "/home-services/ai-dispatch/", features: ["Matches job to technician", "Respects service areas", "Fills the board"] },
    interpreter: { title: "AI Membership Sales", label: "Recurring revenue", orb: "orb-orange", url: "/home-services/ai-membership-sales/", features: ["Offers maintenance plans", "Renewal reminders", "Tune-up campaigns"] }
  };`;
const HS_CONNECTIONS = `var CONNECTIONS = {
    triage:       ["center", "consultant", "scribe", "receptionist"],
    consultant:   ["center", "triage", "scribe", "researcher"],
    researcher:   ["center", "triage", "consultant", "pharmacist"],
    receptionist: ["center", "triage", "coder", "scribe"],
    scribe:       ["center", "triage", "consultant", "receptionist"],
    pharmacist:   ["center", "researcher", "nurse", "interpreter"],
    nurse:        ["center", "pharmacist", "interpreter"],
    interpreter:  ["center", "nurse", "pharmacist"],
    coder:        ["center", "receptionist", "researcher", "triage"]
  };`;

/** The same agent-network widget with the home-services agents. */
export const NETWORK_SCRIPT_HS = NETWORK_SCRIPT
  .replace(/var AGENTS = \{[\s\S]*?\n  \};/, () => HS_AGENTS)
  .replace(/var CONNECTIONS = \{[\s\S]*?\n  \};/, () => HS_CONNECTIONS);

const RT_AGENTS = `var AGENTS = {
    triage: { title: "AI Customer Support", label: "Resolves tickets", orb: "orb-green", url: "/retail-ecommerce/ai-customer-support/", features: ["Order, delivery and return questions", "Live data from your store", "Hands over with full history"] },
    coder: { title: "AI COD Confirmation", label: "Confirm before you ship", orb: "orb-purple", url: "/retail-ecommerce/ai-cod-confirmation/", features: ["Calls and WhatsApp to confirm", "Fewer returns to origin", "Address checks"] },
    pharmacist: { title: "AI Returns & Exchanges", label: "Policy-checked returns", orb: "orb-pharma", url: "/retail-ecommerce/ai-returns-management/", features: ["Applies your return policy", "Creates the exchange", "Offers store credit first"] },
    receptionist: { title: "AI WhatsApp Commerce", label: "Browse and buy in chat", orb: "orb-reception", url: "/retail-ecommerce/ai-whatsapp-commerce/", features: ["Catalogue in the chat", "Payment links", "Order updates"] },
    researcher: { title: "AI Cart Recovery", label: "Win back abandoned carts", orb: "orb-pink", url: "/retail-ecommerce/ai-abandoned-cart-recovery/", features: ["Calls, SMS and WhatsApp", "Answers the blocking question", "Checkout links"] },
    scribe: { title: "AI Order Status", label: "Where is my order?", orb: "orb-red", url: "/retail-ecommerce/ai-order-status/", features: ["Tracking answered in seconds", "Proactive delay updates", "Carrier and store data"] },
    nurse: { title: "AI Post-Purchase", label: "After the sale", orb: "orb-gold", url: "/retail-ecommerce/ai-post-purchase/", features: ["Delivery and usage updates", "Review requests", "Cross-sell at the right time"] },
    consultant: { title: "AI Shopping Assistant", label: "Recommendations", orb: "orb-blue", url: "/retail-ecommerce/ai-shopping-assistant/", features: ["Sizing and stock answers", "Product recommendations", "Pre-sale questions answered"] },
    interpreter: { title: "AI Win-Back Campaigns", label: "Repeat purchases", orb: "orb-orange", url: "/retail-ecommerce/ai-win-back-campaigns/", features: ["Lapsed customer outreach", "Replenishment reminders", "Consent-checked messages"] }
  };`;
const RT_CONNECTIONS = `var CONNECTIONS = {
    triage:       ["center", "scribe", "pharmacist", "consultant"],
    consultant:   ["center", "triage", "receptionist", "researcher"],
    researcher:   ["center", "consultant", "receptionist", "interpreter"],
    receptionist: ["center", "consultant", "researcher", "coder"],
    scribe:       ["center", "triage", "nurse", "pharmacist"],
    pharmacist:   ["center", "triage", "scribe", "nurse"],
    nurse:        ["center", "scribe", "pharmacist", "interpreter"],
    interpreter:  ["center", "nurse", "researcher", "coder"],
    coder:        ["center", "receptionist", "interpreter"]
  };`;

/** The same agent-network widget with the retail and ecommerce agents. */
export const NETWORK_SCRIPT_RT = NETWORK_SCRIPT
  .replace(/var AGENTS = \{[\s\S]*?\n  \};/, () => RT_AGENTS)
  .replace(/var CONNECTIONS = \{[\s\S]*?\n  \};/, () => RT_CONNECTIONS);

const TH_AGENTS = `var AGENTS = {
    triage: { title: "AI Receptionist", label: "Warm first contact", orb: "orb-green", url: "/healthcare/ai-medical-receptionist/", features: ["Answers new-client calls warmly", "Checks insurance, offers intake times", "Never discusses clinical matters"] },
    coder: { title: "AI Billing & Claims", label: "Claims without chasing", orb: "orb-purple", url: "/healthcare/ai-medical-billing/", features: ["Real-time eligibility checks", "Claims through a clearinghouse", "Superbills and client autopay"] },
    pharmacist: { title: "AI Measures", label: "Measurement-based care", orb: "orb-pharma", url: "/healthcare/ai-ehr/", features: ["PHQ-9 and GAD-7 before sessions", "Scores trended in the chart", "Your own measures too"] },
    receptionist: { title: "AI Scheduling", label: "Booking and reminders", orb: "orb-reception", url: "/platform/ai-scheduling/", features: ["Clients book online", "SMS and email reminders", "Fewer no-shows"] },
    researcher: { title: "AI Intake", label: "Intake and consent", orb: "orb-pink", url: "/healthcare/ai-ehr/", features: ["Online intake forms", "Consent and policies", "Ready before session one"] },
    scribe: { title: "AI Scribe", label: "Progress notes", orb: "orb-red", url: "/healthcare/ai-medical-scribe/", features: ["DAP, SOAP and BIRP drafts", "From your summary or consented session", "Edit, sign and filed"] },
    nurse: { title: "AI Follow-up", label: "Between sessions", orb: "orb-gold", url: "/platform/ai-workflow-automation/", features: ["Reminders and check-ins", "No-show recovery", "Re-engages lapsed clients"] },
    consultant: { title: "AI Telehealth", label: "Video sessions", orb: "orb-blue", url: "/healthcare/ai-ehr/", features: ["Browser video, no download", "Waiting room", "Group sessions"] },
    interpreter: { title: "AI Safety Net", label: "Crisis response", orb: "orb-orange", url: "/healthcare/ai-medical-receptionist/", features: ["Crisis-line info shared at once", "Your nominated contact alerted", "Never assesses risk"] }
  };`;

/** The same agent-network widget with the therapy practice agents. */
export const NETWORK_SCRIPT_TH = NETWORK_SCRIPT
  .replace(/var AGENTS = \{[\s\S]*?\n  \};/, () => TH_AGENTS)
  .replace(/var CONNECTIONS = \{[\s\S]*?\n  \};/, () => HS_CONNECTIONS);

