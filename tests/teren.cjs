const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),T={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const s0=http.createServer((q,r)=>{const f=path.join(R,decodeURI(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});r.end(d)})});
(async()=>{await new Promise(k=>s0.listen(0,k));const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const mob=process.argv[2]==='m';
const cx=await b.newContext(mob?{viewport:{width:390,height:780},hasTouch:true,isMobile:true}:{viewport:{width:1000,height:640}});const p=await cx.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,700)));p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&console.log(m.text().slice(0,500)));
await p.route(/googleapis|gstatic/,r=>r.abort());await p.addInitScript(()=>{window.__opts={vys:0,fixed:1,q:'low'};window.requestAnimationFrame=f=>1});
const up=()=>p.waitForFunction(()=>window.game&&game.ui&&game.last,undefined,{timeout:40000,polling:150});const F=(n=1)=>p.evaluate(n=>{let t=performance.now();game.last=t;for(let i=0;i<n;i++){t+=60;game.frame(t)}},n);
const st=()=>p.evaluate(()=>({n:game.blds.length,sel:game.sel?.id,tool:game.tool?.kind,chain:!!game.chain,bad:game.bad,act:document.querySelector('#actT').textContent,roads:game.roads.length,trees:game.forest.trees.length,side:document.querySelector('#side').innerText.slice(0,160)}));const L=async(n)=>console.log(n,JSON.stringify(await st()));
await p.goto('http://localhost:'+s0.address().port+'/');await up();
// Otáčení kolečkem a tvarování terénu. Skončí chybou, když některá kontrola neprojde.
// Bez parametru běží vše, „1“ jen štětce a stavby, „2“ jen ukládání a výkon. Obraz se nekreslí, zrychlí to test.
const part=process.argv[2];
let bad=0;const ok=(n,v,i='')=>{if(!v)bad++;console.log(v?'OK   ':'CHYBA',n,i)};const E=(f,a)=>p.evaluate(f,a);
await E(()=>{game.post.render0=game.post.render;game.post.render=()=>{};document.querySelector('#load')?.remove();window.V=(x,z,d=90)=>{Object.assign(game.view,{x,z,dist:d,yaw:0,pitch:.9});game.cur={...game.view,y:game.world.H(x,z)+1}};V(60,-120)});await F();
const drag=async(b,mod)=>{if(mod)await p.keyboard.down(mod);await p.mouse.move(400,300);await p.mouse.down({button:b});for(let i=1;i<6;i++)await p.mouse.move(400+i*20,300+i*6);await p.mouse.up({button:b});if(mod)await p.keyboard.up(mod)};
const C=['Zvednout kopec','Snížit terén','Pohoří','Zarovnat','Uhladit','Jezero a příkop','Vrátit původní'];
const hold=async(n,x,z,k=20,size)=>{await E(([x,z])=>V(x,z),[x,z]);await F();if(await E(n=>game.tool?.n!==n,n))await p.click(`[data-k="${n}"]`);if(size)await E(s=>{game.tool.r=s},size);await p.mouse.move(500,300);await F();await p.mouse.down();await F(k);const h=await E(()=>[game.point.x,game.point.z,game.world.B(game.point.x,game.point.z)]);await p.mouse.up();return h};
await p.click('[data-c=teren]');
if(part!=='2'){
const v0=await E(()=>({...game.view}));await drag('middle');const v1=await E(()=>({...game.view}));ok('kolečko otáčí kamerou',Math.abs(v1.yaw-v0.yaw)>.3&&v1.pitch>v0.pitch&&v1.x===v0.x&&v1.z===v0.z,(v1.yaw-v0.yaw).toFixed(2));
await drag('middle','Shift');const v2=await E(()=>({...game.view}));ok('Shift + kolečko posouvá',v2.yaw===v1.yaw&&v2.x!==v1.x);
await E(()=>V(60,-120));await F();await p.click('[data-c=teren]');
let h=await hold(C[0],60,-120);const before=await E(()=>game.undoS.length);ok('kopec roste',h[2]>9,h.map(v=>v.toFixed(1)).join());
await p.click('[data-k="Zvednout kopec"]');await p.click('[data-k="Zvednout kopec"]');await drag('middle');ok('otáčení nezruší nástroj',await E(()=>game.tool?.k==='up'));
const r0=await E(()=>game.tool.r);await p.keyboard.down('Shift');await p.mouse.wheel(0,-100);await p.keyboard.up('Shift');ok('Shift + otočení kolečkem mění štětec',await E(()=>game.tool.r)>r0);
h=await hold(C[2],60,-190,50);const pk=await E(()=>{let m=0;for(let x=20;x<100;x+=2)for(let z=-230;z<-150;z+=2)m=Math.max(m,game.world.B(x,z));return m});ok('pohoří',pk>22,pk.toFixed(1));const m0=await E(()=>{const W=game.world;let m=0;for(let x=20;x<100;x+=2)for(let z=-230;z<-150;z+=2)m=Math.max(m,W.slope(x,z,1));return m});ok('žádné svislé stěny',m0<3,m0.toFixed(2));
h=await hold(C[5],20,-150,25);ok('jezero má vodu',h[2]<-1.5,h[2].toFixed(1));
const d0=await E(()=>game.world.B(60,-123.4));h=await hold(C[1],60,-120,15);ok('snížení',await E(()=>game.world.B(60,-123.4))<d0-2);h=await hold(C[3],64,-124,20);ok('zarovnání',isFinite(h[2]));h=await hold(C[4],60,-190,20);ok('uhlazení',isFinite(h[2]));
// stavby na terénu
const town=await E(()=>{const g=game,b=g.blds.find(b=>b.id==='chalupa');return{uid:b.uid,x:b.x,z:b.z,y:b.y}});await hold(C[0],town.x,town.z,14);
const t2=await E(t=>{const g=game,b=g.blds.find(b=>b.uid===t.uid);return{y:b.y,h:g.world.H(b.x,b.z),n:g.blds.length,p:g.people.list.filter(p=>!isFinite(p.x+p.y+p.z)).length}},town);ok('dům se zvedl s terénem',t2.y>town.y+2&&Math.abs(t2.h-t2.y)<.3,`${town.y.toFixed(1)} -> ${t2.y.toFixed(1)}, zem ${t2.h.toFixed(1)}`);
const hl=()=>E(()=>{let m=0;for(const p of game.people.list)if(p.in?.id==='vez'||p.in?.id==='zvonice')m=Math.max(m,Math.abs(p.y-p.in.y));return m});const g0=await hl();await hold(C[1],-97,-86,40,60);const g1=await hl();ok('hlídky klesnou s věží',g0>3&&Math.abs(g1-g0)<1,g0.toFixed(1)+' '+g1.toFixed(1));await p.keyboard.press('Control+z');await F();await E(t=>V(t.x,t.z),town);await p.keyboard.press('Control+z');await F();const t3=await E(t=>game.blds.find(b=>b.uid===t.uid).y,town);ok('krok zpět dům vrátí',Math.abs(t3-town.y)<.15,t3.toFixed(2));
}
if(part!=='1'){if(part)await hold(C[2],60,-190,20);
// uložení
const s=await E(()=>{const g=game,W=g.world,a=Float32Array.from(W.base),d=JSON.parse(JSON.stringify(g.data()));g.loadDemo();const clean=W.base.every((v,i)=>v===W.raw[i]);const t=performance.now();g.load(d);let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-W.base[i]));return{clean,m,len:d.t.length,ms:performance.now()-t,same:g.data().t===d.t}});ok('ukázka začíná na čisté krajině',s.clean);ok('uložení a načtení',s.m<.03&&s.same,JSON.stringify(s));
// nejhorší případ: přetvořená celá mapa
const w=await E(()=>{const g=game,W=g.world,keep=g.data();for(let x=-360;x<=360;x+=36)for(let z=-360;z<=360;z+=36)W.sculpt('mount',x,z,40,2,0);const t=performance.now(),c=W.code(),ms=performance.now()-t;const a=Float32Array.from(W.base);W.setCode('');W.setCode(c);let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-W.base[i]));let j=0;const N=Math.sqrt(a.length);for(let i=0;i<N;i++)for(const q of[80*N+i,464*N+i,i*N+80,i*N+464])j=Math.max(j,Math.abs(W.base[q]-W.raw[q]));g.load(keep);return{kB:Math.round(c.length/1024),ms:Math.round(ms),m,j}});ok('celá mapa přetvořená',w.m<.03&&w.j===0&&w.kB<400,JSON.stringify(w));
// rychlost jednoho tahu nad městem
const q=await E(()=>{const g=game;V(0,0);g.setTool({kind:'land',k:'up',r:40,n:'x'});g.point={x:0,y:0,z:0};g.sc={t:1,acc:1,wait:0};g.sculpt(.05);const t=performance.now();for(let i=0;i<20;i++)g.sculpt(.05);const ms=(performance.now()-t)/20;g.setTool(null);g.undo();return ms});ok('tah velkým štětcem nad celým městem',q<60,q.toFixed(1)+' ms');
await E(()=>game.save(true));await p.click('#menuB');await p.click('#newG');await p.click('#evB button:has-text("prázdná louka")');await p.click('.kM [data-k=udoli]');await p.click('#evB .go');await p.click('#evB .go');await F();ok('prázdná louka má původní terén',await E(()=>game.world.base.every((v,i)=>v===game.world.raw[i])));await p.click('#menuB');await p.click('#games');await p.click('.hry .ld');await F();ok('návrat k uložené hře vrátí i terén',await E(()=>game.world.code().length>10));
const eco=await E(()=>{const g=game;for(let i=0;i<4000;i++){g.sim.speed=4;g.hour=(g.hour+.1*24/720)%24;g.sim.update(.1);g.people.update(.1,g.hour,.1)}return{nan:g.people.list.filter(p=>!isFinite(p.x+p.y+p.z)).length,walk:g.people.list.filter(p=>p.st==='walk').length,n:g.people.list.length}});ok('lidé dál žijí',!eco.nan&&eco.n>50,JSON.stringify(eco));
}
console.log(bad?`Neprošlo: ${bad}`:'Vše prošlo');process.exitCode=bad?1:0;
await b.close();s0.close()})();