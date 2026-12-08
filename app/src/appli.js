// Interface Manea : reprise à l'identique de la démo, branchée sur les vraies données (Supabase).
import { supabase } from "./supabase.js";
import { traduire } from "./outils.js";

const $=q=>document.querySelector(q);
const app=$('#app');
const T0=new Date();T0.setHours(0,0,0,0);
const add=n=>{const d=new Date(T0);d.setDate(d.getDate()+n);return d};
const fd=(n,o={day:'numeric',month:'long'})=>add(n).toLocaleDateString('fr-FR',o);
const atD=(n,h)=>{const d=add(n),[a,b]=h.split(':').map(Number);d.setHours(a,b,0,0);return d};
const iso=n=>{const x=add(n);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const CK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/* Équipe : chargée depuis Supabase (profils de l'agence) */
const STAFF=[];
const VEH=[];
const AG={n:"l'agence",lat:45.6412,lng:0.1985};
const COMMUNES=[];
const DOW=(T0.getDay()+6)%7;
const wdOf=n=>((DOW+n)%7+7)%7;
let D={ech:[],dos:[],notes:{},docs:{},log:[],shifts:[],team:[]},last=null;
const UI={user:null,view:'patron',tab:'accueil',emp:null,open:null,filt:'all',form:false,dform:false,wk:0,eday:0,mp:'semaine',mt:{Inhumation:true,'Crémation':true},sel:null,edit:null,tform:false,sform:false};

/* Comptes de démonstration de l'agence de test (le mot de passe n'est pas affiché) */
const DEMO=[['dirigeant','Dirigeant','Vue patron'],['secretaire','Secrétaire','Vue bureau'],['thanato','Thanatopracteur','Vue employé'],['ceremonie','Maître de cérémonie','Vue employé'],['porteur1','Porteur 1','Vue employé'],['porteur2','Porteur 2','Vue employé']];
const mailOf=id=>(who(id)&&who(id).email)||'';
const ini=id=>who(id).n.split(' ').filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const isBoss=()=>!!(UI.user&&who(UI.user).boss);

/* Sons de l'appli, fabriqués directement dans le navigateur (aucun fichier audio) */
let AC=null;
const audio=()=>{try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!AC)AC=new C();if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}};
const tone=(ac,out,f,at,g,d,type='sine',det=0)=>{const o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.value=f;o.detune.value=det;v.gain.setValueAtTime(0.0001,at);v.gain.exponentialRampToValueAtTime(g,at+0.012);v.gain.exponentialRampToValueAtTime(0.0001,at+d);o.connect(v);out.forEach(n=>v.connect(n));o.start(at);o.stop(at+d+0.05)};
const playIntro=()=>{if(PREF.sound===false)return;const ac=audio();if(!ac)return;try{
  const t0=ac.currentTime+0.04,comp=ac.createDynamicsCompressor(),master=ac.createGain();
  master.gain.value=0.6;master.connect(comp);comp.connect(ac.destination);
  const dl=ac.createDelay(),fb=ac.createGain(),wet=ac.createGain();dl.delayTime.value=0.19;fb.gain.value=0.3;wet.gain.value=0.4;dl.connect(fb);fb.connect(dl);dl.connect(wet);wet.connect(master);
  /* souffle d'allumage */
  const len=Math.floor(ac.sampleRate*0.55),buf=ac.createBuffer(1,len,ac.sampleRate),ch=buf.getChannelData(0);for(let i=0;i<len;i++)ch[i]=Math.random()*2-1;
  const ns=ac.createBufferSource(),bp=ac.createBiquadFilter(),ng=ac.createGain();ns.buffer=buf;bp.type='bandpass';bp.Q.value=1.1;
  bp.frequency.setValueAtTime(260,t0);bp.frequency.exponentialRampToValueAtTime(2600,t0+0.42);
  ng.gain.setValueAtTime(0.0001,t0);ng.gain.exponentialRampToValueAtTime(0.2,t0+0.16);ng.gain.exponentialRampToValueAtTime(0.0001,t0+0.5);
  ns.connect(bp);bp.connect(ng);ng.connect(master);ns.start(t0);ns.stop(t0+0.55);
  /* basse qui pose le logo */
  const o=ac.createOscillator(),og=ac.createGain();o.type='sine';o.frequency.setValueAtTime(120,t0);o.frequency.exponentialRampToValueAtTime(46,t0+0.32);
  og.gain.setValueAtTime(0.0001,t0);og.gain.exponentialRampToValueAtTime(0.55,t0+0.02);og.gain.exponentialRampToValueAtTime(0.0001,t0+0.38);o.connect(og);og.connect(master);o.start(t0);o.stop(t0+0.42);
  /* deux petits clics quand les encoches se découpent */
  tone(ac,[master,dl],660,t0+0.4,0.09,0.08,'triangle');tone(ac,[master,dl],990,t0+0.48,0.09,0.08,'triangle');
  /* arpège brillant quand le point apparaît */
  [659.25,830.61,987.77,1318.51].forEach((f,i)=>{const at=t0+0.74+i*0.085;tone(ac,[master,dl],f,at,0.15,0.75);tone(ac,[master],f*2,at,0.025,0.4)});
  /* scintillement final */
  [1318.51,1975.53].forEach(f=>[-7,7].forEach(d=>tone(ac,[master,dl],f,t0+1.1,0.03,1.5,'sine',d)));
}catch(e){}};
const playOk=()=>{if(PREF.sound===false)return;const ac=audio();if(!ac)return;try{const t=ac.currentTime+0.02,g=ac.createGain();g.gain.value=0.5;g.connect(ac.destination);tone(ac,[g],880,t,0.14,0.35);tone(ac,[g],1318.51,t+0.09,0.14,0.55)}catch(e){}};

/* Passage d'un écran à l'autre */
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage=s=>{document.body.dataset.stage=s};
/* Fond 3D de la connexion : une nappe de points qui ondule et tourne lentement */
(()=>{const cv=$('#lbg');if(!cv||getComputedStyle(cv).display==='none')return;const cx=cv.getContext('2d');if(!cx)return;
  const N=44,E=1.7;let w=0,h=0,raf=0,t0=performance.now();
  const size=()=>{const r=Math.min(devicePixelRatio||1,2);w=cv.clientWidth;h=cv.clientHeight;cv.width=Math.round(w*r);cv.height=Math.round(h*r);cx.setTransform(r,0,0,r,0,0)};
  const dark=()=>{const m=getComputedStyle(document.body).backgroundColor.match(/\d+/g);if(!m)return false;return (+m[0]*.3+ +m[1]*.59+ +m[2]*.11)<110};
  const draw=ms=>{if(!w)size();const t=(ms-t0)/1000,dk=dark();cx.clearRect(0,0,w,h);
    const a=t*.045,ca=Math.cos(a),sa=Math.sin(a),b=.62,cb=Math.cos(b),sb=Math.sin(b),D=2.6,f=Math.max(w,h)*.62,ox=w/2,oy=h*.56;
    const P=[];for(let i=0;i<N;i++){for(let j=0;j<N;j++){const x=(i/(N-1)*2-1)*E,z=(j/(N-1)*2-1)*E;
      const y=.16*Math.sin(x*2.2+t*.5)*Math.cos(z*2.0+t*.38)+.07*Math.sin((x+z)*3.1-t*.3);
      const x1=x*ca-z*sa,z1=x*sa+z*ca,y2=y*cb-z1*sb,z2=y*sb+z1*cb+D;
      P.push(z2>.2?[ox+x1*f/z2,oy-y2*f/z2,z2,y]:null)}}
    const ind=dk?[165,180,252]:[67,56,202],cy=[34,184,224];
    cx.lineWidth=1;for(let i=0;i<N;i++){cx.beginPath();let on=false;for(let j=0;j<N;j++){const p=P[i*N+j];if(!p){on=false;continue}on?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]);on=true}
      cx.strokeStyle=`rgba(${ind},${dk?.10:.08})`;cx.stroke()}
    for(const p of P){if(!p)continue;const k=Math.max(0,Math.min(1,(p[3]+.2)/.4)),fade=Math.max(0,Math.min(1,(D+E-p[2])/(E*1.6)));
      const c=ind.map((v,q)=>Math.round(v+(cy[q]-v)*k));cx.fillStyle=`rgba(${c},${(dk?.55:.45)*fade+.05})`;
      const r=Math.max(.6,2.3/p[2]*1.6);cx.beginPath();cx.arc(p[0],p[1],r,0,6.283);cx.fill()}};
  const loop=ms=>{raf=0;if(document.body.dataset.stage!=='login'||document.hidden)return;draw(ms);if(!RM)raf=requestAnimationFrame(loop)};
  const go=()=>{if(!raf&&document.body.dataset.stage==='login')raf=requestAnimationFrame(loop)};
  addEventListener('resize',()=>{size();if(RM)go()});
  document.addEventListener('visibilitychange',go);
  new MutationObserver(()=>{size();go()}).observe(document.body,{attributes:true,attributeFilter:['data-stage']});
  new MutationObserver(()=>{if(RM)go()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  go()})();

/* Ordinateur ou téléphone : détecté à l'ouverture et à chaque changement de taille de fenêtre */
const IS_COMP=()=>matchMedia('(pointer:fine)').matches&&Math.max(screen.width,screen.height)>=1024;
const PC=()=>PREF.dev==='pc'||(PREF.dev!=='tel'&&innerWidth>=960);
const FSOK=()=>!!(document.fullscreenEnabled&&document.documentElement.requestFullscreen);
const isFS=()=>!!document.fullscreenElement;
const goFS=()=>{if(!FSOK()||isFS())return;try{const r=document.documentElement.requestFullscreen({navigationUI:'hide'});r&&r.catch&&r.catch(()=>{})}catch(e){}};
const exitFS=()=>{try{const r=document.exitFullscreen();r&&r.catch&&r.catch(()=>{})}catch(e){}};
let LASTDEV='';
const devUI=()=>{const d=PC()?'pc':'tel';document.body.dataset.dev=d;const pr=$('#start .press');if(pr)pr.textContent=IS_COMP()?'Cliquez pour démarrer':'Touchez pour démarrer';
  const lh=$('#l-hint');if(lh)lh.innerHTML=`${d==='pc'||IS_COMP()?'Cliquez sur':'Touchez'} un compte de l'agence de test pour remplir l'adresse e-mail.`;
  if(d!==LASTDEV){const ch=!!LASTDEV;LASTDEV=d;if(ch&&UI.user&&document.body.dataset.stage==='app')render()}};
addEventListener('resize',()=>{clearTimeout(devUI.t);devUI.t=setTimeout(devUI,120)});
document.addEventListener('fullscreenchange',()=>{const b=$('#fs');if(b){b.innerHTML=isFS()?ICON.shrink:ICON.expand;b.setAttribute('aria-label',isFS()?'Quitter le plein écran':'Plein écran')}devUI();if($('#set')&&$('#set').open)settings()});
let booted=false;
const bootGo=()=>{if(booted)return;booted=true;const b=$('#boot');if(IS_COMP()&&PREF.fs!==false&&PREF.dev!=='tel')goFS();playIntro();b.classList.add('go');
  setTimeout(()=>{stage('login');b.classList.add('out');setTimeout(()=>{b.hidden=true;$('#l-e').focus({preventScroll:true})},560)},RM?500:2900)};
const VIDE=()=>false;
const footUI=()=>{};
const loginView=()=>{
  $('#l-note').textContent="Agence de test : l'équipe et les défunts sont fictifs.";
  $('#l-acc').innerHTML=DEMO.map(([k,n,t])=>`<button type="button" class="acc" data-demo="${k}"><span class="av">${esc(n.split(' ').map(w=>w[0]).join('').slice(0,2))}</span><span><b>${esc(n)}</b><small>${k}@demo.manea.test</small></span><span class="tag">${t}</span></button>`).join('');
};
const ACCENTS=[['indigo','Indigo','#4338ca','#a5b4fc'],['violet','Violet','#7c3aed','#c4b5fd'],['bleu','Bleu','#1d4ed8','#93c5fd'],['emeraude','Émeraude','#047857','#6ee7b7'],['ardoise','Ardoise','#334155','#cbd5e1'],['aubergine','Aubergine','#4a2a5c','#cfaee2']];
const PREF={theme:'auto',accent:'indigo',sound:true,sys:false,dev:'auto',fs:true};
try{Object.assign(PREF,JSON.parse(localStorage.getItem('manea-prefs')||'{}'))}catch(e){}
const saveD=()=>{};
const applyTeam=()=>{};
const savePref=()=>{try{localStorage.setItem('manea-prefs',JSON.stringify(PREF))}catch(e){}};
const applyPref=()=>{const r=document.documentElement;
  if(PREF.theme==='auto')delete r.dataset.theme;else if(PREF.theme==='hour'){const h=new Date().getHours();r.dataset.theme=h>=20||h<7?'dark':'light'}else r.dataset.theme=PREF.theme;
  const a=ACCENTS.find(x=>x[0]===PREF.accent)||ACCENTS[0];r.style.setProperty('--brand',`light-dark(${a[2]},${a[3]})`)};
