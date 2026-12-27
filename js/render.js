// Renderer, GPU-generated PBR textures, volumetric-cloud sky, materials and the post stack.
let renderer, scene, camera, TEX = {}, noiseTex;
const FOG_D = 0.0019; // clear sea air
const U = { tGrit: { value: null }, tDebris: { value: null }, tWood: { value: null }, tSteel: { value: null }, giT: { value: null }, giO: { value: null }, giS: { value: null }, tNoise: { value: null }, tMark: { value: null }, tRefl: { value: null }, reflM: { value: null }, reflOn: { value: 1 }, time: { value: 0 } };
const g3 = v => `vec3(${v.toArray().map(x => x.toFixed(4)).join()})`;
const FOG_FN = () => `
vec3 fogColor2(vec3 d){ float s=max(dot(d,${g3(SUN)}),0.); return mix(vec3(.50,.58,.66),vec3(1.02,.90,.72),pow(s,5.)); }`;

const NOISE = `
float h21(vec2 p){ uvec2 q=uvec2(ivec2(p)); uint h=q.x*374761393u^q.y*668265263u; h=(h^(h>>13))*1274126177u; return float((h^(h>>16))&0xffffffu)/16777215.; }
vec2 h22(vec2 p){ return vec2(h21(p),h21(p+vec2(37.,91.))); }
float vn(vec2 p,float per){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per),b=mod(i+1.,per);
 return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y); }
float fbm(vec2 p,float per,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*vn(p+float(i)*per*3.,per); p*=2.; per*=2.; a*=.5; } return s/(1.-a*2.*.5*2.+a); }
vec3 vor(vec2 p,float per){ vec2 i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),c=mod(i+g,per),o=h22(c); float d=length(g+o-f); if(d<a){b=a;a=d;id=h21(c+7.);}else if(d<b)b=d; } return vec3(a,b-a,id); }
`;
// each surface: albedo a, height h (tile units), roughness r, metalness m, tint mask t
const SURF = {
  stone: `float n=fbm(u*6.,6.,5), f=fbm(u*70.,70.,3); vec3 v=vor(u*40.,40.); float pit=smoothstep(.16,.05,v.x)*step(.78,v.z); a=vec3(.80+.30*(n-.5)+.12*(f-.5))*vec3(1.,.985,.95); a*=1.-.35*pit; h=f*.0012+n*.002-pit*.002; r=.84;`,
  tile: `vec2 p=vec2(u.x*7.,u.y*5.); vec2 c=floor(p),q=fract(p); float id=h21(mod(c,vec2(7.,5.))+3.), w=abs(q.x-.5)*2.; float arc=sqrt(max(0.,1.-w*w*.96)), low=smoothstep(.72,1.,w), n=fbm(u*18.,18.,4); a=mix(vec3(.74,.70,.66),vec3(1.05,1.,.94),id)*(.72+.5*n); a*=1.-.62*low; a*=1.-.5*smoothstep(.10,.0,q.y); a=mix(a,vec3(.42,.46,.34),smoothstep(.60,.70,n)*.35); h=arc*.030+(1.-q.y)*.012; r=.86;`,
  brick: `vec2 p=u*vec2(8.,24.); p.x+=.5*mod(floor(p.y),2.); vec2 c=floor(p),q=fract(p); c.x=mod(c.x,8.); float id=h21(c+5.), gap=max(smoothstep(.10,.04,min(q.y,1.-q.y)),smoothstep(.035,.012,min(q.x,1.-q.x))), n=fbm(u*30.,30.,4); a=mix(vec3(.40,.17,.10),vec3(.66,.34,.21),id)*(.7+.6*n); a=mix(a,vec3(.58,.51,.42)*(.8+.4*n),gap); h=(1.-gap)*.004; r=.92;`,
  setts: `vec2 w=u+(vec2(fbm(u*22.,22.,4),fbm(u*22.+5.,22.,4))-.5)*.014; vec2 p=w*vec2(18.,20.); p.x+=.5*mod(floor(p.y),2.)+.3*h21(vec2(mod(floor(p.y),20.),4.))*0.; vec2 c=floor(p),q=fract(p)-.5; c.x=mod(c.x,18.); c.y=mod(c.y,20.); float id=h21(c+9.),i2=h21(c+31.); vec2 rn=h22(c+2.)-.5; q+=rn*.07; float n=fbm(u*26.,26.,4),k=fbm(u*64.,64.,3),f=fbm(u*150.,150.,2);
    vec2 hs=vec2(.375+.05*rn.x,.365+.05*rn.y); float d=length(max(abs(q)-hs+.085,0.))-.085+(n-.5)*.10+(k-.5)*.06, s=smoothstep(.035,-.055,d); a=mix(vec3(.225,.215,.205),vec3(.36,.335,.30),id); a=mix(a,vec3(.27,.245,.24),step(.72,i2)); a=mix(a,vec3(.40,.375,.335),step(.90,i2)*.7); a*=(.66+.46*n+.30*(f-.5)+.22*k); a*=1.-.35*smoothstep(.62,.70,k); vec3 dirt=mix(vec3(.105,.090,.072),vec3(.20,.175,.140),k)*(.75+.5*f); a=mix(dirt,a,smoothstep(.02,-.03,d)); a*=.80+.20*smoothstep(-.02,-.16,d); h=s*(.0062+dot(q,rn)*.012)+k*s*.0022+f*.0007; r=mix(.97,.74+.16*k,s);`,
  plaster: `float n=fbm(u*5.,5.,5), f=fbm(u*60.,60.,3); a=vec3(.86+.20*(n-.5)+.08*(f-.5)); h=f*.0012+n*.002; r=.9;`,
  paving: `vec2 p=u*8.; float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 c=floor(p),q=fract(p); c.x=mod(c.x,8.); float id=h21(c+3.), e=min(min(q.x,1.-q.x),min(q.y,1.-q.y)), gap=smoothstep(.045,.015,e), n=fbm(u*20.,20.,4); a=mix(vec3(.58,.47,.35),vec3(.72,.62,.48),id)*(.84+.32*n); a=mix(a,vec3(.36,.30,.23),gap); h=(1.-gap)*.004+n*.0012; r=.86;`,
  ground: `float big=fbm(u*6.,6.,5), mid=fbm(u*26.,26.,4); vec3 v=vor(u*170.,170.), v2=vor(u*75.,75.); float stone=smoothstep(.55,.15,v.x)*step(.35,v.z), s2=smoothstep(.5,.15,v2.x)*step(.6,v2.z);
    vec2 w=u+(vec2(fbm(u*8.,8.,4),fbm(u*8.+3.,8.,4))-.5)*.16; vec3 c=vor(w*3.,3.); float crack=smoothstep(.018,.0,c.y)*smoothstep(.42,.55,big+.06);
    a=mix(vec3(.105,.102,.098),vec3(.185,.178,.165),mid*.8+big*.3); a=mix(a,vec3(.27,.25,.23)*(.5+v.z),stone*.4); a=mix(a,vec3(.24,.23,.215)*(.5+v2.z*.8),s2*.45); a*=1.-.75*crack;
    a*=mix(.62,1.12,smoothstep(.3,.7,big)); h=(stone*.0011+s2*.0018+mid*.003+big*.006)-crack*.0032; r=.93-.12*stone-.15*(1.-big);`,
  paint: `float n=fbm(u*7.,7.,6), f=fbm(u*110.,110.,3), k=fbm(u*31.,31.,4); float st=fbm(vec2(u.x*46.,u.y*2.),1e4,4); st=vn(vec2(u.x*96.,u.y*6.),96.);
    float q=n*.60+k*.24+f*.08+st*.12; float rust=smoothstep(.635,.675,q); float edge=smoothstep(.60,.64,q)-rust; float stain=smoothstep(.50,.66,n*.6+st*.4); float scr=smoothstep(.985,1.,vn(vec2(u.x*14.+u.y*5.*0.,u.y*420.),420.))*step(.55,vn(u*9.,9.));
    vec3 ru=mix(vec3(.085,.034,.018),vec3(.24,.095,.04),f*.6+k*.5); a=vec3(.80+.2*n)*(1.-.25*smoothstep(.5,.75,st)); a=mix(a,vec3(.42,.27,.19),stain*.38); a*=1.-edge*.3; a=mix(a,ru,rust); a=mix(a,vec3(.42),scr*.6); t=(1.-rust)*(1.-scr*.7)*(1.-stain*.25);
    h=f*.0007+n*.001+rust*(f*.004-.0015); r=mix(.44+.22*n,.95,rust); m=scr*.5;`,
  concrete: `float n=fbm(u*5.,5.,6), f=fbm(u*50.,50.,4); vec3 v=vor(u*36.,36.); float pit=smoothstep(.2,.08,v.x)*step(.72,v.z); vec2 q=abs(fract(u*vec2(1.,2.))-.5); float seam=smoothstep(.494,.498,max(q.x,q.y)); vec2 hp=(fract(u*vec2(2.,4.)+.5)-.5)*vec2(1.,.5); float hole=smoothstep(.022,.016,length(hp));
    float st=fbm(vec2(u.x*22.,u.y*2.),22.,1)*fbm(u*3.,3.,3); a=mix(vec3(.25,.24,.225),vec3(.43,.415,.385),n*.8+f*.25); a*=1.-.5*smoothstep(.3,.5,st); a*=1.-.5*max(pit,max(seam*.7,hole)); h=f*.0016+n*.004-pit*.003-seam*.005-hole*.008; r=.86+.1*f;`,
  metal: `float n=fbm(u*6.,6.,5), f=fbm(u*90.,90.,3); vec3 v=vor(u*22.,22.); float br=vn(vec2(u.x*6.,u.y*380.),380.); a=vec3(.72+.28*n)*(.9+.12*v.z); h=f*.0004+br*.00025; r=.42+.3*n+.12*(f-.5)+.08*br; m=1.; float g=smoothstep(.62,.75,n*.8+f*.2); a=mix(a,vec3(.2,.1,.06),g*.7); r=mix(r,.9,g); m=1.-g*.8; t=1.-g;`,
  gun: `float f=fbm(u*120.,120.,3), n=fbm(u*7.,7.,4); float sc=smoothstep(.975,1.,vn(vec2(u.x*5.,u.y*330.),330.))*step(.5,vn(u*11.,11.)); a=vec3(.82+.36*n)+sc*.8; h=f*.0011; r=.72+.42*(n-.5)+.25*(f-.5)-sc*.2; m=1.;`,
  wood: `float pl=floor(u.y*6.), fy=fract(u.y*6.), sh=h21(vec2(pl,3.)); vec2 p=vec2(u.x*3.+sh*7.*0.,u.y*90.); float g=fbm(vec2(u.x*4.,u.y*110.+fbm(u*6.,6.,3)*9.),1e4,1); g=vn(vec2(u.x*5.,u.y*120.),120.)*.6+vn(vec2(u.x*12.,u.y*240.),240.)*.4; float n=fbm(u*5.,5.,5); float gap=smoothstep(.035,.0,min(fy,1.-fy));
    a=mix(vec3(.17,.105,.055),vec3(.42,.29,.17),g*.55+n*.45)*(.7+.5*sh); a*=1.-.85*gap; a=mix(a,vec3(.26,.24,.21),smoothstep(.45,.8,n)*.55); h=g*.0025-gap*.012; r=.8+.12*g;`,
  cloth: `vec2 w=u*110.; float a1=sin(w.x*6.2832)*.5+.5,b1=sin(w.y*6.2832)*.5+.5, c1=mod(floor(w.x)+floor(w.y),2.); float we=mix(a1,b1,c1); float n=fbm(u*4.,4.,5); a=vec3(.62+.5*n)*(.75+.3*we); h=we*.0011+n*.03; r=.95;`,
};
// lime plaster, trowelled by hand and painted
SURF.plaster = `float n=fbm(u*4.,4.,6), k=fbm(u*17.,17.,4), f=fbm(u*95.,95.,3), tr=vn(vec2(u.x*26.+k*3.,u.y*9.),1e4); a=vec3(.74+.20*(n-.5)+.12*(k-.5)+.05*(f-.5)); a*=mix(vec3(1.),vec3(.97,.92,.84),smoothstep(.48,.68,n)); a*=1.-.10*smoothstep(.64,.70,k); h=k*.0042+f*.0009+n*.004; r=.90-.10*n; t=.96;`;
// limestone slabs in rows
SURF.slabs = `float row=floor(u.y*5.),nb=3.+mod(row,2.),sx=u.x*nb,fx=fract(sx),fy=fract(u.y*5.),id=h21(vec2(floor(sx),row+3.)),i2=h21(vec2(floor(sx)+11.,row)); vec2 e=vec2(min(fx,1.-fx)/nb,min(fy,1.-fy)/5.); float n=fbm(u*6.,6.,6),f=fbm(u*80.,80.,3),k=fbm(u*24.,24.,4),d=min(e.x,e.y)+(k-.5)*.0030,j=smoothstep(.0034,.0012,d);
    a=mix(vec3(.47,.42,.34),vec3(.62,.57,.48),id)*(.86+.26*n+.12*(f-.5)); a=mix(a,a*vec3(.94,.98,1.04),i2*.8); a*=1.-.16*smoothstep(.56,.66,k); a=mix(a,vec3(.20,.18,.13),j*.8); h=smoothstep(.0008,.0075,d)*.0048+k*.0016+f*.0006+(fx-.5)*(i2-.5)*.004; r=.80-.14*id+.1*j;`;
