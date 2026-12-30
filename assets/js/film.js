// A short film of our own house, drawn live. Units are feet: x east, y up, z towards the road.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const $=s=>document.querySelector(s),Q=new URLSearchParams(location.search),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k;
const ease=(t,a,b)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k)},calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;

/* ---------- words: the same settings and guest links as the real invitation ---------- */
let cfg=GP.loadConfig();const guest=GP.readGuest(),preview=Q.has('preview')&&parent!==window;
let lang=guest.lang||cfg.lang||'te',W;
const who=()=>guest.name||W.guestFallback||'';
function words(){W={...cfg.text.en,...cfg.text[lang]};document.documentElement.lang=lang;
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=W[e.dataset.t]||'');$('#hello').textContent=W.dear;$('#who').textContent=$('#who2').textContent=who();
 $('#soundSay').textContent=W.filmSound;$('#skip').textContent=W.filmSkip;$('#lang').textContent=lang=='te'?'English':'తెలుగు';$('#map').href=cfg.event.mapUrl||'#';$('#map').hidden=!cfg.event.mapUrl;$('#sound').hidden=cfg.music?.enabled===false;document.title=`${W.title1} ${W.title2} · ${who()}`;
 const ist=d=>Math.floor((+d+198e5)/864e5),when=new Date(cfg.event.start+':00+05:30'),d=ist(when)-ist(Date.now()),L=$('#left'),N=$('#note');L.replaceChildren();N.hidden=true;
 if(d>0){const b=document.createElement('b'),s=document.createElement('span');b.textContent=d;s.textContent=W.filmLeft;L.append(b,s)}else if(d<=0){N.dataset.k=d?'countdownDone':'countdownToday';N.textContent=W[N.dataset.k]||'';N.hidden=!N.textContent}
 // order of the day, blessings and photo
 const S=(cfg.schedule||[]).filter(x=>x&&(x[lang]||x.en||x.te)),ol=$('#sched ol');ol.replaceChildren(...S.map(x=>{const li=document.createElement('li'),t=document.createElement('time'),b=document.createElement('b');t.textContent=clock(x.time);b.textContent=x[lang]||x.en||x.te;li.dataset.k='schedule';li.append(t,b);return li}));$('#sched').hidden=!S.length;
 const B=String(W.blessings||'').split(/\n+/).map(x=>x.trim()).filter(Boolean),P=cfg.blessingPhoto||'',im=$('#bless img');$('#bless div').replaceChildren(...B.map(x=>{const p=document.createElement('p');p.textContent=x;return p}));im.hidden=!P;if(P)im.src=P;$('#bless').hidden=!B.length&&!P;
 $('.sub').hidden=!W.filmInvite;$('#more').hidden=!S.length&&!B.length&&!P&&!W.filmInvite}
function clock(v){const m=/^(\d+):(\d+)/.exec(v||'');if(!m)return '';const h=+m[1],t=(h%12||12)+':'+m[2];return lang=='te'?(h>=4&&h<12?'ఉదయం':h>=12&&h<16?'మధ్యాహ్నం':h>=16&&h<19?'సాయంత్రం':'రాత్రి')+' '+t:t+(h<12?' AM':' PM')}
function more(v){$('#extra').hidden=!v;$('#card').classList.toggle('open',v);$('#more').setAttribute('aria-expanded',v);$('.in').scrollTop=0;if(v)$('#extra').scrollIntoView({block:'nearest',behavior:calm?'auto':'smooth'})}
$('#more').onclick=()=>more($('#extra').hidden);
words();
$('.toran').style.backgroundImage=`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 44 46'><path d='M0 7H44' stroke='#7a0c1c' stroke-width='3'/><path d='M11 7C19 18 18 33 11 44 4 33 3 18 11 7Z' fill='#2f6b2a'/><path d='M11 7C19 18 18 33 11 44Z' fill='#4a8a35'/><circle cx='33' cy='10' r='9' fill='#e8590c'/><circle cx='33' cy='10' r='6' fill='#ff8a1f'/><circle cx='33' cy='10' r='2.600' fill='#ffc247'/></svg>`)}")`;

/* ---------- renderer ---------- */
let R;try{R=new T.WebGLRenderer({canvas:$('#view'),antialias:true,powerPreference:'high-performance'})}catch(e){document.documentElement.classList.add('nogl');document.body.classList.add('done');$('#card').inert=false;throw e}
R.outputColorSpace=T.LinearSRGBColorSpace;let dpr=Math.min(devicePixelRatio,2);R.setPixelRatio(dpr);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.3,6000);

/* ---------- one light for everything ---------- */
const V=(x,y,z)=>new T.Vector3(x,y,z),C=h=>new T.Color(h);
const U={uSun:{value:C(0)},uSky:{value:C(0)},uLamp:{value:C(0)},uTop:{value:C(0)},uMid:{value:C(0)},uHor:{value:C(0)},uLow:{value:C(0)},uSunD:{value:V(-78,46,92).normalize()},uGlow:{value:V(.2,.06,-1).normalize()},uGlowC:{value:C(0)},uT:{value:0},uStar:{value:1},uRise:{value:-5},uDawn:{value:60},uFire:{value:0},uDraw:{value:0},uName:{value:0},uFill:{value:0},uExp:{value:1},uSign:{value:0},uDay:{value:0},uOpen:{value:0}};
const COMMON=`precision highp float;uniform vec3 uSun,uSky,uLamp,uTop,uMid,uHor,uLow,uSunD,uGlow,uGlowC;uniform float uT,uStar,uRise,uDawn,uFire,uExp;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 skyC(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.2,y));c=mix(c,uTop,smoothstep(.1,.72,y));float g=max(dot(d,uGlow),0.);c+=uGlowC*(pow(g,5.)*.42+pow(g,60.)*.7);return mix(c,uLow,smoothstep(0.,-.09,d.y));}
vec3 fin(vec3 c,vec3 w){vec3 r=w-cameraPosition;float d=length(r);float f=1.-exp(-pow(max(d-90.,0.)*.0019,1.15));f*=.45+.55*smoothstep(420.,0.,w.y);vec3 q=normalize(vec3(r.x,abs(r.y)*.15+d*.035,r.z));c=mix(c,skyC(q),f);
c*=uExp;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 fire(vec3 w,vec3 n){vec3 l=vec3(19.15,2.,71.)-w;float d=dot(l,l);return vec3(1.,.5,.17)*uFire*230./(60.+d*1.8)*(.35+.65*max(dot(n,l)/sqrt(d),0.));}
float sweep(float y){return smoothstep(-5.,5.,y-uDawn);}
`;
const mat=(vs,fs,u={},o={})=>new T.ShaderMaterial({uniforms:{...U,...u},vertexShader:vs,fragmentShader:COMMON+fs,...o});

