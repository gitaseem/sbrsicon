/** Hero background: living tissue, drawn by one WebGL fragment shader in the palette on the paper ground.
 *  Cells are stained in sky, green and blue tints with navy membranes and green nuclei, like a stained micrograph or
 *  a bioprinted scaffold. On load the tissue grows in from the right once. After that it never loops on its own:
 *  the cells magnify and turn green around the cursor, drift a little with the scroll, and a click on open hero
 *  background sends a pulse through them. CSS keeps it faint behind the text. Reduced motion: one still frame. */
(function(){
"use strict";
var cv = document.getElementById("cells");
if(!cv) return;
var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
// On a touch screen the tissue holds still while the page scrolls (it still grows in and answers a tap): redrawing a
// full-screen shader on every scroll frame is too much for a phone.
var TOUCH = window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches;
var gl = cv.getContext("webgl", { alpha:true, premultipliedAlpha:true, antialias:false, depth:false, powerPreference:"low-power" });
if(!gl) return;

var VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
var FRAG = [
"precision mediump float;",
"uniform vec2 R;uniform float T;uniform vec2 M;uniform float L;uniform float D;uniform float G;uniform vec3 P;",
"const vec3 INK=vec3(0.043,0.122,0.267);",
"const vec3 GRN=vec3(0.22,0.66,0.40);",
"const vec3 LGR=vec3(0.486,0.796,0.537);",
"const vec3 SKY=vec3(0.365,0.639,0.937);",
"const vec3 BLU=vec3(0.020,0.400,0.949);",
"vec2 hash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}",
"void main(){",
"  vec2 px=gl_FragCoord.xy;",
"  vec2 m=vec2(M.x,R.y-M.y);",
"  vec2 dm=px-m;float dl=length(dm);float lens=L*exp(-dl*dl/(2.0*200.0*200.0*D*D));",
"  vec2 q=(px-dm*lens*0.42)/(92.0*D);",
"  vec2 g=floor(q),f=fract(q);",
"  float f1=8.0,f2=8.0;vec2 nearest=vec2(0.0);vec2 seed=vec2(0.0);vec2 cell=vec2(0.0);",
"  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){",
"    vec2 o=vec2(float(i),float(j));",
"    vec2 h=hash(g+o);",
"    vec2 c=o+0.5+0.38*sin(T+6.2831*h)-f;",
"    float d=dot(c,c);",
"    if(d<f1){f2=f1;f1=d;nearest=c;seed=h;cell=g+o;}else if(d<f2){f2=d;}",
"  }",
"  f1=sqrt(f1);f2=sqrt(f2);",
/* growth: each cell appears at its own moment, the right side first */
"  float at=0.55*(1.0-(cell.x*92.0*D)/R.x)+0.35*seed.x;",
"  float grow=smoothstep(at,at+0.25,G);",
/* a click sends a pulse ring through the tissue */
"  float pr=length(px-vec2(P.x,R.y-P.y))/D;float rd=(pr-P.z*900.0)/70.0;",
"  float ring=exp(-rd*rd)*(1.0-P.z)*step(0.0,P.z)*step(P.z,1.0);",
/* stain: about half the cells take a tint, in sky, green or blue */
"  vec3 tint=SKY;float ta=0.0;",
"  if(seed.x>0.42){tint=SKY;ta=0.16;}",
"  if(seed.x>0.70){tint=LGR;ta=0.26;}",
"  if(seed.x>0.88){tint=BLU;ta=0.13;}",
"  float body=ta*(1.0-0.35*smoothstep(0.0,0.9,f1));",
"  float edge=1.0-smoothstep(0.0,0.05+0.03*lens,f2-f1);",
"  float nr=length(nearest);",
"  float nuc=1.0-smoothstep(0.10,0.13,nr);",
"  float core=1.0-smoothstep(0.035,0.055,nr);",
"  vec3 col=tint;float a=body;",
"  float hot=clamp(lens*0.9+ring,0.0,1.0);",
"  col=mix(col,LGR,hot*0.8);a=max(a,hot*0.30);",
"  col=mix(col,INK,edge);a=mix(a,0.30+0.30*hot,edge);",
"  float showN=step(0.30,seed.y);",
"  col=mix(col,GRN,nuc*showN);a=mix(a,0.62+0.3*hot,nuc*showN);",
"  col=mix(col,INK,core*showN*0.6);",
"  a*=grow;",
"  gl_FragColor=vec4(col*a,a);",
"}"
].join("\n");

function sh(type, src){
  var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){ console.warn("cells:", gl.getShaderInfoLog(s)); return null; }
  return s;
}
var v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG);
if(!v || !f) return;
var prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
gl.useProgram(prog);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
var loc = gl.getAttribLocation(prog, "p");
gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
var U = {}; ["R","T","M","L","D","G","P"].forEach(function(k){ U[k] = gl.getUniformLocation(prog, k); });

var dpr = 1, mouse = { x:-9999, y:-9999 }, lens = 0, lensTo = 0, t = 1.7, grow = RM ? 1 : 0, born = 0;
var pulse = { x:0, y:0, t0:-1 }, frame = 0, onScreen = true;
function size(){
  dpr = Math.min(window.devicePixelRatio || 1, TOUCH ? 1 : cv.clientWidth < 700 ? 1.25 : 1.5);
  var w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
  if(cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
}
function pulseAge(now){ return pulse.t0 < 0 ? -1 : (now - pulse.t0) / 1400; }
function draw(now){
  gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, t); gl.uniform1f(U.D, dpr);
  gl.uniform2f(U.M, mouse.x * dpr, mouse.y * dpr); gl.uniform1f(U.L, lens); gl.uniform1f(U.G, grow);
  var a = pulseAge(now || performance.now());
  gl.uniform3f(U.P, pulse.x * dpr, pulse.y * dpr, a > 1 ? -1 : a);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
// Draws only while something changes: the growth on load, the lens easing, a pulse, or the scroll.
function tick(now){
  frame = 0;
  if(grow < 1){ grow = Math.min(1, (now - born) / 1800); }
  lens += (lensTo - lens) * 0.12;
  if(!TOUCH) t = 1.7 + window.scrollY * 0.0016;
  draw(now);
  var a = pulseAge(now);
  if(grow < 1 || Math.abs(lensTo - lens) > 0.004 || (a >= 0 && a <= 1)) kick();
  else if(a > 1) pulse.t0 = -1;
}
function kick(){ if(!frame && onScreen && !document.hidden) frame = requestAnimationFrame(tick); }

size(); draw(); cv.classList.add("on");
window.addEventListener("resize", function(){ size(); draw(); }, { passive:true });
if(RM) return;

born = performance.now(); kick();
var hero = cv.parentElement;
hero.addEventListener("pointermove", function(e){
  if(e.pointerType !== "mouse") return;
  var r = cv.getBoundingClientRect();
  mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; lensTo = 1; kick();
}, { passive:true });
hero.addEventListener("pointerleave", function(){ lensTo = 0; kick(); });
// A click on open background (not a link, button, or the mark) sends a pulse through the tissue.
hero.addEventListener("click", function(e){
  if(e.target.closest("a,button,.mark")) return;
  var r = cv.getBoundingClientRect();
  pulse = { x: e.clientX - r.left, y: e.clientY - r.top, t0: performance.now() }; kick();
});
if(!TOUCH) window.addEventListener("scroll", kick, { passive:true });
if("IntersectionObserver" in window) new IntersectionObserver(function(e){ onScreen = e[0].isIntersecting; if(onScreen) kick(); }).observe(cv);
cv.addEventListener("webglcontextlost", function(e){ e.preventDefault(); onScreen = false; });
})();