function fsq(frag, uniforms = {}, extra = {}) { return new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv;\n' + frag, depthTest: false, depthWrite: false, ...extra }); }
let _qs, _qm; const _qc = { cam: null };
function drawQuad(mat, rt) {
  if (!_qs) { _qs = new THREE.Scene(); _qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); _qm.frustumCulled = false; _qs.add(_qm); _qc.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
  _qm.material = mat; renderer.setRenderTarget(rt); renderer.render(_qs, _qc.cam);
}
function bakeTexture(name, size, tile) {
  const body = `${NOISE} void surf(vec2 u,out vec3 a,out float h,out float r,out float m,out float t){ a=vec3(.5);h=0.;r=.8;m=0.;t=1.; ${SURF[name]} }`;
  const mk = type => new THREE.WebGLRenderTarget(size, size, { type, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const outs = [['map', THREE.HalfFloatType, 'gl_FragColor=vec4(a,t);'],
    ['normalMap', THREE.UnsignedByteType, `float e=1./${size}.,hx,hy; vec3 a2; float r2,m2,t2; surf(fract(vUv+vec2(e,0.)),a2,hx,r2,m2,t2); surf(fract(vUv+vec2(0.,e)),a2,hy,r2,m2,t2); gl_FragColor=vec4(normalize(vec3((h-hx)/e,(h-hy)/e,1.))*.5+.5,1.);`],
    ['orm', THREE.UnsignedByteType, 'gl_FragColor=vec4(1.,clamp(r,.04,1.),m,1.);']];
  const T = {}; for (const [k, ty, code] of outs) {
    const rt = mk(ty), mt = fsq(`${body} void main(){ vec3 a; float h,r,m,t; surf(vUv,a,h,r,m,t); ${code} }`); drawQuad(mt, rt); mt.dispose(); T[k] = rt.texture;
  }
  TEX[name] = T;
}
function bakeNoise() {
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  drawQuad(fsq(NOISE + 'void main(){ gl_FragColor=vec4(fbm(vUv*4.,4.,6),fbm(vUv*8.+5.,8.,5),fbm(vUv*32.,32.,3),vn(vUv*256.,256.)); }'), rt); noiseTex = rt.texture; U.tNoise.value = noiseTex;
}

/* ---------- sky: raymarched clouds baked once, in tiles, to an equirect map ---------- */
async function buildSky() { // fair-weather clouds over a deep blue, marched once in strips so no graphics card has to do it in one go
  const lo = coarse(), W = lo ? 1024 : 2048, H = W / 2, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }), m = fsq(`uniform sampler2D t; ${FOG_FN()}
    float den(vec3 p){ float h=(p.y-1.)/.42; if(h<0.||h>1.) return 0.; float b=textureLod(t,p.xz*.052+.13,0.).r*.62+textureLod(t,p.zx*.17+.4,0.).g*.38; float c=smoothstep(.50,.66,b); float e=textureLod(t,(p.xz+p.y*.8)*.55,0.).b*.6+textureLod(t,(p.zx-p.y*1.3)*1.4,0.).b*.4; return clamp(c*1.25-pow(h,1.6)*.95-(1.-smoothstep(0.,.10,h))*.6-e*.62,0.,1.); }
    void main(){ float ph=(vUv.x-.5)*6.28318530718, th=(vUv.y-.5)*3.14159265; vec3 d=vec3(cos(ph)*cos(th),sin(th),sin(ph)*cos(th)), S=${g3(SUN)}; float sn=max(dot(d,S),0.), up=clamp(d.y,0.,1.);
      vec3 hz=fogColor2(normalize(vec3(d.x,.05,d.z))), c=mix(vec3(.30,.56,.92),vec3(.045,.17,.50),pow(up,.55)); c=mix(c,hz,exp(-up*6.5)); c+=vec3(1.,.82,.55)*(pow(sn,8.)*.22+pow(sn,90.)*.5);
      if(d.y>.035){ float st=.42/d.y/34., T=1., g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 L=vec3(0.), p=d*(1./d.y); st=min(st,.09); for(int i=0;i<34;i++){ vec3 q=p+d*st*(float(i)+g); float k=den(q); if(k>.003){ float o=0.; for(int j=1;j<6;j++) o+=den(q+S*float(j)*.055); float sh=exp(-o*1.05), a=1.-exp(-k*st*46.); vec3 col=mix(vec3(.50,.60,.76),vec3(1.62,1.52,1.38),sh)*(.78+.3*clamp((q.y-1.)/.42,0.,1.)); L+=T*a*col; T*=1.-a; if(T<.02) break; } }
        float fd=smoothstep(.035,.20,d.y); c=mix(c,c*T+L,fd); }
      if(d.y<0.) c=mix(hz,vec3(.26,.24,.20),smoothstep(0.,-.12,d.y)); gl_FragColor=vec4(c,1.); }`, { t: { value: noiseTex } });
  rt.scissorTest = true; for (let i = 0; i < 16; i++) { rt.scissor.set(0, i * H / 16, W, H / 16); drawQuad(m, rt); renderer.getContext().flush(); if (i % 4 === 3) await new Promise(r => setTimeout(r)); } rt.scissorTest = false; m.dispose();
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  { // the soft light of the whole sky as nine numbers, so matt surfaces need no look-ups for it
    const w = 64, h = 32, t = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false }), q = fsq('uniform sampler2D t; void main(){ vec3 c=vec3(0.); for(int j=0;j<4;j++)for(int i=0;i<4;i++) c+=min(texture2D(t,vUv+(vec2(i,j)-1.5)/vec2(256.,128.)).rgb,vec3(20.)); gl_FragColor=vec4(c/16.,1.); }', { t: { value: rt.texture } }), D = new Float32Array(w * h * 4), S = Array.from({ length: 9 }, () => [0, 0, 0]), A = [Math.PI, 2.094395, 2.094395, 2.094395, .785398, .785398, .785398, .785398, .785398]; drawQuad(q, t); renderer.readRenderTargetPixels(t, 0, 0, w, h, D); t.dispose(); q.dispose();
    const Y = (x, y, z) => [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ph = ((i + .5) / w - .5) * 2 * Math.PI, th = ((j + .5) / h - .5) * Math.PI, c = Math.cos(th), y = Y(Math.cos(ph) * c, Math.sin(th), Math.sin(ph) * c), da = 2 * Math.PI / w * Math.PI / h * c, o = (j * w + i) * 4; for (let k = 0; k < 9; k++) for (let e = 0; e < 3; e++) S[k][e] += D[o + e] * y[k] * da * A[k]; }
    const V = S.map((s, k) => `vec3(${s.map(x => (x * [.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274][k]).toFixed(5)).join()})`), C = THREE.ShaderChunk, fn = `vec3 skySoft(vec3 n){ return max(${V[0]}+${V[1]}*n.y+${V[2]}*n.z+${V[3]}*n.x+${V[4]}*(n.x*n.y)+${V[5]}*(n.y*n.z)+${V[6]}*(3.*n.z*n.z-1.)+${V[7]}*(n.x*n.z)+${V[8]}*(n.x*n.x-n.y*n.y),vec3(0.)); }`;
    let e = C.envmap_physical_pars_fragment; const a = 'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );', b = 'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );'; if (!e.includes(a) || !e.includes(b)) throw Error('sky light'); e = e.replace(a, 'vec4 envMapColor = vec4(skySoft(worldNormal)*.31831,1.);').replace(b, `#ifdef MATT\n vec4 envMapColor = vec4(skySoft(reflectVec)*.31831,1.);\n#else\n ${b}\n#endif`); C.envmap_physical_pars_fragment = fn + '\n' + e; }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(rt.texture).texture; scene.environmentIntensity = 1.0;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: rt.texture } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=gl_Position.w*.99999; }',
    fragmentShader: `uniform sampler2D t; varying vec3 d; void main(){ vec3 n=normalize(d); vec2 u=vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5); vec3 c=textureLod(t,u,0.).rgb; float s=dot(n,${g3(SUN)}); c+=vec3(.5,.45,.36)*pow(max(s,0.),60.); gl_FragColor=vec4(c,1.); }` }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
}