const GAR={value:0},FT={value:-1};
// things we add ourselves: colour per corner, plain light. INST adds a drop-in time per copy.
const PROP_V=`attribute vec3 col;varying vec3 vC,vN,vW,vL;uniform float uT;
#ifdef DROP
attribute vec2 dt;uniform float uGar;
#endif
#ifdef DIYA
attribute float lt;uniform float uF;varying float vO;
#endif
void main(){vec3 p=position,n=normal;vL=p;vC=col;
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#ifdef USE_INSTANCING_COLOR
vC*=instanceColor;
#endif
#else
mat4 M=modelMatrix;
#endif
vec4 w=M*vec4(p,1.);
#ifdef DROP
float k=clamp((uGar-dt.x)*2.2,0.,1.);float b=1.-pow(1.-k,3.);w.xyz=mix((M*vec4(0,0,0,1)).xyz,w.xyz,smoothstep(0.,.35,k));w.y+=(1.-b)*7.;w.x+=sin(uT*1.3+dt.y*3.+w.y*.3)*.05*dt.y;w.z+=sin(uT*1.1+w.x)*.04*dt.y;
#endif
#ifdef SWAY
w.x+=sin(uT*1.1+w.z)*.012*p.y*p.y*.35;
#endif

#ifdef DIYA
vO=clamp((uF-lt)*2.,0.,1.);
#endif
vW=w.xyz;vN=normalize(mat3(M)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
const PROP_F=`varying vec3 vC,vN,vW,vL;
#ifdef DIYA
varying float vO;
#endif
uniform float uShine;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(cameraPosition-vW),a=vC;
#ifdef FLOWER
vec3 q=normalize(vL);float rr=acos(clamp(q.y,-1.,1.))*5.2,an=atan(q.x,q.z);float pt=abs(sin(rr*1.6+.7*sin(an*9.+floor(rr)*2.)));a*=.5+.62*pt;n=normalize(n+.35*(pt-.5)*v);
#endif
#ifdef BRASS
float bd=smoothstep(.035,.0,abs(abs(vL.y-1.4)-.27));a=mix(a,vec3(.55,.02,.04),bd*step(vL.y,2.3));float dt_=length(vec2(fract(atan(vL.x,vL.z)*2.5465)-.5,(vL.y-1.4)*2.4));a=mix(a,vec3(.62,.03,.05),smoothstep(.27,.22,dt_)*step(vL.y,2.3));
#endif
float s=max(dot(n,uSunD),0.);vec3 l=uSun*(s*.95+.08)*sweep(vW.y)+uSky*(.5+.4*n.y)+uLamp*.09*smoothstep(0.,4.,uRise-vW.y)+fire(vW,n);vec3 c=a*l;
#ifdef DIYA
c+=a*vec3(1.5,.72,.25)*exp(-dot(vL-vec3(0,.6,0),vL-vec3(0,.6,0))*3.2)*vO+vec3(1.,.45,.14)*a*smoothstep(.2,.4,vL.y)*vO*.7;
#endif
if(uShine>0.){vec3 r=reflect(-v,n);c=mix(c,a*(skyC(vec3(r.x,abs(r.y),r.z))*1.3+pow(max(dot(r,uSunD),0.),30.)*uSun*3.+fire(vW,r)*1.6),uShine);}
gl_FragColor=vec4(fin(c,vW),1.);}`;
const prop=(def={},shine=0,o={})=>mat(PROP_V,PROP_F,{uShine:{value:shine},uGar:GAR,uF:FT},{defines:def,...o});

const paint=(g,c)=>{c=C(c);const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('col',new T.BufferAttribute(a,3));for(const k of Object.keys(g.attributes))if(!['position','normal','col'].includes(k))g.deleteAttribute(k);return g.index?g.toNonIndexed():g};
const bx=(c,x0,y0,z0,x1,y1,z1)=>paint(new T.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),c);

/* ---------- sky, ground ---------- */
const SK={d:{value:null},n:{value:null}};
{const m=new T.Mesh(new T.SphereGeometry(4500,40,24),mat(`varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;}`,`varying vec3 vD;uniform sampler2D tD,tN;uniform float uDay;void main(){vec3 d=normalize(vD);
float el=asin(clamp(d.y,-1.,1.)),az=atan(d.x,-d.z)-.2;az+=sin(uT*.02)*.05*smoothstep(.05,.6,el);vec2 sv=vec2(.5+az/1.75,clamp(.235+el/1.17,.01,.985));vec3 c=mix(texture2D(tN,sv).rgb,texture2D(tD,sv).rgb,uDay);
vec2 q=vec2(atan(d.x,d.z)*70.,d.y*90.),i=floor(q);float s=h21(i);vec2 o=fract(q)-.5-(vec2(h21(i+3.),h21(i+7.))-.5)*.7;c+=vec3(.8,.88,1.)*step(.93,s)*smoothstep(.09,.0,length(o))*(.45+.55*sin(uT*(1.+s*2.)+s*90.))*uStar*smoothstep(.12,.4,d.y)*.8;
gl_FragColor=vec4(c+(h21(gl_FragCoord.xy)-.5)/180.,1.);}`,{tD:SK.d,tN:SK.n},{side:T.BackSide,depthWrite:false}));m.renderOrder=-9;m.frustumCulled=false;scene.add(m)}

/* ---------- the muggu: every line knows when it is drawn ---------- */
const MZ=72.5,MX=19.15;let muTex,naTex;
function muggu(){const N=1024,mk=()=>{const c=document.createElement('canvas');c.width=c.height=N;return c},A=mk(),B=mk(),P=mk(),a=A.getContext('2d'),b=B.getContext('2d'),p=P.getContext('2d'),c=N/2,r=N/2-14;b.fillStyle='#fff';b.fillRect(0,0,N,N);a.lineCap=b.lineCap='round';a.strokeStyle='#fff';
 const curves=[],polar=(f,n=400)=>Array.from({length:n+1},(_,i)=>{const t=i/n*Math.PI*2,q=f(t);return [c+r*q*Math.sin(t),c-r*q*Math.cos(t)]});
 const petal=(k,n,r0,r1,w)=>{const A0=k/n*Math.PI*2,o=[];for(let s=-1;s<=1;s+=2)for(let i=0;i<=24;i++){const u=s<0?i/24:1-i/24,rr=mix(r0,r1,u),an=A0+s*w*Math.sin(Math.PI*Math.pow(u,.8))/Math.max(rr,.05);o.push([c+r*rr*Math.sin(an),c-r*rr*Math.cos(an)])}return o};
 const fill=(P_,col)=>{p.fillStyle=col;p.beginPath();P_.forEach((q,i)=>i?p.lineTo(...q):p.moveTo(...q));p.fill()};
 for(let k=0;k<8;k++){const q=petal(k,8,.05,.36,.075);curves.push([q,7]);fill(q,k%2?'#f7a81b':'#d3203f')}
 for(let k=0;k<8;k++){const q=petal(k+.5,8,.13,.41,.06);curves.push([q,5])}
 curves.push([polar(()=>.445),5]);
 for(const s of [0,1])curves.push([polar(t=>.555+.075*Math.cos(8*t+s*Math.PI),720),7]);           // two ropes that cross
 for(const s of [0,1])curves.push([polar(t=>.555+.04*Math.cos(16*t+s*Math.PI),720),4]);
 curves.push([polar(()=>.665),6]);
 for(let k=0;k<16;k++){const q=petal(k,16,.68,.9,.075);curves.push([q,6]);fill(q,['#e8590c','#f7b71d','#c2185b','#2f8f46'][k%4]);curves.push([petal(k,16,.72,.83,.03),4])}
 for(let k=0;k<16;k++)curves.push([petal(k+.5,16,.84,.985,.035),5]);
 let tot=0;const len=q=>q.reduce((s,v,i)=>i?s+Math.hypot(v[0]-q[i-1][0],v[1]-q[i-1][1]):0,0);curves.forEach(q=>tot+=q.L=len(q[0]));let at=0;
 for(const [q,w] of curves)for(let i=1;i<q.length;i++){const s=q[i-1],e=q[i],v=Math.round(at/tot*250);a.lineWidth=w;a.beginPath();a.moveTo(...s);a.lineTo(...e);a.stroke();b.lineWidth=w+9;b.strokeStyle=`rgb(${v},${v},${v})`;b.beginPath();b.moveTo(...s);b.lineTo(...e);b.stroke();at+=Math.hypot(e[0]-s[0],e[1]-s[1])}
 a.fillStyle='#fff';for(let k=0;k<16;k++)for(const [q,z] of [[.5,5],[.61,5],[.94,6]]){const t=(k+.5)/16*Math.PI*2;const x=c+r*q*Math.sin(t+(q>.9?Math.PI/16:0)),y=c-r*q*Math.cos(t+(q>.9?Math.PI/16:0));a.beginPath();a.arc(x,y,z,0,7);a.fill();b.fillStyle=`rgb(${Math.round(q*240)},0,0)`;b.beginPath();b.arc(x,y,z+4,0,7);b.fill()}
 // red channel: line, green: when, then the powder colours as their own picture
 const ia=a.getImageData(0,0,N,N),ib=b.getImageData(0,0,N,N);for(let i=0;i<ia.data.length;i+=4){ia.data[i+1]=ib.data[i];ia.data[i+2]=0;ia.data[i]=ia.data[i+3];ia.data[i+3]=255}a.putImageData(ia,0,0);
 const t=q=>{const x=new T.CanvasTexture(q);x.anisotropy=8;return x};return [t(A),t(P)]}
function nameTex(){const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d'),F=z=>g.font=`400 ${z}px Ramaraja, "Rozha One", "Anek Telugu", serif`,w=who().split(/\s+/);let L=[who()];
 if(who().length>13&&w.length>1){let best=1e9;for(let i=1;i<w.length;i++){const a=w.slice(0,i).join(' '),b=w.slice(i).join(' ');F(100);const m=Math.max(g.measureText(a).width,g.measureText(b).width);if(m<best){best=m;L=[a,b]}}}
 let z=400;do{F(z);z-=6}while(Math.max(...L.map(l=>g.measureText(l).width))>1960&&z>60);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';L.forEach((l,i)=>g.fillText(l,1024,L.length>1?290+i*Math.min(440,z*1.12):420));const t=new T.CanvasTexture(c);t.anisotropy=8;return t}
let gu;
function ground(L){[muTex,naTex]=muggu();const g=L.house.ground,w=g[2]-g[0],d=g[3]-g[1];gu={tS:{value:L.g_sun},tK:{value:L.g_sky},tL:{value:L.g_lamps},tM:{value:muTex},tP:{value:naTex},tN:{value:nameTex()},uDraw:U.uDraw,uName:U.uName,uFill:U.uFill,uG:{value:new T.Vector4(g[0],-g[3],w,d)}};
 const m=new T.Mesh(new T.PlaneGeometry(9000,9000).rotateX(-Math.PI/2).translate(0,-.33,0),mat(`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,`varying vec3 vW;uniform sampler2D tS,tK,tL,tM,tP,tN;uniform vec4 uG;uniform float uDraw,uName,uFill;void main(){vec2 p=vW.xz,q=(p-uG.xy)/uG.zw;vec2 e=smoothstep(vec2(0.),vec2(.12),q)*smoothstep(vec2(0.),vec2(.12),1.-q);float in_=e.x*e.y;vec2 l=vec2(clamp(q.x,0.,1.),clamp(q.y,0.,1.));
float s=mix(.55,pow(texture2D(tS,l).g,2.),in_),k=mix(1.,pow(texture2D(tK,l).g,2.),in_),a_=in_*pow(texture2D(tL,l).g,2.);float n=ns(p*.35)*.5+ns(p*1.7)*.3+ns(p*9.)*.2;
float yard=smoothstep(3.,0.,max(abs(p.x-12.6)-400.,abs(p.y-80.)-19.));vec3 a=mix(vec3(.105,.15,.045)*(.6+.8*n),vec3(.25,.085,.05)*(.74+.5*n),yard);
float bd=smoothstep(.16,.05,abs(max(abs(p.x-12.6)-399.,abs(p.y-80.)-18.)));a=mix(a,vec3(.8,.76,.68),bd*yard*.75*(.6+.6*ns(p*5.)));
vec2 u=(p-vec2(${MX},${MZ}))/18.6+.5;float gr=.55+.6*ns(p*26.);vec3 em=vec3(0.);
if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 m=texture2D(tM,vec2(u.x,1.-u.y));float dr=smoothstep(m.g-.002,m.g+.006,uDraw*1.02);vec4 f=texture2D(tP,vec2(u.x,1.-u.y));float rr=length(u-.5)*2.;a=mix(a,pow(f.rgb,vec3(2.2))*.95,f.a*smoothstep(rr-.05,rr+.05,uFill*1.1)*min(1.,gr+.12));a=mix(a,vec3(.93,.9,.84),m.r*dr*min(1.,gr+.25));em=vec3(1.,.62,.22)*m.r*dr*exp(-max(uDraw-m.g,0.)*26.)*3.*step(uDraw,.999);}
vec2 v=(p-vec2(${MX},88.6))/vec2(13.4,6.7)+.5;if(v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.){float t=texture2D(tN,vec2(v.x,1.-v.y)).a,o=smoothstep(v.x-.02,v.x+.02,uName*1.04);a=mix(a,vec3(.97,.93,.85),t*o*min(1.,gr+.3));em+=vec3(.5,.3,.12)*t*o*uFire*min(1.,gr+.3);em+=vec3(1.,.6,.2)*t*o*exp(-max(uName-v.x,0.)*9.)*2.2*step(uName,.999);}
vec3 w=vec3(p.x,-.33,p.y);vec3 c=a*(uSun*s*sweep(0.)+uSky*k+uLamp*a_*step(1.,uRise)*smoothstep(0.,12.,uRise)+fire(w,vec3(0,1,0)))+em;gl_FragColor=vec4(fin(c,vW),1.);}`,gu));scene.add(m)}

