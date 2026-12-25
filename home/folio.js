/* The book is a view of the five references, not a second publication list. */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const paper = all('.paper');
  const count = paper.length;
  const shelf = $('.folio'), book = $('.book'), volume = $('.volume');
  const caption = $('.paper-link'), plate = $('.plate'), status = $('#folio-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lang = () => document.documentElement.lang==='zh-CN';
  const wrap = n => (n % count + count) % count;
  const no = i => String(i+1).padStart(2,'0');
  const art = new Image();
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  art.src = 'home/plates.webp';

  function title(i) {
    const d=paper[i].dataset, cn=lang();
    const rows=(cn?d.cnquestion:d.question).split('|');
    return {rows, venue:cn ? d.cnvenue : d.venue, year:d.year,
      topic:cn ? d.cntopic : d.topic, question:rows.join(cn?"":" ")};
  }

  // Set an accessible HTML equivalent and keep both directions of the link in sync.
  function show(i, announce=true) {
    const {topic, question, venue, year}=title(i);
    const imprint=venue+'  ·  '+year;
    book.href=caption.href='#'+paper[i].id;
    book.setAttribute('aria-label',imprint+'. '+question+(lang()?' 查看论文':' Go to paper'));
    caption.setAttribute('aria-label',lang()?'查看论文，'+topic:'Go to paper, '+topic);
    $('.topic').textContent=topic;
    $('.page-index b').textContent=$('.folio-n').textContent=no(i);
    $('.imprint').textContent=imprint;
    $('.question').textContent=question;
    plate.style.setProperty('--tx',(i%3)*50+'%');
    plate.style.setProperty('--ty',Math.floor(i/3)*100+'%');
    if(announce)status.textContent=(lang()?'第 '+(i+1)+' 篇，':'Paper '+(i+1)+' of '+count+'. ')+imprint+'. '+question;
  }

  // Print the question and the illustration onto separate physical sheets.
  function printing(i,right) {
    const surface=document.createElement('canvas');
    const W=surface.width=960, H=surface.height=1152;
    const ctx=surface.getContext('2d',{alpha:false});
    ctx.fillStyle='#fff5df';ctx.fillRect(0,0,W,H);
    if(right){
      const a=art.naturalWidth/3, b=art.naturalHeight/2;
      ctx.drawImage(art,a*(i%3)+3,b*Math.floor(i/3)+3,a-6,b-6,0,0,W,H);
      return surface;
    }
    const {rows, venue, year}=title(i);
    const ink='#102b2e', jade='#13615c', ruby='#c34d25';
    const cn=lang(), margin=95, max=W-margin-120;
    function line(x1,y1,x2,y2,width,color){
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    }
    // Small printer's ornament and running header.
    ctx.save();ctx.translate(margin+26,123);ctx.strokeStyle=ruby;ctx.lineWidth=5;
    for(let j=0;j<16;j++){
      ctx.rotate(Math.PI/8);line(9,0,j%2?26:33,0,5,ruby);
    }
    ctx.restore();
    ctx.textAlign='left';ctx.fillStyle=jade;
    ctx.font='750 43px Manrope, AlbumSC, sans-serif';
    ctx.fillText(venue,margin+83,140);
    ctx.textAlign='right';ctx.font='550 40px Manrope, sans-serif';
    ctx.fillText(year,W-114,140);
    line(margin,192,W-114,192,2,'#45776c');
    ctx.textAlign='left';
    const type=' Newsreader, AlbumSC, Georgia, "Songti SC", serif';
    let size=cn?98:112;
    for(;size>45;size--){
      ctx.font='500 '+size+'px'+type;
      if(rows.every(row=>ctx.measureText(row).width<=max))break;
    }
    const leading=size*(cn?1.43:1.13);
    ctx.fillStyle=ink;
    let y=590-(rows.length-1)*leading/2+size*(cn?.36:.31);
    rows.forEach(row=>{ctx.fillText(row,margin,y);y+=leading});
    line(margin,966,W-114,966,2,'#71998d');
    ctx.fillStyle=jade;ctx.font='500 59px Newsreader, serif';ctx.fillText(no(i),margin,1060);
    for(let j=0;j<count;j++){
      const x=W-294+j*40;
      line(x,1037,x,1062,8,j===i?ruby:'#9fb6a6');
    }
    return surface;
  }

  const vertex=`#version 300 es
  precision highp float; precision highp int;
  layout(location=0) in vec2 grid;
  uniform float side, progress;
  uniform int part;
  uniform vec2 tilt;
  out vec2 uv;
  out vec3 world;
  const float PI=3.14159265;
  const float height=.60;
  const float binding=.046;
  float top(float u){
    return binding + .165*(1.-exp(-8.1*u))-.123*u+.005*sin(PI*u);
  }
  vec2 rotate(vec2 p,float angle){
    float co=cos(angle),si=sin(angle);
    return vec2(co*p.x-si*p.y,si*p.x+co*p.y);
  }
  vec3 sheet(float u,float v){
    float h=(2.*v-1.)*height;
    float z=top(u);
    float x=u;
    if(part==1){
      // Integrate a moving tangent along the page. A changing curvature
      // and a small difference in corner timing keep the leaf inextensible.
      float t=progress;
      float a=PI*t+.13*h*sin(PI*t);
      float bend=1.23*sin(a)*(.95-.13*h);
      float halfArc=bend*u;
      float lengthArc=u*(abs(halfArc)<.001 ? 1. : sin(halfArc)/halfArc);
      float mid=a+bend*(.92-u);
      x=lengthArc*cos(mid);
      z+=lengthArc*sin(mid)+.004;
      h+=.015*sin(a)*u*u*(.5-v);
    }
    return vec3(side*x,h,z);
  }
  void main(){
    float u=grid.x,v=grid.y;
    uv=grid;
    vec3 p=sheet(u,v);
    float widthC=1.045, edgeC=height+.029;
    float floorC=-.056-.014*exp(-u*9.);
    if(part==2||part==9){                          // head and tail of text block
      float shift=.013*(1.-v)*u;
      p=vec3(side*(u+shift),(part==2?-height:height)*(1.+.004*(1.-v)),mix(floorC,top(u),v));
    }else if(part==3){                            // deckled fore-edge
      p=vec3(side*(1.+.013*(1.-v)+.003*sin(PI*v)),(2.*u-1.)*(height+.0024*(1.-v)),mix(-.056,top(1.),v));
    }else if(part==4||part==5){                   // cloth boards
      p=vec3(side*u*widthC,(2.*v-1.)*edgeC,floorC-(part==4?.031:0.));
    }else if(part==6||part==10){
      p=vec3(side*u*widthC,(part==6?-edgeC:edgeC),floorC-.031*(1.-v));
    }else if(part==7){
      p=vec3(side*widthC,(2.*u-1.)*edgeC,-.056-.031*(1.-v));
    }else if(part==8){                            // woven bookmark
      float notch=.036*(1.-abs(2.*u-1.))*(1.-v);
      p=vec3(.14+.068*(u-.5)-.023*(1.-v),-.78+.23*v+notch,-.02+.015*sin(5.*v+.25)-.004*u);
    }
    world=p;
    p.xy=rotate(p.xy,.107+tilt.x*.024);
    p.yz=rotate(p.yz,-.466+tilt.y*.070);
    p.xz=rotate(p.xz,-.075-tilt.x*.105);
    float w=1.-p.z/6.25;
    gl_Position=vec4((p.x+.015)/1.226,(p.y+.014-.229875*w)/1.149375,-p.z*.41,w);
  }
  `;

  const fragment=`#version 300 es
  precision highp float; precision highp int;
  in vec2 uv;
  in vec3 world;
  uniform sampler2D frontPrint,backPrint;
  uniform int part;
  uniform float side, progress, direction;
  uniform vec2 tilt;
  out vec4 color;
  float grain(vec2 p){
    vec3 n=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    n+=dot(n,n.yzx+19.19);
    return fract((n.x+n.y)*n.z)-.5;
  }
  void main(){
    float u=uv.x, v=uv.y;
    float speckle=grain(floor(uv*vec2(1122.,1328.)));
    vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
    vec3 lamp=normalize(vec3(-.47+.1*tilt.x,.68,1.46));
    float light=dot(lamp,normal);
    vec3 rgb;
    if(part<=1){
      bool recto=side>0. ? gl_FrontFacing : !gl_FrontFacing;
      vec2 st=vec2(side<0.?1.-u:u,v);
      vec3 ink=recto?texture(frontPrint,st).rgb:texture(backPrint,vec2(1.-st.x,v)).rgb;
      float valley=exp(-u*30.)*.39+exp(-u*9.5)*.13;
      float curve=clamp(.58+.47*light,.25,1.04);
      float shine=pow(max(0.,dot(normal,normalize(vec3(-.08,-.12,1.)))),25.)*.033;
      float shadow=0.;
      if(part==0&&progress>0.){
        float t=side==direction ? progress : 1.-progress;
        float a=t*3.14159;
        float extent=cos(a)+.12*side*sin(a);
        float projected=1.-smoothstep(extent-.18,extent+.05+.26*sin(a),u);
        shadow+=.32*projected*min(1.,9.*t);
        shadow+=.19*exp(-u*4.)*sin(a);
      }
      float margin=1.-.032*(1.-v)-.047*u*u;
      float tip=1.-smoothstep(.0,.0035,min(1.-u,min(v,1.-v)));
      rgb=ink*(curve*(1.-valley)*(1.-shadow)*margin+speckle*.032);
      rgb+=vec3(1.,.96,.84)*(shine+.012+.082*tip)*(1.-valley);
    }else if(part==2||part==3||part==9){
      float bands=v*9.5+.18*sin(4.*u+v)+.04*sin(12.*u+v*2.);
      float fade=1.-smoothstep(.17,.65,fwidth(bands));
      float threads=sin(6.283*bands)+.6*sin(4.65*bands+.35)+.36*sin(2.98*bands);
      float shadow=1.-.37*exp(-u*13.)-.11*exp(-v*8.);
      rgb=mix(vec3(.69,.59,.475),vec3(.965,.932,.83),v);
      rgb*=shadow*(.946+.061*threads*fade+.055*speckle);
      rgb*=1.-.19*smoothstep(.96,1.,v);
      if(part==3)rgb*=side<0.?.98:.77;
      if(part!=3)rgb*=.94+.09*sin(u*4.+.1);
    }else if(part==8){
      if(world.y>-.602)discard;
      float thread=.04*sin(180.*u)+.035*sin(590.*v);
      rgb=vec3(.83,.28,.115)*(.92+thread+.085*speckle+.14*cos(u*6.));
      rgb*=1.-.4*smoothstep(.31,.81,v);
      rgb+=vec3(.18,.11,.076)*(1.-smoothstep(.005,.021,abs(abs(u-.5)-.425)));
    }else{
      float edge=pow(abs(v*2.-1.),4.);
      rgb=vec3(.038,.198,.195)*(.78+.27*light+.2*speckle);
      if(part==5)rgb+=vec3(.022,.099,.085)*smoothstep(.98,1.,max(u,abs(2.*v-1.)));
      if(part==6||part==7)rgb+=vec3(.07,.12,.09)*edge;
    }
    color=vec4(rgb,1.);
  }
  `;

  function createRenderer(gl){
    const program=gl.createProgram();
    for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,code); gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=k=>gl.getUniformLocation(program,k);
    const part=loc('part'), side=loc('side'), tilt=loc('tilt'), progress=loc('progress'), direction=loc('direction');
    gl.uniform1i(loc('frontPrint'),0);
    gl.uniform1i(loc('backPrint'),1);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0,0,0,0);
    const vertices=[],indices=[];
    const nx=92, ny=14;
    for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++){
      vertices.push(j/nx,i/ny);
      if(j<nx&&i<ny){
        const a=(nx+1)*i+j, b=a+nx+1;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const element=gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    const ext=gl.getExtension('EXT_texture_filter_anisotropic');
    const samples=ext?Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
    const cache=new Map();
    function texture(i,illustration){
      const key=(illustration?'r':(lang()?'c':'e'))+i;
      if(cache.has(key)){
        const recent=cache.get(key);cache.delete(key);cache.set(key,recent);
        return recent;
      }
      const surface=printing(i,illustration);
      const texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,samples);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);
      gl.generateMipmap(gl.TEXTURE_2D);surface.width=surface.height=1;
      cache.set(key,texture);
      // Only keep the last few spreads resident on small GPUs.
      if(cache.size>8){
        const oldest=cache.keys().next().value;
        gl.deleteTexture(cache.get(oldest));cache.delete(oldest);
      }
      return texture;
    }
    function draw(n,s,front,back){
      if(front){
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,front);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,back||front);
      }
      gl.uniform1i(part,n);gl.uniform1f(side,s);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    }
    function size(){
      const w=Math.max(4,Math.min(1900,Math.round(volume.clientWidth*Math.max(1.65,devicePixelRatio))));
      if(w!==volume.width||!volume.height){
        volume.width=w;volume.height=Math.round(w*.9375);
        gl.viewport(0,0,w,volume.height);
      }
    }
    function render(i,to,dir,t,tx,ty){
      gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      gl.uniform1f(direction,dir);gl.uniform1f(progress,t);
      gl.uniform2f(tilt,tx,ty);
      const flipping=t>0&&to!==i;
      const l=flipping&&dir<0?to:i, r=flipping&&dir>0?to:i;
      for(const s of [-1,1]){
        for(const part of [4,5,6,7,10,2,9,3])draw(part,s);
      }
      draw(8,1);
      draw(0,-1,texture(l,false));draw(0,1,texture(r,true));
      if(flipping)draw(1,dir,texture(i,dir>0),texture(to,dir<0));
    }
    size();
    return {render,size};
  }

  let index=0, to=0, dir=1, t=0, tween=null, frameID=0, graphics=null;
  let tx=0, ty=0, x=0, y=0, queue=0, pointer=null, drags=false;
  function paint(){
    if(graphics)graphics.render(index,to,dir,t,tx,ty);
  }
  function update(){
    if(!frameID)frameID=requestAnimationFrame(step);
  }
  function step(now){
    frameID=0;
    if(tween){
      const a=clamp((now-tween.start)/tween.duration,0,1);
      const k=a*a*(3-2*a);
      t=tween.from+(tween.until-tween.from)*k;
      if(a===1){
        const done=tween.until;
        tween=null;t=0;
        if(done){index=to;show(index)}
        to=index;
        if(queue){const next=queue;queue=0;turn(next)}
      }
    }
    tx+=(x-tx)*.128;ty+=(y-ty)*.128;
    const moving=Math.abs(x-tx)+Math.abs(y-ty)>.002;
    if(!moving){tx=x;ty=y}
    paint();
    if(tween||moving)update();
  }
  function set(i,announce=true){
    if(pointer){pointer=null;book.classList.remove('dragging')}
    tween=null;queue=0;t=0;index=to=wrap(i);show(index,announce);paint();
  }
  function settle(advance){
    if(reduced.matches||!graphics){set(advance?to:index);return}
    const until=advance?1:0;
    tween={start:performance.now(),from:t,until,duration:Math.max(150,Math.abs(until-t)*(advance?780:470))};update();
  }
  function turn(d){
    if(pointer)return;
    if(tween){queue=d;return}
    dir=d;to=wrap(index+dir);settle(true);
  }
  $('#prev-paper').addEventListener('click',()=>turn(-1));
  $('#next-paper').addEventListener('click',()=>turn(1));
  shelf.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowLeft'?-1:1)}
    else if(e.key==='Home'||e.key==='End'){e.preventDefault();set(e.key==='Home'?0:count-1)}
  });
  // Vertical gestures stay with the browser. Only deliberate sideways swipes turn a leaf.
  book.draggable=false;
  book.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    drags=false;
    if(tween)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,w:book.clientWidth,began:performance.now()};
  });
  book.addEventListener('pointermove',e=>{
    if(!pointer){
      if(e.pointerType!=='mouse'||reduced.matches||!graphics)return;
      const rect=book.getBoundingClientRect();
      x=clamp(2*(e.clientX-rect.left)/rect.width-1,-1,1);
      y=clamp(1-2*(e.clientY-rect.top)/rect.height,-1,1);
      update();return;
    }
    if(pointer.id!==e.pointerId)return;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    if(!drags){
      if(Math.abs(dx)<9)return;
      if(Math.abs(dy)>Math.abs(dx)){pointer=null;return}
      drags=true;book.setPointerCapture(e.pointerId);
      book.classList.add('dragging');
    }
    dir=dx<0?1:-1;to=wrap(index+dir);
    t=clamp(Math.abs(dx)/(pointer.w*.7),0,.998);
    if(!reduced.matches)update();
  });
  function release(e){
    if(!pointer||pointer.id!==e.pointerId)return;
    const elapsed=performance.now()-pointer.began;
    const distance=Math.abs(e.clientX-pointer.x);
    pointer=null;book.classList.remove('dragging');
    if(!drags)return;
    const commit=e.type==='pointerup'&&(t>.235||(elapsed<360&&distance>24));
    settle(commit);
  }
  book.addEventListener('pointerup',release);book.addEventListener('pointercancel',release);
  book.addEventListener('lostpointercapture',release);
  book.addEventListener('pointerleave',()=>{
    x=0;y=0;if(graphics)update();
    if(!drags)pointer=null;
  });
  for(const a of [book,caption])a.addEventListener('click',e=>{
    if(a===book&&drags&&e.detail){drags=false;e.preventDefault();return}
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    if(paper[index].hidden)$('[data-filter="all"]').click();
    paper[index].focus({preventScroll:true});
  });
  for(const a of all('.mini'))a.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    set(Number(a.dataset.page));
    book.focus({preventScroll:true});
  });
  const matchHash=()=>{const i=paper.findIndex(p=>'#'+p.id===location.hash);if(i>=0&&i!==index)set(i,false)};
  window.addEventListener('hashchange',matchHash);
  matchHash();
  show(index,false);
  shelf.classList.add('active');
  new MutationObserver(()=>{set(index,false)}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const resize=()=>{if(graphics){graphics.size();paint()}};
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(book);
  else addEventListener('resize',resize);
  reduced.addEventListener('change',()=>{x=y=tx=ty=0;set(to,false)});
  function setup(){
    try{
      const gl=volume.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});
      if(!gl)return;
      graphics=createRenderer(gl);
      if(!reduced.matches && !location.hash && window.scrollY<10){
        // A brief lift as the book settles. It stays still while the reader is reading.
        tx=-.67;ty=-1;update();
      }
      paint();
      if(!gl.isContextLost())shelf.classList.add('rendered');
    }catch(err){
      graphics=null;shelf.classList.remove('rendered');
      console.warn('Using the HTML edition of the book.',err);
    }
  }
  volume.addEventListener('webglcontextlost',e=>{e.preventDefault();shelf.classList.remove('rendered');graphics=null});
  volume.addEventListener('webglcontextrestored',setup);
  Promise.all([
    art.decode(),document.fonts.load('500 96px Newsreader'),document.fonts.load('500 90px AlbumSC','虞增艺'),
    document.fonts.load('650 42px Manrope')
  ]).then(setup).catch(()=>{ /* The linked HTML spreads remain available. */ });
})();

