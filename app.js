const G="gravel",S="smashcourt / kunstgras";
const parken=[
 {n:"De Hoogkamp",p:[51.9958,5.8819],s:[G,S],l:null},
 {n:"Schaarsbergen",p:[52.0228,5.8704],s:[G],l:"Er is baanverlichting (mogelijk niet op alle banen). In de winter zijn niet alle banen open."},
 {n:"Molenbeke (ALTB)",p:[51.9842,5.9303],s:[G,S],l:"De smashcourtbanen hebben verlichting."},
 {n:"Malburgen",p:[51.9612,5.9247],s:[S],l:"De banen zijn verlicht."},
 {n:"De Groene Kamer",p:[51.999,5.9042],s:[S],l:"De banen zijn verlicht."},
 {n:"Presikhaaf",p:[51.9884,5.9574],s:[G],l:"6 van de 8 banen zijn verlicht."}];
const $=id=>document.getElementById(id);
const nu=()=>new Date().toLocaleString("sv-SE",{timeZone:"Europe/Amsterdam"}).replace(" ","T");
const nl=(n,d=0)=>n.toLocaleString("nl-NL",{maximumFractionDigits:d});
const q=new URLSearchParams(location.search);
let park=+q.get("park")||0, soort=q.get("soort"), dag=q.get("dag")||nu().slice(0,10),
    uur=+q.get("uur")||Math.min(22,Math.max(8,+nu().slice(11,13)+1)), data, alles, verzoek=0, pagina=0;
if(!q.get("dag")&&+nu().slice(11,13)>=22){dag=new Date(Date.parse(dag+"T12:00Z")+864e5).toISOString().slice(0,10);uur=9;}
const slot=u=>`${u}:00–${u+1}:00`;

function knoppen(id,lijst,actief,kies){
  $(id).replaceChildren(...lijst.map(([w,t])=>{
    const b=document.createElement("button");
    b.innerHTML=t;b.setAttribute("aria-pressed",w===actief);b.onclick=()=>kies(w);return b;}));
}
// Basisdroogtijd in minuten
function basis(mm,so){
  const i=mm<=1?0:mm<=3?1:mm<=5?2:3;
  return (so===G?[30,60,90,150]:[10,20,30,45])[i];
}
function factor(h,i){
  const t=h.temperature_2m[i],w=h.wind_speed_10m[i];let f=1;
  if(t>18&&h.is_day[i]&&h.cloud_cover[i]<50)f*=.7;
  if(w>=20)f*=.8;
  if(t<5)f*=2;else if(t<10)f*=1.5;
  if(h.relative_humidity_2m[i]>=90&&w<10)f*=1.5;
  if(!h.is_day[i])f*=1.3;
  return f;
}
// Per uur: niveau 0 droog, 1 nattig, 2 te nat, 3 niet spelen
function reken(d=data,so=soort){
  const h=d.hourly;let mm=0,deel=1,vorst=-99,sneeuw=-99;
  return h.time.slice(0,-1).map((_,i)=>{
    const r=h.precipitation[i+1]||0;
    if(h.temperature_2m[i]<=0)vorst=i;
    if(h.snowfall[i+1]>0)sneeuw=i;
    const duur=()=>basis(mm,so)*factor(h,i);
    let nat=false,rest=0;
    if(r>=.1){if(deel>=1)mm=0;mm+=r;deel=0;nat=true;}
    else if(deel<1){nat=true;rest=(1-deel)*duur();}
    const licht=so===S&&(mm<=1&&r<=.3||r<.1&&mm<=3&&deel>=.5);
    let n=nat?(licht?1:2):0;
    if(r<.1&&deel<1)deel+=60/duur();
    let reden="";
    if(i-sneeuw<24)reden="Sneeuw of smeltende sneeuw";
    else if(h.temperature_2m[i]<=1)reden="Vorst";
    else if(i-vorst<24)reden="Kans op opdooi";
    if(reden)n=3;
    return {n,reden,rest,regent:r>=.1};
  });
}
const namen=["Lekker spelen","Speelbaar, wel nattig","Nog te nat","Niet spelen"];
const kort=["droog","nattig","nat","dicht"], kleur=["#1d6b45","#7d5a00","#b4441a","#a3161f"];

