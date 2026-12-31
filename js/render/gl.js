'use strict';
/* WebGL2: შეიდერები და დაბალი დონის დამხმარეები */
const GLSL = {
  head: `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
`,
  /* სინათლე ბლოკების ბადიდან: sqrt-ით შეკუმშული, მაქსიმუმი 2.0 */
  light: `
uniform sampler2D uLight; uniform vec4 uLRect;
vec4 lightRaw(vec2 w){ return texture(uLight,(w-uLRect.xy)*uLRect.zw); }
vec3 lightAt(vec2 w){ vec3 l=lightRaw(w).rgb; return l*l*2.; }
`,
  noise: `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
`,
  quad: `
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0,1); }`,

  sprV: `
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aFx;
uniform vec4 uView; uniform vec2 uTexS; uniform float uTime,uWind;
out vec2 vUV,vW; out vec4 vCol; out vec4 vFx;
void main(){
  vec2 p=aPos;
  if(aFx.w>0.) p.x+=(sin(uTime*1.9+p.x*.045)+sin(uTime*3.1+p.x*.11)*.4+uWind*1.4)*aFx.w*7.;
  vW=p; vUV=aUV/uTexS; vCol=aCol; vFx=aFx;
  gl_Position=vec4((p.x-uView.x)*uView.z-1.,1.-(p.y-uView.y)*uView.w,0,1);
}`,
  sprF: `
in vec2 vUV,vW; in vec4 vCol; in vec4 vFx;
uniform sampler2D uTex; uniform float uGlowK,uLit;
layout(location=0) out vec4 o; layout(location=1) out vec4 g;
void main(){
  vec4 c=texture(uTex,vUV); if(c.a<.004) discard;
  vec3 r=c.rgb*vCol.rgb; r=mix(r,vec3(c.a),vFx.z);
  float em=max(vFx.x,1.-uLit);
  vec3 l=r*mix(lightAt(floor(vW)+.5),vec3(1),em)*vCol.a;
  float a=c.a*vCol.a*(1.-vFx.y);
  o=vec4(l,a); g=vec4(r*vCol.a*vFx.x*uGlowK,a);
}`,

  tileV: `
layout(location=0) in vec2 aT; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB;
uniform vec4 uView;
out vec2 vQ; flat out vec2 vT; flat out vec4 vA,vB;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vQ=q*16.; vT=aT; vA=aA; vB=aB; vec2 p=(aT+q)*16.;
  gl_Position=vec4((p.x-uView.x)*uView.z-1.,1.-(p.y-uView.y)*uView.w,0,1);
}`,
  /* A: მასალა, გადაფარვა+1, კიდის სვეტი, კიდის რიგი. B: შემოჭრილი მასალა+1, მისი სვეტი, ნათება, ვარიანტი */
  tileF: `
in vec2 vQ; flat in vec2 vT; flat in vec4 vA,vB;
uniform sampler2DArray uMat; uniform sampler2D uEdge; uniform float uWall,uRelief;
layout(location=0) out vec4 o; layout(location=1) out vec4 g;
float lum(vec2 w){ vec3 l=lightRaw(w).rgb; return dot(l*l,vec3(.4,.4,.2)); }
void main(){
  ivec2 q=clamp(ivec2(floor(vQ)),0,15);
  vec4 e=texelFetch(uEdge,ivec2(vA.z*16.,vA.w*16.)+q,0); if(e.a<.5) discard;
  float lay=vA.x;
  if(vB.x>.5 && texelFetch(uEdge,ivec2(vB.y*16.,(9.+vB.w)*16.)+q,0).a>.5) lay=vB.x-1.;
  bool glass=vA.w>7.5&&vA.w<8.5, over=!glass&&vA.y>.5&&e.b>.5; if(over) lay=vA.y-1.;
  ivec2 m=(ivec2(vT)*16+q)&63; int L=int(lay);
  vec4 c=texelFetch(uMat,ivec3(m,L),0);
  vec2 w=vT*16.+vec2(q)+.5; vec4 lr=lightRaw(w); vec3 l=lr.rgb*lr.rgb*2.;
  float a=1.;
  if(glass){ a=e.b>.5?.85:c.a*.9; }
  else {
    vec2 n=vec2(texelFetch(uMat,ivec3((m+ivec2(63,0))&63,L),0).a,texelFetch(uMat,ivec3((m+ivec2(0,63))&63,L),0).a)-c.a;
    vec2 d=vec2(lum(w+vec2(9,0))-lum(w-vec2(9,0)),lum(w+vec2(0,9))-lum(w-vec2(0,9)));
    d/=lum(w)*.9+.06; float dl=length(d); if(dl>1.) d/=dl;
    l*=1.+clamp(dot(n,d)*uRelief,-.45,.8);
  }
  vec3 r=c.rgb*(e.r*1.992);
  if(uWall>.5){ float ao=1.-lr.a*.62; r=mix(vec3(dot(r,vec3(.35,.45,.2))),r,.82)*vec3(.6,.57,.69)*ao; }
  float em=vB.z/255.*smoothstep(.42,.8,max(r.r,max(r.g,r.b)));
  o=vec4(r*mix(l,vec3(1),em)*a,a); g=vec4(r*em*.9,a);
}`,

  liqV: `
layout(location=0) in vec4 aP; uniform vec4 uView; out vec2 vW; out vec2 vD;
void main(){ vW=aP.xy; vD=aP.zw; gl_Position=vec4((aP.x-uView.x)*uView.z-1.,1.-(aP.y-uView.y)*uView.w,0,1); }`,
  liqF: `
in vec2 vW; in vec2 vD; uniform float uTime;
layout(location=0) out vec4 o; layout(location=1) out vec4 g;
void main(){
  vec2 p=floor(vW); float dep=vD.x;
  if(vD.y<.5){
    vec3 l=lightAt(p+.5);
    float wv=sin(p.x*.13+uTime*1.7)+sin(p.x*.053-uTime*1.1);
    float s=dep-wv*.45; if(s<-.2) discard;
    float k=clamp(dep/110.,0.,1.);
    vec3 c=mix(vec3(.13,.56,.62),vec3(.05,.15,.40),k);
    float ca=vn(vec2(p.x*.11+uTime*.35,p.y*.19-uTime*.12))*vn(vec2(p.x*.09-uTime*.28,p.y*.15+uTime*.2));
    c+=vec3(.22,.42,.4)*smoothstep(.34,.52,ca)*(1.-k)*.8;
    float foam=step(s,1.3); c=mix(c,vec3(.82,.98,1.),foam*.75);
    float a=mix(.5,.82,k)+foam*.25; o=vec4(c*(l+.015)*a,a); g=vec4(0,0,0,a);
  } else {
    float n=vn(p*.085+vec2(uTime*.16,-uTime*.05))*.6+vn(p*.21-vec2(uTime*.1,uTime*.13))*.4;
    n=floor(n*7.+.5)/7.; float top=step(dep,1.8);
    vec3 c=mix(vec3(.42,.05,.05),vec3(1.,.42,.08),smoothstep(.25,.62,n)); c=mix(c,vec3(1.,.86,.42),smoothstep(.6,.85,n));
    c=mix(c,vec3(1.,.93,.6),top); c*=1.-clamp(dep/220.,0.,.45);
    o=vec4(c,1.); g=vec4(c*(.55+top*.4),1.);
  }
}`,

  skyF: `
uniform vec2 uRes; uniform vec3 uC0,uC1,uC2,uSunC; uniform vec4 uSun; uniform vec4 uP; uniform float uTime,uPx;
layout(location=0) out vec4 o; layout(location=1) out vec4 g;
void main(){
  vec2 f=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uPx; vec2 a=floor(f); float y=1.-(a.y/(uRes.y/uPx)); y=clamp(y+uP.y,0.,1.);
  vec3 c=y<.42?mix(uC0,uC1,smoothstep(0.,1.,y/.42)):mix(uC1,uC2,smoothstep(0.,1.,(y-.42)/.58));
  float d=length(a-uSun.xy)/uSun.z; c+=uSunC*(exp(-d*2.6)*.75+exp(-d*.8)*.22)*uSun.w;
  vec2 sp=a+vec2(uP.z,0.); vec2 cell=floor(sp/19.); float r=h21(cell+3.7);
  if(r>.42){ vec2 q=floor(vec2(h21(cell+9.1),h21(cell+17.3))*17.)+cell*19.; float tw=.55+.45*sin(uTime*(1.+r*3.)+r*60.);
    vec2 dd=abs(sp-q); float on=step(max(dd.x,dd.y),.5); if(r>.965) on=max(on,step(dd.x+dd.y,1.5)*.55);
    c+=mix(vec3(.75,.82,1.),vec3(1.,.88,.7),h21(cell+31.))*on*tw*uP.x*smoothstep(.12,.55,y); }
  o=vec4(c+(h21(gl_FragCoord.xy*.71)-.5)/170.,1.); g=vec4(uSunC*exp(-d*5.)*uSun.w*.35,1.);
}`,

  /* ბადის გადიდება ბიკუბური ფილტრით: რბილი ნახევარჩრდილები */
  upF: `
uniform sampler2D uTex; uniform vec2 uIn; uniform vec2 uOut; out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy/uOut*uIn-.5, f=fract(p); p-=f;
  vec2 f2=f*f,f3=f2*f, w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
  vec2 g0=w0+w1,g1=w2+w3,h0=(p-.5+w1/g0)/uIn,h1=(p+1.5+w3/g1)/uIn;
  vec4 a=texture(uTex,h0),b=texture(uTex,vec2(h1.x,h0.y)),c=texture(uTex,vec2(h0.x,h1.y)),d=texture(uTex,h1);
  o=mix(mix(d,c,g0.x),mix(b,a,g0.x),g0.y);
}`,
  blurF: `
uniform sampler2D uTex; uniform vec2 uStep; uniform vec2 uOut; out vec4 o;
void main(){
  vec2 u=gl_FragCoord.xy/uOut; vec3 c=texture(uTex,u).rgb*.227;
  c+=(texture(uTex,u+uStep*1.385).rgb+texture(uTex,u-uStep*1.385).rgb)*.316;
  c+=(texture(uTex,u+uStep*3.231).rgb+texture(uTex,u-uStep*3.231).rgb)*.0703;
  o=vec4(c,1);
}`,
  postF: `
uniform sampler2D uScene,uB1,uB2; uniform vec2 uRes; uniform float uTime,uPx; uniform vec4 uG; uniform vec3 uTint; uniform vec4 uOverC; out vec4 o;
void main(){
  vec2 u=gl_FragCoord.xy/uRes; vec4 s=texture(uScene,u);
  if(s.a<.5){ float y=floor(gl_FragCoord.y/uPx); vec2 v=u+vec2(floor(sin(y*.21+uTime*2.6)*1.4+.5)*uPx/uRes.x,0.); vec4 t=texture(uScene,v); if(t.a<.5) s=t; }
  vec3 c=s.rgb+texture(uB1,u).rgb*.85+texture(uB2,u).rgb*.9;
  c*=uTint; float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l),c,uG.x); c=mix(vec3(.5),c,uG.y);
  vec2 q=(u-.5)*vec2(1.05,1.); float vg=smoothstep(.42,.86,length(q)); c*=1.-vg*uG.z;
  c=mix(c,uOverC.rgb,uOverC.a*(.35+vg*.65)); c*=uG.w;
  o=vec4(c+(h21(gl_FragCoord.xy*.37+fract(uTime))-.5)/255.,1.);
}`,
};

class GLX {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
  }
  program(vs, fs) {
    const gl = this.gl, sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, GLSL.head + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + '\n' + src);
      return s;
    };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  tex(w, h, data, { linear = false, repeat = false, fmt = 'RGBA8' } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl[fmt], w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data ?? null);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w, h };
  }
  fbo(w, h, n = 1, linear = true) {
    const gl = this.gl, f = gl.createFramebuffer(), tx = []; w = Math.max(1, w | 0); h = Math.max(1, h | 0);
    for (let i = 0; i < n; i++) tx.push(this.tex(w, h, null, { linear }));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    tx.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0));
    gl.drawBuffers(tx.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return { f, w, h, tx };
  }
  freeFbo(o) { if (!o) return; this.gl.deleteFramebuffer(o.f); for (const t of o.tx) this.gl.deleteTexture(t.t); }
  bind(unit, t, target) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target ?? gl.TEXTURE_2D, t.t ?? t); }
}
