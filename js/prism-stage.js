/**
 * Compact Glass Prism Header Stage (Pure WebGL Snell Dispersion)
 * - Strictly follows PRISM rules:
 *   1. Reads live headline text directly from the semantic <h1> DOM node (no duplicate JS strings).
 *   2. Keeps the real <h1> accessible to screen readers; reveals fallback <h1> cleanly if WebGL fails.
 *   3. Decorative canvas uses pointer-events: none so controls remain 100% interactive.
 *   4. Honours prefers-reduced-motion and syncs seamlessly across Light-First & Dark themes.
 */
(function () {
  "use strict";

  const NR = 16;

  const FS = `precision highp float;
#define NR ${NR}
uniform vec2 uRes;uniform float uDpr,uDark,uFade;
uniform vec3 uBg,uFg;
uniform sampler2D uText;
uniform vec2 uV0,uV1,uV2,uDepth,uS,uE,uDir0,uShift,uC0;
uniform float uRound,uHeadIn,uFanLen;
uniform vec2 uX[NR];uniform vec2 uD[NR];uniform float uOk[NR];uniform vec3 uC[NR];

float sdTri(vec2 p,vec2 p0,vec2 p1,vec2 p2){
  vec2 e0=p1-p0,e1=p2-p1,e2=p0-p2,v0=p-p0,v1=p-p1,v2=p-p2;
  vec2 pq0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.);
  vec2 pq1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.);
  vec2 pq2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
  float s=sign(e0.x*e2.y-e0.y*e2.x);
  vec2 d=min(min(vec2(dot(pq0,pq0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(pq1,pq1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(pq2,pq2),s*(v2.x*e2.y-v2.y*e2.x)));
  return -sqrt(d.x)*sign(d.y);
}
float prism(vec2 p){return sdTri(p,uV0,uV1,uV2)-uRound;}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h);}
float dotMask(vec2 p){vec2 g=vec2(20.,13.);vec2 q=mod(p+vec2(6.,1.)+g*.5,g)-g*.5;return 1.-smoothstep(.45,1.15,length(q));}

vec3 scene(vec2 p){
  vec3 c=mix(uBg,uFg,(uDark>.5?.11:.12)*dotMask(p));
  float t=texture2D(uText,clamp(p/uRes,0.,1.)).a;
  return mix(c,uFg,t*.97);
}

vec3 beams(vec2 p,out float white){
  vec3 L=vec3(0.);white=0.;
  vec2 head=uS+uDir0*uHeadIn;
  float di=seg(p,uS,head);
  float wi=exp(-di*di/1.6)+.15*exp(-di*di/110.);
  white=wi;L+=vec3(wi);
  for(int i=0;i<NR;i++){
    if(uOk[i]<.5)continue;
    vec2 q=p-uX[i];float t=dot(q,uD[i]);
    if(t<0.)continue;
    float d=abs(q.x*uD[i].y-q.y*uD[i].x);
    float w=1.1+t*.021;
    float f=(exp(-d*d/(w*w))+.2*exp(-d*d/(w*w*15.)))*smoothstep(uFanLen,uFanLen-110.,t)/(1.+t*.0012);
    L+=uC[i]*f*(2.35/float(NR));
  }
  return L*uFade;
}

vec3 inner(vec2 p){
  vec3 L=vec3(0.);
  if(uFanLen<=0.)return L;
  for(int i=0;i<NR;i++){if(uOk[i]<.5)continue;float d=seg(p,uE,uX[i]);L+=mix(vec3(1.),uC[i],.75)*exp(-d*d/3.)*(.9/float(NR));}
  float de=length(p-uE);L+=vec3(1.)*exp(-de*de/85.)*.5;
  return L*uFade;
}

void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  float aa=.8/uDpr+.35;
  float dF=prism(p);
  float dH=dF;for(int k=1;k<=4;k++){dH=min(dH,prism(p-uDepth*float(k)*.25));}

  float wb;vec3 B=beams(p,wb);
  vec3 outside=scene(p);
  float dm=dotMask(p);
  if(uDark>.5){outside+=B*(.2+2.5*dm);}
  else{float I=max(B.r,max(B.g,B.b));vec3 hue=B/max(I,1e-4);hue=mix(hue,vec3(.32),wb/max(I,1e-4)*.9);outside=mix(outside,hue*.92,clamp(I*(.3+1.7*dm),0.,.85));}

  vec3 side=scene(p-uDepth*.6)*(uDark>.5?.92:.97)+(uDark>.5?.028:-.015);
  if(uDark>.5)side+=B*.24;
  vec3 col=mix(side,outside,smoothstep(-aa,aa,dH));

  if(dF<2.){
    float e=1.;
    vec2 g=vec2(prism(p+vec2(e,0.))-prism(p-vec2(e,0.)),prism(p+vec2(0.,e))-prism(p-vec2(0.,e)));g=g/max(length(g),1e-4);
    float h=clamp(-dF/14.,0.,1.);float slope=pow(1.-h,1.6);
    vec3 N=normalize(vec3(g*slope*1.32,1.));
    vec2 off=-N.xy*24.-(p-uC0)*.2+uShift;
    vec3 refr=vec3(scene(p+off*1.).r,scene(p+off*1.07).g,scene(p+off*1.14).b);
    vec3 glass=refr*(uDark>.5?vec3(.9,.92,1.):vec3(.96,.97,1.))+(uDark>.5?.03:.0);
    float fr=pow(1.-N.z,1.5);
    vec3 Ld=normalize(vec3(-uDir0,.9));vec3 H=normalize(Ld+vec3(0.,0.,1.));
    float sp=pow(max(dot(N,H),0.),48.);
    vec3 iri=.5+.5*cos(6.2831*(dot(p-uC0,vec2(.004,.003))+vec3(0.,.33,.67)));
    glass+=vec3(1.)*(fr*.28+sp*.8)+iri*fr*(uDark>.5?.13:.07);
    if(uDark<.5)glass-=vec3(fr*.09);
    vec3 IN=inner(p);
    if(uDark>.5)glass+=IN;
    else{float I=max(IN.r,max(IN.g,IN.b));vec3 hue=IN/max(I,1e-4);hue=mix(vec3(.45),hue,clamp((I-min(IN.r,min(IN.g,IN.b)))/max(I,1e-4)*2.,0.,1.));glass=mix(glass,hue*.85,clamp(I*.7,0.,.7));}
    col=mix(glass,col,smoothstep(-aa,aa,dF));
  }

  vec2 b0=uV0+uDepth,b1=uV1+uDepth,b2=uV2+uDepth;
  vec3 lineC=uDark>.5?vec3(1.):vec3(0.);
  float lf=1.-smoothstep(.0,aa*1.6,abs(dF));
  float eb=abs(min(min(seg(p,b0,b1),seg(p,b1,b2)),seg(p,b2,b0))-uRound);
  float lb=1.-smoothstep(0.,aa*1.6,eb);
  col=mix(col,lineC,lb*(uDark>.5?.15:.13));
  col=mix(col,lineC,lf*(uDark>.5?.52:.42));
  gl_FragColor=vec4(col,1.);
}`;

  const VS = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

  function spectrum(l) {
    const g = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
    let r = g(l, 610, 55) + 0.35 * g(l, 415, 28);
    let gg = g(l, 540, 50);
    const b = g(l, 455, 38);
    const blue = g(l, 455, 22);
    r += blue * 0.12;
    gg -= blue * 0.1;
    const m = Math.max(r, gg, b, 1e-3);
    return [(r / m) * 0.9 + 0.1 * r, (gg / m) * 0.9 + 0.1 * gg, b / m];
  }

  const LAMBDA = Array.from({ length: NR }, (_, i) => 700 - i * (300 / (NR - 1)));
  const IOR = LAMBDA.map((l) => 1.33 + 0.03 / (l / 1000) ** 2);
  const COLORS = new Float32Array(LAMBDA.flatMap(spectrum));

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const mul = (a, s) => [a[0] * s, a[1] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const norm = (a) => {
    const l = Math.hypot(a[0], a[1]) || 1;
    return [a[0] / l, a[1] / l];
  };

  function hitEdges(o, d, V, skip) {
    let best = null;
    for (let k = 0; k < 3; k++) {
      if (k === skip) continue;
      const a = V[k];
      const e = sub(V[(k + 1) % 3], a);
      const den = d[0] * e[1] - d[1] * e[0];
      if (Math.abs(den) < 1e-9) continue;
      const w = sub(a, o);
      const t = (w[0] * e[1] - w[1] * e[0]) / den;
      const u = (w[0] * d[1] - w[1] * d[0]) / den;
      if (t > 1e-4 && u >= 0 && u <= 1 && (!best || t < best.t)) {
        best = { t, k, p: add(o, mul(d, t)) };
      }
    }
    return best;
  }

  function outward(V, k, C) {
    const a = V[k];
    const b = V[(k + 1) % 3];
    let n = norm([b[1] - a[1], -(b[0] - a[0])]);
    if (dot(n, sub(a, C)) < 0) n = mul(n, -1);
    return n;
  }

  function refract(d, n, eta) {
    const ci = -dot(n, d);
    const k = 1 - eta * eta * (1 - ci * ci);
    if (k < 0) return null;
    return norm(add(mul(d, eta), mul(n, eta * ci - Math.sqrt(k))));
  }

  function init() {
    const stage = document.getElementById("prism-stage");
    const cv = document.getElementById("prism-canvas");
    const h1 = document.getElementById("terminal-hero-h1");
    if (!stage || !cv || !h1) return null;

    const fallback = () => {
      stage.classList.add("no-webgl");
      h1.classList.remove("sr-only");
      h1.classList.add("pt-prism-fallback-h1");
    };

    let gl = null;
    try {
      gl = cv.getContext("webgl", { antialias: false, premultipliedAlpha: false, alpha: false });
    } catch (_) {}
    if (!gl) {
      fallback();
      return null;
    }

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    const pr = gl.createProgram();
    if (!vs || !fs || !pr) {
      fallback();
      return null;
    }
    gl.attachShader(pr, vs);
    gl.attachShader(pr, fs);
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      fallback();
      return null;
    }
    gl.useProgram(pr);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const locA = gl.getAttribLocation(pr, "a");
    gl.enableVertexAttribArray(locA);
    gl.vertexAttribPointer(locA, 2, gl.FLOAT, false, 0, 0);

    const U = (name) => gl.getUniformLocation(pr, name);
    const uRes = U("uRes"), uDpr = U("uDpr"), uDark = U("uDark"), uFade = U("uFade");
    const uBg = U("uBg"), uFg = U("uFg"), uText = U("uText");
    const uV0 = U("uV0"), uV1 = U("uV1"), uV2 = U("uV2"), uRound = U("uRound"), uDepth = U("uDepth");
    const uS = U("uS"), uE = U("uE"), uDir0 = U("uDir0"), uShift = U("uShift"), uC0 = U("uC0");
    const uHeadIn = U("uHeadIn"), uFanLen = U("uFanLen");
    const uX = U("uX[0]"), uD = U("uD[0]"), uOk = U("uOk[0]"), uC = U("uC[0]");
    gl.uniform3fv(uC, COLORS);

    const textCv = document.createElement("canvas");
    const textCtx = textCv.getContext("2d");
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let W = 1, H = 1, dpr = 1;
    let pointerX = 0.25, targetX = 0.25;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function uploadHeadlineTexture() {
      const str = (h1.textContent || "").trim();
      textCv.width = Math.max(1, Math.round(W * dpr));
      textCv.height = Math.max(1, Math.round(H * dpr));
      textCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      textCtx.clearRect(0, 0, W, H);
      const fsPx = Math.max(28, Math.min(62, W * 0.052));
      textCtx.font = `650 ${fsPx}px Geist, "Plus Jakarta Sans", -apple-system, sans-serif`;
      textCtx.textAlign = "center";
      textCtx.textBaseline = "middle";
      textCtx.fillStyle = "#000000";
      textCtx.fillText(str, W * 0.5, H * 0.43);

      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCv);
      gl.uniform1i(uText, 0);
    }

    function syncSize() {
      const r = stage.getBoundingClientRect();
      W = Math.max(300, r.width);
      H = Math.max(200, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
      uploadHeadlineTexture();
    }

    function renderFrame() {
      pointerX += (targetX - pointerX) * (reduceMotion ? 1 : 0.08);
      const isDark = document.documentElement.dataset.theme === "dark";
      const bg = isDark ? [0.027, 0.035, 0.055] : [1.0, 1.0, 1.0];
      const fg = isDark ? [0.953, 0.965, 0.988] : [0.043, 0.059, 0.09];

      const cx = W * 0.5 + (pointerX - 0.5) * 32;
      const cy = H * 0.44;
      const R = Math.min(W * 0.11, H * 0.34, 92);
      const rot = -Math.PI * 0.5 + (pointerX - 0.5) * 0.18;
      const V = [0, 1, 2].map((k) => {
        const ang = rot + (k * 2 * Math.PI) / 3;
        return [cx + Math.cos(ang) * R, cy + Math.sin(ang) * R];
      });

      const S = [-40, cy - R * 0.36];
      const aim = [cx - R * 0.25, cy - R * 0.08];
      const dir0 = norm(sub(aim, S));
      const hitIn = hitEdges(S, dir0, V, -1);

      const arrX = new Float32Array(NR * 2);
      const arrD = new Float32Array(NR * 2);
      const arrOk = new Float32Array(NR);
      let entry = aim;
      let headLen = Math.hypot(aim[0] - S[0], aim[1] - S[1]);

      if (hitIn) {
        entry = hitIn.p;
        headLen = hitIn.t;
        const nIn = outward(V, hitIn.k, [cx, cy]);
        for (let i = 0; i < NR; i++) {
          const dInside = refract(dir0, nIn, 1 / IOR[i]);
          if (!dInside) continue;
          const hitOut = hitEdges(entry, dInside, V, hitIn.k);
          if (!hitOut) continue;
          const nOut = outward(V, hitOut.k, [cx, cy]);
          const nOutInward = mul(nOut, -1);
          const dExit = refract(dInside, nOutInward, IOR[i]);
          if (!dExit) continue;
          arrOk[i] = 1;
          arrX[i * 2] = hitOut.p[0];
          arrX[i * 2 + 1] = hitOut.p[1];
          arrD[i * 2] = dExit[0];
          arrD[i * 2 + 1] = dExit[1];
        }
      }

      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uDpr, dpr);
      gl.uniform1f(uDark, isDark ? 1 : 0);
      gl.uniform1f(uFade, 1);
      gl.uniform3fv(uBg, bg);
      gl.uniform3fv(uFg, fg);
      gl.uniform2fv(uV0, V[0]);
      gl.uniform2fv(uV1, V[1]);
      gl.uniform2fv(uV2, V[2]);
      gl.uniform1f(uRound, 7);
      gl.uniform2f(uDepth, 8, 9);
      gl.uniform2fv(uS, S);
      gl.uniform2fv(uE, entry);
      gl.uniform2fv(uDir0, dir0);
      gl.uniform2f(uShift, (pointerX - 0.5) * 10, 0);
      gl.uniform2f(uC0, cx, cy);
      gl.uniform1f(uHeadIn, headLen);
      gl.uniform1f(uFanLen, W * 0.9);
      gl.uniform2fv(uX, arrX);
      gl.uniform2fv(uD, arrD);
      gl.uniform1fv(uOk, arrOk);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    syncSize();
    renderFrame();

    window.addEventListener("resize", () => {
      syncSize();
      renderFrame();
    });

    if (!reduceMotion) {
      let rafPending = false;
      const scheduleDraw = () => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          renderFrame();
          if (Math.abs(targetX - pointerX) > 0.002) scheduleDraw();
        });
      };

      window.addEventListener(
        "pointermove",
        (e) => {
          targetX = Math.max(0, Math.min(1, e.clientX / Math.max(1, window.innerWidth)));
          scheduleDraw();
        },
        { passive: true }
      );
    }

    return {
      refreshHeadline() {
        uploadHeadlineTexture();
        renderFrame();
      },
      refreshTheme() {
        renderFrame();
      }
    };
  }

  window.ThetaPrismStage = { init };
})();
