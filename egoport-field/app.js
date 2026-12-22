// A single ambient field follows the visitor across the whole page.
(() => {
  const canvas = document.getElementById('ambient-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: -1000, y: -1000, active: false };
  const particles = [];
  let w = 0, h = 0, dpr = 1, frame = 0, visible = true, last = 0;
  const amount = Math.min(76, Math.max(34, Math.floor((window.innerWidth || 1200) / 19)));
  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!particles.length) for (let i = 0; i < amount; i++) particles.push({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .18,
      phase: Math.random() * Math.PI * 2, radius: .7 + Math.random() * 1.1
    });
  }
  function draw(time) {
    frame = 0;
    if (!visible || document.hidden || reduced) return;
    const dt = Math.min(32, time - (last || time)); last = time;
    ctx.clearRect(0, 0, w, h);
    const t = time * .00012;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.phase += dt * .00008;
      p.x += p.vx + Math.cos(t + p.phase) * .12;
      p.y += p.vy + Math.sin(t * .8 + p.phase) * .12;
      if (p.x < -12) p.x = w + 12; if (p.x > w + 12) p.x = -12;
      if (p.y < -12) p.y = h + 12; if (p.y > h + 12) p.y = -12;
      const dx = p.x - pointer.x, dy = p.y - pointer.y, dist = Math.hypot(dx, dy);
      if (pointer.active && dist < 150) { p.x += dx / (dist || 1) * .16; p.y += dy / (dist || 1) * .16; }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(211,243,107,${.15 + .12 * (Math.sin(p.phase) + 1)})`; ctx.fill();
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j], dd = Math.hypot(p.x - q.x, p.y - q.y);
        if (dd < 105) {
          const alpha = (1 - dd / 105) * .095;
          ctx.strokeStyle = `rgba(171,194,151,${alpha})`; ctx.lineWidth = .65;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
    }
    if (pointer.active) {
      const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 125);
      g.addColorStop(0, 'rgba(211,243,107,.055)'); g.addColorStop(1, 'rgba(211,243,107,0)');
      ctx.fillStyle = g; ctx.fillRect(pointer.x - 125, pointer.y - 125, 250, 250);
    }
    frame = requestAnimationFrame(draw);
  }
  function start() { if (!frame && visible && !document.hidden && !reduced) frame = requestAnimationFrame(draw); }
  function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; }
  window.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; }, { passive: true });
  window.addEventListener('pointerleave', () => { pointer.active = false; });
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; visible ? start() : stop(); });
  observer.observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  resize(); start();
})();

'use strict';

// The field is a lightweight, dependency-free canvas study. It pauses when hidden/off-screen.
(() => {
  const canvas = document.getElementById('field-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const points = [];
  const pointer = { x: -1000, y: -1000, active: false };
  let width = 0, height = 0, dpr = 1, raf = 0, visible = true, last = 0;
  const count = Math.min(420, Math.max(180, Math.floor((window.innerWidth || 1200) * .32)));
  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!points.length) for (let i = 0; i < count; i++) points.push({ x: Math.random() * width, y: Math.random() * height, phase: Math.random() * 6.28, depth: .25 + Math.random() * .75, drift: .2 + Math.random() * .6 });
  }
  function draw(time) {
    raf = 0;
    if (!visible || document.hidden || reduced) return;
    const dt = Math.min(34, time - (last || time)); last = time;
    ctx.clearRect(0, 0, width, height);
    const t = time * .00016;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const dx = p.x - pointer.x, dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      const influence = pointer.active ? Math.max(0, 1 - dist / 130) : 0;
      p.phase += dt * .00014 * p.drift;
      const wave = Math.sin(p.x * .018 + t * 4 + p.phase) * 13 + Math.cos(p.y * .02 - t * 3) * 9;
      const px = p.x + Math.cos(p.phase + t) * 4 + (influence ? dx / (dist || 1) * influence * 13 : 0);
      const py = p.y + wave * p.depth + (influence ? dy / (dist || 1) * influence * 13 : 0);
      const len = 5 + p.depth * 12;
      const angle = Math.atan2(Math.cos(p.x * .018 + t * 4) * .22, 1) + Math.sin(p.y * .01 + t) * .18;
      ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
      ctx.strokeStyle = `rgba(${Math.round(177 + 55 * p.depth)},${Math.round(199 + 44 * p.depth)},${Math.round(130 + 30 * p.depth)},${.16 + p.depth * .36 + influence * .28})`;
      ctx.lineWidth = .55 + p.depth * .65; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.restore();
    }
    if (pointer.active) { const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 95); g.addColorStop(0, 'rgba(211,243,107,.10)'); g.addColorStop(1, 'rgba(211,243,107,0)'); ctx.fillStyle = g; ctx.fillRect(pointer.x - 95, pointer.y - 95, 190, 190); }
    raf = requestAnimationFrame(draw);
  }
  function start() { if (!raf && visible && !document.hidden && !reduced) raf = requestAnimationFrame(draw); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; visible ? start() : stop(); });
  observer.observe(canvas);
  canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.active = true; });
  canvas.addEventListener('pointerleave', () => { pointer.active = false; });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  window.addEventListener('resize', resize, { passive: true });
  resize(); start();
})();

const achievements = {
  code: { id:'001', category:'COMPETITIVE PROGRAMMING', title:'Code-O-Bingo', kicker:'01 / FIRST PLACE', date:'14 NOV 2023', recognition:'1ST PLACE', team:'INDIVIDUAL', description:'Secured first place in Code-O-Bingo, organised by the Computer Science and Engineering Association at PSG College of Technology.', className:'artefact-code' },
  quiz: { id:'002', category:'QUIZ COMPETITION', title:'Quiz Quest', kicker:'02 / SECOND PLACE', date:'26 MAR 2024', recognition:'2ND PLACE', team:'INDIVIDUAL', description:'Earned second place in Quiz Quest, a CSE Association event at PSG College of Technology.', className:'artefact-quiz' },
  ideathon: { id:'003', category:'TEAM INNOVATION', title:'Ideathon 2024', kicker:'03 / THIRD PRIZE', date:'14 SEP 2024', recognition:'3RD PRIZE', team:'TEAM OF FIVE', description:'Part of a five-person team recognised with third prize at Ideathon 2024, conducted by the Coding Club of PSG College of Technology.', className:'artefact-ideathon' },
  cipher: { id:'004', category:'TECHNICAL EVENT', title:'OE-Cipher', kicker:'04 / FIRST PLACE', date:'16 OCT 2024', recognition:'1ST PLACE', team:'INDIVIDUAL', description:'Secured first place in OE-Cipher, organised by the Computer Science and Engineering Association at PSG College of Technology.', className:'artefact-cipher' },
  hack: { id:'005', category:'HACKATHON', title:"PSG HackSphere '25", kicker:'05 / THIRD PRIZE', date:'14 FEB 2025', recognition:'3RD PRIZE', team:'TEAM OF THREE', description:'Recognised as second runner-up as part of a three-person team at PSG HackSphere ’25, conducted by the Coding Club during the even semester of 2024–25.', className:'artefact-hack' },
  breach: { id:'006', category:'COMMUNITY & ORGANISING', title:'Breach II: HackTheWorld', kicker:'06 / COMMENDATION', date:'25–27 OCT 2023', recognition:'COMMENDATION', team:'ORGANISING TEAM', description:'Received a certificate of commendation for organisational efforts in coordinating the Breach II: HackTheWorld workshop.', className:'artefact-breach' },
  axios: { id:'007', category:'INTER-COLLEGIATE FEST', title:'AXIOS 2024', kicker:'07 / PARTICIPATION', date:'01–02 OCT 2024', recognition:'PARTICIPATION', team:'PARTICIPANT', description:'Participated in Game Over at AXIOS 2024, the inter-collegiate technical fest conducted at PSG College of Technology.', className:'artefact-axios' }
};

(() => {
  const list = document.getElementById('achievement-list');
  const object = document.getElementById('artefact');
  if (!list || !object) return;
  const buttons = [...list.querySelectorAll('.achievement-choice')];
  const fields = { category:'stage-category', id:'stage-id', kicker:'detail-kicker', title:'detail-title', description:'detail-description', date:'detail-date', recognition:'detail-recognition', team:'detail-team' };
  let active = 'code', rx = -18, ry = -28, zoom = 1, dragging = false, startX = 0, startY = 0, baseX = 0, baseY = 0, auto = !window.matchMedia('(prefers-reduced-motion: reduce)').matches, autoFrame = 0;
  const world = document.getElementById('object-world');
  const toast = document.getElementById('toast');
  function announce(message) { if (!toast) return; toast.textContent = message; toast.classList.add('show'); clearTimeout(announce.timer); announce.timer = setTimeout(() => toast.classList.remove('show'), 1500); }
  function render() { object.style.transform = `scale(${zoom}) rotateX(${rx}deg) rotateY(${ry}deg)`; }
  function select(id) {
    const item = achievements[id]; if (!item) return;
    active = id;
    buttons.forEach(b => { const chosen = b.dataset.id === id; b.classList.toggle('active', chosen); b.setAttribute('aria-selected', String(chosen)); });
    Object.entries(fields).forEach(([key, el]) => { const node = document.getElementById(el); if (node) node.textContent = item[key]; });
    object.className = `artefact ${item.className}`;
    world.setAttribute('aria-label', `Three-dimensional abstract artefact representing ${item.title}. Use the rotate controls to inspect it.`);
    rx = -18; ry = -28; zoom = 1; render();
  }
  buttons.forEach((b, i) => { b.addEventListener('click', () => select(b.dataset.id)); b.addEventListener('keydown', e => { let next = null; if (e.key === 'ArrowDown') next = (i + 1) % buttons.length; if (e.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length; if (next !== null) { e.preventDefault(); buttons[next].focus(); buttons[next].click(); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }); });
  document.getElementById('rotate-left').addEventListener('click', () => { ry -= 24; render(); });
  document.getElementById('rotate-right').addEventListener('click', () => { ry += 24; render(); });
  document.getElementById('reset-object').addEventListener('click', () => { rx = -18; ry = -28; zoom = 1; render(); announce('Object view reset'); });
  const autoButton = document.getElementById('auto-rotate');
  autoButton.setAttribute('aria-pressed', String(auto));
  autoButton.textContent = auto ? 'Pause motion' : 'Resume motion';
  if (auto) runAuto();
  autoButton.addEventListener('click', () => { auto = !auto; autoButton.setAttribute('aria-pressed', String(auto)); autoButton.textContent = auto ? 'Pause motion' : 'Resume motion'; auto ? runAuto() : cancelAnimationFrame(autoFrame); });
  function runAuto() { if (!auto || document.hidden) return; ry += .18; render(); autoFrame = requestAnimationFrame(runAuto); }
  world.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; dragging = true; startX = e.clientX; startY = e.clientY; baseX = ry; baseY = rx; world.setPointerCapture(e.pointerId); world.style.cursor = 'grabbing'; });
  world.addEventListener('pointermove', e => { if (!dragging) return; ry = baseX + (e.clientX - startX) * .55; rx = Math.max(-80, Math.min(80, baseY - (e.clientY - startY) * .45)); render(); });
  function endDrag() { dragging = false; world.style.cursor = 'grab'; }
  world.addEventListener('pointerup', endDrag); world.addEventListener('pointercancel', endDrag);
  world.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(.72, Math.min(1.28, zoom - Math.sign(e.deltaY) * .06)); render(); }, { passive:false });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(autoFrame); else if (auto) runAuto(); });
  select(active);
})();

(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.desktop-nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', () => { const open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); toggle.textContent = open ? '×' : '☰'; });
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded','false'); toggle.setAttribute('aria-label','Open navigation'); toggle.textContent='☰'; }));
})();


// Small, local research explainers. These are teaching illustrations, not research implementations.
(() => {
  const byId = id => document.getElementById(id);
  const goal = byId('mint-goal'), task = byId('mint-task'), mintOut = byId('mint-output');
  byId('mint-run')?.addEventListener('click', () => {
    const taskText = (task?.value || 'Describe the topic').trim().slice(0,100);
    const instructions = {
      inform: 'Write a clear, factual explanation. Define key terms, use a neutral tone, and organize the answer from basics to detail.',
      persuade: 'Build a persuasive case for the intended audience. State a clear position, support it with reasons, anticipate one objection, and end with a call to action.',
      entertain: 'Explain the idea in an engaging, memorable way. Use a vivid analogy, a lively voice, and a concise takeaway without sacrificing accuracy.'
    };
    if (mintOut) mintOut.textContent = `TASK: ${taskText}\nGOAL: ${goal?.selectedOptions?.[0]?.textContent || 'Explain clearly'}\n\nADAPTED PROMPT\n${instructions[goal?.value || 'inform']}`;
  });
  let defenceStep = 0;
  const captions = [
    'The agent inspects the input, applies a transformation only when useful, and can stop early.',
    'Step 1: a light normalization reduces some of the visible perturbation.',
    'Step 2: a second transformation is selected because the signal still looks uncertain.',
    'Step 3: the signal is clearer. The agent can now compare the benefit of another step with its cost.',
    'Step 4: the demo signal is stable enough to stop. Real stopping decisions depend on the learned policy.',
    'STOP: no more transformations are applied. The point is adaptive processing—not filtering every image repeatedly.'
  ];
  const updateDefence = () => {
    const signal=byId('defence-signal'), step=byId('defence-step'), clarity=byId('defence-clarity'), caption=byId('defence-caption'), btn=byId('defence-step-btn');
    if (!signal) return;
    signal.dataset.step=String(defenceStep); if(step)step.textContent=`${defenceStep} / 5`;
    if(clarity)clarity.textContent=['Unassessed','Low','Improving','Clearer','Stable','Stopped'][defenceStep];
    if(caption)caption.textContent=captions[defenceStep]; if(btn)btn.textContent=defenceStep>=5?'Stopped — reset to replay':'Apply next action';
    if(btn)btn.disabled=defenceStep>=5;
  };
  byId('defence-step-btn')?.addEventListener('click',()=>{defenceStep=Math.min(5,defenceStep+1);updateDefence();});
  byId('defence-reset')?.addEventListener('click',()=>{defenceStep=0;updateDefence();}); updateDefence();
  let spearShown=false;
  byId('spear-toggle')?.addEventListener('click',e=>{
    spearShown=!spearShown; const button=e.currentTarget; button.setAttribute('aria-pressed',String(spearShown));
    button.textContent=spearShown?'Hide visibility explanation':'Show what the service can see';
    const caption=byId('spear-caption'); if(caption)caption.textContent=spearShown?'Conceptually, the service works with protected values and can compute a similarity result. It should not need the original readable voice sample. This diagram is not a cryptographic implementation.':'The service receives a protected representation. This concept demo is not performing real encryption or voice recognition.';
  });
  const catMarket=byId('cat-market'), catFocus=byId('cat-focus');
  const catDestination=byId('cat-destination'), catDestinationNote=byId('cat-destination-note');
  const catOutput=byId('cat-output');
  catMarket?.addEventListener('change',()=>{ if(catDestination)catDestination.textContent=catMarket.value; if(catDestinationNote)catDestinationNote.textContent=`Illustrative ${catMarket.value} market context`; if(catOutput)catOutput.textContent='Destination changed. Explore the transferred signal to see the example.'; });
  byId('cat-transfer')?.addEventListener('click',()=>{
    const market=catMarket?.value || 'UK';
    const focus=catFocus?.value || 'balanced';
    const examples={
      balanced:`For ${market}: combine likely next-item relevance with a balanced view of seller competitiveness, sales velocity and inventory health.`,
      price:`For ${market}: prioritise products whose illustrative price position is competitive within their category. A real system would need current local prices and costs.`,
      inventory:`For ${market}: favour products with a healthier balance between demand and stock. A real system would need reliable local inventory and recency signals.`,
      velocity:`For ${market}: prioritise products with stronger recent sales movement, while checking that demand is not only a short-lived spike.`,
      novelty:`For ${market}: surface a less-popular but relevant product alongside familiar choices, helping reduce over-reliance on the same popular items.`
    };
    if(catOutput)catOutput.textContent=`ILLUSTRATIVE TRANSFER · US → ${market}\n\n${examples[focus]}\n\nThe point: transfer can provide a starting signal, but market-specific context still matters. This is a hand-authored example—not a model prediction.`;
  });
  // Only reveal paper links when the corresponding PDF has actually been added to /papers.
  document.querySelectorAll?.('[data-pdf]')?.forEach(async link=>{
    try { const response=await fetch(link.getAttribute('href'),{method:'HEAD',cache:'no-store'}); if(response.ok){link.hidden=false;const pending=document.querySelector(`[data-pdf-pending="${link.dataset.pdf}"]`);if(pending)pending.hidden=true;} }
    catch(_error) { /* Keep the explicit add-your-PDF note visible when running offline or via file://. */ }
  });
})();
