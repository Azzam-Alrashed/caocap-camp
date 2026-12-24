// كوكب متحرك مرسوم بالكامل في GPU: كرة، وضجيج ثلاثي الأبعاد لليابسة والسحب، وغلاف جوي.
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 res; uniform float t, lift; uniform vec2 aim;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec2 px=gl_FragCoord.xy; float unit=max(res.x,res.y*.72);
  float R=unit*.86;
  vec2 c=vec2(res.x*.5, res.y*(mix(.4,.455,step(res.x,res.y))+lift*.16)-R);
  vec2 q=(px-c)/R; float r=length(q);
  vec3 col=mix(vec3(.004,.016,.06),vec3(.0,.006,.03),clamp(px.y/res.y,0.,1.));
  vec2 g=px/(unit*.022), id=floor(g); float s=h2(id);
  if(s>.965){vec2 o=vec2(h2(id+3.1),h2(id+7.7))*.7+.15;float d=length(fract(g)-o);
    float tw=.65+.35*sin(t*1.4+s*600.); col+=vec3(.8,.9,1.)*smoothstep(.09*(.5+h2(id+1.3)),0.,d)*tw;}
  float e=max(r-1.,0.); float up=smoothstep(-.1,.85,dot(normalize(q),vec2(aim.x*.25,1.)));
  col+=(vec3(.3,.68,1.)*exp(-e*190.)*.75+vec3(.03,.3,.95)*exp(-e*26.)*.62+vec3(.01,.09,.4)*exp(-e*7.)*.45)*up;
  vec3 L=normalize(vec3(aim.x*.35,.92,.34));
  if(r<1.){
    vec3 n=vec3(q,sqrt(1.-r*r));
    float a=t*.012, ca=cos(a), sa=sin(a);
    vec3 m=vec3(n.x*ca+n.z*sa,n.y,-n.x*sa+n.z*ca);
    float land=fbm(m*3.1+vec3(4.,1.,2.));
    float lm=smoothstep(.505,.525,land);
    float ba=t*.018; vec3 k=vec3(n.x*cos(ba)+n.z*sin(ba),n.y,-n.x*sin(ba)+n.z*cos(ba));
    vec3 w=k*vec3(4.2,6.4,4.2); w+=1.1*vec3(noise(w*1.3),noise(w*1.3+9.),noise(w*1.3+17.));
    float cl=fbm(w); float c1=smoothstep(.55,.575,cl), c2=smoothstep(.63,.655,cl);
    float dif=clamp(dot(n,L),0.,1.); float day=smoothstep(.12,.98,dif);
    vec3 sea=mix(vec3(.004,.055,.2),vec3(.035,.33,.8),day); sea+=vec3(.12,.24,.2)*pow(day,7.)*.6;
    vec3 soil=mix(vec3(.05,.1,.22),vec3(.27,.41,.58),day);
    vec3 base=mix(sea,soil,lm*.75);
    vec3 cc=mix(vec3(.16,.2,.42),vec3(.93,.95,1.),smoothstep(.2,.95,dif));
    base=mix(base,cc,c1*.62+c2*.33);
    float f=pow(r,26.); base+=vec3(.12,.42,.85)*f*(.15+.75*day);
    float aa=smoothstep(1.,1.-1.6/R,r);
    col=mix(col,base,aa);
  }
  col+=(h2(px+t)-.5)/160.;
  gl_FragColor=vec4(col,1.);
}`;

export function startPlanet(canvas, { still = false, onLive = () => {} } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  let u;
  const setup = () => {
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['res', 't', 'lift', 'aim'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    return true;
  };
  if (!setup()) return null;

  let scale = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.4 : 1.25);
  let visible = true, aim = 0, target = 0, lift = 0, last = 0, slow = 0, raf = 0;
  const started = performance.now();

  const size = () => {
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  };
  const draw = (now) => {
    size();
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.t, still ? 40 : 40 + (now - started) / 1000);
    gl.uniform1f(u.lift, lift);
    gl.uniform2f(u.aim, aim, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now) => {
    raf = visible ? requestAnimationFrame(loop) : 0;
    if (now - last < 30) return; // نحو 30 إطاراً في الثانية تكفي لكوكب يدور ببطء
    const gap = now - last; last = now;
    // إن كان الجهاز ضعيفاً نخفض الدقة بدل أن تتقطع الحركة
    if (gap < 400 && gap > 58 && ++slow > 12 && scale > 0.5) { scale *= 0.75; slow = 0; }
    aim += (target - aim) * 0.05;
    draw(now);
  };
  const wake = () => { if (!raf && visible && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  // قد يسحب الجوال ذاكرة الرسم حين ينتقل الزائر إلى تطبيق آخر: تظهر الصورة الثابتة، ثم يُبنى الكوكب من جديد
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLive(false); });
  canvas.addEventListener('webglcontextrestored', () => { if (setup()) { draw(performance.now()); onLive(true); } });

  draw(performance.now());
  if (still) addEventListener('resize', () => draw(0));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden && canvas.getBoundingClientRect().bottom > 0; wake(); });
  wake();
  return { aim: (x) => { target = x; }, lift: (v) => { lift = v; if (still) draw(0); } };
}
