/* WaterPret – de 3D-wereld. Kijkt alleen naar de spelregels, verandert er niets aan. */
(function () {
  'use strict';
  const T = THREE, { PLEKKEN, plek, lengte, BIJZONDER, BEKKEN, DRUK } = Regels, PI = Math.PI;
  const kleur = h => new T.Color(h).convertSRGBToLinear();
  const klem = (x, a, b) => Math.max(a, Math.min(b, x)), meng = (a, b, t) => a + (b - a) * t;
  let zaad = 7; const rnd = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;

  /* ---------- Vormen samenvoegen tot één mesh met kleuren per punt ---------- */
  class Bak {
    constructor() { this.p = []; this.n = []; this.c = []; }
    bij(geo, hex, x = 0, y = 0, z = 0, o = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      const s = o.s || [1, 1, 1], r = o.r || [0, 0, 0];
      g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...(Array.isArray(s) ? s : [s, s, s]))));
      const k = kleur(hex), P = g.attributes.position.array, N = g.attributes.normal.array;
      let lo = 1e9, hi = -1e9; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } const hoog = hi - lo;
      for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); }
      // hoge vormen worden naar de grond toe donkerder, alsof er minder licht komt
      for (let i = 0; i < P.length / 3; i++) { const f = hoog > 0.35 ? 0.66 + 0.4 * Math.min(1, (P[i * 3 + 1] - lo) / hoog * 1.15) : 1; this.c.push(k.r * f, k.g * f, k.b * f); }
      return this;
    }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      return g;
    }
    mesh(mat, schaduw = true) { const m = new T.Mesh(this.geo(), mat || VERF); m.castShadow = schaduw; m.receiveShadow = true; return m; }
  }
  const VERF = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const klok = { value: 0 };
  const WIND = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.26 });
  WIND.onBeforeCompile = sh => { sh.uniforms.tijd = klok; sh.uniforms.waai = WIND.waai = { value: 1 };
    sh.vertexShader = 'uniform float tijd,waai;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float zw=max(0.,transformed.y); transformed.x+=(sin(tijd*1.7+position.x*.8+position.z*.6)+.4*sin(tijd*4.1+position.z*2.))*.028*zw*waai;`); };
  const LAND = new T.MeshStandardMaterial({ color: kleur('#79b441'), roughness: 0.95, envMapIntensity: 0.26 });
  LAND.onBeforeCompile = sh => { sh.uniforms.tijd = klok;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position;');
    sh.fragmentShader = `varying vec3 vW; uniform float tijd;
      float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float rr(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float gr=rr(vW.xz*.55)*.6+rr(vW.xz*1.7)*.4, fijn=rr(vW.xz*14.);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.72,.86,.72),diffuseColor.rgb*vec3(1.28,1.14,.95),smoothstep(.25,.75,gr));
      diffuseColor.rgb*=.9+.2*fijn; 
      float strand=vW.x+8.35-.35*sin(vW.z*1.1)-.2*sin(vW.z*2.7+1.);                     // duinzand langs de kust
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.45,.22)*(.9+.2*fijn),smoothstep(1.7,.5,strand+gr*1.5-.5));
      diffuseColor.rgb*=1.-.20*smoothstep(.52,.74,rr(vW.xz*.22+vec2(tijd*.07,tijd*.02)));   // wolkenschaduw`); };
  const GLANS = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35 });

  const blokken = {};
  function blok(b, h, d, r = 0.06) { // doos met afgeronde randen
    const key = [b, h, d, r].join(); if (blokken[key]) return blokken[key];
    r = Math.min(r, b / 3, h / 3, d / 3);
    const w = b / 2 - r, q = h / 2 - r, s = new T.Shape();
    s.moveTo(-w, -q); s.lineTo(w, -q); s.lineTo(w, q); s.lineTo(-w, q); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -(d / 2 - r)); return (blokken[key] = g);
  }
  const cil = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n);
  const bol = (r, n = 14) => new T.SphereGeometry(r, n, Math.ceil(n * 0.7));
  const knoest = (r, d = 1) => {
    const g = new T.IcosahedronGeometry(r, d), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // zelfde hoekpunt, zelfde deuk
      const v = new T.Vector3().fromBufferAttribute(p, i), f = 1 + 0.1 * Math.sin(v.x * 9 / r + v.y * 5 / r) * Math.cos(v.z * 7 / r);
      p.setXYZ(i, v.x * f, v.y * f, v.z * f);
    }
    g.computeVertexNormals(); return g;
  };

  /* ---------- Water ---------- */
  const golfjes = `
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float ruis(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
  const EINDE = `
    #include <tonemapping_fragment>
    #include <encodings_fragment>
