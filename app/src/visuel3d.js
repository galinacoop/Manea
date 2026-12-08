// Manea : vue 3D de l'accueil (globe des lieux du jour + arbre d'activité).
// Chargé seulement quand la carte est visible (import dynamique), rendu en pause hors écran.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { feature } from 'topojson-client';
import monde from 'world-atlas/countries-110m.json';

// Couleur et nom de chaque type de lieu
export const TYPES = { agence: ['Agence', 0xffffff], eglise: ['Église', 0xfbbf24], cimetiere: ['Cimetière', 0x34d399], crematorium: ['Crématorium', 0xfb923c], salle: ['Salle, chambre funéraire', 0xc084fc], autre: ['Autre lieu', 0x38bdf8] };
const hex = c => '#' + c.toString(16).padStart(6, '0');

// Carte du monde dessinée une fois : mers, pays, frontières, France mise en avant
let CARTE = null;
const carteMonde = () => {
  if (CARTE) return CARTE;
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const mer = g.createLinearGradient(0, 0, 0, H); mer.addColorStop(0, '#0b2350'); mer.addColorStop(.5, '#0f3a73'); mer.addColorStop(1, '#0b2350');
  g.fillStyle = mer; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(140,180,255,.12)'; g.lineWidth = 1;
  for (let lo = -180; lo <= 180; lo += 15) { const x = (lo + 180) / 360 * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let la = -75; la <= 75; la += 15) { const y = (90 - la) / 180 * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const pays = feature(monde, monde.objects.countries).features;
  const trace = geo => { const polys = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : []; g.beginPath();
    polys.forEach(poly => poly.forEach(ring => { let prev = null; ring.forEach(([lo, la], i) => { const x = (lo + 180) / 360 * W, y = (90 - la) / 180 * H; if (!i || (prev !== null && Math.abs(lo - prev) > 180)) g.moveTo(x, y); else g.lineTo(x, y); prev = lo; }); g.closePath(); })); };
  pays.forEach(f => { const fr = f.id === '250'; trace(f.geometry); g.fillStyle = fr ? '#2e9a76' : '#1f5f58'; g.fill('evenodd'); g.strokeStyle = fr ? 'rgba(170,255,215,.95)' : 'rgba(170,215,230,.35)'; g.lineWidth = fr ? 2.2 : 1; g.stroke(); });
  CARTE = new THREE.CanvasTexture(c); CARTE.colorSpace = THREE.SRGBColorSpace; CARTE.anisotropy = 4; return CARTE;
};

const COUL = { fond: 0x0e1428, globe: 0x121a36, grille: 0x2a3566, accent: 0x818cf8, second: 0x38bdf8, blanc: 0xe6e9f2, gris: 0x4b5577 };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = 1;

const vers3D = (lat, lng, r = R) => {
  const p = (90 - lat) * Math.PI / 180, t = (lng + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t));
};
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

// Halo rond, dessiné une fois dans un canvas (plus léger qu'un effet de post-traitement)
let HALO = null;
const halo = () => {
  if (HALO) return HALO;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,255,255,.85)'); d.addColorStop(.5, 'rgba(255,255,255,.25)'); d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  HALO = new THREE.CanvasTexture(c); return HALO;
};
const sprite = (coul, taille, opacite = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: coul, transparent: true, opacity: opacite, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false }));
  s.scale.setScalar(taille); return s;
};
const vider = o => { while (o.children.length) { const c = o.children.pop(); c.traverse(x => { x.geometry && x.geometry.dispose(); x.material && x.material !== HALO && x.material.dispose && x.material.dispose(); }); } };