/* ---------- the house, lit by what was worked out in Blender ---------- */
const HV=`attribute vec2 uv1;varying vec2 vU,vL;varying vec3 vW,vN;
#ifdef LEAFY
attribute vec4 color;varying vec3 vC;
#endif
void main(){vU=uv;vL=uv1;vec4 w=modelMatrix*vec4(position,1.);
#ifdef LEAFY
vC=color.rgb;
#endif
vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const HF=`varying vec2 vU,vL;varying vec3 vW,vN;uniform sampler2D tS,tK,tL,tA;uniform vec3 uC,uHi;uniform vec2 uR;uniform float uGl,uMe,uSign;
#ifdef LEAFY
varying vec3 vC;
#endif
void main(){vec4 a=vec4(uC,1.);
#ifdef TEX
vec4 t=texture2D(tA,vU*uR);
#ifdef SIGN
a.a=t.a;
#elif defined(CUT)
if(t.a<.45)discard;
#endif
a.rgb*=pow(t.rgb,vec3(2.2));
#endif
vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(!gl_FrontFacing)n=-n;
#ifdef LEAFY
vec3 g=vC*vC;vec3 s=vec3(g.r),k=vec3(g.g),l=vec3(min(g.b,.12));a.rgb*=1.25;
#else
vec3 s=texture2D(tS,vL).rgb,k=texture2D(tK,vL).rgb,l=texture2D(tL,vL).rgb;s*=s;k*=k;l*=l;
#endif
s*=uHi.x;
float on=smoothstep(0.,5.,uRise-vW.y+ns(vW.xz*.2)*4.);
#ifdef SIGN
float sg=uSign*(.12+.88*uStar)*smoothstep(0.,.25,uSign*1.3-(vW.x-7.)*.2);gl_FragColor=vec4(fin(a.rgb*(uSky*k+uSun*s*sweep(vW.y)+.05)+vec3(1.,.72,.34)*sg*1.5,vW),a.a);return;
#endif
#ifdef LAMP
gl_FragColor=vec4(fin(vec3(1.,.72,.4)*(.25+uLamp.r*.55*on)+uSun*.2,vW),1.);return;
#endif
vec3 c=a.rgb*(uSun*s*sweep(vW.y)+uSky*k+uLamp*l*on+fire(vW,n)*max(k.g*2.,.1));
float fr=uGl*(.05+.95*pow(1.-max(dot(n,v),0.),5.));vec3 r=reflect(-v,n);vec3 rf=skyC(normalize(vec3(r.x,abs(r.y)*.8+.05,r.z)));
#ifdef EMBLEM
float em=step(15.,vW.x)*step(vW.x,21.15)*step(38.2,vW.y)*step(vW.y,44.6)*step(51.,vW.z);c+=em*vec3(1.,.6,.2)*uLamp.r*.16*on*(.8+.2*sin(uT*1.4+vW.y));
#endif
#ifdef GLASS
float rail=step(50.6,vW.z)*step(fract((vW.y-3.)/10.5)*10.5,3.55)*step(13.,vW.y);vec2 id=floor(vec2(vW.x+vW.z,vW.y)/vec2(6.,10.5));float warm=.6+.4*h21(id);c=vec3(.02,.03,.04)+vec3(1.,.47,.13)*warm*uLamp.r*.17*on*(.55+.45*smoothstep(0.,8.,mod(vW.y-3.,10.5)));c=mix(c,vec3(.16,.24,.26)*(uSky*k*1.6+uSun*s*.35)+vec3(1.,.6,.3)*uLamp.r*.012*on,rail);fr=.12+.88*pow(1.-max(dot(n,v),0.),4.);
#endif
c=mix(c,rf*mix(vec3(1.),a.rgb*1.4,uMe),clamp(fr+uMe*.55,0.,1.)*mix(1.,.3+.7*min(k.g*2.,1.),1.));
c+=uSun*s*pow(max(dot(r,uSunD),0.),24.)*uGl*.5*sweep(vW.y);
gl_FragColor=vec4(fin(c,vW),1.);}`;
function house(gl,L){const J=L.house,blank=new T.Texture();gl.scene.traverse(o=>{if(!o.isMesh)return;const k=o.material.name,m=J.mats[k]||{c:[.5,.5,.5],r:1,m:0},def={},g=o.geometry;const leafy=!!g.attributes.color;
  if(leafy)def.LEAFY=1;if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));if(!g.attributes.uv1)g.setAttribute('uv1',g.attributes.uv);if(m.t)def.TEX=1;if(['foliage','leafjali','perf','sign3'].includes(k))def.CUT=1;if(k=='glass')def.GLASS=1;if(k=='lamp')def.LAMP=1;if(k=='white')def.EMBLEM=1;if(k=='sign3')def.SIGN=1;
  o.material=mat(HV,HF,{tS:{value:L.sun},tK:{value:L.sky},tL:{value:L.lamps},tA:{value:L[k]||blank},uC:{value:C(0).setRGB(...m.c.map(x=>Math.min(x,.86)))},uHi:{value:V(J.hi.sun,1,1)},uR:{value:new T.Vector2(...(m.s||[1,1]))},uSign:U.uSign,uGl:{value:clamp(1-m.r*1.15,0,.9)},uMe:{value:m.m>.4?1:0}},{defines:def,side:leafy||def.CUT?T.DoubleSide:T.FrontSide,transparent:!!def.SIGN,depthWrite:!def.SIGN})});scene.add(gl.scene)}

/* ---------- the timber gate, which slides behind the name wall ---------- */
let gate;{const p=[],F=0x33383b,W=0x5a2f1b,B=(c,x0,x1,z0,z1,y0=-.09,y1=.09)=>p.push(bx(c,x0,z0,y0,x1,z1,y1)),a=13.42,b=24.58,d0=20.75,d1=23.95;
 for(const [z0,z1] of [[.3,.58],[6.55,6.85]])B(F,a,b,z0,z1);for(const x of [a,d0-.24,b-.16])B(F,x,x+.18,.58,6.55);for(const x of [d0,d1-.16])B(F,x,x+.16,.66,6.45,-.12,.12);for(const z of [.66,6.3])B(F,d0+.16,d1-.16,z,z+.15,-.12,.12);
 for(let x=a+.3;x<d0-.45;x+=.375)B(W,x,x+.22,.58,6.55,-.05,.05);for(let x=d0+.33;x<d1-.35;x+=.375)B(W,x,x+.22,.81,6.3,-.05,.05);B(W,d1+.12,d1+.32,.58,6.55,-.05,.05);B(0xd9a441,d0+.04,d0+.5,3.3,3.38,.16,.24);
 for(const x of [a+.7,22.4])p.push(paint(new T.CylinderGeometry(.19,.19,.14,18).rotateX(Math.PI/2).translate(x,.2,0),0x1c1f21));gate=new T.Mesh(mergeGeometries(p),prop({}));gate.position.z=55.55;scene.add(gate)}

/* ---------- lamps of clay and brass, kalasham, banana plants, garlands ---------- */
const lathe=(P,c,n=20)=>paint(new T.LatheGeometry(P.map(q=>new T.Vector2(...q)),n),c);
const flames=[];
function lamps3d(){const D=[];for(let i=0;i<16;i++){const a=(i+.5)/16*Math.PI*2;D.push([MX+Math.sin(a)*10.1,-.3,MZ+Math.cos(a)*10.1,.95,6.2+i*.17])}
 D.push([MX,-.3,94.6,1.25,0]);for(const x of [-8.6,8.6])D.push([MX+x,-.3,88.4,1.1,8.6]);
 for(let i=0;i<4;i++)D.push([-2.8+i*1.75,6.66,56.3,.62,11+i*.2]);D.push([27.9,6.66,56.3,.62,12.3]);for(let i=0;i<6;i++)D.push([4.2+i*2.2,12.41,58.5,.6,11.6+i*.12]);for(let i=0;i<5;i++)D.push([17+i*2.3,8.96,58.6,.6,12.2+i*.12]);for(const x of [13.3,24.9])D.push([x,.06,60.4,1,8.2]);
 const g=mergeGeometries([lathe([[0,.02],[.28,.02],[.4,.12],[.5,.3],[.52,.36],[.44,.34],[.36,.22],[0,.17]],0xb0522a,16),lathe([[0,.27],[.45,.27]],0x6b3a08,16)]),m=new T.InstancedMesh(g,prop({DIYA:1},0,{side:T.DoubleSide}),D.length),o=new T.Object3D;g.setAttribute('lt',new T.InstancedBufferAttribute(new Float32Array(D.map(d=>d[4])),1));D.forEach((d,i)=>{o.position.set(d[0],d[1],d[2]);o.scale.setScalar(d[3]);o.updateMatrix();m.setMatrixAt(i,o.matrix);flames.push([d[0],d[1]+.34*d[3],d[2],d[3],d[4]])});m.frustumCulled=false;scene.add(m)}
let kal;function kalasham(){const p=[lathe([[0,0],[.75,0],[.8,.12],[.5,.3],[.55,.45],[1.05,.85],[1.25,1.4],[1.1,1.95],[.62,2.3],[.58,2.5],[.82,2.72],[.78,2.8],[0,2.72]],0xb9741a,32)];
 for(let i=0;i<9;i++){const g=leaf(1.7,.42,.5);g.rotateX(-.95-(i%2)*.18);g.rotateY(i/9*6.283);g.translate(0,2.62,0);p.push(paint(g,i%2?0x2f7a2b:0x3f8f35))}
 const nut=new T.SphereGeometry(.62,18,14);nut.scale(1,1.28,1);nut.translate(0,3.35,0);p.push(paint(nut,0x7a4a20));const tip=new T.ConeGeometry(.2,.5,10);tip.translate(0,4.3,0);p.push(paint(tip,0x6a3d18));
 const m=new T.Mesh(mergeGeometries(p),prop({BRASS:1},.3,{side:T.DoubleSide}));m.position.set(MX,-.32,MZ);kal=m;scene.add(m)}
function leaf(L,w,bend,n=10){const g=new T.PlaneGeometry(1,1,2,n),p=g.attributes.position;for(let i=0;i<p.count;i++){const u=p.getY(i)+.5,x=p.getX(i);const W=w*Math.pow(Math.sin(Math.PI*Math.min(1,u*.93+.05)),.7);p.setXYZ(i,x*2*W,u*L,-bend*L*u*u+Math.abs(x)*W*.5)}g.computeVertexNormals();return g}
function banana(x,z,s,ry){const p=[],T_=new T.CylinderGeometry(.26,.42,6,10);T_.translate(0,3,0);p.push(paint(T_,0x8c9a4a));for(let i=0;i<8;i++){const L=5.2-(i%3)*.7,g=leaf(L,.85,.42+.1*(i%2),16);g.rotateX(-.28-.1*(i%4));g.rotateY(i*2.4);g.translate(0,5.3+(i%3)*.25,0);p.push(paint(g,[0x3f8f2f,0x57a53a,0x2f7a2b,0x6fb045][i%4]))}
 const m=new T.Mesh(mergeGeometries(p),prop({SWAY:1},.05,{side:T.DoubleSide}));m.position.set(x,-.3,z);m.rotation.y=ry;m.scale.setScalar(s);scene.add(m)}
function palms(){const p=[];{const g=new T.CylinderGeometry(.27,.5,31,8,16),a=g.attributes.position;for(let i=0;i<a.count;i++){const y=(a.getY(i)+15.5)/31;a.setX(i,a.getX(i)+3.4*y*y);a.setY(i,y*31)}p.push(paint(g,0x65533f))}
 for(let i=0;i<13;i++){const g=leaf(12,.8,.55+.12*(i%3),7);g.rotateX(-.25-.35*(i%4)/3);g.rotateY(i*2.4);g.translate(3.4,30.6,0);p.push(paint(g,[0x2f5a26,0x3d6e2e,0x28501f][i%3]))}
 const q=[];for(let i=0;i<9;i++){const g=new T.IcosahedronGeometry(1,2),a=g.attributes.position,r=3.2+rnd()*2.2,ox=(rnd()-.5)*8,oy=9+rnd()*7,oz=(rnd()-.5)*8;for(let j=0;j<a.count;j++){const k=r*(.8+.35*Math.abs(Math.sin(a.getX(j)*7+i)*Math.sin(a.getY(j)*8.+a.getZ(j)*6)));a.setXYZ(j,a.getX(j)*k+ox,a.getY(j)*k*.75+oy,a.getZ(j)*k+oz)}{const N=g.attributes.normal;for(let j=0;j<a.count;j++){const v=V(a.getX(j)-ox,(a.getY(j)-oy)*1.3+1,a.getZ(j)-oz).normalize();N.setXYZ(j,v.x,v.y,v.z)}}q.push(paint(g,[0x31562a,0x3c6830,0x2a4a24][i%3]))}q.push(paint(new T.CylinderGeometry(.4,.7,10,7).translate(0,4.5,0),0x4a3a2c));
 const put=(G,A)=>{const m=new T.InstancedMesh(mergeGeometries(G),prop({},0,{side:T.DoubleSide}),A.length),o=new T.Object3D;A.forEach(([x,z,s],i)=>{o.position.set(x,-1,z);o.rotation.y=i*2.1;o.scale.setScalar(s);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.frustumCulled=false;scene.add(m)};
 put(p,[[-17,22,1.05],[-27,2,1.3],[-40,30,1.1],[-52,-14,1.4],[44,20,1.12],[54,-6,1.35],[66,30,1.05],[80,-30,1.4],[-72,8,1.25],[-9,-34,1.35],[38,-40,1.4],[98,4,1.2]]);
 const A=[];for(let i=0;i<46;i++){const a=mix(-1.9,1.9,i/45)+(rnd()-.5)*.05,r=62+rnd()*75;const x=13+Math.sin(a)*r,z=8-Math.cos(a)*r*.9;if(z>44&&Math.abs(x-13)<58)continue;A.push([x,z,.75+rnd()*.7])}put(q,A)}
// strings of marigold: [from, to, sag, when, colour a, colour b] ; drops hang straight down
const STR=[],DROPS=[],STR2=[],DROPS2=[];
function garlands(STR,DROPS,fine){const P=[],o=new T.Object3D,add=(x,y,z,t,sw,c,s)=>P.push([x,y,z,t,sw,c,s]),OR=0xff7a0d,YE=0xffc21c,RE=0xb80f2c,WH=0xfff3dc;const cs={o:OR,y:YE,r:RE,w:WH};
 for(const [a,b,sag,t,pat,s=.3] of STR){const L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*(1+sag*.06),n=Math.max(2,Math.round(L/(s*1.55)));for(let i=0;i<=n;i++){const k=i/n;add(mix(a[0],b[0],k),mix(a[1],b[1],k)-sag*4*k*(1-k),mix(a[2],b[2],k),t+k*.5,1,cs[pat[Math.floor(i/3)%pat.length]],s)}}
 for(const [x,y,z,L,t,pat,s=.27] of DROPS){const n=Math.round(L/(s*1.55));for(let i=0;i<=n;i++)add(x,y-i*s*1.55,z,t+i*.02,i/n*1.6,cs[pat[Math.floor(i/3)%pat.length]],i==n?s*1.35:s)}
 const g=paint(new T.IcosahedronGeometry(1,fine),0xffffff),q=g.attributes.position;for(let i=0;i<q.count;i++){const k=.88+.2*Math.abs(Math.sin(q.getX(i)*9.7+q.getY(i)*13.3+q.getZ(i)*7.1));q.setXYZ(i,q.getX(i)*k,q.getY(i)*k*.86,q.getZ(i)*k)}const N=g.attributes.normal;for(let i=0;i<q.count;i++){const v=V(q.getX(i),q.getY(i)*1.3,q.getZ(i)).normalize();N.setXYZ(i,v.x,v.y,v.z)}
 const dt=new Float32Array(P.length*2),m=new T.InstancedMesh(g,prop({DROP:1,FLOWER:1}),P.length),c=new T.Color;P.forEach((p,i)=>{o.position.set(p[0],p[1],p[2]);o.scale.setScalar(p[6]);o.rotation.set(rnd()*6,rnd()*6,0);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.set(p[5]).multiplyScalar(.85+rnd()*.3));dt[i*2]=p[3];dt[i*2+1]=p[4]});g.setAttribute('dt',new T.InstancedBufferAttribute(dt,2));m.frustumCulled=false;scene.add(m);return P.length}
function mango(){const g=mergeGeometries([paint(leaf(1.25,.24,.12,6).rotateX(Math.PI),0xffffff)]),X=[];for(let i=0;i<24;i++)X.push([14.2+i*.43,7.98,59.18]);const dt=new Float32Array(X.length*2),m=new T.InstancedMesh(g,prop({DROP:1},.04,{side:T.DoubleSide}),X.length),o=new T.Object3D,c=new T.Color;X.forEach((p,i)=>{o.position.set(...p);o.rotation.set((rnd()-.5)*.2,(rnd()-.5)*.5,(rnd()-.5)*.14);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.set(i%2?0x2f7a2b:0x4c9a38));dt[i*2]=.6+i*.02;dt[i*2+1]=1});g.setAttribute('dt',new T.InstancedBufferAttribute(dt,2));m.frustumCulled=false;scene.add(m)}

/* ---------- Ganesha, drawn in light above the first flame ---------- */
const GA={value:0};
function ganesha(L){const m=new T.Mesh(new T.PlaneGeometry(1.62,1.62),mat(`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`varying vec2 v;uniform sampler2D tG;uniform float uA;void main(){float l=texture2D(tG,v).r,g=0.;for(int i=0;i<8;i++){float a=float(i)*.785;g+=texture2D(tG,v+vec2(cos(a),sin(a))*.012).r;}g*=.125;
float at=length((v-vec2(.5,.02))*vec2(1.1,1.))+.07*ns(v*9.),k=uA*1.5,on=smoothstep(at,at-.05,1.-1.)*0.+step(at,k)*smoothstep(0.,.05,k-at);float tip=exp(-abs(k-at)*22.)*step(uA,.99);float out_=1.-smoothstep(1.,2.,uA);
vec3 c=vec3(1.,.66,.2)*(l*on*(.95+.1*sin(uT*5.+v.y*8.))+g*on*.3)+vec3(1.,.8,.45)*l*tip*1.6;gl_FragColor=vec4(c*out_,1.);}`,{tG:{value:L.gan},uA:GA},{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));m.position.set(MX,1.68,93.6);m.renderOrder=3;scene.add(m);film.gan=m}