`;
  const licht = { value: 1 }, zonr = { value: new T.Vector3(0, 1, 0) };
  const MEER = {
    uniforms: { tijd: klok, licht, zonr, algen: { value: 0 }, ruw: { value: 0 }, olie: { value: 0 }, zout: { value: 0 } },
    vertexShader: `uniform float tijd,ruw; varying vec3 vP; varying float vH;
      void main(){ vec3 p=position; float a=.055+.09*ruw;
        vH=sin(p.x*1.3+tijd*1.1)*.5+sin(p.z*1.7-tijd*1.4+p.x*.6)*.5+sin((p.x+p.z)*2.6+tijd*2.1)*.3;
        p.y+=vH*a; vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float tijd,licht,algen,ruw,olie,zout; uniform vec3 zonr; varying vec3 vP; varying float vH; ${golfjes}
      void main(){
        float diep=smoothstep(-8.2,-12.5,vP.x);
        vec3 c=mix(vec3(.10,.50,.60),vec3(.015,.17,.36),diep);
        vec3 al=mix(vec3(.20,.47,.10),vec3(.10,.30,.06),diep);
        float v=ruis(vP.xz*.9+tijd*.08)*.6+ruis(vP.xz*2.6-tijd*.1)*.4;
        c=mix(c,al,algen*smoothstep(.15,.6,v+.12));
        c=mix(c,vec3(.10,.19,.24),ruw*.55);
        c+=vH*.035;
        float n=ruis(vP.xz*3.2+vec2(tijd*.5,tijd*.3))*ruis(vP.xz*4.1-vec2(tijd*.4,-tijd*.35));
        c+=smoothstep(.56,.66,n)*(.40-.25*algen);
        c=mix(c,vec3(.85,.95,.97),ruw*smoothstep(.75,1.15,vH+ruis(vP.xz*5.)*.4)*.7);
        float kust=-8.7+.35*sin(vP.z*1.1)+.2*sin(vP.z*2.7+1.)-vP.x;           // afstand tot het strand
        c=mix(c,vec3(.32,.74,.72),smoothstep(1.1,.0,kust)*(.55-.3*algen));
        float adem=.10+.09*sin(tijd*.9+vP.z*1.3);
        c=mix(c,vec3(.93,.98,1.),smoothstep(.13,.03,abs(kust-adem))*.75);
        c=mix(c,vec3(.55,.78,.92),.16*smoothstep(5.,-7.5,vP.z));               // lucht spiegelt verder weg
        vec2 q=vP.xz*vec2(2.2,3.4)+vec2(tijd*.35,-tijd*.25); float g0=ruis(q)+.5*ruis(q*2.3+tijd*.4);           // golfjes vangen de zon
        vec3 nn=normalize(vec3((g0-ruis(q+vec2(.15,0.))-.5*ruis((q+vec2(.15,0.))*2.3+tijd*.4))*2.2,1.,(g0-ruis(q+vec2(0.,.15))-.5*ruis((q+vec2(0.,.15))*2.3+tijd*.4))*2.2));
        vec3 kijk=normalize(vec3(0.,1.12,1.));
        c=mix(c,vec3(.50,.76,.92),.42*pow(1.-max(0.,dot(nn,kijk)),2.)*(1.-.6*algen));
        c+=vec3(1.,.93,.78)*pow(max(0.,dot(nn,normalize(kijk+zonr))),260.)*(.9-.6*ruw)*(1.-.5*algen);
        c=mix(c,mix(vec3(.36,.58,.60),vec3(.75,.84,.84),smoothstep(.55,.8,ruis(vP.xz*2.2-tijd*.06))),zout*.72);   // zout: bleek en melkachtig
        float vlek=smoothstep(.0,.5,1.25-distance(vP.xz*vec2(1.,.8),vec2(-11.2,3.7))*.36+(ruis(vP.xz*1.1+tijd*.1)-.5)*1.1);
        vec3 regenboog=.5+.5*cos(6.28*(ruis(vP.xz*1.3-tijd*.05)*2.+vec3(0.,.33,.67)));
        c=mix(c,vec3(.025,.02,.03)+regenboog*.10,olie*vlek*.93);
        gl_FragColor=vec4(c*licht,1.); ${EINDE} }`
  };
  const KOM = {
    uniforms: { tijd: klok, licht, tint: { value: new T.Color() }, olie: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float tijd,licht,olie; uniform vec3 tint; varying vec3 vP; ${golfjes}
      void main(){ vec3 c=tint*(.82+.3*ruis(vP.xz*.8+tijd*.06));
        float n=abs(ruis(vP.xz*2.6+tijd*.22)-.5)+abs(ruis(vP.xz*2.9-tijd*.18)-.5);
        c+=smoothstep(.09,.0,n)*.28;
        vec3 rb=.5+.5*cos(6.28*(ruis(vP.xz*1.6-tijd*.06)*2.+vec3(0.,.33,.67)));
        c=mix(c,vec3(.03)+rb*.12,olie*smoothstep(.3,.6,ruis(vP.xz*1.4+tijd*.08)+olie*.3));
        gl_FragColor=vec4(c*licht,1.); ${EINDE} }`
  };
  const GOOT = {
    uniforms: { tijd: klok, licht },
    vertexShader: `attribute vec3 tint; attribute vec2 baan; varying vec3 vT; varying vec2 vB;
      void main(){ vT=tint; vB=baan; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float tijd,licht; varying vec3 vT; varying vec2 vB; ${golfjes}
      void main(){ vec3 c=vT;
        float r=ruis(vec2(vB.x*1.4-tijd*3.6,vB.y*5.)), q=ruis(vec2(vB.x*3.-tijd*4.6,vB.y*9.+4.));
        c+=(r-.5)*.12+smoothstep(.72,.86,r*.6+q*.45)*.45;
        c=mix(c*1.06,c*.60,smoothstep(.55,1.,abs(vB.y)));
        c+=.55*smoothstep(.86,.95,abs(vB.y)+(q-.5)*.16)*smoothstep(.35,.7,r);      // schuim langs de wand
        gl_FragColor=vec4(c*licht,1.); ${EINDE} }`
  };
  const SCHOON = kleur('#1fa2ee'), ALG = kleur('#7d9a35'), BRUIN = kleur('#8b7a4c'), ZWART = kleur('#1c1a20');
  function waterKleur(w, uit) {
    uit.copy(SCHOON);
    uit.lerp(ALG, Math.min(0.92, w.f * 0.2)); uit.lerp(BRUIN, Math.min(0.5, w.g * 0.08)); return uit.lerp(ZWART, Math.min(0.85, (w.o || 0) * 0.4));
  }

  /* ---------- Opzet ---------- */
  function maak(canvas) {
    const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.82;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 10, 300);

    // lucht om in te spiegelen
    { const s = new T.Scene(), g = new T.SphereGeometry(20, 24, 16), p = g.attributes.position, c = [];
      const a = kleur('#eaf6ff'), b = kleur('#79b8e8'), o = kleur('#7f9f63');
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20, k = y > 0 ? a.clone().lerp(b, y) : a.clone().lerp(o, Math.min(1, -y * 4)); c.push(k.r, k.g, k.b); }
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      const lamp = new T.Mesh(bol(3), new T.MeshBasicMaterial({ color: new T.Color(8, 7.5, 6.5) })); lamp.position.set(-8, 13, 8); s.add(lamp);
      const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(s, 0.03).texture; }
    VERF.envMapIntensity = 0.27; GLANS.envMapIntensity = 1;

    const zon = new T.DirectionalLight(0xffffff, 2.6), hemel = new T.HemisphereLight(0xcfe6ff, 0x7d8650, 0.38);
    zon.castShadow = true; zon.shadow.mapSize.set(2048, 2048); zon.shadow.radius = 2.2; zon.shadow.bias = -0.0006; zon.shadow.normalBias = 0.03;
    Object.assign(zon.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 5, far: 50 });
    scene.add(zon, zon.target, hemel);

    const G = new Bak(), M = new Bak(), W = new Bak(), vlekken = [], lampen = [], beweeg = []; // stilstaand spul, glimmend spul, animaties

    /* land */
    const kust = z => -8.35 + 0.35 * Math.sin(z * 1.1) + 0.2 * Math.sin(z * 2.7 + 1);
    const omtrek = (uit) => { const s = new T.Shape(); s.moveTo(13.4, 7.4); s.lineTo(13.4, -7.4);
      for (let z = -7.4; z <= 7.41; z += 0.37) s.lineTo(kust(z) - uit, z); s.closePath(); return s; };
    const laag = (uit, h, y, hex, bev) => { const g = new T.ExtrudeGeometry(omtrek(uit), { depth: h, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 3 });
      g.rotateX(PI / 2); G.bij(g, hex, 0, y, 0); };
    { const g = new T.ExtrudeGeometry(omtrek(0), { depth: 0.22, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }); g.rotateX(PI / 2); g.translate(0, -0.08, 0); const m = new T.Mesh(g, LAND); m.receiveShadow = true; scene.add(m); } laag(0.35, 0.3, -0.32, '#ecd9a0', 0.05);
    laag(0.02, 0.75, -0.62, '#a9794f', 0); laag(0.02, 0.6, -1.37, '#8a5f3f', 0);
    for (let i = 0; i < 26; i++) G.bij(knoest(0.1 + rnd() * 0.13, 0), '#c5a27c', -7 + rnd() * 20, -0.8 - rnd() * 0.9, 7.42);

    /* meer */
    const mg = new T.PlaneGeometry(6.4, 14.96, 40, 80); mg.rotateX(-PI / 2); mg.translate(-10.6, -0.42, 0);
    const meer = new T.Mesh(mg, new T.ShaderMaterial(MEER)); scene.add(meer);
    G.bij(blok(5.6, 1.4, 14.9, 0.02), '#2b7fae', -10.98, -1.27, 0); G.bij(blok(5.6, 0.35, 14.92, 0.02), '#d9c48c', -10.98, -1.8, 0);

    /* de goot */
    const N = 260, wand = [], wp = [], wt = [], wb = [], wi = [];
    for (let i = 0; i <= N; i++) {
      const s = lengte * i / N, p = plek(s), nx = -p.dz, nz = p.dx;
      for (const k of [-1, 1]) { wp.push(p.x + nx * k * 0.56, 0.34, p.z + nz * k * 0.56); wt.push(SCHOON.r, SCHOON.g, SCHOON.b); wb.push(s, k); }
      if (i < N) wi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      wand.push([p, nx, nz]);
    }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3));
    wg.setAttribute('tint', new T.Float32BufferAttribute(wt, 3)); wg.setAttribute('baan', new T.Float32BufferAttribute(wb, 2)); wg.setIndex(wi);
    const gootMat = new T.ShaderMaterial(GOOT); gootMat.side = T.DoubleSide; scene.add(new T.Mesh(wg, gootMat));
    // wanden: vier hoeken langs de route trekken
    const prof = [[0.55, 0], [0.55, 0.5], [0.61, 0.56], [0.73, 0.56], [0.79, 0.5], [0.79, -0.1]];
    for (const k of [-1, 1]) { const pos = [], idx = [];
      wand.forEach(([p, nx, nz], i) => { prof.forEach(([a, y]) => pos.push(p.x + nx * k * a, y, p.z + nz * k * a));
        if (i < N) for (let j = 0; j < prof.length - 1; j++) { const a = i * 6 + j, b = a + 6; k > 0 ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); } });
      let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
      G.bij(g, '#e9e4d8'); }

    /* inlaathuisje in het meer */
    G.bij(blok(1.5, 1.2, 2.2, 0.08), '#d8d2c4', -10.1, -0.35, -4.2);
    G.bij(blok(1.3, 1.1, 0.35, 0.05), '#c96f4c', -10.1, 0.75, -5.1); G.bij(blok(1.3, 1.1, 0.35, 0.05), '#c96f4c', -10.1, 0.75, -3.3);
    G.bij(blok(1.6, 0.18, 2.4, 0.06), '#005eaa', -10.1, 1.36, -4.2);
    const schuif = new Bak().bij(blok(0.12, 0.8, 1.1, 0.03), '#e0a530').mesh(GLANS); schuif.position.set(-9.35, 0.7, -4.2); scene.add(schuif);

    /* laboratorium aan het eind */
    const LX = 9.3, LZ = 4.2;
    G.bij(blok(2, 1.7, 2.3, 0.1), '#ffffff', LX, 0.85, LZ); G.bij(blok(2.2, 0.2, 2.5, 0.08), '#005eaa', LX, 1.78, LZ);
    G.bij(blok(0.1, 0.9, 1.3, 0.03), '#25405c', LX - 1, 0.45, LZ); M.bij(blok(1.2, 0.55, 0.08, 0.03), '#8fd3f5', LX, 1.05, LZ + 1.15);
    { const k = [[0.05, 0.95], [0.14, 0.9], [0.14, 0.55], [0.42, 0.05], [0.38, 0], [0, 0]].map(a => new T.Vector2(...a));
      const f = new T.Mesh(new T.LatheGeometry(k, 20), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0.05, side: T.DoubleSide }));
      f.position.set(LX + 0.35, 1.9, LZ); scene.add(f); G.bij(new T.ConeGeometry(0.33, 0.45, 20), '#3fb9ee', LX + 0.35, 2.14, LZ); }
    const lampMat = new T.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4 });
    const lamp = new T.Mesh(bol(0.2), lampMat); lamp.position.set(LX - 0.6, 2.12, LZ + 0.6); scene.add(lamp); let lampTijd = 0;

    /* drinkwaterkelder: half onder de grond, met een raam waardoor je de voorraad ziet */
    const TX = 11.4, TZ = 0.35, KB = 3.1, KH = 1.25;
    G.bij(blok(KB + 0.5, 0.16, 2.6, 0.05), '#cfc8b8', TX, 0.08, TZ).bij(blok(KB + 0.2, KH, 0.16, 0.04), '#e9e4d8', TX, KH / 2 + 0.1, TZ - 1.05);
    for (const x of [-1, 1]) G.bij(blok(0.2, KH + 0.1, 2.25, 0.05), '#e9e4d8', TX + x * (KB / 2 + 0.05), KH / 2 + 0.1, TZ);
    G.bij(blok(KB + 0.5, 0.2, 1.75, 0.08), '#e9e4d8', TX, KH + 0.24, TZ - 0.32).bij(blok(KB + 0.3, 0.14, 1.55, 0.06), '#7db648', TX, KH + 0.38, TZ - 0.32);
    for (const x of [-1, 0.9]) G.bij(cil(0.07, 0.07, 0.35, 10), '#d5dbe2', TX + x, KH + 0.55, TZ - 0.5).bij(bol(0.12, 10), '#d5dbe2', TX + x, KH + 0.74, TZ - 0.5);
    for (const y of [0.35, 0.65, 0.95, 1.2]) M.bij(blok(0.2, 0.035, 0.03, 0.01), '#005eaa', TX + KB / 2 - 0.2, y, TZ + 1.09);
    const vat = new T.Mesh(blok(KB - 0.1, 1, 2, 0.01), new T.MeshStandardMaterial({ color: kleur('#2aa9ec'), roughness: 0.08, emissive: kleur('#0b6fb5'), emissiveIntensity: 0.4 })); scene.add(vat);
    const glas = new T.Mesh(blok(KB - 0.02, KH, 0.05, 0.01), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.03, depthWrite: false })); glas.position.set(TX, KH / 2 + 0.14, TZ + 1.06); scene.add(glas);
    vlekken.push([TX, TZ + 0.2, 2.5]);
    /* leidingen */
    const buis = (pts, r, hex, y) => pts.forEach(([x, z], i) => { M.bij(bol(r * 1.25, 12), hex, x, y, z); if (!i) return; const [a, b] = pts[i - 1], l = Math.hypot(x - a, z - b); M.bij(cil(r, r, l, 12), hex, (x + a) / 2, y, (z + b) / 2, { r: Math.abs(x - a) > Math.abs(z - b) ? [0, 0, PI / 2] : [PI / 2, 0, 0] });
      for (let k = 0.6; k < l; k += 0.9) M.bij(cil(r * 1.3, r * 1.3, 0.05, 12), '#dfe7ef', a + (x - a) * k / l, y, b + (z - b) * k / l, { r: Math.abs(x - a) > Math.abs(z - b) ? [0, 0, PI / 2] : [PI / 2, 0, 0] }); });
    buis([[10.35, 3.5], [10.6, 3.5], [10.6, 1.5]], 0.13, '#5b7fa3', 0.2);
    buis([[11, 1.5], [11, 6.35], [10.75, 6.35]], 0.15, '#5b7fa3', 0.2);
    const TRANSPORT = [[10.4, 7.05], [13.1, 7.05], [13.1, -1.6]], NET = [TRANSPORT, [[13.1, -1.6], [8, -1.6]], [[11.1, -1.6], [11.1, -4.2], [8.2, -4.2]], [[11.1, -4.2], [13, -4.2]], [[13.1, 5.9], [12.45, 5.9]]];
    NET.forEach((p, i) => buis(p, i ? 0.075 : 0.16, i ? '#58a6e8' : '#005eaa', i ? 0.1 : 0.2));
    const LEKPLEK = [[13.1, 2.6], [11.7, 7.05], [8.5, -1.6]];
    const KN = 44, kralen = new T.InstancedMesh(bol(1, 10), new T.MeshStandardMaterial({ color: kleur('#bfeaff'), emissive: kleur('#4cc3ff'), emissiveIntensity: 0.9, roughness: 0.2 }), KN); kralen.frustumCulled = false; scene.add(kralen);
    const routes = NET.map(p => { let l = 0; const s = p.slice(1).map(([x, z], i) => { const [a, b] = p[i], d = Math.hypot(x - a, z - b), o = { a, b, x, z, d, van: l }; l += d; return o; }); return { s, l }; });
    const kraalRoute = Array.from({ length: KN }, (_, i) => i < 20 ? 0 : i < 28 ? 1 : i < 36 ? 2 : i < 40 ? 3 : 4); let stroom = 0;
    /* pompstation */
    const PX = 9.45, PZ = 6.45, pompen = [];
    G.bij(blok(2.7, 0.14, 1.25, 0.05), '#cfc8b8', PX, 0.07, PZ); buis([[PX - 1.15, PZ + 0.45], [PX + 1.15, PZ + 0.45], [10.4, 7.05]].slice(0, 2), 0.09, '#005eaa', 0.32); M.bij(cil(0.1, 0.1, 0.35, 10), '#005eaa', 10.45, 0.28, 6.98, { r: [0, 0, PI / 2] });
    vlekken.push([PX, PZ, 1.6]);
    for (let i = 0; i < 4; i++) { const g = new T.Group(), x = PX - 0.95 + i * 0.63; g.position.set(x, 0.14, PZ);
      g.add(new Bak().bij(blok(0.4, 0.12, 0.8, 0.03), '#3a4654').bij(cil(0.2, 0.2, 0.42, 18), '#1c7cc4', 0, 0.3, -0.14, { r: [PI / 2, 0, 0] }).bij(cil(0.24, 0.24, 0.16, 18), '#e8edf3', 0, 0.3, 0.2, { r: [PI / 2, 0, 0] }).bij(cil(0.07, 0.07, 0.3, 10), '#005eaa', 0, 0.3, 0.38, { r: [PI / 2, 0, 0] }).mesh(GLANS));
      const fan = new Bak(); for (let k = 0; k < 4; k++) fan.bij(blok(0.05, 0.36, 0.03, 0.01), '#f7a81b', 0, 0, 0, { r: [0, 0, k * PI / 4] }); const f = fan.mesh(GLANS); f.position.set(0, 0.3, 0.3); g.add(f);
      const lm = new T.MeshStandardMaterial({ color: 0xffffff }), l = new T.Mesh(bol(0.075, 10), lm); l.position.set(0, 0.56, -0.14); g.add(l); scene.add(g); pompen.push({ g, f, lm, v: 0 }); }

    /* stadje */
    const ramen = new Bak(), gevels = ['#b5533c', '#d98b4a', '#e9d9b6', '#7f3f33', '#5d7f8c', '#d9b04f', '#c46a5a', '#f0ece2'];
    function huis(x, z, i, r = 0, G_ = G, ramen_ = ramen) {
      const b = 1.05, h = 1.25 + (i * 37 % 5) * 0.13, k = gevels[i % gevels.length], cs = Math.cos(r), sn = Math.sin(r);
      const zet = (bak, g, c, lx, y, lz, o = {}) => bak.bij(g, c, x + lx * cs + lz * sn, y, z - lx * sn + lz * cs, { r: [0, r, 0], s: o.s });
      zet(G_, blok(b, h, 1.3, 0.03), k, 0, h / 2, 0); if (G_ === G) vlekken.push([x, z + 0.15, 1.15]);
      const dak = new T.Shape(); dak.moveTo(-b / 2 - 0.03, 0); dak.lineTo(b / 2 + 0.03, 0); dak.lineTo(0, 0.68); dak.closePath();
      const dg = new T.ExtrudeGeometry(dak, { depth: 1.2, bevelEnabled: false }); dg.translate(0, 0, -0.68); zet(G_, dg, i % 2 ? '#a8472f' : '#4d5560', 0, h, 0);
      [[1.05, 0.2], [0.78, 0.4], [0.5, 0.6], [0.24, 0.8]].forEach(([w, t]) => zet(G_, blok(w, 0.22, 0.14, 0.02), k, 0, h - 0.1 + t, 0.62));
      zet(G_, blok(0.24, 0.07, 0.2, 0.02), '#fff', 0, h + 0.83, 0.62);
      zet(G_, blok(0.26, 0.55, 0.06, 0.02), i % 3 ? '#1f4d3a' : '#25405c', -0.25, 0.28, 0.67);
      for (const [lx, y, w] of [[0.22, 0.42, 0.34], [-0.24, h - 0.28, 0.24], [0.24, h - 0.28, 0.24], [0, h + 0.22, 0.2]]) {
        zet(G_, blok(w + 0.08, 0.38, 0.05, 0.01), '#fff', lx, y, 0.665); zet(ramen_, blok(w, 0.3, 0.05, 0.01), '#fff', lx, y, 0.685); }
      zet(G_, blok(0.16, 0.4, 0.16, 0.02), '#8a4a38', 0.3, h + 0.5, -0.3);
    }
    let hi = 0;
    for (const x of [8.9, 10.05, 11.2, 12.35]) huis(x, -5.6, hi++);
    for (const x of [8.7, 9.85]) huis(x, -2.9, hi++); huis(12.3, -2.9, hi++); huis(8.75, -0.2, hi++);
    huis(12.15, 4.15, 2);
    /* de kraan bij de woning */
    const KX = 11.95, KZ = 5.9;
    M.bij(cil(0.11, 0.13, 1.15, 14), '#dfe7ef', KX + 0.42, 0.6, KZ).bij(new T.TorusGeometry(0.28, 0.1, 12, 20, PI), '#dfe7ef', KX + 0.14, 1.15, KZ).bij(cil(0.13, 0.11, 0.2, 14), '#dfe7ef', KX - 0.14, 1.07, KZ).bij(cil(0.05, 0.05, 0.22, 8), '#dfe7ef', KX + 0.42, 1.3, KZ).bij(blok(0.5, 0.09, 0.12, 0.03), '#005eaa', KX + 0.42, 1.42, KZ);
    G.bij(blok(1.15, 0.07, 0.8, 0.03), '#cfc8b8', KX + 0.08, 0.035, KZ);
    const bakje = new T.Mesh(new T.CylinderGeometry(0.29, 0.23, 0.5, 24, 1, true), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, roughness: 0.03, side: T.DoubleSide, depthWrite: false })); bakje.position.set(KX - 0.14, 0.32, KZ); scene.add(bakje);
    const waterMat = new T.MeshStandardMaterial({ color: kleur('#35b4f3'), roughness: 0.08, emissive: kleur('#0b6fb5'), emissiveIntensity: 0.3 });
    const inGlas = new T.Mesh(cil(0.26, 0.22, 0.4, 24), waterMat); inGlas.position.set(KX - 0.14, 0.28, KZ); scene.add(inGlas);
    const straaltje = new T.Mesh(cil(0.07, 0.055, 0.56, 14), waterMat); straaltje.position.set(KX - 0.14, 0.72, KZ); scene.add(straaltje);
    vlekken.push([KX + 0.1, KZ, 0.8]);
    const raamMat = new T.MeshStandardMaterial({ color: kleur('#9cc7de'), roughness: 0.15, emissive: kleur('#ffc65a'), emissiveIntensity: 0 });
    scene.add(new T.Mesh(ramen.geo(), raamMat));
    G.bij(blok(5.2, 0.03, 0.9, 0.01), '#d9cdb8', 10.6, 0.02, -4.2).bij(blok(0.8, 0.03, 2.8, 0.01), '#d9cdb8', 11.1, 0.021, -2.9).bij(blok(5.4, 0.03, 0.6, 0.01), '#d9cdb8', 10.6, 0.02, -1.55);
    G.bij(blok(15.6, 0.03, 0.55, 0.01), '#e3d6b4', 0.1, 0.02, 6.75);
    for (const [x, z] of [[-5.5, 6.35], [-1.9, 6.35], [1.9, 6.35], [5.7, 6.35], [8.1, -3.75], [10.7, -3.75], [13, 0.9 - 2.9]]) { G.bij(cil(0.03, 0.045, 1.05, 8), '#37424f', x, 0.52, z).bij(bol(0.05, 8), '#37424f', x, 1.24, z); lampen.push([x, 1.13, z]); }

    /* dak van het laboratorium: zonnepanelen, luchtkokers en een deur met luifel */
    for (let i = 0; i < 3; i++) M.bij(blok(0.5, 0.05, 0.62, 0.01), '#17395c', LX - 0.62 + i * 0.6, 1.98, LZ - 0.72, { r: [0.42, 0, 0] });
    G.bij(blok(0.32, 0.26, 0.32, 0.03), '#e8edf3', LX + 0.78, 2, LZ + 0.75).bij(blok(2.24, 0.1, 0.05, 0.01), '#5ea42f', LX, 1.6, LZ + 1.17);
    /* gras en luiken op de kelder */
    for (let i = 0; i < 40; i++) W.bij(new T.ConeGeometry(0.03, 0.16, 3), i % 2 ? '#86bf4c' : '#5c9636', TX - 1.45 + rnd() * 2.9, KH + 0.52, TZ - 0.95 + rnd() * 1.25);
    G.bij(blok(0.6, 0.07, 0.5, 0.02), '#8d9aa6', TX - 0.05, KH + 0.47, TZ - 0.4);
    /* kerktoren achter de huizen */
    G.bij(blok(0.72, 2.3, 0.62, 0.03), '#b5654a', 10.6, 1.15, -6.85).bij(blok(0.84, 0.12, 0.74, 0.03), '#f3ead9', 10.6, 2.32, -6.85).bij(new T.ConeGeometry(0.5, 0.85, 4), '#4d5560', 10.6, 2.8, -6.85, { r: [0, PI / 4, 0] }).bij(cil(0.17, 0.17, 0.05, 20), '#ffffff', 10.6, 1.95, -6.53, { r: [PI / 2, 0, 0] })
      .bij(blok(0.025, 0.13, 0.03, 0.005), '#16202c', 10.6, 2, -6.5).bij(blok(0.09, 0.025, 0.03, 0.005), '#16202c', 10.64, 1.95, -6.5);
    /* steiger in het meer */
    for (let i = 0; i < 9; i++) G.bij(blok(0.15, 0.05, 0.55, 0.01), i % 2 ? '#b98a57' : '#a87a49', -8.55 - i * 0.17, -0.12, 3.55); for (const x of [-9, -9.9]) for (const z of [3.3, 3.8]) G.bij(cil(0.045, 0.045, 0.7, 7), '#7b5638', x, -0.2, z);
    /* hagen en bankjes */
    for (const [x, z, b] of [[10.6, -3.55, 1.1], [9.3, -0.95, 0.9], [13.05, 3.35, 0.4]]) W.bij(blok(b, 0.24, 0.2, 0.05), '#4f8f35', x, 0.12, z);
    for (const x of [-3.7, 0.4, 4.1]) G.bij(blok(0.55, 0.05, 0.18, 0.02), '#a87a49', x, 0.2, 7.15).bij(blok(0.06, 0.2, 0.14, 0.01), '#37424f', x - 0.2, 0.1, 7.15).bij(blok(0.06, 0.2, 0.14, 0.01), '#37424f', x + 0.2, 0.1, 7.15);

    /* molen */
    const MX = -6.6, MZ = -6.35;
    G.bij(cil(0.42, 0.72, 1.7, 8), '#7a4a35', MX, 0.85, MZ).bij(cil(0.78, 0.8, 0.16, 8), '#f3ead9', MX, 0.6, MZ).bij(bol(0.46, 12), '#3b4046', MX, 1.75, MZ, { s: [1, 0.8, 1] });
    const wiek = new Bak().bij(cil(0.09, 0.09, 0.3, 10), '#3b4046', 0, 0, -0.1, { r: [PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2, c = Math.cos(a), s = Math.sin(a);
      wiek.bij(blok(0.07, 1.35, 0.06, 0.01), '#f3ead9', -s * 0.7, c * 0.7, 0, { r: [0, 0, a] }).bij(blok(0.24, 0.95, 0.03, 0.01), '#fff8ea', -s * 0.86 + c * 0.15, c * 0.86 + s * 0.15, 0, { r: [0, 0, a] }); }
    const wieken = wiek.mesh(); wieken.position.set(MX, 1.75, MZ + 0.55); scene.add(wieken);

    /* bomen, struiken, bloemen */
    const vrij = (x, z, m) => { for (let i = 0; i <= N; i += 3) { const p = wand[i][0]; if (Math.hypot(p.x - x, p.z - z) < m) return false; } return PLEKKEN.every(p => Math.abs(p.x - x) > 1.55 || Math.abs(p.z - z) > 1.75); };
    function boom(x, z, s, A = W) {
      if (A === W) vlekken.push([x, z, 0.75 * s]);
      if (rnd() < 0.35) { A.bij(cil(0.07 * s, 0.1 * s, 0.4 * s, 7), '#7b5638', x, 0.2 * s, z);
        [[0.52, 0.7, 0.55], [0.44, 0.62, 0.88], [0.34, 0.55, 1.2], [0.2, 0.42, 1.5]].forEach(([r, h, y], i) => A.bij(new T.ConeGeometry(r * s, h * s, 12), ['#33703f', '#3c8049', '#489256', '#58a565'][i], x, y * s, z)); }
      else { const k = [['#4c8f38', '#62a946', '#7cc058'], ['#5b9c37', '#76b647', '#93cc5a'], ['#3f8245', '#549a52', '#6db365']][Math.floor(rnd() * 3)]; A.bij(cil(0.07 * s, 0.12 * s, 0.75 * s, 7), '#7b5638', x, 0.35 * s, z);
        [[0, 0.98, 0, 0.5, 0], [0.33, 0.84, 0.1, 0.34, 0], [-0.32, 0.86, 0.06, 0.34, 0], [0.05, 0.84, 0.32, 0.33, 1], [0.16, 1.24, 0.1, 0.34, 1], [-0.18, 1.18, 0.16, 0.3, 2], [0.02, 1.42, 0.02, 0.23, 2]].forEach(([a, y, c, r, i]) => A.bij(knoest(r * s, 2), k[i], x + a * s, y * s, z + c * s)); } }
    let bomen = 0; for (let i = 0; i < 900 && bomen < 34; i++) { const x = -7.4 + rnd() * 15, z = -7 + rnd() * 14, achter = z < -5.6;
      if (vrij(x, z, 1.4) && Math.hypot(x - MX, z - MZ) > 1.5 && (z < 6.1 && z > -6.9) && (achter || Math.abs(x) > 5.6 || rnd() < 0.12)) { boom(x, z, (achter ? 1 : 0.62) * (0.8 + rnd() * 0.4)); bomen++; } }
    [[7.4, -6.7], [7.4, 1.9], [7.3, -1.4]].forEach(([x, z]) => boom(x, z, 0.75));
    for (let i = 0; i < 700; i++) { const x = -7.5 + rnd() * 15.5, z = -7.1 + rnd() * 14.2; if (!vrij(x, z, 1) || Math.abs(z - 6.75) < 0.35) continue;
      if (i % 4) W.bij(new T.ConeGeometry(0.035, 0.18 + rnd() * 0.14, 3), ['#6aa63c', '#86bf4c', '#5c9636'][i % 3], x, 0.09, z, { r: [0, i, 0] }); else W.bij(cil(0.012, 0.012, 0.14, 3), '#5c9636', x, 0.07, z).bij(bol(0.05, 6), ['#ff6b6b', '#ffd34d', '#ffffff', '#c58bf2'][i % 4], x, 0.12, z); }
    /* schapen */
    [[-1.9, -2.2], [-2.7, -1.95], [1.4, 2.1], [6.2, -6.5], [-6.9, 0.2]].forEach(([x, z], i) => { const s = new Bak().bij(knoest(0.25, 2), '#fdfaf3', 0, 0.32, 0, { s: [1.25, 1, 1] }).bij(bol(0.12, 10), '#3a3532', 0.32, 0.4, 0.04);
      for (const [a, b] of [[-0.15, 0.1], [0.15, 0.1], [-0.15, -0.1], [0.15, -0.1]]) s.bij(cil(0.03, 0.03, 0.2, 5), '#3a3532', a, 0.1, b);
      const m = s.mesh(); m.position.set(x, 0, z); m.rotation.y = i * 2; scene.add(m); beweeg.push(t => { m.rotation.z = Math.max(0, Math.sin(t * 0.7 + i * 2)) * -0.12; m.position.y = Math.max(0, Math.sin(t * 5 + i)) * 0.05 * (Math.sin(t * 0.4 + i * 3) > 0.8 ? 1 : 0); }); });
    /* duinen met helmgras */
    const duin = (x, z, b, h, d) => { G.bij(bol(1, 20), '#dcc186', x, -0.05, z, { s: [b, h, d] });
      for (let i = 0; i < 26; i++) { const a = rnd() * 2 * PI, q = Math.sqrt(rnd()) * 0.8, u = Math.cos(a) * q, w = Math.sin(a) * q, y = h * Math.sqrt(1 - u * u - w * w) - 0.05;
        for (let k = 0; k < 3; k++) W.bij(new T.ConeGeometry(0.022, 0.3 + rnd() * 0.14, 3), ['#8fa65a', '#a9b56a', '#7a9450'][k], x + u * b + (k - 1) * 0.045, y + 0.12, z + w * d, { r: [0, 0, (1 - k) * 0.28] }); } };
    [[-4.1, -6.95, 1.5, 0.75, 0.42], [-1.6, -7, 1.9, 1.05, 0.4], [1.5, -6.95, 1.6, 0.8, 0.42], [4.3, -7, 1.9, 1.1, 0.4], [-7.35, 6.5, 0.6, 0.42, 0.7], [-7.5, 1.2, 0.5, 0.36, 0.9], [-7.45, -1.9, 0.5, 0.4, 0.8]].forEach(a => duin(...a));
    /* bollenveld langs het pad */
    ['#f39400', '#a91e5a', '#ffd34d', '#ffffff', '#ea574b'].forEach((k, v) => { for (let i = 0; i < 60; i++) { const x = -4.4 + v * 2.3 + (i % 20) * 0.105, z = 5.9 + Math.floor(i / 20) * 0.14 + (i % 2) * 0.03;
      W.bij(cil(0.011, 0.011, 0.17, 3), '#4f8f35', x, 0.085, z).bij(bol(0.043, 6), k, x, 0.2, z, { s: [1, 1.3, 1] }); } });
    /* windmolens */
    [[6.2, -6.9, 2.05], [-3, -7, 1.8]].forEach(([x, z, h], n) => { G.bij(cil(0.035, 0.07, h, 10), '#f7f7f7', x, h / 2, z).bij(blok(0.13, 0.13, 0.3, 0.04), '#ffffff', x, h, z + 0.05);
      const w = new Bak().bij(bol(0.075, 10), '#ffffff', 0, 0, 0); for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3; w.bij(blok(0.06, 0.72, 0.02, 0.008), '#ffffff', -Math.sin(a) * 0.38, Math.cos(a) * 0.38, 0, { r: [0, 0, a] }); }
      const m = w.mesh(); m.position.set(x, h, z + 0.24); scene.add(m); beweeg.push((t, w) => { m.rotation.z = -t * (1.1 + n * 0.2) - w.storm * t * 0.8; }); });
    /* vlinders */
    for (let i = 0; i < 5; i++) { const g = new T.Group(), v = [-1, 1].map(k => { const m = new Bak().bij(bol(0.07, 8), ['#f39400', '#ffffff', '#ffd34d'][i % 3], 0.06, 0, 0, { s: [1, 0.1, 0.8] }).mesh(null, false); m.scale.x = k; g.add(m); return [m, k]; });
      scene.add(g); beweeg.push((t, w) => { g.visible = w.storm < 0.3; const a = t * 0.35 + i * 1.9; g.position.set(-3 + i * 2.2 + Math.sin(a) * 1.3, 0.55 + Math.sin(a * 3.1) * 0.18, 5.9 + Math.cos(a * 1.4) * 0.45); g.rotation.y = a * 2; v.forEach(([m, k]) => { m.rotation.z = k * (0.2 + Math.abs(Math.sin(t * 11 + i)) * 0.9); }); }); }
    /* riet, waterlelies */
    for (let i = 0; i < 90; i++) { const z = -7.2 + rnd() * 14.4; if (z < -1) continue; const x = kust(z) - 0.35 - rnd() * 0.6, h = 0.55 + rnd() * 0.5, r = [0, 0, (rnd() - 0.5) * 0.25];
      W.bij(cil(0.018, 0.028, h, 4), '#7fa04a', x, h / 2 - 0.45, z, { r }); if (i % 3 === 0) G.bij(cil(0.045, 0.045, 0.2, 7), '#7a4f2c', x - r[2] * h * 0.4, h - 0.45, z, { r }); }
    /* bootje, eenden en vissen */
    const boot = new Bak().bij(bol(0.6, 16), '#d94f3d', 0, 0.02, 0, { s: [1.25, 0.42, 0.55] }).bij(blok(1.1, 0.06, 0.45, 0.02), '#e8c48c', 0, 0.17, 0).bij(cil(0.035, 0.035, 1.9, 6), '#7b5638', 0, 1.05, 0);
    { const z = new T.Shape(); z.moveTo(0, 0); z.lineTo(0.8, 0.05); z.lineTo(0, 1.4); z.closePath(); const v = new T.Shape(); v.moveTo(0, 0); v.lineTo(-0.5, 0.05); v.lineTo(0, 1.15); v.closePath();
      const o = { depth: 0.03, bevelEnabled: false }; boot.bij(new T.ExtrudeGeometry(z, o), '#ffffff', 0.06, 0.45, 0).bij(new T.ExtrudeGeometry(v, o), '#ffd34d', -0.06, 0.45, 0); }
    const bootM = boot.mesh(); scene.add(bootM);
    beweeg.push((t, w) => { bootM.position.set(-11.3 + Math.sin(t * 0.13) * 0.8, -0.36 + Math.sin(t * 1.3) * (0.04 + w.ruw * 0.12), 1.3 + Math.cos(t * 0.13) * 1.6); bootM.rotation.set(Math.sin(t * 1.1) * (0.05 + w.ruw * 0.2), PI / 2 - t * 0.13, Math.sin(t * 1.5) * (0.04 + w.ruw * 0.15)); });
    for (let i = 0; i < 3; i++) { const e = new Bak().bij(bol(0.16, 10), i ? '#a9825a' : '#e8e4da', 0, 0, 0, { s: [1.4, 0.8, 1] }).bij(bol(0.09, 10), i ? '#8d6a46' : '#1f7a4d', 0.2, 0.16, 0).bij(new T.ConeGeometry(0.04, 0.12, 6), '#f0a22e', 0.32, 0.15, 0, { r: [0, 0, -PI / 2] }).mesh(); scene.add(e);
      beweeg.push(t => { const a = t * 0.18 - i * 0.28; e.position.set(-9.7 + Math.cos(a) * 0.6, -0.33 + Math.sin(t * 2 + i) * 0.02, 5 + Math.sin(a) * 1.4); e.rotation.y = -a - PI / 2; }); }
    for (let i = 0; i < 4; i++) { const v = new Bak().bij(bol(0.17, 10), ['#f28b3c', '#e8e6de'][i % 2], 0, 0, 0, { s: [1.6, 0.7, 0.5] }).bij(new T.ConeGeometry(0.13, 0.2, 5), ['#e06f22', '#c9c5b8'][i % 2], -0.33, 0, 0, { r: [0, 0, -PI / 2], s: [1, 1, 0.4] }).mesh(); scene.add(v);
      beweeg.push(t => { const f = (t * 0.17 + i * 0.27) % 1, sprong = f < 0.16 ? f / 0.16 : -1; v.visible = sprong >= 0; const z0 = [6.2, 0.4, 3.8, 2.2][i], x0 = [-11.5, -10.6, -12, -12.8][i];
        v.position.set(x0 + sprong * 1.3, -0.55 + Math.sin(sprong * PI) * 0.85, z0); v.rotation.z = (0.5 - sprong) * 2; }); }
    /* wandelaars en een fietser op het pad */
    ['#e5484d', '#005eaa', '#f0a22e', '#7a4fd0'].forEach((k, i) => { const fiets = i === 3, p = new Bak(); p.bij(cil(0.075, 0.1, 0.3, 10), k, 0, fiets ? 0.42 : 0.3, 0).bij(bol(0.09, 12), '#f2c9a0', 0, fiets ? 0.66 : 0.54, 0).bij(bol(0.094, 12), ['#5a3a22', '#e8c25a', '#2c2520', '#8a4a26'][i], -0.015, fiets ? 0.69 : 0.57, 0, { s: [1, 0.8, 1] });
      if (fiets) p.bij(new T.TorusGeometry(0.14, 0.018, 6, 18), '#22282f', -0.2, 0.15, 0).bij(new T.TorusGeometry(0.14, 0.018, 6, 18), '#22282f', 0.2, 0.15, 0).bij(cil(0.018, 0.018, 0.4, 6), '#5ea42f', 0, 0.24, 0, { r: [0, 0, 1.3] }); else p.bij(cil(0.05, 0.05, 0.18, 8), '#3b4757', 0, 0.09, 0);
      const m = p.mesh(); scene.add(m); beweeg.push((t, w) => { const L = 14.6, f = (t * (fiets ? 1.5 : 0.35 + i * 0.07) + i * 9) % (2 * L), heen = f < L; m.position.set(-7 + (heen ? f : 2 * L - f), Math.abs(Math.sin(t * (fiets ? 3 : 7) + i)) * 0.03 + 0.03, 6.66 + (i % 2) * 0.18); m.rotation.y = heen ? 0 : PI; m.visible = w.storm < 0.5 || fiets; }); });
    /* meeuwen */
    for (let i = 0; i < 4; i++) { const g = new T.Group(), v = new T.BufferGeometry(); v.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.07, 0, 0, 0.09, 0.42, 0.05, -0.02], 3)); v.computeVertexNormals(); const mt = new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide, emissive: 0x777777 }), a = new T.Mesh(v, mt), b = new T.Mesh(v, mt); b.scale.x = -1; a.castShadow = b.castShadow = true; g.add(a, b); scene.add(g);
      beweeg.push(t => { const h = t * 0.32 + i * 1.7, R = 2.2 + i * 0.7; g.position.set(-9 + Math.cos(h) * R * 1.4, 3 + i * 0.3 + Math.sin(t * 0.6 + i) * 0.3, -1 + Math.sin(h) * R); g.rotation.y = -h; const f = Math.sin(t * 7 + i * 2) * (Math.sin(t * 0.5 + i) > 0 ? 0.55 : 0.1); a.rotation.z = f; b.rotation.z = -f; }); }
    /* olietanker */
    const tanker = new Bak().bij(blok(0.85, 0.45, 2.7, 0.12), '#7b1f24', 0, 0.02, 0).bij(blok(0.75, 0.12, 2.5, 0.04), '#3a4654', 0, 0.28, 0).bij(blok(0.6, 0.55, 0.5, 0.06), '#f4f1ea', 0, 0.58, 0.85).bij(cil(0.11, 0.13, 0.4, 12), '#e07b39', 0, 1, 0.9); for (const z of [-0.8, -0.25, 0.3]) tanker.bij(cil(0.2, 0.2, 0.2, 16), '#c9d2da', 0, 0.4, z);
    const tankerM = tanker.mesh(); scene.add(tankerM);
    beweeg.push((t, w) => { tankerM.visible = w.tanker > 0.01; tankerM.scale.setScalar(Math.max(0.01, w.tanker)); tankerM.position.set(-11.9, -0.4 + Math.sin(t * 1.2) * 0.04, 8 - w.tanker * 2.6); tankerM.rotation.set(0, 0.25, Math.sin(t) * 0.03 + 0.12 * w.tanker); });

    /* bekken: een dijk om een stuk rustig water */
    const bekken = new T.Group(); scene.add(bekken);
    { const vorm = (x0, z0, x1, z1, r, S) => { const s = new S(); s.moveTo(x0 + r, z0); s.lineTo(x1 - r, z0); s.quadraticCurveTo(x1, z0, x1, z0 + r); s.lineTo(x1, z1 - r); s.quadraticCurveTo(x1, z1, x1 - r, z1); s.lineTo(x0 + r, z1); s.quadraticCurveTo(x0, z1, x0, z1 - r); s.lineTo(x0, z0 + r); s.quadraticCurveTo(x0, z0, x0 + r, z0); return s; };
      const b = new Bak(), ring = (uit, h, y, hex, bev) => { const s = vorm(-13.7 - uit, -7.25, -8.95 + uit * 0.3, -1.35 + uit, 0.9, T.Shape); s.holes.push(vorm(-13.2, -6.75, -9.45, -1.85, 0.6, T.Path)); const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }); g.rotateX(PI / 2); b.bij(g, hex, 0, y, 0); };
      ring(0.1, 0.55, 0.1, '#b9b2a2', 0); ring(-0.02, 0.28, 0.34, '#83b84c', 0.06);
      for (let i = 0; i < 46; i++) b.bij(knoest(0.13 + rnd() * 0.08, 0), i % 2 ? '#9d978a' : '#c4bdad', -13.5 + (i % 23) * 0.2, -0.32 + rnd() * 0.12, -1.22 + rnd() * 0.12);
      for (let i = 0; i < 4; i++) b.bij(blok(0.09, 0.13, 0.05, 0.01), i % 2 ? '#dc2f2f' : '#ffffff', -13.1, -0.1 + i * 0.13, -4.3);
      // inlaat op waterhoogte: betonnen bak in de dijk met een donkere opening, de schuif zakt ervoor
      b.bij(blok(1.3, 1.1, 0.5, 0.03), '#d8d2c4', -11.4, -0.1, -1.38).bij(blok(0.84, 0.6, 0.04, 0.01), '#12283a', -11.4, -0.34, -1.11);
      for (const x of [-11.93, -10.87]) b.bij(blok(0.2, 1.2, 0.34, 0.03), '#f4f1ea', x, -0.05, -1.05); b.bij(blok(1.3, 0.12, 0.4, 0.03), '#f4f1ea', -11.4, 0.58, -1.05).bij(cil(0.025, 0.025, 0.3, 8), '#8d9aa6', -11.4, 0.76, -1.03).bij(new T.TorusGeometry(0.13, 0.025, 8, 20), '#f0a22e', -11.4, 0.9, -1.03, { r: [PI / 2, 0, 0] }); bekken.add(b.mesh()); }
    const kg = new T.PlaneGeometry(4.1, 5.2, 1, 1); kg.rotateX(-PI / 2); kg.translate(-11.35, 0, -4.3); const kom = new T.Mesh(kg, new T.ShaderMaterial(KOM)); bekken.add(kom);
    const sluis = new Bak().bij(blok(0.84, 0.58, 0.09, 0.02), '#dc2f2f').bij(blok(0.84, 0.13, 0.1, 0.02), '#ffffff', 0, 0.08, 0).mesh(GLANS); sluis.position.set(-11.4, -0.26, -1.01); bekken.add(sluis); let bekkenPeil = 0.7, bekkenPop = 0; const komKleur = new T.Color().copy(SCHOON);

    /* wolken */
    for (let i = 0; i < 3; i++) { const w = new Bak(); [[0, 0, 0.6], [0.65, -0.1, 0.42], [-0.65, -0.08, 0.45], [0.2, 0.25, 0.42]].forEach(([x, y, r]) => w.bij(bol(r, 16), '#ffffff', x, y, 0));
      const m = w.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: 0x8899aa, emissiveIntensity: 0.35 }), false); scene.add(m); beweeg.push(t => { m.position.set(((t * 0.22 + i * 10.5) % 30) - 15, 3.9 + i * 0.35, -7.6 - i * 0.3); const r = klem(Math.min(m.position.x + 15, 15 - m.position.x) / 3, 0.01, 1); m.scale.setScalar(r); }); }

    const stil = G.mesh(); scene.add(stil, M.mesh(GLANS), W.mesh(WIND));
    /* zachte schaduw onder alles wat op het gras staat */
    const zacht = (binnen, buiten) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, binnen); g.addColorStop(0.45, binnen); g.addColorStop(1, buiten); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
    { const m = new T.Mesh(new T.PlaneGeometry(37, 24), new T.MeshBasicMaterial({ map: zacht('rgba(11,52,80,.55)', 'rgba(11,52,80,0)'), transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(0, -3.6, 1.2); m.renderOrder = -1; scene.add(m); }   // schaduw onder de hele wereld
    const vlekMat = new T.MeshBasicMaterial({ map: zacht('rgba(20,45,10,1)', 'rgba(20,45,10,0)'), transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const vlekG = new T.PlaneGeometry(2, 2); vlekG.rotateX(-PI / 2);
    PLEKKEN.forEach(p => vlekken.push([p.x, p.z, 2])); const vm = new T.InstancedMesh(vlekG, vlekMat, vlekken.length); vlekken.forEach(([x, z, r], i) => vm.setMatrixAt(i, new T.Matrix4().makeScale(r, 1, r).setPosition(x, 0.012, z))); scene.add(vm);
    /* lantaarns */
    const gloedTex = zacht('rgba(255,170,80,.42)', 'rgba(255,180,80,0)'), gloedMat = new T.SpriteMaterial({ map: gloedTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const bolMat = new T.MeshStandardMaterial({ color: 0xfff4d8, emissive: kleur('#ffc65a'), emissiveIntensity: 0 });
    lampen.forEach(([x, y, z]) => { const m = new T.Mesh(bol(0.085, 10), bolMat); m.position.set(x, y, z); const g = new T.Sprite(gloedMat); g.scale.setScalar(1.7); g.position.set(x, y, z); scene.add(m, g); });

    /* ---------- Groeiende stad: extra land ten oosten van de fabriek, alleen in het vrije spel ---------- */
    const stad = new T.Group(); stad.visible = false; scene.add(stad); const OOST = 34.2, groeiers = [];
    const stadBeweeg = [], doos = (b, d, h, y, hex, A) => A.bij(blok(b, h, d, 0.02), hex, 13.3 + b / 2, y - h / 2, 0);
    { const A = new Bak(), D = new Bak(), L = new Bak(), breed = OOST - 13.3;
      const vorm = new T.Shape(); vorm.moveTo(13.3, -7.4); vorm.lineTo(OOST, -7.4); vorm.lineTo(OOST, 7.4); vorm.lineTo(13.3, 7.4); vorm.closePath();
      const lg = new T.ExtrudeGeometry(vorm, { depth: 0.22, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }); lg.rotateX(PI / 2); lg.translate(0, -0.08, 0); const land = new T.Mesh(lg, LAND); land.receiveShadow = true; stad.add(land);
      doos(breed + 0.05, 14.9, 0.3, -0.32, '#ecd9a0', A); doos(breed, 14.8, 0.75, -0.62, '#a9794f', A); doos(breed, 14.8, 0.6, -1.37, '#8a5f3f', A);
      for (let i = 0; i < 26; i++) A.bij(knoest(0.1 + rnd() * 0.13, 0), '#c5a27c', 14 + rnd() * 19.6, -0.8 - rnd() * 0.9, 7.42);
      // straten met stoep en strepen
      const WEG = '#8c939b', STOEP = '#ddd3c0';
      for (const z of [-2.05, 3.95]) { A.bij(blok(20.3, 0.03, 1.2, 0.01), STOEP, 23.8, 0.015, z).bij(blok(20.3, 0.03, 0.78, 0.01), WEG, 23.8, 0.03, z); for (let x = 14.3; x < 33.6; x += 1) A.bij(blok(0.4, 0.02, 0.05, 0.005), '#ffffff', x, 0.05, z); }
      for (const x of [20.55, 27.55]) A.bij(blok(1.2, 0.03, 13.6, 0.01), STOEP, x, 0.012, 0).bij(blok(0.78, 0.03, 13.6, 0.01), WEG, x, 0.026, 0);
      // waterleiding naar de wijken
      const leiding = [[13.1, -1.6], [13.1, -1.05], [33.6, -1.05]], stuk = (a, b, r, hex) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ew = a[1] === b[1]; L.bij(cil(r, r, l, 12), hex, (a[0] + b[0]) / 2, 0.14, (a[1] + b[1]) / 2, { r: ew ? [0, 0, PI / 2] : [PI / 2, 0, 0] }).bij(bol(r * 1.25, 12), hex, b[0], 0.14, b[1]); };
      stuk(leiding[0], leiding[1], 0.11, '#005eaa'); stuk(leiding[1], leiding[2], 0.11, '#005eaa'); for (let x = 14; x < 33.5; x += 1.2) L.bij(cil(0.145, 0.145, 0.05, 12), '#dfe7ef', x, 0.14, -1.05, { r: [0, 0, PI / 2] });
      for (const x of [14.1, 21.2, 28.2]) stuk([x, -1.05], [x, -4.6], 0.055, '#58a6e8');
      // groen langs de randen
      for (let i = 0; i < 17; i++) boom(14 + i * 1.23 + rnd() * 0.4, -6.95 + rnd() * 0.15, 0.62 + rnd() * 0.2, D); for (const [x, z] of [[19.7, -4.4], [19.75, 1], [19.7, 5.6], [21.35, 3.1], [26.75, -4.2], [26.8, -0.1], [28.4, 3.05], [33.6, 1], [33.7, -6.2], [14.1, 3.05], [14, 6.6], [33.7, 3.1]]) boom(x, z, 0.55 + rnd() * 0.15, D);
      for (let i = 0; i < 420; i++) { const x = 13.8 + rnd() * 20, z = -7.1 + rnd() * 14.2; if (Math.abs(z + 2.05) < 0.75 || Math.abs(z - 3.95) < 0.75 || Math.abs(x - 20.55) < 0.75 || Math.abs(x - 27.55) < 0.75) continue; D.bij(new T.ConeGeometry(0.035, 0.18 + rnd() * 0.12, 3), ['#6aa63c', '#86bf4c', '#5c9636'][i % 3], x, 0.09, z, { r: [0, i, 0] }); }
      for (const [x, z] of [[17.4, -2.75], [24, -2.75], [30.6, -2.75], [17.4, 3.2], [24, 3.2], [30.6, 3.2]]) A.bij(cil(0.03, 0.045, 1.05, 8), '#37424f', x, 0.52, z).bij(bol(0.085, 10), '#fff4d8', x, 1.13, z);
      stad.add(A.mesh(), D.mesh(WIND), L.mesh(GLANS)); }
    /* huizen: zes soorten, elk in één keer getekend; een kavel is zand tot er iemand komt wonen */
    const KAVELS = []; for (const [x0, z, n] of [[14.95, -3.55, 4], [14.95, 5.75, 4], [14.95, -5.75, 4], [22, -3.55, 4], [22, -5.75, 4], [28.9, 5.75, 3]]) for (let i = 0; i < n; i++) KAVELS.push([x0 + i * 1.27, z]);
    const huisSoort = Array.from({ length: 6 }, (_, k) => { const A = new Bak(), B_ = new Bak(); huis(0, 0, [0, 5, 2, 4, 1, 6][k], 0, A, B_); const n = KAVELS.filter((_, i) => i % 6 === k).length;
      return [[A.geo(), VERF], [B_.geo(), raamMat]].map(([g, m]) => { const q = new T.InstancedMesh(g, m, n); q.frustumCulled = false; q.castShadow = m === VERF; q.receiveShadow = true; stad.add(q); return q; }); });
    const kavelMesh = new T.InstancedMesh(blok(1.15, 0.05, 1.7, 0.02), new T.MeshStandardMaterial({ color: kleur('#d9c08a'), roughness: 1 }), KAVELS.length); kavelMesh.frustumCulled = false; kavelMesh.receiveShadow = true; stad.add(kavelMesh);
    const kavels = KAVELS.map(([x, z], i) => { kavelMesh.setMatrixAt(i, new T.Matrix4().setPosition(x, 0.02, z)); return { x, z, pop: -1, i }; });
    const m4 = new T.Matrix4(), zetHuis = (k, p) => { const e = p <= 0 ? 0 : 1 + Math.sin(p * PI * 2.2) * 0.22 * (1 - p); m4.makeScale(p > 0 ? 1 : 0, p <= 0 ? 0 : Math.max(0.03, p < 0.25 ? p * 4 * e : e), p > 0 ? 1 : 0).setPosition(k.x, 0, k.z); huisSoort[k.i % 6].forEach(q => { q.setMatrixAt(Math.floor(k.i / 6), m4); q.instanceMatrix.needsUpdate = true; }); };
    kavels.forEach(k => zetHuis(k, 0));
    /* bijzondere gebouwen, in de volgorde van BIJZONDER in regels.js */
    const maakBijzonder = {
      school() { const b = new Bak(); b.bij(blok(4.3, 0.05, 3.5, 0.02), '#e4d9c2', 0, 0.03, 0.1).bij(blok(3.7, 1.15, 1.3, 0.05), '#c96f4c', 0, 0.6, -0.8).bij(blok(3.9, 0.14, 1.5, 0.04), '#4d5560', 0, 1.22, -0.8).bij(blok(0.9, 1.7, 0.5, 0.04), '#b5533c', 0, 0.85, -0.3).bij(blok(1.05, 0.12, 0.65, 0.04), '#4d5560', 0, 1.74, -0.3).bij(cil(0.2, 0.2, 0.06, 20), '#ffffff', 0, 1.35, -0.03, { r: [PI / 2, 0, 0] }).bij(blok(0.4, 0.6, 0.05, 0.02), '#005eaa', 0, 0.33, -0.03);
        for (const x of [-1.5, -0.85, 0.85, 1.5]) b.bij(blok(0.44, 0.5, 0.05, 0.02), '#ffffff', x, 0.72, -0.13).bij(blok(0.34, 0.4, 0.05, 0.02), '#9cc7de', x, 0.72, -0.11);
        b.bij(blok(0.9, 0.06, 0.3, 0.02), '#f39400', -1.2, 0.45, 1, { r: [0, 0, 0.6] }).bij(cil(0.03, 0.03, 0.75, 6), '#8d9aa6', -0.88, 0.38, 1.0).bij(cil(0.05, 0.05, 0.06, 8), '#e5484d', 1.2, 0.08, 0.9); ['#e5484d', '#ffd34d', '#58a6e8', '#5ea42f'].forEach((k, i) => b.bij(blok(0.32, 0.02, 0.32, 0.005), k, 0.4 + i * 0.36, 0.07, 1.25)); return { g: b.mesh(), x: 17, z: 1.15 }; },
      zwembad() { const g = new T.Group(), b = new Bak(); b.bij(blok(4.9, 0.1, 3.7, 0.04), '#efe6d2', 0, 0.05, 0).bij(blok(3.5, 0.08, 2.1, 0.04), '#ffffff', -0.3, 0.12, 0.25);
        for (const [x, z, k] of [[2, 1.1, '#e5484d'], [2, -0.1, '#f39400'], [-2.2, -1.45, '#005eaa']]) b.bij(cil(0.025, 0.025, 0.8, 6), '#f4f1ea', x, 0.45, z).bij(new T.ConeGeometry(0.42, 0.2, 10), k, x, 0.88, z);
        b.bij(blok(1.8, 0.8, 0.6, 0.04), '#58a6e8', 0.6, 0.45, -1.4).bij(blok(1.95, 0.1, 0.75, 0.03), '#ffffff', 0.6, 0.88, -1.4).bij(blok(0.3, 0.06, 1.3, 0.02), '#ffd34d', -1.5, 0.55, -0.75, { r: [0.55, 0, 0] }).bij(cil(0.03, 0.03, 0.9, 6), '#8d9aa6', -1.5, 0.45, -1.35); g.add(b.mesh());
        const w = new T.Mesh(blok(3.3, 0.05, 1.9, 0.02), new T.MeshStandardMaterial({ color: kleur('#35b4f3'), roughness: 0.06, emissive: kleur('#0b6fb5'), emissiveIntensity: 0.3 })); w.position.set(-0.3, 0.17, 0.25); g.add(w);
        const z = new Bak(); ['#ff6b6b', '#ffd34d', '#7a4fd0'].forEach((k, i) => z.bij(new T.TorusGeometry(0.15, 0.05, 8, 16), k, -1.4 + i * 1.1, 0, (i % 2) * 0.7 - 0.1, { r: [PI / 2, 0, 0] }).bij(bol(0.08, 8), '#f2c9a0', -1.4 + i * 1.1, 0.1, (i % 2) * 0.7 - 0.1)); const zm = z.mesh(); g.add(zm); stadBeweeg.push(t => { zm.position.set(Math.sin(t * 0.5) * 0.15, 0.22 + Math.sin(t * 2) * 0.02, Math.cos(t * 0.4) * 0.12); }); return { g, x: 24.05, z: 1.15 }; },
      sportveld() { const b = new Bak(); b.bij(blok(5.1, 0.05, 2.2, 0.02), '#4f9a3a', 0, 0.03, 0); for (let i = 0; i < 5; i += 2) b.bij(blok(1, 0.01, 2.1, 0.003), '#62ad48', -2 + i, 0.06, 0); for (const z of [-1, 1]) b.bij(blok(4.8, 0.012, 0.05, 0.003), '#ffffff', 0, 0.066, z); for (const x of [-2.4, 0, 2.4]) b.bij(blok(0.05, 0.012, 2, 0.003), '#ffffff', x, 0.067, 0); b.bij(new T.TorusGeometry(0.4, 0.025, 4, 24), '#ffffff', 0, 0.065, 0, { r: [PI / 2, 0, 0], s: [1, 1, 0.3] });
        for (const x of [-2.42, 2.42]) { for (const z of [-0.4, 0.4]) b.bij(cil(0.03, 0.03, 0.5, 6), '#ffffff', x, 0.28, z); b.bij(cil(0.03, 0.03, 0.8, 6), '#ffffff', x, 0.53, 0, { r: [PI / 2, 0, 0] }); }
        const g = new T.Group(); g.add(b.mesh()); const spelers = ['#e5484d', '#e5484d', '#005eaa', '#005eaa'].map(k => { const m = new Bak().bij(cil(0.07, 0.09, 0.28, 8), k, 0, 0.2, 0).bij(bol(0.08, 8), '#f2c9a0', 0, 0.42, 0).mesh(); g.add(m); return m; }), bal = new Bak().bij(bol(0.07, 10), '#ffffff').mesh(); g.add(bal);
        stadBeweeg.push(t => { const bx = Math.sin(t * 0.9) * 1.9, bz = Math.sin(t * 1.7) * 0.7; bal.position.set(bx, 0.13 + Math.abs(Math.sin(t * 3.4)) * 0.12, bz); spelers.forEach((m, i) => m.position.set(klem(bx * (0.55 + i * 0.13) + (i % 2 ? 0.5 : -0.5), -2.2, 2.2), 0.05 + Math.abs(Math.sin(t * 9 + i)) * 0.03, klem(bz * 0.6 + (i - 1.5) * 0.42, -0.9, 0.9))); }); return { g, x: 24.05, z: 5.8 }; },
      ziekenhuis() { const b = new Bak(); b.bij(blok(4.4, 0.05, 3.5, 0.02), '#e4e2da', 0, 0.03, 0.1).bij(blok(3.8, 1.5, 1.4, 0.05), '#f4f6f7', 0, 0.78, -0.75).bij(blok(1.4, 2.3, 1.5, 0.05), '#ffffff', 0.9, 1.18, -0.7).bij(blok(1.5, 0.1, 1.6, 0.03), '#005eaa', 0.9, 2.36, -0.7).bij(blok(1.2, 0.1, 0.6, 0.03), '#005eaa', -0.9, 0.66, 0.15);
        for (let i = 0; i < 3; i++) for (const y of [0.55, 1.1]) if (!(i === 1 && y < 1)) b.bij(blok(0.36, 0.32, 0.05, 0.02), '#8fd3f5', -1.6 + i * 0.6, y, -0.04); for (const y of [0.45, 0.95]) for (const x of [0.55, 1.25]) b.bij(blok(0.4, 0.3, 0.05, 0.02), '#8fd3f5', x, y, 0.06);
        for (const x of [0.7, 1.1]) b.bij(blok(0.12, 0.6, 0.06, 0.02), '#5ea42f', x, 1.75, 0.06); b.bij(blok(0.4, 0.12, 0.06, 0.02), '#5ea42f', 0.9, 1.75, 0.06); b.bij(blok(0.85, 0.36, 0.42, 0.05), '#ffffff', -1.2, 0.3, 1.1).bij(blok(0.87, 0.08, 0.44, 0.02), '#f39400', -1.2, 0.27, 1.1).bij(blok(0.1, 0.07, 0.2, 0.02), '#58a6e8', -1.2, 0.51, 1.1); for (const x of [-1.5, -0.9]) b.bij(cil(0.1, 0.1, 0.46, 10), '#22282f', x, 0.12, 1.1, { r: [PI / 2, 0, 0] }); return { g: b.mesh(), x: 31, z: 1.15 }; },
      reuzenrad() { const g = new T.Group(), b = new Bak(), w = new Bak(); b.bij(blok(4.6, 0.05, 3.6, 0.02), '#e4d9c2', 0, 0.03, 0); for (const z of [-0.45, 0.45]) for (const x of [-0.9, 0.9]) b.bij(cil(0.06, 0.08, 2.75, 8), '#005eaa', x / 2, 1.3, z, { r: [0, 0, x * 0.37] }); b.bij(blok(0.7, 0.7, 0.6, 0.03), '#f39400', 1.7, 0.4, 1).bij(new T.ConeGeometry(0.55, 0.4, 4), '#e5484d', 1.7, 0.95, 1, { r: [0, PI / 4, 0] }); g.add(b.mesh());
        for (const z of [-0.28, 0.28]) { w.bij(new T.TorusGeometry(1.9, 0.045, 8, 48), '#ffffff', 0, 0, z); for (let i = 0; i < 4; i++) w.bij(cil(0.025, 0.025, 3.8, 6), '#dfe7ef', 0, 0, z, { r: [0, 0, i * PI / 4] }); } w.bij(cil(0.14, 0.14, 0.9, 14), '#f39400', 0, 0, 0, { r: [PI / 2, 0, 0] }); const wm = w.mesh(); wm.position.y = 2.5; g.add(wm);
        const bak = Array.from({ length: 8 }, (_, i) => { const m = new Bak().bij(blok(0.42, 0.3, 0.42, 0.06), ['#e5484d', '#ffd34d', '#58a6e8', '#5ea42f'][i % 4], 0, -0.3, 0).bij(blok(0.48, 0.05, 0.48, 0.02), '#ffffff', 0, 0, 0).mesh(); g.add(m); return m; });
        stadBeweeg.push(t => { const a = t * 0.25; wm.rotation.z = a; bak.forEach((m, i) => m.position.set(Math.cos(a + i * PI / 4) * 1.9, 2.5 + Math.sin(a + i * PI / 4) * 1.9, 0)); }); return { g, x: 31, z: -4.6 }; },
      watertoren() { const b = new Bak(); b.bij(cil(0.42, 0.55, 2.2, 16), '#b5654a', 0, 1.1, 0).bij(cil(0.8, 0.5, 0.35, 20), '#f3ead9', 0, 2.3, 0).bij(cil(0.8, 0.8, 0.75, 20), '#c97a5c', 0, 2.8, 0).bij(new T.ConeGeometry(0.92, 0.6, 20), '#005eaa', 0, 3.45, 0).bij(blok(0.32, 0.6, 0.1, 0.02), '#25405c', 0, 0.35, 0.52); for (let i = 0; i < 7; i++) b.bij(blok(0.12, 0.3, 0.05, 0.01), '#9cc7de', Math.sin((i - 3) * 0.42) * 0.8, 2.82, Math.cos((i - 3) * 0.42) * 0.8, { r: [0, (i - 3) * 0.42, 0] }); return { g: b.mesh(), x: 33.1, z: 5.75 }; }
    };
    BIJZONDER.forEach(b => { const o = maakBijzonder[b.id](); o.bij = b.bij; o.pop = -1; o.g.position.set(o.x, 0, o.z); o.g.visible = false; stad.add(o.g); groeiers.push(o); });
    /* auto's en waterkralen door de stad */
    ['#e5484d', '#ffd34d', '#ffffff', '#5ea42f'].forEach((k, i) => { const m = new Bak().bij(blok(0.62, 0.2, 0.32, 0.05), k, 0, 0.17, 0).bij(blok(0.34, 0.16, 0.28, 0.05), '#25405c', -0.03, 0.33, 0).bij(cil(0.07, 0.07, 0.34, 10), '#22282f', -0.19, 0.08, 0, { r: [PI / 2, 0, 0] }).bij(cil(0.07, 0.07, 0.34, 10), '#22282f', 0.19, 0.08, 0, { r: [PI / 2, 0, 0] }).mesh(); stad.add(m);
      const heen = i % 2 === 0, z = (i < 2 ? -2.05 : 3.95) + (heen ? 0.19 : -0.19); stadBeweeg.push(t => { const f = (t * (0.9 + i * 0.13) + i * 5) % 19; m.position.set(heen ? 14.3 + f : 33.3 - f, 0.04, z); m.rotation.y = heen ? 0 : PI; m.scale.setScalar(klem(Math.min(f, 19 - f) * 2, 0.01, 1)); }); });
    const kraal2 = new T.InstancedMesh(bol(0.15, 10), kralen.material, 26); kraal2.frustumCulled = false; stad.add(kraal2);
    { const m = new T.Mesh(new T.PlaneGeometry(58, 24), new T.MeshBasicMaterial({ map: zacht('rgba(11,52,80,.55)', 'rgba(11,52,80,0)'), transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(10.3, -3.62, 1.2); m.renderOrder = -1; stad.add(m); }
    let stadVers = true; // bij het openen staat de stad er meteen, daarna groeit hij zichtbaar
    function stadStap(dt, spel) {
      const vrij = !!spel.vrij; if (stad.visible !== vrij) { stad.visible = vrij; stadVers = true; } if (!vrij) return;
      const rec = spel.vrij.record, n = Math.min(kavels.length, 3 + Math.floor((rec - 1000) / 200));
      if (stadVers === 'leeg' || stadVers) { kavels.forEach(k => { k.pop = -1; zetHuis(k, 0); }); groeiers.forEach(o => { o.pop = -1; o.g.visible = false; }); }
      kavels.forEach((k, i) => { const aan = i < n; if (aan && k.pop < 1) { if (k.pop < 0) { k.pop = stadVers ? 1 : 0; if (!stadVers) plons(k.x, 0.3, k.z, '#e8ddc4', 12, 1.4); } else k.pop = Math.min(1, k.pop + dt * 1.8); zetHuis(k, Math.max(0.01, k.pop)); } else if (!aan && k.pop >= 0) { k.pop = -1; zetHuis(k, 0); } });
      groeiers.forEach(o => { const aan = rec >= o.bij; o.g.visible = aan; if (!aan) { o.pop = -1; return; } if (o.pop < 0) { o.pop = stadVers ? 1 : 0; if (!stadVers) plons(o.x, 0.5, o.z, '#f7a81b', 26, 2); } if (o.pop < 1) o.pop = Math.min(1, o.pop + dt * 1.4); const p = o.pop, e = 1 + Math.sin(p * PI * 2.2) * 0.2 * (1 - p); o.g.scale.set(1, Math.max(0.03, p < 0.25 ? p * 4 * e : e), 1); });
      stadVers = false; stadBeweeg.forEach(f => f(t));
      for (let i = 0; i < 26; i++) { const x = 13.3 + (stroom + i * 0.78) % 20.3; mat4.makeScale(1, 1, 1).setPosition(x, 0.14, -1.05); kraal2.setMatrixAt(i, mat4); } kraal2.instanceMatrix.needsUpdate = true;
    }

    /* ---------- Bouwplekken ---------- */
    const plekMat = new T.MeshStandardMaterial({ color: kleur('#dccfae'), roughness: 0.9 });
    const gloeiGeo = blok(2.3, 0.06, 2.7, 0.03);
    const vakken = PLEKKEN.map(p => {
      const g = new T.Group(); g.position.set(p.x, 0, p.z); scene.add(g);
      for (const z of [-1.1, 1.1]) { const m = new T.Mesh(blok(2.1, 0.07, 0.6, 0.03), plekMat); m.position.set(0, 0.04, z); m.receiveShadow = true; g.add(m); }
      const gloei = new T.Mesh(gloeiGeo, new T.MeshBasicMaterial({ color: kleur('#ffe45c'), transparent: true, opacity: 0, depthWrite: false })); gloei.position.y = 0.6; g.add(gloei);
      return { groep: g, gloei, model: null, sleutel: '' };
    });

    /* ---------- Gebouwen ---------- */
    const uvStraal = new T.MeshBasicMaterial({ color: kleur('#b08cff'), transparent: true, opacity: 0.0, depthWrite: false, blending: T.AdditiveBlending });
    const glasMat = new T.MeshStandardMaterial({ color: kleur('#cdbcff'), transparent: true, opacity: 0.25, roughness: 0.04, side: T.DoubleSide, depthWrite: false });
    const sterren = (b, n, y, z) => { for (let i = 0; i < n; i++) b.bij(bol(0.09, 10), '#f7a81b', (i - (n - 1) / 2) * 0.25, y, z); };
    const maakGebouw = {
      zeef(n) {
        const g = new T.Group(), b = new Bak();
        for (const z of [-0.98, 0.98]) b.bij(blok(1.5, 1.5, 0.3, 0.06), '#e07b39', 0, 0.75, z).bij(blok(1.7, 0.14, 0.4, 0.05), '#fff', 0, 1.53, z).bij(cil(0.24, 0.24, 0.1, 18), '#fff', 0, 0.98, z + Math.sign(z) * 0.17, { r: [PI / 2, 0, 0] });
        b.bij(blok(1.9, 0.6, 0.62, 0.06), '#3f5a46', 0, 0.33, 1.42).bij(blok(1.7, 0.1, 0.45, 0.02), '#22332a', 0, 0.62, 1.42); sterren(b, n, 0.33, 1.76); g.add(b.mesh());
        const w = new Bak(); w.bij(cil(0.09, 0.09, 1.75, 10), '#8d9aa6', 0, 0, 0, { r: [PI / 2, 0, 0] });
        for (let i = 0; i < 8; i++) { const a = i * PI / 4; w.bij(blok(0.06, 0.62, 1.5, 0.02), '#cdd6de', Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0, { r: [0, 0, a - PI / 2] }); }
        for (const z of [-0.74, 0.74]) w.bij(new T.TorusGeometry(0.66, 0.05, 8, 24), '#eef2f5', 0, 0, z);
        const wiel = w.mesh(GLANS); wiel.position.y = 1.1; g.add(wiel);
        const h = new Bak(); for (let i = 0; i < 16; i++) { const x = (i % 8 - 3.5) * 0.2, z = (i % 3 - 1) * 0.12; i % 3 ? h.bij(cil(0.035, 0.05, 0.4, 6), '#8a5a33', x, 0.05 + (i % 4) * 0.06, z, { r: [i, i * 2, 1.3] }) : h.bij(bol(0.1, 7), i % 2 ? '#5fa544' : '#e5484d', x, 0.1 + (i % 4) * 0.05, z); }
        const hoop = h.mesh(); hoop.position.set(0, 0.62, 1.42); g.add(hoop);
        return { g, stap(dt, geb, v) { wiel.rotation.z -= dt * (geb.spoelt ? 9 : 1.6); hoop.visible = v > 0.02; hoop.scale.set(1, 0.4 + v * 1.4, 1); hoop.position.y = 0.62 + (geb.spoelt ? Math.sin(geb.spoelt * 6) * 0.3 : 0); } };
      },
      zand(n) {
        const g = new T.Group(), b = new Bak();
        for (const z of [-1.3, 1.3]) b.bij(blok(2.3, 1.05, 0.18, 0.05), '#f1ede3', 0, 0.52, z); for (const x of [-1.07, 1.07]) { b.bij(blok(0.18, 1.05, 0.62, 0.05), '#f1ede3', x, 0.52, 0.98).bij(blok(0.18, 1.05, 0.62, 0.05), '#f1ede3', x, 0.52, -0.98).bij(blok(0.2, 0.16, 1.5, 0.04), '#d8a33c', x, 1.02, 0); }
        for (let i = 0; i < 9; i++) b.bij(blok(0.16, 0.12, 0.04, 0.01), '#d8a33c', -0.92 + i * 0.23, 0.72, 1.4); sterren(b, n, 0.4, 1.42); g.add(b.mesh());
        const m = new Bak().bij(cil(0.09, 0.09, 1.9, 10), '#4c86c6', -0.55, 1.12, 0, { r: [PI / 2, 0, 0] }).bij(cil(0.09, 0.09, 1.9, 10), '#4c86c6', 0.55, 1.12, 0, { r: [PI / 2, 0, 0] }).bij(cil(0.09, 0.09, 2.3, 10), '#4c86c6', 0, 1.12, -1.1, { r: [0, 0, PI / 2] }); g.add(m.mesh(GLANS));
        const zg = new T.PlaneGeometry(2, 2.45, 12, 14); zg.rotateX(-PI / 2); for (let i = 0; i < zg.attributes.position.count; i++) zg.attributes.position.setY(i, Math.sin(i * 1.7) * 0.02); zg.computeVertexNormals();
        const zm = new T.MeshStandardMaterial({ roughness: 1 }), zand = new T.Mesh(zg, zm); zand.position.y = 0.92; zand.receiveShadow = true; g.add(zand);
        const a = kleur('#f3d27a'), c = kleur('#4f7a26'), d = kleur('#6db8dc');
        return { g, zand, stap(dt, geb, v, t) { zm.color.copy(a).lerp(c, v * 0.95); if (geb.spoelt) zm.color.lerp(d, 0.6); zand.position.y = 0.92 + (geb.spoelt ? Math.sin(t * 22) * 0.03 : 0); if (geb.spoelt && Math.random() < dt * 40) deeltje(g.position0.x + (Math.random() - 0.5) * 1.8, 1, g.position0.z + (Math.random() - 0.5) * 2, Math.random() < v ? '#6f8f35' : '#d8f1ff', 0, 1.6, 0, 0.09, 0.6); } };
      },
      vlok(n) {
        const g = new T.Group(), b = new Bak(); b.bij(new T.CylinderGeometry(1.28, 1.28, 1, 40, 1, true), '#dfe6ea', 0, 0.5, 0).bij(new T.TorusGeometry(1.22, 0.09, 10, 44), '#f6f4ee', 0, 1, 0, { r: [PI / 2, 0, 0] }).bij(blok(0.24, 0.08, 2.7, 0.03), '#3a4654', 0, 1.24, 0).bij(cil(0.17, 0.2, 0.34, 16), '#5ea42f', 0, 1.42, 0);
        for (const z of [-1.28, 1.28]) b.bij(blok(0.3, 1.25, 0.1, 0.03), '#3a4654', 0, 0.62, z); sterren(b, n, 0.5, 1.36); g.add(b.mesh());
        const wm = new T.MeshStandardMaterial({ roughness: 0.15 }), w = new T.Mesh(new T.CircleGeometry(1.2, 40), wm); w.rotation.x = -PI / 2; w.position.y = 0.92; w.receiveShadow = true; g.add(w);
        const r = new Bak(); r.bij(cil(0.05, 0.05, 0.5, 8), '#e8edf3', 0, 0.2, 0); for (const a of [0, PI]) r.bij(blok(0.95, 0.1, 0.05, 0.02), '#f7a81b', Math.cos(a) * 0.55, 0.05, 0); const roer = r.mesh(GLANS); roer.position.y = 0.92; g.add(roer);
        const v = new Bak(); for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 0.25 + (i % 7) * 0.13; v.bij(knoest(0.05 + (i % 4) * 0.022, 1), ['#c9b45e', '#a8a24a', '#ddcb80'][i % 3], Math.cos(a) * q, 0, Math.sin(a) * q); } const vl = v.mesh(null, false); vl.position.y = 0.94; g.add(vl);
        const a = kleur('#8fc3b4'), c = kleur('#7d7a3a'); return { g, stap(dt, geb, vol, t) { roer.rotation.y += dt * (geb.spoelt ? 0.2 : 1.1); vl.rotation.y += dt * 0.55; wm.color.copy(a).lerp(c, vol); vl.position.y = 0.94 - (geb.spoelt ? 0.25 : 0) + Math.sin(t * 2) * 0.01; } };
      },
      h2o2() {
        const g = new T.Group(), b = new Bak(), m = new Bak();
        b.bij(blok(1.7, 0.12, 0.75, 0.04), '#3a4654', 0, 0.12, 1.2).bij(blok(1.7, 0.12, 0.6, 0.04), '#3a4654', 0, 0.12, -1.15).bij(blok(0.5, 0.3, 0.05, 0.02), '#f7a81b', 0, 0.75, 1.56).bij(blok(0.34, 0.07, 0.06, 0.02), '#1c1a20', 0, 0.75, 1.575);
        b.bij(blok(0.34, 0.6, 0.34, 0.04), '#005eaa', 0.62, 0.45, -1.15).bij(cil(0.05, 0.05, 1.35, 8), '#8d9aa6', 0, 0.8, -1.15); g.add(b.mesh());
        for (const x of [-0.42, 0.42]) m.bij(cil(0.38, 0.38, 1, 26), '#f4f7fa', x, 0.68, 1.18).bij(bol(0.38, 20), '#f4f7fa', x, 1.18, 1.18, { s: [1, 0.4, 1] }).bij(cil(0.39, 0.39, 0.1, 26), '#22b8cf', x, 0.98, 1.18);
        m.bij(cil(0.055, 0.055, 2.4, 10), '#22b8cf', 0, 1.42, 0, { r: [PI / 2, 0, 0] }).bij(cil(0.05, 0.05, 0.3, 10), '#22b8cf', 0, 1.29, 1.18).bij(cil(0.09, 0.05, 0.22, 12), '#22b8cf', 0, 1.3, 0); g.add(m.mesh(GLANS));
        return { g, stap(dt) { if (Math.random() < dt * 7) deeltje(g.position0.x + (Math.random() - 0.5) * 0.06, 1.15, g.position0.z, '#c9fbff', 0, -0.5, 0, 0.05, 0.42); } };
      },
      kool(n) {
        const g = new T.Group(), b = new Bak(), m = new Bak(); for (const z of [-1.22, 1.22]) b.bij(blok(2.3, 1.05, 0.2, 0.05), '#4a5563', 0, 0.52, z); for (const x of [-1.05, 1.05]) for (const z of [-0.95, 0.95]) b.bij(blok(0.2, 1.05, 0.6, 0.05), '#4a5563', x, 0.52, z); for (const x of [-1.05, 1.05]) b.bij(blok(0.22, 0.16, 1.4, 0.04), '#5ea42f', x, 1.02, 0); b.bij(blok(1.5, 0.12, 0.05, 0.02), '#5ea42f', 0, 0.76, 1.33); sterren(b, n, 0.4, 1.36); g.add(b.mesh());
        for (const x of [-0.6, 0.6]) m.bij(cil(0.36, 0.36, 1.2, 24), '#e8edf3', x, 1.25, -0.95).bij(bol(0.36, 20), '#e8edf3', x, 1.85, -0.95, { s: [1, 0.55, 1] }).bij(cil(0.375, 0.375, 0.12, 24), '#5ea42f', x, 1.5, -0.95); m.bij(cil(0.06, 0.06, 1.2, 10), '#8d9aa6', 0, 2.05, -0.95, { r: [0, 0, PI / 2] }); g.add(m.mesh(GLANS));
        const k = new Bak(); for (let i = 0; i < 150; i++) k.bij(knoest(0.075 + (i % 5) * 0.012, 0), ['#23272d', '#31373f', '#181b20'][i % 3], ((i * 0.618) % 1 - 0.5) * 1.95, (i % 3) * 0.02, ((i * 0.3819 + i * 0.07) % 1 - 0.5) * 2.2); k.bij(blok(2, 0.1, 2.3, 0.01), '#1a1d22', 0, -0.05, 0); const km = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: kleur('#f08a24'), emissiveIntensity: 0 }), bed = k.mesh(km); bed.position.y = 0.9; g.add(bed);
        return { g, stap(dt, geb, v, t) { km.emissiveIntensity = v * 0.35; bed.position.y = 0.9 + (geb.spoelt ? -Math.sin(Math.min(1, geb.spoelt / 2.4) * PI) * 0.4 : 0); } };
      },
      uv(n) {
        const g = new T.Group(), b = new Bak(), m = new Bak();
        for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) b.bij(blok(0.3, 0.75, 0.42, 0.05), '#5a45b8', x, 0.37, z);
        b.bij(blok(1.5, 0.75, 0.5, 0.06), '#5a45b8', 0, 0.38, 1.25).bij(blok(1.1, 0.4, 0.06, 0.02), '#2c2166', 0, 0.42, 1.5); sterren(b, n, 0.42, 1.55); g.add(b.mesh());
        for (const x of [-0.95, 0.95]) m.bij(new T.TorusGeometry(0.84, 0.1, 10, 32), '#e8e5f7', x, 0.72, 0, { r: [0, PI / 2, 0] }); g.add(m.mesh(GLANS));
        const buis = new T.Mesh(new T.CylinderGeometry(0.82, 0.82, 1.9, 32, 1, true), glasMat); buis.rotation.z = PI / 2; buis.position.y = 0.72; g.add(buis);
        const lm = new T.MeshBasicMaterial({ color: 0xffffff }), staaf = cil(0.055, 0.055, 1.8, 10); for (let i = 0; i < 3 + n; i++) { const a = PI * (0.08 + 0.84 * i / (2 + n)); const l = new T.Mesh(staaf, lm); l.rotation.z = PI / 2; l.position.set(0, 0.72 + Math.sin(a) * 0.68, Math.cos(a) * 0.68); g.add(l); }
        const sm = uvStraal.clone(), straal = new T.Mesh(cil(0.76, 0.76, 1.8, 24), sm); straal.rotation.z = PI / 2; straal.position.y = 0.72; g.add(straal);
        const uit = kleur('#9a86e8'), aan = kleur('#d9b8ff'); let gloed = 0;
        return { g, flits() { gloed = 1; }, stap(dt, geb, v, t) { gloed = Math.max(0, gloed - dt * 2.2); lm.color.copy(uit).lerp(aan, 0.4 + gloed * 0.6).multiplyScalar(1 + gloed * 0.8); sm.opacity = 0.1 + gloed * 0.6 + Math.sin(t * 5) * 0.02; } };
      }
    };

    /* ---------- Deeltjes ---------- */
    const DN = 260, spat = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: 0.35 }), DN); spat.frustumCulled = false;
    const dl = Array.from({ length: DN }, () => ({ leven: 0 })), mat4 = new T.Matrix4(), nul = new T.Matrix4().makeScale(0, 0, 0), kl = {}; let di = 0;
    for (let i = 0; i < DN; i++) { spat.setMatrixAt(i, nul); spat.setColorAt(i, new T.Color(1, 1, 1)); } scene.add(spat);
    function deeltje(x, y, z, hex, vx, vy, vz, r, duur) { const i = di = (di + 1) % DN; Object.assign(dl[i], { x, y, z, vx, vy, vz, r, leven: duur, duur }); spat.setColorAt(i, kl[hex] || (kl[hex] = kleur(hex))); spat.instanceColor.needsUpdate = true; }
    function plons(x, y, z, hex, n = 10, f = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 2 * PI, v = (0.5 + Math.random()) * f; deeltje(x, y, z, hex, Math.cos(a) * v, 1.5 + Math.random() * 2 * f, Math.sin(a) * v, 0.05 + Math.random() * 0.06, 0.5 + Math.random() * 0.4); } }

    /* ---------- Druppels ---------- */
    const dp = [[0, 0.62], [0.045, 0.56], [0.12, 0.42]]; for (let i = 0; i <= 14; i++) { const a = 0.75 - i * (0.75 + PI / 2) / 14; dp.push([Math.max(0, Math.cos(a) * 0.4), Math.sin(a) * 0.4 + 0.02]); }
    const dg = new T.LatheGeometry(dp.map(a => new T.Vector2(...a)).reverse(), 26); dg.computeVertexNormals();
    const og = new Bak(); for (const x of [-0.13, 0.13]) og.bij(bol(0.105, 12), '#ffffff', x, 0, 0).bij(bol(0.058, 10), '#16202c', x, 0.02, 0.072).bij(bol(0.02, 6), '#ffffff', x + 0.02, 0.045, 0.122); const oogG = og.geo();
    const takG = new Bak().bij(cil(0.03, 0.045, 0.42, 6), '#8a5a33').bij(cil(0.02, 0.025, 0.18, 5), '#8a5a33', 0.07, 0.06, 0, { r: [0, 0, -0.8] }).geo(), bladG = new Bak().bij(bol(0.15, 8), '#c9622b', 0, 0, 0, { s: [1, 0.25, 0.6] }).geo(), plasticG = new Bak().bij(cil(0.07, 0.07, 0.22, 8), '#e5484d').bij(cil(0.035, 0.035, 0.08, 8), '#ffffff', 0, 0.15, 0).geo();
    const algG = new Bak().bij(knoest(0.105, 1), '#4d8f22').bij(knoest(0.06, 1), '#6fb52f', 0.08, 0.05, 0).geo();
    const bacG = new Bak().bij(bol(0.1, 10), '#b04be0', 0, 0, 0, { s: [1.35, 0.85, 0.85] }).bij(bol(0.034, 6), '#ffffff', 0.05, 0.04, 0.07).bij(bol(0.034, 6), '#ffffff', -0.04, 0.04, 0.07).bij(bol(0.017, 5), '#1b0f24', 0.05, 0.045, 0.1).bij(bol(0.017, 5), '#1b0f24', -0.04, 0.045, 0.1).geo();
    const vlokG = new Bak().bij(knoest(0.15, 1), '#b9a34d').bij(knoest(0.1, 1), '#cdb965', 0.12, 0.05, 0).bij(knoest(0.09, 1), '#8f9440', -0.1, 0.06, 0.05).geo();
    const belG = new Bak().bij(bol(0.075, 10), '#c9fbff').geo(), zoutG = new Bak().bij(blok(0.13, 0.13, 0.13, 0.015), '#ffffff').geo();
    const splinterG = new Bak().bij(new T.TetrahedronGeometry(0.1), '#ffc21f').geo();
    const stofG = new Bak().bij(cil(0.095, 0.095, 0.05, 6), '#f08a24', 0, 0, 0, { r: [PI / 2, 0, 0] }).bij(bol(0.045, 8), '#ffd9a0', 0.12, 0.04, 0).geo(), olieG = new Bak().bij(bol(0.15, 12), '#17151b', 0, 0, 0, { s: [1, 0.7, 1] }).geo();
    const vuilGeo = { g: [takG, bladG, plasticG], f: [algG], b: [bacG], k: [stofG], o: [olieG], a: [splinterG], p: [belG], z: [zoutG] }, VUILKLEUR = { g: '#a5713f', f: '#6fa52c', b: '#b04be0', k: '#f08a24', o: '#222222', p: '#c9fbff' };
    const wang = new Bak(); for (const x of [-0.215, 0.215]) wang.bij(bol(0.05, 10), '#ff9db0', x, -0.09, 0.03, { s: [1.25, 0.8, 0.5] }); const wangG = wang.geo();
    const mondG = [new Bak().bij(new T.TorusGeometry(0.062, 0.017, 6, 14, PI), '#16202c', 0, -0.17, 0.055).geo(), new Bak().bij(new T.TorusGeometry(0.075, 0.019, 6, 16, PI), '#16202c', 0, -0.105, 0.055, { r: [0, 0, PI] }).geo()];
    const kringG = new T.RingGeometry(0.40, 0.47, 28); kringG.rotateX(-PI / 2); const kringMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
    const DM = 1.35, voorraad = [], druppels = new Map(), vliegers = [];
    function pakDruppel() {
      const v = voorraad.pop(); if (v) { v.g.visible = true; return v; }
      const g = new T.Group(), m = new T.MeshStandardMaterial({ transparent: true, opacity: 0.9, roughness: 0.12, envMapIntensity: 0.8 }), lijf = new T.Mesh(dg, m), ogen = new T.Mesh(oogG, GLANS), vuil = new T.Group(); lijf.castShadow = true;
      ogen.position.set(0, 0.2, 0.3); ogen.rotation.x = -0.65; ogen.scale.setScalar(1.15); const mond = new T.Mesh(mondG[0], VERF), wangen = new T.Mesh(wangG, VERF), kring = new T.Mesh(kringG, kringMat); for (const x of [mond, wangen]) { x.position.copy(ogen.position); x.rotation.copy(ogen.rotation); x.scale.copy(ogen.scale); } kring.position.y = -0.16;
      g.add(lijf, vuil, ogen, mond, wangen, kring); scene.add(g); return { g, m, ogen, vuil, mond, wangen, kring, over: '', k: new T.Color(), fase: 0 };
    }
    const legWeg = v => { v.g.visible = false; v.vuil.clear(); v.over = ''; voorraad.push(v); };
    function vulVuil(v, w) {
      const sl = [w.g, w.f, w.b, w.k, w.o, w.a, w.p, w.z, w.vlok].join(); if (v.over === sl) return; v.over = sl; v.vuil.clear(); let i = 0; const tel = { g: w.g, f: w.f, k: w.k, b: Math.ceil(w.b), o: w.o, a: w.a * 3, p: w.p * 3, z: w.z * 4 }, n = w.g + w.f + w.k + tel.b + w.o + tel.a + tel.p + tel.z;
      for (const s of ['g', 'f', 'k', 'b', 'o', 'a', 'p', 'z']) for (let j = 0; j < tel[s]; j++, i++) { const a = i * 2.4 + 0.6, y = 0.26 - 0.36 * (i + 0.5) / n, r = 0.41; const m = new T.Mesh(s === 'f' && w.vlok ? vlokG : vuilGeo[s][(j + w.id) % vuilGeo[s].length], VERF); m.position.set(Math.cos(a) * r, y + 0.05, Math.sin(a) * r); m.rotation.set(s === 'g' ? 1 + j : 0, s === 'g' ? a : 0, s === 'g' ? 0.9 : 0); m.userData.b = s === 'b'; v.vuil.add(m); }
    }

    /* regen */
    const rg = new T.BufferGeometry(), RN = 420, rp = new Float32Array(RN * 6), rs = Array.from({ length: RN }, () => [Math.random() * 27 - 13.5, Math.random() * 9, Math.random() * 15 - 7.5]); rg.setAttribute('position', new T.BufferAttribute(rp, 3));
    const regen = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xcfe4f2, transparent: true, opacity: 0.55 })); regen.frustumCulled = false; scene.add(regen);

    /* ---------- Elke tel ---------- */
    const weer = { ruw: 0, algen: 0, storm: 0, olie: 0, tanker: 0, zout: 0 }, c1 = new T.Color(), waterY = 0.18; let avondNu = 0, peil = 10, wijs = null, t = 0;
    const ochtend = kleur('#ffd9a8'), middag = kleur('#fff6e6'), avond = kleur('#ff9a5c');
    function stap(dt, spel) {
      t += dt; klok.value = t; const d = spel.info, bezig = spel.fase === 'dag', dagdeel = spel.fase === 'bouw' ? 0.34 : klem(spel.tijd / d.duur, 0, 1);
      const naar = (n, doel, v) => { weer[n] += (doel - weer[n]) * Math.min(1, dt * v); };
      naar('storm', d.weer === 'storm' && spel.golf ? 1 : 0, 1.2); naar('ruw', d.weer === 'storm' ? (spel.golf ? 1 : 0.25) : 0, 1); naar('algen', d.weer === 'algen' ? (spel.golf ? 1 : 0.45) : spel.dag >= 1 ? 0.14 : 0, 0.7);
      const komt = spel.gewaarschuwd && !!d.olie && spel.tijd < d.olie.tot * d.duur; naar('tanker', komt ? 1 : 0, 1); naar('olie', spel.olie ? 1 : 0, 0.8); meer.material.uniforms.olie.value = weer.olie; naar('zout', spel.zout && bezig ? 1 : 0, 1); meer.material.uniforms.zout.value = weer.zout; if (WIND.waai) WIND.waai.value = 1 + weer.storm * 2.6;
      // bekken
      const hb = spel.heeftBekken; bekkenPop += ((hb ? 1 : 0) - bekkenPop) * Math.min(1, dt * 3); bekken.visible = bekkenPop > 0.02; bekken.scale.y = Math.max(0.02, bekkenPop);
      if (hb) { const k = spel.bekken; bekkenPeil += (k.n / BEKKEN - bekkenPeil) * Math.min(1, dt * 3); kom.position.y = -0.2 + 0.46 * bekkenPeil; waterKleur({ f: k.f * 0.55, g: k.g * 0.6, o: 0 }, c1); komKleur.lerp(c1, Math.min(1, dt * 2)); kom.material.uniforms.tint.value.copy(komKleur).multiplyScalar(0.62); kom.material.uniforms.olie.value = klem(k.o / 1.6, 0, 1);
        const in_ = spel.meer === 'open'; sluis.position.y += ((in_ ? 0.42 : -0.26) - sluis.position.y) * Math.min(1, dt * 5); if (in_ && bezig && k.n < BEKKEN - 0.1 && Math.random() < dt * 22) { const x = -11.4 + (Math.random() - 0.5) * 0.6; deeltje(x, 0.05, -1.95, '#d8f1ff', (Math.random() - 0.5) * 0.5, 0.9, -1.2 - Math.random(), 0.06, 0.6); deeltje(x, -0.36, -0.55, '#d8f1ff', 0, 0.9, -1.5, 0.045, 0.34); } }
      // pompen, leidingen en kraan
      const uitn = d.druk ? spel.pompen : 1, dr = d.druk ? spel.druk : 1, lekt = spel.lek >= 0; pompen.forEach((p, i) => { const aan = i < uitn && !(spel.defect && i === uitn - 1); p.v += ((aan ? 1 : 0) - p.v) * Math.min(1, dt * 3); p.f.rotation.z -= dt * p.v * 16; p.g.position.y = 0.14 + Math.sin(t * 50 + i) * 0.008 * p.v; p.lm.emissive.set(aan ? 0x16c05a : 0x000000); p.lm.color.set(aan ? 0x35e07c : spel.defect && i === uitn - 1 ? 0xff4030 : 0x6b7683); });
      stroom += dt * (0.5 + 1.1 * (d.druk ? spel.verbruik / d.vraag || 0.6 : 0.8));
      for (let i = 0; i < KN; i++) { const r = routes[kraalRoute[i]], f = (stroom + i * 0.618 * r.l) % r.l, g = r.s.find(g => f <= g.van + g.d) || r.s[r.s.length - 1], q = (f - g.van) / g.d, dik = kraalRoute[i] ? 0.105 : 0.2; mat4.makeScale(dik, dik, dik).setPosition(meng(g.a, g.x, q), kraalRoute[i] ? 0.12 : 0.23, meng(g.b, g.z, q)); kralen.setMatrixAt(i, mat4); } kralen.instanceMatrix.needsUpdate = true;
      kralen.material.emissive.copy(c1.set(dr < DRUK.laag ? '#7a8fa5' : dr > DRUK.hoog ? '#ff5a36' : '#4cc3ff').convertSRGBToLinear());
      const s0 = klem(dr < DRUK.laag ? (dr - 0.2) * 0.5 : dr, 0.06, 2.2), sn = Math.sin(t * 17) * 0.06; straaltje.scale.set(s0 + sn, 1, s0 + sn); inGlas.scale.y = klem(0.45 + dr * 0.35 + Math.sin(t * 3) * 0.03, 0.3, 1.1); inGlas.position.y = 0.08 + 0.2 * inGlas.scale.y;
      if (dr > DRUK.hoog && Math.random() < dt * 40) { const a = Math.random() * 6.3; deeltje(KX - 0.14, 0.6, KZ, '#8fdcff', Math.cos(a) * 1.3, 2.2, Math.sin(a) * 1.3, 0.06, 0.6); }
      if (lekt) for (let i = 0; i < 2; i++) { const [x, z] = LEKPLEK[spel.lek]; deeltje(x, 0.25, z, i ? '#8fdcff' : '#e8f8ff', (Math.random() - 0.5) * 1.1, 4 + Math.random() * 1.6, (Math.random() - 0.5) * 1.1, 0.08, 1.2); }
      meer.material.uniforms.algen.value = weer.algen; meer.material.uniforms.ruw.value = weer.ruw;
      const avondDeel = klem(Math.max((dagdeel - 0.74) / 0.2, (0.3 - dagdeel) / 0.1), 0, 1); // donker vóór zes uur en na zonsondergang
      c1.copy(ochtend).lerp(middag, klem((dagdeel - 0.1) / 0.3, 0, 1)).lerp(avond, avondDeel); zon.color.copy(c1);
      zon.intensity = 2.5 * (1 - 0.45 * avondDeel) * (1 - 0.6 * weer.storm); hemel.intensity = 0.38 - 0.08 * avondDeel; licht.value = (1 - 0.3 * avondDeel) * (1 - 0.3 * weer.storm);
      zon.position.set(meng(-11, 11, dagdeel), 17 - 5 * avondDeel, 9); zonr.value.copy(zon.position).normalize(); zonMee(); raamMat.emissiveIntensity = Math.max(avondDeel * 1.6, weer.storm * 0.9); bolMat.emissiveIntensity = raamMat.emissiveIntensity * 1.4; gloedMat.opacity = Math.min(1, raamMat.emissiveIntensity * 0.75); avondNu = avondDeel;
      beweeg.forEach(f => f(t, weer)); wieken.rotation.z -= dt * (0.7 + weer.storm * 3.5);
      const open = !bezig || spel.inlaat !== 'dicht'; schuif.position.y += ((open ? 1.0 : 0.42) - schuif.position.y) * Math.min(1, dt * 6);
      regen.visible = weer.storm > 0.05; if (regen.visible) { regen.material.opacity = weer.storm * 0.55; rs.forEach((r, i) => { r[1] -= dt * 14; if (r[1] < 0) r[1] += 9; rp.set([r[0], r[1], r[2], r[0] + 0.08, r[1] + 0.42, r[2]], i * 6); }); rg.attributes.position.needsUpdate = true; }

      // gebouwen
      vakken.forEach((v, i) => { const b = spel.gebouwen[i], sl = b ? b.type + b.niveau : '';
        if (sl !== v.sleutel) { if (v.model) v.groep.remove(v.model.g); v.model = null; v.sleutel = sl; if (b) { v.model = maakGebouw[b.type](b.niveau); v.model.g.position0 = PLEKKEN[i]; v.groep.add(v.model.g); v.pop = 0; } }
        if (v.model) { v.pop = Math.min(1, (v.pop || 0) + dt * 2.6); const p = v.pop, e = 1 + Math.sin(p * PI * 2.2) * 0.22 * (1 - p); v.model.g.scale.set(1 + (e - 1) * -0.5, Math.max(0.05, p < 0.25 ? p * 4 * e : e), 1 + (e - 1) * -0.5); v.model.stap(dt, b, spel.vulling(i), t);
          const mee = wijs && wijs.van === i && wijs.punt, mp = v.model.g.position; if (mee) mp.set(mee.x - PLEKKEN[i].x, 0.7, mee.z - PLEKKEN[i].z); else mp.set(0, 0, 0); }
        const wil = wijs && !b ? (wijs.nr === i ? 0.8 : 0.3 + Math.sin(t * 5) * 0.1) : wijs && wijs.nr === i ? (wijs.van >= 0 && wijs.van !== i ? 0.8 : 0.3) : 0; const o = v.gloei.material; o.opacity += (wil - o.opacity) * Math.min(1, dt * 12); v.gloei.visible = o.opacity > 0.01; });

      // druppels
      const gezien = new Set();
      spel.druppels.forEach(w => { gezien.add(w.id); let v = druppels.get(w.id); if (!v) { v = pakDruppel(); waterKleur(w, v.k); v.fase = w.id * 1.7; druppels.set(w.id, v); }
        const p = plek(w.s), q = Math.sin(t * 5 + v.fase) * 0.05; v.g.position.set(p.x, 0.62 + Math.sin(t * 3.2 + v.fase) * 0.05, p.z); v.g.rotation.z = -p.dx * 0.14 + q; v.g.scale.set(DM * (1 + q * 0.7), DM * (1 - q * 0.7), DM * (1 + q * 0.7));
        v.g.visible = w.s > 0.9; const kop = PLEKKEN.some(k => Math.abs(k.s - w.s) < 1 && /^(zand|vlok|kool)/.test(vakken[k.nr].sleutel)); if (kop) v.g.position.y -= 0.55;
        vulVuil(v, w); waterKleur(w, c1); v.k.lerp(c1, Math.min(1, dt * 5)); v.m.color.copy(v.k); v.vuil.rotation.y = t * 0.8 + v.fase; v.vuil.children.forEach(m => { if (m.userData.b) m.rotation.set(Math.sin(t * 9 + m.position.x * 9) * 0.3, -v.vuil.rotation.y, 0); });
        const vies = w.g + w.f + w.b + w.k + w.o + w.a + w.p + w.z; v.ogen.scale.y += ((vies ? 0.62 : 1.1) - v.ogen.scale.y) * Math.min(1, dt * 8); if (Math.sin(t * 1.3 + v.fase * 3) > 0.985) v.ogen.scale.y = 0.12;
        v.mond.geometry = mondG[vies ? 0 : 1]; v.wangen.visible = !vies; v.kring.visible = !kop; { const f = 1 + ((t * 0.9 + v.fase) % 1) * 0.35; v.kring.scale.set(f, 1, f); }
        if (!vies && Math.random() < dt * 2.2) deeltje(p.x + (Math.random() - 0.5) * 0.9, 1.1 + Math.random() * 0.4, p.z + 0.3, '#ffffff', 0, 1.6, 0, 0.035, 0.5);
        // het water in de goot kleurt mee
        const c = wg.attributes.tint, van = Math.max(0, Math.floor((w.s - 0.75) / lengte * N)), tot = Math.min(N, Math.ceil((w.s + 0.75) / lengte * N)); for (let i = van; i <= tot; i++) for (const k of [0, 1]) { const j = i * 2 + k, f = Math.min(1, dt * 4); c.setXYZ(j, meng(c.getX(j), v.k.r, f), meng(c.getY(j), v.k.g, f), meng(c.getZ(j), v.k.b, f)); } c.needsUpdate = true; });
      druppels.forEach((v, id) => { if (!gezien.has(id)) { druppels.delete(id); legWeg(v); } });
      vliegers.forEach(f => { f.v.kring.visible = false; });

      // druppels door de lucht: schoon naar de toren, vies terug naar het meer
      for (let i = vliegers.length - 1; i >= 0; i--) { const f = vliegers[i]; f.t += dt / f.duur; if (f.t >= 1) { f.goed ? plons(TX, 1.7, TZ, '#7fd4ff', 6, 0.7) : plons(f.naar[0], -0.3, f.naar[2], '#8fb8c4', 12, 1.2); legWeg(f.v); vliegers.splice(i, 1); continue; }
        const e = f.t; f.v.g.position.set(meng(f.van[0], f.naar[0], e), meng(f.van[1], f.naar[1], e) + Math.sin(e * PI) * f.hoog, meng(f.van[2], f.naar[2], e)); f.v.g.rotation.z = f.goed ? 0 : e * 9; f.v.g.scale.setScalar(DM * (f.goed ? 1 - e * 0.35 : 1)); }

      stadStap(dt, spel); if (spel.defect && Math.random() < dt * 24) deeltje(PX - 0.95 + (spel.pompen - 1) * 0.63, 0.75, PZ - 0.1, Math.random() < 0.5 ? '#6b7683' : '#aab3bc', (Math.random() - 0.5) * 0.4, 2.6, 0, 0.12, 0.8);
      peil += (spel.toren - peil) * Math.min(1, dt * 3); const h = Math.max(0.02, peil / spel.torenMax * (KH - 0.12)); vat.scale.y = h; vat.position.set(TX, waterY + h / 2, TZ);
      lampTijd = Math.max(0, lampTijd - dt); if (!lampTijd) { lampMat.emissive.set(0); lampMat.color.set(0xcccccc); }

      for (let i = 0; i < DN; i++) { const p = dl[i]; if (p.leven <= 0) continue; p.leven -= dt; if (p.leven <= 0) { spat.setMatrixAt(i, nul); continue; } p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const r = p.r * Math.min(1, p.leven / p.duur * 2); mat4.makeScale(r, r, r).setPosition(p.x, p.y, p.z); spat.setMatrixAt(i, mat4); } spat.instanceMatrix.needsUpdate = true;
      kijkStap(); R.render(scene, cam);
    }

    function gebeurtenis(e) {
      const p = e.nr !== undefined && PLEKKEN[e.nr];
      if (e.soort === 'klaar') for (let i = 0; i < 150; i++) deeltje(vrijKijk ? 14 + Math.random() * 20 : -6 + Math.random() * 18, 0.6 + Math.random(), -5 + Math.random() * 11, ['#005eaa', '#5ea42f', '#f39400', '#ffffff', '#a91e5a'][i % 5], (Math.random() - 0.5) * 2, 5 + Math.random() * 3.5, (Math.random() - 0.5) * 2, 0.08, 1.6 + Math.random() * 0.6);
      if (e.soort === 'zuiver') { const v = vakken[e.nr].model; if (v && v.flits && e.log) v.flits(); if (e.n || e.log) plons(p.x, 1, p.z, VUILKLEUR[e.n ? e.vuil : 'b'], 3 + Math.min(6, e.n) * 2, 0.7); }
      else if (e.soort === 'gerepareerd') plons(LEKPLEK[e.lek][0], 0.3, LEKPLEK[e.lek][1], '#f7a81b', 14, 1.4);
      else if (e.soort === 'gebouwd' || e.soort === 'verbeterd' || e.soort === 'weg') plons(p.x, 0.4, p.z, e.soort === 'verbeterd' ? '#f7a81b' : '#e8ddc4', 18, 1.7);
      else if (e.soort === 'schoon') plons(p.x, 1, p.z, '#a8e4ff', 16, 1.2);
      else if (e.soort === 'goed' || e.soort === 'fout') { const v = druppels.get(e.id), goed = e.soort === 'goed'; if (v) { druppels.delete(e.id); vliegers.push({ v, t: 0, goed, duur: goed ? 0.9 : 1.7, hoog: goed ? 1.6 : 4.5, van: [LX, 2, LZ], naar: goed ? [TX, 1.4, TZ] : [-10.5, -0.4, 1 + Math.random() * 4] }); v.g.visible = true; if (goed) v.vuil.clear(); }
        const k = kleur(goed ? '#22c55e' : '#ef3b3b'); lampMat.color.copy(k); lampMat.emissive.copy(k); lampTijd = 0.7; }
    }
    function wis() { druppels.forEach(legWeg); druppels.clear(); vliegers.forEach(f => legWeg(f.v)); vliegers.length = 0; }

    /* ---------- Camera: de hele wereld past altijd in beeld ---------- */
    const hoeken = []; for (const x of [-13.8, 13.5]) for (const z of [-7.6, 7.5]) hoeken.push(new T.Vector3(x, -0.2, z)); hoeken.push(new T.Vector3(-6.6, 3, -6.4), new T.Vector3(12, 2.6, -5.6), new T.Vector3(0, -1.5, 7.4)); const vec = new T.Vector3();
    const hoekenStad = hoeken.concat([new T.Vector3(34.3, -0.2, -7.6), new T.Vector3(34.3, -0.2, 7.5), new T.Vector3(31, 4.6, -4.6)]);
    let B = 1, H = 1, randen = [0, 0]; const richting = new T.Vector3(0, 1.12, 1).normalize(), midden = new T.Vector3(0, 0.2, 0);
    /* Hoe ver moet de camera weg om deze hoekpunten tussen de balken te laten passen? */
    function pas(punten, x) {
      midden.set(x, 0.2, 0); cam.clearViewOffset(); let a = 24, m;
      for (; a < 240; a += 0.5) { cam.position.copy(midden).addScaledVector(richting, a); cam.lookAt(midden); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        let l = 1, r = -1, o = 1, u = -1; punten.forEach(p => { vec.copy(p).project(cam); l = Math.min(l, vec.x); r = Math.max(r, vec.x); o = Math.min(o, vec.y); u = Math.max(u, vec.y); }); m = [l, r, o, u];
        if (r - l < 1.95 && u - o < 2 * (1 - (randen[0] + randen[1]) / H)) break; }
      return [a, m];
    }
    function maat(b, h, boven, onder) {
      B = b; H = h; randen = [boven, onder]; R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.setSize(b, h, false); cam.aspect = b / h;
      if (vrijKijk) { grens.ver = pas(hoekenStad, 10.2)[0]; const was = grens.a; grens.a = pas(hoeken, 0)[0]; if (!was) Object.assign(oog, { x: 0, z: 0, a: grens.a }); else oog.a *= grens.a / was; zetOog(); return; }
      const [, m] = pas(hoeken, 0), doelY = (onder - boven) / h; cam.setViewOffset(b, h, (m[0] + m[1]) / 2 * b / 2, -((m[2] + m[3]) / 2 - doelY) * h / 2, b, h); cam.updateMatrixWorld(); kijkNr++;
    }
    /* ---------- Schuiven en zoomen, alleen in het vrije spel ---------- */
    let vrijKijk = false, kijkNr = 0, naar = null, vaart = null, kijkTijd = 0; const oog = { x: 0, z: 0, a: 50 }, grens = { a: 0, ver: 0 }, TAN = Math.tan(12 * PI / 180);
    function klemOog(o) {
      o.a = klem(o.a, grens.a * 0.45, Math.max(grens.a, grens.ver)); const hw = o.a * TAN * cam.aspect * 0.95, hz = o.a * TAN * (1 - (randen[0] + randen[1]) / H) / 0.746 * 0.95;
      const tussen = (v, l, h) => l > h ? (l + h) / 2 : klem(v, l, h); o.x = tussen(o.x, -14 + hw, 34.4 - hw); o.z = tussen(o.z, -8.2 + hz, 7.8 - hz); return o;
    }
    function zetOog() {
      klemOog(oog); midden.set(oog.x, 0.2, oog.z); cam.position.copy(midden).addScaledVector(richting, oog.a); cam.lookAt(midden); cam.setViewOffset(B, H, 0, (randen[1] - randen[0]) / 2, B, H); cam.updateMatrixWorld(); kijkNr++;
    }
    function kijkStap() {
      const nu = performance.now(), dt = Math.min(0.05, (nu - kijkTijd) / 1000); kijkTijd = nu; if (!vrijKijk) return;
      if (naar) { const f = 1 - Math.exp(-dt * 7); for (const k of ['x', 'z', 'a']) oog[k] += (naar[k] - oog[k]) * f; if (Math.hypot(naar.x - oog.x, naar.z - oog.z) + Math.abs(naar.a - oog.a) < 0.05) { Object.assign(oog, naar); naar = null; } zetOog(); }
      else if (vaart) { oog.x += vaart.x * dt; oog.z += vaart.z * dt; const f = Math.exp(-dt * 5); vaart.x *= f; vaart.z *= f; if (Math.hypot(vaart.x, vaart.z) < 0.2) vaart = null; zetOog(); }
    }
    const isOver = () => vrijKijk && (naar || oog).a > (grens.a + grens.ver) / 2;
    /* Zon en schaduw reizen mee met de camera. */
    let schaduwBreed = 16;
    function zonMee() {
      const x = vrijKijk ? Math.round(oog.x / 2) * 2 : 0, w = vrijKijk && oog.a > grens.a * 1.15 ? 27 : 16; zon.position.x += x; zon.target.position.x = x; regen.position.x = x;
      if (w !== schaduwBreed) { schaduwBreed = w; zon.shadow.camera.left = -w; zon.shadow.camera.right = w; zon.shadow.camera.updateProjectionMatrix(); }
    }
    const kijk = {
      modus(v) { if (v === vrijKijk) return; vrijKijk = v; naar = vaart = null; grens.a = 0; stadVers = true; },
      heen(wat) { vaart = null; if (!vrijKijk) return; naar = klemOog(wat === 'alles' ? { x: 10.2, z: 0, a: grens.ver } : wat === 'stad' ? { x: 24, z: 0, a: grens.a } : wat === 'fabriek' ? { x: 0, z: 0, a: grens.a } : { x: wat.x, z: wat.z, a: grens.a }); },
      pak(x, y) { naar = vaart = null; return grondBij(x, y); },
      trek(p, x, y) { const g = p && grondBij(x, y); if (!g) return; oog.x += p.x - g.x; oog.z += p.z - g.z; zetOog(); },
      zoom(keer, x, y) { naar = vaart = null; const p = grondBij(x, y); oog.a *= keer; zetOog(); kijk.trek(p, x, y); },
      zwier(x, z) { vaart = { x: klem(x, -40, 40), z: klem(z, -40, 40) }; },
      get nr() { return kijkNr; }, get over() { return isOver(); }, get oog() { return Object.assign({}, oog); }
    };
    const straal = new T.Raycaster(), vlak = new T.Plane(new T.Vector3(0, 1, 0), -0.6), punt = new T.Vector3();
    function plekBij(px, py) { straal.setFromCamera({ x: px / B * 2 - 1, y: 1 - py / H * 2 }, cam); if (!straal.ray.intersectPlane(vlak, punt)) return -1; let best = -1, af = 1; PLEKKEN.forEach(p => { const a = Math.max(Math.abs(p.x - punt.x) / 1.75, Math.abs(p.z - punt.z) / 1.95); if (a < af) { af = a; best = p.nr; } }); return best; }
    function grondBij(px, py) { straal.setFromCamera({ x: px / B * 2 - 1, y: 1 - py / H * 2 }, cam); return straal.ray.intersectPlane(vlak, punt) ? { x: punt.x, z: punt.z } : null; }
    function scherm(x, y, z) { vec.set(x, y, z).project(cam); return [(vec.x + 1) / 2 * B, (1 - vec.y) / 2 * H]; }

    return { stap, gebeurtenis, wis, maat, kijk, plekBij, grondBij, scherm, wijs(w) { wijs = w; }, KELDER: [TX, 2, TZ], LAB: [LX, 2.9, LZ], info: R.info, LEKPLEK, get avond() { return avondNu; },
      naambordjes: { bekken: [-11.4, 0.5, -4.4], lab: [LX, 0.9, LZ + 1.2], kelder: [TX, 0.2, TZ + 1.3], pompen: [PX, 0.95, PZ], transport: [11.9, 0, 7.6], distributie: [11.2, 0.2, -3.1], woning: [12.1, 1.5, 4.3], meer: [-11.3, 0, 3.4] } };
  }
  window.Wereld = { maak };
})();
