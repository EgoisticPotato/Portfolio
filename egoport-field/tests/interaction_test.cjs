const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

class Classes {
  constructor(){ this.values = new Set(); }
  add(v){ this.values.add(v); }
  remove(v){ this.values.delete(v); }
  contains(v){ return this.values.has(v); }
  toggle(v, force){ const on = force === undefined ? !this.contains(v) : !!force; on ? this.add(v) : this.remove(v); return on; }
}
class El {
  constructor(id=''){ this.id=id; this.dataset={}; this.style={}; this.attrs={}; this.listeners={}; this.classList=new Classes(); this.textContent=''; this.innerHTML=''; this.children=[]; this.width=0; this.height=0; }
  addEventListener(n,fn){ (this.listeners[n] ||= []).push(fn); }
  fire(n,e={}){ for(const fn of this.listeners[n]||[]) fn({target:this,currentTarget:this,preventDefault(){},...e}); }
  setAttribute(k,v){ this.attrs[k]=String(v); }
  getAttribute(k){ return this.attrs[k] ?? null; }
  querySelectorAll(){ return this.children; }
  getBoundingClientRect(){ return {width:700,height:480,left:0,top:0}; }
  getContext(){ return {setTransform(){},clearRect(){}}; }
  focus(){}
  setPointerCapture(){}
  closest(){ return null; }
  click(){ this.fire('click'); }
}
const ids = {};
const get = id => ids[id] ||= new El(id);
const achievementIds = ['code','quiz','ideathon','cipher','hack','breach','axios'];
const choices = achievementIds.map((id,i)=>{ const e=new El('choice-'+id); e.dataset.id=id; e.classList=new Classes(); e.setAttribute('aria-selected', i===0?'true':'false'); return e; });
get('achievement-list').querySelectorAll = () => choices;
const navLinks = ['#work','#research','#projects','#achievements','#about'].map(h=>{ const e=new El(); e.href=h; return e; });
get('ambient-canvas'); get('ambient-canvas').getContext = () => ({setTransform(){},clearRect(){}});
get('field-canvas'); get('field-canvas').getContext = () => ({setTransform(){},clearRect(){}});
get('artefact'); get('object-world'); get('toast');
for(const id of ['stage-category','stage-id','detail-kicker','detail-title','detail-description','detail-date','detail-recognition','detail-team','rotate-left','rotate-right','reset-object','auto-rotate','mint-goal','mint-task','mint-output','mint-run','defence-signal','defence-step','defence-clarity','defence-caption','defence-step-btn','defence-reset','spear-toggle','spear-caption','cat-market','cat-focus','cat-destination','cat-destination-note','cat-output','cat-transfer']) get(id);
get('mint-goal').value='inform'; get('mint-task').value='Explain gravity'; get('cat-market').value='UK'; get('cat-focus').value='price';
get('desktop-nav').querySelectorAll = () => navLinks;
get('desktop-nav').classList = new Classes();
get('menu-toggle');
const document = {
  hidden:false,
  querySelectorAll(){ return []; },
  getElementById:get,
  querySelector(sel){ return sel==='.menu-toggle'?get('menu-toggle'):sel==='.desktop-nav'?get('desktop-nav'):null; },
  addEventListener(){},
};
const window = {matchMedia:()=>({matches:false}),addEventListener(){},innerWidth:1200,devicePixelRatio:1};
let rafId=0;
const sandbox = {document,window,IntersectionObserver:class{observe(){}},requestAnimationFrame:()=>++rafId,cancelAnimationFrame(){},clearTimeout(){},setTimeout:()=>1,Math,console};
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'..','app.js'),'utf8'),sandbox);

assert.equal(get('detail-title').textContent,'Code-O-Bingo');
choices[1].click();
assert.equal(get('detail-title').textContent,'Quiz Quest');
assert.equal(get('detail-recognition').textContent,'2ND PLACE');
assert.equal(choices[1].getAttribute('aria-selected'),'true');
choices[2].click();
assert.equal(get('detail-team').textContent,'TEAM OF FIVE');
choices[3].click();
assert.equal(get('detail-title').textContent,'OE-Cipher');
choices[4].click();
assert.equal(get('detail-team').textContent,'TEAM OF THREE');
choices[5].click();
assert.equal(get('detail-recognition').textContent,'COMMENDATION');
choices[6].click();
assert.equal(get('detail-recognition').textContent,'PARTICIPATION');
get('rotate-left').click();
assert.match(get('artefact').style.transform,/rotateY\(-52deg\)/);
get('rotate-right').click();
assert.match(get('artefact').style.transform,/rotateY\(-28deg\)/);
assert.equal(get('auto-rotate').getAttribute('aria-pressed'),'true');
get('auto-rotate').click();
assert.equal(get('auto-rotate').getAttribute('aria-pressed'),'false');
get('auto-rotate').click();
assert.equal(get('auto-rotate').getAttribute('aria-pressed'),'true');
get('reset-object').click();
assert.match(get('artefact').style.transform,/scale\(1\)/);
get('menu-toggle').click();
assert.equal(get('desktop-nav').classList.contains('open'),true);
assert.equal(get('menu-toggle').getAttribute('aria-expanded'),'true');
navLinks[0].fire('click');
assert.equal(get('desktop-nav').classList.contains('open'),false);
assert.equal(get('menu-toggle').getAttribute('aria-expanded'),'false');
get('mint-run').click(); assert.match(get('mint-output').textContent,/Explain gravity/); assert.match(get('mint-output').textContent,/ADAPTED PROMPT/);
get('defence-step-btn').click(); assert.equal(get('defence-step').textContent,'1 / 5'); get('defence-reset').click(); assert.equal(get('defence-step').textContent,'0 / 5');
get('spear-toggle').click(); assert.equal(get('spear-toggle').getAttribute('aria-pressed'),'true'); assert.match(get('spear-caption').textContent,/protected values/);
get('cat-transfer').click(); assert.match(get('cat-output').textContent,/price position is competitive/); get('cat-market').value='US'; get('cat-market').fire('change'); assert.equal(get('cat-destination').textContent,'US');
console.log('PASS: simulated DOM interactions — achievement archive, default auto-rotate, navigation, four research mini-labs including CAT-SR');