/* ---------------------------- Globe des lieux ---------------------------- */
const creerGlobe = () => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(COUL.fond);
  const cam = new THREE.PerspectiveCamera(40, 1, .0004, 20);
  // Sphère et grille (méridiens / parallèles tous les 10°)
  const sol = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshBasicMaterial({ color: COUL.globe })); scene.add(sol);
  // Atmosphère : halo sur les bords (effet « fresnel »)
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(0x5eb8ff) } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform vec3 c;varying vec3 n;void main(){\n#include <logdepthbuf_fragment>\nfloat i=pow(.72-dot(n,vec3(0,0,1.)),3.);gl_FragColor=vec4(c,1.)*i;}'
  })));
  const local = new THREE.Group(); scene.add(local);
  let centre = null, arcs = [], marqueurs = [], trame = null, anim = null, vue = 'monde', N = null, fin = null, types = [];
  const dirSph = (a, l) => new THREE.Vector3(Math.cos(l) * Math.cos(a), Math.sin(l), Math.cos(l) * Math.sin(a));
  // Repère des contrôles : axe « haut » et point visé (OrbitControls garde sinon l'axe de sa création)
  const repere = (ctl, up, cible) => { cam.up.copy(up); ctl._quat.setFromUnitVectors(up, new THREE.Vector3(0, 1, 0)); ctl._quatInverse.copy(ctl._quat).invert(); ctl.target.copy(cible);
    const loc = up.y < .999; ctl.minDistance = loc ? .0012 : 1.5; ctl.maxDistance = loc ? .05 : 6; ctl.autoRotateSpeed = loc ? .35 : .6; };
  return {
    scene, cam, local,
    get centre() { return centre; }, get marqueurs() { return marqueurs; },
    maj(d, ctl, labels) {
      vider(local); arcs = []; marqueurs = []; labels.innerHTML = '';
      if (!sol.material.map) { sol.material.map = carteMonde(); sol.material.color.set(0xffffff); sol.material.needsUpdate = true; }
      if (!d.agence.geo) return;
      const ag = d.agence.geo, n = vers3D(ag.lat, ag.lon).normalize();
      // Trame de points autour de l'agence (environ 40 km), qui s'efface vers les bords
      const dots = [], al = [];
      for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) {
        const la = ag.lat + i * .006, lo = ag.lon + j * .0085, r = Math.hypot(i / 40, j / 40); if (r > 1) continue;
        dots.push(vers3D(la, lo, R * 1.00001)); al.push(1 - r);
      }
      const gd = new THREE.BufferGeometry().setFromPoints(dots); gd.setAttribute('a', new THREE.Float32BufferAttribute(al, 1));
      trame = new THREE.Points(gd, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, uniforms: { c: { value: new THREE.Color(0x6ee7c8) } },
        vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute float a;varying float v;void main(){v=a;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=2.5;gl_Position=projectionMatrix*m;\n#include <logdepthbuf_vertex>\n}',
        fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform vec3 c;varying float v;void main(){\n#include <logdepthbuf_fragment>\ngl_FragColor=vec4(c,v*.55);}'
      })); local.add(trame);
      // Marqueurs : agence puis lieux, légèrement décalés s'ils tombent sur la même commune
      const pos = new Map();
      const placer = (g, k) => { const key = g.lat.toFixed(3) + g.lon.toFixed(3), c = pos.get(key) || 0; pos.set(key, c + 1); const a = c * 2.1; return vers3D(g.lat + (c ? Math.sin(a) * .004 : 0), g.lon + (c ? Math.cos(a) * .006 : 0), R * 1.00005); };
      const pa = placer(ag);
      const mAg = sprite(COUL.blanc, .05); mAg.renderOrder = 2; mAg.position.copy(pa); local.add(mAg); const hAg = sprite(COUL.accent, .11, .55); hAg.position.copy(pa); local.add(hAg);
      marqueurs.push({ p: pa, txt: d.agence.nom, sous: 'Agence' + (d.agence.ville ? ' · ' + d.agence.ville : ''), agence: true, type: 'agence' });
      // Voile sombre sous la zone de travail, pour que les lieux ressortent sur la carte
      const voile = new THREE.Mesh(new THREE.CircleGeometry(32 / 6371, 64), new THREE.MeshBasicMaterial({ color: COUL.fond, transparent: true, opacity: .62, depthWrite: false }));
      voile.position.copy(n.clone().multiplyScalar(R * 1.000006)); voile.lookAt(n.clone().multiplyScalar(2)); local.add(voile);
      // Cercles de distance autour de l'agence : 5 et 10 km
      const e1 = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)).normalize(), e2 = new THREE.Vector3().crossVectors(n, e1).normalize();
      [5, 10, 20].forEach(km => { const a = km / 6371, ps = [];
        for (let k = 0; k <= 96; k++) { const t = k / 96 * Math.PI * 2; ps.push(n.clone().multiplyScalar(Math.cos(a)).add(e1.clone().multiplyScalar(Math.sin(a) * Math.cos(t))).add(e2.clone().multiplyScalar(Math.sin(a) * Math.sin(t))).multiplyScalar(R * 1.00002)); }
        const cer = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ps), new THREE.LineDashedMaterial({ color: 0xcfe3ff, transparent: true, opacity: .4, dashSize: .00012, gapSize: .00008 })); cer.computeLineDistances(); local.add(cer);
        marqueurs.push({ p: ps[72], txt: km + ' km', anneau: true }); });
      d.lieux.forEach((l, i) => {
        if (!l.geo) return;
        const p = placer(l.geo), tc = (TYPES[l.type] || TYPES.autre)[1], coul = l.fait ? COUL.gris : tc;
        const s = sprite(coul, l.prochain ? .045 : .032); s.position.copy(p); local.add(s);
        let pulse = null; if (l.prochain) { pulse = sprite(tc, .09, .5); pulse.position.copy(p); local.add(pulse); }
        marqueurs.push({ p, txt: l.lieu, sous: l.quand, pulse, type: l.type, l });
        // Arc agence → lieu (courbe qui monte au-dessus du sol)
        const mid = pa.clone().add(p).multiplyScalar(.5), h = pa.distanceTo(p) * .45;
        mid.add(mid.clone().normalize().multiplyScalar(h));
        const courbe = new THREE.QuadraticBezierCurve3(pa, mid, p), cp = courbe.getPoints(64);
        const ligne = new THREE.Line(new THREE.BufferGeometry().setFromPoints(cp), new THREE.LineBasicMaterial({ color: l.fait ? COUL.gris : tc, transparent: true, opacity: l.fait ? .35 : .95 }));
        ligne.geometry.setDrawRange(0, RM ? 65 : 0); local.add(ligne);
        const point = sprite(COUL.blanc, .018, .9); point.visible = !l.fait && !RM; local.add(point);
        arcs.push({ ligne, courbe, point, t0: null, i, dec: i * .37 });
      });
      marqueurs.forEach(m => { const e = document.createElement('div');
        if (m.anneau) { e.className = 'v3-km'; e.textContent = m.txt; labels.appendChild(e); m.el = e; return; }
        e.className = 'v3-lab' + (m.agence ? ' ag' : ''); e.innerHTML = '<b><i></i><span></span></b><small></small>'; e.querySelector('i').style.background = hex((TYPES[m.type] || TYPES.autre)[1]);
        e.querySelector('span').textContent = m.txt; e.lastChild.textContent = m.sous; labels.appendChild(e); m.el = e; });
      types = [...new Set(['agence', ...d.lieux.filter(l => l.geo).map(l => l.type)])];
      // Caméra : au départ le globe entier tourne ; au clic, un tour puis plongée sur nos lieux
      const premiere = !centre; centre = pa.clone(); N = n.clone();
      const nord = new THREE.Vector3(0, 1, 0).sub(n.clone().multiplyScalar(n.y)).normalize();
      fin = n.clone().multiplyScalar(.0029).add(nord.clone().multiplyScalar(-.0025));
      if (premiere) { vue = 'monde'; repere(ctl, new THREE.Vector3(0, 1, 0), new THREE.Vector3()); cam.position.copy(dirSph(Math.atan2(n.z, n.x) + 2.2, .35).multiplyScalar(3.1)); ctl.update(); }
      else if (vue === 'local') { repere(ctl, n, centre); ctl.update(); }
    },
    vue() { return vue; }, types() { return types; },
    plonger(ctl) {
      if (!centre || anim) return; ctl.autoRotate = false; ctl.enabled = false;
      const p0 = cam.position.clone(), a0 = Math.atan2(p0.z, p0.x), l0 = Math.asin(p0.y / p0.length()), d0 = p0.length();
      const aN = Math.atan2(N.z, N.x), lN = Math.asin(N.y);
      let a1 = aN; while (a1 < a0) a1 += Math.PI * 2; a1 += RM ? 0 : Math.PI * 2; // un tour complet avant d'arriver
      anim = { t0: null, sens: 1, a0, a1, l0, lN, d0, ctl };
      vue = 'vol';
    },
    remonter(ctl) {
      if (!centre || anim) return; ctl.enabled = false;
      anim = { t0: null, sens: -1, ctl, p0: cam.position.clone(), up0: cam.up.clone() };
      vue = 'vol';
    },
    tick(now, ctl) {
      if (anim && anim.t0 === null) anim.t0 = now;
      if (trame) trame.visible = !!centre && cam.position.distanceTo(centre) < .05;
      if (anim) {
        const A = anim;
        if (A.sens === 1) {
          const D = RM ? 1 : 4200, x = Math.min(1, (now - A.t0) / D), k = .5;
          if (x < k) { // phase 1 : le globe tourne jusqu'à se placer face à l'agence
            const e = ease(x / k);
            cam.up.set(0, 1, 0); cam.position.copy(dirSph(A.a0 + (A.a1 - A.a0) * e, A.l0 + (A.lN - A.l0) * e).multiplyScalar(A.d0 + (3 - A.d0) * e)); cam.lookAt(0, 0, 0);
          } else { // phase 2 : plongée vers les lieux, la caméra s'incline
            const e = ease((x - k) / (1 - k)), d0 = 2, d1 = fin.length();
            const dir = N.clone().lerp(fin.clone().normalize(), e).normalize(), dist = Math.exp(Math.log(d0) + (Math.log(d1) - Math.log(d0)) * e);
            cam.up.copy(new THREE.Vector3(0, 1, 0).lerp(N, e).normalize()); cam.position.copy(centre).add(dir.multiplyScalar(dist)); cam.lookAt(centre);
          }
          if (x >= 1) { anim = null; vue = 'local'; repere(A.ctl, N, centre); A.ctl.enabled = true; A.ctl.autoRotate = !RM; A.ctl.update(); arcs.forEach(a => { a.t0 = null; }); }
        } else {
          const x = Math.min(1, (now - A.t0) / (RM ? 1 : 1800)), e = ease(x);
          const dest = N.clone().multiplyScalar(3.1), cible = centre.clone().lerp(new THREE.Vector3(), e);
          const dir0 = A.p0.clone().sub(centre), dist0 = dir0.length(), dist1 = dest.clone().sub(centre).length();
          const dir = dir0.normalize().lerp(N, e).normalize(), dist = Math.exp(Math.log(dist0) + (Math.log(dist1) - Math.log(dist0)) * e);
          cam.up.copy(A.up0.clone().lerp(new THREE.Vector3(0, 1, 0), e).normalize()); cam.position.copy(centre).add(dir.multiplyScalar(dist)); cam.lookAt(cible);
          if (x >= 1) { anim = null; vue = 'monde'; repere(A.ctl, new THREE.Vector3(0, 1, 0), new THREE.Vector3()); A.ctl.enabled = true; A.ctl.autoRotate = !RM; A.ctl.update(); }
        }
      }
      arcs.forEach(a => {
        if (a.t0 === null) a.t0 = vue === 'local' ? now + a.i * 250 : Infinity;
        const k = Math.max(0, Math.min(1, (now - a.t0) / 1400)); if (!RM) a.ligne.geometry.setDrawRange(0, Math.ceil(ease(k) * 65));
        if (a.point.visible) { const u = ((now / 2600) + a.dec) % 1; a.point.position.copy(a.courbe.getPoint(u)); a.point.material.opacity = k < 1 ? 0 : Math.sin(u * Math.PI) * .95; }
      });
      marqueurs.forEach(m => { if (m.pulse && !RM) { const s = (now / 1400) % 1; m.pulse.scale.setScalar(.05 + s * .09); m.pulse.material.opacity = .55 * (1 - s); } });
      return !!anim;
    },
    loin() { return vue !== 'local'; }
  };
};