/* ---------- the main door: its own small porch, far from the house, seen after the gate ---------- */
const DX=3000,DU=8/1024,dx=p=>DX+(p-512)*DU,dy=p=>(1536-p)*DU;let leaves=[],bells=[];
function doorway(L){const tD={value:L.door};
 const DV=`varying vec2 vU;varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vU=uv;vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
 const DF=`varying vec2 vU;varying vec3 vW,vN;uniform sampler2D tD;uniform float uOpen;float lm(vec2 u){return dot(texture2D(tD,u).rgb,vec3(.3,.6,.1));}
void main(){vec3 t=texture2D(tD,vU).rgb,a=pow(t,vec3(2.2));vec2 e=vec2(1.3/1024.,1.3/1536.);vec2 g=vec2(lm(vU+vec2(e.x,0.))-lm(vU-vec2(e.x,0.)),lm(vU+vec2(0.,e.y))-lm(vU-vec2(0.,e.y)));
vec3 n=normalize(normalize(vN)+vec3(-g.x,-g.y,0.)*1.1);vec3 lp=vec3(3000.+sin(uT*.55)*4.2,6.+1.5*sin(uT*.4),4.5),l=lp-vW;float d=length(l);l/=d;vec3 v=normalize(cameraPosition-vW);
float brass=smoothstep(.16,.34,t.r-t.b)*smoothstep(.5,.75,t.r);float sp=pow(max(dot(n,normalize(l+v)),0.),mix(18.,46.,brass));
vec3 c=a*(vec3(.8,.76,.7)+vec3(1.,.8,.55)*1.1*max(dot(n,l),0.)*16./(16.+d*d))+vec3(1.,.74,.36)*sp*(.05+brass*.9);
c+=a*vec3(1.,.6,.2)*uOpen*1.4*exp(-abs(vW.x-3000.)*.35);gl_FragColor=vec4(fin(c*1.25,vW),1.);}`;
 const dm=mat(DV,DF,{tD},{side:T.DoubleSide});const put=(g,x=0,z=0)=>{const m=new T.Mesh(g,dm);m.position.set(x,0,z);scene.add(m);return m};
 const uvs=(g,ox)=>{const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(p.getX(i)+ox-DX)/8+.5,p.getY(i)/12);return g};
 const x0=dx(147),x1=dx(513),x2=dx(879),y0=dy(1494),y1=dy(285);
 const fr=new T.Shape([[DX-4,0],[DX+4,0],[DX+4,12],[DX-4,12]].map(q=>new T.Vector2(...q)));fr.holes.push(new T.Path([[x0,y0],[x0,y1],[x2,y1],[x2,y0]].map(q=>new T.Vector2(...q))));
 put(uvs(new T.ExtrudeGeometry(fr,{depth:.5,bevelEnabled:false}),0));
 for(const [h,o,s] of [[x0,x1,1],[x2,x1,-1]]){const w=Math.abs(o-h),g=new T.BoxGeometry(w,y1-y0,.16).translate(s*w/2,(y0+y1)/2,0);leaves.push(put(uvs(g,h),h,.3))}
 // light waiting inside
 const add=(g,fs,x,y,z,o={})=>{const m=new T.Mesh(g,mat(`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`varying vec2 v;uniform float uOpen;`+fs,{},o));m.position.set(x,y,z);m.frustumCulled=false;scene.add(m);return m};
 add(new T.PlaneGeometry(13,16),`void main(){float r=length(v*vec2(1.,.9)),a=atan(v.y+.1,v.x);float ray=.5+.5*ns(vec2(a*7.+uT*.12,uT*.1));vec3 c=mix(vec3(1.,.96,.8),vec3(1.,.6,.14),smoothstep(0.,.85,r-ray*.16));gl_FragColor=vec4(mix(c,vec3(1.,.93,.7),uOpen*.35)*(.92+.08*uOpen),1.);}`,DX,6,-4.5);
 add(new T.PlaneGeometry(15,17),`void main(){float y=(v.y*8.5+.0);float seam=exp(-abs(v.x)*mix(60.,2.6,uOpen))*smoothstep(-6.,-4.,y)*smoothstep(4.4,2.6,y);float a=atan(v.x,v.y+.35);float ray=.55+.45*ns(vec2(a*11.,uT*.35));gl_FragColor=vec4(vec3(1.,.7,.28)*seam*ray*smoothstep(0.,.12,uOpen)*.85,1.);}`,DX,6,.75,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}).renderOrder=4;
 // stone wall and a polished floor that mirrors the door
 const wall=`vec3 wallC(vec3 w){vec2 q=vec2(w.x-3000.,w.y);vec2 j=vec2(q.x/3.2+.5*step(.5,fract(q.y/6.4)),q.y/3.2),f=abs(fract(j)-.5);float seam=smoothstep(.494,.498,max(f.x,f.y));vec3 a=vec3(.52,.44,.35)*(.86+.12*ns(q*vec2(1.2,3.))+.06*ns(q*24.))*(1.-.35*seam);float pool=exp(-pow(abs(abs(q.x)-6.4)*.55,2.))*smoothstep(-2.,13.,q.y);return a*(vec3(.3,.24,.2)+vec3(1.,.66,.34)*(pool*.95+uOpen*.35*exp(-abs(q.x)*.12)));}`;
 const pl=(g,fs)=>{const m=new T.Mesh(g,mat(DV,`varying vec2 vU;varying vec3 vW,vN;uniform sampler2D tD;uniform float uOpen;${wall}`+fs,{tD}));m.frustumCulled=false;scene.add(m)};
 for(const x of [DX-29,DX+29])pl(new T.PlaneGeometry(50,30).translate(x,15,.12),`void main(){gl_FragColor=vec4(fin(wallC(vW),vW),1.);}`);
 pl(new T.PlaneGeometry(8.02,18).translate(DX,21,.12),`void main(){gl_FragColor=vec4(fin(wallC(vW)*(.75+.25*smoothstep(12.,15.,vW.y)),vW),1.);}`);
 pl(new T.PlaneGeometry(110,44).rotateX(-Math.PI/2).translate(DX,-.02,18.5),`void main(){vec3 r=vW-cameraPosition;r.y=-r.y;float k=(.5-vW.z)/r.z;vec3 h=vW+r*k;vec2 j=abs(fract(vec2(vW.x-3000.,vW.z)/4.+.5)-.5);float n=ns(vW.xz*.9)*.6+ns(vW.xz*4.)*.4;vec3 a=vec3(.26,.2,.15)*(.75+.5*n)*(1.-.5*smoothstep(.493,.497,max(j.x,j.y)));
vec2 u=vec2((h.x-3000.)/8.+.5,h.y/12.);vec3 m=wallC(h);if(u.x>0.&&u.x<1.&&u.y<1.){m=pow(texture2D(tD,vec2(u.x,max(u.y,0.)),2.).rgb,vec3(2.2))*1.2;float in_=step(.143,u.x)*step(u.x,.858)*step(u.y,.814)*step(.027,u.y);m=mix(m,vec3(1.,.72,.3)*1.5,in_*smoothstep(.0,.36*1.2,uOpen*.5-abs(u.x-.5)+.05)*step(.02,uOpen));}
float f=.16+.6*pow(1.-max(normalize(-r).y*-1.,0.),3.);vec3 c=a*(vec3(.55,.42,.3)+vec3(1.,.62,.25)*uOpen*2.*exp(-length(vW.xz-vec2(3000.,0.))*.16));c=mix(c,m,clamp(f,0.,.6)*exp(-max(h.y,0.)*.07));gl_FragColor=vec4(fin(c,vW),1.);}`);
 // bells on chains, a brass bowl of petals and lamps
 const bp=[[0,1],[.1,.98],[.16,.86],[.2,.6],[.27,.36],[.42,.14],[.46,0],[.4,.02],[.2,.3],[0,.5]],bg=[lathe(bp,0xc98a2b,24)];{const c=new T.SphereGeometry(.09,10,8);c.translate(0,0,0);bg.push(paint(c,0x8a5a1c));const r=new T.CylinderGeometry(.018,.018,9,6);r.translate(0,5.4,0);bg.push(paint(r,0xa87a30))}
 const G=mergeGeometries(bg),bm=prop({},.38,{side:T.DoubleSide});for(const [x,y,z] of [[-4.75,8.6,1.5],[-5.7,7.5,1.3],[-6.6,9,1.7],[4.75,8.2,1.5],[5.7,9.1,1.3],[6.6,7.7,1.7]]){const o=new T.Group();o.position.set(DX+x,y+9.9,z);const m=new T.Mesh(G,bm);m.position.y=-9.9;m.scale.set(1.15,1,1.15);o.add(m);scene.add(o);bells.push(o)}
 const bw=[lathe([[0,0],[.7,0],[.75,.08],[1.05,.25],[1.3,.6],[1.42,.68],[1.42,.74],[1.24,.7],[1.1,.55],[0,.5]],0xb9802e,36)];const M=new T.Mesh(mergeGeometries(bw),prop({},.34,{side:T.DoubleSide})),cs=[0xc2185b,0xd3203f,0xff8a12,0xffc21c,0xe0407a];M.position.set(DX-2.5,0,3.4);scene.add(M);const M2=M.clone();M2.position.x=DX+2.5;scene.add(M2);
 const pg=paint(new T.SphereGeometry(.12,7,5).scale(1,.35,1.3),0xffffff),N=240,I=new T.InstancedMesh(pg,prop({}),N),o=new T.Object3D,c=new T.Color;for(let i=0;i<N;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*1.14;o.position.set(DX+(i%2?2.5:-2.5)+Math.cos(a)*r,.62+rnd()*.08,3.4+Math.sin(a)*r);o.rotation.set(rnd()-.5,rnd()*6,rnd()-.5);o.updateMatrix();I.setMatrixAt(i,o.matrix);I.setColorAt(i,c.set(cs[i%5]).multiplyScalar(.8+rnd()*.3))}I.frustumCulled=false;scene.add(I);
 for(const s of [-1,1])for(const [a,b] of [[-.5,.2],[.45,.4],[.05,-.55]])flames.push([DX+s*2.5+a,.78,3.4+b,.5,20]);
 for(let i=0;i<4;i++)STR.push([[DX-6+i*3,13.9,1.1],[DX-3+i*3,13.9,1.1],1.15,0,'oy',.24]);for(const x of [-4.35,4.35])DROPS.push([DX+x,13.8,1,8.4,0,'ooyyr',.22]);for(const x of [-3,0,3])DROPS.push([DX+x,13.8,1.1,1.5,0,'yo',.2])}
