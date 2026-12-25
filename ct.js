/* Cape Town planner, the brain. Pure functions, no screen and no network, so it works offline and
   gives the same answer for the same picks. Tested by tools/ct-test.mjs.
   A day: {picks:[id], order:null|[id], start:min, end:min, pins:{id:min}, drive:bool}
   ctx:   {date, base:{at}, limit:{at,why}, wx, sun:[rise,set]} */
(function(root){"use strict";
const D=root.CTD||{places:[],areas:{},pts:{},mx:[],types:[]};
const P={};D.places.forEach(p=>{P[p.id]=p});
const N=Object.keys(D.areas),NI={};N.forEach((n,i)=>{NI[n]=i});
const hm=s=>{const a=s.split(":");return +a[0]*60+ +a[1]};
const z=n=>String(n).padStart(2,"0");
const T=m=>{m=Math.round(m);return z(Math.floor(m/60)%24)+":"+z(m%60)};
const dur=m=>{m=Math.round(m/5)*5;const h=Math.floor(m/60),r=m%60;return h?(h+" h"+(r?" "+r+" min":"")):r+" min"};
const r5=m=>Math.ceil(m/5)*5;
const DAYN=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
const wd=iso=>new Date(iso+"T12:00:00Z").getUTCDay();
const dName=iso=>DAYN[wd(iso)];
// a week ahead the name of the day alone would mean the wrong one
const dFar=(iso,from)=>Math.round((Date.parse(iso)-Date.parse(from))/864e5)>5?dName(iso)+" "+dLong(iso):dName(iso);
const dLong=iso=>+iso.slice(8)+" "+MON[+iso.slice(5,7)-1];
const km=(a,b)=>{const d=Math.PI/180,x=(b[1]-a[1])*d*Math.cos((a[0]+b[0])/2*d),y=(b[0]-a[0])*d;return Math.sqrt(x*x+y*y)*6371};
const HOL={"12-25":"Christmas Day","12-26":"the Day of Goodwill","12-31":"New Year's Eve","01-01":"New Year's Day","01-02":"the second New Year's day"};
const types={};D.types.forEach(t=>{types[t[0]]={id:t[0],n:t[1],ic:t[2],c:t[3]}});
const FOOD={breakfast:"b",lunch:"l",dinner:"d"},MEALN={b:"breakfast",l:"lunch",d:"dinner"};
const list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];

/* ---------- getting from A to B ---------- */
const nearArea=at=>{let b="city",d=1e9;for(const n of N){const k=km(at,D.pts[n]);if(k<d){d=k;b=n}}return b};
const mxm=(a,b)=>{let i=NI[a],j=NI[b];if(i==null||j==null)return 25;if(i===j)return 0;if(i>j)[i,j]=[j,i];return D.mx[i][j-i-1]};
const ATL={clifton:1,campsbay:1,llandudno:1,houtbay:1},SOUTH={noordhoek:1,kommetjie:1},SOUTH2={capepoint:1,simonstown:1,kalkbay:1,silvermine:1};
const viaChap=(a,b)=>{const f=(x,y)=>(ATL[x]&&SOUTH[y])||(x==="chapmans"&&(SOUTH[y]||SOUTH2[y]||ATL[y]))||(x==="houtbay"&&SOUTH2[y]&&y==="capepoint");return !!(f(a,b)||f(b,a))};
const BUSY={clifton:1,campsbay:1,llandudno:1,houtbay:1};
function leg(a,b,t){
  if(!a||!b||!a.at||!b.at)return {min:20,mode:"ride",km:0};
  const k=km(a.at,b.at);
  if(k<.12)return {min:k<.03?0:5,mode:"walk",km:k};
  if(k<1.15&&!(a.steep||b.steep))return {min:r5(k*1.25/4.8*60+1),mode:"walk",km:k};
  const A=a.a||nearArea(a.at),B=b.a||nearArea(b.at);
  let m=mxm(A,B);
  if(!m)m=k*1.45/24*60+1;else m+=Math.min(6,(km(a.at,D.pts[A])+km(b.at,D.pts[B]))*.9);
  const v=viaChap(A,B);
  if(v)m+=12;
  if((BUSY[A]||BUSY[B])&&t>=11*60&&t<19*60)m*=1.2;      // beach traffic in the holidays
  return {min:r5(m*1.12+4),mode:"ride",km:k*1.35,chap:v};
}

/* ---------- opening hours ---------- */
function hours(p,iso){
  if(p.on&&!p.on.includes(iso))return null;
  const md=iso.slice(5);let o;
  if(p.x&&md in p.x)o=p.x[md];else o=Array.isArray(p.o)?p.o[wd(iso)]:p.o;
  if(o==null)return null;
  return o.split(",").map(s=>s.split("-").map(hm));
}
const hoursText=(p,iso)=>{const w=hours(p,iso);return w?w.map(x=>T(x[0])+" to "+(x[1]>=1439?"late":T(x[1]))).join(" and "):null};
const always=p=>typeof p.o==="string"&&hm(p.o.split("-")[0])<=360&&hm(p.o.split("-").pop())>=1140&&!p.x;
function whyClosed(p,iso){
  if(p.on)return p.n+" only happens on "+list(p.on.map(dLong))+".";
  const md=iso.slice(5);
  if(p.x&&md in p.x&&p.x[md]===null)return p.n+" is closed on "+dLong(iso)+".";
  return p.n+" is closed on "+dName(iso)+"s.";
}
const best=p=>(p._b||(p._b=p.b.split("-").map(hm)));
const slotsOf=p=>(p._s||(p._s=(p.slots||[]).map(hm)));

/* ---------- weather, when a forecast is on the phone ---------- */
const ZONE={blouberg:"blouberg",atlantis:"blouberg",muizenberg:"false",kalkbay:"false",simonstown:"false",silvermine:"false",tokai:"false",noordhoek:"point",kommetjie:"point",chapmans:"point",capepoint:"point",stellenbosch:"wine",helshoogte:"wine",franschhoek:"wine",babylonstoren:"wine",boschendal:"wine"};
function wxAt(ctx,a,h){const w=ctx.wx;if(!w||!w.z)return null;const g=w.z[ZONE[a]||"city"]||w.z.city;if(!g)return null;const r=g[ctx.date];return r&&r[h]?{t:r[h][0],w:r[h][1],g:r[h][2],r:r[h][3]}:null}
function wxSpan(ctx,p,s,e){
  let n=0,o={t:-99,w:0,g:0,r:0};
  for(let h=Math.floor(s/60);h<=Math.min(23,Math.floor((e-1)/60));h++){const x=wxAt(ctx,p.a,h);if(!x)continue;n++;o.t=Math.max(o.t,x.t);o.w=Math.max(o.w,x.w);o.g=Math.max(o.g,x.g);o.r=Math.max(o.r,x.r)}
  if(!n)return null;
  if(p.shelter){o.w*=.6;o.g*=.6}
  return o;
}

/* ---------- one visit ---------- */
function earliest(p,ctx){
  if(ctx.pins&&ctx.pins[p.id]!=null)return ctx.pins[p.id];
  if(p.t==="lunch")return 11*60+45;
  if(p.t==="dinner")return 18*60+15;
  if(p.t==="views"&&p.set)return Math.max(best(p)[0]-15,(ctx.sun?ctx.sun[1]:1200)+5-p.m);   // be there when the sun goes down
  if(p.t==="night")return best(p)[0]-15;
  if(p.id==="concert")return hm("16:05");
  return 0;
}
function roleOf(p,s){
  if(!p.meal)return "";
  if(p.meal.includes("b")&&s<10*60+50)return "b";
  if(p.meal.includes("l")&&s>=11*60+15&&s<=15*60)return "l";
  if(p.meal.includes("d")&&s>=17*60+15&&p.t!=="night")return "d";
  return FOOD[p.t]||"";
}
function visit(p,arr,ctx,st){
  const pin=ctx.pins&&ctx.pins[p.id],w=st.h[p.id];
  let s=Math.max(arr,earliest(p,ctx)),e,c=0,f=[];
  const minStay=p.m<=60?Math.min(p.m,40):Math.round(p.m*.65);
  if(p.set&&p.t!=="views"&&pin==null){const b0=best(p)[0]-15;if(s<b0&&b0-s<=120&&b0+p.m<=(ctx.limit?ctx.limit.at-30:1440))s=b0}   // a beach that is best late: wait a little for it
  if(pin!=null){if(arr>pin+5){f.push("latepin");c+=60+(arr-pin)*3;s=arr}else s=pin}
  else if(p.slots){const n=slotsOf(p).find(x=>x>=s-5);if(n!=null)s=Math.max(n,Math.min(s,n+5)===s?s:n);else{f.push("noslot");c+=260}}
  if(!w){f.push("closed");c+=420;e=s+p.m}
  else{
    let q=w.find(x=>Math.max(s,x[0])<=x[1]-minStay);
    if(!q){f.push("late");c+=220+Math.max(0,s-w[w.length-1][1]);e=s+p.m}
    else{s=Math.max(s,q[0]);e=Math.min(s+p.m,q[1]);if(e<s+p.m*.75){f.push("short");c+=30}}
  }
  if(pin==null)s=r5(s),e=Math.max(e,s+20);
  // the good time to be there
  const b=best(p);
  const off=s<b[0]?b[0]-s:s>b[1]?s-b[1]:0;
  if(off&&pin==null)c+=Math.min(110,off*(p.set?.7:p.meal&&FOOD[p.t]?.9:.35));
  const sun=ctx.sun||[335,1200];
  if(p.day&&e>sun[1]-15){f.push("dark");c+=60+(e-sun[1]+15)*2}
  if(p.set&&p.t==="views"&&(e<sun[1]-25||s>sun[1]-5)){f.push("nosunset");c+=45}
  if(p.crowdMid&&s>=600&&s<900)c+=12;
  const x=wxSpan(ctx,p,s,e);
  if(x){
    if(p.wmax&&x.w>p.wmax){f.push("wind");c+=Math.min(130,20+(x.w-p.wmax)*5)}
    if((p.e>1&&x.t>=27)||(p.sun&&x.t>=31)){f.push("heat");c+=40}
    else if(p.e>1&&p.sun&&s>=10*60+30&&s<15*60)c+=26;             // a hard walk in the midday sun, even on a mild day
    if((p.out||p.rainbad)&&x.r>=55){f.push("rain");c+=35}
  }else{
    if(p.wmax&&p.wmax<=36&&s>=12*60)c+=(40-p.wmax)*1.6;       // the wind usually builds after noon
    if(p.e>1&&s>=10*60+30&&s<15*60)c+=28;
  }
  if(p.e>1&&st.full>s-60){f.push("fullbelly");c+=25}
  if(p.clear&&st.wine){f.push("wine");c+=170}
  if(p.t==="breakfast"&&st.n){f.push("lateb");c+=st.first<=510?8:95}          // breakfast comes first, unless the day starts with an early walk
  const role=roleOf(p,s);
  if(p.market&&role!=="d"&&st.b&&s<st.b+170&&!(p.k==="shop")){f.push("mktb");c+=70}
  if(role&&st["r"+role]&&role===FOOD[p.t]){f.push("two");c+=45}
  if(role==="b"&&s>11*60)c+=(s-660)*1.5;
  return {id:p.id,p,s,e,c,f,role,x};
}

/* ---------- a whole order ---------- */
function newState(h){return {h,wine:0,full:0,b:0,n:0,first:0}}
function step(st,v){
  const n={...st};const p=v.p;if(!n.n)n.first=v.s;n.n++;
  if(p.alc)n.wine=1;
  if(v.role==="l"||v.role==="d")n.full=v.e;
  if(v.role==="b")n.b=v.e;
  if(v.role)n["r"+v.role]=1;
  return n;
}
function run(order,ctx,hrs){
  const base=ctx.base||{at:D.pts.city||[-33.92,18.42]};
  let st=newState(hrs||hoursFor(order,ctx)),loc=base,t=null,cost=0,travel=0,wait=0;const stops=[];
  for(let i=0;i<order.length;i++){
    const p=P[order[i]],l=leg(loc,p,t==null?ctx.start:t);
    const arr=t==null?ctx.start:t+l.min;
    const v=visit(p,arr,ctx,st);
    v.leg=l;v.wait=i?Math.max(0,v.s-arr):0;v.arr=arr;
    if(t==null){v.leave=v.s-l.min;v.idle=Math.max(0,v.s-ctx.start)}
    travel+=l.min;wait+=v.wait;
    cost+=l.min*(l.mode==="walk"?.6:1)+Math.max(0,v.wait-15)*.3+v.c+(v.idle||0)*.12;
    stops.push(v);st=step(st,v);t=v.e;loc=p;
  }
  let home=null;
  if(stops.length){home=leg(loc,base,t);travel+=home.min;cost+=home.min*.7;
    const back=t+home.min;
    const lim=ctx.limit?ctx.limit.at:1440;
    if(back>lim)cost+=150+(back-lim)*3;
    if(back>(ctx.end||1380))cost+=(back-(ctx.end||1380))*1.2;}
  return {order:order.slice(),stops,home,travel,wait,cost,back:stops.length?t+home.min:null,leave:stops.length?stops[0].leave:null};
}
const hoursFor=(ids,ctx)=>{const h={};ids.forEach(id=>{h[id]=hours(P[id],ctx.date)});return h};
/* Best order: tries every order, but stops early on a path that is already worse than the best one. */
function solve(ids,ctx){
  ids=ids.slice().sort();                                 // same picks, same answer
  if(!ids.length)return run([],ctx);
  const hrs=hoursFor(ids,ctx),base=ctx.base||{at:D.pts.city};
  // a first good guess: by the middle of the best time, then swap neighbours
  let bo=ids.slice().sort((a,b)=>{const x=best(P[a]),y=best(P[b]);const pa=ctx.pins&&ctx.pins[a]!=null?ctx.pins[a]:(x[0]+x[1])/2,pb=ctx.pins&&ctx.pins[b]!=null?ctx.pins[b]:(y[0]+y[1])/2;return pa-pb||(a<b?-1:1)});
  let br=run(bo,ctx,hrs);
  for(let go=1,k=0;go&&k<12;k++){go=0;
    for(let i=0;i<ids.length&&!go;i++)for(let j=0;j<ids.length&&!go;j++){if(i===j)continue;const o=br.order.slice();const [x]=o.splice(i,1);o.splice(j,0,x);const r=run(o,ctx,hrs);if(r.cost<br.cost-.01){br=r;go=1}}}
  if(ids.length>7){                                        // many places: improve pairs too, no full search
    for(let go=1,k=0;go&&k<8;k++){go=0;for(let i=0;i<ids.length&&!go;i++)for(let j=i+1;j<ids.length&&!go;j++){const o=br.order.slice();const seg=o.splice(i,j-i+1).reverse();o.splice(i,0,...seg);const r=run(o,ctx,hrs);if(r.cost<br.cost-.01){br=r;go=1}}}
    return br}
  let nodes=0,bc=br.cost,bb=br.order;const used={},path=[];
  (function dfs(loc,t,cost,st){
    if(nodes>20000)return;
    if(path.length===ids.length){const r=run(path,ctx,hrs);if(r.cost<bc-.01){bc=r.cost;bb=path.slice()}return}
    const next=[];
    for(const id of ids){if(used[id])continue;nodes++;
      const p=P[id],l=leg(loc,p,t==null?ctx.start:t),arr=t==null?ctx.start:t+l.min,v=visit(p,arr,ctx,st);
      const c=cost+l.min*(l.mode==="walk"?.6:1)+(t==null?Math.max(0,v.s-ctx.start)*.12:Math.max(0,v.s-arr-15)*.3)+v.c;
      if(c<bc)next.push([c,id,v])}
    next.sort((a,b)=>a[0]-b[0]);
    for(const [c,id,v] of next){if(c>=bc)break;used[id]=1;path.push(id);dfs(P[id],v.e,c,step(st,v));path.pop();used[id]=0}
  })(base,null,0,newState(hrs));
  return run(bb,ctx,hrs);
}
function build(day,ctx){
  const c={...ctx,start:day.start||ctx.start||540,end:day.end||ctx.end||1380,pins:day.pins||{},drive:day.drive};
  if(c.base&&!c.base.a)c.base={...c.base,a:nearArea(c.base.at)};
  const ids=[...new Set(day.picks||[])].filter(id=>P[id]);
  const shut=ids.filter(id=>!hours(P[id],c.date)),open=ids.filter(id=>!shut.includes(id));
  let r;
  if(day.order){const o=day.order.filter(id=>open.includes(id));open.forEach(id=>{if(!o.includes(id))o.push(id)});r=run(o,c);r.manual=1}
  else r=solve(open,c);
  r.ctx=c;r.shut=shut;r.cost+=shut.length*300;return r;
}

/* ---------- does the day make sense ---------- */
const W={bad:130,warn:42,info:0};
const drives=r=>r.stops.reduce((a,v)=>a+(v.leg.mode==="ride"?v.leg.min:0),0)+(r.home&&r.home.mode==="ride"?r.home.min:0);
function without(r,id){const o=r.order.filter(x=>x!==id);return run(o,r.ctx)}
function check(r){
  const ctx=r.ctx,out=[],add=(lv,k,t,d,ids)=>out.push({lv,k,t,d,ids:ids||[]});
  (r.shut||[]).forEach(id=>add("bad","closed",P[id].n+" is closed that day",whyClosed(P[id],ctx.date).replace(P[id].n,"It"),[id]));
  if(!r.stops.length)return out;
  const S=r.stops,sun=ctx.sun||[335,1200],md=ctx.date.slice(5),has=k=>S.filter(v=>v.f.includes(k));
  const nm=v=>v.p.n;
  has("late").forEach(v=>{const w=hours(v.p,ctx.date),l=w[w.length-1];add("bad","late","Too late for "+nm(v),"You would get there at "+T(v.arr)+". It closes at "+T(l[1])+".",[v.id])});
  has("noslot").forEach(v=>add("bad","late","You miss the last start at "+nm(v),"The last one starts at "+T(slotsOf(v.p).slice(-1)[0])+", you would be there at "+T(v.arr)+".",[v.id]));
  has("latepin").forEach(v=>add("bad","late","You can't be at "+nm(v)+" in time","You fixed it for "+T(ctx.pins[v.id])+", but you would get there at "+T(v.arr)+".",[v.id]));
  has("short").forEach(v=>add("warn","short","Only "+dur(v.e-v.s)+" at "+nm(v),"It closes at "+T(v.e)+". Most people stay about "+dur(v.p.m)+".",[v.id]));
  if(ctx.limit&&r.back>ctx.limit.at)add("bad","limit","The day is too long for "+ctx.limit.why,"You would be back at "+T(r.back)+", but you should be back by "+T(ctx.limit.at)+".",[S[S.length-1].id]);
  has("wine").forEach(v=>add("bad","wine",nm(v)+" comes after wine","You need a clear head for this one. Do it first and drink later.",[v.id]));
  has("dark").forEach(v=>add("bad","dark",nm(v)+" would end in the dark","You would finish at "+T(v.e)+" and the sun sets around "+T(sun[1])+". This is only safe in daylight.",[v.id]));
  // distance
  const dr=drives(r),far=S.map(v=>({v,s:dr-drives(without(r,v.id))})).sort((a,b)=>b.s-a.s);
  const fx=S.length>1&&far[0].s>=50?far[0]:null;
  if(fx)add(fx.s>=100||dr>=240?"bad":"warn","far",nm(fx.v)+" is far from the rest","It adds "+dur(fx.s)+" of driving. That makes "+dur(dr)+" in cars for the whole day.",[fx.v.id]);
  else if(dr>=150)add(dr>=240?"bad":"warn","drive",dur(dr)+" in cars","That is a lot for one day. Under 2 hours feels relaxed.",[]);
  if(r.manual&&S.length>2){const b=solve(r.order,ctx),rc=r.cost-(r.shut||[]).length*300;if(b.cost<rc-15){const sv=drives(r)-drives(b);add(sv>=30?"warn":"info","order",sv>=10?"This order drives back and forth":"Another order fits better",sv>=10?"The best order saves "+dur(sv)+" of driving.":"The best order puts more places at their best time.",[])}}
  // too much
  if(r.back>(ctx.end||1380)+20&&!ctx.limit)add("warn","long","You are back at "+T(r.back),"That is a long day. Leave one thing out or start earlier.",[]);
  const eff=S.reduce((a,v)=>a+(v.p.e||0),0),hard=S.filter(v=>v.p.e>1);
  if(hard.length>1&&eff>4)add("warn","tired","Two hard things in one day",list(hard.map(nm))+" both cost a lot of energy.",hard.map(v=>v.id));
  const act=S.filter(v=>!FOOD[v.p.t]);if(act.length>5)add("warn","full",act.length+" places besides the meals","You would rush from one to the next. Four or five feel good.",[]);
  const wineS=S.filter(v=>v.p.t==="wine");if(wineS.length>2)add("warn","many",wineS.length+" wine farms is a lot","Two tastings are enough to still enjoy the second one.",wineS.map(v=>v.id));
  // weather
  has("wind").forEach(v=>add(v.x.w>v.p.wmax*1.3?"bad":"warn","wind","Too windy for "+nm(v),"About "+Math.round(v.x.w)+" km/h of wind around "+T(v.s)+", and "+v.p.wwhy+".",[v.id]));
  if(!(ctx.wx&&ctx.wx.z&&ctx.wx.z.city&&ctx.wx.z.city[ctx.date])){const w=S.filter(v=>v.p.wmax&&v.p.wmax<=30&&v.s>=720);w.slice(0,1).forEach(v=>add("info","wind0","Check the wind for "+nm(v),"No forecast on this phone yet. The wind usually gets strong after lunch at this time of year.",[v.id]))}
  has("heat").forEach(v=>add("warn","heat","Hot for "+nm(v),"About "+Math.round(v.x.t)+"° at that time"+(v.p.sun?" and there is no shade":"")+". Go early in the morning.",[v.id]));
  has("rain").forEach(v=>add("warn","rain","Rain is likely at "+nm(v),"The chance is about "+Math.round(v.x.r)+"% around "+T(v.s)+".",[v.id]));
  // sunset
  has("nosunset").forEach(v=>add("warn","sunset","You miss the sunset at "+nm(v),"You are there from "+T(v.s)+" to "+T(v.e)+". The sun sets around "+T(sun[1])+".",[v.id]));
  // food
  has("lateb").forEach(v=>{if(S[0].s>510)add("info","lateb","Breakfast is not the first stop",nm(v)+" comes at "+T(v.s)+".",[v.id])});
  has("mktb").forEach(v=>add("warn","mktb","Food market right after breakfast","You won't be hungry at "+nm(v)+". Skip breakfast that day or go to the market for lunch.",[v.id]));
  const ro={};S.forEach(v=>{if(v.role)(ro[v.role]=ro[v.role]||[]).push(v)});
  ["b","l","d"].forEach(k=>{const m=(ro[k]||[]).filter(v=>FOOD[v.p.t]===k);if(m.length>1)add("warn","two","Two places for "+MEALN[k],list(m.map(nm))+". Keep the one you like more.",m.map(v=>v.id))});
  const miss=[],first=S[0].s,last=S[S.length-1].e;
  if(!ro.b&&first<=10*60+30)miss.push("breakfast");
  if(!ro.l&&first<=12*60+30&&last>=13*60+30)miss.push("lunch");
  if(!ro.d&&last>=19*60)miss.push("dinner");
  if(miss.length&&S.length>1)add("info","meal","No place for "+list(miss)+" yet","See the ideas below for one that is close.",miss);
  has("fullbelly").forEach(v=>add("info","belly",nm(v)+" right after a meal","Leave an hour in between or eat after it.",[v.id]));
  // getting back and safety
  const nr=S.filter(v=>v.p.noride);if(nr.length&&!ctx.drive)add("warn","noride","No Uber back from "+list(nr.map(nm)),"There is hardly any signal and no cars wait there. Go with a friend who drives, or book a driver or a tour.",nr.map(v=>v.id));
  const fr=S.filter(v=>v.p.far&&!v.p.noride);if(fr.length&&!ctx.drive&&fr.some(v=>v.e>=17*60))add("info","farback","Order the ride back early from "+nm(fr.find(v=>v.e>=17*60)),"Few cars wait that far south, above all in the evening.",fr.map(v=>v.id));
  const cr=S.filter(v=>v.p.crime);cr.forEach(v=>{const late=v.e>sun[1]-90||v.s<sun[0]+45;add(late?"bad":"info","crime",late?"Not at this hour: "+nm(v):"Stay with others on "+nm(v),typeof v.p.crime==="string"?v.p.crime:"There have been robberies on this path. Go in full daylight when many people are there and take only what you need.",[v.id])});
  const lo=S.filter(v=>v.p.lonely&&!v.p.crime);if(lo.length)add("info","lonely","Quiet paths: "+list(lo.map(nm)),"Don't walk there alone, and tell somebody where you are.",lo.map(v=>v.id));
  if(wd(ctx.date)===0||HOL[md]){const q=S.filter(v=>v.p.quietSun);if(q.length)add("info","quiet",list(q.map(nm))+(q.length>1?" are":" is")+" quiet that day","Many shops are shut on "+(HOL[md]||"Sundays")+" and the streets are empty. Stay where people are.",q.map(v=>v.id))}
  const nt=S.filter((v,i)=>i&&v.leg.mode==="walk"&&v.leg.min>5&&v.arr>=sun[1]+15);if(nt.length||(r.home&&r.home.mode==="walk"&&last>sun[1]))add("info","night","Take an Uber after dark, even for short ways","That goes for the way to "+(nt.length?nm(nt[0]):"your bed")+".",nt.map(v=>v.id));
  const ch=S.filter(v=>v.leg.chap||v.p.a==="chapmans");if(ch.length)add("info","chap","Chapman's Peak Drive is on your way","R68 toll, waits of about 20 minutes for repairs, and it can close after rockfalls. Check the road the same day.",[ch[0].id]);
  // to do
  const bk=S.filter(v=>v.p.bk);if(bk.length)add("info","book","Book first: "+list(bk.map(nm)),bk.length===1?bk[0].p.bk+".":"These fill up in the holidays.",bk.map(v=>v.id));
  const nh=S.filter(v=>v.p.nohrs);const hx=HOL[md]?S.filter(v=>!v.p.nohrs&&!always(v.p)&&!(v.p.x&&md in v.p.x)):[];
  if(nh.length||hx.length)add("info","hours","Check the hours of "+list([...nh,...hx].map(nm)),HOL[md]?"It is "+HOL[md]+" and I couldn't confirm the hours for that day.":"I couldn't confirm the opening hours.",[...nh,...hx].map(v=>v.id));
  const rank={bad:0,warn:1,info:2};
  return out.map((x,i)=>[x,i]).sort((a,b)=>rank[a[0].lv]-rank[b[0].lv]||a[1]-b[1]).map(x=>x[0]);
}
const points=is=>is.reduce((a,x)=>a+W[x.lv],0);
function rate(r){const is=check(r);const bad=is.filter(x=>x.lv==="bad").length,warn=is.filter(x=>x.lv==="warn").length;
  return {issues:is,bad,warn,score:r.cost+points(is),v:bad?"bad":warn>1?"warn":warn?"ok":"good",
    t:!r.stops.length&&!bad?"":bad?(bad===1?"One thing doesn't work":bad+" things don't work"):warn?(warn===1?"Works, with one thing to watch":"Works, with "+warn+" things to watch"):"This day works well"}}

/* ---------- better ideas ---------- */
const near=(r,p)=>{let b=null;r.stops.forEach(v=>{const l=leg(v.p,p,v.e);if(!b||l.min<b.min)b={min:l.min,mode:l.mode,v}});return b};
const by=l=>l.min+" min "+(l.mode==="walk"?"on foot":"by car");
function like(p){const o=[];(p.alt||[]).forEach(id=>{if(P[id])o.push(P[id])});D.places.forEach(q=>{if(q.id!==p.id&&q.t===p.t&&(q.k===p.k||FOOD[p.t]||p.t==="night"&&q.t==="night")&&!o.includes(q))o.push(q)});return o}
function insertBest(order,id,ctx){let b=null;for(let i=0;i<=order.length;i++){const o=order.slice();o.splice(i,0,id);const r=run(o,ctx);if(!b||r.cost<b.cost)b=r}b.ctx=ctx;return b}
const BADF=["late","noslot","dark","wind","wine","nosunset","heat","rain","two","mktb"];
function ideas(day,ctx,opt){
  opt=opt||{};let r=build(day,ctx);if(!r.stops.length&&!r.shut.length)return [];
  const out=[],push=x=>{if(x.gain>=(x.min||24))out.push(x)};
  const full=(ids,d2)=>{const d={...day,...(d2||{}),picks:ids,order:null};const q=build(d,ctx);return {r:q,R:rate(q),d}};
  let R=rate(r);
  // 1 a better order. Everything after this is measured against the best order.
  if(r.manual){const q=full(day.picks);const g=R.score-q.R.score;if(g>15){const sv=drives(r)-drives(q.r);
      const gone=R.issues.find(x=>x.lv==="bad"&&!q.R.issues.some(y=>y.k===x.k));
      push({k:"order",ic:"sort",t:"Use the best order",why:gone?fixText(gone,q)+(sv>=10?" You also drive "+dur(sv)+" less.":""):sv>=10?"You see the same places and drive "+dur(sv)+" less.":"The same places, each at its better time of day.",gain:g+400,min:15,day:{order:null}})}
    r=q.r;R=q.R}
  const C=r.ctx,base=R.score,dr0=drives(r),diff=q=>dr0-drives(q);
  const inDay=new Set(day.picks);
  // 2 swap one place for a similar one that fits better
  const swap=(p,v,rest)=>{
    const mine=R.issues.filter(x=>x.ids.includes(p.id)&&x.lv!=="info"),c=[];
    like(p).forEach(q=>{if(inDay.has(q.id)||!hours(q,C.date))return;
      if((q.noride||q.crime)&&!(p.noride||p.crime))return;
      const n=insertBest(rest,q.id,C),nv=n.stops.find(x=>x.id===q.id);
      if(nv.f.some(f=>BADF.includes(f)))return;
      c.push([n.cost+Math.max(0,q.lv-p.lv)*10+(q.t!==p.t||q.k!==p.k&&!FOOD[p.t]?14:0)+(q.nohrs?20:0),q.id])});
    c.sort((a,b)=>a[0]-b[0]||(a[1]<b[1]?-1:1));
    for(const [,id] of c.slice(0,3)){const ids=day.picks.map(x=>x===p.id?id:x),q=full(ids),qp=P[id];
      const g=base-q.R.score-Math.max(0,qp.lv-p.lv)*10-(qp.t!==p.t?14:0);
      if(g<26||q.R.bad>R.bad)continue;
      const why=swapWhy(p,qp,q.r.stops.find(x=>x.id===id),mine,diff(q.r),C,q.r);if(!why)continue;
      push({k:"swap",ic:"swap",from:p.id,to:id,t:qp.n+" instead of "+p.n,why,gain:g,day:{picks:ids,order:null}});break}};
  r.shut.forEach(id=>swap(P[id],null,r.order));
  r.stops.forEach(v=>{if(C.pins[v.id]==null)swap(v.p,v,r.order.filter(x=>x!==v.id))});
  // 3 a better day for one place
  const lo=R.issues.some(x=>["drive","long","limit","full"].includes(x.k));
  (opt.days||[]).forEach(o=>{if(o.date===C.date)return;
    [...r.shut,...r.order].forEach(id=>{const p=P[id],mine=R.issues.filter(x=>x.ids.includes(id)&&x.lv!=="info"&&x.k!=="two");
      if(!mine.length&&!lo||p.on||C.pins[id]!=null||day.picks.length<2)return;
      const od=o.day||{picks:[]},op=od.picks||[];if(op.includes(id)||!hours(p,o.date))return;
      if(FOOD[p.t]&&op.some(x=>P[x]&&P[x].t===p.t))return;
      const a0=build(od,o.ctx),A0=rate(a0),a1=build({...od,picks:[...op,id],order:null},o.ctx),A1=rate(a1),b1=full(day.picks.filter(x=>x!==id));
      const vv=a1.stops.find(x=>x.id===id);if(!vv||vv.f.some(f=>BADF.includes(f))||A1.bad>A0.bad)return;
      const g=(base-b1.R.score)-Math.max(0,A1.score-(a0.stops.length?A0.score:0)-(a0.stops.length?0:60))-26;
      const nb=a0.stops.length?near(a0,p):null;
      let why=mine[0]?moveWhy(mine[0],{p},vv,o,C.date):"This day is too full with it.";
      if(nb&&nb.min<=20)why+=" It is also close to "+nb.v.p.n+" on that day.";
      push({k:"move",ic:"calendar",from:id,date:o.date,t:"Move "+p.n+" to "+dFar(o.date,C.date),why,gain:g+(nb&&nb.min<=20?15:0),day:{picks:day.picks.filter(x=>x!==id),order:null},other:{date:o.date,picks:[...op,id]}})})});
  // 4 start earlier or later
  [[-90],[-60],[60]].forEach(([m])=>{const st=C.start+m;if(st<390||st>690)return;const q=full(day.picks,{start:st});const g=base-q.R.score;
    const gone=R.issues.filter(x=>x.lv!=="info"&&!["drive","order","far","full","tired"].includes(x.k)&&!q.R.issues.some(y=>y.k===x.k));
    if(g>=38&&gone.length&&q.R.bad<=R.bad)push({k:"start",ic:"clock",t:"Start at "+T(st),why:fixText(gone[0],q),gain:g-14,day:{start:st,order:null}})});
  // 5 a meal that is missing
  const ms=R.issues.find(x=>x.k==="meal");
  if(ms)ms.ids.forEach(ty=>{let b=null;D.places.forEach(q=>{if(inDay.has(q.id)||q.t!==ty||q.nohrs||q.lv>3||!hours(q,C.date))return;
      const n=insertBest(r.order,q.id,C),nv=n.stops.find(x=>x.id===q.id);if(nv.f.length||nv.role!==FOOD[ty])return;
      const c=n.cost-r.cost+q.lv*4;if(!b||c<b.c)b={c,q,n,nv}});
    if(b){const o=b.n.order,i=o.indexOf(b.q.id),pv=P[o[i>0?i-1:1]],add=Math.max(0,drives(b.n)-dr0),l=i>0?b.nv.leg:leg(b.q,pv,b.nv.e);
      push({k:"meal",ic:"fork",to:b.q.id,t:b.q.n+" for "+ty,why:(l.min<=0?"Right next to "+pv.n:cap(by(l))+" from "+pv.n)+(add>=5?" and only "+dur(add)+" more driving":" and no extra driving")+". "+b.q.l+".",gain:66-Math.min(34,Math.max(0,b.c)*.35),day:{picks:[...day.picks,b.q.id],order:null}})}});
  // 6 a hole in the day
  {const gap=r.stops.map((v,i)=>({v,i,w:v.wait})).filter(x=>x.w>=80).sort((a,b)=>b.w-a.w)[0];
    if(gap){const pv=r.stops[gap.i-1];let b=null;D.places.forEach(q=>{if(inDay.has(q.id)||q.meal&&FOOD[q.t]||q.t==="night"||q.m>gap.w||q.noride||q.crime||q.lv>2||!hours(q,C.date))return;
        const o=r.order.slice();o.splice(gap.i,0,q.id);const n=run(o,C),nv=n.stops[gap.i],nx=n.stops[gap.i+1];if(nv.f.length||nx.s>gap.v.s+5)return;
        const c=n.travel-r.travel+Math.max(0,nv.s-best(q)[1])*.3+(r.stops.some(x=>x.p.t===q.t)?14:0)+(q.bk?8:0);if(!b||c<b.c||c===b.c&&q.id<b.q.id)b={c,q,n}});
      if(b&&b.c<35)push({k:"fill",ic:"plus",to:b.q.id,t:"Add "+b.q.n,why:"You have "+dur(gap.w)+" free after "+pv.p.n+", and it fits before "+gap.v.p.n+". "+b.q.l+".",gain:34-Math.max(0,b.c)*.4,min:18,day:{picks:[...day.picks,b.q.id],order:null}})}}
  // 7 leave one out
  if(R.issues.some(x=>["drive","long","limit","tired","far","full"].includes(x.k))&&r.stops.length>2){
    let b=null;r.stops.forEach(v=>{if(C.pins[v.id]!=null||FOOD[v.p.t])return;const q=full(day.picks.filter(x=>x!==v.id));const g=base-q.R.score-70;if(!b||g>b.g)b={g,v,q}});
    if(b){const sv=diff(b.q.r);push({k:"drop",ic:"minus",from:b.v.id,t:"Leave out "+b.v.p.n,why:sv>=20?"You save "+dur(sv)+" of driving and have more time for the rest.":"The rest gets calmer and you are back at "+T(b.q.r.back)+".",gain:b.g,day:{picks:day.picks.filter(x=>x!==b.v.id),order:null}})}}
  // 8 the food market can be the breakfast
  {const m=r.stops.find(v=>v.f.includes("mktb")&&v.p.meal.includes("b")),bf=r.stops.find(v=>v.p.t==="breakfast");
    if(m&&bf){const ids=day.picks.filter(x=>x!==bf.id),q=full(ids);push({k:"drop",ic:"minus",from:bf.id,t:"Have breakfast at the market",why:"Skip "+bf.p.n+". "+m.p.n+" has fresh bread, eggs and coffee, and you arrive hungry.",gain:base-q.R.score,day:{picks:ids,order:null}})}}
  // the strongest first, and one idea for each place. A swap or another day beats leaving it out.
  const same={};out.forEach(x=>{if((x.k==="swap"||x.k==="move")&&x.from)same[x.from]=1});
  const o2=out.filter(x=>!(x.k==="drop"&&same[x.from]&&!R.issues.some(y=>y.k==="limit"))).sort((a,b)=>b.gain-a.gain||(a.t<b.t?-1:1));
  const seen={},res=[];let mv=0;
  for(const x of o2){const key=x.from||(x.k+(x.k==="meal"?x.t.split(" for ").pop():""));if(seen[key]||x.to&&seen[">"+x.to])continue;if(x.to)seen[">"+x.to]=1;if(x.k==="move"&&++mv>2)continue;seen[key]=1;res.push(x);if(res.length>=(opt.max||4))break}
  return res;
}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function fixText(x,q){const v=q.r.stops.find(s=>x.ids.includes(s.id));
  if(v&&x.k==="heat")return "You do "+v.p.n+" at "+T(v.s)+", before it gets hot.";
  if(v&&x.k==="wind")return "You are at "+v.p.n+" at "+T(v.s)+", before the wind picks up.";
  if(v&&(x.k==="late"||x.k==="short"))return "Then you reach "+v.p.n+" at "+T(v.s)+" and have enough time there.";
  if(v&&x.k==="dark")return "Then you finish "+v.p.n+" at "+T(v.e)+", in daylight.";
  if(v&&x.k==="sunset")return "Then you are at "+v.p.n+" for the sunset.";
  if(v&&x.k==="wine")return "Then "+v.p.n+" comes before the wine.";
  if(x.k==="limit"||x.k==="long")return "You are back at "+T(q.r.back)+" with the same places.";
  if(x.k==="mktb")return "More time between breakfast and the food market.";
  return "The places fit better into the day.";}
function swapWhy(p,q,w,mine,sv,C,nr){
  const a=[],has=x=>mine.some(y=>y.k===x);
  if(has("closed"))a.push(p.n+" is closed that day. "+q.n+(always(q)?" is always open":" is open "+hoursText(q,C.date)));
  else if(has("late"))a.push("You reach it at "+T(w.s)+" with enough time, "+p.n+" would be shut");
  else if(has("wind"))a.push(q.in?"It is indoors, so the wind doesn't matter":q.shelter?"It is sheltered from the wind":"It copes better with the wind");
  else if(has("heat"))a.push(q.in?"It is cool inside":!q.sun?"There is more shade":"It takes less effort in the heat");
  else if(has("rain"))a.push(q.in?"It is indoors, so rain doesn't matter":"It works better in the rain");
  else if(has("sunset"))a.push("You are there at "+T(w.s)+", in time for the sunset");
  else if(has("dark"))a.push("You can do it in daylight");
  else if(has("crime"))a.push("It is the safer choice at that hour");
  else if(has("noride"))a.push("You can get an Uber both ways");
  else if(has("short"))a.push("You have the full "+dur(q.m)+" there");
  if(sv>=15){const nb=near({stops:nr.stops.filter(x=>x.id!==q.id)},q);a.push("You drive "+dur(sv)+" less"+(nb&&nb.min<=15?", because it is only "+by(nb)+" from "+nb.v.p.n:""))}
  if(!a.length)return "";
  return a.join(". ")+". "+q.l+".";
}
function moveWhy(w,v,vv,o,from){const d=dFar(o.date,from);
  if(w.k==="closed")return "It is open that day, "+hoursText(v.p,o.date)+".";
  if(w.k==="wind")return vv.x?"Only about "+Math.round(vv.x.w)+" km/h of wind then.":"The wind is calmer then.";
  if(w.k==="heat")return vv.x?"Only "+Math.round(vv.x.t)+"° then.":"It is cooler then.";
  if(w.k==="rain")return "It should stay dry on "+d+".";
  if(w.k==="far"||w.k==="drive")return "This day gets much shorter without it.";
  if(w.k==="late"||w.k==="short")return "You have enough time for it on "+d+".";
  if(w.k==="sunset")return "On "+d+" you are there for the sunset.";
  return "It fits better on "+d+".";}

/* ---------- which day is best for one place ---------- */
function fit(id,day,ctx){
  const p=P[id],w=hours(p,ctx.date);if(!w)return {v:"no",t:"Closed"};
  const d={...(day||{}),picks:[...new Set([...((day&&day.picks)||[]),id])],order:null};
  const r=build(d,ctx),R=rate(r),v=r.stops.find(x=>x.id===id),m=R.issues.filter(x=>x.ids.includes(id));
  const bad=m.find(x=>x.lv==="bad"),wa=m.find(x=>x.lv==="warn");
  if(R.issues.some(x=>x.k==="limit"))return {v:"no",t:"No time",r};
  const sh=x=>({late:"Too late",wind:"Windy",heat:"Hot",rain:"Rain",dark:"Dark",far:"Far",two:"2 "+(FOOD[p.t]?MEALN[FOOD[p.t]]+"s":"alike"),sunset:"No sunset",mktb:"After food",noride:"No Uber",wine:"After wine",short:"Short",crime:"Unsafe",tired:"Hard day"}[x.k]||"Tight");
  if(bad)return {v:"no",t:sh(bad),r};
  if(wa&&!(wa.k==="noride"))return {v:"ok",t:sh(wa),r};
  return {v:"good",t:v?T(v.s):"Fits",r};
}

/* puts one more place into an order that is kept as it is, never before position "from" (what is already behind you today) */
function insert(order,id,day,ctx,from){const r=build({...day,picks:order,order},ctx);if(!hours(P[id],ctx.date))return order.concat(id);
  let b=null;for(let i=Math.min(from||0,r.order.length);i<=r.order.length;i++){const o=r.order.slice();o.splice(i,0,id);const q=run(o,r.ctx);if(!b||q.cost<b.cost)b=q}return b.order}
/* the best day for one place, among all the days that are left (2.61: plus no longer asks for a day first).
   list: [{date, day, ctx, from}], from = how many stops of today are already behind you. Every day gets a verdict (good, ok, no),
   a time and the reason in a few words. The best day comes first. */
const SH2={late:"You would get there too late",noslot:"You would miss the last start",wind:"Too windy that day",heat:"Hot at that time",rain:"Rain is likely",dark:"It would get dark",far:"Far from the rest of that day",two:"There is already one like it that day",sunset:"You would miss the sunset",mktb:"Right after breakfast",wine:"It would come after wine",short:"Not much time there",crime:"Not safe at that hour",tired:"Two hard things in one day",full:"That day is already full",long:"The day gets very long",drive:"A lot of driving that day",limit:"No time that day",noride:"No Uber back, go with a friend who drives"};
function oneDay(id,o,i,open){
  const p=P[id],d0=o.day||{},had=d0.picks||[],w=hours(p,o.ctx.date);
  if(!w)return {date:o.date,v:"no",t:"Closed",why:"Closed",k:"closed",c:1e6+i};
  const a0=build(d0,o.ctx),R0=rate(a0),keep=o.from||d0.man;
  const r=build(keep?{...d0,picks:[...had,id],order:insert(d0.order||had,id,d0,o.ctx,o.from)}:{...d0,picks:[...had,id],order:null},o.ctx),R=rate(r),v=r.stops.find(x=>x.id===id);
  const mine=R.issues.filter(x=>x.lv!=="info"&&(x.ids.includes(id)||["full","long","drive","limit"].includes(x.k)&&!R0.issues.some(y=>y.k===x.k&&y.lv===x.lv)));
  const x=mine.find(y=>y.lv==="bad")||mine.find(y=>y.k!=="noride")||null,n=a0.stops.length,acts=a0.stops.filter(s=>!FOOD[s.p.t]).length;
  // what it costs that day, a little more for later days, and room to breathe: three or four things besides the meals
  const c=R.score-(n?R0.score:0)+i*3+(FOOD[p.t]?0:acts>=5?70:acts>=4?34:acts>=3?10:0)+(x?x.lv==="bad"?900:120:0);
  const why=[],nb=n?near(a0,p):null,few=open<=2,nbt=nb&&nb.min<=15?(nb.min<=1?"right next to "+nb.v.p.n:by(nb)+" from "+nb.v.p.n):"";
  if(p.on)why.push(p.on.length>1&&open>1?"it is on that day":"only on that day");
  else if(few)why.push(open>1?"open on two of your days":"only open that day");
  if(nbt)why.push(nbt);
  if(p.set&&p.t==="views"&&v&&!v.f.length)why.push("in time for the sunset");
  if(p.wmax&&v&&v.x&&!v.f.includes("wind"))why.push(v.x.w<=16?"light wind":"not too windy");
  else if(p.e>1&&v&&v.x&&!v.f.includes("heat"))why.push("not too hot");
  if(!n)why.push("the day is still free");else if(!why.length)why.push(R.v==="good"?"fits well with your other places":"there is still room");
  return {date:o.date,v:x?x.lv==="bad"?"no":"ok":"good",t:v?T(v.s):"",why:x?SH2[x.k]||x.t:cap(why.slice(0,2).join(", ")),k:x?x.k:"",near:cap(nbt),c,n};
}
function when(id,list){const open=list.filter(o=>hours(P[id],o.ctx.date)).length;return list.map((o,i)=>oneDay(id,o,i,open)).sort((a,b)=>a.c-b.c)}
/* a ready made day on a certain date: what is closed that day is replaced by the most similar open place, or left out */
function tidy(picks,ctx){let ids=picks.filter(id=>P[id]);
  for(let k=0;k<4;k++){const r=build({picks:ids},ctx);const id=r.shut[0]||r.stops.filter(v=>v.f.includes("late")||v.f.includes("noslot")).map(v=>v.id)[0];if(!id)break;let b=null;const rest=r.order.filter(x=>x!==id);
    like(P[id]).forEach(q=>{if(ids.includes(q.id)||!hours(q,ctx.date)||q.lv>P[id].lv+1||q.noride)return;const n=insertBest(rest,q.id,r.ctx),v=n.stops.find(x=>x.id===q.id);if(v.f.some(f=>BADF.includes(f)))return;if(!b||n.cost<b.c)b={c:n.cost,id:q.id}});
    ids=ids.map(x=>x===id?(b?b.id:null):x).filter(Boolean)}
  for(let k=0;k<ids.length&&ctx.limit;k++){const r=build({picks:ids},ctx);if(r.back<=ctx.limit.at||ids.length<3)break;   // a short day: leave out what makes it too long
    let b=null;ids.forEach(id=>{const q=build({picks:ids.filter(x=>x!==id)},ctx),c=q.back+(P[id].t==="lunch"||P[id].t==="breakfast"?60:0);if(!b||c<b.c)b={c,id}});ids=ids.filter(x=>x!==b.id)}
  return ids}
/* picture address on Wikimedia Commons, in one of the sizes they keep ready */
const enc=x=>encodeURIComponent(x).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
function pic(p,w){const f=enc(p.p[0].replace(/ /g,"_")),x=p.p[1];w=[250,330,500,960,1280].find(n=>n>=w)||1280;return "https://upload.wikimedia.org/wikipedia/commons/thumb/"+x[0]+"/"+x+"/"+f+"/"+w+"px-"+f}
const credit=p=>"Photo: "+(p.p[2]||"Wikimedia Commons")+", "+p.p[3]+", Wikimedia Commons";
root.CT={when,insert,tidy,pic,credit,P,types,build,run,solve,check,rate,ideas,fit,hours,hoursText,whyClosed,leg,drives,T,dur,hm,dName,dLong,nearArea,wxSpan,list,FOOD,MEALN,HOL,km};
if(typeof module!=="undefined")module.exports=root.CT;
})(typeof window!=="undefined"?window:globalThis);