/* ---------------------------- Arbre d'activité ---------------------------- */
const creerArbre = () => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(COUL.fond); scene.fog = new THREE.Fog(COUL.fond, 9, 20);
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 60); cam.position.set(0, 7.4, 6.2);
  const grp = new THREE.Group(); scene.add(grp);
  let noeuds = [], liens = [], init = false, stats = null;
  const forme = { racine: new THREE.CylinderGeometry(.34, .34, .16, 6), dossier: new THREE.CylinderGeometry(.22, .22, .12, 6), etape: new THREE.CylinderGeometry(.12, .12, .08, 6) };
  const coulEtat = e => e === 'fait' ? COUL.accent : e === 'encours' ? COUL.second : COUL.gris;
  return {
    scene, cam, get noeuds() { return noeuds; }, get stats() { return stats; },
    maj(a, ctl, labels) {
      vider(grp); noeuds = []; liens = []; labels.innerHTML = '';
      const ajouter = (n, pos, type) => {
        const m = new THREE.Mesh(forme[type], new THREE.MeshBasicMaterial({ color: coulEtat(n.etat), transparent: true, opacity: n.etat === 'avenir' ? .55 : 1 }));
        m.position.copy(pos); grp.add(m);
        let h = null; if (n.etat !== 'avenir') { h = sprite(coulEtat(n.etat), type === 'etape' ? .05 : .09, n.etat === 'fait' ? .55 : .7); h.position.copy(pos); grp.add(h); }
        const o = Object.assign({}, n, { m, h, type, pos }); m.userData = o; noeuds.push(o); return o;
      };
      const racine = ajouter({ titre: a.titre, sous: a.sous, etat: 'fait' }, new THREE.Vector3(0, .35, 0), 'racine');
      const N = a.dossiers.length || 1;
      a.dossiers.forEach((d, i) => {
        const ang = (i / N) * Math.PI * 2 - Math.PI / 2, part = (Math.PI * 2 / N) * .8;
        const pd = new THREE.Vector3(Math.cos(ang) * 2.2, .2, Math.sin(ang) * 2.2);
        const nd = ajouter(d, pd, 'dossier'); lier(racine, nd, d.etat !== 'avenir');
        const M = d.etapes.length;
        d.etapes.forEach((e, j) => {
          const aj = ang + (M > 1 ? (j / (M - 1) - .5) * part : 0);
          lier(nd, ajouter(e, new THREE.Vector3(Math.cos(aj) * 4.4, .08, Math.sin(aj) * 4.4), 'etape'), e.etat === 'fait');
        });
      });
      // Toile d'araignée : un rayon par étape, des anneaux qui relient les rayons
      const angs = []; a.dossiers.forEach((d, i) => { const ang = (i / N) * Math.PI * 2 - Math.PI / 2, part = (Math.PI * 2 / N) * .8, M = d.etapes.length;
        if (!M) angs.push(ang); d.etapes.forEach((e, j) => angs.push(ang + (M > 1 ? (j / (M - 1) - .5) * part : 0))); });
      if (angs.length < 3) for (let k = 0; k < 6; k++) angs.push(k / 6 * Math.PI * 2);
      angs.sort((x, y) => x - y);
      const toile = [];
      angs.forEach(g => toile.push(new THREE.Vector3(Math.cos(g) * .5, 0, Math.sin(g) * .5), new THREE.Vector3(Math.cos(g) * 5, 0, Math.sin(g) * 5)));
      [1.1, 2.2, 3.3, 4.4, 5].forEach(r => angs.forEach((g, k) => { const h = angs[(k + 1) % angs.length]; toile.push(new THREE.Vector3(Math.cos(g) * r, 0, Math.sin(g) * r), new THREE.Vector3(Math.cos(h) * r, 0, Math.sin(h) * r)); }));
      grp.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(toile), new THREE.LineBasicMaterial({ color: COUL.grille, transparent: true, opacity: .55 })));
      const cpt = { fait: 0, encours: 0, avenir: 0 }; a.dossiers.forEach(d => d.etapes.forEach(e => cpt[e.etat]++)); stats = cpt;
      function lier(p, c, actif) {
        const mid = p.pos.clone().add(c.pos).multiplyScalar(.5); mid.y += .35;
        const courbe = new THREE.QuadraticBezierCurve3(p.pos, mid, c.pos);
        grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(courbe.getPoints(24)), new THREE.LineBasicMaterial({ color: actif ? COUL.accent : COUL.gris, transparent: true, opacity: actif ? .8 : .3 })));
        if (actif && !RM) { const s = sprite(COUL.blanc, .02, .9); grp.add(s); liens.push({ courbe, s, dec: Math.random() }); }
      }
      noeuds.filter(n => n.type !== 'etape' || n.etat === 'encours').forEach(n => { const e = document.createElement('div'); e.className = 'v3-lab' + (n.type === 'racine' ? ' ag' : n.type === 'etape' ? ' et' : ''); e.innerHTML = '<b></b><small></small>'; e.firstChild.textContent = n.titre; e.lastChild.textContent = n.sous || ''; labels.appendChild(e); n.el = e; });
      if (!init) { init = true; ctl.target.set(0, 0, 0); cam.up.set(0, 1, 0); ctl.update(); }
    },
    tick(now) {
      liens.forEach(l => { const u = ((now / 2200) + l.dec) % 1; l.s.position.copy(l.courbe.getPoint(u)); l.s.material.opacity = Math.sin(u * Math.PI) * .9; });
      if (!RM) noeuds.forEach(n => { if (n.etat === 'encours') { const k = 1 + Math.sin(now / 420) * .12; n.m.scale.set(k, 1, k); if (n.h) n.h.material.opacity = .5 + Math.sin(now / 420) * .25; } });
      return false;
    }
  };
};