function doorPose(t){const w=innerWidth>=800,k=clamp((t-34)/6.6),e=k*k*(3-2*k),z=mix(w?19.5:22,w?13:15.5,ease(t,33.8,37.6))-ease(t,37.4,40.9)*(w?12:14);return [DX+Math.sin((t-34)*.5)*.5*(1-e),mix(4.6,6,e),z,DX,mix(6.9,5.9,e),0,44]}

/* flames and their glow: sprites that always face the guest */
function fires(){const n=flames.length+2,g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);g.index=q.index;g.attributes.position=q.attributes.position;const a=new Float32Array(n*4),b=new Float32Array(n*2);flames.forEach((f,i)=>{a.set(f.slice(0,4),i*4);b.set([f[4],0],i*2)});a.set([26,8.3,50,1.5],(n-2)*4);b.set([10,1],(n-2)*2);a.set([-.3,8.3,54.4,1.5],(n-1)*4);b.set([10.3,1],(n-1)*2);g.setAttribute('fp',new T.InstancedBufferAttribute(a,4));g.setAttribute('ft',new T.InstancedBufferAttribute(b,2));g.instanceCount=n;
 const mk=(vs,fs)=>{const m=new T.Mesh(g,mat(vs,fs,{uF:FT},{transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));m.frustumCulled=false;scene.add(m);return m};
 mk(`attribute vec4 fp;attribute vec2 ft;uniform float uF,uT;varying vec2 v;varying vec3 k;void main(){v=position.xy*2.;float s=fp.w*(ft.y>.5?4.2:3.4);float on=clamp((uF-ft.x)*2.,0.,1.);k=vec3(on,ft.y,fract(fp.x*.37+fp.z*.71)*6.28);vec4 c=viewMatrix*vec4(fp.xyz+vec3(0.,.3*fp.w*(1.-ft.y),0.),1.);c.xy+=position.xy*s;c.z+=.4;gl_Position=projectionMatrix*c;}`,
 `varying vec2 v;varying vec3 k;void main(){float r=length(v),fl=.88+.12*sin(uT*9.+k.z)*sin(uT*5.3+k.z*2.);float h=exp(-r*r*5.)*.34*(1.-smoothstep(.75,1.,r));vec3 c=vec3(1.,.5,.16)*h*fl;if(k.y<.5){vec2 p=v*vec2(3.4,3.4)*vec2(1.,1.);p.y+=.32;p.x+=sin(uT*6.+k.z+p.y*2.)*.07*max(p.y+.3,0.);float y=p.y+.5;float w=.27*sqrt(max(y,0.)*.9+.02)*(1.-smoothstep(.1,1.35,y));float f=smoothstep(w,w*.35,abs(p.x))*step(0.,y);c+=mix(vec3(1.,.42,.06),vec3(1.,.93,.68),smoothstep(w*.95,0.,abs(p.x))*smoothstep(1.3,.1,y))*f*1.25;}gl_FragColor=vec4(c*k.x,1.);}`);
 mk(`attribute vec4 fp;attribute vec2 ft;uniform float uF;varying vec2 v;varying float o;void main(){v=position.xy*2.;o=clamp((uF-ft.x)*1.6,0.,1.)*(1.-ft.y)*step(fp.y,2.);gl_Position=projectionMatrix*viewMatrix*vec4(fp.x+position.x*9.*fp.w,-.27,fp.z+position.y*9.*fp.w,1.);}`,`varying vec2 v;varying float o;void main(){float r=length(v);gl_FragColor=vec4(vec3(1.,.4,.1)*o*.34*(1.-smoothstep(0.,1.,r))*exp(-r*2.2)*(.35+.65*uStar),1.);}`)}