const uren=Array.from({length:15},(_,k)=>k+8);
const index=(x,u)=>data.hourly.time.indexOf(`${x}T${String(u).padStart(2,"0")}:00`);
function besteUur(x,st){
  const h=data.hourly,onder=data.daily.sunset[data.daily.time.indexOf(x)].slice(11);
  const score=u=>{const k=index(x,u);return st[k].n*100+(h.precipitation_probability[k+1]||0)+h.wind_speed_10m[k]+2*Math.abs(h.apparent_temperature[k]-18)+(h.is_day[k]?0:15);};
  return uren.filter(u=>{const k=index(x,u);return h.time[k]>nu()&&st[k].n<2&&(parken[park].l||h.is_day[k]&&`${u+1}:00`.padStart(5,"0")<=onder);}).sort((a,b)=>score(a)-score(b))[0];
}
const naar=n=>{pagina=n;toon();scrollTo(0,0);};
const dagnaam=x=>x===nu().slice(0,10)?"Vandaag":new Date(x+"T12:00").toLocaleDateString("nl-NL",{weekday:"short",day:"numeric"});
function kaart(html,klik){const b=document.createElement("button");b.className="kaart";b.innerHTML=html;b.onclick=klik;return b;}
const label=n=>`<b style="color:${kleur[n]}">${namen[n]}</b>`;
const icoon=c=>c<=1?"☀️":c===2?"⛅":c<=48?"☁️":c>=71&&c<=77||c===85||c===86?"❄️":c>=95?"⛈️":"🌧️";

