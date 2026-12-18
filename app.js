(() => {
  'use strict';
  const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const svg=(name,attrs,parent)=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    parent.append(el);
    return el;
  };
  const clamp=t=>Math.min(1,Math.max(0,t)), ease=t=>clamp(t)**2*(3-2*clamp(t));
  const mix=(x,y,t)=>x+(y-x)*t;
  const mobile=matchMedia('(max-width:740px)'), motion=matchMedia('(prefers-reduced-motion: reduce)');
  const wave=$('#waves');
  for(let i=0;i<29;i++){
    const y=i/28;
    svg('path',{d:'M-10 '+(125+170*y)+' C155 '+(295-105*y)+' 251 '+(34+210*y)+' 493 '+(205+73*y), stroke:'#349e8c','stroke-opacity':.17-y*.1},wave);
    svg('path',{d:'M1450 '+(65+196*y)+' C1312 '+(337-208*y)+' 1178 '+(106+176*y)+' 958 '+(243+71*y),stroke:'#349e8c','stroke-opacity':.095+y*.07},wave);
  }
  const menu=$('#menu'), nav=$('nav');
  function setMenu(show){
    nav.classList.toggle('open',show);
    menu.setAttribute('aria-expanded',String(show));
  }
  menu.onclick=()=>setMenu(!nav.classList.contains('open'));
  document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
  function track(){
    const current=all('main>section').filter(s=>s.getBoundingClientRect().top<window.innerHeight*.33).pop();
    const atBottom=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-3;
    for(const link of all('nav a')){
      if(link.hash==='#'+(atBottom?'citation':current?.id))link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll',track,{passive:true});track();

  const channels=[
    ['Hydrogen bond','#1586eb','A donor and acceptor form a directional hydrogen bond.'],
    ['Salt bridge','#ef665f','Oppositely charged groups attract one another.'],
    ['Hydrophobic','#0eb68c','Nonpolar groups pack together in the binding pocket.'],
    ['van der Waals','#f19b24','Nearby atoms make close, short-range contacts.'],
    ['π–π stacking','#9164df','Aromatic rings interact through their π systems.'],
    ['Cation–π','#df58a0','A positive charge interacts with an aromatic ring.']
  ];
  const {rows,cols,pairs,distances,atoms,residues}=structure;
  const matrix=$('#matrix'), stack=$('#stack'), stage=$('.stage'), model=$('#model');
  const flow=$('#flow'), tip=$('#cell-tip'), explain=$('#explanation');
  const steps=all('.step');
  const highlighted=[], cells=[], sheets=[], filters=[], packets=[];
  let playing=!motion.matches, visible=true, expanded=false;
  let selected=-1, chosen=null, yaw=-.66, pitch=.35, time=0, last=0, pose, active=-1;
  const period=13.4;
  let preview=-1;
  function hover(cell){
    if(!cell){tip.hidden=true;return}
    tip.textContent=cell.label;
    tip.style.left=(100*cell.x)+'%';
    tip.style.top=(100*cell.y-4)+'%';
    tip.hidden=false;
  }
  // The background encodes proximity. Saturated cells encode representative contacts.
  for(const [r,atom] of rows.entries())for(const [c,res] of cols.entries()){
    const types=pairs.flatMap((set,i)=>set.some(([a,b])=>a===atom&&b===res)?[i]:[]);
    const d=distances[r][c];
    const tone=d<3.5?'#007463':d<4?'#00947e':d<5?'#12ac93':'#2ebb9e';
    const blank=d<4?'#78d2bb':d<4.5?'#a1e1d0':d<5.1?'#c1ecdf':d<5.6?'#d2eee8':d<6.8?'#e1f2ee':'#eaf3f1';
    const el=document.createElement(types.length?'button':'span');
    const cell={atom,res,types,el,r,c,x:(c+.5)/cols.length,y:(r+.5)/rows.length,tone,blank};
    el.style.setProperty('--c',types.length?tone:blank);
    if(types.length){
      cell.label=residues[c]+' · '+atoms[atom-1]+' · '+types.map(i=>channels[i][0]).join(' / ');
      el.setAttribute('aria-label',cell.label);
      el.onmouseenter=el.onfocus=()=>hover(cell);
      el.onmouseleave=el.onblur=()=>hover(null);
      el.onclick=()=>select(cell===chosen?-1:types.includes(selected)?selected:types[0],cell===chosen?null:cell);
      highlighted.push(cell);
    }
    matrix.append(el);cells.push(cell);
  }

  // Project six planes from the same matrix. Grid spacing is compressed for legibility.
  const plane=(x,y)=>[7+96*x+90*y,36+34*x-34*y];
  function shape(x,y,w,h){
    return [plane(x,y),plane(x+w,y),plane(x+w,y+h),plane(x,y+h)].map(p=>p.join(',')).join(' ');
  }
  for(let i=5;i>=0;i--){
    const [label,color]=channels[i], origin=12+i*42.7;
    const layer=svg('g',{transform:'translate(0 '+origin+')'},stack);
    const sheet=svg('g',{class:'sheet'},layer);
    sheets[i]=sheet;
    svg('path',{d:'M7 36l96 34 90 -34v4l-90 34L7 40Z',fill:color,opacity:.68},sheet);
    svg('polygon',{points:shape(0,0,1,1),fill:'white',opacity:.94},sheet);
    svg('polygon',{points:shape(0,0,1,1),stroke:color,'stroke-width':1.2,fill:color,'fill-opacity':.135},sheet);
    let lines='';
    for(let j=1;j<12;j++){
      const u=j/12;
      lines+='M'+plane(0,u)+'L'+plane(1,u)+'M'+plane(u,0)+'L'+plane(u,1);
    }
    svg('path',{d:lines,stroke:color,'stroke-opacity':.29,'stroke-width':.85},sheet);
    for(const cell of highlighted.filter(c=>c.types.includes(i))){
      const x=Math.floor(cell.x*12),y=Math.floor(cell.y*12);
      if(!cell.tiles)cell.tiles={};
      cell.tiles[i]=svg('polygon',{points:shape(x/12,y/12,1/12,1/12),fill:color,stroke:color,'stroke-width':1.6},sheet);
    }
    svg('path',{d:'M193 36 H225',stroke:color,'stroke-width':1.25,'stroke-dasharray':'2.2 3.6'},sheet);
    const button=document.createElement('button');
    button.style.setProperty('--accent',color);button.textContent=label;
    button.setAttribute('aria-pressed','false');
    button.title='Show '+label.toLowerCase()+' contacts';
    $('.channels').prepend(button);
    filters[i]=button;
    sheet.onclick=button.onclick=()=>select(i===selected?-1:i);
    for(const target of [sheet,button]){
      target.onmouseenter=()=>{if(selected===-1){preview=i;emphasise(i);draw()}};
      target.onmouseleave=()=>{preview=-1;emphasise(selected);draw()};
    }
  }
  function emphasise(i){
    sheets.forEach((el,k)=>{
      el.style.opacity=i<0||i===k?'1':'.33';
      el.style.transform=i===k?'translateY(-5px)':'none';
    });
    for(const cell of cells){
      const show=i<0||cell.types.includes(i);
      cell.el.classList.toggle('ghost',!show);
      cell.el.classList.toggle('pin',chosen===cell);
      cell.el.style.backgroundColor=show&&i>=0?channels[i][1]:'';
    }
  }
  function select(i,cell=null){
    preview=-1;selected=i;chosen=cell;
    filters.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
    if(i>=0){
      const names=[...new Set(pairs[i].map(([,n])=>residues[cols.indexOf(n)]))];
      const line=cell?cell.label:channels[i][0]+' · '+names.join(', ');
      explain.querySelector('span').textContent=line+' — '+channels[i][2];
    }
    explain.hidden=i<0;hover(null);emphasise(i);
    draw();
  }
  $('#clear').onclick=()=>select(-1);

  // The three views share a clock so pause, seek, rotation and layer filtering stay in sync.
  const render=molecule(model,structure);
  const lineGroup=$('#contact-lines');
  for(const cell of highlighted){
    cell.line=svg('path',{},lineGroup);
    cell.dot=svg('circle',{r:3.1},lineGroup);
  }
  let metrics;
  function layout(){
    const root=stage.getBoundingClientRect();
    function box(selector){
      const {left,top,width:w,height:h}= $(selector).getBoundingClientRect();
      return {x:left-root.left,y:top-root.top,w,h};
    }
    const a=box('#model'),b=box('#matrix'),c=box('#stack');
    metrics={a,b,c};
    flow.replaceChildren();
    const guides=svg('g',{stroke:'#73afa5','stroke-width':1.3},flow);
    function arrow(x,y,w,angle){
      const g=svg('g',{transform:'translate('+x+' '+y+') rotate('+angle+')'},guides);
      svg('path',{d:'M0 0H'+(w-2),'stroke-dasharray':'3.5 5'},g);
      svg('path',{d:'M'+(w-8)+' -5l7 5-7 5','stroke-width':1.8,stroke:'#269a88'},g);
    }
    if(!mobile.matches){
      const start=a.x+a.w*.9;
      arrow(start,a.y+a.h*.5,b.x-44-start,0);
      arrow(b.x+b.w+21,a.y+a.h*.5,c.x-b.x-b.w-38,0);
    }else{
      for(const part of ['.first .step','.middle .step']){
        const p=box(part);
        arrow(root.width/2,p.y+p.h+10,32,90);
      }
    }
    packets.length=0;
    // A residue–atom pair can contribute to more than one channel.
    for(const [index,cell] of highlighted.entries())for(const type of cell.types){
      const g=svg('g',{visibility:'hidden'},flow);
      const tail=svg('path',{'stroke-width':1.8},g);
      const halo=svg('circle',{r:7,'fill-opacity':.2,stroke:'none'},g);
      const bead=svg('circle',{r:3.1,stroke:'white','stroke-width':.75},g);
      packets.push({g,tail,halo,bead,cell,index,type});
    }
    draw();
  }
  function position(node,p){node.setAttribute('cx',p[0]);node.setAttribute('cy',p[1])}
  function projectLabels(){
    // Keep label lines on the outer silhouette, away from the ligand.
    const top=structure.trace.map((_,i)=>pose.res(i+2)).sort((a,b)=>a[0]+a[1]-b[0]-b[1])[0];
    for(const [id,anchor,lead] of [['p',top,'M9 75H59L'],['l',pose.centre,'M331 270H279L']]){
      const p=anchor.map(x=>x*340);
      $('#'+id+'line').setAttribute('d',lead+p);
      position($('#'+id+'c'),p);
    }
  }
  function draw(){
    if(!metrics)return;
    const {a,b,c}=metrics, now=time%period;
    const stageIndex=selected>=0?2:now<3.7?0:now<8.1?1:2;
    if(stageIndex!==active){
      active=stageIndex;
      steps.forEach((s,i)=>{s.classList.toggle('active',i===active);s.setAttribute('aria-pressed',i===active)});
    }
    const contact=ease((now-1.5)/1.7)*(1-ease((now-5.5)/1.1));
    const unfold=ease((now-7.6)/1.8)*(1-ease((now-11.7)/1.7));
    pose=render(yaw+.42*Math.sin(time*.31),pitch+.19*Math.sin(time*.52),1+.065*contact);
    projectLabels();
    sheets.forEach((el,i)=>{
      const offset=selected<0?(i-2.5)*4*unfold:0;
      el.parentNode.setAttribute('transform','translate(0 '+(12+i*42.7+offset)+')');
    });
    packets.forEach(({g,tail,halo,bead,cell,index,type},i)=>{
      const {atom,res,types,line,dot,el}=cell;
      const first=types[0]===type, color=channels[type][1];
      const focus=selected>=0?selected:preview;
      const wanted=chosen?chosen===cell:focus<0||types.includes(focus);
      const delay=((13*index)%highlighted.length)/highlighted.length;
      const inT=(now-2.75-delay*2.92)/1.4;
      const outT=(now-7.53-(type*.32+delay*.9))/1.48;
      const toGrid=now<7.4, t=toGrid?inT:outT;
      if(first){
        const opacity=focus>=0?Number(wanted):contact*(.63+.26*Math.sin(index+now*3));
        line.style.opacity=dot.style.opacity=opacity;
        if(opacity>.01){
          const q=pose.res(res).map(x=>x*340);
          line.setAttribute('d','M'+pose.atom(atom).map(x=>x*340)+'L'+q);
          position(dot,q);line.style.stroke=dot.style.fill=focus>=0?channels[focus][1]:'#166d60';
        }
        // Keep an overview visible before each wave, then illuminate its exact target.
        const arrive=ease((inT-.91)/.16), fade=ease((now-2.35)/.55);
        el.style.opacity=focus<0?1-.62*fade*(1-arrive):'';
        el.classList.toggle('pulse',focus<0&&inT>.93&&inT<1.23);
        el.style.setProperty('--transfer',color);
        el.classList.toggle('transfer',focus<0&&outT>-.24&&outT<.65);
      }
      const tile=cell.tiles[type];
      tile.setAttribute('opacity',focus<0?1-.68*ease((now-7.2)/.6)*(1-ease((outT-.8)/.18)):1);
      tile.setAttribute('stroke-width',focus<0&&outT>.9&&outT<1.35?3.4:1.6);
      if(!wanted||t<=0||t>=1||(toGrid&&!first)||(!toGrid&&focus>=0&&type!==focus)){
        g.setAttribute('visibility','hidden');return;
      }
      const grid=[b.x+b.w*cell.x,b.y+b.h*cell.y];
      const q=pose.atom(atom),source=[a.x+q[0]*a.w,a.y+q[1]*a.h];
      const end=plane(cell.x,cell.y),dest=[c.x+end[0]*c.w/375,c.y+(end[1]+12+type*42.7+(selected<0?(type-2.5)*4*unfold:0))*c.h/310];
      const start=toGrid?source:grid,finish=toGrid?grid:dest;
      const path=t=>[0,1].map(k=>mix(start[k],finish[k],k===Number(mobile.matches)?t:ease(t))+(k!==Number(mobile.matches)?Math.sin(t*Math.PI)*((i%5)-2)*9:0));
      const p=path(t), shade=toGrid&&focus<0?'#009e88':channels[focus<0?type:focus][1];
      const nearLabel=mobile.matches?(toGrid?p[1]-a.y-a.h:p[1]-b.y-b.h-47):p[0]-b.x+20;
      g.setAttribute('opacity',Math.abs(nearLabel)<17?.15:1);
      g.setAttribute('visibility','visible');
      tail.setAttribute('d','M'+path(Math.max(0,t-.1))+'L'+p);
      tail.setAttribute('stroke',shade);tail.setAttribute('opacity','.36');
      for(const node of [bead,halo]){node.setAttribute('fill',shade);position(node,p)}
    });
  }
  function icon(button,symbol,title){
    button.querySelector('use').setAttribute('href','#'+symbol);
    button.title=title;button.setAttribute('aria-label',title);
  }
  let frame;
  function tick(ts){
    if(!playing||!visible||document.hidden)return;
    if(!last)last=ts;
    if(ts-last>=30){time+=Math.min(90,ts-last)/1000;last=ts;draw()}
    frame=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(frame);last=0;
    if(playing&&visible&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function play(value){
    playing=value;
    icon($('#run'),value?'pause':'play',value?'Pause animation':'Play animation');schedule();
  }
  $('#run').onclick=()=>play(!playing);
  $('#restart').onclick=()=>{time=0;yaw=-.66;pitch=.35;select(-1);play(true)};
  steps.forEach((s,i)=>s.onclick=()=>{play(false);time=[2.45,7.18,11.48][i];select(-1)});
  motion.addEventListener('change',()=>play(!motion.matches));
  const explorer=$('#explorer');
  const sectionsToHide=all('header,footer,.hero,.stats,section:not(#overview)');
  function expand(){
    expanded=!expanded;
    document.body.classList.toggle('expanded',expanded);
    sectionsToHide.forEach(el=>el.inert=expanded);
    icon($('#full'),expanded?'shrink':'expand',expanded?'Exit expanded view':'Expand visualisation');
    layout();
  }
  $('#full').onclick=expand;
  const about=$('#about');
  $('#methods').onclick=()=>{about.showModal();cancelAnimationFrame(frame)};
  about.onclose=()=>schedule();
  about.onclick=e=>{
    const box=about.getBoundingClientRect();
    if(e.target===about&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))about.close();
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!about.open){
      setMenu(false);
      if(expanded)expand();else if(selected>=0)select(-1);
    }
  });
  let drag;
  model.onpointerdown=e=>{
    if(e.button!==0)return;
    model.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY,yaw,pitch];cancelAnimationFrame(frame);
  };
  model.onpointermove=e=>{
    if(!drag)return;
    yaw=drag[2]+(e.clientX-drag[0])*.011;
    pitch=drag[3]+(e.clientY-drag[1])*.011;
    draw();
  };
  model.onlostpointercapture=()=>{drag=null;schedule()};
  model.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    yaw+=({ArrowRight:.17,ArrowLeft:-.17}[e.key]||0);
    pitch+=({ArrowDown:.17,ArrowUp:-.17}[e.key]||0);draw();
  };
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(explorer);
  document.addEventListener('visibilitychange',schedule);
  layout();play(playing);
})();