/* petals: a steady fall, and a handful wherever the guest touches */
const PF={value:0},burst={at:0,n:26,m:null};
function petals(){const cols=[0xff8a12,0xffc21c,0xd3203f,0xfff0d8,0xf06a8a].map(C);
 const mk=(n,vs,u)=>{const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1,1,1);g.index=q.index;g.attributes.position=q.attributes.position;const a=new Float32Array(n*4),c=new Float32Array(n*3);for(let i=0;i<n;i++){a.set([rnd(),rnd(),rnd(),rnd()],i*4);const k=cols[i%5];c.set([k.r,k.g,k.b],i*3)}g.setAttribute('r',new T.InstancedBufferAttribute(a,4));g.setAttribute('c',new T.InstancedBufferAttribute(c,3));g.instanceCount=n;
  const m=new T.Mesh(g,mat(`attribute vec4 r;attribute vec3 c;varying vec2 v;varying vec3 vc,vW;varying float o;uniform float uT;${vs}
void main(){v=position.xy*2.;vc=c;vec3 w=place();float a=uT*(1.5+r.w*3.)+r.x*20.,b=uT*(1.+r.y*2.)+r.z*9.;vec3 p=vec3(position.x,position.y*1.35,0.)*size();p=vec3(p.x*cos(b)-p.y*sin(b),(p.x*sin(b)+p.y*cos(b))*cos(a),(p.x*sin(b)+p.y*cos(b))*sin(a));vW=w+p;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,`varying vec2 v;varying vec3 vc,vW;varying float o;void main(){float w=1.-abs(v.y)*.35-pow(max(v.y,0.),4.)*.3;if(abs(v.x)>sqrt(max(0.,1.-v.y*v.y))*w||o<.02)discard;vec3 c=vc*(.7+.3*v.y)*(uSky*.85+uSun*.75+uLamp*.03+fire(vW,vec3(0,1,0))*.5);gl_FragColor=vec4(fin(c,vW),1.);}`,u,{side:T.DoubleSide}));m.frustumCulled=false;scene.add(m);return m};
 mk(340,`uniform float uP;float size(){return .34+.2*r.y;}vec3 place(){float s=1.6+r.w*1.5;float y=mod(r.z*64.-uT*s,64.);o=step(r.x,uP);vec3 p=vec3(mix(-32.,60.,r.x*7.-floor(r.x*7.)),y-.2,mix(50.,96.,fract(r.y*5.3)));p.x+=sin(uT*.6+r.y*20.)*2.;p.z+=cos(uT*.5+r.x*20.)*1.6;return p;}`,{uP:PF});
 burst.m=[0,1,2,3].map(()=>mk(burst.n,`uniform vec4 uB;uniform vec3 uR,uUp;float size(){return .045*uB.w*0.+.034*length(uB.xyz-cameraPosition);}vec3 place(){float t=uB.w;o=step(0.,t)*step(t,2.6);float a=r.x*6.283,q=(.3+r.y)*(1.-exp(-t*2.6));float k=length(uB.xyz-cameraPosition)*.17;return uB.xyz+(uR*cos(a)*q+uUp*(sin(a)*q+q*.9-t*t*.75))*k;}`,{uB:{value:new T.Vector4(0,0,0,-1)},uR:{value:V(1,0,0)},uUp:{value:V(0,1,0)}}))}
function toss(x,y){const m=burst.m?.[burst.at++%4];if(!m)return;const p=V(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(14).add(cam.position),u=m.material.uniforms;u.uB.value.set(p.x,p.y,p.z,0);u.uR.value.setFromMatrixColumn(cam.matrixWorld,0);u.uUp.value.setFromMatrixColumn(cam.matrixWorld,1)}

/* birds that leave the roof at sunrise */
let birds;{const n=14,g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([0,0,-.5,-1,0,0,0,0,.45, 0,0,-.5,0,0,.45,1,0,0]),3));const a=new Float32Array(n*3);for(let i=0;i<n*3;i++)a[i]=rnd();g.setAttribute('r',new T.InstancedBufferAttribute(a,3));g.instanceCount=n;birds=new T.Mesh(g,mat(`attribute vec3 r;uniform float uB,uT;varying vec3 vW;void main(){vec3 p=position*1.5;p.y+=abs(position.x)*sin(uT*(9.+r.x*3.)+r.y*9.)*1.2;vec3 w=vec3(-70.,40.,-30.)+vec3(r.x*34.,r.y*16.,r.z*30.)+vec3(uB*17.,uB*3.+sin(uB+r.x*7.)*1.5,uB*-4.);vW=w+p;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,`varying vec3 vW;void main(){gl_FragColor=vec4(fin(vec3(.03,.03,.06),vW),1.);}`,{uB:{value:0}},{side:T.DoubleSide}));birds.frustumCulled=false;scene.add(birds)}

/* ---------- the film ---------- */
const END=46,film={t:0,run:false,done:false};
//      sec  camera           looks at         lens
const K=[[0, 19.15,1.25,100.6, 19.15,.95,94.6, 40],[3.2, 19.2,2.4,103, 19.15,1,92, 42],[7, 19.3,20,108, 19.15,-.3,80, 48],[11, 19.1,25,111, 19.15,-.3,81.5, 48],[14.6, 12.5,5,86, 12.2,7.4,57, 50],[16.2, 10,5,92, 12.4,11,56, 52],[19, 4,8,118, 14,31,50, 54],[22.8,-32,31,114, 13.5,33.5,42, 52],[26.6, 27,41,126, 14,33,46, 48],[29.4, 14.5,6.5,96, 14.2,8,56, 50],[32.4, 19.15,5.8,74, 19.15,5.6,50, 54],[34.4, 19.6,5.4,56, 19.8,5.4,36, 60]];
const HERO=[2,17,126,13.4,24.5,45,44];
function pose(t){let i=0;while(i<K.length-2&&K[i+1][0]<t)i++;const a=K[i],b=K[i+1],p=K[i-1]||a,n=K[i+2]||b,h=b[0]-a[0],u=clamp((t-a[0])/h);return a.slice(1).map((v,j)=>{j++;const m0=p==a?0:(b[j]-p[j])/(b[0]-p[0])*h,m1=n==b?(b[j]-a[j])*.9:(n[j]-a[j])/(n[0]-a[0])*h,u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*a[j]+(u3-2*u2+u)*m0+(-2*u3+3*u2)*b[j]+(u3-u2)*m1})}
const look={y:0,p:0,vy:0,ty:0,tp:0};let evening=0,evenTo=0,heroAt=0;
const NIGHT={sun:[0,0,0],sky:[.05,.075,.2],lamp:[8.5,4.9,2.2],top:[.006,.012,.06],mid:[.02,.025,.12],hor:[.042,.045,.17],low:[.012,.014,.045],glow:[.1,.05,.12]},DAWN={sun:[2.5,1.5,.78],sky:[.25,.29,.45],lamp:[1.9,1.05,.48],top:[.07,.2,.52],mid:[.62,.3,.27],hor:[.66,.31,.24],low:[.25,.15,.14],glow:[.5,.2,.06]};
function light(d){const L=(n,u)=>u.value.setRGB(...NIGHT[n].map((v,i)=>mix(v,DAWN[n][i],d)));L('sun',U.uSun);L('sky',U.uSky);L('lamp',U.uLamp);L('top',U.uTop);L('hor',U.uHor);L('mid',U.uMid);L('low',U.uLow);L('glow',U.uGlowC);U.uStar.value=1-ease(d,0,.7)}
const cues=[[1.2,5.6,'l1'],[8.2,12.4,'l2'],[15.2,19.4,'l3'],[21,26.2,'l4'],[35.4,39.8,'l5']];let cue=null;
function say(c){if(c==cue)return;cue=c;const box=$('#says');box.querySelectorAll('.line').forEach(e=>{e.classList.add('bye');setTimeout(()=>e.remove(),700)});if(!c)return;const a=W['film'+c[1]+'a']||'',b=W['film'+c[1]+'b']||'';if(!a&&!b)return;const e=document.createElement('p');e.className='line';for(const [tag,s,d] of [['span',a,0],['b',b,.18]]){const q=document.createElement(tag);q.dataset.k='film'+c[1]+(tag=='b'?'b':'a');s.split(' ').forEach((w,i)=>{const x=document.createElement('i');x.textContent=w+'\u00a0';x.style.animationDelay=d+i*.09+'s';q.append(x)});e.append(q)}box.append(e)}
function apply(t,dt){U.uT.value+=dt;const T_=film.done?END:t;let d=ease(T_,18.4,25.5);evening+=(evenTo-evening)*(1-Math.exp(-dt*1.8));if(film.done)d=1-evening;light(d);
 U.uDraw.value=ease(T_,3.4,9.4);U.uFill.value=ease(T_,7.4,10.6);U.uName.value=clamp((T_-8.2)/2.8);FT.value=T_+.6;U.uFire.value=ease(T_,0,1)*.05+ease(T_,5.8,9.5)*mix(.95,.18,d);U.uFire.value*=.95+.05*Math.sin(U.uT.value*8)*Math.sin(U.uT.value*5.1);
 U.uRise.value=mix(-6,64,ease(T_,12.6,17.6));U.uDawn.value=film.done?-20:mix(62,-14,clamp((T_-20)/6));U.uSign.value=ease(T_,12.4,14.4)*(1+.08*Math.sin(U.uT.value*2));GAR.value=film.done?9:Math.max(0,(T_-12.6)*.62);U.uExp.value=mix(1.15,.92,d);
 PF.value=film.done?.55:ease(T_,20,24)*.8;birds.material.uniforms.uB.value=T_-20+(film.done?U.uT.value-heroAt:0);birds.visible=T_>20&&d>.4;
 gate.position.x=-10.6*ease(T_,29.4,32.2);
 const door=!film.done&&t>34;kal.visible=T_>4.4;kal.scale.setScalar(1.05*Math.max(.001,ease(T_,4.4,6)));film.gan.visible=T_<5.8;GA.value=T_<4.1?ease(T_,.5,3.4):1+ease(T_,4.1,5.6);
 U.uDay.value=d;const op=film.done?0:ease(t,36,40);U.uOpen.value=op;leaves[0].rotation.y=op*1.75;leaves[1].rotation.y=-op*1.75;bells.forEach((b,i)=>b.rotation.z=Math.sin(U.uT.value*(1.7+i*.07)+i)*(.02+.05*op));$('#cut').style.opacity=film.done?0:ease(t,33.3,34)*(1-ease(t,34.05,34.9));
 for(const m of burst.m||[]){const b=m.material.uniforms.uB.value;if(b.w>=0)b.w+=dt;m.visible=b.w>=0&&b.w<2.6}
 $('#flash').style.opacity=film.done?Math.max(0,1-(U.uT.value-heroAt)/1.6):ease(T_,38.9,40.5);
 let c=null;for(const [a,b,k] of cues)if(!film.done&&t>=a&&t<b)c=k;say(c);$('#bar i').style.transform=`scaleX(${clamp(t/40.6)})`;
 // camera
 look.y+=(look.ty-look.y)*(1-Math.exp(-dt*7));look.p+=(look.tp-look.p)*(1-Math.exp(-dt*7));const wide=innerWidth>=800,asp=innerWidth/innerHeight;let P;
 if(film.done){const s=U.uT.value-heroAt,a=calm?0:Math.sin(s*.16)*.16,yaw=look.y+a-.1,k=1+.22*Math.exp(-s*1.1),cx=HERO[3],cz=30,r=(wide?100:Math.max(104,62/asp))*k,h=mix(15,46,clamp(look.p+.12,0,1));P=[cx+Math.sin(yaw)*r,h,cz+Math.cos(yaw)*r,cx,wide?21.5:25.5,cz+8,wide?47:44]}
 else{P=door?doorPose(t):pose(t);if(!pointer){look.ty*=1-Math.min(1,dt*.9);look.tp*=1-Math.min(1,dt*.9)}}
 cam.position.set(P[0],P[1],P[2]);cam.lookAt(P[3],P[4],P[5]);if(!film.done){cam.rotateOnWorldAxis(V(0,1,0),look.y);cam.rotateX(look.p)}
 cam.fov=P[6]*(film.done?1:asp>1?.86:1);if(!film.done&&asp<.5)cam.fov*=1+(.5-asp)*.5;cam.aspect=asp;
 const w=innerWidth,H=innerHeight,cardH=$('#card').classList.contains('open')?apply.h||400:apply.h=$('#card').offsetHeight;if(film.done)cam.setViewOffset(w,H,wide?w*.17:0,wide?0:cardH*.5-H*.015,w,H);else cam.clearViewOffset();if(film.done&&!wide)cam.fov=2*Math.atan(Math.tan(22*Math.PI/180)*H/Math.max(160,H-cardH)*.77)*180/Math.PI*Math.min(1,.0+1);cam.updateProjectionMatrix()}
function finish(){if(film.done)return;film.done=true;film.run=false;heroAt=U.uT.value;look.y=look.ty=look.p=look.tp=0;document.body.classList.add('done');$('#card').inert=false;$('#sky').hidden=false;$('#skip').hidden=true;if(sound&&Math.abs(au.currentTime-CARD)>.4)sync(true)}
function start(t=0){more(false);film.t=t;film.done=false;film.run=true;evening=evenTo=0;document.body.classList.remove('done');$('#card').inert=true;$('#sky').hidden=true;$('#skip').hidden=false;for(const k in look)look[k]=0;if(sound)sync(true)}

/* ---------- touch: look around, throw petals; the first touch also brings the music in ---------- */
let pointer=null,moved=0;const cv=$('#view');
cv.addEventListener('pointerdown',e=>{pointer=[e.clientX,e.clientY];moved=0;cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!pointer)return;const dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];moved+=Math.abs(dx)+Math.abs(dy);pointer=[e.clientX,e.clientY];const k=film.done?-.0055:.0028;look.ty=clamp(look.ty+dx*k,film.done?-1.15:-.6,film.done?1.15:.6);look.tp=clamp(look.tp+dy*(film.done?.004:.0022),film.done?-.1:-.3,film.done?.9:.3)});
for(const n of ['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(pointer&&moved<9&&n=='pointerup')toss(e.clientX,e.clientY);pointer=null});
// The film has its own music, written to its timing; another song chosen in the editor simply loops.
const CARD=40.6;let sound=false,wanted=true,blob=null,own=true;const au=new Audio();au.preload='auto';
const SCORE='assets/audio/griha-pravesam.mp3',song=()=>cfg.music?.url||SCORE,allowed=()=>cfg.music?.enabled!==false;
function tune(){own=song()==SCORE;const u=own&&blob||song();if(au.dataset.u!==u){au.dataset.u=u;au.src=u}au.loop=!own;au.volume=clamp((cfg.music?.volume??.5)*1.5)}
function sync(force){if(!own)return;const t=film.done?Math.max(CARD,force?CARD:au.currentTime):film.t;if(force||Math.abs(au.currentTime-t)>.3)try{au.currentTime=t}catch{}}
au.addEventListener('loadedmetadata',()=>sync());au.addEventListener('ended',()=>{if(own&&sound){au.currentTime=CARD;au.play().catch(()=>{})}});
function showSound(v){sound=v;if(v)setTimeout(()=>{if(sound&&own&&!film.done&&Math.abs(au.currentTime-film.t)>.1)au.currentTime=film.t+.05},900);$('#sound').setAttribute('aria-pressed',v)}
function setSound(v){if(v&&allowed()){tune();sync();showSound(true);au.play().catch(e=>{if(e.name=='NotAllowedError'){showSound(false);wanted=true}})}else{showSound(false);au.pause()}}
addEventListener('click',e=>{if(wanted&&!e.target.closest?.('#sound')){wanted=false;setSound(true)}},true);
$('#sound').onclick=()=>{wanted=false;setSound(!sound)};document.addEventListener('visibilitychange',()=>{if(!sound)return;if(document.hidden)au.pause();else{sync();au.play().catch(()=>{})}});
$('#skip').onclick=()=>{$('#first').classList.add('go');finish()};$('#again').onclick=()=>start(0);$('#sky').onclick=()=>{evenTo=evenTo?0:1};
$('#lang').onclick=()=>{lang=lang=='te'?'en':'te';reword()};
function reword(){const n=who();words();cue=null;$('#says').replaceChildren();if(gu&&(n!==who()||reword.l!==lang)){reword.l=lang;gu.tN.value.dispose();gu.tN.value=nameTex()}}
// Save date: Google Calendar on Android, the "Add event" sheet on iPhone / iPad, a file on computers.
$('#cal').onclick=()=>{const z=d=>d.toISOString().replace(/[-:]|\.\d+/g,''),s=new Date(cfg.event.start+':00+05:30');if(isNaN(s))return;const e=new Date(+s+(Number(cfg.event.durationMinutes)||180)*6e4),title=W.title1+' '+W.title2,details=[W.hostsLabel,W.hosts,cfg.event.mapUrl].filter(Boolean).join(' — '),ua=navigator.userAgent;
 if(/Android/i.test(ua)){const u='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title,dates:z(s)+'/'+z(e),details,location:W.address||''}),w=open(u,'_blank');if(w)w.opener=null;else location.href=u;return}
 const q=x=>String(x||'').replace(/([,;\\])/g,'\\$1').replace(/\n/g,'\\n'),ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//GrihaPravesam//EN','BEGIN:VEVENT','UID:'+Date.now()+'@grihapravesam','DTSTAMP:'+z(new Date),'DTSTART:'+z(s),'DTEND:'+z(e),'SUMMARY:'+q(title),'LOCATION:'+q(W.address),'DESCRIPTION:'+q(details),'END:VEVENT','END:VCALENDAR'].join('\r\n');
 if(/iPad|iPhone|iPod/.test(ua)||(navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1)){location.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(ics);return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));a.download='griha-pravesam.ics';a.click()};

/* ---------- load, then go: nothing to press ---------- */
function size(){R.setSize(innerWidth,innerHeight,false)}addEventListener('resize',size);size();
async function load(){const D='assets/film/house/',tl=new T.TextureLoader(),L={};L.house=await (await fetch(D+'house.json')).json();
 const tx=async(k,f,lin)=>{const t=await tl.loadAsync(D+f+'.webp');t.flipY=lin=='g';t.anisotropy=4;if(!lin)t.wrapS=t.wrapT=T.RepeatWrapping;L[k]=t};
 const pic=async(k,f,mir)=>{const t=await tl.loadAsync('assets/film/art/'+f+'.webp');if(mir){t.wrapS=T.MirroredRepeatWrapping;t.minFilter=T.LinearFilter;t.generateMipmaps=false}else t.anisotropy=8;L[k]=t};
 const [gl]=await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(D+'house.glb'),pic('dawn','sky-dawn',1),pic('night','sky-night',1),pic('door','door'),pic('gan','ganesha'),...['sun','sky','lamps'].flatMap(k=>[tx(k,k,1),tx('g_'+k,'ground_'+k,'h')]),...Object.keys(L.house.mats).filter(k=>L.house.mats[k].t).map(k=>tx(k,k)),Promise.race([GP.fontsReady('te').then(()=>Promise.all([document.fonts.load("40px Ramaraja",who()),document.fonts.load("40px 'Rozha One'",'Aa')])),new Promise(r=>setTimeout(r,3500))])]);
 SK.d.value=L.dawn;SK.n.value=L.night;house(gl,L);ground(L);doorway(L);ganesha(L);lamps3d();kalasham();palms();banana(2.3,60.2,1.1,.4);banana(27.6,60.2,1.1,2.2);layout();film.flowers=[garlands(STR,DROPS,1),garlands(STR2,DROPS2,0)];mango();fires();petals()}
