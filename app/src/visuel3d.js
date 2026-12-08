// Manea : vue 3D de l'accueil (globe des lieux du jour + arbre d'activité).
// Chargé seulement quand la carte est visible (import dynamique), rendu en pause hors écran.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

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
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshBasicMaterial({ color: COUL.globe })));
  const pts = [];
  for (let lat = -80; lat <= 80; lat += 10) for (let lng = -180; lng < 180; lng += 2) pts.push(vers3D(lat, lng, R * 1.0005), vers3D(lat, lng + 2, R * 1.0005));
  for (let lng = -180; lng < 180; lng += 10) for (let lat = -90; lat < 90; lat += 2) pts.push(vers3D(lat, lng, R * 1.0005), vers3D(lat + 2, lng, R * 1.0005));
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: COUL.grille, transparent: true, opacity: .55 })));
  // Atmosphère : halo sur les bords (effet « fresnel »)
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(COUL.accent) } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform vec3 c;varying vec3 n;void main(){\n#include <logdepthbuf_fragment>\nfloat i=pow(.72-dot(n,vec3(0,0,1.)),3.);gl_FragColor=vec4(c,1.)*i;}'
  })));
  const local = new THREE.Group(); scene.add(local);
  let centre = null, arcs = [], marqueurs = [], intro = null, trame = null;
  return {
    scene, cam, local,
    get centre() { return centre; }, get marqueurs() { return marqueurs; },
    maj(d, ctl, labels) {
      vider(local); arcs = []; marqueurs = []; labels.innerHTML = '';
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
        transparent: true, depthWrite: false, depthTest: false, uniforms: { c: { value: new THREE.Color(0x7c8ae0) } },
        vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute float a;varying float v;void main(){v=a;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=2.5;gl_Position=projectionMatrix*m;\n#include <logdepthbuf_vertex>\n}',
        fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform vec3 c;varying float v;void main(){\n#include <logdepthbuf_fragment>\ngl_FragColor=vec4(c,v*.55);}'
      })); local.add(trame);
      // Marqueurs : agence puis lieux, légèrement décalés s'ils tombent sur la même commune
      const pos = new Map();
      const placer = (g, k) => { const key = g.lat.toFixed(3) + g.lon.toFixed(3), c = pos.get(key) || 0; pos.set(key, c + 1); const a = c * 2.1; return vers3D(g.lat + (c ? Math.sin(a) * .004 : 0), g.lon + (c ? Math.cos(a) * .006 : 0), R * 1.00005); };
      const pa = placer(ag);
      const mAg = sprite(COUL.blanc, .05); mAg.position.copy(pa); local.add(mAg); const hAg = sprite(COUL.accent, .11, .55); hAg.position.copy(pa); local.add(hAg);
      marqueurs.push({ p: pa, txt: d.agence.nom, sous: 'Agence', agence: true });
      d.lieux.forEach((l, i) => {
        if (!l.geo) return;
        const p = placer(l.geo), coul = l.fait ? COUL.gris : COUL.second;
        const s = sprite(coul, l.prochain ? .045 : .032); s.position.copy(p); local.add(s);
        let pulse = null; if (l.prochain) { pulse = sprite(COUL.second, .09, .5); pulse.position.copy(p); local.add(pulse); }
        marqueurs.push({ p, txt: l.lieu, sous: l.quand, pulse });
        // Arc agence → lieu (courbe qui monte au-dessus du sol)
        const mid = pa.clone().add(p).multiplyScalar(.5), h = pa.distanceTo(p) * .45;
        mid.add(mid.clone().normalize().multiplyScalar(h));
        const courbe = new THREE.QuadraticBezierCurve3(pa, mid, p), cp = courbe.getPoints(64);
        const ligne = new THREE.Line(new THREE.BufferGeometry().setFromPoints(cp), new THREE.LineBasicMaterial({ color: l.fait ? COUL.gris : COUL.accent, transparent: true, opacity: l.fait ? .35 : .9 }));
        ligne.geometry.setDrawRange(0, RM ? 65 : 0); local.add(ligne);
        const point = sprite(COUL.blanc, .018, .9); point.visible = !l.fait && !RM; local.add(point);
        arcs.push({ ligne, courbe, point, t0: null, i, dec: i * .37 });
      });
      marqueurs.forEach(m => { const e = document.createElement('div'); e.className = 'v3-lab' + (m.agence ? ' ag' : ''); e.innerHTML = `<b></b><small></small>`; e.firstChild.textContent = m.txt; e.lastChild.textContent = m.sous; labels.appendChild(e); m.el = e; });
      // Caméra : du globe entier jusqu'au-dessus de l'agence, vue inclinée
      const premiere = !centre; centre = pa.clone();
      const nord = new THREE.Vector3(0, 1, 0).sub(n.clone().multiplyScalar(n.y)).normalize();
      const fin = n.clone().multiplyScalar(.0029).add(nord.clone().multiplyScalar(-.0025));
      cam.up.copy(n); ctl._quat.setFromUnitVectors(cam.up, new THREE.Vector3(0, 1, 0)); ctl._quatInverse.copy(ctl._quat).invert(); ctl.target.copy(centre);
      if (premiere) {
        if (RM) cam.position.copy(centre).add(fin);
        else { cam.position.copy(centre).add(n.clone().multiplyScalar(3)); intro = { t0: null, de: n.clone(), vers: fin.clone().normalize(), d0: 3, d1: fin.length() }; }
      }
      ctl.update();
    },
    tick(now, ctl) {
      if (intro && intro.t0 === null) intro.t0 = now;
      if (trame) trame.visible = cam.position.distanceTo(centre) < .05;
      if (intro) {
        const x = Math.min(1, (now - intro.t0) / 2600), e = ease(x);
        const dir = intro.de.clone().lerp(intro.vers, e).normalize(), dist = Math.exp(Math.log(intro.d0) + (Math.log(intro.d1) - Math.log(intro.d0)) * e);
        cam.position.copy(centre).add(dir.multiplyScalar(dist)); cam.lookAt(centre);
        if (x >= 1) { intro = null; ctl.update(); }
      }
      arcs.forEach(a => {
        if (a.t0 === null) a.t0 = now + (intro ? 2200 : 0) + a.i * 250;
        const k = Math.max(0, Math.min(1, (now - a.t0) / 1400)); if (!RM) a.ligne.geometry.setDrawRange(0, Math.ceil(ease(k) * 65));
        if (a.point.visible) { const u = ((now / 2600) + a.dec) % 1; a.point.position.copy(a.courbe.getPoint(u)); a.point.material.opacity = k < 1 ? 0 : Math.sin(u * Math.PI) * .95; }
      });
      marqueurs.forEach(m => { if (m.pulse && !RM) { const s = (now / 1400) % 1; m.pulse.scale.setScalar(.05 + s * .09); m.pulse.material.opacity = .55 * (1 - s); } });
      return !!intro;
    },
    loin() { return !centre || cam.position.distanceTo(centre) > .05; }
  };
};