applyPref();
const GEAR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
const TICON={light:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
  auto:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  hour:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'};
const tg=(k,t,sub,on)=>`<button type="button" class="tgl" role="switch" data-pref="${k}" aria-checked="${on}"><span>${t}<small>${sub}</small></span><span class="sw2" aria-hidden="true"></span></button>`;
const settings=()=>{const me=who(UI.user);
  $('#set-b').innerHTML=`<div class="prof"><span class="av">${ini(me.id)}</span><div><b>${esc(me.n)}</b><small>${esc(me.r)} · ${esc(SESSION?SESSION.user.email:'')}</small></div></div>
  <section class="sec" aria-labelledby="s-ap"><h3 id="s-ap">Apparence</h3>
    <p class="lab">Thème</p>
    <div class="thm">${[['light','Clair'],['dark','Sombre'],['auto','Auto'],['hour',"Selon l'heure"]].map(([k,t])=>`<button type="button" data-thm="${k}" aria-pressed="${PREF.theme===k}">${TICON[k]}${t}</button>`).join('')}</div>
    <p class="mute small">Auto suit le réglage de ton téléphone. « Selon l'heure » passe en sombre de 20 h à 7 h, pratique pour les astreintes de nuit.</p>
    <p class="lab">Couleur principale</p>
    <div class="sw">${ACCENTS.map(([k,t,l,d])=>`<button type="button" data-acc="${k}" aria-pressed="${PREF.accent===k}"><i style="background:light-dark(${l},${d})">${CK}</i>${t}</button>`).join('')}</div>
  </section>
  <section class="sec" aria-labelledby="s-fo"><h3 id="s-fo">Format d'écran</h3>
    <div class="thm t3">${[['auto','Automatique','sparkle'],['pc','Ordinateur','monitor'],['tel','Téléphone','phone']].map(([k,t,i])=>`<button type="button" data-dev="${k}" aria-pressed="${PREF.dev===k}">${ICON[i]}${t}</button>`).join('')}</div>
    <p class="mute small">Automatique : menu sur le côté quand l'écran est large, onglets en haut sur téléphone. Affichage actuel : ${PC()?'ordinateur':'téléphone'}.</p>
    ${IS_COMP()?tg('fs','Plein écran au démarrage','Sur ordinateur, Manea prend tout l\'écran dès le lancement',PREF.fs!==false):''}
    ${FSOK()?`<button type="button" class="btn" id="fs2">${isFS()?ICON.shrink+' Quitter le plein écran':ICON.expand+' Passer en plein écran'}</button>`:IS_COMP()?'<p class="mute small">Ici, le navigateur ne permet pas le plein écran automatique : appuie sur F11 (ou Ctrl + Cmd + F sur Mac).</p>':''}
  </section>
  <section class="sec" aria-labelledby="s-no"><h3 id="s-no">Notifications</h3>
    ${tg('sys','Notifications sur cet appareil',"Les rappels de départ, même quand l'appli est en arrière-plan",!!PREF.sys&&'Notification' in window&&Notification.permission==='granted')}
    ${tg('sound','Sons','Démarrage, connexion et rappels',PREF.sound!==false)}
  </section>
  <section class="sec" aria-labelledby="s-co"><h3 id="s-co">Compte</h3>
    <button type="button" class="out" id="logout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/></svg>Se déconnecter</button>
  </section>
  <p class="ver">Manea · agence ${esc(AGENCE)}</p>`};
const openSet=()=>{settings();const d=$('#set');if(d.showModal)d.showModal();else d.setAttribute('open','');const g=$('#gear');g&&g.setAttribute('aria-expanded','true')};
const closeSet=()=>{const d=$('#set');if(d.open){d.close?d.close():d.removeAttribute('open')}const g=$('#gear');g&&g.setAttribute('aria-expanded','false')};
const logOut=async()=>{closeAll();hideToast();const r=$('#r1');if(r.open){r.close()}R1=null;UI.user=null;try{await supabase.auth.signOut()}catch(e){}SESSION=null;NOTE.length=0;offUI();$('#l-p').value='';$('#l-err').textContent='';stage('login');loginView();window.scrollTo(0,0);$('#l-e').focus({preventScroll:true})};

/* Salutation selon le moment de la journée, tirée au hasard une fois par personne */
const GREET={
  night:['Bonsoir, {n}','Encore debout, {n} ?'],
  early:['Déjà debout, {n} ?','Bon début de journée, {n}'],
  morning:['Bonjour, {n}','Bonne matinée, {n}','Bonjour {n}, un café pour commencer ?'],
  noon:['Bon appétit, {n}','Bonjour, {n}'],
  aft:['Bon après-midi, {n}','Rebonjour, {n}'],
  eve:['Bonsoir, {n}','Bonne fin de journée, {n}']
};
const period=h=>h<5?'night':h<7?'early':h<12?'morning':h<14?'noon':h<18?'aft':h<22?'eve':'night';
const GC={};
const greet=id=>`${new Date().getHours()>=18?'Bonsoir':'Bonjour'}, ${esc(first(id))}`;

const who=id=>STAFF.find(s=>s.id===id)||{id,n:'Ancien compte',r:'',boss:false};
const first=id=>who(id).n.split(' ')[0];
const whoTxt=w=>w.length?w.map(first).join(', '):'À attribuer';
const lab=x=>x.c&&x.c!=='Autre'?x.c:x.t;
const allSteps=()=>D.dos.flatMap(d=>d.s.map((s,i)=>Object.assign({},s,{dos:d,i})));
const sur=n=>n.split(' ').pop();
const stepsFor=(id,n)=>allSteps().filter(s=>s.day===n&&s.w.includes(id));
const shiftsFor=(id,n)=>(D.shifts||[]).filter(x=>x.wd===wdOf(n)&&x.w.includes(id)).map(x=>Object.assign({sh:true},x));
const toMin=h=>{const [a,b]=h.split(':').map(Number);return a*60+b};
const hm=x=>`${Math.floor(x/60)}:${String(x%60).padStart(2,'0')}`;
const prog=d=>d.s.length?Math.round(d.s.filter(s=>s.done).length/d.s.length*100):0;
const sortE=a=>[...a].sort((x,y)=>((x.done?1:0)-(y.done?1:0))||(x.d-y.d));
const dayLabel=n=>n==null?'À planifier':n===0?"Aujourd'hui":n===1?'Demain':n===-1?'Hier':cap(fd(n,{weekday:'long',day:'numeric',month:'long'}));
const st=e=>{
  if(e.done)return{k:'ok',t:e.p?'À jour':'Obtenu'};
  const n=e.d;
  if(n<0)return{k:'late',t:`En retard de ${-n} j`};
  if(n===0)return{k:'late',t:"Aujourd'hui"};
  if(n<=30)return{k:'soon',t:`Dans ${n} j`};
  if(n<=90)return{k:'watch',t:`Dans ${n} j`};
  return{k:'ok',t:'À jour'};
};
const pill=s=>`<span class="pill ${s.k}">${s.t}</span>`;
const vehLate=v=>{const x=VEH.find(z=>z.id===v);const e=x&&D.ech.find(z=>z.id===x.e);return !!(e&&!e.done&&e.d<0)};
const vchip=v=>{const bad=vehLate(v);return `<span class="veh${bad?' bad':''}">Véhicule ${esc(v)}${bad?' · visite de conformité dépassée':''}</span>`};
const tick=s=>`<button type="button" class="tick" data-step="${s.dos.id}:${s.i}" aria-pressed="${!!s.done}" aria-label="${s.done?'Remettre à faire':'Marquer comme fait'} : ${esc(s.t)}">${CK}</button>`;

const echRow=(e,act)=>{
  const s=st(e),date=e.done?'':` · ${e.d<0?'depuis le':'avant le'} ${fd(e.d)}`;
  const ctx=e.w&&who(e.w)?who(e.w).n:e.c;
  const b=act&&!e.done?`<button type="button" class="btn" data-${e.p?'renew':'done'}="${e.id}">${e.p?'Renouvelé':'Obtenu'}</button>`:'';
  return `<div class="row"><div><b>${esc(e.l)}</b><small>${esc(ctx)}${date}</small></div>${pill(s)}${b}${act?`<button type="button" class="ed" data-dele="${e.id}" aria-label="Supprimer : ${esc(e.l)}">${ICON.trash}</button>`:''}</div>`;
};
const slots=(list,jr)=>list.length?[...list].sort((a,b)=>((a.day??99)-(b.day??99))||(a.h||'99').localeCompare(b.h||'99')).map(s=>
  `<div class="slot${s.done?' done':''}"><span class="time${s.h?'':' flex'}">${s.h||'Journée'}</span><div><b>${esc(s.t)}</b><small>${jr?esc(dayLabel(s.day))+' · ':''}${esc(s.dos.n)} · ${esc(whoTxt(s.w))}${s.lieu?' · '+esc(s.lieu):''}</small>${s.v?vchip(s.v):''}</div>${tick(s)}</div>`).join(''):'<p class="empty">Rien de prévu.</p>';
const stepRow=s=>`<div class="step${s.done?' done':''}">${tick(s)}<div><b>${esc(s.t)}</b><small>${dayLabel(s.day)}${s.h?' à '+s.h:s.day!=null?' · dans la journée':''} · ${esc(whoTxt(s.w))}${s.lieu?' · '+esc(s.lieu):''}</small>${delaiChip(s)}${s.v?vchip(s.v):''}</div>${isBoss()?`<button type="button" class="ed" data-edit="${s.dos.id}:${s.i}" aria-label="Modifier : ${esc(s.t)}">${ICON.pen}</button>`:'<span></span>'}</div>`;
const CATS=['Transfert','Soins','Mairie','Démarches','RDV famille','R1 agence','Mise en bière','Cérémonie','Inhumation','Crémation','Marbrerie','Remise urne','Autre'];
const DUR=[15,30,45,60,90,120,180,240];
const durL=m=>m<60?m+' min':m%60?`${Math.floor(m/60)} h ${m%60}`:`${m/60} h`;
const LIEUX=()=>{const seen=new Set(),out=[];[...PLACES,...CIM,...allSteps().filter(s=>s.loc).map(s=>s.loc)].forEach(l=>{if(!seen.has(l.n)){seen.add(l.n);out.push(l)}});return out};
const editForm=(d,i)=>{const nw=i==='new',s=nw?{t:'',c:'Autre',w:[],day:null,h:null,m:60,lieu:''}:d.s[i];
  return `<form class="form" id="editS" data-k="${d.id}:${i}" style="margin-top:10px">
  <label class="full">Intitulé<input id="e-t" value="${esc(s.t)}" required placeholder="Ex. : Transfert vers la chambre funéraire"></label>
  <label>Type<select id="e-c">${CATS.map(c=>`<option${c===s.c?' selected':''}>${c}</option>`).join('')}</select></label>
  <label>Date<input type="date" id="e-d" value="${s.day!=null?iso(s.day):''}"></label>
  <label>Heure<input type="time" id="e-h" value="${s.h||''}"></label>
  <label>Durée<select id="e-m">${DUR.map(m=>`<option value="${m}"${m===(s.m||60)?' selected':''}>${durL(m)}</option>`).join('')}</select></label>
  <fieldset class="full ppl"><legend>Équipe</legend>${STAFF.map(p=>`<label class="pp"><input type="checkbox" name="e-w" value="${p.id}"${s.w.includes(p.id)?' checked':''}>${esc(p.n)} <small>${esc(p.r)}</small></label>`).join('')}<button type="button" class="btn" id="e-sug">${ICON.sparkle} Proposer les personnes libres</button></fieldset>
  <label class="full">Lieu<input id="e-l" list="e-ll" value="${esc(s.lieu||'')}" placeholder="Vide : à l'agence. Ex. : Église de Puymoyen"><datalist id="e-ll">${[...new Set(allSteps().map(x=>x.lieu).filter(Boolean))].map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label>
  <p class="mute small full" style="margin:0">Date vide : « à planifier ». Heure vide : « dans la journée ». Les conflits de planning sont vérifiés tout seuls.</p>
  <div class="full acts"><button class="btn main" type="submit">${nw?"Ajouter l'étape":'Enregistrer'}</button><button type="button" class="btn" data-edit="">Annuler</button>${nw?'':`<button type="button" class="btn" data-dels="${d.id}:${i}" style="color:var(--late)">Supprimer l'étape</button>`}</div>
  </form>`};
/* Délai légal : obsèques entre 24 h et 14 jours après le décès */
const delaiChip=s=>{if(!/Cérémonie|Inhumation|Crémation/.test(s.c)||s.day==null||!s.dos||s.dos.dd==null)return'';const n=s.day-s.dos.dd;
  return n<1?`<span class="chk bad">${ICON.alert}Trop tôt : au moins 24 h après le décès</span>`:n>14?`<span class="chk bad">${ICON.alert}Au-delà de 14 jours : dérogation du préfet</span>`:''};
const dosBar=(d,o)=>{const p=prog(d);return `<button type="button" class="dos" data-open="${d.id}"${o==null?'':` aria-expanded="${o}"`}><span><b>${esc(d.n)}</b><small>${esc(d.ty)}${d.con?' · suivi par '+esc(first(d.con)):''}</small></span><span class="bar" aria-hidden="true"><i style="width:${p}%"></i></span><span class="num">${p} %</span></button>`};

const depRow=(d,team)=>`<div class="dep"><div class="dl"><b>${dayLabel(d.s.day)} · départ ${hhmm(d.at)}</b>${cdChip(d)}</div><small>${esc(lab(d.s))} ${esc(sur(d.s.dos.n))} à ${d.s.h} · ${esc(d.s.loc.n)}</small><small>${d.t} min de route depuis ${esc(d.from)}${team?' · '+esc(whoTxt(d.s.w)):''}</small>${wxChip(d.s.day,d.s.h,d.s.lieu)}</div>`;
const nextDeps=()=>allSteps().filter(s=>s.lieu&&s.h&&s.day!=null&&!s.done&&+atD(s.day,s.h)>Date.now()-15*6e4).sort((a,b)=>atD(a.day,a.h)-atD(b.day,b.h)).slice(0,3);
const depRow2=s=>{const at=atD(s.day,s.h);return `<div class="dep"><div class="dl"><b>${dayLabel(s.day)} · ${s.h}</b><span class="cd${+at<=Date.now()?' now':''}" data-cd="${+at}">${left(+at-Date.now())}</span></div><small>${esc(lab(s))} ${esc(sur(s.dos.n))} · ${esc(s.lieu)}</small><small>${esc(whoTxt(s.w))}</small>${wxChip(s.day,s.h,s.lieu)}</div>`};
const nextCer=()=>allSteps().filter(s=>/Cérémonie|Inhumation|Crémation/.test(s.c)&&s.day!=null&&s.day>=0&&!s.done).sort((a,b)=>(a.day-b.day)||(a.h||'99').localeCompare(b.h||'99')).slice(0,3);
const accueil=()=>{
  const open=D.ech.filter(e=>!e.done),late=open.filter(e=>e.d<=0).length,soon=open.filter(e=>e.d>0&&e.d<=30).length;
  const today=allSteps().filter(s=>s.day===0),td=today.filter(s=>s.done).length,cur=D.dos.filter(d=>prog(d)<100).length;
  const sc=score(),cf=conflicts(),dp=deps(null).slice(0,3);
  const why=[late?`${late} échéance${late>1?'s':''} en retard`:'',soon?`${soon} à traiter sous 30 jours`:'',cf.length?`${cf.length} point${cf.length>1?'s':''} de vigilance`:''].filter(Boolean).join(' · ')||'Tout est en règle.';
  const B=(k,ic,t)=>`<button type="button" data-begin="${k}">${ICON[ic]}${t}</button>`;
  const nT=STAFF.filter(x=>!x.boss).length,beg=!D.dos.length?`<section class="card" style="margin-bottom:16px"><h2>Pour commencer</h2><p class="mute">Aucun dossier pour l'instant. Crée le premier : étapes, équipe et dates suivront.</p><div class="begin">
    ${B('dossiers','plus','Créer un dossier')}</div></section>`:'';
  return `<div class="hello"><h1>${greet(UI.user)}</h1><p class="mute">${cap(fd(0,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}</p></div>
  ${beg}
  <div class="kpis">
    <div class="kpi late"><b data-count="${late}">${late}</b><span>échéance${late>1?'s':''} dépassée${late>1?'s':''}</span></div>
    <div class="kpi soon"><b data-count="${soon}">${soon}</b><span>à traiter sous 30 jours</span></div>
    <div class="kpi"><b data-count="${cur}">${cur}</b><span>dossier${cur>1?'s':''} en cours</span></div>
    <div class="kpi"><b data-count="${td}" data-suf="/${today.length}">${td}/${today.length}</b><span>étapes faites aujourd'hui</span></div>
  </div>
  <div class="cols v3-row">
    <section class="card v3-card"><h2>Globe de nos lieux</h2><div id="v3-globe"></div></section>
    <section class="card v3-card"><h2>Arbre de compétences des dossiers</h2><div id="v3-arbre"></div></section>
  </div>
  <div class="cols c3">
    <section class="card"><h2>Le résumé du jour</h2><div class="sum">${ICON.sparkle}<p>${esc(resume(null))}</p></div></section>
    ${meteoCard()}
    <section class="card"><h2>Conformité de l'agence</h2><div class="gauge">${gauge(sc)}<div><span class="gn"><span data-count="${sc}">${sc}</span> %</span><p>${esc(why)}${D.ech.length?'':' Échéances obligatoires : à ajouter à la prochaine étape.'}</p><button type="button" class="link" data-go="echeances">Améliorer le score</button></div></div></section>
  </div>
  <div class="cols">
    <section class="card"><h2>Prochains départs</h2>${nextDeps().map(depRow2).join('')||'<p class="empty">Aucun départ prévu.</p>'}<button type="button" class="link" data-go="carte">Voir la carte</button></section>
    <section class="card"><h2>Points de vigilance${cf.length?`<span class="badge">${cf.length}</span>`:''}</h2>${cf.map(vigRow).join('')||'<p class="empty">Aucun conflit détecté dans le planning.</p>'}<button type="button" class="link" data-go="planning">Voir l'emploi du temps</button></section>
  </div>
  <div class="cols">
    <section class="card"><h2>Demain</h2>${slots(allSteps().filter(s=>s.day===1))}</section>
    <section class="card"><h2>Aujourd'hui</h2>${slots(today)}<p class="mute small">Sur téléphone, glisse une ligne vers la droite pour la cocher.</p></section>
  </div>
  <div class="cols">
    <section class="card"><h2>Dossiers en cours</h2>${D.dos.map(d=>dosBar(d)).join('')||'<p class="empty">Aucun dossier.</p>'}</section>
    <section class="card"><h2>Dernières actions</h2>${D.log.slice(0,5).map(lgRow).join('')||'<p class="empty">Rien pour l\'instant.</p>'}<button type="button" class="link" data-go="journal">Tout le journal</button></section>
  </div>`;
};
const formE=()=>`<form class="form" id="addE">
  <label class="full">Intitulé<input id="f-l" required placeholder="Ex. : vérification des extincteurs"></label>
  <label>Catégorie<select id="f-c"><option>Agence</option><option>Véhicules</option><option>Équipe</option></select></label>
  <label>Personne concernée<select id="f-w"><option value="">Aucune</option>${STAFF.map(s=>`<option value="${s.id}">${esc(s.n)}</option>`).join('')}</select></label>
  <label>Date limite<input type="date" id="f-d" required value="${iso(30)}"></label>
  <label>À renouveler<select id="f-p"><option value="">Une seule fois</option><option value="12">Tous les ans</option><option value="36">Tous les 3 ans</option><option value="60">Tous les 5 ans</option></select></label>
  <button class="btn main" type="submit">Enregistrer</button></form>`;
const echeances=()=>`<div class="hello"><h1>Échéances obligatoires</h1></div><section class="card"><h2>Arrive à la prochaine étape</h2><p class="mute">Habilitation de l'agence, visites des véhicules, assurance, formations de l'équipe : tout sera suivi ici avec des rappels, et la jauge de conformité de l'accueil se remplira.</p><button type="button" class="link" data-go="dossiers">Aller aux dossiers</button></section>`;
const equipe=()=>{
  const role=p=>p.patron?'Dirigeant':p.boss?'Bureau':'Terrain (sans prix)';
  return `<div class="hello"><h1>Équipe</h1><p class="mute">${STAFF.length} personne${STAFF.length>1?'s':''} dans l'agence.</p></div>
  <div class="team">${STAFF.map(p=>{const n=allSteps().filter(s=>s.w.includes(p.id)&&!s.done&&s.day!=null&&s.day>=0).length;
    return `<section class="card"><h2>${esc(p.n)}</h2><small>${esc(p.r)} · ${role(p)}</small><div class="row"><div><b>${n} intervention${n>1?'s':''} à venir</b></div>${p.boss?'':`<button type="button" class="btn" data-empv="${p.id}">Voir sa journée</button>`}</div></section>`}).join('')}</div>
  <p class="mute small" style="margin-top:12px">Pour ajouter ou retirer une personne, demande à Manea : chaque compte est créé avec son rôle. Les justificatifs (diplômes, formations) arriveront avec les échéances.</p>`;
};
const ROLES=['Conseillère funéraire','Conseiller funéraire','Assistante funéraire','Assistant funéraire','Maître de cérémonie','Porteur et chauffeur','Porteur et fossoyeur','Thanatopracteur','Secrétaire'];
const formT=()=>`<form class="form" id="addT">
  <label>Prénom et nom<input id="t-n" required placeholder="Ex. : Léa Garnier" autocomplete="off"></label>
  <label>Rôle<select id="t-r">${ROLES.map(r=>`<option>${r}</option>`).join('')}</select></label>
  <button class="btn main" type="submit">Ajouter à l'équipe</button></form>`;
const slug=n=>{const b=n.split(' ')[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')||'personne';let id=b,k=2;while(who(id))id=b+k++;return id};
const DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const formS=()=>`<form class="form" id="addS">
  <label class="full">Intitulé<input id="s-t" required list="s-tl" placeholder="Ex. : Astreinte transferts"><datalist id="s-tl"><option value="Astreinte transferts"><option value="Accueil agence"><option value="Permanence agence"><option value="Point d'équipe"><option value="Préparation des cérémonies"></datalist></label>
  <label>Jour<select id="s-wd">${DAYS.map((d,i)=>`<option value="${i}">${d}</option>`).join('')}<option value="all">Du lundi au vendredi</option></select></label>
  <label>Heure<input type="time" id="s-h"></label>
  <label>Durée<select id="s-m">${DUR.map(m=>`<option value="${m}"${m===60?' selected':''}>${durL(m)}</option>`).join('')}</select></label>
  <fieldset class="full ppl"><legend>Personnes</legend>${STAFF.map(p=>`<label class="pp"><input type="checkbox" name="s-w" value="${p.id}">${esc(p.n)}</label>`).join('')}</fieldset>
  <p class="mute small full" style="margin:0">Heure vide : toute la journée, comme une astreinte. Un intitulé qui contient « Astreinte » apparaît dans le résumé du jour.</p>
  <button class="btn main" type="submit">Ajouter le créneau</button></form>`;
const shiftsCard=()=>{const L=(D.shifts||[]).map((x,i)=>Object.assign({i},x)).sort((a,b)=>a.wd-b.wd||(a.h||'00').localeCompare(b.h||'00'));
  return `<section class="card" style="margin-top:16px"><h2>Créneaux qui reviennent chaque semaine</h2>
  ${L.map(x=>`<div class="shl"><div><b>${esc(x.t)}</b><small>${DAYS[x.wd]} · ${x.h?`${x.h}, ${durL(x.m||60)}`:'toute la journée'} · ${esc(x.w.filter(who).map(first).join(', '))}</small></div><button type="button" class="ed" data-delsh="${x.i}" aria-label="Retirer : ${esc(x.t)}, ${DAYS[x.wd]}">${ICON.trash}</button></div>`).join('')||'<p class="empty">Aucun créneau récurrent. Ajoute par exemple les astreintes ou l\'accueil de l\'agence.</p>'}
  <div class="acts" style="margin-top:10px"><button type="button" class="btn${UI.sform?'':' main'}" data-toggle="sform">${UI.sform?'Fermer':'Ajouter un créneau récurrent'}</button></div>
  ${UI.sform?formS():''}</section>`};
const formD=()=>`<form class="form" id="addD">
  <label class="full">Nom du défunt<input id="d-n" required placeholder="Ex. : Mme Jeanne Bernard" autocomplete="off"></label>
  <label>Type d'obsèques<select id="d-t"><option>À définir</option><option>Inhumation</option><option>Crémation</option></select></label>
  <label>Date du décès<input type="date" id="d-dd" max="${iso(0)}"></label>
  <label>Suivi par<select id="d-c">${STAFF.filter(s=>s.boss).map(s=>`<option value="${s.id}"${s.id===UI.user?' selected':''}>${esc(s.n)}</option>`).join('')}</select></label>
  <label>Contact famille<input id="d-f" placeholder="Ex. : Marie Bernard" autocomplete="off"></label>
  <label>Lien<select id="d-l"><option value="">—</option>${['Fille','Fils','Conjoint','Conjointe','Frère','Sœur','Petit-enfant','Autre'].map(x=>`<option>${x}</option>`).join('')}</select></label>
  <label>Téléphone<input id="d-tel" inputmode="tel" placeholder="06 00 00 00 00"></label>
  <label class="full" style="display:flex;flex-direction:row;align-items:center;gap:10px;font-weight:600"><input type="checkbox" id="d-tpl" checked style="width:22px;height:22px;min-height:0;accent-color:var(--brand)">Créer les étapes habituelles (transfert, mairie, mise en bière, cérémonie…)</label>
  <button class="btn main" type="submit">Créer le dossier</button></form>`;
const dossiers=()=>`<div class="hello"><h1>Dossiers</h1>${isBoss()?`<button type="button" class="btn main" data-toggle="dform">${UI.dform?'Fermer':'Nouveau dossier'}</button>`:''}</div>
  ${UI.dform?formD():''}
  ${D.dos.map(d=>{const o=UI.open===d.id;return `<section class="card dcard">${dosBar(d,o)}${o?`<div>${d.s.map((s,i)=>stepRow(Object.assign({},s,{dos:d,i}))+(UI.edit===d.id+':'+i?editForm(d,i):'')).join('')||'<p class="empty">Aucune étape : ajoute la première.</p>'}${UI.edit===d.id+':new'?editForm(d,'new'):''}</div>${dosExtra(d)}`:''}</section>`}).join('')||'<section class="card"><p class="empty">Aucun dossier pour l\'instant. Crée le premier avec « Nouveau dossier », ou planifie un rendez-vous famille.</p></section>'}`;
/* Emploi du temps global : une ligne par personne, une colonne par jour du lundi au dimanche */
let CFK=new Set();
const cell=(id,n)=>[...shiftsFor(id,n),...stepsFor(id,n)].sort((a,b)=>(a.h||'00').localeCompare(b.h||'00')).map(x=>{
  const cf=!x.sh&&CFK.has(key(x)),bad=(x.v&&vehLate(x.v))||cf;
  return `<div class="it${x.sh?' sh':''}${x.done?' done':''}${bad?' bad':''}"${bad?` title="${cf?'Conflit ou trajet trop serré':'Visite de conformité du véhicule dépassée'}"`:''}>${x.h?`<span>${x.h}</span> `:''}${esc(lab(x))}${x.dos?` <em>${esc(sur(x.dos.n))}</em>`:''}</div>`}).join('');
const semaine=()=>{
  const mon=-DOW+7*UI.wk,days=[0,1,2,3,4,5,6].map(i=>mon+i);
  const un=allSteps().filter(s=>s.day==null).length,cf=conflicts();CFK=new Set(cf.flatMap(c=>c.keys));
  return `<div class="hello"><h1>Emploi du temps</h1><p class="mute">Toute l'équipe, du lundi au dimanche.</p></div>
  ${cf.length?`<section class="card" style="margin-bottom:16px"><h2>Points de vigilance<span class="badge">${cf.length}</span></h2>${cf.map(vigRow).join('')}</section>`:''}
  <div class="weeknav"><b>Du ${fd(mon)} au ${fd(mon+6)}</b>
    <button type="button" class="btn" data-wk="prev" aria-label="Semaine précédente">‹</button>
    <button type="button" class="btn" data-wk="now"${UI.wk?'':' disabled'}>Cette semaine</button>
    <button type="button" class="btn" data-wk="next" aria-label="Semaine suivante">›</button></div>
  <p class="mute small hint">Fais glisser le tableau pour voir toute la semaine.</p>
  <div class="scroll"><table class="week">
    <thead><tr><th>Équipe</th>${days.map(n=>`<th class="${n===0?'today':''}">${add(n).toLocaleDateString('fr-FR',{weekday:'long'})}<b>${add(n).getDate()}</b></th>`).join('')}<th class="tot">Interventions</th></tr></thead>
    <tbody>${STAFF.map(p=>`<tr><th scope="row"><b>${esc(p.n)}</b><small>${esc(p.r)}</small></th>${days.map(n=>`<td class="${n===0?'today':''}">${cell(p.id,n)}</td>`).join('')}<td class="tot">${days.reduce((a,n)=>a+stepsFor(p.id,n).length,0)}</td></tr>`).join('')}</tbody>
  </table></div>
  <p class="mute small" style="margin-top:12px">En pointillés : réunions, permanences et astreintes. En rouge : conflit de planning, trajet trop serré ou véhicule dont la visite de conformité est dépassée.</p>
  ${un?`<p class="mute">${un} étape${un>1?'s':''} pas encore planifiée${un>1?'s':''}. <button type="button" class="link" data-go="dossiers">Voir les dossiers</button></p>`:''}
`;
};

/* Calendrier visuel de la journée d'un employé */
const cal=(id,n)=>{
  const it=[...shiftsFor(id,n),...stepsFor(id,n)];
  const ad=it.filter(x=>!x.h);
  const tm=it.filter(x=>x.h).map(x=>{const s=toMin(x.h);return Object.assign({},x,{s,e:s+(x.m||60)})}).sort((a,b)=>a.s-b.s);
  let h0=8,h1=19;tm.forEach(x=>{h0=Math.min(h0,Math.floor(x.s/60));h1=Math.max(h1,Math.ceil(x.e/60))});
  const ends=[];tm.forEach(x=>{let l=ends.findIndex(e=>e<=x.s);if(l<0){l=ends.length;ends.push(0)}ends[l]=x.e;x.l=l});
  const L=Math.max(1,ends.length),P=64;
  let lines='';for(let h=h0;h<=h1;h++)lines+=`<div class="hl" style="top:${(h-h0)*P}px"><span>${h} h</span></div>`;
  const evs=tm.map(x=>{
    const top=(x.s-h0*60)*P/60,ht=(x.e-x.s)*P/60-3,bad=x.v&&vehLate(x.v);
    const others=x.w.filter(w=>w!==id);
    const l2=x.sh?(x.w.length>1?"Toute l'équipe":''):[sur(x.dos.n),others.length?'avec '+others.map(first).join(', '):''].filter(Boolean).join(' · ');
    const pos=`top:${top}px;height:${ht}px;left:calc(${x.l} * 100% / ${L});width:calc(100% / ${L} - 4px)`;
    const inner=`<span class="et">${hm(x.s)} – ${hm(x.e)}</span> <b>${esc(lab(x))}</b>${l2?`<small>${esc(l2)}</small>`:''}${bad?`<small class="warn">Véhicule ${esc(x.v)} : visite dépassée</small>`:''}`;
    return x.sh?`<div class="ev sh" style="${pos}">${inner}</div>`
      :`<button type="button" class="ev${x.done?' done':''}${bad?' bad':''}" style="${pos}" data-step="${x.dos.id}:${x.i}" aria-pressed="${!!x.done}" aria-label="${x.done?'Remettre à faire':'Marquer comme fait'} : ${esc(x.t)}">${inner}</button>`}).join('');
  const now=new Date(),nm=now.getHours()*60+now.getMinutes();
  const nowL=n===0&&nm>=h0*60&&nm<=h1*60?`<div class="now" style="top:${(nm-h0*60)*P/60}px" aria-hidden="true"></div>`:'';
  const adH=ad.length?`<div class="allday">${ad.map(x=>x.sh?`<div class="ad sh">${esc(x.t)} · toute la journée</div>`
    :`<button type="button" class="ad${x.done?' done':''}" data-step="${x.dos.id}:${x.i}" aria-pressed="${!!x.done}">${esc(x.t)}<small>${esc(sur(x.dos.n))} · dans la journée</small></button>`).join('')}</div>`:'';
  return `${adH}${it.length?'':'<p class="empty">Rien de prévu ce jour-là.</p>'}<div class="cal" style="height:${(h1-h0)*P}px">${lines}<div class="evs">${evs}</div>${nowL}</div>`;
};
const BOSS=()=>(STAFF.find(s=>s.patron)||STAFF.find(s=>s.boss)||STAFF[0]||{id:null}).id;
const lienLieu=l=>`<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(l)}" target="_blank" rel="noopener">Google Maps</a><a href="https://maps.apple.com/?q=${encodeURIComponent(l)}" target="_blank" rel="noopener">Plans</a>`;
const employe=()=>{
  if(!who(UI.emp)||who(UI.emp).boss){const e=STAFF.find(s=>!s.boss);if(e)UI.emp=e.id;else return `<div class="phone"><h1>Vue employé</h1><section class="card"><p class="empty">Personne dans l'équipe pour l'instant. Ajoute une première personne dans l'onglet Équipe pour voir son appli.</p><button type="button" class="btn main" data-begin="equipe">${ICON.plus} Ajouter une personne</button></section></div>`}
  const me=who(UI.emp),n=UI.eday;
  const al=sortE(D.ech.filter(e=>e.w===me.id&&!e.done&&e.d<=90));
  return `<div class="phone">
    ${isBoss()?`<label class="pick">Voir l'appli de<select id="emp">${STAFF.filter(s=>!s.boss).map(s=>`<option value="${s.id}"${s.id===me.id?' selected':''}>${esc(s.n)}</option>`).join('')}</select></label>`:''}
    <h1>${greet(me.id)}</h1><p class="mute">${cap(fd(0,{weekday:'long',day:'numeric',month:'long'}))} · ${esc(me.r)}</p>
    ${(()=>{const nd=deps(me.id)[0];return nd?`<div class="big"><small>Prochain départ · ${lcf(dayLabel(nd.s.day))} à ${hhmm(nd.at)}</small><span class="bc" data-cd="${+nd.at}">${left(+nd.at-Date.now())}</span><b>${esc(lab(nd.s))} ${esc(sur(nd.s.dos.n))} à ${nd.s.h}</b><small>${esc(nd.s.loc.n)} · ${nd.t} min de route depuis ${esc(nd.from)}</small>${wxChip(nd.s.day,nd.s.h,nd.s.lieu)}<div class="go" style="margin-left:0">${links(nd.s.loc)}</div></div>`:''})()}
    <div class="alert watch"><b>Ta journée</b><small>${esc(resume(me.id))}</small></div>
    ${(()=>{const w=wxOf(0);if(!w)return'';const c=conseils(w[3],w[5],w[2]);return `<div class="alert watch"><b>${ICON[w[1]]} Météo à ${esc(METEO.lieu||VILLE)} : ${esc(w[0])}, ${w[4]} à ${w[2]} °C</b><small>Pluie ${w[3]} %${c.length?' · '+esc(cap(c.join(' · '))):''}</small></div>`})()}
    ${conflicts().filter(c=>c.w.includes(me.id)).map(c=>`<div class="alert late"><b>${CTI[c.k]}</b><small>${esc(c.t)} Préviens ${esc(first(BOSS()))}.</small></div>`).join('')}
    ${al.map(e=>`<div class="alert ${st(e).k}"><b>${esc(e.l)}</b><small>À faire avant le ${fd(e.d)}. Parles-en à ${esc(first(BOSS()))}.</small></div>`).join('')}
    ${(()=>{const R=rdvList().filter(s=>s.w.includes(me.id)&&!s.done&&s.day!=null&&s.day>=0);return R.length?`<h2 class="sub">Mes rendez-vous famille</h2>${R.map(rRow).join('')}`:''})()}
    <div class="daynav"><button type="button" class="arr" data-eday="-1" aria-label="Jour précédent">‹</button>
      <div><b>${dayLabel(n)}</b>${n>=-1&&n<=1?`<small>${cap(fd(n,{weekday:'long',day:'numeric',month:'long'}))}</small>`:''}</div>
      <button type="button" class="arr" data-eday="1" aria-label="Jour suivant">›</button></div>
    ${n?`<div style="text-align:center"><button type="button" class="link" data-eday="0">Revenir à aujourd'hui</button></div>`:''}
    ${cal(me.id,n)}
    ${(()=>{const L=stepsFor(me.id,n).filter(s=>s.lieu).sort((a,b)=>(a.h||'99').localeCompare(b.h||'99'));
      return L.length?`<h2 class="sub">Où aller</h2><ul class="mlist">${L.map(s=>`<li class="mi"><b>${s.h?s.h+' · ':''}${esc(lab(s))} ${esc(sur(s.dos.n))}</b><small>${esc(s.lieu)}</small><div class="go" style="margin-left:0">${lienLieu(s.lieu)}</div></li>`).join('')}</ul>`:''})()}
    <p class="mute small" style="margin-top:16px">Touche une intervention quand elle est faite, ou glisse-la vers la droite sur téléphone : le patron le voit tout de suite.</p></div>`;
};

/* Carte des cérémonies : plan simplifié, positions GPS réelles, liens vers Google Maps et Plans */
const MP=[['jour',"Aujourd'hui"],['demain','Demain'],['semaine','7 prochains jours'],['tout','Tout']];
const inP=d=>d!=null&&(UI.mp==='jour'?d===0:UI.mp==='demain'?d===1:UI.mp==='semaine'?d>=0&&d<=6:true);
const mapPts=()=>allSteps().filter(s=>s.loc&&UI.mt[s.dos.ty]!==false&&inP(s.day)).sort((a,b)=>(a.day-b.day)||(a.h||'99').localeCompare(b.h||'99'));
const tcls=s=>s.dos.ty==='Crémation'?'cre':'inh';
const ll=l=>`${l.lat},${l.lng}`;
const links=l=>`<a href="https://www.google.com/maps/dir/?api=1&amp;destination=${ll(l)}" target="_blank" rel="noopener">Google Maps</a><a href="https://maps.apple.com/?daddr=${ll(l)}&amp;q=${encodeURIComponent(l.n)}" target="_blank" rel="noopener">Plans</a>`;
const formP=list=>`<h2 class="sub">Placer une étape sur la carte</h2><form class="form" id="addP">
  <label class="full">Étape<select id="p-s">${list.map(s=>`<option value="${s.dos.id}:${s.i}">${esc(sur(s.dos.n))} · ${esc(lab(s))} (${dayLabel(s.day).toLowerCase()})</option>`).join('')}</select></label>
  <label class="full">Nom du lieu<input id="p-n" required placeholder="Ex. : Église de Puymoyen"></label>
  <label class="full">Coordonnées GPS<input id="p-g" required placeholder="45.6170, 0.1800" inputmode="decimal"></label>
  <p class="mute small full" style="margin:0">Dans Google Maps, un clic droit sur un lieu affiche ses coordonnées : copie-les ici. Tu peux aussi toucher la carte à l'endroit voulu.</p>
  <button class="btn main" type="submit">Placer sur la carte</button></form>`;
const carte=()=>`<div class="hello"><h1>Carte des cérémonies</h1></div><section class="card"><h2>Arrive à la prochaine étape</h2><p class="mute">Les lieux de cérémonie de la semaine sur une vraie carte, avec les liens d'itinéraire. En attendant, chaque étape avec un lieu a un bouton Itinéraire dans la vue employé.</p><button type="button" class="link" data-go="dossiers">Aller aux dossiers</button></section>`;
let PJ=null,RO=null;
const drawMap=()=>{
  const box=$('#map');if(!box)return;
  const svg=box.querySelector('svg'),W=box.clientWidth,H=box.clientHeight;if(!W||!H)return;
  const pts=mapPts(),c0=Math.cos(45.65*Math.PI/180),all=[AG,...pts.map(p=>p.loc)];
  let x0=Math.min(...all.map(p=>p.lng*c0)),x1=Math.max(...all.map(p=>p.lng*c0)),y0=Math.min(...all.map(p=>-p.lat)),y1=Math.max(...all.map(p=>-p.lat));
  const span=0.05;
  if(x1-x0<span){const m=(x0+x1)/2;x0=m-span/2;x1=m+span/2}
  if(y1-y0<span){const m=(y0+y1)/2;y0=m-span/2;y1=m+span/2}
  const pad=W<520?36:56,k=Math.min((W-2*pad)/(x1-x0),(H-2*pad)/(y1-y0));
  const ox=(W-(x1-x0)*k)/2-x0*k,oy=(H-(y1-y0)*k)/2-y0*k;
  const P=(lat,lng)=>[lng*c0*k+ox,-lat*k+oy];
  PJ={c0,k,ox,oy};
  const [ax,ay]=P(AG.lat,AG.lng);
  const rings=[5,10,15].map(km=>{const r=km/111.32*k;return `<circle class="ring" cx="${ax}" cy="${ay}" r="${r}"/><text class="rl" x="${ax+4}" y="${ay-r-6}">${km} km</text>`}).join('');
  const M=pts.map((p,i)=>{const [x,y]=P(p.loc.lat,p.loc.lng);return{p,i,x,y,key:p.dos.id+':'+p.i}});
  /* écarte les points trop proches (église et cimetière voisins, même lieu) pour qu'ils restent lisibles */
  for(let it=0;it<8;it++)for(let a=0;a<M.length;a++)for(let b=a+1;b<M.length;b++){
    const A=M[a],B=M[b];let dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy);
    if(d<30){if(d<.01){dx=1;dy=0;d=1}const q=(30-d)/2;A.x-=dx/d*q;A.y-=dy/d*q;B.x+=dx/d*q;B.y+=dy/d*q}}
  const near=(x,y)=>[{x:ax,y:ay},...M].some(m=>Math.hypot(m.x-x,m.y-y)<38);
  const towns=COMMUNES.map(([n,la,lo])=>{const [x,y]=P(la,lo);if(x<-60||x>W+60||y<-20||y>H+20)return'';let ly=y-20;if(near(x,ly))ly=y+36;return `<text class="cl" x="${x}" y="${ly}" text-anchor="middle">${esc(n)}</text>`}).join('');
  const mk=M.sort((a,b)=>(a.key===UI.sel)-(b.key===UI.sel)).map(m=>{const on=m.key===UI.sel;
    return `<g class="mk${on?' on':''}${m.p.done?' done':''}" data-pt="${m.key}" transform="translate(${m.x},${m.y})"><title>${esc((m.p.c||m.p.t)+' '+sur(m.p.dos.n)+' · '+m.p.loc.n)}</title><circle class="${tcls(m.p)}" r="${on?17:13}"/><text class="mn" y="4.5" text-anchor="middle">${m.i+1}</text></g>`}).join('');
  svg.innerHTML=`${rings}${towns}<g transform="translate(${ax},${ay})"><rect class="agm" x="-9" y="-9" width="18" height="18" rx="3"/><text class="al" x="15" y="5">Agence</text></g>${mk}`;
};

/* ===================== Moteur : icônes, trajets, départs, conflits, score, météo, journal ===================== */
const ic=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON={
  search:ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  bell:ic('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
  car:ic('<path d="M3 13l2-5a2 2 0 0 1 1.9-1.4h10.2A2 2 0 0 1 19 8l2 5v4a1 1 0 0 1-1 1h-1a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H4a1 1 0 0 1-1-1z"/><path d="M3 13h18"/>'),
  alert:ic('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>'),
  sun:ic('<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  cloud:ic('<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>'),
  rain:ic('<path d="M7 15a5 5 0 1 1 1-9.9A6 6 0 0 1 19 7a4 4 0 0 1-1 8z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>'),
  part:ic('<path d="M10 4V2M4.9 6.9 3.5 5.5M4 12H2M15.1 6.9l1.4-1.4"/><path d="M6.5 11.5a4 4 0 0 1 7.6-1.6"/><path d="M9 20a4 4 0 1 1 1-7.9A5 5 0 0 1 19 13a3.5 3.5 0 0 1-1 7z"/>'),
  fog:ic('<path d="M4 9h16M2 13h20M5 17h14"/>'),
  check:ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  sparkle:ic('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  doc:ic('<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h5"/>'),
  cam:ic('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  mic:ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
  users:ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>'),
  route:ic('<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H17a3.5 3.5 0 0 0 0-7H7a3.5 3.5 0 0 1 0-7h8.5"/>'),
  cal:ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  clock:ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  moon:ic('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
  pen:ic('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  trash:ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  plus:ic('<path d="M12 5v14M5 12h14"/>'),
  home:ic('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>'),
  folder:ic('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  pin:ic('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  list:ic('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
  shield:ic('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'),
  expand:ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  shrink:ic('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  monitor:ic('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  phone:ic('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>')
};
const key=s=>s.dos.id+':'+s.i;
const lcf=t=>t.charAt(0).toLowerCase()+t.slice(1);
const eur=n=>n.toLocaleString('fr-FR')+' €';
const hhmm=d=>`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
const pad=x=>`${String(Math.floor(x/60)).padStart(2,'0')}:${String(x%60).padStart(2,'0')}`;
const shiftT=(h,m)=>pad(Math.max(0,Math.min(23*60+59,toMin(h)+m)));
const dayOff=ts=>{const d=new Date(ts);d.setHours(0,0,0,0);return Math.round((d-T0)/864e5)};
const dayIso=v=>{const [y,m,d]=v.split('-').map(Number);return Math.round((new Date(y,m-1,d)-T0)/864e5)};

/* Distance à vol d'oiseau, puis temps de route estimé (détours compris, 45 km/h de moyenne) */
const hav=(a,b)=>{const r=x=>x*Math.PI/180,dl=r(b.lat-a.lat),dg=r(b.lng-a.lng);const q=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dg/2)**2;return 12742*Math.asin(Math.sqrt(q))};
const trav=(a,b)=>Math.max(5,Math.round(hav(a,b)*1.3/45*60));
const prevLoc=s=>{const st=toMin(s.h);let best=null;allSteps().forEach(x=>{if(key(x)===key(s)||x.day!==s.day||!x.h||!x.loc||!x.w.some(w=>s.w.includes(w)))return;const e=toMin(x.h)+(x.m||60);if(e<=st&&(!best||e>best.e))best={x,e}});return best};
/* Heure de départ : début de l'intervention moins la route, plus 10 min de préparation si on part de l'agence */
const depOf=s=>{const p=prevLoc(s),from=p?p.x.loc:AG,t=trav(from,s.loc);return{s,t,from:p?p.x.loc.n:"l'agence",at:new Date(+atD(s.day,s.h)-(t+(p?0:10))*6e4)}};
const deps=id=>allSteps().filter(s=>s.loc&&s.h&&s.day!=null&&!s.done&&(!id||s.w.includes(id))).map(depOf).filter(d=>+d.at>Date.now()-15*6e4).sort((a,b)=>a.at-b.at);
const left=ms=>{if(ms<=0)return"C'est l'heure de partir";const m=Math.floor(ms/6e4),sec=Math.floor(ms/1e3)%60;if(m<60)return`dans ${m} min ${String(sec).padStart(2,'0')} s`;const h=Math.floor(m/60);if(h<24)return`dans ${h} h ${String(m%60).padStart(2,'0')}`;const d=Math.round(h/24);return`dans ${d} jour${d>1?'s':''}`};
const cdChip=d=>`<span class="cd${+d.at<=Date.now()?' now':''}" data-cd="${+d.at}">${left(+d.at-Date.now())}</span>`;

/* Détection des conflits : double réservation, trajet trop court, véhicule non conforme */
const conflicts=()=>{const out=[],S=allSteps().filter(s=>s.day!=null&&s.day>=-1&&s.day<=13&&!s.done);
  STAFF.forEach(p=>{const L=S.filter(s=>s.h&&s.w.includes(p.id)).map(s=>({s,a:toMin(s.h),b:toMin(s.h)+(s.m||60)})).sort((x,y)=>(x.s.day-y.s.day)||(x.a-y.a));
    for(let i=1;i<L.length;i++){const A=L[i-1],B=L[i];if(A.s.day!==B.s.day)continue;
      if(B.a<A.b)out.push({k:'double',w:[p.id],day:B.s.day,keys:[key(A.s),key(B.s)],t:`${first(p.id)} est prévu à deux endroits ${lcf(dayLabel(B.s.day))} : ${lab(A.s)} ${sur(A.s.dos.n)} (${A.s.h}) et ${lab(B.s)} ${sur(B.s.dos.n)} (${B.s.h}).`});
      else if(A.s.loc&&B.s.loc){const t=trav(A.s.loc,B.s.loc),g=B.a-A.b;if(g<t)out.push({k:'trajet',w:[p.id],day:B.s.day,keys:[key(B.s)],t:`${first(p.id)}, ${lcf(dayLabel(B.s.day))} : ${t} min de route entre ${A.s.loc.n} et ${B.s.loc.n}, mais seulement ${g} min prévues.`})}}});
  S.filter(s=>s.v&&vehLate(s.v)).forEach(s=>out.push({k:'veh',w:s.w,day:s.day,keys:[key(s)],t:`Le véhicule ${s.v} est prévu pour « ${s.c} ${sur(s.dos.n)} » (${lcf(dayLabel(s.day))}) alors que sa visite de conformité est dépassée.`}));
  return out};
const CTI={double:'Conflit de planning',trajet:'Trajet trop serré',veh:'Véhicule non conforme'};
const vigRow=c=>`<div class="vig ${c.k}">${ICON.alert}<div><b>${CTI[c.k]}</b><small>${esc(c.t)}</small></div></div>`;

/* Score de conformité de l'agence */
const score=()=>{let v=100;D.ech.filter(e=>!e.done).forEach(e=>{v-=e.d<0?15:e.d===0?10:e.d<=30?5:e.d<=90?1:0});v-=conflicts().length*3;return Math.max(0,Math.min(100,v))};
const gauge=v=>{const C=301.6,col=v>=85?'var(--brand)':v>=65?'var(--soon)':'var(--late)';return `<svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="48" fill="none" style="stroke:var(--line)" stroke-width="11"/><circle class="gv" cx="56" cy="56" r="48" fill="none" style="stroke:${col}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${(C*(1-v/100)).toFixed(1)}"/></svg>`};

/* Météo réelle (Open-Meteo, service gratuit sans clé, données Météo-France incluses).
   Ville de l'agence + commune de chaque lieu du jour (devinée dans le nom du lieu). */
const WXC=c=>c===0?['Ensoleillé','sun']:c<=2?['Éclaircies','part']:c===3?['Nuageux','cloud']:c<=48?['Brouillard','fog']:c<=57?['Bruine','rain']:c<=67?['Pluie','rain']:c<=77?['Neige','cloud']:c<=82?['Averses','rain']:c<=86?['Averses de neige','cloud']:['Orage','rain'];
let VILLE='',METEO=null;const GEO={};const WXL={};
const geoKey='manea-geo';try{Object.assign(GEO,JSON.parse(localStorage.getItem(geoKey)||'{}'))}catch(e){}
const communeDe=l=>{const m=String(l||'').match(/(?:\s(?:de|du|à|a)\s|\sd['’]|\s-\s)([A-ZÀ-Ý][^,]*)$/);return m?m[1].trim():''};
const geocode=async n=>{if(!n)return null;if(n in GEO)return GEO[n];
  try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(n)}&count=1&language=fr&countryCode=FR`);const j=await r.json(),g=j.results&&j.results[0];
    GEO[n]=g?{lat:g.latitude,lon:g.longitude,n:g.name}:null;try{localStorage.setItem(geoKey,JSON.stringify(GEO))}catch(e){}return GEO[n]}catch(e){return null}};
const prevision=async g=>{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max&timezone=Europe%2FParis&forecast_days=7`);if(!r.ok)throw new Error('météo');return r.json()};
const chargerMeteo=async()=>{if(!VILLE)return;
  try{const g=await geocode(VILLE);if(!g)return;METEO=Object.assign(await prevision(g),{lieu:g.n,at:Date.now()});
    const ls=[...new Set(allSteps().filter(s=>s.lieu&&s.h&&s.day!=null&&s.day>=0&&s.day<7).map(s=>communeDe(s.lieu)).filter(c=>c&&c.toLowerCase()!==VILLE.toLowerCase()))];
    for(const c of ls){const gc=await geocode(c);if(gc&&!(WXL[c]&&Date.now()-WXL[c].at<18e5))try{WXL[c]=Object.assign(await prevision(gc),{at:Date.now()})}catch(e){}}
    if(UI.user&&!document.querySelector('dialog[open]')&&!document.querySelector('#app form')&&!document.activeElement?.matches?.('textarea,input'))render()}catch(e){}};
/* Prévision à une heure donnée (jour décalé n, heure "hh:mm"), pour un lieu ou l'agence */
const wxAt=(n,h,lieu)=>{const c=communeDe(lieu),M=(c&&WXL[c])||METEO;if(!M||!M.hourly)return null;const k=`${iso(n)}T${String(parseInt(h,10)).padStart(2,'0')}:00`,i=M.hourly.time.indexOf(k);if(i<0)return null;
  const H=M.hourly;return {lib:WXC(H.weather_code[i]),t:Math.round(H.temperature_2m[i]),p:H.precipitation_probability[i]||0,v:Math.round(H.wind_speed_10m[i]),raf:Math.round(H.wind_gusts_10m[i]),ou:M===METEO?'':c}};
const wxOf=n=>{const M=METEO;if(!M||!M.daily)return null;const i=M.daily.time.indexOf(iso(n));if(i<0)return null;const l=WXC(M.daily.weather_code[i]);return [l[0],l[1],Math.round(M.daily.temperature_2m_max[i]),M.daily.precipitation_probability_max[i]||0,Math.round(M.daily.temperature_2m_min[i]),Math.round(M.daily.wind_gusts_10m_max[i])]};
const conseils=(p,raf,t)=>[p>=50?'prévoir parapluies et barnum':p>=30?'parapluies dans le véhicule':'',raf>=50?'vent fort : barnum et gerbes à arrimer':'',t>=28?"chaleur : eau et coin d'ombre pour la famille":'',t<=1?'gel : allées du cimetière glissantes':''].filter(Boolean);
const wxChip=(n,h,lieu)=>{if(n==null)return'';const a=h?wxAt(n,h,lieu):null;let lib,t,p,raf;
  if(a){lib=a.lib;t=a.t;p=a.p;raf=a.raf}else{const w=wxOf(n);if(!w)return'';lib=[w[0],w[1]];t=w[2];p=w[3];raf=w[5]}
  const c=conseils(p,raf,t),r=p>=50||raf>=50;return `<span class="wx${r?' rain':''}">${ICON[lib[1]]}${lib[0]} · ${t} °C${p?` · pluie ${p} %`:''}${c.length?' · '+c.join(' · '):''}</span>`};
const meteoCard=()=>{if(!VILLE)return'';const M=METEO;
  if(!M||!M.current)return `<section class="card meteo"><h2>Météo du jour · ${esc(VILLE)}</h2><p class="empty">Chargement de la météo…</p></section>`;
  const cu=M.current,l=WXC(cu.weather_code),w=wxOf(0)||[l[0],l[1],'','',''],c=conseils(w[3],w[5],w[2]);
  const hrs=[8,10,12,14,16,18].map(h=>{const a=wxAt(0,h+':00');return a?`<div class="mh${a.p>=50?' rain':''}"><small>${h} h</small>${ICON[a.lib[1]]}<b>${a.t}°</b><small>${a.p?a.p+' %':'–'}</small></div>`:''}).join('');
  const cer=allSteps().filter(s=>s.day===0&&s.h&&!s.done).sort((a,b)=>a.h.localeCompare(b.h)).map(s=>{const a=wxAt(0,s.h,s.lieu);return a?`<div class="mc"><b>${s.h}</b><span>${esc(lab(s))} ${esc(sur(s.dos.n))}${s.lieu?' · '+esc(s.lieu):''}</span>${wxChip(0,s.h,s.lieu)}</div>`:''}).join('');
  return `<section class="card meteo"><h2>Météo du jour · ${esc(M.lieu||VILLE)}</h2>
  <div class="mnow">${ICON[l[1]]}<div><span class="mt">${Math.round(cu.temperature_2m)} °C</span><p>${esc(l[0])} · ${w[4]}° / ${w[2]}°</p><p>Pluie ${w[3]} % · vent ${Math.round(cu.wind_speed_10m)} km/h</p>${c.length?`<p class="mcons">${ICON.sparkle}${esc(cap(c.join(' · ')))}</p>`:''}</div></div>
  <div class="mhs">${hrs}</div>
  <p class="mute small">Open-Meteo (Météo-France) · météo de chaque lieu dans « Prochains départs »</p></section>`};
setInterval(()=>{if(UI.user&&!document.hidden)chargerMeteo()},18e5);

/* Vue 3D de l'accueil : globe des lieux du jour + arbre de compétences (module chargé à la demande) */
const V3={globe:{el:null,inst:null,charge:false},arbre:{el:null,inst:null,charge:false}};
const typeLieu=l=>/crémat|cremat/i.test(l)?'crematorium':/cimeti/i.test(l)?'cimetiere':/[ée]glise|chapelle|temple|basilique|cath[ée]drale|mosqu|synagog/i.test(l)?'eglise':/salle|funérarium|funerarium|chambre funéraire|maison funéraire/i.test(l)?'salle':'autre';
const v3Steps=()=>allSteps().filter(s=>s.lieu&&s.day!=null&&(s.day===0||s.day===1)).sort((a,b)=>(a.day-b.day)||(a.h||'99').localeCompare(b.h||'99'));
const v3Donnees=async()=>{
  const S=v3Steps(),nx=S.find(s=>!s.done&&s.h&&+atD(s.day,s.h)>Date.now()-15*6e4);
  const lieux=[];for(const s of S){const c=communeDe(s.lieu)||'';lieux.push({lieu:s.lieu,type:typeLieu(s.lieu),commune:c,quand:`${dayLabel(s.day)}${s.h?' · '+s.h:''} · ${lab(s)} ${sur(s.dos.n)}`,equipe:whoTxt(s.w),fait:s.done,prochain:s===nx,geo:c?await geocode(c):null})}
  const dossiers=D.dos.map(d=>{const p=prog(d),und=d.s.filter(s=>!s.done).sort((a,b)=>((a.day??99)-(b.day??99))||(a.h||'99').localeCompare(b.h||'99'))[0];
    return {titre:d.n,sous:`${p} % acquis · ${d.ty}`,etat:p>0?'fait':'avenir',dossier:d.id,etapes:d.s.map(s=>({titre:s.t,sous:`${sur(d.n)} · ${dayLabel(s.day)}${s.h?' à '+s.h:''} · ${whoTxt(s.w)}`,etat:s.done?'fait':s===und?'encours':'avenir'}))}});
  return {agence:{nom:AGENCE.replace(/\s*\(test\)/,''),ville:VILLE,geo:VILLE?await geocode(VILLE):null},lieux,arbre:{titre:'Agence',sous:`${D.dos.length} dossier${D.dos.length>1?'s':''}`,dossiers}}};
const v3Liste=()=>{const S=v3Steps();
  return S.length?`<ul>${S.map(s=>`<li class="${s.done?'fait':''}"><i class="tl ${typeLieu(s.lieu)}"></i><b>${dayLabel(s.day)}${s.h?' · '+s.h:''}</b> ${esc(lab(s))} ${esc(sur(s.dos.n))} · ${esc(s.lieu)}</li>`).join('')}</ul>`:'<p class="empty">Aucun lieu prévu aujourd\'hui ni demain.</p>'};
const v3Maj=()=>{const g=V3.globe.el;if(g)g.querySelector('.v3-liste').innerHTML=`<h3>Lieux d'aujourd'hui et demain</h3>${v3Liste()}`;
  if(V3.globe.inst||V3.arbre.inst)v3Donnees().then(d=>{V3.globe.inst&&V3.globe.inst.maj(d);V3.arbre.inst&&V3.arbre.inst.maj(d)}).catch(()=>{})};
const v3Bloc=mode=>{const e=document.createElement('div');e.className='v3';
  e.innerHTML=`<small class="mute v3-aide">${mode==='globe'?'Touche le globe : il tourne puis plonge sur vos lieux. Glisse pour tourner, pince pour zoomer.':'Chaque branche est un dossier, chaque point une étape. Touche un point pour le détail.'}</small>
  <div class="v3-zone"><div class="v3-labels" aria-hidden="true"></div><div class="v3-info" hidden></div><button type="button" class="v3-go" hidden>Toucher le globe pour aller sur nos lieux</button><button type="button" class="v3-back" hidden>Revoir le globe</button><div class="v3-leg" hidden></div><p class="v3-wait">Chargement de la vue 3D…</p></div>${mode==='globe'?'<div class="v3-liste"></div>':''}`;
  new IntersectionObserver((es,ob)=>{const V=V3[mode];if(!es[0].isIntersecting||V.charge)return;V.charge=true;ob.disconnect();
    import('./visuel3d.js').then(m=>{const z=e.querySelector('.v3-zone');V.inst=m.creer(e,{mode,onOuvrir:id=>{UI.open=id;UI.tab='dossiers';render();window.scrollTo(0,0)}});
      z.querySelector('.v3-wait').remove();if(!V.inst){z.classList.add('sans');e.classList.add('sans');z.insertAdjacentHTML('beforeend',`<p class="v3-wait">La vue 3D n'est pas disponible sur cet appareil.${mode==='globe'?' Les lieux sont listés ci-dessous.':''}</p>`);return}
      v3Maj()}).catch(()=>{const w=e.querySelector('.v3-wait');if(w)w.textContent='Vue 3D indisponible pour le moment.'})},{rootMargin:'200px'}).observe(e);
  return e};
const placer3d=()=>{let vu=false;['globe','arbre'].forEach(k=>{const slot=$('#v3-'+k);if(!slot)return;vu=true;if(!V3[k].el)V3[k].el=v3Bloc(k);slot.replaceWith(V3[k].el)});if(vu)v3Maj()};

/* Journal d'activité horodaté */
const NET={off:false,sim:false,q:0};
const logA=txt=>{D.log.unshift({at:Date.now(),by:UI.user,txt});if(D.log.length>300)D.log.length=300;if(NET.off){NET.q++;offUI()}};
const lgRow=l=>`<div class="lg"><time>${hhmm(new Date(l.at))}</time><span class="av">${ini(l.by)}</span><p><b>${esc(first(l.by))}</b> ${esc(l.txt)}</p></div>`;

/* Résumé du jour */
const astreinte=n=>[...new Set((D.shifts||[]).filter(x=>x.wd===wdOf(n)&&/Astreinte/.test(x.t)).flatMap(x=>x.w))].map(first);
const resume=id=>{const S=allSteps().filter(s=>s.day===0&&(!id||s.w.includes(id)));
  const cer=S.filter(s=>/Cérémonie|Inhumation|Crémation/.test(s.c)).length,r1=S.filter(s=>/R1|RDV/.test(s.c)).length,tr=S.filter(s=>/Transfert/.test(s.c)).length,todo=S.filter(s=>!s.done).length;
  const parts=[cer?`${cer} cérémonie${cer>1?'s':''}`:'aucune cérémonie'];if(r1)parts.push(`${r1} rendez-vous famille`);if(tr)parts.push(`${tr} transfert${tr>1?'s':''}`);
  let t=S.length?`Aujourd'hui : ${parts.join(', ')}, ${todo?`${todo} étape${todo>1?'s':''} encore à faire`:'tout est fait'}.`:"Aujourd'hui : rien de prévu.";
  const a=astreinte(0);if(a.length)t+=` Astreinte : ${a.join(', ')}.`;
  const tom=allSteps().filter(s=>s.day===1&&(!id||s.w.includes(id))).length;t+=` Demain : ${tom} intervention${tom>1?'s':''}.`;
  if(!id){const late=D.ech.filter(e=>!e.done&&e.d<0);if(late.length)t+=` À régler en priorité : ${late.map(e=>lcf(e.l)).join(', ')}.`;const c=conflicts().length;if(c)t+=` ${c} point${c>1?'s':''} de vigilance dans le planning.`}
  return t};

/* Notifications : centre, rappels de départ (1 h, 30, 15 et 5 min avant), notifications de l'appareil */
const NOTE=[];let NSEQ=1;const SENT={};
const NICON={dep:'car',late:'alert',conf:'alert',sun:'sparkle',ok:'check',info:'bell'};
const nBadge=()=>{const n=NOTE.filter(x=>!x.read).length,b=$('#nbdg'),bl=$('#bell');if(b)b.textContent=n?String(n):'';if(bl)bl.setAttribute('aria-label',n?`Notifications, ${n} non lue${n>1?'s':''}`:'Notifications')};
const pushN=(ti,tx,k='info',o={})=>{NOTE.unshift({id:NSEQ++,at:Date.now(),ti,tx,k,read:false});nBadge();if($('#notif').open)notifView();
  if(o.toast!==false)toast(`${ti} · ${tx}`,false);
  if(o.loud){if(PREF.sound!==false)playOk();try{navigator.vibrate&&navigator.vibrate([30,60,30])}catch(e){}
    try{if(PREF.sys&&'Notification' in window&&Notification.permission==='granted'&&document.hidden)new Notification('Manea · '+ti,{body:tx})}catch(e){}}};
const TH=[60,30,15,5,0];
const checkDeps=()=>{if(!UI.user)return;const me=who(UI.user);
  deps(me.boss?null:me.id).forEach(d=>{const m=Math.ceil((+d.at-Date.now())/6e4),cr=TH.filter(t=>m<=t);if(!cr.length)return;
    const t=Math.min(...cr),k=key(d.s)+':'+t;if(SENT[k])return;cr.forEach(x=>SENT[key(d.s)+':'+x]=1);if(me.boss&&t>15)return;
    pushN(m<=0?'Départ maintenant':`Départ dans ${m} min`,`${me.boss?whoTxt(d.s.w)+' : ':''}${lab(d.s)} ${sur(d.s.dos.n)}, ${d.s.loc.n} à ${d.s.h}. ${d.t} min de route depuis ${d.from}.`,'dep',{loud:true})})};
const welcomeN=()=>{NOTE.length=0;Object.keys(SENT).forEach(k=>delete SENT[k]);const me=who(UI.user),mine=c=>me.boss||c.w.includes(me.id);
  const nd=deps(me.boss?null:me.id)[0];
  conflicts().filter(mine).forEach(c=>pushN(CTI[c.k],c.t,'conf',{toast:false}));
  D.ech.filter(e=>!e.done&&e.d<0&&(me.boss||e.w===me.id)).forEach(e=>pushN('Échéance dépassée',`${e.l} : en retard de ${-e.d} jour${-e.d>1?'s':''}.`,'late',{toast:false}));
  if(nd)pushN('Prochain départ',`${dayLabel(nd.s.day)} à ${hhmm(nd.at)} : ${lab(nd.s)} ${sur(nd.s.dos.n)}, ${nd.s.loc.n}.`,'dep',{toast:false});
  pushN('Résumé du jour',resume(me.boss?null:me.id),'sun',{toast:false});
  checkDeps()};
const notifView=()=>{$('#notif-b').innerHTML=`<div class="ntop"><button type="button" class="btn" id="n-test">Tester un rappel de départ</button>${NOTE.some(x=>!x.read)?'<button type="button" class="btn" id="n-read">Tout marquer comme lu</button>':''}</div>
  <div class="nlist">${NOTE.map(n=>`<div class="nt${n.read?'':' unread'}${n.k==='late'||n.k==='conf'?' late':''}"><span class="ni">${ICON[NICON[n.k]||'bell']}</span><div><b>${esc(n.ti)}</b><small>${esc(n.tx)}</small><time>${hhmm(new Date(n.at))}</time></div></div>`).join('')||'<p class="empty">Aucune notification.</p>'}</div>
  <p class="mute small">Les rappels de départ arrivent 1 h, 30 min, 15 min et 5 min avant l'heure de partir, temps de route compris. Active les notifications de l'appareil dans les paramètres pour les recevoir même quand l'appli est en arrière-plan.</p>`};

/* Hors ligne : bandeau et file d'attente */
const offUI=()=>{const b=$('#offb');if(!b)return;b.hidden=!(NET.off&&UI.user);$('#offt').textContent=`Hors ligne · ${NET.q?`${NET.q} modification${NET.q>1?'s':''} en attente, envoi automatique au retour du réseau`:'tu peux continuer à travailler, tout sera synchronisé'}`};
const setNet=off=>{if(NET.off===off){offUI();return}NET.off=off;if(!off){const n=NET.q;NET.q=0;toast(n?`Réseau retrouvé : ${n} modification${n>1?'s':''} synchronisée${n>1?'s':''}.`:'Réseau retrouvé.',false)}offUI()};
addEventListener('offline',()=>setNet(true));addEventListener('online',()=>{if(!NET.sim)setNet(false)});

/* ===================== Équipe suggérée ===================== */
const poolOf=r=>STAFF.filter(p=>r==='P'?/Porteur|chauffeur/i.test(p.r):r==='C'?/Conseill|Assist|Secr/i.test(p.r):/Maître/i.test(p.r)).map(p=>p.id);
const NEED={'Cérémonie':['M','P','P'],'Inhumation':['M','P','P'],'Crémation':['P'],'Transfert':['P','P'],'Mise en bière':['P','P'],'RDV famille':['C'],'R1 agence':['C'],'Mairie':['C'],'Démarches':['C'],'Soins':['C'],'Marbrerie':['P'],'Remise urne':['C']};
const busy=(id,day,h,m,ex)=>day!=null&&!!h&&allSteps().some(x=>key(x)!==ex&&x.day===day&&x.h&&x.w.includes(id)&&toMin(x.h)<toMin(h)+(m||60)&&toMin(h)<toMin(x.h)+(x.m||60));
const load=(id,day)=>allSteps().filter(x=>x.w.includes(id)&&(day==null?(x.day!=null&&x.day>=0):x.day===day)).length;
const suggest=(s,ex)=>{const got=[];(NEED[s.c]||['P']).forEach(r=>{const P=poolOf(r),free=P.filter(id=>!got.includes(id)&&!busy(id,s.day,s.h,s.m,ex)).sort((a,b)=>load(a,s.day)-load(b,s.day));const c=free[0]||P.find(id=>!got.includes(id));if(c)got.push(c)});return got};

/* ===================== Dossier : famille, R1, documents, notes ===================== */
const R1C=/R1|RDV famille/;
const dosExtra=d=>{const N=(D.notes[d.id]||[]),noTeam=d.s.some(s=>!s.w.length),me=who(UI.user);
  if(UI.editd===d.id)return `<div class="dx">${formI(d)}</div>`;
  return `<div class="dx">
  <div class="fam"><b>${d.dd!=null?`Décès le ${fd(d.dd,{day:'numeric',month:'long',year:'numeric'})}`:'Date du décès à renseigner'}</b>${d.fam?`<small>Contact famille : ${esc(d.fam.n)}${d.fam.l?` (${esc(lcf(d.fam.l))})`:''}${d.fam.tel?` · <a href="tel:${esc(d.fam.tel.replace(/\s/g,''))}">${esc(d.fam.tel)}</a>`:''}</small>`:''}</div>
  ${isBoss()?`<div class="acts">
    <button type="button" class="btn" data-edit="${d.id}:new">${ICON.cal} Ajouter une étape</button>
    ${noTeam?`<button type="button" class="btn" data-sugg="${d.id}">${ICON.sparkle} Suggérer l'équipe</button>`:''}
    <button type="button" class="btn" data-editd="${d.id}">${ICON.pen} Modifier les infos</button>
    ${me.patron?`<button type="button" class="btn" data-deld="${d.id}" style="color:var(--late)">Supprimer le dossier</button>`:''}
  </div>`:''}
  <h3>Notes</h3>
  ${N.map(n=>`<div class="nn">${esc(n.t)}<small>Écrite par ${esc(first(n.by))}, ${lcf(dayLabel(dayOff(n.at)))} à ${hhmm(new Date(n.at))}</small></div>`).join('')||'<p class="empty">Aucune note.</p>'}
  <div class="nbox"><textarea id="nt-${d.id}" placeholder="Écris ou dicte une note…" aria-label="Nouvelle note pour le dossier ${esc(sur(d.n))}"></textarea>
    <div class="acts"><button type="button" class="btn mic" data-mic="${d.id}" aria-pressed="false">${ICON.mic}<span>Dicter</span></button><button type="button" class="btn main" data-note="${d.id}">Ajouter la note</button></div></div>
  </div>`};
const formI=d=>`<form class="form" id="editD" data-id="${d.id}" style="margin:0">
  <label class="full">Nom du défunt<input id="i-n" required value="${esc(d.n)}"></label>
  <label>Type d'obsèques<select id="i-t">${['À définir','Inhumation','Crémation'].map(x=>`<option${x===d.ty?' selected':''}>${x}</option>`).join('')}</select></label>
  <label>Date du décès<input type="date" id="i-dd" value="${d.dd!=null?iso(d.dd):''}" max="${iso(0)}"></label>
  <label>Suivi par<select id="i-c"><option value="">—</option>${STAFF.filter(s=>s.boss).map(s=>`<option value="${s.id}"${s.id===d.con?' selected':''}>${esc(s.n)}</option>`).join('')}</select></label>
  <label>Contact famille<input id="i-f" value="${esc(d.fam?d.fam.n:'')}"></label>
  <label>Lien<select id="i-l"><option value="">—</option>${['Fille','Fils','Conjoint','Conjointe','Frère','Sœur','Petit-enfant','Autre'].map(x=>`<option${d.fam&&d.fam.l===x?' selected':''}>${x}</option>`).join('')}</select></label>
  <label>Téléphone<input id="i-tel" inputmode="tel" value="${esc(d.fam&&d.fam.tel||'')}"></label>
  <div class="full acts"><button class="btn main" type="submit">Enregistrer</button><button type="button" class="btn" data-editd="">Annuler</button></div></form>`;
let REC=null;
const micToggle=(id,btn)=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){toast("La dictée n'est pas disponible sur ce navigateur. Essaie Chrome ou Safari.",false);return}
  if(REC){REC.stop();return}
  const ta=$('#nt-'+id),base=ta.value?ta.value.trim()+' ':'',lab=btn.querySelector('span');
  try{REC=new SR()}catch(e){toast("La dictée n'a pas pu démarrer.",false);return}
  REC.lang='fr-FR';REC.interimResults=true;REC.continuous=true;
  REC.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;ta.value=base+t;ta.dataset.v='1'};
  REC.onend=()=>{REC=null;btn.setAttribute('aria-pressed','false');lab.textContent='Dicter'};
  REC.onerror=e=>{if(e.error==='not-allowed')toast("Le micro n'est pas autorisé. Autorise-le dans le navigateur.",false)};
  btn.setAttribute('aria-pressed','true');lab.textContent='Arrêter';REC.start()};
const scanDoc=(id,file)=>{if(!file)return;const d=D.dos.find(x=>x.id===id),L=(D.docs[id]=D.docs[id]||[]);
  const have=t=>L.some(x=>x.ty===t),ty=!have('Acte de décès')?'Acte de décès':!have("Pièce d'identité")?"Pièce d'identité":!have('Livret de famille')?'Livret de famille':'Document';
  toast('Analyse du document…',false);
  setTimeout(()=>{L.push({ty,at:Date.now(),by:UI.user,url:URL.createObjectURL(file)});logA(`a scanné « ${ty} » dans le dossier ${sur(d.n)}`);render();toast(`Rangé dans le dossier ${sur(d.n)} : ${ty}.`,false)},900)};

/* ===================== Rendez-vous en agence ===================== */
const rdvList=()=>allSteps().filter(s=>R1C.test(s.c)).sort((a,b)=>((a.day??99)-(b.day??99))||(a.h||'99').localeCompare(b.h||'99'));
const famOf=d=>d.fam?'Famille '+sur(d.fam.n):'Famille '+sur(d.n);
const rRow=s=>{const d=s.dos;return `<div class="row"><div><b>${dayLabel(s.day)}${s.h?' · '+s.h:''} · ${esc(famOf(d))}</b><small>Pour ${esc(d.n)} · avec ${esc(whoTxt(s.w))}${d.fam?' · '+esc(d.fam.tel):''}</small>${d.r1?`<small>Devis ${eur(d.r1.total)}${d.r1.sig?' · signé':''}</small>`:''}</div>${s.done?'<span class="pill">Fait</span>':`<button type="button" class="btn main" data-r1="${key(s)}">${d.r1draft?'Reprendre le R1':'Démarrer le R1'}</button>`}</div>`};
const CONS=()=>STAFF.filter(x=>/Dirig|Conseill|Assist/.test(x.r));
const consOpts=(day,h)=>{const sg=suggest({c:'R1 agence',day,h,m:60,w:[]})[0];return CONS().map(x=>`<option value="${x.id}"${x.id===sg?' selected':''}>${esc(x.n)}${x.id===sg?' (suggéré, libre)':busy(x.id,day,h,60)?' (occupé)':''}</option>`).join('')};
const formR=()=>`<form class="form" id="addR">
  <label class="full">Défunt<input id="r-d" required placeholder="Ex. : M. André Petit"></label>
  <label>Contact famille<input id="r-f" required placeholder="Ex. : Marie Petit" autocomplete="off"></label>
  <label>Lien<select id="r-l">${['Fille','Fils','Conjoint','Conjointe','Frère','Sœur','Petit-enfant','Autre'].map(x=>`<option>${x}</option>`).join('')}</select></label>
  <label>Téléphone<input id="r-t" inputmode="tel" placeholder="06 00 00 00 00"></label>
  <label>Date<input type="date" id="r-day" value="${iso(1)}" required></label>
  <label>Heure<input type="time" id="r-h" value="10:00" required></label>
  <label>Conseiller<select id="r-c">${consOpts(1,'10:00')}</select></label>
  <button class="btn main" type="submit">Planifier le rendez-vous</button></form>`;
const rdv=()=>`<div class="hello"><h1>Rendez-vous en agence</h1></div><section class="card"><h2>Arrive à la prochaine étape</h2><p class="mute">Le premier rendez-vous avec la famille (R1) guidé étape par étape, jusqu'au devis signé. En attendant, ajoute une étape « R1 agence » dans le dossier.</p><button type="button" class="link" data-go="dossiers">Aller aux dossiers</button></section>`;
/* ===================== Journal ===================== */
const journal=()=>{const g={};D.log.forEach(l=>{const k=dayOff(l.at);(g[k]=g[k]||[]).push(l)});
  return `<div class="hello"><h1>Journal d'activité</h1><p class="mute">Chaque action est enregistrée avec son heure et son auteur. Utile en cas de contrôle.</p></div>
  <section class="card">${Object.keys(g).sort((a,b)=>b-a).map(k=>`<h3 class="lday">${dayLabel(+k)}</h3>${g[k].map(lgRow).join('')}`).join('')||'<p class="empty">Aucune action pour l\'instant.</p>'}</section>`};

/* ===================== Assistant R1 ===================== */
const COF=[
  {id:'eco',n:'Écologique',m:'Bois brut non traité',p:540,cre:true,col:'#d9c7a3'},
  {id:'ess',n:'Essentiel',m:'Pin, finition naturelle',p:690,cre:true,col:'#e2c48f'},
  {id:'tra',n:'Tradition',m:'Chêne, vernis à l\'eau',p:1290,cre:true,col:'#b27b47'},
  {id:'pre',n:'Prestige',m:'Chêne massif mouluré, poignées laiton',p:2450,cre:false,col:'#7b4a27'}];
const OPTS=[['soins','Soins de conservation','Présentation du défunt dans de bonnes conditions',350],['toil','Toilette et habillage','',150],['avis','Avis de décès','Journal local et site internet',180],['fleur','Composition florale','',120],['plaque','Plaque funéraire gravée','',95],['fp','Faire-part, 50 exemplaires','',85],['livre','Registre de condoléances','',35],['mc','Maître de cérémonie','Organisation et prise de parole',280],['mus','Musique pendant la cérémonie','',60]];
const BASE=[['Démarches et formalités administratives',390],['Transport du corps en véhicule agréé',290],['Mise en bière et fermeture du cercueil',120],['Porteurs (4 personnes)',360]];
const R1S=['Accueil','Inhumation ou crémation','Cérémonie','Cercueil','Options','Devis et signature'];
const PLACES=[{n:'Église de Ruelle-sur-Touvre',lat:45.6788,lng:0.2282},{n:'Église de Champniers',lat:45.7145,lng:0.2045},{n:'Salle municipale de La Couronne',lat:45.6095,lng:0.1005},{n:'Crématorium',lat:45.6262,lng:0.1290},{n:"Salon de cérémonie de l'agence",lat:45.6412,lng:0.1985}];
const CIM=[{n:'Cimetière de Ruelle-sur-Touvre',lat:45.6822,lng:0.2361},{n:'Cimetière de La Couronne',lat:45.6120,lng:0.0950},{n:'Cimetière de Soyaux',lat:45.6435,lng:0.2050}];
const coffin=c=>`<svg viewBox="0 0 220 64" aria-hidden="true"><polygon points="6,20 48,5 214,16 214,48 48,59 6,44" fill="${c}" stroke="rgb(0 0 0/.35)" stroke-width="2" stroke-linejoin="round"/><polygon points="16,23 50,14 204,22 204,42 50,50 16,41" fill="none" stroke="rgb(255 255 255/.4)" stroke-width="2" stroke-linejoin="round"/></svg>`;
let R1=null;
const r1Lines=x=>{const L=BASE.map(([t,p])=>({t,p,g:'obl'}));const c=COF.find(z=>z.id===x.cof);
  if(c)L.push({t:`Cercueil ${c.n} (${lcf(c.m)}), capiton ${lcf(x.cap)}`,p:c.p,g:'obl'});
  if(x.ty==='Inhumation')L.push({t:x.conc==='Concession à acheter'?'Creusement et inhumation':'Ouverture et fermeture du caveau',p:x.conc==='Concession à acheter'?520:450,g:'obl'});
  if(x.ty==='Crémation')L.push({t:'Redevance du crématorium',p:650,g:'obl'},{t:'Urne cinéraire',p:90,g:'obl'});
  OPTS.forEach(([k,t,,p])=>{if(x.opts[k])L.push({t,p,g:'opt'})});return L};
const r1sum=x=>[x.ty,x.cer?`cérémonie ${lcf(x.cer)}${x.cer!=='Sans cérémonie'&&x.place?' · '+x.place:''}`:'',x.cdate?`le ${new Date(x.cdate+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})} à ${x.ch}`:'',(COF.find(c=>c.id===x.cof)||{}).n?'cercueil '+COF.find(c=>c.id===x.cof).n:'',x.ty==='Crémation'&&x.cendres?'cendres : '+lcf(x.cendres):'',x.ty==='Inhumation'&&x.conc?lcf(x.conc):''].filter(Boolean).join(' · ');
const openR1=k=>{const [id,i]=k.split(':'),d=D.dos.find(x=>x.id===id);if(!d)return;
  R1={id,i:+i,step:0,err:'',x:Object.assign({def:d.n,dd:iso(-1),lieu:'Domicile',fam:d.fam?d.fam.n:'',lien:d.fam?d.fam.l:'Fille',tel:d.fam?d.fam.tel:'',ty:d.ty==='À définir'?'':d.ty,conc:'',cim:CIM[0].n,cendres:'',cer:'',place:PLACES[0].n,cdate:iso(3),ch:'10:30',cof:'',cap:'Satin blanc',opts:{},recu:false,sig:null},d.r1draft?JSON.parse(JSON.stringify(d.r1draft)):{})};
  if(!d.r1draft)R1.x.ch=freeSlot(dayIso(R1.x.cdate))||'10:30';
  closeAll();r1View();$('#r1').showModal?$('#r1').showModal():$('#r1').setAttribute('open','')};
const ch=(f,v,label,sub='',dis=false)=>`<button type="button" data-fc="${f}|${esc(v)}" aria-pressed="${R1.x[f]===v}"${dis?' disabled':''}><b>${esc(label||v)}</b>${sub?`<small>${esc(sub)}</small>`:''}</button>`;
const fld=(f,label,type='text',extra='')=>`<label${type==='text'&&!extra.includes('half')?' class="full"':''}>${label}<input type="${type}" data-f="${f}" value="${esc(R1.x[f]||'')}"${extra.replace('half','')}></label>`;
const sel=(f,label,opts,full)=>`<label${full?' class="full"':''}>${label}<select data-f="${f}">${opts.map(o=>`<option${R1.x[f]===o?' selected':''}>${esc(o)}</option>`).join('')}</select></label>`;
/* Créneau où le maître de cérémonie et deux porteurs sont libres, de la mise en bière jusqu'à l'inhumation ou la crémation */
/* Équipe de cérémonie : un maître de cérémonie et deux porteurs libres, de la mise en bière jusqu'à l'inhumation ou la crémation */
const crewAt=(day,h)=>{const a=shiftT(h,-90),free=id=>!busy(id,day,a,210),M=poolOf('M'),P=poolOf('P'),fm=M.filter(free),fp=P.filter(free);
  return{need:M.length>=1&&P.length>=2,ok:fm.length>=1&&fp.length>=2,crew:[...fm.slice(0,1),...fp.slice(0,2)],busy:[...M,...P].filter(id=>!free(id))}};
const freeSlot=day=>{for(let t=9*60;t<=16*60;t+=30){const h=pad(t);if(crewAt(day,h).ok)return h}return null};
const delayChk=()=>{const x=R1.x;if(!x.dd||!x.cdate)return'';const n=Math.round((new Date(x.cdate+'T12:00')-new Date(x.dd+'T12:00'))/864e5),cd=dayIso(x.cdate);
  const a=n<1?`<span class="chk bad">${ICON.alert}Trop tôt : il faut au moins 24 heures après le décès</span>`:n<=14?`<span class="chk ok">${ICON.check}Dans le délai légal (${n} jour${n>1?'s':''} après le décès)</span>`:`<span class="chk bad">${ICON.alert}Au-delà de 14 jours : dérogation du préfet nécessaire</span>`;
  let t='';if(x.ch){const c=crewAt(cd,x.ch);
    if(!c.need)t=`<span class="chk bad">${ICON.users}Équipe incomplète : il faut un maître de cérémonie et deux porteurs</span>`;
    else if(c.ok)t=`<span class="chk ok">${ICON.users}Équipe disponible : ${c.crew.map(first).join(', ')}</span>`;
    else{const fs=freeSlot(cd);t=`<span class="chk bad">${ICON.users}Déjà pris à cette heure : ${c.busy.map(first).join(', ')}</span>${fs?`<button type="button" class="btn" data-fc="ch|${fs}">${ICON.sparkle} Prendre ${fs.replace(':',' h ')}, l'équipe est libre</button>`:'<span class="chk bad">Aucun créneau libre ce jour-là : essaie une autre date</span>'}`}}
  return `<div class="acts">${a}${t}${wxOf(cd)?`<span class="chk ok">${ICON[wxOf(cd)[1]]}${wxOf(cd)[0]} prévu ce jour-là</span>`:''}</div>`};
const r1Body=()=>{const x=R1.x,st=R1.step,cre=x.ty==='Crémation';
  const G=(t,li)=>`<div class="guide"><b>${ICON.sparkle}${t}</b><ul>${li.map(l=>`<li>${l}</li>`).join('')}</ul></div>`;
  const err=R1.err?`<p class="lerr" role="alert">${esc(R1.err)}</p>`:'';
  if(st===0)return `${G('À dire à la famille',['Présenter ses condoléances et expliquer le déroulé du rendez-vous, environ une heure.',"Rassurer : l'agence s'occupe des démarches (mairie, autorisations, transport).",'Demander si le défunt avait laissé des volontés écrites ou un contrat obsèques.'])}
    <div class="form">${fld('def','Défunt')}${fld('dd','Date du décès','date',' half')}${sel('lieu','Lieu du décès',['Domicile','Hôpital','EHPAD','Autre'])}${fld('fam','Contact famille','text',' half')}${sel('lien','Lien avec le défunt',['Fille','Fils','Conjoint','Conjointe','Frère','Sœur','Petit-enfant','Autre'])}${fld('tel','Téléphone','tel',' half inputmode="tel"')}</div>`;
  if(st===1)return `${G('À expliquer',['Les obsèques ont lieu au plus tôt 24 heures et au plus tard 14 jours après le décès. Au-delà, il faut une dérogation du préfet.','Si le défunt a exprimé ses volontés, elles doivent être respectées.',...(cre?['Les cendres ne peuvent pas être gardées à la maison : columbarium, sépulture ou dispersion en pleine nature.']:[])])}${err}
    <div class="choice">${ch('ty','Inhumation','','Mise en terre ou en caveau')}${ch('ty','Crémation','','Au crématorium, puis choix pour les cendres')}</div>
    ${x.ty==='Inhumation'?`<p class="lab">Sépulture</p><div class="choice">${ch('conc','Caveau familial existant')}${ch('conc','Concession à acheter')}${ch('conc','La famille ne sait pas encore')}</div><div class="form">${sel('cim','Cimetière',CIM.map(c=>c.n),true)}</div>`:''}
    ${cre?`<p class="lab">Destination des cendres</p><div class="choice">${ch('cendres','Columbarium')}${ch('cendres','Dispersion en pleine nature')}${ch('cendres','Urne dans une sépulture')}${ch('cendres','À décider plus tard')}</div>`:''}`;
  if(st===2)return `${G('À proposer',['Cérémonie religieuse au lieu de culte, civile en salle ou au crématorium, ou sans cérémonie.','Confirmer la date avec le lieu, le cimetière ou le crématorium avant de valider.'])}
    <div class="choice">${ch('cer','Religieuse','','Église ou autre lieu de culte')}${ch('cer','Civile','','Salle, crématorium ou agence')}${ch('cer','Sans cérémonie','','Directement au cimetière ou au crématorium')}</div>
    <div class="form">${x.cer!=='Sans cérémonie'?sel('place','Lieu de la cérémonie',PLACES.map(p=>p.n),true):''}${fld('cdate','Date','date',' half')}${fld('ch','Heure','time',' half')}</div><div id="r1-chk">${delayChk()}</div>`;
  if(st===3)return `${G('Conseils',['Présenter deux ou trois modèles, du plus simple au plus soigné, sans pousser à la dépense.',...(cre?['Pour une crémation, seuls les modèles compatibles peuvent être choisis.']:[])])}${err}
    <div class="cofs">${COF.map(c=>`<button type="button" class="cof" data-fc="cof|${c.id}" aria-pressed="${x.cof===c.id}"${cre&&!c.cre?' disabled':''}>${coffin(c.col)}<b>${c.n}</b><small>${esc(c.m)}</small><span>${c.cre?'<span class="tag2 ok">Compatible crémation</span>':'<span class="tag2">Inhumation uniquement</span>'}</span><span class="pr">${eur(c.p)}</span></button>`).join('')}</div>
    <p class="lab">Capiton (garniture intérieure)</p><div class="choice">${ch('cap','Satin blanc')}${ch('cap','Velours ivoire')}${ch('cap','Coton écru')}</div><p class="mute small">Prix d'exemple, modifiables dans la version finale.</p>`;
  if(st===4){const tot=r1Lines(x).reduce((a,l)=>a+l.p,0);return `${G('Conseils',['Chaque option est facultative : la proposer simplement, sans insister.','Les soins de conservation sont utiles si la famille souhaite voir le défunt plusieurs jours.'])}
    <div>${OPTS.map(([k,t,sub,p])=>`<label class="opt"><input type="checkbox" data-opt="${k}"${x.opts[k]?' checked':''}><span>${t}${sub?`<small>${sub}</small>`:''}</span><span class="pr">${eur(p)}</span></label>`).join('')}</div>
    <p class="ttl"><span>Total provisoire</span><span id="r1-tot">${eur(tot)}</span></p>`}
  const L=r1Lines(x),tot=L.reduce((a,l)=>a+l.p,0);
  return `${G('Pour finir',['Relire le devis avec la famille, ligne par ligne.','Faire signer, puis remettre une copie du devis.'])}${err}
    <div class="r1done"><b>${esc(x.def)}</b><small>${esc(r1sum(x))}</small></div>
    <div>${L.map(l=>`<div class="li"><span>${esc(l.t)}${l.g==='opt'?' <span class="tag2">option</span>':''}</span><span class="pr">${eur(l.p)}</span></div>`).join('')}</div>
    <p class="ttl"><span>Total TTC</span><span>${eur(tot)}</span></p>
    <div class="acts"><button type="button" class="btn" data-doc="devis:r1">${ICON.doc} Voir le devis</button></div>
    <div class="sigw"><p class="lab">Signature de la famille</p><canvas class="sig" id="sig" aria-label="Zone de signature : signe avec le doigt ou la souris"></canvas><div class="acts"><button type="button" class="btn" id="sig-clr">Effacer la signature</button></div></div>
    <button type="button" class="tgl" role="switch" aria-checked="${!!x.recu}" data-fc="recu|${!x.recu}"><span>La famille a reçu une copie du devis</span><span class="sw2" aria-hidden="true"></span></button>`};
const r1View=()=>{const st=R1.step;
  $('#r1-s').innerHTML=R1S.map((t,i)=>`<button type="button" data-r1go="${i}"${i===st?' aria-current="step"':''}${i<st?' class="ok"':''}>${i+1}. ${t}</button>`).join('');
  $('#r1-b').innerHTML=r1Body();$('#r1-b').scrollTop=0;
  $('#r1-n').innerHTML=`<button type="button" class="btn" id="r1-prev"${st?'':' disabled'}>Retour</button><span class="mute small">Étape ${st+1} sur ${R1S.length}</span>${st<R1S.length-1?'<button type="button" class="btn main" id="r1-next">Suivant</button>':'<button type="button" class="btn main" id="r1-ok">Valider le R1</button>'}`;
  if(st===R1S.length-1)sigPad();
  const cur=$('#r1-s [aria-current]');cur&&cur.scrollIntoView&&cur.scrollIntoView({block:'nearest',inline:'center'})};
const r1Need=to=>{const x=R1.x;if(to>=2&&!x.ty)return[1,'Choisis inhumation ou crémation avant de continuer.'];if(to>=4&&!x.cof)return[3,'Choisis un cercueil avant de continuer.'];if(to>=4&&x.ty==='Crémation'&&!(COF.find(c=>c.id===x.cof)||{}).cre)return[3,"Ce cercueil n'est pas compatible avec une crémation : choisis-en un autre."];return null};
const r1Go=to=>{to=Math.max(0,Math.min(R1S.length-1,to));if(to>R1.step){const n=r1Need(to);if(n){R1.step=n[0];R1.err=n[1];r1View();return}}R1.err='';R1.step=to;r1View()};
const sigPad=()=>{const c=$('#sig');if(!c)return;const r=c.getBoundingClientRect(),dpr=window.devicePixelRatio||1;c.width=Math.max(1,r.width*dpr);c.height=Math.max(1,r.height*dpr);
  const g=c.getContext&&c.getContext('2d');if(!g)return;g.scale(dpr,dpr);g.lineWidth=2.4;g.lineCap='round';g.lineJoin='round';g.strokeStyle=getComputedStyle(document.body).color;
  if(R1.x.sig){const im=new Image();im.onload=()=>g.drawImage(im,0,0,r.width,r.height);im.src=R1.x.sig}
  let on=false;const pt=e=>{const b=c.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  c.onpointerdown=e=>{on=true;c.setPointerCapture&&c.setPointerCapture(e.pointerId);const [x,y]=pt(e);g.beginPath();g.moveTo(x,y)};
  c.onpointermove=e=>{if(!on)return;const [x,y]=pt(e);g.lineTo(x,y);g.stroke()};
  c.onpointerup=c.onpointercancel=()=>{if(!on)return;on=false;R1.x.sig=c.toDataURL('image/png')}};
const finishR1=()=>{const n=r1Need(9);if(n){R1.step=n[0];R1.err=n[1];r1View();return}
  const x=R1.x,d=D.dos.find(z=>z.id===R1.id);snap();
  d.n=(x.def||'').trim()||d.n;d.ty=x.ty;d.fam={n:(x.fam||'').trim()||'Non renseigné',l:x.lien,tel:(x.tel||'').trim()||'Non renseigné'};
  const L=r1Lines(x),tot=L.reduce((a,l)=>a+l.p,0);
  d.r1=Object.assign({},x,{lines:L,total:tot,at:Date.now(),by:UI.user});delete d.r1draft;
  d.s[R1.i].done=true;const ri=R1.i;R1=null;
  const cd=dayIso(x.cdate),place=PLACES.find(p=>p.n===x.place),cerOn=x.cer!=='Sans cérémonie';void ri;
  const addS=(t,c,day,h,m,loc)=>{const st={t,c,w:[],day,h,m,done:false};if(loc)st.loc={n:loc.n,lat:loc.lat,lng:loc.lng};st.w=suggest(st);d.s.push(st)};
  if(!d.s.some(s=>/Mairie/.test(s.c)))addS('Déclaration de décès en mairie','Mairie',0,null,null);
  if(x.opts.soins)addS('Soins de conservation (thanatopracteur)','Soins',Math.max(0,cd-2),'18:00',90);
  addS('Mise en bière et fermeture du cercueil','Mise en bière',cd,shiftT(x.ch,-90),45);
  if(cerOn)addS(x.cer==='Religieuse'?'Cérémonie religieuse':'Cérémonie civile','Cérémonie',cd,x.ch,60,place);
  /* l'inhumation ou la crémation suit la cérémonie : durée + route + 10 min de marge, arrondi à 5 min */
  const after=dest=>cerOn?Math.ceil((60+trav(place||AG,dest)+10)/5)*5:0;
  const cim=CIM.find(c=>c.n===x.cim)||CIM[0];
  if(x.ty==='Inhumation')addS('Inhumation','Inhumation',cd,shiftT(x.ch,after(cim)),45,cim);
  else{addS('Crémation','Crémation',cd,shiftT(x.ch,after(PLACES[3])),60,PLACES[3]);addS("Remise de l'urne à la famille",'Remise urne',cd+1,null,null)}
  logA(`a terminé le R1 de la ${lcf(famOf(d))} : devis de ${eur(tot)}${x.sig?', signé':''}`);
  pushN('R1 terminé',`${d.n} · ${d.ty} · devis ${eur(tot)}${x.sig?' signé par la famille':''}. Les étapes sont planifiées et l'équipe proposée.`,'ok',{toast:false});
  const dl=$('#r1');dl.close?dl.close():dl.removeAttribute('open');
  if(isBoss()){UI.view='patron';UI.tab='dossiers';UI.open=d.id}
  render();toast(`R1 validé : dossier ${sur(d.n)} créé, ${eur(tot)}.`)};

/* ===================== Documents pré-remplis ===================== */
const docHTML=(kind,d,x)=>{const fam=d.fam||{n:'[Nom du contact]',l:'proche',tel:''};const today=fd(0,{day:'numeric',month:'long',year:'numeric'});
  const head=`<div class="ph"><div><b style="font:700 20px Outfit,sans-serif">Agence Démo</b><br>Pompes funèbres · Soyaux<br>Habilitation n° [À COMPLÉTER]</div><div style="text-align:right"><b>${kind==='devis'?'Devis n° D-'+new Date().getFullYear()+'-'+String(40+D.dos.indexOf(d)).padStart(4,'0'):'Pouvoir'}</b><br>Le ${today}<br>Conseiller : ${esc(who(d.con).n)}</div></div>`;
  const sig=x&&x.sig?`<p>Bon pour accord, signé par ${esc(fam.n)} le ${today}.</p><img class="sg" src="${x.sig}" alt="Signature de la famille">`:'<p>Signature de la famille, précédée de « bon pour accord » :</p><div style="height:70px;border-bottom:1px solid #999"></div>';
  if(kind==='pouvoir')return `<div class="paper">${head}<h1>Pouvoir</h1><p>Je soussigné(e) <b>${esc(fam.n)}</b>, agissant en qualité de ${esc(lcf(fam.l))} de <b>${esc(d.n)}</b>, donne pouvoir à l'Agence Démo (Soyaux) pour accomplir en mon nom les démarches administratives liées aux obsèques : déclaration de décès, demandes d'autorisation auprès de la mairie et, le cas échéant, du crématorium.</p><p>Fait à Soyaux, le ${today}.</p>${sig}<p class="demo-note">Aperçu de démonstration : modèle à faire valider avant usage réel.</p></div>`;
  const L=x&&x.ty?r1Lines(x):(d.ty==='Crémation'?[...BASE.map(([t,p])=>({t,p,g:'obl'})),{t:'Cercueil Essentiel (pin)',p:690,g:'obl'},{t:'Redevance du crématorium',p:650,g:'obl'},{t:'Urne cinéraire',p:90,g:'obl'}]:[...BASE.map(([t,p])=>({t,p,g:'obl'})),{t:'Cercueil Essentiel (pin)',p:690,g:'obl'},{t:'Ouverture et fermeture du caveau',p:450,g:'obl'}]);
  const tot=L.reduce((a,l)=>a+l.p,0),tb=g=>L.filter(l=>l.g===g).map(l=>`<tr><td>${esc(l.t)}</td><td>${eur(l.p)}</td></tr>`).join('');
  return `<div class="paper">${head}<h1>Devis obsèques</h1><p>Pour les obsèques de <b>${esc(d.n)}</b>${(x&&x.ty)||d.ty!=='À définir'?' · '+esc((x&&x.ty)||d.ty):''} · demandé par ${esc(fam.n)} (${esc(lcf(fam.l))})</p>
    <h2>Prestations obligatoires</h2><table>${tb('obl')}</table>${L.some(l=>l.g==='opt')?`<h2>Prestations optionnelles</h2><table>${tb('opt')}</table>`:''}
    <table style="margin-top:12px"><tr><td><b>Total TTC</b></td><td><b>${eur(tot)}</b></td></tr></table>${sig}
    <p class="demo-note">${x&&x.ty?'':'Devis type, à compléter pendant le R1. '}Aperçu de démonstration avec des prix d'exemple : la version finale suivra le modèle de devis obligatoire des opérateurs funéraires.</p></div>`};
const openDoc=(kind,id)=>{let d,x;if(id==='r1'){d=Object.assign({},D.dos.find(z=>z.id===R1.id),{n:R1.x.def,fam:{n:R1.x.fam||'[Nom du contact]',l:R1.x.lien,tel:R1.x.tel}});x=R1.x}else{d=D.dos.find(z=>z.id===id);x=d.r1}
  $('#doc-t').textContent=kind==='devis'?'Devis':'Pouvoir';$('#doc-b').innerHTML=docHTML(kind,d,x);const dl=$('#doc');dl.showModal?dl.showModal():dl.setAttribute('open','')};

/* ===================== Recherche éclair ===================== */
const norm=t=>String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const FIND={sel:0,list:[]};
const FIC={Actions:'sparkle',Dossiers:'doc',Interventions:'cal',Équipe:'users',Échéances:'alert'};
const findIdx=()=>{const me=who(UI.user),B=me.boss,out=[];
  const A=[...(B?[['Nouveau rendez-vous famille','Planifier un R1',()=>{UI.view='patron';UI.tab='rdv';UI.rform=true}],['Nouveau dossier','Créer un dossier',()=>{UI.view='patron';UI.tab='dossiers';UI.dform=true}],['Carte des cérémonies','Où va l\'équipe',()=>{UI.view='patron';UI.tab='carte'}],['Emploi du temps','Toute la semaine',()=>{UI.view='patron';UI.tab='planning'}],["Journal d'activité",'Qui a fait quoi, et quand',()=>{UI.view='patron';UI.tab='journal'}]]:[]),
    ['Paramètres','Thème, couleurs, notifications',()=>setTimeout(openSet,60)],['Mode sombre','Changer le thème',()=>{PREF.theme='dark';savePref();applyPref()}],['Mode clair','Changer le thème',()=>{PREF.theme='light';savePref();applyPref()}],['Notifications','Voir les rappels',()=>setTimeout(openNotif,60)]];
  A.forEach(([t,sub,go])=>out.push({g:'Actions',t,sub,hay:norm(t+' '+sub),go}));
  D.dos.forEach(d=>{if(!B&&d.con!==me.id&&!d.s.some(s=>s.w.includes(me.id)))return;out.push({g:'Dossiers',t:d.n,sub:`${d.ty} · suivi par ${first(d.con)}${d.fam?' · famille '+d.fam.n:''}`,hay:norm(`${d.n} ${d.ty} ${who(d.con).n} ${d.fam?d.fam.n:''}`),go:()=>{if(B){UI.view='patron';UI.tab='dossiers';UI.open=d.id}else{const s=d.s.find(s=>s.w.includes(me.id));UI.eday=s&&s.day!=null?s.day:0}}})});
  allSteps().forEach(s=>{if(!B&&!s.w.includes(me.id))return;out.push({g:'Interventions',t:`${lab(s)} · ${sur(s.dos.n)}`,sub:`${dayLabel(s.day)}${s.h?' à '+s.h:''} · ${whoTxt(s.w)}${s.loc?' · '+s.loc.n:''}`,day:s.day,w:s.w,hay:norm(`${s.t} ${s.c} ${s.dos.n} ${s.loc?s.loc.n:''} ${s.v||''}`),go:()=>{if(B){UI.view='patron';UI.tab='dossiers';UI.open=s.dos.id}else UI.eday=s.day??0}})});
  if(B){STAFF.forEach(p=>out.push({g:'Équipe',t:p.n,sub:p.r,pid:p.id,hay:norm(p.n+' '+p.r),go:()=>{if(p.boss){UI.view='patron';UI.tab='equipe'}else{UI.view='employe';UI.emp=p.id;UI.eday=0}}}));
    D.ech.forEach(e=>out.push({g:'Échéances',t:e.l,sub:e.done?'À jour':`${st(e).t} · ${fd(e.d)}`,hay:norm(`${e.l} ${e.c} ${e.w?who(e.w).n:''}`),go:()=>{UI.view='patron';UI.tab='echeances'}}))}
  return out};
const hl=(t,toks)=>{const n=norm(t);let marks=[];toks.forEach(k=>{const i=n.indexOf(k);if(i>=0)marks.push([i,i+k.length])});marks.sort((a,b)=>a[0]-b[0]);let o='',p=0;marks.forEach(([a,b])=>{if(a<p)return;o+=esc(t.slice(p,a))+'<mark>'+esc(t.slice(a,b))+'</mark>';p=b});return o+esc(t.slice(p))};
const findRun=()=>{const q=$('#fq').value;let toks=norm(q).split(/\s+/).filter(Boolean),day=null,pers=null;
  toks=toks.filter(t=>{if(t==='demain'){day=1;return false}if(/^aujourd/.test(t)||t==='auj'){day=0;return false}if(t==='hier'){day=-1;return false}const p=STAFF.find(x=>norm(first(x.id))===t);if(p){pers=p.id;return false}return true});
  let L=findIdx();
  if(!q.trim())L=[...L.filter(x=>x.g==='Actions').slice(0,4),...L.filter(x=>x.g==='Interventions'&&x.day===0)];
  else L=L.filter(x=>{if(day!=null&&x.day!==day)return false;if(day!=null&&x.g!=='Interventions')return false;
    if(pers){if(x.g==='Interventions'){if(!x.w.includes(pers))return false}else if(x.g==='Équipe'){if(x.pid!==pers)return false}else if(!x.hay.includes(norm(first(pers))))return false}
    return toks.every(t=>x.hay.includes(t))});
  FIND.list=L.slice(0,30);FIND.sel=0;const shown=[...toks,...(pers?[norm(first(pers))]:[])];let g='',i=0;
  $('#fr').innerHTML=FIND.list.map(x=>{const h=x.g!==g?`<h3>${x.g==='Interventions'&&!q.trim()?"Aujourd'hui":x.g}</h3>`:'';g=x.g;return `${h}<button type="button" class="res" role="option" id="res-${i}" data-res="${i}" aria-selected="${i++===0}"><span class="k">${ICON[FIC[x.g]]}</span><span><b>${hl(x.t,shown)}</b><small>${hl(x.sub,shown)}</small></span></button>`}).join('')||`<p class="empty" style="padding:16px">Aucun résultat pour « ${esc(q)} ».</p>`;
  $('#fq').setAttribute('aria-activedescendant',FIND.list.length?'res-0':'')};
const findSel=n=>{if(!FIND.list.length)return;FIND.sel=(n+FIND.list.length)%FIND.list.length;document.querySelectorAll('.res').forEach((b,i)=>b.setAttribute('aria-selected',i===FIND.sel));const el=$('#res-'+FIND.sel);el&&el.scrollIntoView&&el.scrollIntoView({block:'nearest'});$('#fq').setAttribute('aria-activedescendant','res-'+FIND.sel)};
const findGo=i=>{const x=FIND.list[i];if(!x)return;const dl=$('#find');dl.close?dl.close():dl.removeAttribute('open');x.go();render();window.scrollTo(0,0)};
const openFind=()=>{if(document.body.dataset.stage!=='app')return;closeAll();const dl=$('#find');$('#fq').value='';findRun();dl.showModal?dl.showModal():dl.setAttribute('open','');$('#fq').focus()};
const openNotif=()=>{closeAll();notifView();const dl=$('#notif');dl.showModal?dl.showModal():dl.setAttribute('open','')};
const closeAll=()=>['#set','#find','#notif','#doc'].forEach(q=>{const d=$(q);if(d&&d.open){d.close?d.close():d.removeAttribute('open')}});

/* ===================== Glisser pour cocher (téléphone) ===================== */
let SW=null,SWJUST=0;
const toggleStep=async k=>{const [id,i]=k.split(':'),d=D.dos.find(x=>x.id===id);if(!d)return;const s=d.s[+i];
  try{await db.cocher(s.id,!s.done);await recharger();render();toast((!s.done?'Fait : ':'Remis à faire : ')+s.t,false)}catch(e){erreur(e)}};
document.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;const row=e.target.closest('.slot,.step,.ev[data-step],.ad[data-step]');if(!row)return;const t=row.dataset.step?row:row.querySelector('[data-step]');if(!t)return;SW={row,k:t.dataset.step,x:e.clientX,y:e.clientY,dx:0,on:false}});
document.addEventListener('pointermove',e=>{if(!SW)return;const dx=e.clientX-SW.x,dy=e.clientY-SW.y;if(!SW.on){if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){SW=null;return}if(dx>12){SW.on=true;SW.row.classList.add('drag')}else return}
  SW.dx=Math.max(0,dx);SW.row.style.transform=`translateX(${Math.min(SW.dx,130)}px)`;SW.row.classList.toggle('swok',SW.dx>90)});
const swEnd=()=>{if(!SW)return;const s=SW;SW=null;s.row.classList.remove('drag','swok');s.row.style.transform='';if(s.on&&s.dx>90){SWJUST=Date.now();try{navigator.vibrate&&navigator.vibrate(18)}catch(e){}toggleStep(s.k)}};
document.addEventListener('pointerup',swEnd);document.addEventListener('pointercancel',swEnd);

/* ===================== Chiffres animés ===================== */
const countUp=()=>{return;app.querySelectorAll('[data-count]').forEach(el=>{const to=+el.dataset.count,suf=el.dataset.suf||'',t0=performance.now();if(!to)return;el.textContent='0'+suf;
  const f=t=>{const p=Math.min(1,(t-t0)/900),e=1-Math.pow(1-p,3);el.textContent=Math.round(to*e)+suf;if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)})};
let LASTAK='';

const VIEWS={accueil,echeances,equipe,dossiers,planning:semaine,carte,rdv,journal};
const TABS=[['accueil','Accueil'],['rdv','Rendez-vous'],['echeances','Échéances'],['equipe','Équipe'],['dossiers','Dossiers'],['planning','Emploi du temps'],['carte','Carte'],['journal','Journal']];

const render=()=>{
  if(!UI.user)return;
  if(!isBoss())UI.view='employe';
  const pc=PC();LASTDEV=document.body.dataset.dev=pc?'pc':'tel';const SEG=isBoss()?`<div class="seg" role="group" aria-label="Choisir la vue"><button type="button" data-view="patron" aria-pressed="${UI.view==='patron'}">Patron</button><button type="button" data-view="employe" aria-pressed="${UI.view==='employe'}">Employé</button></div>`:'';
  const n0=D.ech.filter(e=>!e.done&&e.d<=30).length,nr0=rdvList().filter(s=>!s.done&&s.day!=null&&s.day>=0).length;
  if(pc){const TI={accueil:'home',rdv:'users',echeances:'shield',equipe:'users',dossiers:'folder',planning:'cal',carte:'pin',journal:'list'};TI.rdv='clock';
    $('#snav').innerHTML=isBoss()?TABS.map(([k,t])=>`<button type="button" data-go="${k}"${UI.view==='patron'&&UI.tab===k?' aria-current="page"':''}>${ICON[TI[k]]}<span>${t}</span>${k==='echeances'&&n0?`<span class="badge">${n0}</span>`:''}${k==='rdv'&&nr0?`<span class="badge">${nr0}</span>`:''}</button>`).join(''):`<button type="button" aria-current="page">${ICON.cal}<span>Ma journée</span></button>`;
    $('#sfoot').innerHTML=`${SEG?`<small>Vue affichée</small>${SEG}`:''}`;
    $('#hdr-r').innerHTML=`<button type="button" class="sbar" id="srch" aria-label="Rechercher (${/Mac/.test(navigator.platform)?'Cmd':'Ctrl'}+K)" aria-haspopup="dialog">${ICON.search}<span>Rechercher un dossier, une personne, une échéance…</span><kbd>${/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd></button>${FSOK()?`<button type="button" class="ib" id="fs" aria-label="${isFS()?'Quitter le plein écran':'Plein écran'}">${isFS()?ICON.shrink:ICON.expand}</button>`:''}<button type="button" class="ib" id="bell" aria-label="Notifications" aria-haspopup="dialog">${ICON.bell}<span class="bdg" id="nbdg"></span></button><button type="button" class="gear" id="gear" aria-label="Paramètres" aria-haspopup="dialog" aria-expanded="false">${GEAR}</button><span class="me"><span class="av">${ini(UI.user)}</span><span class="nm">${esc(who(UI.user).n)}<small style="display:block;font-weight:400;color:var(--mute);font-size:13px">${esc(who(UI.user).r)}</small></span></span>`}
  else $('#hdr-r').innerHTML=`${SEG}<span class="me"><span class="av">${ini(UI.user)}</span><span class="nm">${esc(first(UI.user))}</span></span><button type="button" class="ib" id="srch" aria-label="Rechercher (Ctrl+K)" aria-haspopup="dialog">${ICON.search}</button><button type="button" class="ib" id="bell" aria-label="Notifications" aria-haspopup="dialog">${ICON.bell}<span class="bdg" id="nbdg"></span></button><button type="button" class="gear" id="gear" aria-label="Paramètres" aria-haspopup="dialog" aria-expanded="false">${GEAR}</button>`;
  const n=D.ech.filter(e=>!e.done&&e.d<=30).length;
  const nr=rdvList().filter(s=>!s.done&&s.day!=null&&s.day>=0).length;
  if(!VIEWS[UI.tab])UI.tab='accueil';
  app.innerHTML=UI.view==='employe'?employe():pc?VIEWS[UI.tab]():`<nav class="tabs" aria-label="Sections">${TABS.map(([k,t])=>`<button type="button" data-go="${k}"${UI.tab===k?' aria-current="page"':''}>${t}${k==='echeances'&&n?`<span class="badge">${n}</span>`:''}${k==='rdv'&&nr?`<span class="badge" style="background:var(--brand);color:var(--on)">${nr}</span>`:''}</button>`).join('')}</nav>${VIEWS[UI.tab]()}`;
  placer3d();
  const ak=UI.view+UI.tab+UI.emp;if(ak!==LASTAK){LASTAK=ak;app.classList.add('anim');countUp()}else app.classList.remove('anim');
  nBadge();offUI();footUI();saveD();
  if(RO){RO.disconnect();RO=null}
  const mb=$('#map');if(mb){RO=new ResizeObserver(drawMap);RO.observe(mb)}
};

const tEl=$('#toast'),tMsg=$('#tmsg');let tT;
const hideToast=()=>tEl.classList.remove('on');
const toast=(m,u=false)=>{tMsg.textContent=m;$('#undo').hidden=!u;tEl.classList.add('on');clearTimeout(tT);tT=setTimeout(hideToast,5000)};
const snap=()=>{last=JSON.stringify(D)};

document.addEventListener('click',ev=>{
  if(Date.now()-SWJUST<450){ev.preventDefault();return}
  const pt=ev.target.closest('[data-pt]');
  if(pt){UI.sel=UI.sel===pt.dataset.pt?null:pt.dataset.pt;render();return}
  const ms=ev.target.closest('#map svg');
  if(ms){const inp=$('#p-g');if(inp&&PJ){const r=ms.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;
    inp.value=`${(-(y-PJ.oy)/PJ.k).toFixed(5)}, ${((x-PJ.ox)/(PJ.c0*PJ.k)).toFixed(5)}`;toast('Coordonnées prises sur la carte. Donne un nom au lieu puis valide.')}return}
  const b=ev.target.closest('button');if(!b)return;
  const ds=b.dataset;
  if(b.id==='start'){bootGo();return}
  if(b.id==='srch'){openFind();return}
  if(b.id==='bell'){openNotif();setTimeout(()=>{NOTE.forEach(n=>n.read=true);nBadge()},1500);return}
  if(b.id==='find-x'){$('#find').close();return}
  if(b.id==='notif-x'){$('#notif').close();return}
  if(b.id==='doc-x'){$('#doc').close();return}
  if(b.id==='doc-p'){window.print();return}
  if(b.id==='n-test'){pushN('Départ dans 15 min',"Exemple : cérémonie Delmas, église de Ruelle-sur-Touvre à 10:30. 8 min de route depuis l'agence.",'dep',{loud:true});return}
  if(b.id==='n-read'){NOTE.forEach(n=>n.read=true);nBadge();notifView();return}
  if('res' in ds){findGo(+ds.res);return}
  if(ds.r1){toast('Le rendez-vous R1 guidé arrive à la prochaine étape.',false);return}
  if(b.id==='r1-x'){$('#r1').close();return}
  if('r1go' in ds){r1Go(+ds.r1go);return}
  if(b.id==='r1-prev'){r1Go(R1.step-1);return}
  if(b.id==='r1-next'){r1Go(R1.step+1);return}
  if(b.id==='r1-ok'){finishR1();return}
  if(ds.fc&&R1){const [f,v]=ds.fc.split('|');R1.x[f]=v==='true'?true:v==='false'?false:v;
    if(f==='ty'&&v==='Crémation'&&R1.x.cof&&!(COF.find(c=>c.id===R1.x.cof)||{}).cre)R1.x.cof='';
    R1.err='';r1View();const nb=$('#r1-b').querySelector(`[data-fc^="${f}|"][aria-pressed="true"]`)||$('#r1-b').querySelector(`[data-fc^="${f}|"]`);nb&&nb.focus();return}
  if(b.id==='sig-clr'){if(R1){R1.x.sig=null;r1View()}return}
  if(ds.doc){const [k,id]=ds.doc.split(':');openDoc(k,id);return}
  if(ds.sugg){const d=D.dos.find(x=>x.id===ds.sugg);const L=d.s.filter(st=>!st.w.length).map(st=>({st,w:suggest(st)})).filter(x=>x.w.length);
    if(!L.length){toast("Personne avec le bon rôle de libre pour ces étapes.",false);return}
    Promise.all(L.map(x=>db.etape(x.st.id,{equipe:x.w}))).then(recharger).then(()=>{render();toast(`Équipe proposée pour ${L.length} étape${L.length>1?'s':''}, selon les disponibilités. Vérifie et ajuste si besoin.`,false)}).catch(erreur);return}
  if(ds.empv){UI.view='employe';UI.emp=ds.empv;UI.eday=0;render();window.scrollTo(0,0);return}
  if('editd' in ds){UI.editd=ds.editd||null;render();return}
  if(ds.mic){micToggle(ds.mic,b);return}
  if(ds.note){const ta=$('#nt-'+ds.note),t=ta.value.trim();if(!t){ta.focus();return}b.disabled=true;
    db.note(ds.note,t).then(recharger).then(()=>{render();toast('Note ajoutée.',false)}).catch(e=>{b.disabled=false;erreur(e)});return}
  if(ds.pref==='sound'){PREF.sound=PREF.sound===false;savePref();settings();$('[data-pref="sound"]').focus();return}
  if(ds.pref==='sys'){if(PREF.sys){PREF.sys=false;savePref();settings();$('[data-pref="sys"]').focus();return}
    if(!('Notification' in window)){toast('Ce navigateur ne gère pas les notifications.',false);return}
    Promise.resolve(Notification.requestPermission()).then(p=>{PREF.sys=p==='granted';savePref();settings();toast(p==='granted'?'Notifications activées sur cet appareil.':'Le navigateur a refusé les notifications. Tu peux les autoriser dans ses réglages.',false)}).catch(()=>toast("Impossible d'activer les notifications ici.",false));return}
  if(b.id==='netsim'){NET.sim=!NET.sim;setNet(NET.sim||navigator.onLine===false);settings();$('#netsim').focus();return}
  if(b.id==='gear'){openSet();return}
  if(b.id==='fs'||b.id==='fs2'){isFS()?exitFS():goFS();return}
  if(ds.dev){PREF.dev=ds.dev;savePref();devUI();if(UI.user)render();settings();$(`#set [data-dev="${ds.dev}"]`)?.focus();return}
  if(ds.pref==='fs'){PREF.fs=PREF.fs===false;savePref();settings();$('[data-pref="fs"]').focus();return}
  if(b.id==='set-x'){closeSet();$('#gear')?.focus();return}
  if(b.id==='logout'){closeSet();logOut();return}
  if(ds.thm){PREF.theme=ds.thm;savePref();applyPref();settings();$(`[data-thm="${ds.thm}"]`).focus();return}
  if(ds.acc){PREF.accent=ds.acc;savePref();applyPref();settings();$(`[data-acc="${ds.acc}"]`).focus();return}
  if(ds.demo){$('#l-e').value=ds.demo+'@demo.manea.test';$('#l-err').textContent='';$('#l-p').focus({preventScroll:true});return}
  if(b.id==='l-eye'){const p=$('#l-p'),sh=p.type==='password';p.type=sh?'text':'password';b.textContent=sh?'Masquer':'Afficher';b.setAttribute('aria-pressed',sh);return}
  if(b.id==='l-forgot'){const e=$('#l-e').value.trim();if(!e){$('#l-err').textContent="Écris d'abord ton e-mail, puis touche à nouveau « Mot de passe oublié ? ».";$('#l-e').focus();return}
    supabase.auth.resetPasswordForEmail(e,{redirectTo:`${location.origin}/#nouveau-mot-de-passe`}).then(({error})=>{if(error)$('#l-err').textContent=traduire(error);else toast("Si un compte existe, un e-mail vient de partir pour choisir un nouveau mot de passe.",false)});return}
  if(b.id==='undo'){hideToast();return}

  if(ds.begin){const k=ds.begin;UI.view='patron';UI.tab=k;if(k==='equipe')UI.tform=true;if(k==='planning')UI.sform=true;if(k==='rdv')UI.rform=true;if(k==='dossiers')UI.dform=true;if(k==='echeances')UI.form=true;render();
    const f=app.querySelector('form input,form select');f&&f.focus();f&&f.scrollIntoView&&f.scrollIntoView({block:'center'});return}
  if('edit' in ds){UI.edit=ds.edit||null;render();if(UI.edit){const f=$('#editS');if(f){f.scrollIntoView&&f.scrollIntoView({block:'nearest'});$('#e-t').focus({preventScroll:true})}}return}
  if(b.id==='e-sug'){const f=$('#editS'),[id,i]=f.dataset.k.split(':'),dv=$('#e-d').value,st={c:$('#e-c').value,day:dv?dayIso(dv):null,h:$('#e-h').value||null,m:+$('#e-m').value,w:[]};
    const g=suggest(st,i==='new'?null:id+':'+i);if(!g.length){toast("Personne avec le bon rôle dans l'équipe. Ajoute des personnes dans l'onglet Équipe.",false);return}
    document.querySelectorAll('[name="e-w"]').forEach(c=>c.checked=g.includes(c.value));toast(`Proposé : ${g.map(first).join(', ')}${st.h?', libres à cette heure':''}.`,false);return}
  if(ds.dels){const [id,i]=ds.dels.split(':'),d=D.dos.find(x=>x.id===id),st=d.s[+i];if(!confirm(`Supprimer l'étape « ${st.t} » ?`))return;
    db.supprEtape(st.id).then(recharger).then(()=>{UI.edit=null;render();toast(`Étape supprimée : ${st.t}.`,false)}).catch(erreur);return}
  if(ds.deld){const d=D.dos.find(x=>x.id===ds.deld);if(!confirm(`Supprimer définitivement le dossier ${d.n}, avec ses étapes et ses notes ?`))return;
    db.supprDossier(d.id).then(recharger).then(()=>{UI.open=null;UI.edit=null;render();toast(`Dossier supprimé : ${d.n}.`,false)}).catch(erreur);return}
  if(ds.dele){const e=D.ech.find(x=>x.id==ds.dele);snap();D.ech=D.ech.filter(x=>x!==e);logA(`a supprimé l'échéance « ${e.l} »`);render();toast(`Échéance supprimée : ${e.l}.`);return}
  if(ds.delp){const id=ds.delp,n=who(id).n;snap();D.team=D.team.filter(x=>x.id!==id);D.dos.forEach(d=>d.s.forEach(st=>st.w=st.w.filter(x=>x!==id)));
    D.shifts=(D.shifts||[]).map(x=>Object.assign({},x,{w:x.w.filter(y=>y!==id)})).filter(x=>x.w.length);D.ech=D.ech.filter(e=>e.w!==id);if(UI.emp===id)UI.emp=null;
    applyTeam();logA(`a retiré ${n} de l'équipe`);render();toast(`${n} ne fait plus partie de l'équipe.`);return}
  if(ds.delsh){snap();const x=D.shifts.splice(+ds.delsh,1)[0];logA(`a retiré le créneau « ${x.t} » du ${DAYS[x.wd].toLowerCase()}`);render();toast(`Créneau retiré : ${x.t}, ${DAYS[x.wd].toLowerCase()}.`);return}
  if(ds.view){UI.view=ds.view;render();window.scrollTo(0,0);return}
  if(ds.go){UI.tab=ds.go;if(isBoss())UI.view='patron';render();window.scrollTo(0,0);return}
  if(ds.open){UI.open=(UI.tab==='dossiers'&&UI.open===ds.open)?null:ds.open;UI.tab='dossiers';render();return}
  if(ds.step){toggleStep(ds.step);return}
  if(ds.renew){const e=D.ech.find(x=>x.id==ds.renew);snap();const d=new Date(T0);d.setMonth(d.getMonth()+e.p);e.d=Math.round((d-T0)/864e5);logA(`a renouvelé « ${e.l} »`);render();toast(`Renouvelé. Prochaine échéance le ${fd(e.d,{day:'numeric',month:'long',year:'numeric'})}.`);return}
  if(ds.done){const e=D.ech.find(x=>x.id==ds.done);snap();e.done=true;logA(`a validé « ${e.l} »`);render();toast(`${e.l} : obtenu.`);return}
  if(ds.wk){UI.wk=ds.wk==='now'?0:UI.wk+(ds.wk==='next'?1:-1);render();return}
  if('eday' in ds){const v=+ds.eday;UI.eday=v===0?0:UI.eday+v;render();return}
  if(ds.mp){UI.mp=ds.mp;UI.sel=null;render();return}
  if(ds.mt){UI.mt[ds.mt]=UI.mt[ds.mt]===false;render();return}
  if(ds.filt){UI.filt=ds.filt;render();return}
  if(ds.toggle){UI[ds.toggle]=!UI[ds.toggle];render();return}
});
document.addEventListener('submit',ev=>{
  ev.preventDefault();const f=ev.target;
  if(f.id==='loginF'){
    const e=$('#l-e').value.trim().toLowerCase(),p=$('#l-p').value,err=$('#l-err'),go=$('#l-go');
    if(!e||!p){err.textContent='Entre ton adresse e-mail et ton mot de passe.';return}
    err.textContent='';go.setAttribute('aria-busy','true');go.textContent='Connexion…';
    supabase.auth.signInWithPassword({email:e,password:p}).then(async({data,error})=>{
      if(error){go.removeAttribute('aria-busy');go.textContent='Se connecter';err.textContent=traduire(error);return}
      const {data:adm}=await supabase.rpc('suis_je_admin');if(adm===true){go.removeAttribute('aria-busy');go.textContent='Se connecter';window.dispatchEvent(new Event('manea-admin'));return}
      playOk();const ok=await entrer(data.session);go.removeAttribute('aria-busy');go.textContent='Se connecter';if(!ok)err.textContent=MSG_COMPTE;
    });
    return;
  }
  if(f.id==='addE'){
    const v=$('#f-d').value,l=$('#f-l').value.trim();if(!v||!l)return;
    const [y,m,d]=v.split('-').map(Number),w=$('#f-w').value,p=$('#f-p').value;
    snap();D.ech.push({id:D.nid++,l,c:w?'Équipe':$('#f-c').value,w:w||undefined,d:Math.round((new Date(y,m-1,d)-T0)/864e5),p:p?+p:null});
    UI.form=false;logA(`a ajouté l'échéance « ${l} »`);render();toast('Échéance ajoutée.');
  }
  if(f.id==='addR'){const def=$('#r-d').value.trim(),fam=$('#r-f').value.trim(),dv=$('#r-day').value,h=$('#r-h').value;
    if(!def||!fam||!dv||!h){toast("Remplis le défunt, le contact, la date et l'heure.",false);return}
    const day=dayIso(dv),c=$('#r-c').value,id='d'+D.nid++;snap();
    D.dos.unshift({id,n:def,ty:'À définir',con:c,fam:{n:fam,l:$('#r-l').value,tel:$('#r-t').value.trim()||'Non renseigné'},s:[{t:'Premier rendez-vous en agence (R1)',c:'R1 agence',w:[c],day,h,m:60,done:false}]});
    logA(`a planifié le R1 de la famille ${sur(fam)} (${lcf(dayLabel(day))} à ${h})`);UI.rform=false;render();toast(`Rendez-vous planifié avec ${first(c)}, ${lcf(dayLabel(day))} à ${h}.`);return}
  if(f.id==='addP'){
    const m=$('#p-g').value.match(/(-?\d+\.\d+)[\s,;]+(-?\d+\.\d+)/),n=$('#p-n').value.trim();
    if(!m||!n){toast('Coordonnées non reconnues. Exemple : 45.6170, 0.1800');return}
    const lat=+m[1],lng=+m[2];
    if(lat<41||lat>52||lng<-6||lng>10){toast('Ces coordonnées sont en dehors de la France.');return}
    const [id,i]=$('#p-s').value.split(':'),dd=D.dos.find(d=>d.id===id),s=dd.s[+i];
    snap();s.loc={n,lat,lng};logA(`a placé « ${lab(s)} ${sur(dd.n)} » sur la carte (${n})`);UI.sel=id+':'+i;UI.mt[dd.ty]=true;if(!inP(s.day))UI.mp='tout';
    render();toast(`${lab(s)} ${sur(dd.n)} placé sur la carte.`);
  }
  if(f.id==='editS'){const [id,i]=f.dataset.k.split(':'),d=D.dos.find(x=>x.id===id),t=$('#e-t').value.trim();if(!d)return;
    if(!t){toast("Donne un intitulé à l'étape.",false);$('#e-t').focus();return}
    const dv=$('#e-d').value,v={intitule:t,categorie:$('#e-c').value,jour:dv||null,heure:$('#e-h').value||null,duree_min:+$('#e-m').value,lieu:$('#e-l').value.trim()||null,equipe:[...document.querySelectorAll('[name="e-w"]:checked')].map(c=>c.value)};
    if(i==='new')v.dossier_id=d.id;
    const btn=f.querySelector('[type=submit]');btn.disabled=true;
    db.etape(i==='new'?null:d.s[+i].id,v).then(recharger).then(()=>{UI.edit=null;render();
      const k=i==='new'?null:d.id+':'+i,cf=k?conflicts().filter(c=>c.keys.includes(k)):[];
      toast(cf.length?`Enregistré, mais attention : ${lcf(CTI[cf[0].k])}. Regarde les points de vigilance.`:i==='new'?'Étape ajoutée.':'Étape enregistrée.',false)}).catch(e=>{btn.disabled=false;erreur(e)});return}
  if(f.id==='editD'){const id=f.dataset.id,n=$('#i-n').value.trim();if(!n){$('#i-n').focus();return}
    const v={defunt:n,type_obseques:$('#i-t').value,date_deces:$('#i-dd').value||null,suivi_par:$('#i-c').value||null,famille_nom:$('#i-f').value.trim()||null,famille_lien:$('#i-l').value||null,famille_tel:$('#i-tel').value.trim()||null};
    db.dossier(id,v).then(recharger).then(()=>{UI.editd=null;render();toast('Enregistré.',false)}).catch(erreur);return}
  if(f.id==='addT'){const n=$('#t-n').value.trim().replace(/\s+/g,' ');if(!n){$('#t-n').focus();return}
    const id=slug(n),r=$('#t-r').value;snap();(D.team=D.team||[]).push({id,n,r});applyTeam();UI.tform=false;logA(`a ajouté ${n} à l'équipe (${lcf(r)})`);render();
    toast(`${n} fait partie de l'équipe. Son compte : ${mailOf(id)}, mot de passe demo.`);return}
  if(f.id==='addS'){const t=$('#s-t').value.trim(),w=[...document.querySelectorAll('[name="s-w"]:checked')].map(c=>c.value),wv=$('#s-wd').value,h=$('#s-h').value||null,m=+$('#s-m').value;
    if(!t){$('#s-t').focus();return}if(!w.length){toast('Choisis au moins une personne pour ce créneau.',false);return}
    snap();D.shifts=D.shifts||[];(wv==='all'?[0,1,2,3,4]:[+wv]).forEach(wd=>D.shifts.push(h?{w,wd,h,m,t}:{w,wd,h:null,t}));
    UI.sform=false;logA(`a ajouté le créneau « ${t} » (${wv==='all'?'du lundi au vendredi':DAYS[+wv].toLowerCase()})`);render();toast('Créneau ajouté à l\'emploi du temps.');return}
  if(f.id==='addD'){
    const name=$('#d-n').value.trim();if(!name)return;
    const t=$('#d-t').value,c=$('#d-c').value||null,tplOn=$('#d-tpl').checked;
    const v={defunt:name,type_obseques:t,date_deces:$('#d-dd').value||null,suivi_par:c,famille_nom:$('#d-f').value.trim()||null,famille_lien:$('#d-l').value||null,famille_tel:$('#d-tel').value.trim()||null};
    const btn=f.querySelector('[type=submit]');btn.disabled=true;
    db.nouveauDossier(v).then(async d=>{
      if(tplOn){const tpl=[['Transfert vers la chambre funéraire','Transfert',[]],['Rendez-vous avec la famille','RDV famille',c?[c]:[]],['Déclaration de décès en mairie','Mairie',c?[c]:[]],['Mise en bière','Mise en bière',[]],['Cérémonie','Cérémonie',[]],...(t==='À définir'?[]:[[t,t,[]]])];
        for(const [tt,cc,w] of tpl)await db.etape(null,{dossier_id:d.id,intitule:tt,categorie:cc,equipe:w})}
      await recharger();UI.dform=false;UI.open=d.id;render();toast(tplOn?"Dossier créé. Touche « Suggérer l'équipe » pour attribuer les étapes.":'Dossier créé.',false);
    }).catch(e=>{btn.disabled=false;erreur(e)});
  }

});
document.addEventListener('change',ev=>{const t=ev.target;
  if(t.id==='emp'){UI.emp=t.value;render();return}
  if(t.id==='e-l'){const o=$('#e-o');if(o){o.hidden=t.value!=='autre';if(!o.hidden)$('#e-ln').focus()}return}
  if(t.dataset.opt&&R1){R1.x.opts[t.dataset.opt]=t.checked;const tt=$('#r1-tot');if(tt)tt.textContent=eur(r1Lines(R1.x).reduce((a,l)=>a+l.p,0));return}
  if(t.dataset.f&&R1){R1.x[t.dataset.f]=t.value;const c=$('#r1-chk');if(c)c.innerHTML=delayChk();return}
  if(t.dataset.scan){scanDoc(t.dataset.scan,t.files&&t.files[0]);return}
  if((t.id==='r-day'||t.id==='r-h')&&$('#r-day').value&&$('#r-h').value){$('#r-c').innerHTML=consOpts(dayIso($('#r-day').value),$('#r-h').value)}});
document.addEventListener('input',ev=>{const t=ev.target;if(t.id==='fq'){findRun();return}
  if(t.dataset&&t.dataset.f&&R1&&t.tagName==='INPUT'){R1.x[t.dataset.f]=t.value;if(['cdate','ch','dd'].includes(t.dataset.f)){const c=$('#r1-chk');if(c)c.innerHTML=delayChk()}}});
document.addEventListener('keydown',e=>{
  if((e.key==='k'||e.key==='K')&&(e.ctrlKey||e.metaKey)){e.preventDefault();openFind();return}
  const a=document.activeElement;
  if(e.key==='/'&&!(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))&&document.body.dataset.stage==='app'&&!document.querySelector('dialog[open]')){e.preventDefault();openFind();return}
  if(e.target.id==='fq'){if(e.key==='Escape'){e.preventDefault();$('#find').close();return}if(e.key==='ArrowDown'){e.preventDefault();findSel(FIND.sel+1)}else if(e.key==='ArrowUp'){e.preventDefault();findSel(FIND.sel-1)}else if(e.key==='Enter'){e.preventDefault();findGo(FIND.sel)}}});
$('#r1').addEventListener('close',()=>{if(R1){const d=D.dos.find(z=>z.id===R1.id);if(d){d.r1draft=JSON.parse(JSON.stringify(R1.x));toast('Brouillon du R1 enregistré : tu pourras le reprendre.',false)}R1=null;render()}});
['#find','#notif','#doc','#r1'].forEach(q=>$(q).addEventListener('click',e=>{if(e.target===e.currentTarget&&q!=='#r1')e.currentTarget.close()}));
setInterval(()=>{document.querySelectorAll('[data-cd]').forEach(el=>{const ms=+el.dataset.cd-Date.now();el.textContent=left(ms);if(el.classList.contains('cd'))el.classList.toggle('now',ms<=0)})},1000);
setInterval(checkDeps,15000);
setInterval(()=>{if(PREF.theme==='hour')applyPref()},60000);
const SD=$('#set');SD.addEventListener('click',e=>{if(e.target===SD)closeSet()});SD.addEventListener('close',()=>{const g=$('#gear');g&&g.setAttribute('aria-expanded','false')});

/* ===================== Données réelles (Supabase) ===================== */
let SESSION=null,AGENCE='';
const MSG_COMPTE="Ce compte n'est rattaché à aucune agence. Contacte Manea.";
const erreur=e=>toast(traduire(e),false);
const ok=r=>{if(r.error)throw r.error;return r.data};
const db={
  cocher:(id,fait)=>supabase.from('etapes').update({fait}).eq('id',id).then(ok),
  etape:(id,v)=>(id?supabase.from('etapes').update(v).eq('id',id):supabase.from('etapes').insert(v)).then(ok),
  supprEtape:id=>supabase.from('etapes').delete().eq('id',id).then(ok),
  note:(dossier_id,texte)=>supabase.from('notes_dossier').insert({dossier_id,texte,auteur:UI.user}).then(ok),
  nouveauDossier:v=>supabase.from('dossiers').insert(v).select().single().then(ok),
  dossier:(id,v)=>supabase.from('dossiers').update(v).eq('id',id).then(ok),
  supprDossier:id=>supabase.from('dossiers').delete().eq('id',id).select().then(r=>{if(!ok(r).length)throw new Error("Seul le dirigeant peut supprimer un dossier.")}),
};
/* Une date AAAA-MM-JJ devient un nombre de jours depuis aujourd'hui, recalculé à chaque chargement : rien ne glisse */
const offset=v=>v?dayIso(v):null;
const recharger=async()=>{
  const bureau=who(UI.user).boss;
  const [P,Ds,Es,Ns,J]=await Promise.all([
    supabase.from('profils').select('id,nom_complet,metier,role,actif,email').eq('actif',true).order('nom_complet').then(ok),
    supabase.from('dossiers').select('*').order('cree_le',{ascending:false}).then(ok),
    supabase.from('etapes').select('*').order('jour',{ascending:true,nullsFirst:false}).order('heure',{ascending:true,nullsFirst:false}).then(ok),
    supabase.from('notes_dossier').select('*').order('cree_le').then(ok),
    bureau?supabase.from('journal').select('*').order('cree_le',{ascending:false}).limit(200).then(ok):Promise.resolve([]),
  ]);
  STAFF.length=0;
  P.forEach(p=>STAFF.push({id:p.id,n:p.nom_complet||p.email||'Sans nom',r:p.metier||(p.role==='patron'?'Dirigeant':p.role==='conseiller'?'Conseiller':'Terrain'),boss:p.role!=='terrain',patron:p.role==='patron',email:p.email}));
  D.dos=Ds.map(d=>({id:d.id,n:d.defunt,ty:d.type_obseques,con:d.suivi_par,dd:offset(d.date_deces),
    fam:d.famille_nom||d.famille_tel?{n:d.famille_nom||'Contact',l:d.famille_lien||'',tel:d.famille_tel||''}:null,
    s:Es.filter(e=>e.dossier_id===d.id).map(e=>({id:e.id,t:e.intitule,c:e.categorie,w:e.equipe||[],day:offset(e.jour),h:e.heure?e.heure.slice(0,5):null,m:e.duree_min,lieu:e.lieu,done:e.fait}))}));
  D.notes={};Ns.forEach(n=>(D.notes[n.dossier_id]=D.notes[n.dossier_id]||[]).push({t:n.texte,by:n.auteur,at:+new Date(n.cree_le)}));
  D.log=J.map(l=>({at:+new Date(l.cree_le),by:l.auteur,txt:l.texte}));
};
const logIn=id=>{UI.user=id;const me=who(id);if(me.boss){UI.view='patron';UI.tab='accueil'}else{UI.view='employe';UI.emp=id;UI.eday=0}
  stage('app');render();welcomeN();window.scrollTo(0,0)};
/* Entrée dans l'appli après connexion : profil, agence, données */
const entrer=async session=>{
  const {data:p}=await supabase.from('profils').select('id,nom_complet,metier,role,actif,agence_id,email,agences(nom,ville)').eq('id',session.user.id).maybeSingle();
  if(!p||!p.agence_id||!p.actif){await supabase.auth.signOut();return false}
  SESSION=session;AGENCE=p.agences?p.agences.nom:'';VILLE=(p.agences&&p.agences.ville)||'';
  document.querySelectorAll('.brand small').forEach(x=>x.textContent=AGENCE);
  const nt=$('#l-note');if(nt){nt.textContent=/\(test\)/.test(AGENCE)?"Agence de test : l'équipe et les défunts sont fictifs.":'';nt.hidden=!nt.textContent}
  STAFF.length=0;STAFF.push({id:p.id,n:p.nom_complet,r:p.metier||'',boss:p.role!=='terrain',patron:p.role==='patron',email:p.email});
  UI.user=p.id;
  try{await recharger()}catch(e){erreur(e)}
  booted=true;$('#boot').hidden=true;logIn(p.id);chargerMeteo();return true};
/* Données fraîches quand on revient sur l'appli */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&UI.user&&!document.querySelector('dialog[open]')&&!document.querySelector('#app form'))recharger().then(render).catch(()=>{})});
setInterval(()=>{if(UI.user&&!document.hidden&&!document.querySelector('dialog[open]')&&!document.querySelector('#app form')&&!document.activeElement?.matches?.('textarea,input'))recharger().then(render).catch(()=>{})},60000);

export async function demarrer(session){
  devUI();loginView();
  if(session&&await entrer(session))return;
  UI.user=null;stage('boot');
}
export const arreter=()=>{UI.user=null};