/* ---------------------------- Assemblage ---------------------------- */
export const creer = (hote, { onOuvrir, mode: modeInit = 'globe' } = {}) => {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'low-power' }); }
  catch (e) { return null; }
  const mobile = matchMedia('(pointer:coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
  const zone = hote.querySelector('.v3-zone'); zone.prepend(renderer.domElement);
  const labels = zone.querySelector('.v3-labels'), info = zone.querySelector('.v3-info');
  const btGo = zone.querySelector('.v3-go'), btBack = zone.querySelector('.v3-back'), leg = zone.querySelector('.v3-leg');
  const bascule = () => { const v = globe.vue(); btGo.hidden = !(mode === 'globe' && v === 'monde' && globe.centre); btBack.hidden = !(mode === 'globe' && v === 'local'); leg.hidden = mode === 'globe' ? (!globe.types().length || v !== 'local') : false; leg.classList.toggle('bas', mode === 'globe'); };
  btGo.onclick = () => { globe.plonger(ctlG); bascule(); lancer(); };
  btBack.onclick = () => { globe.remonter(ctlG); bascule(); lancer(); };
  const globe = creerGlobe(), arbre = creerArbre();
  const ctlG = new OrbitControls(globe.cam, renderer.domElement), ctlA = new OrbitControls(arbre.cam, renderer.domElement);
  ctlG.enableDamping = ctlA.enableDamping = true; ctlG.enablePan = ctlA.enablePan = false;
  ctlG.rotateSpeed = .5; ctlG.zoomSpeed = .9;
  ctlA.minDistance = 4; ctlA.maxDistance = 18; ctlA.maxPolarAngle = Math.PI * .45;
  ctlG.autoRotate = ctlA.autoRotate = !RM; ctlA.autoRotateSpeed = .5;
  [ctlG, ctlA].forEach(c => c.addEventListener('start', () => { c.autoRotate = false; }));
  let mode = modeInit, visible = false, raf = 0, donnees = null;
  const actif = () => mode === 'globe' ? { v: globe, c: ctlG } : { v: arbre, c: ctlA };
  ctlA.enabled = mode === 'arbre'; ctlG.enabled = mode === 'globe';
  const taille = () => { const w = zone.clientWidth, h = zone.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); [globe.cam, arbre.cam].forEach(c => { c.aspect = w / h; c.updateProjectionMatrix(); }); if (ctlA.autoRotate || RM) arbre.cam.position.setLength(11.5 * Math.max(1, 1.3 / (w / h))); };
  new ResizeObserver(taille).observe(zone); taille();
  const v = new THREE.Vector3();
  const placerLabels = (liste, cam, cacher) => {
    const w = zone.clientWidth, h = zone.clientHeight;
    liste.forEach(m => {
      if (!m.el) return; const p = m.p || m.pos; v.copy(p).project(cam);
      let ok = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && !(cacher && cacher(m));
      if (mode === 'globe' && ok) ok = p.clone().normalize().dot(cam.position.clone().sub(p).normalize()) > 0;
      m.el.style.opacity = ok ? 1 : 0;
      if (ok) { const lw = m.el.offsetWidth, x = Math.max(4, Math.min((v.x * .5 + .5) * w + 10, w - lw - 4)); m.el.style.transform = `translate(${x}px,${(-v.y * .5 + .5) * h}px)`; }
    });
  };
  const boucle = now => {
    raf = 0; if (!visible || document.hidden) return;
    const { v: vue, c } = actif();
    const enIntro = vue.tick(now, c);
    if (!enIntro) c.update();
    if (mode === 'globe') bascule();
    renderer.render(vue.scene, vue.cam);
    if (mode === 'globe') placerLabels(globe.marqueurs, globe.cam, m => globe.loin() && !m.agence);
    else placerLabels(arbre.noeuds, arbre.cam);
    raf = requestAnimationFrame(boucle);
  };
  const lancer = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(boucle); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; lancer(); }).observe(zone);
  document.addEventListener('visibilitychange', lancer);
  // Clic sur un nœud de l'arbre : fiche courte
  const ray = new THREE.Raycaster(), souris = new THREE.Vector2(); let bas = null;
  renderer.domElement.addEventListener('pointerdown', e => { bas = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!bas || Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) > 6) return;
    if (mode === 'globe') {
      if (globe.vue() === 'monde') { globe.plonger(ctlG); bascule(); return; }
      if (globe.vue() !== 'local') return;
      const r = renderer.domElement.getBoundingClientRect(); let best = null, bd = 24;
      globe.marqueurs.forEach(m => { if (m.anneau) return; v.copy(m.p).project(globe.cam); const dx = (v.x * .5 + .5) * r.width - (e.clientX - r.left), dy = (-v.y * .5 + .5) * r.height - (e.clientY - r.top), dd = Math.hypot(dx, dy); if (dd < bd) { bd = dd; best = m; } });
      if (!best) { info.hidden = true; return; }
      info.hidden = false; info.innerHTML = '<b></b><small></small><small></small>';
      const [b1, s1, s2] = info.children; b1.textContent = best.txt; s1.textContent = (TYPES[best.type] || TYPES.autre)[0] + (best.l && best.l.commune ? ' · ' + best.l.commune : '');
      s2.textContent = best.l ? best.sous + ' · ' + best.l.equipe : best.sous; return;
    }
    const r = renderer.domElement.getBoundingClientRect(); souris.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(souris, arbre.cam); const hit = ray.intersectObjects(arbre.noeuds.map(n => n.m))[0];
    if (!hit) { info.hidden = true; return; }
    const n = hit.object.userData; info.hidden = false;
    info.innerHTML = '<b></b><small></small>' + (n.dossier ? '<button type="button" class="btn">Ouvrir le dossier</button>' : '');
    info.querySelector('b').textContent = n.titre; info.querySelector('small').textContent = n.sous || '';
    const bt = info.querySelector('button'); if (bt) bt.onclick = () => onOuvrir && onOuvrir(n.dossier);
  });
  return {
    maj(d) { donnees = d; setTimeout(() => { const st = arbre.stats; if (mode === 'globe') leg.innerHTML = globe.types().map(t => `<span><i style="background:${hex(TYPES[t][1])}"></i>${TYPES[t][0]}</span>`).join(''); else if (st) leg.innerHTML = `<span class="l-ac"><i></i>Acquis ${st.fait}</span><span class="l-ec"><i></i>En cours ${st.encours}</span><span class="l-av"><i></i>À venir ${st.avenir}</span>`; bascule(); }); if (mode === 'globe') globe.maj(d, ctlG, labels); else arbre.maj(d.arbre, ctlA, labels); lancer(); },
    mode(m) {
      if (m === mode) return; mode = m; bascule(); info.hidden = true; ctlG.enabled = m === 'globe'; ctlA.enabled = m === 'arbre';
      if (donnees) { labels.innerHTML = ''; (m === 'globe' ? globe : arbre).maj(m === 'globe' ? donnees : donnees.arbre, m === 'globe' ? ctlG : ctlA, labels); }
      lancer();
    }
  };
};