/* ---------------------------- Arbre d'activité ---------------------------- */
const creerArbre = () => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(COUL.fond); scene.fog = new THREE.Fog(COUL.fond, 9, 20);
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 60); cam.position.set(0, 6.2, 7.4);
  const grp = new THREE.Group(); scene.add(grp);
  // Anneaux de repère au sol
  [2.2, 4.4].forEach(r => { const g = new THREE.RingGeometry(r - .005, r + .005, 128); g.rotateX(-Math.PI / 2); scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: COUL.grille, transparent: true, opacity: .6, side: THREE.DoubleSide }))); });
  let noeuds = [], liens = [], init = false;
  const forme = { racine: new THREE.CylinderGeometry(.34, .34, .16, 6), dossier: new THREE.CylinderGeometry(.22, .22, .12, 6), etape: new THREE.CylinderGeometry(.12, .12, .08, 6) };
  const coulEtat = e => e === 'fait' ? COUL.accent : e === 'encours' ? COUL.second : COUL.gris;
  return {
    scene, cam, get noeuds() { return noeuds; },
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
      function lier(p, c, actif) {
        const mid = p.pos.clone().add(c.pos).multiplyScalar(.5); mid.y += .35;
        const courbe = new THREE.QuadraticBezierCurve3(p.pos, mid, c.pos);
        grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(courbe.getPoints(24)), new THREE.LineBasicMaterial({ color: actif ? COUL.accent : COUL.gris, transparent: true, opacity: actif ? .8 : .3 })));
        if (actif && !RM) { const s = sprite(COUL.blanc, .02, .9); grp.add(s); liens.push({ courbe, s, dec: Math.random() }); }
      }
      noeuds.filter(n => n.type !== 'etape').forEach(n => { const e = document.createElement('div'); e.className = 'v3-lab' + (n.type === 'racine' ? ' ag' : ''); e.innerHTML = '<b></b><small></small>'; e.firstChild.textContent = n.titre; e.lastChild.textContent = n.sous || ''; labels.appendChild(e); n.el = e; });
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
export const creer = (hote, { onOuvrir } = {}) => {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'low-power' }); }
  catch (e) { return null; }
  const mobile = matchMedia('(pointer:coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
  const zone = hote.querySelector('.v3-zone'); zone.prepend(renderer.domElement);
  const labels = zone.querySelector('.v3-labels'), info = zone.querySelector('.v3-info');
  const globe = creerGlobe(), arbre = creerArbre();
  const ctlG = new OrbitControls(globe.cam, renderer.domElement), ctlA = new OrbitControls(arbre.cam, renderer.domElement);
  ctlG.enableDamping = ctlA.enableDamping = true; ctlG.enablePan = ctlA.enablePan = false;
  ctlG.minDistance = .0012; ctlG.maxDistance = 3.4; ctlG.rotateSpeed = .5; ctlG.zoomSpeed = .9;
  ctlA.minDistance = 4; ctlA.maxDistance = 16; ctlA.maxPolarAngle = Math.PI * .45;
  ctlG.autoRotate = ctlA.autoRotate = !RM; ctlG.autoRotateSpeed = .35; ctlA.autoRotateSpeed = .5;
  [ctlG, ctlA].forEach(c => c.addEventListener('start', () => { c.autoRotate = false; }));
  let mode = 'globe', visible = false, raf = 0, donnees = null;
  const actif = () => mode === 'globe' ? { v: globe, c: ctlG } : { v: arbre, c: ctlA };
  ctlA.enabled = false;
  const taille = () => { const w = zone.clientWidth, h = zone.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); [globe.cam, arbre.cam].forEach(c => { c.aspect = w / h; c.updateProjectionMatrix(); }); if (ctlA.autoRotate || RM) arbre.cam.position.setLength(9.7 * Math.max(1, 1.25 / (w / h))); };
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
    // Vitesse de zoom adaptée à la distance (globe entier ↔ quelques kilomètres)
    if (mode === 'globe' && globe.centre) ctlG.zoomSpeed = .9;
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
    if (mode !== 'arbre' || !bas || Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) > 6) return;
    const r = renderer.domElement.getBoundingClientRect(); souris.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(souris, arbre.cam); const hit = ray.intersectObjects(arbre.noeuds.map(n => n.m))[0];
    if (!hit) { info.hidden = true; return; }
    const n = hit.object.userData; info.hidden = false;
    info.innerHTML = '<b></b><small></small>' + (n.dossier ? '<button type="button" class="btn">Ouvrir le dossier</button>' : '');
    info.querySelector('b').textContent = n.titre; info.querySelector('small').textContent = n.sous || '';
    const bt = info.querySelector('button'); if (bt) bt.onclick = () => onOuvrir && onOuvrir(n.dossier);
  });
  return {
    maj(d) { donnees = d; globe.maj(d, ctlG, mode === 'globe' ? labels : document.createElement('div')); arbre.maj(d.arbre, ctlA, mode === 'arbre' ? labels : document.createElement('div')); lancer(); },
    mode(m) {
      if (m === mode) return; mode = m; info.hidden = true; ctlG.enabled = m === 'globe'; ctlA.enabled = m === 'arbre';
      if (donnees) { labels.innerHTML = ''; (m === 'globe' ? globe : arbre).maj(m === 'globe' ? donnees : donnees.arbre, m === 'globe' ? ctlG : ctlA, labels); }
      lancer();
    }
  };
};
