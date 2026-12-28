const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),T={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const s0=http.createServer((q,r)=>{const f=path.join(R,decodeURI(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});r.end(d)})});
(async()=>{await new Promise(k=>s0.listen(0,k));const b0=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const mob=process.argv[2]==='m';
const cx=await b0.newContext(mob?{viewport:{width:390,height:780},hasTouch:true,isMobile:true}:{viewport:{width:1000,height:640}});const p=await cx.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,700)));p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&console.log(m.text().slice(0,500)));
await p.route(/googleapis|gstatic/,r=>r.abort());await p.addInitScript(()=>{window.__opts={vys:0,fixed:1,q:'low'};window.requestAnimationFrame=f=>1});
const up=()=>p.waitForFunction(()=>window.game&&game.ui&&game.last,undefined,{timeout:40000,polling:150});const F=(n=1)=>p.evaluate(n=>{let t=performance.now();game.last=t;for(let i=0;i<n;i++){t+=60;game.frame(t)}},n);
const st=()=>p.evaluate(()=>({n:game.blds.length,sel:game.sel?.id,tool:game.tool?.kind,chain:!!game.chain,bad:game.bad,act:document.querySelector('#actT').textContent,roads:game.roads.length,trees:game.forest.trees.length,side:document.querySelector('#side').innerText.slice(0,160)}));const L=async(n)=>console.log(n,JSON.stringify(await st()));
await p.goto('http://localhost:'+s0.address().port+'/');await up();
// Tlačítko Ukázat u rady: najede kamerou, otevře správnou záložku a ukáže místo, kde stavba opravdu může stát. Skutečné klikání.
let bad=0;const ok=(n,v,i='')=>{if(!v)bad++;console.log(v?'OK   ':'CHYBA',n,i)};const E=(f,a)=>p.evaluate(f,a),shot=process.argv[3]||process.argv[2];
await E(()=>{game.post.render=()=>{};document.querySelector('#load')?.remove();game.campaign(0);const C=game.camp;C.raids=false;C.evs={}});await F(4);
const clear=()=>E(()=>{const C=game.camp;C.q=[];C.dialog=null;C.offer=()=>{};game.ui.camp.close();game.ui.camp.busy=false;game.ui.camp.open=true;game.ui.camp.key='';game.ui.camp.draw()});await clear();
const tip=()=>E(()=>{const c=game.camp.counsel();return{t:c.t,id:c.id,no:c.no,btn:document.querySelector('#tipB')?.textContent}});
let t=await tip();ok('první rada: tábor, s tlačítkem',t.id==='tabor'&&t.btn==='Ukázat',JSON.stringify(t));
const step=async(name,id)=>{await clear();const t=await tip(),v0=await E(()=>[game.view.x,game.view.z]);await E(()=>document.querySelector('#tipB').click());const r=await E(()=>({id:game.tool?.id,bad:game.bad,gx:game.ghostB?.[0]?.x,x:game.view.x,z:game.view.z,cat:game.ui.cat,n:game.blds.length}));
  ok(name+': vybraná stavba a volné místo',t.id===id&&r.id===id&&!r.bad,JSON.stringify([t,r]));ok(name+': kamera je u místa',Math.abs(r.gx-r.x)<1);if(shot==='foto'&&id==='drevorubec'){await F(3);await p.screenshot({path:'/tmp/claude-0/s/522693008979/scratchpad/d/ukazat.png'})}
  await E(()=>{game.place();game.setTool(null);for(const b of game.blds)b.pr=1;Object.assign(game.sim.res,{drevo:90,kamen:40,obili:30,nastroje:8});game.camp.days=9});ok(name+': postaveno',await E(()=>game.blds.length)>r.n)};
await step('tábor','tabor');await step('dřevorubec','drevorubec');await step('studna','studna');await step('statek','statek');await step('pole','pole');
ok('pole patří statku',await E(()=>{const s=game.blds.find(b=>b.id==='statek');return game.sim.fieldsOf(s).length===1}));
// rada o člověku vybere stavbu, rada o králi odevzdá
await clear();await E(()=>{const C=game.camp;C.req={k:'drevo',n:20,until:C.day+3,pay:10}});await clear();ok('král: tlačítko odevzdá',(await tip()).btn==='Odevzdat králi');await E(()=>document.querySelector('#tipB').click());ok('dodávka je pryč',await E(()=>!game.camp.req));
await E(()=>{game.camp.hot=game.blds.find(b=>b.id==='drevorubec')});await clear();await E(()=>document.querySelector('#tipB').click());ok('požár: Ukázat vybere hořící stavbu',await E(()=>game.sel?.id==='drevorubec'));await E(()=>{game.camp.hot=null;game.select(null)});
// kolem statku není místo na pole
await E(()=>{const g=game,s=g.blds.find(b=>b.id==='statek');window._inv=g.invalid;g.invalid=b=>b.id==='pole'?'Překáží':window._inv.call(g,b);g.ui.camp.show({id:'pole',at:()=>s})});ok('bez místa na pole: rada pošle postavit statek jinde',await E(()=>!game.tool&&game.camp.tight===game.camp.day));await E(()=>{game.invalid=window._inv;delete game.camp.tight});
// přesun
await E(()=>{const b=game.blds.find(b=>b.id==='drevorubec');window._u=b.uid;window._x=b.x;game.ui.camp.show({b,mv:()=>({x:b.x+30,z:b.z,r:2})})});ok('přesun: v ruce je chata',await E(()=>game.tool?.move?.uid===window._u&&!game.bad));await E(()=>{game.place();game.setTool(null)});ok('chata stojí jinde',await E(()=>{const b=game.blds.find(b=>b.id==='drevorubec');return Math.abs(b.x-window._x)>8}));
// rady nikdy nespadnou: všechny hodnosti, období a prázdný i plný sklad
ok('rada je vždycky text',await E(()=>{const C=game.camp,S=game.sim.res,k={...S};for(let R=0;R<4;R++)for(let d=0;d<12;d++)for(const q of[0,3,60,900])for(const t of[true,false]){C.rank=R;C.day=d;C.trade=t;C.need.forEach(n=>n.v=q%7/7);for(const n in S)S[n]=q;const c=C.counsel();if(!c.t||/undefined|NaN|null/.test(c.t))return c.t||'prázdná';if(c.id&&!c.at)return 'bez místa '+c.t}Object.assign(S,k);C.rank=0;C.day=0;return true})===true);
console.log(bad?`Chyb: ${bad}`:'Vše prošlo');await b0.close();s0.close();process.exit(bad?1:0)})();