function paginas(st,dagen){
  const d=data.daily;
  $("p1").replaceChildren(...parken.map((p,i)=>kaart(`<b>${p.n}</b><br>`+p.s.map(so=>`${so}: ${label(reken(alles[i],so)[index(dag,uur)].n)}`).join("<br>"),()=>{park=i;data=alles[i];naar(0);})));
  $("p2").replaceChildren(...dagen.map(x=>{
    const u=besteUur(x,st);
    return kaart(`<b>${dagnaam(x)}</b><br>`+(u===undefined?"Geen geschikt uur":`Beste uur ${slot(u)}: ${label(st[index(x,u)].n)}`),()=>{if(u!==undefined){dag=x;uur=u;naar(0);}});}));
  const h=data.hourly,i=index(dag,uur),kol=[-2,-1,0,1,2].map(k=>i+k).filter(k=>k>=0&&k<st.length);
  const rij=(naam,f)=>`<tr><th>${naam}</th>${kol.map(k=>`<td class="${k===i?"kies":""}">${f(k)}</td>`).join("")}</tr>`;
  $("tabel").innerHTML=rij("Tijd",k=>`<button data-k="${k}">${h.time[k].slice(11)}</button>`)+rij("Baan",k=>`<b style="color:${kleur[st[k].n]}">${kort[st[k].n]}</b>`)+rij("Regen",k=>nl(h.precipitation[k+1],1)+" mm")+rij("Wind",k=>nl(h.wind_speed_10m[k])+" km/u")+rij("Temp.",k=>nl(h.temperature_2m[k])+"°");
  $("tabel").onclick=e=>{const k=e.target.dataset?.k;if(k){dag=h.time[k].slice(0,10);uur=Math.min(22,Math.max(8,+h.time[k].slice(11,13)));toon();}};
  $("vooruit").innerHTML=dagen.map(x=>{const n=d.time.indexOf(x);return `<div><b>${dagnaam(x)}</b><br><span style="font-size:1.8rem">${icoon(d.weather_code[n])}</span><br><b>${nl(d.temperature_2m_max[n])}°</b> ${nl(d.temperature_2m_min[n])}°<br>${nl(d.precipitation_sum[n],1)} mm<br>${nl(d.wind_speed_10m_max[n])} km/u</div>`;}).join("");
}
function toon(){
  knoppen("menu",["Baan","Parken","Week","Weer"].map((t,i)=>[i,t]),pagina,naar);
  [0,1,2,3].forEach(n=>$("p"+n).hidden=n!==pagina);
  $("parken").hidden=$("soorten").hidden=pagina===1;
  $("dagen").hidden=pagina===2;
  $("uren").hidden=pagina>=2;
  const p=parken[park];
  if(!p.s.includes(soort))soort=p.s[0];
  knoppen("parken",parken.map((x,i)=>[i,x.n]),park,i=>{park=i;if(alles)data=alles[i];toon();});
  knoppen("soorten",p.s.map(s=>[s,s]),soort,s=>{soort=s;toon();});
  if(!data)return;
  const h=data.hourly,d=data.daily,st=reken();
  const vandaag=nu().slice(0,10),dagen=d.time.filter(x=>x>=vandaag).slice(0,7);
  if(!dagen.includes(dag))dag=dagen[0];
  knoppen("dagen",dagen.map((x,i)=>[x,i===0&&x===vandaag?"Vandaag":new Date(x+"T12:00").toLocaleDateString("nl-NL",{weekday:"short",day:"numeric"})]),dag,x=>{dag=x;toon();});
  const idx=u=>h.time.indexOf(`${dag}T${String(u).padStart(2,"0")}:00`);
  knoppen("uren",uren.map(u=>{const i=idx(u);return [u,`${u}–${u+1}<small style="color:${u===uur?"inherit":kleur[st[i].n]}">${kort[st[i].n]}</small><small>${nl(h.temperature_2m[i])}° ${nl(h.precipitation[i+1],1)} mm</small>`];}),uur,u=>{uur=u;toon();});
  const i=idx(uur),s=st[i];
  $("kop").textContent=`${p.n}, ${slot(uur)}, ${soort}`;
  $("oordeel").textContent=namen[s.n];
  $("uitleg").textContent=s.n===3?s.reden+". Check de club.":s.n===2?(s.regent?"Het regent.":"De baan is nog aan het opdrogen."):s.n===1?"De baan is nattig.":"De baan is naar verwachting droog.";
  $("gevoel").textContent=`Voelt als ${nl(h.apparent_temperature[i])} °C`;
  $("cijfers").innerHTML=[["Temperatuur",nl(h.temperature_2m[i])+" °C"],["Regenkans",(h.precipitation_probability[i+1]??"–")+"%"],["Wind",nl(h.wind_speed_10m[i])+" km/u"],["Windstoten",nl(h.wind_gusts_10m[i+1])+" km/u"]].map(([a,b])=>`<div>${a}<b>${b}</b></div>`).join("");

  let droog="De baan is dan al droog.";
  if(s.n===3)droog="Niet te voorspellen bij "+s.reden.toLowerCase()+".";
  else if(s.n){
    const j=st.findIndex((x,k)=>k>=i&&(x.n===0||!x.regent&&x.rest<=60));
    if(j<0||st[j].n===3)droog="Voorlopig niet.";
    else{const t=new Date(h.time[j]+":00Z");t.setUTCMinutes(Math.ceil(st[j].rest/5)*5);
      const x=t.toISOString();droog=`Rond ${x.slice(11,16)}${x.slice(0,10)!==dag?" (op een latere dag)":""}, als het droog blijft.`;}
  }
  $("droog").textContent=droog;

  const di=d.time.indexOf(dag),op=d.sunrise[di].slice(11),onder=d.sunset[di].slice(11);
  const top=besteUur(dag,st);
  if(top===undefined)$("beste").textContent="Geen geschikt uur meer op deze dag.";
  else knoppen("beste",[[top,`${slot(top)}, ${kort[st[idx(top)].n]} (kies)`]],null,u=>{uur=u;toon();});
  const donker=`${uur+1}:00`.padStart(5,"0")>onder||`${uur}:00`.padStart(5,"0")<op;
  $("licht").textContent=`Zon op ${op}, onder ${onder}. ${donker?"Dit uur heb je (deels) baanverlichting nodig. ":"Dit uur is het licht genoeg. "}${p.l||"Verlichting hier niet bevestigd, vraag het de club."}`;
  paginas(st,dagen);
  history.replaceState(null,"","?"+new URLSearchParams({park,soort,dag,uur}));
}
async function laad(){
  const nr=++verzoek,lat=parken.map(p=>p.p[0]),lon=parken.map(p=>p.p[1]);data=alles=null;toon();
  $("oordeel").textContent="Weer ophalen…";
  try{
    const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,precipitation_probability,snowfall,cloud_cover,wind_speed_10m,wind_gusts_10m,is_day&daily=sunrise,sunset,weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&past_days=2&forecast_days=8&timezone=Europe%2FAmsterdam`);
    if(!r.ok)throw 0;
    const j=await r.json();if(nr!==verzoek)return;
    alles=j;data=j[park];toon();$("stand").textContent="Opgehaald om "+nu().slice(11,16)+".";
  }catch(e){
    if(nr!==verzoek)return;
    console.error(e);
    $("oordeel").textContent="Geen weergegevens";
    $("uitleg").textContent="Controleer je internet en tik op Ververs.";
    ["kop","gevoel","cijfers","uren","droog","beste","licht","p1","p2","tabel","vooruit"].forEach(id=>$(id).textContent="");
  }
}
$("ververs").onclick=laad;
$("deel").onclick=async()=>{
  if(!data)return;
  const text=`${$("kop").textContent}, ${new Date(dag+"T12:00").toLocaleDateString("nl-NL",{weekday:"long",day:"numeric",month:"long"})}: ${$("oordeel").textContent}. ${$("cijfers").children[0].lastChild.textContent}, wind ${$("cijfers").children[2].lastChild.textContent}.`;
  try{
    if(navigator.share)await navigator.share({text,url:location.href});
    else{await navigator.clipboard.writeText(text+" "+location.href);$("deel").textContent="Gekopieerd";}
  }catch(e){}
};
laad();