/* ---------- materials ---------- */
function patchChunks() {
  const C = THREE.ShaderChunk;
  // light 0 is the sun with the fixed shadows, light 1 only carries the shadows of moving things
  C.lights_pars_begin += `\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    float moveShadow(sampler2D m,vec2 size,float bias,vec4 q){ vec3 c=q.xyz/q.w; c.z+=bias; if(c.x<.01||c.x>.99||c.y<.01||c.y>.99||c.z>1.) return 1.; vec2 p=c.xy*size-1.,i=floor(p),f=p-i; float s=0.; for(int y=0;y<3;y++)for(int x=0;x<3;x++){ float k=(x==0?1.-f.x:x==1?1.:f.x)*(y==0?1.-f.y:y==1?1.:f.y); s+=k*step(c.z,unpackRGBAToDepth(texture2D(m,(i+vec2(x,y)+.5)/size))); } return s*.25; }\n#endif\n`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,'); // lights out of reach cost nothing
  { const a = C.lights_fragment_begin.indexOf('DirectionalLight directionalLight;'); let s = C.lights_fragment_begin.slice(a); s = s.replace('#pragma unroll_loop_start', `float loose=1.;\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1\n if(receiveShadow) loose=moveShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,vDirectionalShadowCoord[1]);\n#endif\n#pragma unroll_loop_start`)
      .replace('#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )', '#if UNROLLED_LOOP_INDEX == 0\n #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )').replace('RE_Direct( directLight,', 'directLight.color*=loose; RE_Direct( directLight,').replace('material, reflectedLight );', 'material, reflectedLight );\n #endif'); C.lights_fragment_begin = C.lights_fragment_begin.slice(0, a) + s; }
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogP;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vFogP=mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vFogP; ${FOG_FN()}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG\n { vec3 fd=(vec4(vFogP,0.)*viewMatrix).xyz; float L=length(fd); fd/=max(L,1e-4); float hh=max(cameraPosition.y+fd.y*L*.5,0.); float f=1.-exp(-L*${FOG_D}*exp(-hh*.045)); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor2(fd),f); }\n#endif`;
}
const GI_PARS = `uniform sampler3D giT; uniform vec3 giO; uniform vec3 giS; uniform sampler2D tNoise; uniform float time;\n`;
const GI_HOOK = `
  { vec3 wN=inverseTransformDirection(normal,viewMatrix); vec4 gi=texture(giT,(wPos+wN*.75-giO)/giS); float sv=max(gi.a*gi.a*.25+gi.a*.75,.34);
    reflectedLight.indirectDiffuse*=sv; reflectedLight.indirectDiffuse+=gi.rgb*1.7*diffuseColor.rgb*(1.-metalness*0.); reflectedLight.indirectSpecular*=smoothstep(.02,.55,gi.a); reflectedLight.indirectSpecular+=gi.rgb*material.specularColor*.5; }
`;
function mat({ tex, color = 0xffffff, rough = 1, metal = 1, ns = 1, kind = 'std', grime = 0, matt = 0, ...o }) {
  const T = TEX[tex] || {};
  const m = new THREE.MeshStandardMaterial({ color, map: T.map || null, normalMap: T.normalMap || null, roughnessMap: T.orm || null, metalnessMap: T.orm || null, roughness: rough, metalness: metal, vertexColors: true, ...o });
  m.normalScale.set(ns, ns); if (kind === 'wall' || kind === 'pave' || kind === 'leaf' || matt) m.defines = { ...m.defines, MATT: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.userData.u || {});
    let f = s.fragmentShader, v = s.vertexShader;
    f = f.replace('#include <common>', '#include <common>\n' + GI_PARS + (kind.startsWith('gun') ? 'uniform sampler2D tWood; uniform sampler2D tSteel;\n' : '') + (kind === 'ground' ? 'uniform sampler2D tRefl; uniform sampler2D tMark; uniform mat4 reflM; uniform float reflOn; float puddle=0.;\n' : ''));
    f = f.replace('#include <map_fragment>', `vec3 wPos=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
      #ifdef USE_MAP
        vec4 tx=texture2D(map,vMapUv); diffuseColor.rgb*=tx.rgb;
        #ifdef USE_COLOR
          diffuseColor.rgb*=mix(vec3(1.),vColor.rgb,tx.a);
        #endif
      #elif defined(USE_COLOR)
        diffuseColor.rgb*=vColor.rgb;
      #endif
      ${kind === 'decal' ? 'diffuseColor.a*=tx.a;' : ''}`).replace('#include <color_fragment>', '');
    if (grime) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { float q=texture2D(tNoise,vec2(wPos.x+wPos.z,wPos.y*.35)*.11).r, q2=texture2D(tNoise,(wPos.xz+wPos.y)*.03).g; float lo=smoothstep(1.1,0.,wPos.y+q*1.2-.6); diffuseColor.rgb*=mix(1.,.45,lo*${grime.toFixed(2)}); diffuseColor.rgb*=mix(1.,.62+.65*q2,${grime.toFixed(2)}); roughnessFactor=mix(roughnessFactor,.35+.4*q,.4*smoothstep(.42,.6,q)); }`);
    if (kind === 'gun' || kind === 'gunpoly' || kind === 'gunwood') { // worn edges, smudges and grain: 'round' is how sharply the surface bends, so it finds the edges by itself
      f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        { float round=length(fwidth(normalize(vNormal)))/max(length(fwidth(vViewPosition)),1e-6), edge=smoothstep(150.,420.,round); vec4 z=texture2D(tNoise,vMapUv*.55), z2=texture2D(tNoise,vMapUv*2.3+.4); float wear=edge*smoothstep(.36,.60,z.r*.6+z2.g*.45);
          ${kind === 'gunwood' ? `vec3 wd=texture2D(tWood,vMapUv.yx*vec2(2.2,.55)+vec2(.13,.3)).rgb; diffuseColor.rgb=wd*(.55+.7*z.g)*vec3(.56,.62,.66); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.18,.10),wear*.5); diffuseColor.rgb*=mix(.55,1.,smoothstep(.25,.5,z2.r)); roughnessFactor=mix(.62,.36,wd.r)+wear*.2;`
          : `vec3 st=texture2D(tSteel,vMapUv.yx*vec2(1.25,3.1)).rgb*2.-1., s2=texture2D(tSteel,vMapUv*vec2(2.9,1.1)+.37).rgb*2.-1.; float gr=smoothstep(.44,.66,z.r*.6+z2.r*.5);
          ${kind === 'gun' ? 'diffuseColor.rgb*=clamp(1.+st.r*.75+s2.r*.35,.35,2.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.49,.47),clamp(wear*.8+edge*.05+smoothstep(.45,.9,st.r+s2.r*.5)*.25,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.062,.045),gr*.45); roughnessFactor=clamp(roughnessFactor+st.g*.28+s2.g*.14+gr*.28-wear*.2,.2,1.); metalnessFactor*=1.-gr*.5;' : '{ vec2 g=fract(vMapUv*vec2(34.,34.))-.5; g.x+=.0; float dt=smoothstep(.42,.12,length(g)), nr=smoothstep(.0042,.0012,length(fwidth(vMapUv))); diffuseColor.rgb*=1.+(dt-.4)*.55*nr; roughnessFactor+=.1*dt*nr; } diffuseColor.rgb*=clamp(1.+st.r*.35,.5,1.6); diffuseColor.rgb+=edge*.03+wear*.10; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.10,.085),gr*.14); roughnessFactor=clamp(.62+st.g*.22+gr*.25,.35,1.);'}`} }`);
    }
    if (kind === 'ground') {
      f = f.replace('#include <map_fragment>', '').replace('vec4 tx=texture2D(map,vMapUv); diffuseColor.rgb*=tx.rgb;', `
        vec4 nz=texture2D(tNoise,wPos.xz*.017), nz2=texture2D(tNoise,wPos.zx*.071+.3), nz3=texture2D(tNoise,wPos.xz*.31);
        vec4 tx=mix(texture2D(map,vMapUv),texture2D(map,vMapUv.yx*.61+.37),smoothstep(.42,.58,nz2.r)); diffuseColor.rgb*=tx.rgb*(.62+.8*nz.g);
        vec4 mk=texture2D(tMark,wPos.xz/112.+.5); float wear=smoothstep(.62,.42,nz3.r*.6+nz2.g*.4); diffuseColor.rgb=mix(diffuseColor.rgb,mk.rgb*.62*(.5+tx.g*2.),mk.a*wear*.82);
        float open=smoothstep(.12,.4,texture(giT,(wPos+vec3(0.,.8,0.)-giO)/giS).a); float pm=nz.r*.62+nz2.r*.28+nz3.g*.10; float damp=smoothstep(.44,.56,pm)*open; puddle=smoothstep(.535,.575,pm)*open;
        diffuseColor.rgb*=mix(1.,.48,damp); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.017,.015),puddle*.8);`);
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.42,damp*.85); roughnessFactor=mix(roughnessFactor,.05,puddle);');
      f = f.replace('#include <normal_fragment_maps>', `vec3 flatN=normal;\n#include <normal_fragment_maps>
        vec2 rp=(texture2D(tNoise,wPos.xz*.35+time*.012).rg-texture2D(tNoise,wPos.zx*.28-time*.015).rg)*.05; normal=normalize(mix(normal,flatN,puddle)); normal=normalize(normal+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz*puddle*.6);`);
      f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + GI_HOOK + `
        if(reflOn>.5){ vec4 q=reflM*vec4(wPos,1.); vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 ru=q.xy/q.w+wn.xz*(.14+.0*q.w); float w=max(damp*.75,puddle); float lod=mix(4.2,.0,puddle);
          vec3 rc=textureLod(tRefl,ru,lod).rgb; float c=saturate(dot(normalize(vViewPosition),normal)); float F=.022+.978*pow(1.-c,5.); F*=mix(.5,1.,puddle); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,min(rc,vec3(12.))*F,w); }`);
    } else if (kind === 'wall' || kind === 'pave') {
      f = f.replace('#include <common>', '#include <common>\nuniform sampler2D tGrit; uniform sampler2D tDebris; float worn=1.;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (kind === 'wall' ? `
        { vec3 fn=normalize(cross(dFdx(wPos),dFdy(wPos))); vec2 bu=abs(fn.x)>abs(fn.z)?wPos.zy+vec2(31.7*sign(fn.x),0.):wPos.xy+vec2(77.3*sign(fn.z),0.); float side=1.-step(.7,abs(fn.y)); if(side<.5) bu=wPos.xz; vec4 n1=texture2D(tNoise,bu*.043), n2=texture2D(tNoise,bu*.19+.37), n3=texture2D(tNoise,vec2(bu.x*.62,bu.y*.028));
          float g1=dot(texture2D(tGrit,bu*.62).rgb,vec3(.33))/.235, g2=.72+.56*n2.b, l=dot(tx.rgb,vec3(.3,.6,.1)), red=smoothstep(.13,.24,(tx.r-tx.b)/(tx.r+tx.g+tx.b));
          float low=smoothstep(1.7,0.,wPos.y+(n2.r-.5)*1.8), q=n1.r*.58+n2.g*.30+(g1*.5)*.12+low*.045; worn=smoothstep(.545,.560,q)*side; float lip=smoothstep(.525,.547,q)*(1.-worn)*side;
          vec3 coat=vColor.rgb*(.42+.40*g1+.20*g2)*(.86+.34*(n1.g-.2)); vec3 old=mix(tx.rgb*1.25,vColor.rgb*clamp(l/.36,0.,1.35),.42*(1.-red)); diffuseColor.rgb=mix(coat,old,worn); diffuseColor.rgb*=1.-.20*lip;
          float run=smoothstep(.47,.72,n3.g)*side; diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.66,.60),run*.75); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.55,.47),low*.72*side*(.5+n2.r)); diffuseColor.rgb*=.90+.20*n1.b; roughnessFactor=mix(.93,.86,n2.r); }` : `
        { vec4 n1=texture2D(tNoise,wPos.xz*.021), n2=texture2D(tNoise,wPos.zx*.13+.3); float op=texture(giT,(wPos+vec3(0.,.7,0.)-giO)/giS).a; vec4 n3=texture2D(tNoise,wPos.xz*.41); float g1=dot(texture2D(tGrit,wPos.xz*.47).rgb,vec3(.33))/.235, g2=.72+.56*n2.b; diffuseColor.rgb*=(.80+.42*(n1.r-.10))*(.80+.44*n3.g)*(.38+.42*g1+.24*g2); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.82,.74),smoothstep(.46,.62,n1.g*.6+n2.r*.4)*.6); float nr=smoothstep(.55,.2,op+(n2.g-.5)*.5); vec3 db=texture2D(tDebris,wPos.xz*.55).rgb; float heap=smoothstep(.50,.62,nr*.42+n2.r*.40+n3.r*.24); diffuseColor.rgb=mix(diffuseColor.rgb,db*vec3(.62,.58,.52),heap*.80); diffuseColor.rgb*=1.-.26*nr; diffuseColor.rgb*=1.-.30*smoothstep(.60,.74,n1.b*.5+n2.g*.5); roughnessFactor*=1.-.18*smoothstep(.52,.64,n2.r); }`)); if (kind === 'wall') f = f.replace('#include <normal_fragment_maps>', 'vec3 flatN=normal;\n#include <normal_fragment_maps>\n normal=normalize(mix(flatN,normal,.22+.78*worn));'); f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + GI_HOOK);
    } else f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + GI_HOOK);
    if (kind === 'hill') f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { vec3 hn=normalize(vNormal); hn=(vec4(hn,0.)*viewMatrix).xyz; vec4 a=texture2D(tNoise,wPos.xz*.0061), b=texture2D(tNoise,wPos.xz*.027+.4), c=texture2D(tNoise,vec2(wPos.x+wPos.z,wPos.y*2.2)*.021), e=texture2D(tNoise,wPos.zx*.11+.2);
        float steep=smoothstep(.80,.60,abs(hn.y)+(b.r-.5)*.5), bush=smoothstep(.50,.56,b.g*.55+e.r*.45+(a.r-.5)*.5)*(1.-steep*.75); vec3 grass=mix(vec3(.150,.150,.066),vec3(.265,.225,.115),smoothstep(.35,.65,a.g)); vec3 rock=mix(vec3(.23,.195,.15),vec3(.44,.39,.31),smoothstep(.34,.66,c.r))*(.7+.6*e.g);
        vec3 g=mix(grass*(.72+.56*e.g),rock,steep); g=mix(g,vec3(.045,.066,.028)*(.6+.9*e.b),bush*.92); diffuseColor.rgb=g*(.55+.45*diffuseColor.rgb/max(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),.01)); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec4 q=texture2D(tNoise,wPos.xz*.031+wPos.y*.012), r=texture2D(tNoise,wPos.zx*.09+wPos.y*.03); normal=normalize(normal+(viewMatrix*vec4((q.r-.5)*1.5+(r.r-.5)*.9,0.,(q.g-.5)*1.5+(r.g-.5)*.9,0.)).xyz); }');
    if (kind === 'leaf') { // the sun shines through leaves, and a light wind moves them
      v = v.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', '#include <begin_vertex>\n if(position.y>.12&&position.y<16.){ float w=sin(time*1.3+position.x*.7+position.z*.5)*.6+sin(time*3.1+position.x*3.+position.y*4.+position.z*2.)*.4; transformed+=vec3(.018,.006,.013)*w; }');
      f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float s=reflectedLight.directDiffuse.g+reflectedLight.directDiffuse.r; reflectedLight.directDiffuse+=reflectedLight.directDiffuse*vec3(.30,.34,.05); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.20,.24,.08); }');
    }
    if (kind === 'body') { // soldiers and gloves: per-vertex material + procedural weave / camo
      v = v.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat; varying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat=aMat; vBind=position;');
      f = f.replace('#include <common>', `#include <common>\nvarying vec3 vMat; varying vec3 vBind; uniform vec3 camoA; uniform vec3 camoB; uniform vec3 camoC; uniform vec3 gear;
        vec4 tri(sampler2D t,vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }`);
      f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor=vMat.x; vec3 bn=normalize(cross(dFdx(vBind),dFdy(vBind))+1e-9); vec4 k1=tri(tNoise,vBind*1.15,bn), k2=tri(tNoise,vBind*2.6+.4,bn); if(vMat.y>.5){ vec3 pb=floor(vBind*230.)/230.; vec3 w=pow(abs(bn),vec3(4.)); w/=w.x+w.y+w.z; k1=textureLod(tNoise,pb.zy*1.6,1.)*w.x+textureLod(tNoise,pb.xz*1.6,1.)*w.y+textureLod(tNoise,pb.xy*1.6,1.)*w.z; k2.r=textureLod(tNoise,pb.xy*2.9+pb.zz*1.7,1.).r; }
        vec3 cm=mix(camoA,camoB,smoothstep(.49,.51,k1.r*.7+k2.b*.3)); cm=mix(cm,camoC,smoothstep(.545,.56,k2.r*.75+k1.b*.25)); diffuseColor.rgb=mix(diffuseColor.rgb*gear,cm,vMat.y);
        float dirt=k2.g; diffuseColor.rgb*=.72+.55*dirt; float fd=clamp(1.-length(vViewPosition)*.11,0.,1.); float wv=(sin(vBind.x*2400.)*sin(vBind.y*2400.)+sin(vBind.z*2400.)*sin(vBind.y*2400.))*fd*vMat.z; diffuseColor.rgb*=1.+.14*wv;`);
      f = f.replace('#include <normal_fragment_maps>', `{ vec3 gp=vec3(tri(tNoise,vBind*7.,bn).b-.5,tri(tNoise,vBind*7.+.31,bn).b-.5,tri(tNoise,vBind*7.+.67,bn).b-.5); normal=normalize(normal+gp*.9*vMat.z); }`);
    }
    if (kind === 'soldier' || kind === 'body') f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float nv=saturate(dot(normal,normalize(vViewPosition))); vec3 wn=inverseTransformDirection(normal,viewMatrix); reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.30+.30*pow(1.-nv,3.)*(.6+.4*wn.y))+vec3(.80,.90,1.)*.10*pow(1.-nv,4.)*(.55+.45*wn.y); }`); // a little sky light on cloth edges, so nobody melts into a dark wall
    s.fragmentShader = f; s.vertexShader = v;
  };
  m.customProgramCacheKey = () => kind + grime + matt; return m;
}

/* ---------- planar reflections for the puddles ---------- */
const Mirror = {
  init() { this.cam = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.M = new THREE.Matrix4(); U.tRefl.value = this.rt.texture; U.reflM.value = this.M; },
  render(hide) {
    const c = this.cam, e = camera.matrixWorld.elements, p = v3(e[12], -e[13], e[14]), f = v3(-e[8], e[9], -e[10]), up = v3(e[4], -e[5], e[6]);
    c.position.copy(p); c.up.copy(up).negate(); c.up.set(e[4], -e[5], e[6]); c.lookAt(p.clone().add(f)); c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    this.M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane(v3(0, 1, 0), 0.01).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q));
    P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false);
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); hide.forEach((o, i) => o.visible = vis[i]);
  }
};

/* ---------- post: AO, bloom, light shafts, filmic grade ---------- */
const QUALITY = {
  phone: { scale: .85, msaa: 2, ao: 0, refl: 0, shadow: 1024, rays: 1 },
  low: { scale: .7, msaa: 0, taa: 1, ao: 0, refl: 0, shadow: 2048, rays: 0 }, medium: { scale: .72, msaa: 0, taa: 1, ao: 1, refl: .35, shadow: 4096, rays: 1 },
  high: { scale: .85, msaa: 0, taa: 1, ao: 1, refl: .5, shadow: 6144, rays: 1 }, ultra: { scale: 1.25, msaa: 0, taa: 1, ao: 1, refl: .75, shadow: 8192, rays: 1 },
};
const Post = {
  q: null, dyn: 1, damage: 0, flash: 0, ads: 0, hurt: 0,
  init() {
    const lin = { type: THREE.HalfFloatType, depthBuffer: false }, u = {}, n = v => ({ value: v }); this.mk = () => new THREE.WebGLRenderTarget(4, 4, lin);
    this.ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.h = [this.mk(), this.mk()]; this.was = new THREE.Matrix4(); this.ao = this.mk(); this.ao2 = this.mk(); this.ray = this.mk(); this.ray2 = this.mk(); this.b = [...Array(6)].map(this.mk); this.b2 = [...Array(6)].map(this.mk);
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    const LZ = 'uniform sampler2D tD; uniform vec2 nf; float lz(vec2 u){ float d=texture2D(tD,u).x; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }\n';
    this.mAO = fsq(LZ + `uniform vec2 px,tn; uniform float seed; vec3 vp(vec2 u){ float z=lz(u); return vec3((u*2.-1.)*tn*z,-z); }
      void main(){ vec3 p=vp(vUv); if(p.z<-120.){gl_FragColor=vec4(1.);return;} vec3 a=vp(vUv+vec2(px.x,0.))-p,b=p-vp(vUv-vec2(px.x,0.)),c=vp(vUv+vec2(0.,px.y))-p,d=p-vp(vUv-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); float R=p.z>-1.1?.05:.85; float rs=min(R/(-p.z*tn.y*2.),.16); float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+seed*5.588238,vec2(.06711056,.00583715)))); float o=0.;
        for(int i=0;i<16;i++){ float k=(float(i)+ig)/16.,an=float(i)*2.39996+ig*6.2832; vec2 q=vUv+vec2(cos(an)*tn.y/tn.x,sin(an))*rs*k; vec3 v=vp(q)-p; float vv=dot(v,v); float f=max(1.-vv/(R*R),0.); o+=max(dot(v,n)-.012-.0022*-p.z,0.)/sqrt(vv+1e-5)*f; }
        gl_FragColor=vec4(pow(clamp(1.-o/16.*2.3,0.,1.),1.25)); }`, { tD: n(null), nf: n(new THREE.Vector2()), px: n(new THREE.Vector2()), tn: n(new THREE.Vector2()), seed: n(0) });
    // Smooth edges by blending each frame with the ones before it: the camera is nudged by part of a pixel every frame and the old picture is moved to where things are now.
    this.mTAA = fsq(LZ + `uniform sampler2D t,h,tAO; uniform mat4 re; uniform vec2 px; uniform float first;
      vec3 C(vec2 u){ vec3 c=min(texture2D(t,u).rgb,vec3(60.)); return c/(1.+max(c.r,max(c.g,c.b))); } vec3 Y(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25))); } vec3 R(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
      vec3 H(vec2 u){ vec2 p=u/px,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2; vec2 a=(c-1.)*px,b=(c+w2/w)*px,d=(c+2.)*px; vec4 s=vec4(texture2D(h,vec2(b.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture2D(h,vec2(a.x,b.y)).rgb,1.)*w0.x*w.y+vec4(texture2D(h,b).rgb,1.)*w.x*w.y+vec4(texture2D(h,vec2(d.x,b.y)).rgb,1.)*w3.x*w.y+vec4(texture2D(h,vec2(b.x,d.y)).rgb,1.)*w.x*w3.y; vec3 r=max(s.rgb/s.a,0.); return r/(1.+max(r.r,max(r.g,r.b))); }
      void main(){ vec3 c=C(vUv),m=vec3(0.),q=vec3(0.); vec2 bu=vUv; float bd=1.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 u=vUv+vec2(x,y)*px; vec3 s=Y(C(u)); m+=s; q+=s*s; if(x*y!=0||(x==0&&y==0)){ float d=texture2D(tD,u).x; if(d<bd){bd=d;bu=u;} } }
        float ao=texture2D(tAO,vUv).r, l=max(c.r,max(c.g,c.b)); ao=mix(ao,1.,smoothstep(.45,.75,l)*.6); vec2 was=vUv; if(lz(bu)>1.15){ vec4 p=re*vec4(bu*2.-1.,bd*2.-1.,1.); was+=p.xy/p.w*.5+.5-bu; }
        vec3 un=c/(1.-min(l,.985))*ao; c=un/(1.+max(un.r,max(un.g,un.b))); m/=9.; q=sqrt(max(q/9.-m*m,0.)); vec3 k=R(m); float ml=max(k.r,max(k.g,k.b)); float as=mix(ao,1.,ml*(1.-ao)); vec3 o=Y(H(was)), e=q*1.15+.002, mm=m*as; vec3 dv=o-mm, a=abs(dv/e); float n=max(a.x,max(a.y,a.z)); if(n>1.) o=mm+dv/n; vec3 old=max(R(o),0.);
        float mv=length((was-vUv)/px), w=mix(.08,.20,smoothstep(.5,24.,mv)); if(first>.5||was.x<0.||was.y<0.||was.x>1.||was.y>1.) w=1.; vec3 r=mix(old,c,w); r=r/max(1.-max(r.r,max(r.g,r.b)),.015); gl_FragColor=vec4(r,1.); }`, { t: n(null), h: n(null), tAO: n(null), tD: n(null), nf: n(new THREE.Vector2()), re: n(new THREE.Matrix4()), px: n(new THREE.Vector2()), first: n(1) });
    // enlarges the picture along its edges instead of blurring across them, then sharpens a little
    this.mScale = fsq(`uniform sampler2D t; uniform vec2 px; uniform float sharp; vec3 T(vec2 u){ return texture2D(t,u).rgb; } float L(vec3 c){ return c.g+.5*(c.r+c.b); }
      void main(){ vec2 p=vUv/px-.5, b=floor(p), f=p-b; vec2 o=(b+.5)*px; vec3 c00=T(o),c10=T(o+vec2(px.x,0.)),c01=T(o+vec2(0.,px.y)),c11=T(o+px); vec3 q[8]; q[0]=T(o+vec2(0.,-1.)*px);q[1]=T(o+vec2(1.,-1.)*px);q[2]=T(o+vec2(-1.,0.)*px);q[3]=T(o+vec2(2.,0.)*px);q[4]=T(o+vec2(-1.,1.)*px);q[5]=T(o+vec2(2.,1.)*px);q[6]=T(o+vec2(0.,2.)*px);q[7]=T(o+vec2(1.,2.)*px);
        float a=L(c00),bb=L(c10),c=L(c01),d=L(c11); vec2 g0=vec2(bb-L(q[2]),c-L(q[0])),g1=vec2(L(q[3])-a,d-L(q[1])),g2=vec2(d-L(q[4]),L(q[6])-a),g3=vec2(L(q[5])-c,L(q[7])-bb); vec2 dir=mix(mix(g0,g1,f.x),mix(g2,g3,f.x),f.y); float l=length(dir); dir=l>.012?dir/l:vec2(1.,0.); float e=smoothstep(.02,.35,l);
        float st=max(abs(dir.x),abs(dir.y)); vec2 ln=vec2(1.+(1./st-1.)*e,1.-.5*e); float lob=.5-.29*e, cl=1./lob; vec3 s=vec3(0.); float w=0.;
        #define TAP(O,C) { vec2 v=O-f; v=vec2(dot(v,dir),dot(v,vec2(-dir.y,dir.x)))*ln; float d2=min(dot(v,v),cl); float wb=.4*d2-1.,wa=lob*d2-1.; wb*=wb; wa*=wa; wb=1.5625*wb-.5625; float k=wb*wa; s+=(C)*k; w+=k; }
        TAP(vec2(0.),c00) TAP(vec2(1.,0.),c10) TAP(vec2(0.,1.),c01) TAP(vec2(1.),c11) TAP(vec2(0.,-1.),q[0]) TAP(vec2(1.,-1.),q[1]) TAP(vec2(-1.,0.),q[2]) TAP(vec2(2.,0.),q[3]) TAP(vec2(-1.,1.),q[4]) TAP(vec2(2.,1.),q[5]) TAP(vec2(0.,2.),q[6]) TAP(vec2(1.,2.),q[7])
        vec3 lo=min(min(c00,c10),min(c01,c11)),hi=max(max(c00,c10),max(c01,c11)); vec3 r=clamp(s/w,lo,hi); vec3 av=(q[0]+q[1]+q[2]+q[3]+q[4]+q[5]+q[6]+q[7])*.125; r=clamp(r+clamp(r-av,-.08,.08)*sharp,0.,1.); gl_FragColor=vec4(r,1.); }`, { t: n(null), px: n(new THREE.Vector2()), sharp: n(.35) });
    this.mBlur = fsq(LZ + 'uniform sampler2D t; uniform vec2 dir; void main(){ float z=lz(vUv),s=0.,w=0.; for(int i=-3;i<4;i++){ vec2 q=vUv+dir*float(i); float k=exp(-abs(lz(q)-z)/(z*.02+.01))*(1.-abs(float(i))*.2); s+=texture2D(t,q).r*k; w+=k; } gl_FragColor=vec4(s/w); }', { t: n(null), tD: n(null), nf: n(new THREE.Vector2()), dir: n(new THREE.Vector2()) });
    this.mDown = fsq('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x,float y){ vec3 c=min(texture2D(t,vUv+vec2(x,y)*px).rgb,vec3(30.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.8,2.4,l)/(1.+l*.12);} return c; } void main(){ vec3 c=s(0.,0.)*.125+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+(s(0.,2.)+s(0.,-2.)+s(2.,0.)+s(-2.,0.))*.0625+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125; gl_FragColor=vec4(c,1.); }', { t: n(null), px: n(new THREE.Vector2()), first: n(0) });
    this.mUp = fsq('uniform sampler2D t,t2; uniform vec2 px; vec3 s(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px).rgb; } void main(){ vec3 c=s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.); gl_FragColor=vec4(c/16.*.85+texture2D(t2,vUv).rgb,1.); }', { t: n(null), t2: n(null), px: n(new THREE.Vector2()) });
    this.mRay = fsq('uniform sampler2D t,tD; uniform vec2 sun; uniform float pass; void main(){ vec2 d=(sun-vUv); d*=min(1.,.75/max(length(d),1e-3)); float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 s=vec3(0.); float w=1.; for(int i=0;i<20;i++){ float k=(float(i)+ig)/20.; vec2 q=vUv+d*k*(pass>.5?.12:1.); if(pass>.5) s+=texture2D(t,q).rgb/20.; else { float sky=step(.9999,texture2D(tD,q).x)*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); s+=min(texture2D(t,q).rgb,vec3(5.))*sky*smoothstep(.55,.0,length(q-sun))*(1.-k*.7)/20.; } } gl_FragColor=vec4(s,1.); }', { t: n(null), tD: n(null), sun: n(new THREE.Vector2()), pass: n(0) });
    this.mOut = fsq(`uniform sampler2D t,tAO,tB,tR; uniform vec2 px; uniform float time,rayK,damage,hurt,flash,ads,aspect,expo,haze; uniform sampler2D tD; uniform vec2 nf;
      vec3 aces(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec3 tm(vec2 u){ return texture2D(t,u).rgb; }
      void main(){ vec2 c=vUv-.5; float r2=dot(c,c); vec2 ca=c*r2*(.0008+damage*.03); vec3 col=vec3(tm(vUv+ca).r,tm(vUv).g,tm(vUv-ca).b);
        float near=0.; if(ads>.05){ float d=texture2D(tD,vUv).x,z=nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); near=ads*smoothstep(.27,.09,z); if(near>.02){ vec3 s=col; float w=1.; for(int i=0;i<14;i++){ float k=float(i)+.5,a=k*2.39996,r=sqrt(k/14.)*near*11.; vec2 q=vUv+vec2(cos(a),sin(a))*r*px; float e=texture2D(tD,q).x; float v=smoothstep(.55,.30,nf.x*nf.y/(nf.y-e*(nf.y-nf.x))); s+=tm(q)*v; w+=v; } col=s/w; } }
        vec3 n4=(tm(vUv+vec2(px.x,0.))+tm(vUv-vec2(px.x,0.))+tm(vUv+vec2(0.,px.y))+tm(vUv-vec2(0.,px.y)))*.25; vec3 dt=col-n4; col=max(col+clamp(dt,-.12,.12)*.45*(1.-min(near*8.,1.)),0.);
        float ao=texture2D(tAO,vUv).r; float l=dot(col,vec3(.3,.6,.1)); col*=mix(ao,1.,smoothstep(.8,3.,l)*.6);
        col+=texture2D(tB,vUv).rgb*.085+texture2D(tR,vUv).rgb*rayK*vec3(1.,.8,.58); col+=flash;
        col=max(col-haze,0.); col=aces(col*expo); float g=dot(col,vec3(.2126,.7152,.0722)); col=max(mix(vec3(g),col,.94-hurt*.6),0.); col=mix(col*vec3(.97,.995,1.04),col*vec3(1.02,1.0,.965),smoothstep(.03,.5,g)); col=mix(col,col*col*(3.-2.*col),.24);
        float vg=1.-smoothstep(.22,.95,length(c*vec2(mix(1.,aspect*.75,.5),1.))*(1.0+ads*.35)); col*=mix(.88,1.,vg); col=mix(col,vec3(.32,.0,.0)*(.35+g),clamp(damage*smoothstep(.12,.55,length(c))*1.2,0.,.85));
        col=pow(max(col,0.),vec3(1./2.2)); col+=(h(gl_FragCoord.xy+fract(time)*91.)-.5)*.006; gl_FragColor=vec4(col,1.); }`,
      { t: n(null), tAO: n(null), tB: n(null), tR: n(null), px: n(new THREE.Vector2()), time: n(0), rayK: n(0), damage: n(0), hurt: n(0), flash: n(0), ads: n(0), aspect: n(1), expo: n(1.5), haze: n(0), tD: n(null), nf: n(new THREE.Vector2()) });
  },
  setQuality(name) {
    const q = this.q = QUALITY[name]; this.name = name; this.dyn = 1; U.reflOn.value = q.refl ? 1 : 0;
    if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); }
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    if (window.sun && sun.shadow.mapSize.x !== q.shadow) { const s = Math.min(coarse() ? 2048 : q.shadow, renderer.capabilities.maxTextureSize); sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; Sun.dirty = true; Sun.move.shadow.mapSize.setScalar(s > 3000 ? 2048 : 1024); Sun.move.shadow.map?.dispose(); Sun.move.shadow.map = null; }
    this.resize();
  },
  resize() {
    const w = innerWidth || 1280, h = innerHeight || 720, d = Math.min(devicePixelRatio || 1, 1.5) * this.q.scale * this.dyn; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * Math.min(devicePixelRatio || 1, 1.5)), Math.round(h * Math.min(devicePixelRatio || 1, 1.5)), false);
    const W = Math.max(64, Math.round(w * d)), H = Math.max(64, Math.round(h * d)); this.W = W; this.H = H; this.rt.setSize(W, H); this.ldr.setSize(W, H); this.h.forEach(r => r.setSize(this.q.taa ? W : 4, this.q.taa ? H : 4)); this.fresh = true;
    const s = (r, k) => r.setSize(Math.max(2, W >> k), Math.max(2, H >> k)); s(this.ao, 1); s(this.ao2, 1); s(this.ray, 2); s(this.ray2, 2); this.b.forEach((r, i) => { s(r, i + 1); s(this.b2[i], i + 1); });
    Mirror.rt.setSize(Math.max(64, Math.round(W * (this.q.refl || .1))), Math.max(64, Math.round(H * (this.q.refl || .1)))); camera.aspect = w / h; camera.updateProjectionMatrix();
  },
  render(time, hide) {
    const q = this.q, f = this.fr = (this.fr || 0) + 1, both = this.name === 'ultra' || f < 3; // shadows and reflections take turns: half the cost, no visible lag
    Sun.before(both || f % 2 === 0); if (q.refl && MAP?.wet && (both || f % 2)) Mirror.render(hide);
    const PE = camera.projectionMatrix.elements, vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()), hal = (i, b) => { let r = 0, s = 1; while (i) { s /= b; r += s * (i % b); i = Math.floor(i / b); } return r - .5; }, jx = q.taa ? hal(f % 8 + 1, 2) * 2 / this.W : 0, jy = q.taa ? hal(f % 8 + 1, 3) * 2 / this.H : 0; PE[8] += jx; PE[9] += jy;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, camera); Sun.after(); PE[8] -= jx; PE[9] -= jy;
    const nf = [camera.near, camera.far], D = this.rt.depthTexture, ty = Math.tan(camera.fov * Math.PI / 360);
    if (q.ao) {
      let u = this.mAO.uniforms; u.tD.value = D; u.nf.value.set(...nf); u.px.value.set(1 / this.W, 1 / this.H); u.seed.value = q.taa ? f % 8 : 0; u.tn.value.set(ty * camera.aspect, ty); drawQuad(this.mAO, this.ao);
      u = this.mBlur.uniforms; u.tD.value = D; u.nf.value.set(...nf); u.t.value = this.ao.texture; u.dir.value.set(2 / this.W, 0); drawQuad(this.mBlur, this.ao2); u.t.value = this.ao2.texture; u.dir.value.set(0, 2 / this.H); drawQuad(this.mBlur, this.ao);
    }
    let pic = this.rt.texture; if (q.taa) { // vp takes the world to the screen; its inverse and last frame's version say where each pixel was
      const u = this.mTAA.uniforms, [a, b] = this.h; u.t.value = pic; u.tD.value = D; u.h.value = a.texture; u.tAO.value = q.ao ? this.ao.texture : this.white; u.nf.value.set(...nf); u.px.value.set(1 / this.W, 1 / this.H); u.re.value.copy(vp).invert().premultiply(this.was); u.first.value = this.fresh ? 1 : 0; this.fresh = false; drawQuad(this.mTAA, b); this.h.reverse(); pic = b.texture; } this.was.copy(vp);
    let src = pic, sw = this.W, sh = this.H; const dn = this.mDown.uniforms, up = this.mUp.uniforms;
    this.b.forEach((r, i) => { dn.t.value = src; dn.px.value.set(1 / sw, 1 / sh); dn.first.value = i === 0 ? 1 : 0; drawQuad(this.mDown, r); src = r.texture; sw = r.width; sh = r.height; });
    for (let i = 4; i >= 0; i--) { up.t.value = src; up.t2.value = this.b[i].texture; up.px.value.set(1 / this.b[i + 1].width, 1 / this.b[i + 1].height); drawQuad(this.mUp, this.b2[i]); src = this.b2[i].texture; }
    let rk = 0; const o = this.mOut.uniforms;
    if (q.rays) {
      const f = camera.getWorldDirection(v3()).dot(SUN); if (f > .1) {
        const s = SUN.clone().multiplyScalar(500).add(camera.position).project(camera), u = this.mRay.uniforms; u.sun.value.set(s.x * .5 + .5, s.y * .5 + .5); u.tD.value = D; u.t.value = this.rt.texture; u.pass.value = 0; drawQuad(this.mRay, this.ray); u.t.value = this.ray.texture; u.pass.value = 1; drawQuad(this.mRay, this.ray2); rk = .14 * smooth(.1, .6, f);
      }
    }
    o.t.value = pic; o.tAO.value = q.ao && !q.taa ? this.ao.texture : this.white; o.tB.value = src; o.tR.value = rk ? this.ray2.texture : this.black; o.rayK.value = rk; o.px.value.set(1 / this.W, 1 / this.H); o.time.value = time;
    o.tD.value = D; o.nf.value.set(...nf); o.damage.value = this.damage; o.hurt.value = this.hurt; o.flash.value = this.flash; o.ads.value = this.ads; o.aspect.value = camera.aspect; const mn = Game.state === 'menu'; o.expo.value = 1.27;
    const up2 = this.W < renderer.domElement.width * .97; drawQuad(this.mOut, up2 ? this.ldr : null); if (up2) { const u = this.mScale.uniforms; u.t.value = this.ldr.texture; u.px.value.set(1 / this.W, 1 / this.H); drawQuad(this.mScale, null); }
  }
};