function layout(){const row=(x0,x1,n,y,z,sag,t,pat,dr=0)=>{for(let i=0;i<n;i++){const a=mix(x0,x1,i/n),b=mix(x0,x1,(i+1)/n);STR2.push([[a,y,z],[b,y,z],sag,t+i*.16,pat,.26]);if(dr)DROPS2.push([a,y-.1,z+.08,dr,t+.3+i*.16,pat,.24])}if(dr)DROPS2.push([x1,y-.1,z+.08,dr,t+.3+n*.16,pat,.24])};
 row(-.4,15.7,5,23.4,54.75,.85,.9,'oy',2.6);row(.1,12.3,4,37.8,52,.9,1.6,'yo',2.2);row(13.2,25.1,4,45.3,52.6,.8,2,'or',2.2);row(4.8,11.3,2,27.2,52,.6,1.3,'yw');row(13.2,21.2,3,27.2,52,.6,1.4,'yw');
 for(let i=0;i<3;i++)STR.push([[13.5+i*4.5,8.85,59.3],[18+i*4.5,8.85,59.3],1,.5+i*.15,'oy']);for(let i=0;i<4;i++)STR.push([[3.5+i*3.1,12.3,59.15],[6.6+i*3.1,12.3,59.15],.8,.2+i*.15,'yo']);for(const x of [13.5,24.7])DROPS.push([x,7.8,59.25,6.2,.8,'ooyr']);DROPS.push([3.75,12.1,59.15,9,.6,'ooyr'],[15.8,12.1,59.15,2.6,.7,'ooyr'])}
