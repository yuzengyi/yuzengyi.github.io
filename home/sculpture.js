/* A twisted bundle of glass filaments following a trefoil.
   The curve, surface, ambient occlusion and orbits are built locally. */
(() => {
  'use strict';
  const stage = document.querySelector('.sculpture');
  const canvas = stage.querySelector('canvas');
  const toggle = document.querySelector('#motion');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let gl;
  try {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, powerPreference: 'low-power' });
  } catch {}
  if (!gl) return;

  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const add = (a,b) => a.map((v,i) => v + b[i]);
  const sub = (a,b) => a.map((v,i) => v - b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const dot = (a,b) => a.reduce((v,x,i) => v + x*b[i],0);
  const norm = a => mul(a, 1/Math.sqrt(dot(a,a)));
  const cross = ([x,y,z],[X,Y,Z]) => [y*Z-z*Y,z*X-x*Z,x*Y-y*X];
  let seed = 15547;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }

  const geometry = `
    uniform vec3 angles;
    uniform float clock;
    uniform float scale;
    uniform vec2 size;
    vec3 turn(vec3 v, vec3 a){
      vec3 c=cos(a), s=sin(a);
      v.yz=mat2(c.x,s.x,-s.x,c.x)*v.yz;
      v.xz=mat2(c.y,s.y,-s.y,c.y)*v.xz;
      v.xy=mat2(c.z,s.z,-s.z,c.z)*v.xy;
      return v;
    }
    vec4 project(vec3 v){
      float w=1.-v.z*.088;
      return vec4(v.xy*scale*min(size.x,size.y)/size.xy,-v.z*.22,w);
    }
  `;
  const vertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 tangent;
    layout(location=3) in vec3 info;
    out vec3 pos,N,T,attr;
    ${geometry}
    void main(){
      pos=turn(position,angles);
      N=turn(normal,angles);
      T=turn(tangent,angles);
      attr=info;
      gl_Position=project(pos);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 pos,N,T,attr;
    out vec4 color;
    uniform float clock;
    float gauss(float x,float width) { x /= width; return exp(-x*x); }
    const vec3 ice=vec3(.78,1.,.985), blue=vec3(.14,.39,1.), sea=vec3(.055,.81,.87);
    const vec3 warm=vec3(1.,.63,.3), pearl=vec3(1.,.96,.82);
    // Tall, curved area lights reflected in the glass.
    vec3 environment(vec3 r) {
      float band=r.y+.34*r.x-.15*r.z;
      float rim=r.x-.25*r.y;
      vec3 e=vec3(.013,.027,.056);
      e+=vec3(.12,.55,.62)*gauss(band-.36,.42);
      e+=ice*(1.4*gauss(band-.54,.12)+.75*gauss(band-.36,.025));
      e+=blue*(.82*gauss(rim+.53,.24)+.5*gauss(r.y+.4,.13));
      e+=vec3(.4,.9,1.)*gauss(rim+.68,.045);
      e+=sea*(.63*gauss(r.y+.84,.2)+1.5*gauss(r.x-.85,.06));
      e+=vec3(.92,.98,1.)*(1.34*gauss(r.y+.72,.022)+.46*gauss(band+.22,.06));
      e+=pearl*(.7*gauss(rim-.52,.035)+.22*gauss(rim-.52,.17));
      return e;
    }
    void main(){
      vec3 V=normalize(vec3(0.,0.,11.36)-pos);
      vec3 n=normalize(N);
      vec3 t=normalize(T);
      vec3 b=normalize(cross(n,t));
      float u=attr.x, v=attr.y;
      float ao=clamp(attr.z,.09,1.);
      float fres=clamp(1.-dot(V,n),0.,1.);
      float shift=v+2.*u+.17*sin(3.*u);
      float stripes=shift*51.;
      float atten=1.-smoothstep(1.,4.,fwidth(stripes));
      float groove=sin(stripes)*atten;
      float ribs=cos(shift*13.);
      n=normalize(n + b*(.028*groove+.043*ribs+.017*cos(shift*5.)));
      vec3 r=reflect(-V,n);
      float light=dot(n,normalize(vec3(-.64,.92,.45)));
      float gold=smoothstep(.31,.98,.75*sin(shift*2.0+.55)-.5*pos.y+.44*pos.x-.09);
      float azure=smoothstep(-.65,1.,-pos.x-.27*pos.y+sin(shift*3.)*.65);
      vec3 base=mix(vec3(.005,.15,.18),vec3(.016,.042,.14),azure);
      vec3 tint=mix(vec3(.16,1.,.9),vec3(.25,.45,1.),azure);
      tint=mix(tint,vec3(1.,.63,.27),gold);
      base=mix(base,vec3(.24,.088,.024),gold);
      vec3 glass=environment(r)*(.145+.58*pow(max(fres,0.),.7));
      float depth=dot(n,V);
      vec3 innerR=normalize(-r+.66*n+.21*t);
      vec3 inner=environment(innerR);
      vec3 col=base*(.29+.6*light)+tint*(.07+.13*ribs+.18*max(0.,light));
      col+=tint*(inner*.66+.12)*(.48+.38*cos(shift*9.+1.6));
      col+=tint*.32*gauss(depth-.4,.33);
      col=mix(col,col*vec3(.42,.84,1.1),.32+.22*sin(31.*shift));
      col*=.64+.24*sin(shift*6.-.6)+.3*groove;
      col+=glass*mix(pow(tint,vec3(.66)),vec3(1.),.43);
      col+=mix(tint,ice,.3)*(.68*pow(fres,3.)+.18*pow(fres,1.4));
      float threads=pow(max(0.,cos(stripes)),7.)*atten;
      col+=threads*tint*(.16+.38*max(0.,light)+.17*sin(u*13.+shift*4.));
      float tracer=gauss(sin(shift*2.5-.35),.044);
      col+=mix(tint,pearl,.55)*tracer*(.34+.90*pow(max(0.,sin(6.*u-clock*.44+v)),12.));
      col*=ao*(.83+.21*pos.z);
      col=1.-exp(-max(col,0.)*1.66);
      col=pow(col,vec3(1.07,1.14,1.13))*1.13;
      color=vec4(col,1.);
    }`;

  function path(u){
    return [.48*(sin(u)+2*sin(2*u)),.48*(cos(u)-2*cos(2*u))+.093,-.52*sin(3*u)];
  }
  function frame(u){
    const origin=path(u), tangent=norm(sub(path(u+.0001),path(u-.0001)));
    const side=norm(cross(tangent,[0,0,1])), up=cross(tangent,side);
    return v=>{
      const phase=v+2*u+.17*sin(3*u);
      const radius=.336+.022*sin(phase*3)+.012*cos(phase*5)+.025*sin(3*u);
      return add(origin, add(mul(side,radius*cos(v)),mul(up,radius*sin(v))));
    };
  }
  function mesh(){
    const steps=376, sides=144, data=new Float32Array((steps+1)*(sides+1)*12);
    const indices=new Uint16Array(steps*sides*6);
    const segments=Array.from({length:54},(_,i)=>path(TAU*i/54));
    let p=0, f=0;
    for(let i=0;i<=steps;i++){
      const u=TAU*i/steps;
      const section=frame(u), next=frame(u+.001);
      for(let j=0;j<=sides;j++){
        const v=TAU*j/sides, pos=section(v);
        const t=norm(sub(next(v),pos)), n=norm(cross(sub(section(v+.001),pos),t));
        let shade=0;
        for(let k=0;k<segments.length;k++){
          const q=segments[k],x=q[0]-pos[0],y=q[1]-pos[1],z=q[2]-pos[2];
          const dp=x*n[0]+y*n[1]+z*n[2];
          if(dp>0){
            const r2=x*x+y*y+z*z;
            shade+=dp/(r2*r2+.001);
          }
        }
        data.set(pos,p); data.set(n,p+3); data.set(t,p+6);
        data[p+9]=u; data[p+10]=v; data[p+11]=Math.exp(-.087*shade); p+=12;
        if(i<steps&&j<sides){
          const a=i*(sides+1)+j, c=a+sides+1;
          indices.set([a,a+1,c,a+1,c+1,c],f); f+=6;
        }
      }
    }
    return {data,indices};
  }

  const atmosphereVertex=`#version 300 es
    precision highp float;
    ${geometry}
    out vec2 uv;
    void main(){
      vec2 xy=vec2(gl_VertexID==1 ? 3. : -1.,gl_VertexID==2 ? 3. : -1.);
      uv=xy*size/min(size.x,size.y);
      gl_Position=vec4(xy,0.,1.);
    }`;
  const atmosphereFragment=`#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    void main(){
      vec2 p=uv;
      float fade=1.-smoothstep(.58,1.,length(p));
      float a=exp(-3.*dot(p,p));
      float b=exp(-5.*dot(p+vec2(.34,-.27),p+vec2(.34,-.27)));
      vec3 c=vec3(.016,.082,.103)*a+vec3(.008,.025,.079)*b;
      color=vec4(vec3(4.,9.,14.)/255.+c*fade,1.);
    }`;
  const starVertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 point;
    layout(location=1) in vec4 style;
    ${geometry}
    out vec4 tint;
    void main(){
      vec3 p;
      float intensity=1.;
      if(style.w>0.){
        float theta=point.x+clock*point.w;
        vec3 tilt=style.w<1.5?vec3(1.06,.13,.40):vec3(1.12,.29,-.61);
        p=turn(vec3(cos(theta)*point.y, sin(theta)*point.y,point.z),tilt+angles*.23);
        intensity=.54+.46*cos(theta+.8);
      }else{
        p=turn(point.xyz,angles*.36+vec3(.0,clock*.017,clock*.01));
        intensity=.73+.27*sin(point.x*212.+clock*.7);
      }
      gl_Position=project(p);
      gl_PointSize=max(1.,style.x*min(size.x,size.y)/800.);
      tint=vec4(style.y,style.z*intensity,style.x,style.w);
    }`;
  const starFragment=`#version 300 es
    precision highp float;
    in vec4 tint;
    out vec4 color;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      vec3 c=mix(vec3(.25,.86,1.),vec3(1.,.65,.32),tint.x);
      float intensity=tint.z>12.?exp(-4.5*d)*.78+exp(-d*d*230.)*3.:1.-smoothstep(.05,1.,d);
      color=vec4(c*tint.y*intensity,1.);
    }`;
  function stars(){
    const dots=[];
    for (let i=0;i<2690;i++){
      const a=TAU*random(), z=2*random()-1, r=1.09+1.51*random();
      const s=Math.sqrt(1-z*z)*r;
      dots.push(s*cos(a),s*sin(a),z*r,0, .7+2.3*random()**4,random()>.72?1:0,random()*.61+.13,0);
    }
    for(let i=0;i<2;i++){
      const r=i?2.09:2.19;
      for(let k=0;k<2450;k++){
        const a=TAU*k/2450;
        dots.push(a,r,0,0,1.75,i,.36,i+1);
        if(k%13===0) dots.push(a,r+.038,0,0,2.1,i,.76,i+1);
      }
      for(let k=0;k<7;k++){
        dots.push(k*TAU/7+.35,r,0,i?.047:-.055,k%2?52:30,i,1.4,i+1);
      }
    }
    return {data:new Float32Array(dots)};
  }
  function program(vs,fs,layout,buffer){
    const id=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(id));
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const stride=layout.reduce((sum,item)=>sum+item,0);
    if(buffer){
      const vbo=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.bufferData(gl.ARRAY_BUFFER,buffer.data,gl.STATIC_DRAW);
      let offset=0;
      layout.forEach((length,i)=>{
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,length,gl.FLOAT,false,stride*4,offset*4);offset+=length;
      });
      if(buffer.indices){
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,buffer.indices,gl.STATIC_DRAW);
      }
    }
    gl.bindVertexArray(null);
    const uniform=name=>gl.getUniformLocation(id,name);
    const angles=uniform('angles'), time=uniform('clock'), size=uniform('size'), scale=uniform('scale');
    const count=buffer?(buffer.indices?.length || buffer.data.length/stride):3;
    const indexed=!!buffer?.indices;
    return (a,seconds)=>{
      gl.useProgram(id);
      gl.bindVertexArray(vao);
      gl.uniform2f(size,canvas.width,canvas.height);
      gl.uniform1f(scale,.425);
      gl.uniform1f(time,seconds);
      gl.uniform3fv(angles,a);
      if(indexed)gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
      else gl.drawArrays(buffer?gl.POINTS:gl.TRIANGLES,0,count);
    };
  }

  let sky,object,dust;
  function init(){
    try{
      sky=program(atmosphereVertex,atmosphereFragment,[]);
      object=program(vertex,fragment,[3,3,3,3],mesh());
      dust=program(starVertex,starFragment,[4,4],stars());
    }catch(err){ console.warn('3D preview unavailable',err);return false; }
    return true;
  }
  if(!init())return;
  let moving=!reduce.matches, visible=true, lost=false;
  let time=0, last=0, raf=0, active=null;
  let x=0, y=0, targetX=0, targetY=0;
  function render(){
    const pose=[.105+.21*sin(.33*time)+x,-.17+.24*sin(.24*time)+y,.36+.155*sin(.2*time)];
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    sky(pose,time);
    gl.enable(gl.DEPTH_TEST);
    object(pose,time);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    gl.depthMask(false);
    dust(pose,time);
    gl.depthMask(true);
  }
  function request(){
    if(!raf&&visible&&!document.hidden&&!lost)raf=requestAnimationFrame(frameStep);
  }
  function frameStep(now){
    raf=0;
    if(!visible||document.hidden||lost)return;
    const delta=Math.max(0,Math.min(64,now-last));
    if(moving&&delta<30&&active===null){ request();return; }
    last=now;
    if(moving&&active===null)time+=delta*.001;
    const k=reduce.matches?1:1-Math.exp(-delta/(active!==null?42:120));
    x+=(targetX-x)*k; y+=(targetY-y)*k;
    render();
    stage.classList.add('ready');
    if(moving||Math.abs(targetX-x)+Math.abs(targetY-y)>.00025)request();
  }
  function resize(){
    const css=canvas.getBoundingClientRect();
    const factor=Math.min(2,window.devicePixelRatio||1,(css.width<520?850:1440)/Math.max(css.width,css.height));
    const w=Math.round(css.width*factor),h=Math.round(css.height*factor);
    if(!w||!h)return;
    canvas.width=w; canvas.height=h;
    gl.viewport(0,0,w,h);
    request();
  }
  function setMotion(value){
    moving=value;
    toggle.setAttribute('aria-pressed',String(!value));
    request();
  }
  toggle.addEventListener('click',()=>setMotion(!moving));
  reduce.addEventListener('change',()=>setMotion(!reduce.matches));
  let startX,startY,startA,startB;
  canvas.addEventListener('pointerdown',e=>{
    if(active!==null||!e.isPrimary||e.button!==0)return;
    active=e.pointerId;
    canvas.setPointerCapture(active);
    startX=e.clientX;startY=e.clientY;
    startA=targetX;startB=targetY;
    request();
  });
  canvas.addEventListener('pointermove',e=>{
    if(active!==e.pointerId)return;
    const unit=5/canvas.clientWidth;
    targetX=startA+(e.clientY-startY)*unit;
    targetY=startB+(e.clientX-startX)*unit;
    request();
  });
  canvas.addEventListener('lostpointercapture',()=>{active=null;request()});
  canvas.addEventListener('dblclick',()=>{targetX=targetY=0;request()});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft')targetY-=.3;
    else if(e.key==='ArrowRight')targetY+=.3;
    else if(e.key==='ArrowUp')targetX-=.3;
    else if(e.key==='ArrowDown')targetX+=.3;
    else if(e.key==='Home')targetX=targetY=0;
    else return;
    e.preventDefault();request();
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault(); lost=true; stage.classList.remove('ready');
    canvas.tabIndex=-1;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=!init();if(!lost){canvas.tabIndex=0; resize();}
  });
  document.addEventListener('visibilitychange',request);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  canvas.tabIndex=0;
  setMotion(moving);resize();
})();
