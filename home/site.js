(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  const root = document.documentElement;
  const cn = () => root.lang==='zh-CN';
  const header = $('#header');
  const menu = $('#menu');
  const small = matchMedia('(max-width:800px)');
  const groups = all('.filters button');
  const works = all('.paper');
  const nav = all('#nav a:not(.mobile-contact)');
  const sections = nav.map(a=>$(a.hash));
  const profiles = all('.profiles a');
  function localize(){
    all('[data-zh]').forEach(el=>{
      el.dataset.en ||= el.getAttribute('aria-label');
      el.setAttribute('aria-label',cn()?el.dataset.zh:el.dataset.en);
    });
    document.title=cn()?'虞增艺 · Zengyi Yu | 教育人工智能与心理测量':'Zengyi Yu · 虞增艺 | AI in Education & Psychometrics';
    profiles.forEach(a=>a.title=a.getAttribute('aria-label'));
  }
  $('#lang').addEventListener('click',()=>{
    const anchor=sections.filter(s=>s.getBoundingClientRect().top<innerHeight*.46).pop();
    const previous=anchor?.getBoundingClientRect().top;
    root.lang=cn()?'en':'zh-CN';
    const language=cn()?'zh':'en';
    try{localStorage.setItem('home-language',language)}catch{}
    try{
      const url=new URL(location.href);
      url.searchParams.set('lang',language);
      history.replaceState(history.state,'',url);
    }catch{}
    localize();
    if(anchor&&anchor!==sections[0])window.scrollBy({top:anchor.getBoundingClientRect().top-previous,behavior:'instant'});
  });
  localize();
  function showMenu(value){
    const open=value&&small.matches;
    menu.setAttribute('aria-expanded',String(open));
    header.classList.toggle('open',open);
    $('main').inert=open;
    $('footer').inert=open;
    root.style.overflow=open?'hidden':'';
    if(open)nav[0].focus({preventScroll:true});
  }
  menu.addEventListener('click',()=>showMenu(!header.classList.contains('open')));
  header.addEventListener('click',e=>{
    if(e.target.closest('a'))showMenu(false);
  });
  small.addEventListener('change',()=>showMenu(false));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&header.classList.contains('open')){showMenu(false);menu.focus()}
  });

  function filter(key){
    let count=0;
    groups.forEach(b=>b.setAttribute('aria-pressed',String(key===b.dataset.filter)));
    works.forEach(paper=>{
      paper.hidden=key!=='all'&&!paper.dataset.topics.split(' ').includes(key);
      if(!paper.hidden)count++;
      else paper.querySelector('details').open=false;
    });
    $('#result').textContent=cn()?'已显示 '+count+' 篇论文':count+' publications shown';
  }
  all('[data-filter]').forEach(control=>control.addEventListener('click',()=>{
    filter(control.dataset.filter);
  }));
  all('a[href="#publications"]:not([data-filter])').forEach(a=>a.addEventListener('click',()=>filter('all')));
  function syncHash(){
    const selected=works.find(paper=>'#'+paper.id===location.hash);
    if(selected?.hidden){filter('all');selected.scrollIntoView()}
  }
  window.addEventListener('hashchange',syncHash);
  let pending=false;
  function track(){
    pending=false;
    header.classList.toggle('stuck',window.scrollY>16);
    let current=0;
    sections.forEach((s,i)=>{if(s.getBoundingClientRect().top<innerHeight*.36)current=i});
    if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)current=sections.length-1;
    nav.forEach((a,i)=>{
      if(current===i)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function queue(){if(!pending){pending=true;requestAnimationFrame(track)}}
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue);
  track();
  const zone='Asia/Shanghai';
  const localTime=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function clock(){
    const now=new Date();
    $('#clock').textContent=localTime.format(now);
    $('#year').textContent=new Intl.DateTimeFormat('en',{timeZone:zone,year:'numeric'}).format(now);
  }
  clock();setInterval(clock,15000);

  let feedback;
  function announce(text){
    const notice=$('#notice');notice.textContent=text;notice.classList.add('show');
    clearTimeout(feedback);feedback=setTimeout(()=>notice.classList.remove('show'),2100);
  }
  async function copy(button,source,isEmail){
    const value=source.textContent.trim();
    try{
      await navigator.clipboard.writeText(value);
      button.classList.add('copied');
      announce(isEmail?(cn()?'邮箱地址已复制':'Email address copied'):(cn()?'BibTeX 已复制':'BibTeX copied'));
      setTimeout(()=>button.classList.remove('copied'),2000);
    }catch{
      const sel=window.getSelection(),range=document.createRange();
      range.selectNodeContents(source);sel.removeAllRanges();sel.addRange(range);
      announce(cn()?'已选中，请手动复制':'Text selected. Use Copy to save it.');
    }
  }
  $('#copy-email').addEventListener('click',e=>copy(e.currentTarget,$('.email-row a'),true));
  all('.copy-bib').forEach(b=>b.addEventListener('click',()=>copy(b,b.previousElementSibling,false)));
  root.classList.add('js');
  if('IntersectionObserver' in window){
    const entrance=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){
        if(e.boundingClientRect.top>0)e.target.classList.add('reveal');
        entrance.unobserve(e.target);
      }
    });
    all('.section').forEach(el=>entrance.observe(el));
  }

})();