let last=0,slow=0,cnt=0;
// If a phone stalls, the music runs on without the film. A small gap: the film catches up; a long one: the music goes back.
function keepTime(){if(!sound||!own||au.paused||au.seeking||film.t<1.5)return;const gap=au.currentTime-film.t;if(gap>.35&&gap<2.5)film.t=au.currentTime;else if(Math.abs(gap)>.35)au.currentTime=film.t}
function frame(n){const raw=(n-last)/1000||0,dt=Math.min(.12,raw);last=n;if(film.run){film.t+=dt;keepTime();if(film.t>=40.6)finish()}apply(film.t,dt);R.render(scene,cam);
 if(dt>0&&raw<.25&&!document.hidden){slow+=dt;if(++cnt==50){if(slow/50>1/38&&dpr>1){dpr=Math.max(1,dpr-.35);R.setPixelRatio(dpr);size()}cnt=slow=0}}}
window.FILM={film,au,start,finish,scene,cam,R,U,apply,STR,DROPS,V,set even(v){evenTo=evening=v},shot(t,pose_){film.run=false;if(t!=null)film.t=t;R.setAnimationLoop(null);if(film.done)document.body.classList.add('done');$('#first').style.display='none';apply(film.t,0);if(pose_){cam.clearViewOffset();cam.position.set(...pose_.slice(0,3));cam.lookAt(...pose_.slice(3,6));cam.fov=pose_[6]||45;cam.updateProjectionMatrix()}R.render(scene,cam);return R.info.render}};
load().then(async()=>{apply(0,0);await R.compileAsync(scene,cam);R.render(scene,cam);const t0=calm?40.6:+Q.get('at')||0;const wait=Math.max(0,1600-performance.now());setTimeout(()=>{if(!film.done)start(t0);$('#first').classList.add('go');last=performance.now();R.setAnimationLoop(frame);
 if(!preview&&allowed()&&wanted){tune();au.play().then(()=>{wanted=false;showSound(true);sync()}).catch(()=>{})}},wait);if(song()==SCORE&&allowed())fetch(song()).then(r=>r.blob()).then(b=>{if(!sound)blob=URL.createObjectURL(b)}).catch(()=>{});window.READY=1}).catch(e=>{console.error(e);document.documentElement.classList.add('nogl');finish()});


/* ---------- inside the editor: words change as they are typed ---------- */
if(preview){addEventListener('message',e=>{const m=e.data||{};if(e.source!==parent||e.origin!==location.origin)return;
 if(m.type=='gp:config'){cfg=m.config;if(m.lang)lang=m.lang;guest.name=m.guestName||'';reword()}
 if(m.type=='gp:more'){finish();more(true)}
 if(m.type=='gp:replay'){if(m.skipDoor)finish();else start(0)}
 if(m.type=='gp:seek')start(m.t)});
 addEventListener('click',e=>{const k=e.target.closest('[data-t]')?.dataset.t||e.target.closest('[data-k]')?.dataset.k;if(k&&!e.target.closest('nav'))parent.postMessage({type:'gp:focus',key:k},location.origin)});parent.postMessage({type:'gp:ready'},location.origin)}

if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)&&!preview)navigator.serviceWorker.register('sw.js').catch(()=>{});
