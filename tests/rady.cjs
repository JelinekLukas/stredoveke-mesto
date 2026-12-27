const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),T={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const s0=http.createServer((q,r)=>{const f=path.join(R,decodeURI(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});r.end(d)})});
(async()=>{await new Promise(k=>s0.listen(0,k));const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const mob=process.argv[2]==='m';
const cx=await b.newContext(mob?{viewport:{width:390,height:780},hasTouch:true,isMobile:true}:{viewport:{width:1000,height:640}});const p=await cx.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,700)));p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&console.log(m.text().slice(0,500)));
await p.route(/googleapis|gstatic/,r=>r.abort());await p.addInitScript(()=>{window.__opts={fixed:1,q:'low'};window.requestAnimationFrame=f=>1});
const up=()=>p.waitForFunction(()=>window.game&&game.ui&&game.last,undefined,{timeout:40000,polling:150});const F=(n=1)=>p.evaluate(n=>{let t=performance.now();game.last=t;for(let i=0;i<n;i++){t+=60;game.frame(t)}},n);
const st=()=>p.evaluate(()=>({n:game.blds.length,sel:game.sel?.id,tool:game.tool?.kind,chain:!!game.chain,bad:game.bad,act:document.querySelector('#actT').textContent,roads:game.roads.length,trees:game.forest.trees.length,side:document.querySelector('#side').innerText.slice(0,160)}));const L=async(n)=>console.log(n,JSON.stringify(await st()));
await p.goto('http://localhost:'+s0.address().port+'/');await up();
// Hráč, který dělá jen to, co mu řekne rada ve hře, a nic jiného. Musí se dostat aspoň k městečku na každé obtížnosti.
// node tests/rady.cjs [semínko] [obtížnost 0–2] [nejvýš dnů] [nejvýš sekund] [log]
const seed=+(process.argv[2]||1),diff=+(process.argv[3]||0),days=+(process.argv[4]||60),lim=+(process.argv[5]||55),full=process.argv[6];const t0=Date.now();
await p.evaluate(([seed,diff])=>{
  let s=seed*7919+1;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};const g=game;g.post.render=()=>{};Math.random=rnd;Date.now=(o=>()=>o)(seed*31337);g.campaign(diff);const V=g.ghost.position.clone(),C=g.camp,log=[],kde={},shown={};C.r=Object.assign(rnd,{range:(a,b)=>a+(b-a)*rnd()});
  const put=(id,x,z,ry=0,x2,z2,mv)=>{g.setTool(mv?{kind:'build',id,ry:mv.ry,v:mv.v,move:mv,fix:1}:{kind:'build',id,ry,v:0});g.point=V.clone().set(x,0,z);g.preview();if(x2!=null){g.place();g.point=V.clone().set(x2,0,z2);g.preview()}if(g.bad){const b=g.bad;g.setTool(null);return b}const n=g.blds.length;g.place();g.setTool(null);return mv||g.blds.length>n?null:'nic'};
  // hráč zmáčkne Ukázat a postaví tam, kam tlačítko ukázalo
  const show=c=>{const n=g.blds.length;g.ui.camp.show(c);if(!g.tool)return 'místo';const b=g.bad;if(b){g.setTool(null);return b}g.place();g.setTool(null);return c.mv||g.blds.length>n?'':'nic'};
  // hradba: hráč natáhne kus vedle toho, co už stojí
  let li=0;const wall=at=>{for(let k=0;k<30;k++){const a=(li++)*1.3,R=22+(li%7)*8,x=at.x+Math.cos(a)*R,z=at.z+Math.sin(a)*R,n=g.sim.res.kamen>40?16:8,e=li%2?put('hradba',x,z,0,x+n,z):put('hradba',x,z,0,x,z+n);if(!e)return null;if(/Chybí/.test(e))return e}return 'místo'};
  let ld=-1,rank=0,go=0;{const by=C.bye.bind(C);C.bye=q=>{go++;by(q)}}const M={n:0,hl:0};window.ups=[0];
  window.bot=n=>{for(let i=0;i<n;i++){
    if(C.dialog){const d=C.dialog;if(d.title)log.push(`  den ${C.day}: ${d.title}${/kořistí|odražen/.test(d.title)?' | '+(C.lastMix||'')+' '+d.text.replace(/\n+/g,' ').slice(0,200):''}`);if(C.rw)C.lastMix=JSON.stringify(C.rw.mix||{});const b=[...document.querySelectorAll('#evB button')].filter(q=>!q.disabled);(d.title==='Přijeli kupci'?b[1]:b[0]).click();continue}
    const v=g.hour>21.5||g.hour<4.5?2.4:1;g.hour=(g.hour+.2*24/g.dayLen*v)%24;g.sim.speed=4;g.sim.update(.2);C.update(.2,g.hour);g.people.update(.2,g.hour,.2);
    if(i%50===0){const c=C.counsel(),k=c.t.replace(/\d+([,.]\d+)?/g,'#');shown[k]=(shown[k]||0)+1;let e='';
      if(c.act==='give')C.give();else if(c.act==='open'||c.act==='shut')g.bar([c.b],c.act==='shut');else if(c.act==='free'){const q=g.people.list.find(p=>p.job===c.b);if(q)C.release(q)}else if(c.act==='shop'){const S=g.sim.res,B={};if(/přebytky/.test(c.t)||S.nastroje<8)for(const k of['obili','maso','drevo','pivo','kamen'])while(S[k]+(B[k]||0)>C.cap(k)*.7&&C.canDeal(B,k,-1))B[k]=(B[k]||0)-1;while(S.nastroje+(B.nastroje||0)<8&&C.canDeal(B,'nastroje',1))B.nastroje=(B.nastroje||0)+1;C.settleDeal(B)}
      else if(c.man)e=C.recruit(c.b)?'':'není koho';else if(c.up)e=C.upNo(c.b)||(C.upgrade(c.b),'');else if(c.mv)e=show(c);else if(c.id&&c.at)e=c.id==='palisada'?'':c.id==='hradba'?wall(c.at())||'':show(c);
      if(e&&!/^Chybí/.test(e))kde[k.slice(0,60)+' → '+e.replace(/\d+/g,'#').slice(0,170)]=(kde[k.slice(0,60)+' → '+e.replace(/\d+/g,'#').slice(0,170)]||0)+1;else if(!e&&(c.id||c.mv||c.up||c.man||c.act))log.push(`     ${C.day}: ${c.t.slice(0,130)}`)}
    if(C.rank!==rank){rank=C.rank;log.push(`*** hodnost ${rank} v den ${C.day}, lidí ${C.pop}`)}
    if(C.day!==ld){ld=C.day;const S=g.sim.res,has=id=>g.blds.filter(b=>b.id===id).length;log.push(`den ${C.day} ${['jaro','léto','podzim','zima'][C.season]} lidí ${C.pop} spok ${C.happy.toFixed(0)} pověst ${C.rep|0} jídlo ${C.days.toFixed(1)} dřevo ${S.drevo|0} kámen ${S.kamen|0} nást ${S.nastroje|0} gr ${S.grose|0} staveb ${g.blds.length} polí ${has('pole')} statků ${has('statek')} rozest. ${g.blds.filter(b=>C.open(b)).length} volných ${g.people.list.filter(p=>!p.job&&p.cl===1).length} ${C.need.filter(n=>n.v<.6).map(n=>n.k+' '+n.v.toFixed(1)).join(' ')} „${C.advice()}“`)}
    if(i%60===0){const P=g.people.list;M.n++;M.hl+=P.filter(p=>p.f<.12&&!p.tour).length/(P.length||1)}if(C.rank>=3)return 1}return 0};
  window.res=()=>({log,kde,shown,day:C.day,rank:C.rank,pop:C.pop,happy:C.happy,go,hl:100*M.hl/M.n,miss:C.goalList().filter(g=>g[1]<g[2]).map(g=>g.join(' '))});
},[seed,diff]);
let r;for(;;){const e=await p.evaluate(()=>window.bot(2500));r=await p.evaluate(()=>window.res());if(e||r.day>=days||Date.now()-t0>lim*1000)break}
console.log(full?r.log.join('\n'):r.log.filter(l=>l.startsWith('***')).join('\n'));const tot=Object.values(r.shown).reduce((a,b)=>a+b,0);console.log('nejdéle na obrazovce:');for(const [k,n] of Object.entries(r.shown).sort((a,b)=>b[1]-a[1]).slice(0,full?14:6))console.log(`  ${(100*n/tot).toFixed(0)} % ${k}`);console.log('rada nešla splnit:');for(const [k,n] of Object.entries(r.kde).sort((a,b)=>b[1]-a[1]).slice(0,10))console.log(`  ${n}× ${k}`);console.log('chybí '+r.miss.join('; '));
console.log(`${r.rank>=2?'✓':'✗'} rady ${seed}, obtížnost ${diff}: hodnost ${r.rank}, den ${r.day}, lidí ${r.pop}, spokojenost ${r.happy.toFixed(0)}, hlad ${r.hl.toFixed(1)} %, odešlo ${r.go}, test ${((Date.now()-t0)/1000).toFixed(0)} s`);
await b.close();s0.close();process.exit(r.rank>=2||days<50?0:1)})();
